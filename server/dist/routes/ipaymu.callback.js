import express from "express";
import { getPersistedStoreSettings } from "../services/storeSettings.js";
import { resolveIpaymuConfig } from "../services/ipaymu/ipaymuConfig.service.js";
import { IpaymuClient } from "../services/ipaymu/ipaymuClient.service.js";
import { IPAYMU_CALLBACK_BODY_LIMIT_BYTES, IpaymuCallbackParseError, parseAndVerifyIpaymuCallback, } from "../services/ipaymu/ipaymuCallbackParser.service.js";
import { storeIpaymuCallbackSecurityEvent, storeValidIpaymuCallback, } from "../services/ipaymu/ipaymuCallbackStorage.service.js";
import { applyIpaymuCallback } from "../services/payments/financialTransaction.service.js";
const router = express.Router();
const rawCallbackParser = express.raw({
    type: ["application/x-www-form-urlencoded", "application/json", "text/plain"],
    limit: IPAYMU_CALLBACK_BODY_LIMIT_BYTES,
});
const requestContext = (req) => ({
    sourceIp: req.ip,
    userAgent: req.get("user-agent") || undefined,
});
/**
 * Public endpoint for Storefront Checkout to fetch active iPaymu payment channels
 * (cached for 15 minutes with verified fallback).
 */
router.get("/channels", async (_req, res) => {
    try {
        const dbSettings = await getPersistedStoreSettings();
        const config = resolveIpaymuConfig(process.env, dbSettings);
        const client = new IpaymuClient({ config });
        const { channels, source } = await client.fetchPaymentChannels({
            allowFallback: true,
        });
        return res.json({
            success: true,
            data: {
                enabled: config.enabled,
                checkoutMode: config.checkoutMode,
                environment: config.environment,
                source,
                channels,
            },
        });
    }
    catch (error) {
        console.error("[ipaymu/channels] failed:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to load iPaymu payment channels.",
        });
    }
});
/**
 * Webhook / Notify URL endpoint for iPaymu API v2.
 * Supports application/x-www-form-urlencoded and application/json.
 * Performs Defense-in-Depth verification:
 *   1) X-Signature HMAC-SHA256 verification (VA secret) when header is provided
 *   2) Server-to-server transaction verification via POST /api/v2/transaction when trx_id is present
 */
router.post("/callback", rawCallbackParser, async (req, res, next) => {
    try {
        const dbSettings = await getPersistedStoreSettings();
        const config = resolveIpaymuConfig(process.env, dbSettings);
        if (!config.enabled && !config.webhookEnabled) {
            return res.status(503).json({
                success: false,
                message: "iPaymu callback handler is disabled.",
            });
        }
        const headerSignature = req.get("x-signature") || req.get("signature") || req.get("X-Signature") || null;
        const rawBody = Buffer.isBuffer(req.body)
            ? req.body
            : typeof req.body === "string"
                ? Buffer.from(req.body, "utf8")
                : req.body && typeof req.body === "object"
                    ? Buffer.from(JSON.stringify(req.body), "utf8")
                    : Buffer.alloc(0);
        const parsed = parseAndVerifyIpaymuCallback({
            rawBody,
            contentType: req.get("content-type"),
            headerSignature,
            va: config.va,
            apiKey: config.apiKey,
        });
        let signatureState = parsed.signatureValid
            ? "VALID"
            : "INVALID";
        // Defense-in-Depth: if X-Signature was missing or didn't match raw encoding, verify via iPaymu Check Transaction API
        let verifiedRemoteAmount = null;
        let verifiedRemoteStatusCode = null;
        let verifyNetworkFailed = false;
        if (parsed.fields.trx_id) {
            try {
                const client = new IpaymuClient({ config });
                const remote = await client.checkTransaction(parsed.fields.trx_id);
                if (remote.ok) {
                    const remoteRefMatches = !remote.referenceId || remote.referenceId === parsed.fields.reference_id;
                    if (remoteRefMatches) {
                        if (!parsed.signatureValid) {
                            signatureState = "VERIFIED_BY_API";
                        }
                        if (remote.amount !== null) {
                            verifiedRemoteAmount = remote.amount;
                        }
                        if (remote.statusCode !== null) {
                            verifiedRemoteStatusCode = String(remote.statusCode);
                        }
                    }
                }
            }
            catch (verifyErr) {
                verifyNetworkFailed = true;
                console.warn("[ipaymu/callback] server-to-server checkTransaction failed:", verifyErr);
            }
        }
        if (signatureState === "INVALID") {
            // If signature wasn't verified because server-to-server verification temporarily failed (timeout/network),
            // return 503 so iPaymu retries delivery instead of permanently dropping a legitimate payment callback.
            if (verifyNetworkFailed && parsed.fields.trx_id) {
                return res.status(503).json({
                    success: false,
                    accepted: false,
                    retryable: true,
                    reason: "VERIFICATION_TEMPORARILY_UNAVAILABLE",
                });
            }
            await storeIpaymuCallbackSecurityEvent({
                eventType: "CALLBACK_INVALID_SIGNATURE",
                fields: parsed.fields,
                signatureState: "INVALID",
                rawBodyDigest: parsed.rawBodyDigest,
                fieldValuesDigest: parsed.fieldValuesDigest,
                context: requestContext(req),
            });
            return res.status(200).json({
                success: true,
                accepted: false,
                storedAsSecurityEvent: true,
                reason: parsed.merchantMatchesConfig ? "INVALID_SIGNATURE" : "MERCHANT_MISMATCH",
            });
        }
        const stored = await storeValidIpaymuCallback(parsed, signatureState, requestContext(req));
        const callbackInboxId = Number(stored.inbox?.id || 0);
        const financialResult = stored.bindingState === "BOUND" && callbackInboxId > 0
            ? await applyIpaymuCallback({
                callbackInboxId,
                actorType: "WEBHOOK",
                verifiedRemoteAmount,
                verifiedRemoteStatusCode,
            })
            : null;
        return res.status(200).json({
            success: true,
            accepted: true,
            duplicate: stored.duplicate,
            bindingState: stored.bindingState,
            processingResult: financialResult?.processingResult || stored.processingResult,
            financialMutationApplied: financialResult?.processingResult === "APPLIED",
            financialAction: financialResult?.action || null,
        });
    }
    catch (error) {
        if (error instanceof IpaymuCallbackParseError) {
            await storeIpaymuCallbackSecurityEvent({
                eventType: error.statusCode === 413 ? "CALLBACK_OVERSIZED" : "CALLBACK_MALFORMED",
                fields: error.fields,
                signatureState: "NOT_CHECKED",
                rawBodyDigest: error.rawBodyDigest,
                fieldValuesDigest: error.fieldValuesDigest,
                context: requestContext(req),
            });
            return res.status(error.statusCode).json({
                success: false,
                message: error.reason,
            });
        }
        return next(error);
    }
});
router.use(async (error, req, res, next) => {
    if (error?.type === "entity.too.large" || error?.status === 413) {
        await storeIpaymuCallbackSecurityEvent({
            eventType: "CALLBACK_OVERSIZED",
            signatureState: "NOT_CHECKED",
            context: requestContext(req),
        });
        return res.status(413).json({
            success: false,
            message: "callback body exceeds 64 KiB",
        });
    }
    return next(error);
});
export default router;
