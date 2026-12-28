import { Router } from "express";
import multer from "multer";
import { Op } from "sequelize";
import { z } from "zod";
import requireSellerStoreAccess from "../middleware/requireSellerStoreAccess.js";
import { Coupon, Store } from "../models/index.js";
import { parseCouponInteger } from "../services/coupon.service.js";
import {
  aggregateCouponUsageForCoupons,
  type CouponUsageStats,
  getCouponTimeWindow,
  normalizeCouponAssetUrl,
  normalizeImportedCouponRow,
  parseCouponImportFile,
  serializeCouponStoreSummary,
} from "../services/sharedContracts/couponGovernance.js";

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 2 * 1024 * 1024 } });

const parseDateTime = (value?: string | null) => {
  if (!value) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const couponSchema = z.object({
  code: z.string().trim().min(1).max(255),
  campaignName: z.string().trim().min(1).max(255).optional().nullable(),
  discountType: z.enum(["percent", "fixed"]).default("percent"),
  amount: z
    .union([z.string(), z.number()])
    .transform(parseCouponInteger)
    .refine((value) => value > 0, { message: "Amount must be greater than 0." }),
  minSpend: z
    .union([z.string(), z.number()])
    .optional()
    .transform((value) => parseCouponInteger(value ?? 0))
    .refine((value) => value >= 0, { message: "Min spend must be >= 0." })
    .default(0),
  active: z.coerce.boolean().optional().default(true),
  bannerImageUrl: z.string().max(255).optional().nullable(),
  startsAt: z.string().datetime().optional().nullable(),
  expiresAt: z.string().datetime().optional().nullable(),
});

const couponPatchSchema = z.object({
  code: z.string().trim().min(1).max(255).optional(),
  campaignName: z.string().trim().min(1).max(255).optional().nullable(),
  discountType: z.enum(["percent", "fixed"]).optional(),
  amount: z
    .union([z.string(), z.number()])
    .transform(parseCouponInteger)
    .refine((value) => value > 0, { message: "Amount must be greater than 0." })
    .optional(),
  minSpend: z
    .union([z.string(), z.number()])
    .transform(parseCouponInteger)
    .refine((value) => value >= 0, { message: "Min spend must be >= 0." })
    .optional(),
  active: z.coerce.boolean().optional(),
  bannerImageUrl: z.string().max(255).optional().nullable(),
  startsAt: z.string().datetime().optional().nullable(),
  expiresAt: z.string().datetime().optional().nullable(),
});

const buildStatusMeta = (coupon: any) => {
  const active = Boolean(coupon?.active);
  const { startsAt, expiresAt, started, expired } = getCouponTimeWindow(coupon);

  if (!active) {
    return {
      code: "INACTIVE",
      label: "Inactive",
      tone: "stone",
      description: "This store coupon is saved but not exposed to public validation.",
      startsAt,
      expiresAt,
    };
  }

  if (!started) {
    return {
      code: "SCHEDULED",
      label: "Scheduled",
      tone: "amber",
      description: "This store coupon is active but its schedule has not started yet.",
      startsAt,
      expiresAt,
    };
  }

  if (expired) {
    return {
      code: "EXPIRED",
      label: "Expired",
      tone: "rose",
      description: "This store coupon is outside its active window and public validation will reject it.",
      startsAt,
      expiresAt,
    };
  }

  return {
    code: "ACTIVE",
    label: "Active",
    tone: "emerald",
    description: "This store coupon is eligible for public validation only inside its own store scope.",
    startsAt,
    expiresAt,
  };
};

const bulkSchema = z.object({
  action: z.enum(["activate", "deactivate", "delete"]),
  ids: z.array(z.coerce.number().int().positive()).min(1),
});

const importRowSchema = z.object({
  code: z.string().trim().min(1).max(255),
  campaignName: z.string().trim().min(1).max(255).optional().nullable(),
  discountType: z.enum(["percent", "fixed"]).optional(),
  amount: z
    .union([z.string(), z.number()])
    .transform(parseCouponInteger)
    .optional(),
  minSpend: z
    .union([z.string(), z.number()])
    .transform((value) => parseCouponInteger(value))
    .optional(),
  active: z.coerce.boolean().optional(),
  bannerImageUrl: z.string().max(255).optional().nullable(),
  startsAt: z.string().optional().nullable(),
  expiresAt: z.string().optional().nullable(),
});

const validateDiscountBounds = (discountType: "percent" | "fixed", amount: number) => {
  if (!Number.isFinite(amount) || amount <= 0) {
    const error: any = new Error("Amount must be greater than 0.");
    error.statusCode = 400;
    throw error;
  }
  if (discountType === "percent" && amount > 100) {
    const error: any = new Error("Percent discount must be between 1 and 100.");
    error.statusCode = 400;
    throw error;
  }
};

const serializeSellerCoupon = (coupon: any, sellerAccess: any, usage?: CouponUsageStats | null) => {
  const plain = coupon?.get ? coupon.get({ plain: true }) : coupon;
  const status = buildStatusMeta(plain);
  const usedCount = Math.max(0, Number(usage?.usedCount || 0));
  const totalDiscountGiven = Math.max(0, Number(usage?.totalDiscountGiven || 0));
  const store = serializeCouponStoreSummary(plain) || {
    id: Number(sellerAccess?.store?.id || 0) || null,
    name: String(sellerAccess?.store?.name || ""),
    slug: String(sellerAccess?.store?.slug || ""),
    status: String(sellerAccess?.store?.status || "ACTIVE"),
  };

  return {
    id: Number(plain?.id || 0),
    code: String(plain?.code || "").trim().toUpperCase(),
    campaignName:
      String(plain?.campaignName ?? plain?.campaign_name ?? plain?.code ?? "").trim() || null,
    discountType: plain?.discountType === "fixed" ? "fixed" : "percent",
    amount: parseCouponInteger(plain?.amount || 0),
    minSpend: parseCouponInteger(plain?.minSpend || 0),
    active: Boolean(plain?.active),
    published: Boolean(plain?.active),
    bannerImageUrl: normalizeCouponAssetUrl(
      plain?.bannerImageUrl ?? plain?.banner_image_url ?? null
    ),
    scopeType: "STORE",
    storeId: Number(plain?.storeId || store?.id || 0) || null,
    usedCount,
    usageCount: usedCount,
    totalDiscountGiven,
    discountGiven: totalDiscountGiven,
    startsAt: status.startsAt,
    expiresAt: status.expiresAt,
    status,
    governance: {
      canView: true,
      canEdit: Boolean(sellerAccess?.permissionKeys?.includes("COUPON_EDIT")),
      canManageStatus: Boolean(sellerAccess?.permissionKeys?.includes("COUPON_STATUS_MANAGE")),
      sellerOwned: true,
      adminAuthority:
        "Admin keeps final governance visibility and can still manage seller coupons from the admin coupon lane.",
      storefrontBoundary:
        "Storefront validation remains scope-aware and only accepts this coupon for its linked store.",
    },
    store,
    createdAt: plain?.createdAt || null,
    updatedAt: plain?.updatedAt || null,
  };
};

const validateCouponWindow = (startsAt: Date | null, expiresAt: Date | null) => {
  if (startsAt && expiresAt && expiresAt.getTime() < startsAt.getTime()) {
    const error: any = new Error("Expiry must be after start date.");
    error.statusCode = 400;
    throw error;
  }
};

const findSellerStoreCoupon = async (storeId: number, couponId: number) =>
  Coupon.findOne({
    where: {
      id: couponId,
      scopeType: "STORE",
      storeId,
    },
    include: [
      {
        model: Store,
        as: "store",
        attributes: ["id", "name", "slug", "status"],
        required: false,
      },
    ],
  });

router.get(
  "/stores/:storeId/coupons",
  requireSellerStoreAccess(["COUPON_VIEW"]),
  async (req, res) => {
    try {
      const sellerAccess = (req as any).sellerAccess;
      const storeId = Number(req.params.storeId);
      const coupons = await Coupon.findAll({
        where: {
          scopeType: "STORE",
          storeId,
        },
        include: [
          {
            model: Store,
            as: "store",
            attributes: ["id", "name", "slug", "status"],
            required: false,
          },
        ],
        order: [["createdAt", "DESC"]],
      });

      const usageMap = await aggregateCouponUsageForCoupons(coupons as any[]);
      const serialized = coupons.map((coupon) =>
        serializeSellerCoupon(coupon, sellerAccess, usageMap.get(Number(coupon.id)) || null)
      );
      const totalRedemptions = serialized.reduce((sum, item) => sum + Number(item.usageCount || 0), 0);
      const totalDiscountGiven = serialized.reduce(
        (sum, item) => sum + Number(item.totalDiscountGiven || 0),
        0
      );

      return res.json({
        success: true,
        data: {
          items: serialized,
          summary: {
            total: serialized.length,
            active: serialized.filter((item) => item.status.code === "ACTIVE").length,
            scheduled: serialized.filter((item) => item.status.code === "SCHEDULED").length,
            expired: serialized.filter((item) => item.status.code === "EXPIRED").length,
            inactive: serialized.filter((item) => item.status.code === "INACTIVE").length,
            redemptions: totalRedemptions,
            discountGiven: totalDiscountGiven,
          },
          store: {
            id: Number(sellerAccess?.store?.id || storeId),
            name: String(sellerAccess?.store?.name || ""),
            slug: String(sellerAccess?.store?.slug || ""),
            status: String(sellerAccess?.store?.status || "ACTIVE"),
          },
          governance: {
            lane: "SELLER_STORE_COUPONS",
            scopeType: "STORE",
            sellerCanCreate: Boolean(sellerAccess?.permissionKeys?.includes("COUPON_CREATE")),
            sellerCanEdit: Boolean(sellerAccess?.permissionKeys?.includes("COUPON_EDIT")),
            sellerCanManageStatus: Boolean(
              sellerAccess?.permissionKeys?.includes("COUPON_STATUS_MANAGE")
            ),
            adminAuthority:
              "Admin can still view and manage these seller coupons from the admin coupon lane.",
          },
        },
      });
    } catch (error) {
      console.error("[seller/coupons:list] error", error);
      return res.status(500).json({
        success: false,
        message: "Failed to load seller coupons.",
      });
    }
  }
);

router.post(
  "/stores/:storeId/coupons",
  requireSellerStoreAccess(["COUPON_CREATE"]),
  async (req, res, next) => {
    try {
      const sellerAccess = (req as any).sellerAccess;
      const storeId = Number(req.params.storeId);
      const body = couponSchema.parse(req.body || {});
      validateDiscountBounds(body.discountType, body.amount);
      const startsAt = parseDateTime(body.startsAt ?? null);
      const expiresAt = parseDateTime(body.expiresAt ?? null);
      validateCouponWindow(startsAt, expiresAt);
      const campaignName = String(body.campaignName || "").trim() || body.code.trim().toUpperCase();

      const created = await Coupon.create({
        code: body.code.trim().toUpperCase(),
        campaignName,
        discountType: body.discountType,
        amount: body.amount,
        minSpend: body.minSpend ?? 0,
        active: body.active ?? true,
        bannerImageUrl: normalizeCouponAssetUrl(body.bannerImageUrl),
        startsAt,
        expiresAt,
        scopeType: "STORE",
        storeId,
      } as any);

      const hydrated = await findSellerStoreCoupon(storeId, Number(created.id));

      return res.status(201).json({
        success: true,
        data: serializeSellerCoupon(hydrated || created, sellerAccess),
      });
    } catch (error) {
      if ((error as any)?.name === "SequelizeUniqueConstraintError") {
        return res.status(409).json({ success: false, message: "Coupon code already exists" });
      }
      const statusCode = (error as any)?.statusCode;
      if (statusCode) {
        return res.status(statusCode).json({ success: false, message: (error as any)?.message });
      }
      return next(error);
    }
  }
);

router.patch(
  "/stores/:storeId/coupons/:couponId",
  requireSellerStoreAccess(["COUPON_EDIT"]),
  async (req, res, next) => {
    try {
      const sellerAccess = (req as any).sellerAccess;
      const storeId = Number(req.params.storeId);
      const couponId = Number(req.params.couponId);
      if (!Number.isFinite(couponId) || couponId <= 0) {
        return res.status(400).json({ success: false, message: "Invalid coupon id." });
      }

      const body = couponPatchSchema.parse(req.body || {});
      const coupon = await findSellerStoreCoupon(storeId, couponId);
      if (!coupon) {
        return res.status(404).json({ success: false, message: "Coupon not found." });
      }

      const effectiveDiscountType = (body.discountType ??
        (coupon as any).get?.("discountType") ??
        "percent") as "percent" | "fixed";
      const effectiveAmount =
        body.amount !== undefined
          ? body.amount
          : parseCouponInteger((coupon as any).get?.("amount") || 0);
      if (body.discountType !== undefined || body.amount !== undefined) {
        validateDiscountBounds(effectiveDiscountType, effectiveAmount);
      }

      const startsAt =
        body.startsAt !== undefined ? parseDateTime(body.startsAt) : (coupon as any).get?.("startsAt");
      const expiresAt =
        body.expiresAt !== undefined ? parseDateTime(body.expiresAt) : (coupon as any).get?.("expiresAt");
      validateCouponWindow(startsAt, expiresAt);

      const patch: any = {};
      if (body.code !== undefined) patch.code = body.code.trim().toUpperCase();
      if (body.campaignName !== undefined) {
        patch.campaignName =
          String(body.campaignName || "").trim() || patch.code || String((coupon as any).get?.("code") || "");
      }
      if (body.discountType !== undefined) patch.discountType = body.discountType;
      if (body.amount !== undefined) patch.amount = body.amount;
      if (body.minSpend !== undefined) patch.minSpend = body.minSpend;
      if (body.bannerImageUrl !== undefined) {
        patch.bannerImageUrl = normalizeCouponAssetUrl(body.bannerImageUrl);
      }
      if (body.startsAt !== undefined) patch.startsAt = startsAt;
      if (body.expiresAt !== undefined) patch.expiresAt = expiresAt;
      if (body.active !== undefined) {
        const canManageStatus = Boolean(
          sellerAccess?.permissionKeys?.includes("COUPON_STATUS_MANAGE")
        );
        if (!canManageStatus) {
          return res.status(403).json({
            success: false,
            code: "SELLER_PERMISSION_DENIED",
            message: "You do not have permission to manage coupon status.",
          });
        }
        patch.active = body.active;
      }

      await coupon.update(patch);
      const refreshed = await findSellerStoreCoupon(storeId, couponId);

      return res.json({
        success: true,
        data: serializeSellerCoupon(refreshed || coupon, sellerAccess),
      });
    } catch (error) {
      if ((error as any)?.name === "SequelizeUniqueConstraintError") {
        return res.status(409).json({ success: false, message: "Coupon code already exists" });
      }
      const statusCode = (error as any)?.statusCode;
      if (statusCode) {
        return res.status(statusCode).json({ success: false, message: (error as any)?.message });
      }
      return next(error);
    }
  }
);

router.post(
  "/stores/:storeId/coupons/import",
  requireSellerStoreAccess(["COUPON_CREATE"]),
  upload.single("file"),
  async (req, res, next) => {
    try {
      const storeId = Number(req.params.storeId);
      const sellerAccess = (req as any).sellerAccess;
      const canManageStatus = Boolean(
        sellerAccess?.permissionKeys?.includes("COUPON_STATUS_MANAGE")
      );
      const buf = req.file?.buffer;
      if (!buf) {
        return res.status(400).json({ success: false, message: "No file uploaded." });
      }

      let items: Record<string, any>[];
      try {
        const parsed = parseCouponImportFile(buf, req.file?.originalname);
        items = parsed.items;
      } catch (parseErr: any) {
        return res.status(parseErr?.statusCode || 400).json({
          success: false,
          message: parseErr?.message || "Invalid JSON or CSV file.",
        });
      }

      let created = 0;
      let updated = 0;
      let failed = 0;
      const errors: Array<{ row: number; code: string | null; message: string }> = [];

      for (let index = 0; index < items.length; index += 1) {
        const rawRow = items[index];
        try {
          const normalizedRow = normalizeImportedCouponRow(rawRow || {});
          const row = importRowSchema.parse(normalizedRow);
          const code = row.code.trim().toUpperCase();
          const campaignName = String(row.campaignName || "").trim() || code;
          if (!code) throw new Error("Coupon code is required.");

          const existingAny = await Coupon.findOne({ where: { code } });
          if (
            existingAny &&
            (String((existingAny as any).get?.("scopeType") || "").toUpperCase() !== "STORE" ||
              Number((existingAny as any).get?.("storeId") || 0) !== storeId)
          ) {
            throw new Error("Coupon code already belongs to another scope or store.");
          }

          const effectiveDiscountType = (row.discountType ??
            (existingAny as any)?.get?.("discountType") ??
            "percent") as "percent" | "fixed";
          const effectiveAmount =
            row.amount !== undefined
              ? row.amount
              : parseCouponInteger((existingAny as any)?.get?.("amount") || 0);
          if (existingAny || row.amount !== undefined) {
            validateDiscountBounds(effectiveDiscountType, effectiveAmount);
          }

          const startsAt =
            row.startsAt !== undefined
              ? parseDateTime(row.startsAt ?? null)
              : (existingAny as any)?.get?.("startsAt") ?? null;
          const expiresAt =
            row.expiresAt !== undefined
              ? parseDateTime(row.expiresAt ?? null)
              : (existingAny as any)?.get?.("expiresAt") ?? null;
          validateCouponWindow(startsAt, expiresAt);

          if (existingAny) {
            const patch: any = {};
            if (row.campaignName !== undefined) patch.campaignName = campaignName;
            if (row.discountType !== undefined) patch.discountType = row.discountType;
            if (row.amount !== undefined) patch.amount = row.amount;
            if (row.minSpend !== undefined) patch.minSpend = row.minSpend;
            if (row.active !== undefined && canManageStatus) patch.active = row.active;
            if (row.bannerImageUrl !== undefined) {
              patch.bannerImageUrl = normalizeCouponAssetUrl(row.bannerImageUrl);
            }
            if (row.startsAt !== undefined) patch.startsAt = startsAt;
            if (row.expiresAt !== undefined) patch.expiresAt = expiresAt;
            await existingAny.update(patch);
            updated += 1;
            continue;
          }

          if (row.amount === undefined) {
            throw new Error("New coupon rows require `amount`.");
          }

          await Coupon.create({
            code,
            campaignName,
            discountType: row.discountType || "percent",
            amount: row.amount,
            minSpend: row.minSpend ?? 0,
            active: canManageStatus ? (row.active ?? true) : false,
            bannerImageUrl: normalizeCouponAssetUrl(row.bannerImageUrl),
            startsAt,
            expiresAt,
            scopeType: "STORE",
            storeId,
          } as any);
          created += 1;
        } catch (error: any) {
          failed += 1;
          errors.push({
            row: index + 1,
            code: String(rawRow?.code || rawRow?.Code || "").trim().toUpperCase() || null,
            message: error?.message || "Import row failed.",
          });
        }
      }

      return res.json({
        success: true,
        data: {
          totalRows: items.length,
          created,
          updated,
          failed,
          errors,
        },
      });
    } catch (error) {
      return next(error);
    }
  }
);

router.post(
  "/stores/:storeId/coupons/bulk",
  requireSellerStoreAccess(["COUPON_STATUS_MANAGE"]),
  async (req, res, next) => {
    try {
      const storeId = Number(req.params.storeId);
      const { action, ids } = bulkSchema.parse(req.body || {});
      const uniqueIds = Array.from(new Set(ids.map((v) => Number(v))));

      const storeCoupons = await Coupon.findAll({
        where: {
          id: { [Op.in]: uniqueIds },
          scopeType: "STORE",
          storeId,
        } as any,
      });

      if (!storeCoupons.length) {
        return res.status(404).json({ success: false, message: "No matching store coupons found." });
      }

      const ownedIds = storeCoupons.map((c) => Number(c.id));

      if (action === "activate" || action === "deactivate") {
        const [affected] = await Coupon.update(
          { active: action === "activate" } as any,
          { where: { id: { [Op.in]: ownedIds }, scopeType: "STORE", storeId } as any }
        );
        return res.json({
          success: true,
          data: { action, affected: Number(affected || 0), deleted: 0, archived: 0 },
        });
      }

      const usageMap = await aggregateCouponUsageForCoupons(storeCoupons as any[]);
      const deletableIds: number[] = [];
      const archivableIds: number[] = [];

      for (const coupon of storeCoupons) {
        const cid = Number(coupon.id);
        const usedCount = usageMap.get(cid)?.usedCount || 0;
        if (usedCount > 0) {
          archivableIds.push(cid);
        } else {
          deletableIds.push(cid);
        }
      }

      let deletedCount = 0;
      let archivedCount = 0;
      if (deletableIds.length > 0) {
        deletedCount = await Coupon.destroy({
          where: { id: { [Op.in]: deletableIds }, scopeType: "STORE", storeId } as any,
        });
      }
      if (archivableIds.length > 0) {
        const [updatedCount] = await Coupon.update(
          { active: false } as any,
          { where: { id: { [Op.in]: archivableIds }, scopeType: "STORE", storeId } as any }
        );
        archivedCount = Number(updatedCount || 0);
      }

      return res.json({
        success: true,
        data: {
          action: "delete",
          affected: deletedCount + archivedCount,
          deleted: deletedCount,
          archived: archivedCount,
        },
      });
    } catch (error) {
      if ((error as any)?.name === "ZodError") {
        return res.status(400).json({
          success: false,
          message: (error as any)?.issues?.[0]?.message || "Invalid bulk action payload.",
        });
      }
      return next(error);
    }
  }
);

router.delete(
  "/stores/:storeId/coupons/:couponId",
  requireSellerStoreAccess(["COUPON_STATUS_MANAGE"]),
  async (req, res, next) => {
    try {
      const sellerAccess = (req as any).sellerAccess;
      const storeId = Number(req.params.storeId);
      const couponId = Number(req.params.couponId);
      if (!Number.isFinite(couponId) || couponId <= 0) {
        return res.status(400).json({ success: false, message: "Invalid coupon id." });
      }

      const coupon = await findSellerStoreCoupon(storeId, couponId);
      if (!coupon) {
        return res.status(404).json({ success: false, message: "Coupon not found." });
      }

      const usageMap = await aggregateCouponUsageForCoupons([coupon as any]);
      const usedCount = usageMap.get(couponId)?.usedCount || 0;

      if (usedCount > 0) {
        await coupon.update({ active: false } as any);
        const refreshed = await findSellerStoreCoupon(storeId, couponId);
        return res.json({
          success: true,
          deleted: false,
          archived: true,
          message:
            "Coupon has been used in orders so it was deactivated (archived) instead of permanently deleted.",
          data: serializeSellerCoupon(refreshed || coupon, sellerAccess, usageMap.get(couponId)),
        });
      }

      await coupon.destroy();
      return res.json({
        success: true,
        deleted: true,
        archived: false,
        message: "Coupon deleted permanently.",
        data: null,
      });
    } catch (error) {
      return next(error);
    }
  }
);

export default router;
