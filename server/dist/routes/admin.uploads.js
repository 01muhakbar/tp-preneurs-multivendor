import { Router } from "express";
import fs from "fs";
import path from "path";
import multer from "multer";
import { requireStaffOrAdmin } from "../middleware/requireRole.js";
import { getAdminMe, updateAdminMe } from "../controllers/admin/adminProfileController.js";
import { saveMediaAssetToDb } from "../services/mediaAsset.service.js";
const router = Router();
const uploadDir = path.resolve(process.cwd(), process.env.UPLOAD_DIR || "uploads");
fs.mkdirSync(uploadDir, { recursive: true });
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const ALLOWED_UPLOAD_MIME_TYPES = new Set([
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/x-icon",
    "image/vnd.microsoft.icon",
]);
const storage = multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, uploadDir),
    filename: (_req, file, cb) => {
        const ext = path.extname(file.originalname || "");
        const name = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}${ext}`;
        cb(null, name);
    },
});
const upload = multer({
    storage,
    limits: { fileSize: MAX_UPLOAD_BYTES },
    fileFilter: (_req, file, cb) => {
        const mime = String(file.mimetype || "").toLowerCase();
        const ext = path.extname(file.originalname || "").toLowerCase();
        const isIcoOctetStream = ext === ".ico" && mime === "application/octet-stream";
        if (!ALLOWED_UPLOAD_MIME_TYPES.has(mime) && !isIcoOctetStream) {
            cb(new Error("Only .ico, .jpeg, .png, and .webp files are allowed."));
            return;
        }
        cb(null, true);
    },
});
router.get("/me", getAdminMe);
router.put("/me", updateAdminMe);
router.post("/uploads", requireStaffOrAdmin, (req, res) => {
    upload.single("file")(req, res, async (error) => {
        if (error) {
            if (error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE") {
                return res.status(400).json({ message: "Image too large (max 5MB)." });
            }
            return res.status(400).json({
                message: error?.message || "Invalid upload payload.",
            });
        }
        if (!req.file) {
            return res.status(400).json({ message: "No file uploaded" });
        }
        const url = `/uploads/${req.file.filename}`;
        const uploadedByUserId = Number(req?.user?.id || 0) || null;
        try {
            await saveMediaAssetToDb({
                storageKey: url,
                filePath: req.file.path,
                mimeType: req.file.mimetype,
                uploadedByUserId,
            });
        }
        catch (dbError) {
            console.error("[admin/uploads] failed to persist media asset to database", dbError);
            return res.status(500).json({ message: "Failed to persist uploaded file to database." });
        }
        const mirrorDirs = [
            path.resolve(process.cwd(), "server/public/uploads"),
            path.resolve(process.cwd(), "public/uploads"),
            path.resolve(process.cwd(), "server/uploads"),
        ];
        for (const dir of mirrorDirs) {
            try {
                if (!fs.existsSync(dir))
                    fs.mkdirSync(dir, { recursive: true });
                const dest = path.join(dir, req.file.filename);
                if (req.file.path && req.file.path !== dest && !fs.existsSync(dest)) {
                    fs.copyFileSync(req.file.path, dest);
                }
            }
            catch (_copyErr) {
                // Ignore mirror error
            }
        }
        return res.json({ url, persisted: true });
    });
});
export default router;
