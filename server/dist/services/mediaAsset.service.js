import crypto from "crypto";
import fs from "fs";
import path from "path";
import { MediaAsset } from "../models/MediaAsset.js";
let tableEnsuredPromise = null;
export const normalizeMediaStorageKey = (rawPath) => {
    const cleaned = String(rawPath || "")
        .trim()
        .replace(/\\/g, "/")
        .split("?")[0]
        .split("#")[0];
    if (!cleaned)
        return "";
    if (cleaned.startsWith("/uploads/"))
        return cleaned;
    if (cleaned.startsWith("uploads/"))
        return `/${cleaned}`;
    if (cleaned.startsWith("/"))
        return `/uploads${cleaned}`;
    return `/uploads/${cleaned}`;
};
export const inferMimeTypeFromKey = (storageKey, fallback = "application/octet-stream") => {
    const ext = path.extname(storageKey).toLowerCase();
    if (ext === ".jpg" || ext === ".jpeg")
        return "image/jpeg";
    if (ext === ".png")
        return "image/png";
    if (ext === ".webp")
        return "image/webp";
    if (ext === ".gif")
        return "image/gif";
    if (ext === ".svg")
        return "image/svg+xml";
    if (ext === ".avif")
        return "image/avif";
    if (ext === ".ico")
        return "image/x-icon";
    if (ext === ".pdf")
        return "application/pdf";
    return fallback;
};
export async function ensureMediaAssetsTable() {
    if (!tableEnsuredPromise) {
        tableEnsuredPromise = MediaAsset.sync().then(() => undefined).catch((error) => {
            tableEnsuredPromise = null;
            throw error;
        });
    }
    return tableEnsuredPromise;
}
export async function saveMediaAssetToDb(params) {
    const storageKey = normalizeMediaStorageKey(params.storageKey);
    if (!storageKey || storageKey.length > 255) {
        throw new Error("Invalid media storage key.");
    }
    const buffer = params.buffer ??
        (params.filePath && fs.existsSync(params.filePath)
            ? fs.readFileSync(params.filePath)
            : null);
    if (!buffer || buffer.length === 0) {
        throw new Error("Empty upload buffer.");
    }
    await ensureMediaAssetsTable();
    const mimeType = String(params.mimeType || "").trim().toLowerCase() ||
        inferMimeTypeFromKey(storageKey);
    const dataBase64 = buffer.toString("base64");
    const byteSize = buffer.length;
    const uploadedByUserId = Number.isInteger(Number(params.uploadedByUserId)) && Number(params.uploadedByUserId) > 0
        ? Number(params.uploadedByUserId)
        : null;
    const existing = await MediaAsset.findOne({ where: { storageKey } });
    if (existing) {
        await existing.update({
            mimeType,
            byteSize,
            dataBase64,
            uploadedByUserId: uploadedByUserId ?? existing.uploadedByUserId ?? null,
        });
        return existing;
    }
    return MediaAsset.create({
        storageKey,
        mimeType,
        byteSize,
        dataBase64,
        uploadedByUserId,
    });
}
export async function findMediaAssetByStorageKey(rawKey) {
    const storageKey = normalizeMediaStorageKey(rawKey);
    if (!storageKey)
        return null;
    try {
        await ensureMediaAssetsTable();
        const record = await MediaAsset.findOne({
            where: { storageKey },
            attributes: ["storageKey", "mimeType", "byteSize", "dataBase64"],
        });
        if (!record || !record.dataBase64)
            return null;
        const buffer = Buffer.from(record.dataBase64, "base64");
        if (!buffer.length)
            return null;
        const etag = `"${crypto.createHash("sha1").update(buffer).digest("hex")}"`;
        return {
            storageKey: record.storageKey,
            mimeType: record.mimeType || inferMimeTypeFromKey(record.storageKey),
            byteSize: buffer.length,
            buffer,
            etag,
        };
    }
    catch (error) {
        console.error("[mediaAsset] lookup error", error);
        return null;
    }
}
export function writeThroughDiskCache(storageKey, buffer) {
    try {
        const normalized = normalizeMediaStorageKey(storageKey);
        const relative = normalized.replace(/^\/uploads\/+/, "");
        if (!relative || relative.includes(".."))
            return;
        const baseDir = path.resolve(process.cwd(), process.env.UPLOAD_DIR || "uploads");
        const targetPath = path.resolve(baseDir, relative);
        if (!targetPath.startsWith(baseDir))
            return;
        fs.mkdirSync(path.dirname(targetPath), { recursive: true });
        if (!fs.existsSync(targetPath)) {
            fs.writeFileSync(targetPath, buffer);
        }
    }
    catch {
        // Disk cache is best-effort only; database remains source of truth.
    }
}
