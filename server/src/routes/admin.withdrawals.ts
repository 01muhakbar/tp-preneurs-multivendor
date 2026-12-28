import express, { Request, Response } from "express";
import fs from "fs";
import path from "path";
import multer from "multer";
import { Op } from "sequelize";
import { StoreWithdrawal } from "../models/StoreWithdrawal.js";
import { Store } from "../models/Store.js";
import { saveMediaAssetToDb } from "../services/mediaAsset.service.js";
import {
  calculateWithdrawalBalance,
  transitionWithdrawalStatus,
  WithdrawalStatus,
  WithdrawalWorkflowError,
} from "../services/withdrawals/withdrawalWorkflow.service.js";

const VALID_FILTER_STATUSES = new Set(["PENDING", "PROCESSING", "COMPLETED", "REJECTED"]);
const WITHDRAWAL_PROOF_UPLOAD_DIR = path.resolve(
  process.cwd(),
  process.env.UPLOAD_DIR || "uploads",
  "withdrawals"
);
const MAX_PROOF_UPLOAD_BYTES = 3 * 1024 * 1024;
const ALLOWED_PROOF_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

fs.mkdirSync(WITHDRAWAL_PROOF_UPLOAD_DIR, { recursive: true });

const proofUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, WITHDRAWAL_PROOF_UPLOAD_DIR),
    filename: (req, file, cb) => {
      const withdrawalId = toPositiveInteger(req.params.id) || "unknown";
      const extension = path.extname(file.originalname || "").toLowerCase();
      const safeExtension = [".jpg", ".jpeg", ".png", ".webp"].includes(extension) ? extension : "";
      const name = `withdrawal-${withdrawalId}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}${safeExtension}`;
      cb(null, name);
    },
  }),
  limits: { fileSize: MAX_PROOF_UPLOAD_BYTES },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_PROOF_MIME_TYPES.has(String(file.mimetype || "").toLowerCase())) {
      cb(new Error("Only .jpeg, .png, and .webp files are allowed."));
      return;
    }
    cb(null, true);
  },
});

const toPositiveInteger = (value: unknown, fallback = 0): number => {
  const number = Number(value);
  return Number.isInteger(number) && number > 0 ? number : fallback;
};

const sendWorkflowError = (res: Response, error: unknown, fallbackMessage: string) => {
  if (error instanceof WithdrawalWorkflowError) {
    return res.status(error.statusCode).json({
      success: false,
      code: error.code,
      message: error.message,
    });
  }
  return res.status(500).json({ success: false, message: fallbackMessage });
};

const listWithdrawals = async (req: Request, res: Response) => {
  try {
    const page = toPositiveInteger(req.query.page, 1);
    const limit = Math.min(toPositiveInteger(req.query.limit, 20), 100);
    const offset = (page - 1) * limit;
    const status = String(req.query.status || "").trim().toUpperCase();
    const search = String(req.query.q || req.query.search || "").trim();
    const whereClause: any = {};

    if (status) {
      if (!VALID_FILTER_STATUSES.has(status)) {
        return res.status(400).json({
          success: false,
          code: "INVALID_WITHDRAWAL_STATUS_FILTER",
          message: "Invalid withdrawal status filter.",
        });
      }
      whereClause.status = status;
    }

    if (search) {
      const likeTerm = `%${search}%`;
      const numericId = Number(search.replace(/^#/, ""));
      const orConditions: any[] = [
        { bankName: { [Op.like]: likeTerm } },
        { accountName: { [Op.like]: likeTerm } },
        { accountNumber: { [Op.like]: likeTerm } },
        { "$store.name$": { [Op.like]: likeTerm } },
        { "$store.slug$": { [Op.like]: likeTerm } },
      ];
      if (Number.isInteger(numericId) && numericId > 0) {
        orConditions.push({ id: numericId });
      }
      whereClause[Op.or] = orConditions;
    }

    const [{ count, rows }, allSummaryRows] = await Promise.all([
      StoreWithdrawal.findAndCountAll({
        where: whereClause,
        include: [
          {
            model: Store,
            as: "store",
            attributes: ["id", "name", "slug"],
          },
        ],
        order: [["requestedAt", "DESC"]],
        limit,
        offset,
        subQuery: false,
      }),
      StoreWithdrawal.findAll({
        attributes: ["status", "amount", "adminFeeAmount", "netTransferAmount"],
      }),
    ]);

    const summary = allSummaryRows.reduce(
      (acc, row: any) => {
        const code = String(row.getDataValue?.("status") ?? row.status ?? "").toUpperCase();
        acc.total += 1;
        if (code === "PENDING") acc.pending += 1;
        else if (code === "PROCESSING") acc.processing += 1;
        else if (code === "COMPLETED") {
          acc.completed += 1;
          const amount = Number(row.getDataValue?.("amount") ?? row.amount ?? 0);
          const fee = Number(row.getDataValue?.("adminFeeAmount") ?? row.adminFeeAmount ?? 6500);
          const rawNet = row.getDataValue?.("netTransferAmount") ?? row.netTransferAmount;
          const net =
            rawNet !== undefined && rawNet !== null && Number(rawNet) > 0
              ? Number(rawNet)
              : Math.max(0, amount - fee);
          acc.totalDisbursed += Number.isFinite(net) ? net : 0;
        } else if (code === "REJECTED") {
          acc.rejected += 1;
        }
        return acc;
      },
      {
        total: 0,
        pending: 0,
        processing: 0,
        completed: 0,
        rejected: 0,
        totalDisbursed: 0,
      }
    );

    const totalPages = Math.max(1, Math.ceil(Number(count || 0) / limit));

    return res.status(200).json({
      success: true,
      data: rows,
      meta: {
        total: count,
        page,
        limit,
        totalPages,
        summary,
      },
    });
  } catch (error: any) {
    console.error("List Admin Withdrawals Error:", error);
    return sendWorkflowError(res, error, "Failed to list withdrawals");
  }
};

const updateWithdrawalStatus = async (req: Request, res: Response) => {
  try {
    const id = toPositiveInteger(req.params.id);
    const actorUserId = toPositiveInteger((req as any).user?.id) || null;
    const status = String(req.body?.status || "").trim().toUpperCase() as WithdrawalStatus;

    const withdrawal = await transitionWithdrawalStatus({
      withdrawalId: id,
      status,
      adminNote: req.body?.adminNote,
      proofImageUrl: req.body?.proofImageUrl,
      actorUserId,
    });
    const balance = await calculateWithdrawalBalance(Number((withdrawal as any).storeId || 0));

    return res.status(200).json({
      success: true,
      data: withdrawal,
      meta: {
        balance,
        availableBalance: balance.availableBalance,
      },
      message: `Withdrawal updated to ${status}.`,
    });
  } catch (error: any) {
    console.error("Update Withdrawal Status Error:", error);
    return sendWorkflowError(res, error, "Failed to update withdrawal status");
  }
};

const uploadWithdrawalProof = async (req: Request, res: Response) => {
  const withdrawalId = toPositiveInteger(req.params.id);
  if (!withdrawalId) {
    return res.status(400).json({
      success: false,
      code: "INVALID_WITHDRAWAL_ID",
      message: "Invalid withdrawal id.",
    });
  }

  const withdrawal = await StoreWithdrawal.findByPk(withdrawalId);
  if (!withdrawal) {
    return res.status(404).json({
      success: false,
      code: "WITHDRAWAL_NOT_FOUND",
      message: "Withdrawal not found.",
    });
  }
  if (["COMPLETED", "REJECTED"].includes(String((withdrawal as any).status || ""))) {
    return res.status(400).json({
      success: false,
      code: "WITHDRAWAL_FINAL_STATUS_LOCKED",
      message: "Cannot upload transfer proof for a completed or rejected withdrawal.",
    });
  }

  proofUpload.single("file")(req, res, async (error: any) => {
    if (error) {
      if (error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE") {
        return res.status(400).json({
          success: false,
          code: "WITHDRAWAL_PROOF_TOO_LARGE",
          message: "Transfer proof image is too large (max 3MB).",
        });
      }
      return res.status(400).json({
        success: false,
        code: "INVALID_WITHDRAWAL_PROOF_UPLOAD",
        message: error?.message || "Invalid transfer proof upload.",
      });
    }
    if (!req.file) {
      return res.status(400).json({
        success: false,
        code: "WITHDRAWAL_PROOF_REQUIRED",
        message: "Transfer proof image is required.",
      });
    }

    const proofImageUrl = `/uploads/withdrawals/${req.file.filename}`;
    const uploadedByUserId = toPositiveInteger((req as any)?.user?.id) || null;

    try {
      await saveMediaAssetToDb({
        storageKey: proofImageUrl,
        filePath: req.file.path,
        mimeType: req.file.mimetype,
        uploadedByUserId,
      });
    } catch (dbError) {
      console.error("[admin/withdrawals/proof] failed to persist proof to database", dbError);
      return res.status(500).json({
        success: false,
        code: "WITHDRAWAL_PROOF_PERSIST_FAILED",
        message: "Failed to persist transfer proof image to database.",
      });
    }

    const mirrorDirs = [
      path.resolve(process.cwd(), "server/public/uploads/withdrawals"),
      path.resolve(process.cwd(), "public/uploads/withdrawals"),
      path.resolve(process.cwd(), "server/uploads/withdrawals"),
    ];
    for (const dir of mirrorDirs) {
      try {
        if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
        const dest = path.join(dir, req.file.filename);
        if (req.file.path && req.file.path !== dest && !fs.existsSync(dest)) {
          fs.copyFileSync(req.file.path, dest);
        }
      } catch {
        // Best-effort local disk cache; DB remains source of truth.
      }
    }

    return res.status(201).json({
      success: true,
      data: {
        proofImageUrl,
        filename: req.file.filename,
        persisted: true,
      },
      message: "Transfer proof uploaded successfully.",
    });
  });
};

const router = express.Router();
router.get("/", listWithdrawals);
router.post("/:id/proof", uploadWithdrawalProof);
router.put("/:id/status", updateWithdrawalStatus);

export default router;
