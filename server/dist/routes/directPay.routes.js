import express from "express";
import { Op, QueryTypes } from "sequelize";
import requireAuth from "../middleware/requireAuth.js";
import requireAdmin from "../middleware/requireAdmin.js";
import { DirectBridgeEvent, DirectPaymentSession, Order, sequelize, } from "../models/index.js";
import { ensureSettingsTable, getPersistedStoreSettings, } from "../services/storeSettings.js";
import { isDirectChannelUsable, resolveDirectPayConfig, toPublicDirectPayChannel, } from "../services/directPay/directPayConfig.service.js";
import { classifyIncomingPaymentNotification, parseIndonesianRupiahAmount, sha256LowerHex, verifyDirectBridgeSignature, verifyDirectBridgeToken, } from "../services/directPay/directBridgeSigner.service.js";
import { expireStaleDirectSessions } from "../services/directPay/directPaySession.service.js";
import { applyDirectPaymentSettlement } from "../services/payments/financialTransaction.service.js";
const router = express.Router();
const BRIDGE_BODY_LIMIT = 64 * 1024;
const HEARTBEAT_ONLINE_WINDOW_MS = 10 * 60 * 1000;
const BRIDGE_HEARTBEAT_SETTINGS_KEY = "directBridgeHeartbeat";
let latestBridgeHeartbeat = {
    lastSeenAt: null,
    deviceId: null,
    source: null,
    authMethod: null,
};
const persistBridgeHeartbeatToDb = async (snapshot) => {
    try {
        await ensureSettingsTable();
        await sequelize.query(`
        INSERT INTO settings (\`key\`, \`value\`, createdAt, updatedAt)
        VALUES (:key, :value, NOW(), NOW())
        ON DUPLICATE KEY UPDATE
          \`value\` = VALUES(\`value\`),
          updatedAt = VALUES(updatedAt)
      `, {
            replacements: {
                key: BRIDGE_HEARTBEAT_SETTINGS_KEY,
                value: JSON.stringify(snapshot),
            },
        });
    }
    catch {
        // Non-fatal: keep in-memory heartbeat even if DB write fails transiently
    }
};
const loadPersistedBridgeHeartbeatFromDb = async () => {
    if (latestBridgeHeartbeat.lastSeenAt)
        return latestBridgeHeartbeat;
    try {
        const rows = await sequelize.query(`SELECT \`value\` FROM settings WHERE \`key\` = :key LIMIT 1`, {
            type: QueryTypes.SELECT,
            replacements: { key: BRIDGE_HEARTBEAT_SETTINGS_KEY },
        });
        const raw = rows?.[0]?.value;
        if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed && typeof parsed === "object" && parsed.lastSeenAt) {
                latestBridgeHeartbeat = {
                    lastSeenAt: String(parsed.lastSeenAt),
                    deviceId: parsed.deviceId ? String(parsed.deviceId) : null,
                    source: parsed.source ? String(parsed.source) : null,
                    authMethod: parsed.authMethod ? String(parsed.authMethod) : null,
                };
            }
        }
    }
    catch {
        // Ignore read errors
    }
    return latestBridgeHeartbeat;
};
const recordBridgeHeartbeat = (input) => {
    latestBridgeHeartbeat = {
        lastSeenAt: new Date().toISOString(),
        deviceId: input.deviceId || latestBridgeHeartbeat.deviceId || "bridge-client",
        source: input.source || latestBridgeHeartbeat.source || "webhook",
        authMethod: input.authMethod || latestBridgeHeartbeat.authMethod || "HMAC",
    };
    void persistBridgeHeartbeatToDb(latestBridgeHeartbeat);
};
const getBridgeHeartbeatStatus = () => {
    const lastMs = latestBridgeHeartbeat.lastSeenAt
        ? Date.parse(latestBridgeHeartbeat.lastSeenAt)
        : Number.NaN;
    const ageSeconds = Number.isFinite(lastMs)
        ? Math.max(0, Math.floor((Date.now() - lastMs) / 1000))
        : null;
    return {
        ...latestBridgeHeartbeat,
        online: ageSeconds !== null && ageSeconds * 1000 <= HEARTBEAT_ONLINE_WINDOW_MS,
        ageSeconds,
    };
};
const verifyBridgeAuthRequest = (req, rawBody, config) => {
    const providedKey = String(req.get("x-bridge-key") || req.get("x-api-key") || "").trim();
    if (config.bridgeApiKey && providedKey !== config.bridgeApiKey) {
        return { valid: false, authMethod: "NONE", reason: "INVALID_BRIDGE_API_KEY" };
    }
    const timestamp = String(req.get("x-bridge-timestamp") || "").trim();
    const signature = String(req.get("x-bridge-signature") || req.get("x-signature") || "").trim();
    // Always accept valid HMAC-SHA256 in both modes
    if (signature) {
        const sigCheck = verifyDirectBridgeSignature({
            timestamp,
            rawBody,
            signature,
            secret: config.bridgeWebhookSecret,
        });
        if (sigCheck.valid) {
            return { valid: true, authMethod: "HMAC" };
        }
        if (config.bridgeAuthMode === "HMAC_STRICT") {
            return { valid: false, authMethod: "HMAC", reason: sigCheck.reason || "INVALID_SIGNATURE" };
        }
    }
    // In KEY_AND_TOKEN mode (MacroDroid / Notification Forwarder), accept X-Bridge-Secret / X-Bridge-Token
    if (config.bridgeAuthMode === "KEY_AND_TOKEN") {
        const providedSecret = String(req.get("x-bridge-secret") ||
            req.get("x-bridge-token") ||
            req.get("authorization")?.replace(/^Bearer\s+/i, "") ||
            "").trim();
        const tokenCheck = verifyDirectBridgeToken({
            providedSecret,
            secret: config.bridgeWebhookSecret,
        });
        if (tokenCheck.valid) {
            return { valid: true, authMethod: "TOKEN" };
        }
        return { valid: false, authMethod: "TOKEN", reason: tokenCheck.reason || "INVALID_BRIDGE_TOKEN" };
    }
    return { valid: false, authMethod: "HMAC", reason: "SIGNATURE_MISSING" };
};
const rawBridgeParser = express.raw({
    type: ["application/json", "application/x-www-form-urlencoded", "text/plain"],
    limit: BRIDGE_BODY_LIMIT,
});
const getAuthUser = (req) => ({
    id: Number(req?.user?.id || 0) || null,
    role: String(req?.user?.role || "").toLowerCase().trim(),
});
const isAdminRole = (role) => role === "admin" || role === "super_admin" || role === "staff";
/**
 * Public endpoint: list active Platform Direct Pay channels for /checkout.
 */
router.get("/channels", async (_req, res) => {
    try {
        const dbSettings = await getPersistedStoreSettings();
        const config = resolveDirectPayConfig(process.env, dbSettings);
        const activeChannels = config.channels
            .filter(isDirectChannelUsable)
            .map(toPublicDirectPayChannel);
        return res.json({
            success: true,
            data: {
                enabled: config.enabled,
                uniqueCodeEnabled: config.uniqueCodeEnabled,
                expiryMinutes: config.expiryMinutes,
                allowManualProofFallback: config.allowManualProofFallback,
                bridgeEnabled: config.bridgeEnabled,
                channels: activeChannels,
            },
        });
    }
    catch (error) {
        console.error("[directPay/channels] failed:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to load direct payment channels.",
        });
    }
});
/**
 * Authenticated buyer/admin status endpoint (similar to GET /v1/payments/:identifier).
 * Used by AccountOrderPaymentPage to render Dynamic EMVCo QRIS, unique amount,
 * bank/e-wallet details, countdown, and 4-second live polling.
 */
router.get("/sessions/:orderId", requireAuth, async (req, res) => {
    try {
        const authUser = getAuthUser(req);
        const orderId = Number(req.params.orderId);
        if (!Number.isInteger(orderId) || orderId <= 0) {
            return res.status(400).json({ success: false, message: "Invalid orderId." });
        }
        const order = await Order.findByPk(orderId, {
            attributes: ["id", "userId", "invoiceNo", "paymentStatus", "status", "totalAmount"],
        });
        if (!order) {
            return res.status(404).json({ success: false, message: "Order not found." });
        }
        const ownerId = Number(order.userId || 0);
        if (ownerId !== authUser.id && !isAdminRole(authUser.role)) {
            return res.status(403).json({ success: false, message: "Forbidden." });
        }
        await expireStaleDirectSessions();
        const session = await DirectPaymentSession.findOne({
            where: { orderId },
            order: [["id", "DESC"]],
        });
        const dbSettings = await getPersistedStoreSettings();
        const config = resolveDirectPayConfig(process.env, dbSettings, { bypassRouting: true });
        return res.json({
            success: true,
            data: {
                orderId,
                invoiceNo: order.invoiceNo,
                orderPaymentStatus: order.paymentStatus,
                orderStatus: order.status,
                allowManualProofFallback: config.allowManualProofFallback,
                bridgeEnabled: config.bridgeEnabled,
                session: session
                    ? {
                        id: Number(session.id),
                        referenceCode: session.referenceCode,
                        channelId: session.channelId,
                        channelType: session.channelType,
                        channelLabel: session.channelLabel,
                        bankOrProviderCode: session.bankOrProviderCode,
                        accountNumber: session.accountNumber,
                        accountName: session.accountName,
                        merchantName: session.merchantName,
                        instructionText: session.instructionText,
                        baseAmount: Number(session.baseAmount || 0),
                        uniqueCode: Number(session.uniqueCode || 0),
                        payableAmount: Number(session.payableAmount || 0),
                        dynamicQrisPayload: session.dynamicQrisPayload || null,
                        staticQrImageUrl: session.staticQrImageUrl || null,
                        status: session.status,
                        settledBy: session.settledBy || null,
                        expiresAt: session.expiresAt,
                        paidAt: session.paidAt || null,
                    }
                    : null,
            },
        });
    }
    catch (error) {
        console.error("[directPay/sessions/:orderId] failed:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to load direct payment session.",
        });
    }
});
/**
 * Bridge Heartbeat endpoint (Dual-Mode Auth: HMAC-SHA256 or KEY_AND_TOKEN).
 * Allows MacroDroid / Tasker / Google Apps Script to ping periodically so Admin
 * can see live Bridge Online / Offline status.
 */
router.post("/bridge/heartbeat", rawBridgeParser, async (req, res) => {
    try {
        const dbSettings = await getPersistedStoreSettings();
        const config = resolveDirectPayConfig(process.env, dbSettings, { bypassRouting: true });
        if (!config.webhookEnabled || !config.bridgeWebhookSecret) {
            return res.status(503).json({
                success: false,
                message: "Direct Pay Bridge is not configured.",
            });
        }
        const rawBody = Buffer.isBuffer(req.body)
            ? req.body
            : typeof req.body === "string"
                ? Buffer.from(req.body, "utf8")
                : Buffer.from(JSON.stringify(req.body ?? {}), "utf8");
        const authCheck = verifyBridgeAuthRequest(req, rawBody, config);
        if (!authCheck.valid) {
            return res.status(401).json({
                success: false,
                reason: authCheck.reason || "UNAUTHORIZED",
            });
        }
        let payload = {};
        try {
            const text = rawBody.toString("utf8").trim();
            if (text.startsWith("{"))
                payload = JSON.parse(text);
        }
        catch {
            // Optional body on heartbeat
        }
        const deviceId = String(payload.deviceId || payload.device_id || req.get("x-bridge-device") || "bridge-device")
            .trim()
            .slice(0, 120);
        const source = String(payload.source || payload.appPackage || "heartbeat")
            .trim()
            .slice(0, 80);
        recordBridgeHeartbeat({ deviceId, source, authMethod: authCheck.authMethod });
        return res.status(200).json({
            success: true,
            online: true,
            authMethod: authCheck.authMethod,
            serverTime: new Date().toISOString(),
        });
    }
    catch (error) {
        console.error("[directPay/bridge/heartbeat] failed:", error);
        return res.status(500).json({ success: false, message: "Heartbeat failed." });
    }
});
/**
 * Self-Hosted Bridge Webhook (Dual-Mode Auth: HMAC-SHA256 Strict or Key+Token HTTPS).
 * Receives real-time incoming payment notifications from merchant Android Bridge
 * (MacroDroid / Tasker / Custom APK) or 24/7 Google Apps Script Gmail reader,
 * filters credit-only incoming funds, parses IDR amount, matches exact active PENDING
 * session with unique payableAmount, and settles Order automatically.
 */
router.post("/bridge/webhook", rawBridgeParser, async (req, res) => {
    try {
        const dbSettings = await getPersistedStoreSettings();
        const config = resolveDirectPayConfig(process.env, dbSettings, { bypassRouting: true });
        if (!config.webhookEnabled || !config.bridgeWebhookSecret) {
            return res.status(503).json({
                success: false,
                message: "Direct Pay Bridge webhook is not configured.",
            });
        }
        const rawBody = Buffer.isBuffer(req.body)
            ? req.body
            : typeof req.body === "string"
                ? Buffer.from(req.body, "utf8")
                : Buffer.from(JSON.stringify(req.body ?? {}), "utf8");
        const rawBodyDigest = sha256LowerHex(rawBody);
        const timestamp = String(req.get("x-bridge-timestamp") || "").trim();
        const authCheck = verifyBridgeAuthRequest(req, rawBody, config);
        let payload = {};
        try {
            const text = rawBody.toString("utf8").trim();
            if (text.startsWith("{")) {
                payload = JSON.parse(text);
            }
            else {
                const params = new URLSearchParams(text);
                params.forEach((value, key) => {
                    payload[key] = value;
                });
            }
        }
        catch {
            return res.status(400).json({ success: false, message: "Malformed bridge payload." });
        }
        const deviceId = String(payload.deviceId || payload.device_id || "").trim().slice(0, 120) || null;
        const appPackage = String(payload.appPackage || payload.app_package || payload.package || "").trim().slice(0, 160) || null;
        const channelHint = String(payload.channelHint || payload.channel_hint || payload.channel || "").trim().slice(0, 64) || null;
        const titleRaw = String(payload.title || "").trim().slice(0, 255) || null;
        const textRaw = String(payload.text || payload.message || payload.body || "").trim().slice(0, 2000) || null;
        const parsedAmount = parseIndonesianRupiahAmount({
            explicitAmount: payload.amount ?? payload.nominal,
            title: titleRaw,
            text: textRaw,
        });
        const occurrenceKey = sha256LowerHex(`direct-bridge-v1\n${deviceId || ""}\n${timestamp || ""}\n${parsedAmount || ""}\n${rawBodyDigest}`);
        if (!authCheck.valid) {
            await DirectBridgeEvent.create({
                deviceId,
                appPackage,
                channelHint,
                titleRaw,
                textRaw,
                parsedAmount,
                signatureState: "INVALID",
                bindingState: "UNMATCHED",
                processingResult: "QUARANTINED",
                quarantineReason: authCheck.reason || "INVALID_SIGNATURE",
                occurrenceKey: sha256LowerHex(`invalid:${Date.now()}:${occurrenceKey}`),
                rawBodyDigest,
                receivedAt: new Date(),
            }).catch(() => { });
            return res.status(401).json({
                success: false,
                accepted: false,
                reason: authCheck.reason || "INVALID_SIGNATURE",
            });
        }
        // Authenticated request -> update live heartbeat status
        recordBridgeHeartbeat({
            deviceId: deviceId || appPackage || "bridge-device",
            source: appPackage || channelHint || "webhook",
            authMethod: authCheck.authMethod,
        });
        // Deduplication check
        const existingEvent = await DirectBridgeEvent.findOne({ where: { occurrenceKey } });
        if (existingEvent) {
            await existingEvent.update({
                duplicateCount: Number(existingEvent.duplicateCount || 0) + 1,
            });
            return res.status(200).json({
                success: true,
                accepted: true,
                duplicate: true,
                bindingState: existingEvent.bindingState,
                processingResult: existingEvent.processingResult,
            });
        }
        // Credit-Only Classifier: ignore outgoing transfers, debits, OTPs, promos
        const hasNotificationText = Boolean(titleRaw || textRaw);
        if (hasNotificationText) {
            const classification = classifyIncomingPaymentNotification({
                appPackage,
                title: titleRaw,
                text: textRaw,
            });
            if (classification.decision !== "CREDIT") {
                const ignoredEvent = await DirectBridgeEvent.create({
                    deviceId,
                    appPackage,
                    channelHint,
                    titleRaw,
                    textRaw,
                    parsedAmount,
                    signatureState: "VALID",
                    bindingState: "UNMATCHED",
                    processingResult: "IGNORED",
                    quarantineReason: `IGNORED_NON_CREDIT:${classification.reason}`,
                    occurrenceKey,
                    rawBodyDigest,
                    receivedAt: new Date(),
                });
                return res.status(200).json({
                    success: true,
                    accepted: true,
                    matched: false,
                    ignored: true,
                    eventId: ignoredEvent.id,
                    classification,
                });
            }
        }
        await expireStaleDirectSessions();
        if (!parsedAmount || parsedAmount <= 0) {
            const ev = await DirectBridgeEvent.create({
                deviceId,
                appPackage,
                channelHint,
                titleRaw,
                textRaw,
                parsedAmount: null,
                signatureState: "VALID",
                bindingState: "UNMATCHED",
                processingResult: "QUARANTINED",
                quarantineReason: "AMOUNT_NOT_DETECTED",
                occurrenceKey,
                rawBodyDigest,
                receivedAt: new Date(),
            });
            return res.status(200).json({
                success: true,
                accepted: true,
                matched: false,
                eventId: ev.id,
                reason: "AMOUNT_NOT_DETECTED",
            });
        }
        // Find active PENDING direct sessions matching exact payableAmount
        let candidates = await DirectPaymentSession.findAll({
            where: {
                status: "PENDING",
                payableAmount: parsedAmount,
                expiresAt: { [Op.gt]: new Date() },
            },
            order: [["id", "ASC"]],
        });
        // Narrow down by channelHint or notification keywords if > 1 candidate
        if (candidates.length > 1) {
            const haystack = `${channelHint || ""} ${appPackage || ""} ${titleRaw || ""} ${textRaw || ""}`.toLowerCase();
            const filtered = candidates.filter((cand) => {
                const code = String(cand.bankOrProviderCode || "").toLowerCase();
                const type = String(cand.channelType || "").toLowerCase();
                const cfgCh = config.channels.find((c) => c.id === cand.channelId);
                const kws = cfgCh?.matchKeywords?.map((k) => k.toLowerCase()) || [];
                return ((code && haystack.includes(code)) ||
                    (type === "qris" && haystack.includes("qris")) ||
                    kws.some((kw) => kw && haystack.includes(kw)));
            });
            if (filtered.length > 0) {
                candidates = filtered;
            }
        }
        if (candidates.length !== 1) {
            const bindingState = candidates.length > 1 ? "AMBIGUOUS" : "UNMATCHED";
            const ev = await DirectBridgeEvent.create({
                deviceId,
                appPackage,
                channelHint,
                titleRaw,
                textRaw,
                parsedAmount,
                signatureState: "VALID",
                bindingState,
                processingResult: "QUARANTINED",
                quarantineReason: candidates.length > 1
                    ? `MULTIPLE_PENDING_SESSIONS_MATCH_AMOUNT_${parsedAmount}`
                    : `NO_PENDING_SESSION_MATCH_AMOUNT_${parsedAmount}`,
                occurrenceKey,
                rawBodyDigest,
                receivedAt: new Date(),
            });
            return res.status(200).json({
                success: true,
                accepted: true,
                matched: false,
                bindingState,
                eventId: ev.id,
                parsedAmount,
            });
        }
        const matchedSession = candidates[0];
        const bridgeEvent = await DirectBridgeEvent.create({
            matchedSessionId: Number(matchedSession.id),
            deviceId,
            appPackage,
            channelHint,
            titleRaw,
            textRaw,
            parsedAmount,
            signatureState: "VALID",
            bindingState: "BOUND",
            processingResult: "QUARANTINED",
            quarantineReason: "PENDING_SETTLEMENT",
            occurrenceKey,
            rawBodyDigest,
            receivedAt: new Date(),
        });
        const financialResult = await applyDirectPaymentSettlement({
            sessionId: Number(matchedSession.id),
            bridgeEventId: Number(bridgeEvent.id),
            actorType: "WEBHOOK",
            note: `Pelunasan otomatis via Self-Hosted Bridge (${deviceId || appPackage || "Bridge"}, Rp ${parsedAmount.toLocaleString("id-ID")}).`,
        });
        return res.status(200).json({
            success: true,
            accepted: true,
            matched: true,
            orderId: financialResult.orderId,
            sessionId: Number(matchedSession.id),
            parsedAmount,
            financialAction: financialResult.action,
            processingResult: financialResult.processingResult,
        });
    }
    catch (error) {
        console.error("[directPay/bridge/webhook] failed:", error);
        return res.status(500).json({
            success: false,
            message: error?.message || "Failed to process bridge webhook.",
        });
    }
});
/**
 * Admin 1-Click Manual Verification for Platform Direct Pay sessions
 * (fallback when Bridge device is offline or buyer uploaded manual proof).
 */
router.post("/admin/sessions/:sessionId/confirm", requireAdmin, async (req, res) => {
    try {
        const authUser = getAuthUser(req);
        const sessionId = Number(req.params.sessionId);
        if (!Number.isInteger(sessionId) || sessionId <= 0) {
            return res.status(400).json({ success: false, message: "Invalid sessionId." });
        }
        const note = typeof req.body?.note === "string" ? req.body.note.trim().slice(0, 500) : null;
        const result = await applyDirectPaymentSettlement({
            sessionId,
            actorType: "ADMIN",
            actorUserId: authUser.id,
            note: note || "Admin mengonfirmasi pelunasan Pembayaran Langsung Platform secara manual.",
        });
        return res.json({
            success: true,
            data: result,
        });
    }
    catch (error) {
        const statusCode = Number(error?.statusCode || 500);
        return res.status(statusCode >= 400 && statusCode < 600 ? statusCode : 500).json({
            success: false,
            code: error?.code || "DIRECT_PAY_CONFIRM_FAILED",
            message: error?.message || "Gagal mengonfirmasi pelunasan.",
        });
    }
});
/**
 * Admin 1-Click Manual Match: link an UNMATCHED/AMBIGUOUS incoming bridge event
 * (e.g., buyer forgot the 3-digit unique code) to a specific PENDING direct session
 * and settle the Order atomically.
 */
router.post("/admin/bridge-events/:eventId/match-session", requireAdmin, async (req, res) => {
    try {
        const authUser = getAuthUser(req);
        const eventId = Number(req.params.eventId);
        const sessionId = Number(req.body?.sessionId);
        if (!Number.isInteger(eventId) || eventId <= 0 || !Number.isInteger(sessionId) || sessionId <= 0) {
            return res.status(400).json({
                success: false,
                message: "eventId dan sessionId wajib valid.",
            });
        }
        const bridgeEvent = await DirectBridgeEvent.findByPk(eventId);
        if (!bridgeEvent) {
            return res.status(404).json({ success: false, message: "Log mutasi Bridge tidak ditemukan." });
        }
        if (String(bridgeEvent.processingResult || "").toUpperCase() === "APPLIED") {
            return res.status(409).json({
                success: false,
                message: "Log mutasi ini sudah terpasang dan dilunasi sebelumnya.",
            });
        }
        const note = typeof req.body?.note === "string" && req.body.note.trim()
            ? req.body.note.trim().slice(0, 500)
            : `Admin memasangkan log mutasi Bridge #${eventId} (Rp ${Number(bridgeEvent.parsedAmount || 0).toLocaleString("id-ID")}) ke sesi #${sessionId}.`;
        const result = await applyDirectPaymentSettlement({
            sessionId,
            bridgeEventId: eventId,
            actorType: "ADMIN",
            actorUserId: authUser.id,
            note,
        });
        await bridgeEvent.update({
            matchedSessionId: sessionId,
            bindingState: "RESOLVED",
            processingResult: "APPLIED",
            quarantineReason: null,
            resolvedAt: new Date(),
        });
        return res.json({
            success: true,
            data: result,
        });
    }
    catch (error) {
        const statusCode = Number(error?.statusCode || 500);
        return res.status(statusCode >= 400 && statusCode < 600 ? statusCode : 500).json({
            success: false,
            code: error?.code || "DIRECT_BRIDGE_MATCH_FAILED",
            message: error?.message || "Gagal memasangkan mutasi Bridge ke sesi pesanan.",
        });
    }
});
/**
 * Admin diagnostic endpoint: list recent Bridge events, heartbeat & pending direct sessions.
 */
router.get("/admin/bridge-events", requireAdmin, async (_req, res) => {
    try {
        await expireStaleDirectSessions();
        const [events, pendingSessions] = await Promise.all([
            DirectBridgeEvent.findAll({
                order: [["id", "DESC"]],
                limit: 30,
            }),
            DirectPaymentSession.findAll({
                where: { status: "PENDING" },
                include: [
                    {
                        model: Order,
                        as: "order",
                        attributes: ["id", "invoiceNo", "customerName", "totalAmount", "paymentStatus"],
                        required: false,
                    },
                ],
                order: [["id", "DESC"]],
                limit: 30,
            }),
        ]);
        await loadPersistedBridgeHeartbeatFromDb();
        return res.json({
            success: true,
            data: {
                heartbeat: getBridgeHeartbeatStatus(),
                events,
                pendingSessions: pendingSessions.map((s) => ({
                    id: Number(s.id),
                    orderId: Number(s.orderId),
                    invoiceNo: s.order?.invoiceNo || `#${s.orderId}`,
                    customerName: s.order?.customerName || null,
                    referenceCode: s.referenceCode,
                    channelLabel: s.channelLabel,
                    channelType: s.channelType,
                    baseAmount: Number(s.baseAmount || 0),
                    uniqueCode: Number(s.uniqueCode || 0),
                    payableAmount: Number(s.payableAmount || 0),
                    expiresAt: s.expiresAt,
                    createdAt: s.createdAt,
                })),
            },
        });
    }
    catch (error) {
        console.error("[directPay/admin/bridge-events] failed:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to load direct bridge events.",
        });
    }
});
export default router;
