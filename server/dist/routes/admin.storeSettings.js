import fs from "node:fs";
import path from "node:path";
import { randomBytes } from "node:crypto";
import multer from "multer";
import { Router } from "express";
import { buildStoreSettingsContracts, ensureSettingsTable, getPersistedStoreSettings, mergeStoreSettingsForUpdate, sanitizeStoreSettings, upsertStoreSettings, } from "../services/storeSettings.js";
import { invalidateMaintenanceCache } from "../services/maintenance.service.js";
import { resolveIpaymuConfig } from "../services/ipaymu/ipaymuConfig.service.js";
import { IpaymuClient } from "../services/ipaymu/ipaymuClient.service.js";
import { clearIpaymuChannelCache } from "../services/ipaymu/ipaymuPaymentChannels.service.js";
import { generateDynamicQrisPayload, validateEmvcoQrisPayload, } from "../services/directPay/qrisDynamicGenerator.service.js";
import { buildDirectBridgeSignature, classifyIncomingPaymentNotification, parseIndonesianRupiahAmount, verifyDirectBridgeSignature, } from "../services/directPay/directBridgeSigner.service.js";
import { resolveDirectPayConfig } from "../services/directPay/directPayConfig.service.js";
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
router.post("/direct-pay/validate-qris", async (req, res) => {
    try {
        const rawPayload = String(req.body?.qrisStaticPayload || "").trim();
        const validation = validateEmvcoQrisPayload(rawPayload);
        if (!validation.valid) {
            return res.status(400).json({
                success: false,
                message: validation.reason || "Payload QRIS tidak valid.",
            });
        }
        const sampleDynamic = generateDynamicQrisPayload(rawPayload, 10123);
        return res.json({
            success: true,
            data: {
                valid: true,
                merchantName: validation.merchantName || null,
                merchantCity: validation.merchantCity || null,
                sampleDynamicPayload: sampleDynamic,
            },
        });
    }
    catch (error) {
        return res.status(400).json({
            success: false,
            message: error?.message || "Gagal memvalidasi payload QRIS EMVCo.",
        });
    }
});
router.post("/direct-pay/generate-bridge-keys", async (_req, res) => {
    const bridgeApiKey = `tpb_live_${randomBytes(16).toString("hex")}`;
    const bridgeWebhookSecret = `tpbsec_${randomBytes(24).toString("hex")}`;
    return res.json({
        success: true,
        data: {
            bridgeApiKey,
            bridgeWebhookSecret,
        },
    });
});
/**
 * On-demand admin-only export of saved Bridge credentials so Admin can copy
 * the ready-to-paste Google Apps Script / MacroDroid headers anytime without
 * rotating keys, while keeping GET /admin/store/settings strictly redacted.
 */
router.post("/direct-pay/export-bridge-credentials", async (_req, res) => {
    try {
        await ensureSettingsTable();
        const existing = await getPersistedStoreSettings();
        const config = resolveDirectPayConfig(process.env, existing, { bypassRouting: true });
        if (!config.bridgeApiKey && !config.bridgeWebhookSecret) {
            return res.status(404).json({
                success: false,
                message: "Kunci Bridge belum dibuat. Klik Generate Kunci Bridge Baru terlebih dahulu.",
            });
        }
        res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, private");
        return res.json({
            success: true,
            data: {
                bridgeApiKey: config.bridgeApiKey || "",
                bridgeWebhookSecret: config.bridgeWebhookSecret || "",
                bridgeAuthMode: config.bridgeAuthMode,
            },
        });
    }
    catch (error) {
        console.error("[admin.storeSettings][export-bridge-credentials] failed:", error);
        return res.status(500).json({
            success: false,
            message: error?.message || "Gagal mengambil kredensial Bridge tersimpan.",
        });
    }
});
router.post("/direct-pay/test-bridge", async (req, res) => {
    try {
        await ensureSettingsTable();
        const existing = await getPersistedStoreSettings();
        const config = resolveDirectPayConfig(process.env, existing, { bypassRouting: true });
        const secret = String(req.body?.bridgeWebhookSecret || "").trim() || config.bridgeWebhookSecret;
        if (!secret) {
            return res.status(400).json({
                success: false,
                message: "Bridge Webhook Secret belum diisi atau tersimpan.",
            });
        }
        const sampleText = String(req.body?.sampleText || "").trim() ||
            "Pembayaran QRIS masuk sebesar Rp 28.147 berhasil diterima di Akbar Cahaya";
        const sampleTitle = String(req.body?.sampleTitle || "").trim() || "DANA Bisnis";
        const classification = classifyIncomingPaymentNotification({
            title: sampleTitle,
            text: sampleText,
        });
        const parsedAmount = parseIndonesianRupiahAmount({
            title: sampleTitle,
            text: sampleText,
        });
        const timestamp = String(Math.floor(Date.now() / 1000));
        const sampleBody = JSON.stringify({
            event: "payment.received",
            deviceId: "test-simulator",
            title: sampleTitle,
            text: sampleText,
            amount: parsedAmount,
        });
        const sig = buildDirectBridgeSignature({ timestamp, rawBody: sampleBody, secret });
        const verified = verifyDirectBridgeSignature({
            timestamp,
            rawBody: sampleBody,
            signature: sig,
            secret,
        });
        return res.json({
            success: true,
            data: {
                signatureVerified: verified.valid,
                authMode: config.bridgeAuthMode,
                parsedAmount,
                classification,
                sampleHeaderTimestamp: timestamp,
                sampleHeaderSignature: `${sig.slice(0, 12)}...`,
            },
        });
    }
    catch (error) {
        return res.status(400).json({
            success: false,
            message: error?.message || "Gagal menguji Bridge Webhook.",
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
