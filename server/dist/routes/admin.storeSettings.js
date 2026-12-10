import fs from "node:fs";
import path from "node:path";
import multer from "multer";
import { Router } from "express";
import { buildStoreSettingsContracts, ensureSettingsTable, getPersistedStoreSettings, mergeStoreSettingsForUpdate, sanitizeStoreSettings, upsertStoreSettings, } from "../services/storeSettings.js";
import { invalidateMaintenanceCache } from "../services/maintenance.service.js";
import { resolveIpaymuConfig } from "../services/ipaymu/ipaymuConfig.service.js";
import { IpaymuClient } from "../services/ipaymu/ipaymuClient.service.js";
import { clearIpaymuChannelCache } from "../services/ipaymu/ipaymuPaymentChannels.service.js";
const router = Router();
const BRANDING_UPLOAD_DIR = path.resolve(process.cwd(), process.env.UPLOAD_DIR || "uploads", "branding");
const BRANDING_UPLOAD_LIMIT_BYTES = 5 * 1024 * 1024;
const BRANDING_TARGET_FIELD_BY_KEY = {
    client: "clientLogoUrl",
    admin: "adminLogoUrl",
    seller: "sellerLogoUrl",
    "admin-login-hero": "adminLoginHeroUrl",
    "admin-forgot-password-hero": "adminForgotPasswordHeroUrl",
    "admin-create-account-hero": "adminCreateAccountHeroUrl",
};
const normalizeBrandingTarget = (value) => {
    const normalized = String(value ?? "").trim().toLowerCase();
    if (normalized === "client" ||
        normalized === "admin" ||
        normalized === "seller" ||
        normalized === "admin-login-hero" ||
        normalized === "admin-forgot-password-hero" ||
        normalized === "admin-create-account-hero") {
        return normalized;
    }
    return null;
};
fs.mkdirSync(BRANDING_UPLOAD_DIR, { recursive: true });
const brandingLogoUpload = multer({
    storage: multer.diskStorage({
        destination: (_req, _file, cb) => cb(null, BRANDING_UPLOAD_DIR),
        filename: (req, file, cb) => {
            const target = normalizeBrandingTarget(req.params?.target) || "client";
            const ext = path.extname(file.originalname || "").toLowerCase() || ".png";
            const safeExt = [".png", ".jpg", ".jpeg", ".webp"].includes(ext) ? ext : ".png";
            const fileName = `branding-${target}-${Date.now()}-${Math.random()
                .toString(36)
                .slice(2, 9)}${safeExt}`;
            cb(null, fileName);
        },
    }),
    fileFilter: (_req, file, cb) => {
        const acceptedMimeTypes = new Set(["image/png", "image/jpeg", "image/webp"]);
        if (!acceptedMimeTypes.has(String(file.mimetype || "").toLowerCase())) {
            cb(new Error("Only PNG, JPEG, and WEBP images are allowed."));
            return;
        }
        cb(null, true);
    },
    limits: {
        fileSize: BRANDING_UPLOAD_LIMIT_BYTES,
    },
});
router.get("/", async (_req, res) => {
    try {
        await ensureSettingsTable();
        const persisted = await getPersistedStoreSettings();
        const contract = buildStoreSettingsContracts(persisted);
        return res.json({
            success: true,
            data: {
                storeSettings: contract.admin.storeSettings,
                diagnostics: contract.admin.diagnostics,
            },
        });
    }
    catch (error) {
        console.error("[admin.storeSettings][GET] failed:", error);
        return res.status(500).json({ success: false, message: "Failed to fetch store settings." });
    }
});
router.put("/", async (req, res) => {
    if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
        return res.status(400).json({
            success: false,
            message: "Invalid payload: body must be an object.",
        });
    }
    try {
        await ensureSettingsTable();
        const existing = await getPersistedStoreSettings();
        const incomingRaw = req.body && typeof req.body.storeSettings === "object" && !Array.isArray(req.body.storeSettings)
            ? req.body.storeSettings
            : req.body;
        const storeSettings = mergeStoreSettingsForUpdate(existing, incomingRaw);
        await upsertStoreSettings(storeSettings);
        invalidateMaintenanceCache();
        clearIpaymuChannelCache();
        const contract = buildStoreSettingsContracts(storeSettings);
        return res.json({
            success: true,
            data: {
                storeSettings: contract.admin.storeSettings,
                diagnostics: contract.admin.diagnostics,
            },
        });
    }
    catch (error) {
        console.error("[admin.storeSettings][PUT] failed:", error);
        return res.status(500).json({ success: false, message: "Failed to update store settings." });
    }
});
router.post("/ipaymu/test", async (req, res) => {
    try {
        await ensureSettingsTable();
        const existing = await getPersistedStoreSettings();
        const body = req.body && typeof req.body === "object" ? req.body : {};
        const environment = String(body.environment || existing?.payments?.ipaymuEnvironment || "sandbox")
            .trim()
            .toLowerCase() === "production"
            ? "production"
            : "sandbox";
        const vaOverride = typeof body.va === "string" ? body.va.trim() : "";
        const apiKeyOverride = typeof body.apiKey === "string" ? body.apiKey.trim() : "";
        const config = resolveIpaymuConfig(process.env, existing, {
            environment,
            va: vaOverride || undefined,
            apiKey: apiKeyOverride || undefined,
            bypassRouting: true,
        });
        if (!config.va || !config.apiKey) {
            return res.status(400).json({
                success: false,
                message: "Nomor VA dan API Key iPaymu wajib diisi terlebih dahulu.",
            });
        }
        const client = new IpaymuClient({ config });
        const { channels } = await client.fetchPaymentChannels({
            bypassCache: true,
            allowFallback: false,
        });
        return res.json({
            success: true,
            data: {
                environment: config.environment,
                baseUrl: config.baseUrl,
                channelCount: channels.length,
                channels: channels.slice(0, 12).map((ch) => ({
                    code: ch.code,
                    label: ch.label,
                    category: ch.category,
                })),
            },
        });
    }
    catch (error) {
        console.error("[admin.storeSettings][ipaymu/test] failed:", error);
        return res.status(400).json({
            success: false,
            message: error?.message || "Gagal menguji koneksi ke API iPaymu.",
        });
    }
});
router.post("/branding/:target/logo", (req, res, next) => {
    brandingLogoUpload.single("file")(req, res, async (error) => {
        if (error) {
            return res.status(400).json({
                success: false,
                message: error?.message || "Failed to upload branding logo.",
            });
        }
        const target = normalizeBrandingTarget(req.params?.target);
        if (!target) {
            return res.status(400).json({
                success: false,
                message: "Invalid branding target.",
            });
        }
        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: "No file uploaded.",
            });
        }
        try {
            await ensureSettingsTable();
            const existing = await getPersistedStoreSettings();
            const brandingField = BRANDING_TARGET_FIELD_BY_KEY[target];
            const uploadedLogoUrl = `/uploads/branding/${req.file.filename}`;
            // Mirror uploaded file to secondary upload directories to ensure persistence
            const mirrorDirs = [
                path.resolve(process.cwd(), "server", "public", "uploads", "branding"),
                path.resolve(process.cwd(), "public", "uploads", "branding"),
                path.resolve(process.cwd(), "server", "uploads", "branding"),
            ];
            for (const dir of mirrorDirs) {
                try {
                    if (!fs.existsSync(dir)) {
                        fs.mkdirSync(dir, { recursive: true });
                    }
                    const destFile = path.join(dir, req.file.filename);
                    if (destFile !== path.resolve(req.file.path)) {
                        fs.copyFileSync(req.file.path, destFile);
                    }
                }
                catch {
                    // ignore non-fatal mirror failure
                }
            }
            const storeSettings = sanitizeStoreSettings({
                ...existing,
                branding: {
                    ...existing.branding,
                    [brandingField]: uploadedLogoUrl,
                },
            });
            await upsertStoreSettings(storeSettings);
            const contract = buildStoreSettingsContracts(storeSettings);
            return res.json({
                success: true,
                data: {
                    target,
                    logoUrl: uploadedLogoUrl,
                    branding: contract.admin.storeSettings.branding,
                    storeSettings: contract.admin.storeSettings,
                    diagnostics: contract.admin.diagnostics,
                },
            });
        }
        catch (uploadPersistError) {
            return next(uploadPersistError);
        }
    });
});
export default router;
