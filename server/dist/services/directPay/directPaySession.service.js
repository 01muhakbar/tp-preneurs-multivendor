import { createHash, randomInt, randomUUID } from "node:crypto";
import { Op } from "sequelize";
import { DirectPaymentSession, OrderCollectionClaim, OrderPaymentAttempt, OrderPaymentAttemptEvent, } from "../../models/index.js";
import { generateDynamicQrisPayload } from "./qrisDynamicGenerator.service.js";
const sha256Hex = (value) => createHash("sha256")
    .update(typeof value === "string" ? value : JSON.stringify(value))
    .digest("hex");
const buildAmountLockKey = (channelId, payableAmount) => `${channelId}:${Math.round(payableAmount)}`;
/**
 * Releases activeAmountLock on any expired PENDING direct payment sessions
 * so unique codes can be safely recycled.
 */
export const expireStaleDirectSessions = async () => {
    const now = new Date();
    await DirectPaymentSession.update({
        status: "EXPIRED",
        activeAmountLock: null,
    }, {
        where: {
            status: "PENDING",
            expiresAt: { [Op.lt]: now },
        },
    });
};
/**
 * Allocates a collision-free unique code & payableAmount among currently active PENDING sessions
 * for the selected direct channel.
 */
export const allocateUniquePayableAmount = async (input) => {
    const baseAmount = Math.max(1, Math.round(Number(input.baseAmount)));
    if (!input.uniqueCodeEnabled) {
        return {
            uniqueCode: 0,
            payableAmount: baseAmount,
            activeAmountLock: buildAmountLockKey(input.channelId, baseAmount),
        };
    }
    await expireStaleDirectSessions();
    const existingRows = await DirectPaymentSession.findAll({
        where: {
            channelId: input.channelId,
            status: "PENDING",
            expiresAt: { [Op.gt]: new Date() },
        },
        attributes: ["payableAmount"],
    });
    const occupied = new Set(existingRows.map((row) => Number(row?.getDataValue?.("payableAmount") ?? row?.payableAmount ?? 0)));
    const min = Math.max(1, Math.round(input.uniqueCodeMin));
    const max = Math.max(min + 1, Math.round(input.uniqueCodeMax));
    // Try random sampling first for unpredictability
    for (let attempt = 0; attempt < 40; attempt += 1) {
        const candidateCode = randomInt(min, max + 1);
        const payable = baseAmount + candidateCode;
        if (!occupied.has(payable)) {
            return {
                uniqueCode: candidateCode,
                payableAmount: payable,
                activeAmountLock: buildAmountLockKey(input.channelId, payable),
            };
        }
    }
    // Deterministic scan fallback if pool is dense
    for (let code = min; code <= max; code += 1) {
        const payable = baseAmount + code;
        if (!occupied.has(payable)) {
            return {
                uniqueCode: code,
                payableAmount: payable,
                activeAmountLock: buildAmountLockKey(input.channelId, payable),
            };
        }
    }
    throw new Error("Semua slot kode unik aktif untuk kanal ini sedang terpakai. Silakan coba lagi beberapa saat.");
};
export const createPlatformDirectPaymentSession = async (input) => {
    const baseAmount = Math.max(1, Math.round(Number(input.baseAmount)));
    const expiryMinutes = Math.max(10, Number(input.config.expiryMinutes || 60));
    const expiresAt = new Date(Date.now() + expiryMinutes * 60 * 1000);
    // Check if an active PENDING session already exists for this order & channel
    const existingPending = await DirectPaymentSession.findOne({
        where: {
            orderId: input.orderId,
            channelId: input.channel.id,
            status: "PENDING",
            expiresAt: { [Op.gt]: new Date() },
        },
        order: [["id", "DESC"]],
    });
    if (existingPending) {
        const attempt = existingPending.paymentAttemptId
            ? await OrderPaymentAttempt.findByPk(existingPending.paymentAttemptId)
            : null;
        return { session: existingPending, attempt, replayed: true };
    }
    // Release any previous PENDING sessions for this order (e.g. if buyer switched channel)
    await DirectPaymentSession.update({ status: "CANCELLED", activeAmountLock: null, cancelledAt: new Date() }, { where: { orderId: input.orderId, status: "PENDING" } });
    let createdSession = null;
    let lastError = null;
    // Retry loop against rare concurrent unique lock collisions
    for (let retry = 0; retry < 5; retry += 1) {
        const allocated = await allocateUniquePayableAmount({
            channelId: input.channel.id,
            baseAmount,
            uniqueCodeEnabled: input.config.uniqueCodeEnabled,
            uniqueCodeMin: input.config.uniqueCodeMin,
            uniqueCodeMax: input.config.uniqueCodeMax,
        });
        let dynamicQrisPayload = null;
        if (input.channel.type === "QRIS" && input.channel.qrisStaticPayload) {
            dynamicQrisPayload = generateDynamicQrisPayload(input.channel.qrisStaticPayload, allocated.payableAmount);
        }
        const referenceCode = `DIR-${input.merchantOrderId}-${Date.now().toString(36).slice(-4).toUpperCase()}`.slice(0, 75);
        const attemptMerchantOrderId = retry === 0
            ? input.merchantOrderId.slice(0, 50)
            : `${input.merchantOrderId.slice(0, 44)}-${retry}`;
        try {
            const idempotencyKeyHash = sha256Hex(`${input.idempotencyKey}:${input.channel.id}:${retry}`);
            const requestFingerprint = sha256Hex({
                provider: "PLATFORM_DIRECT",
                channelId: input.channel.id,
                baseAmount,
                payableAmount: allocated.payableAmount,
            });
            const attempt = await OrderPaymentAttempt.create({
                orderId: input.orderId,
                provider: "PLATFORM_DIRECT",
                status: "PENDING",
                requiresManualReview: false,
                merchantOrderId: attemptMerchantOrderId,
                providerReference: referenceCode,
                paymentUrl: null,
                amount: allocated.payableAmount,
                currency: "IDR",
                expiryPeriodMinutes: expiryMinutes,
                expiresAt,
                createdAtProvider: new Date(),
                idempotencyKeyHash,
                requestFingerprint,
                providerLastCode: "DIRECT_PENDING",
                providerLastMessage: input.channel.label.slice(0, 255),
                reconcileAttemptCount: 0,
                createdByUserId: input.createdByUserId ?? null,
            });
            await OrderPaymentAttemptEvent.create({
                paymentAttemptId: Number(attempt.id),
                eventType: "CREATE_INVOICE",
                occurrenceKey: randomUUID(),
                providerCallId: randomUUID(),
                merchantOrderId: attemptMerchantOrderId,
                providerReference: referenceCode,
                amountNormalized: allocated.payableAmount,
                providerStatusCode: "PENDING",
                paymentCode: `${input.channel.type.toLowerCase()}:${input.channel.code}`.slice(0, 40),
                signatureState: "NOT_APPLICABLE",
                processingResult: "APPLIED",
                eventHash: sha256Hex({
                    referenceCode,
                    channelId: input.channel.id,
                    payableAmount: allocated.payableAmount,
                }),
                duplicateCount: 0,
            });
            createdSession = await DirectPaymentSession.create({
                orderId: input.orderId,
                paymentAttemptId: Number(attempt.id),
                referenceCode,
                channelId: input.channel.id,
                channelType: input.channel.type,
                channelLabel: input.channel.label,
                bankOrProviderCode: input.channel.code,
                accountNumber: input.channel.accountNumber || null,
                accountName: input.channel.accountName || null,
                merchantName: input.channel.merchantName || null,
                instructionText: input.channel.instructionText || null,
                baseAmount,
                uniqueCode: allocated.uniqueCode,
                payableAmount: allocated.payableAmount,
                activeAmountLock: input.config.uniqueCodeEnabled ? allocated.activeAmountLock : null,
                dynamicQrisPayload,
                staticQrImageUrl: input.channel.qrImageUrl || null,
                status: "PENDING",
                expiresAt,
            });
            // Link OrderCollectionClaim to this new attempt
            const existingClaim = await OrderCollectionClaim.findOne({
                where: { orderId: input.orderId },
            });
            if (existingClaim && String(existingClaim.claimState || "").toUpperCase() !== "PAID") {
                await existingClaim.update({
                    rail: "PLATFORM_DIRECT",
                    claimState: "CLAIMED",
                    claimSource: "PLATFORM_DIRECT_SESSION",
                    orderPaymentAttemptId: Number(attempt.id),
                });
            }
            else if (!existingClaim) {
                await OrderCollectionClaim.create({
                    orderId: input.orderId,
                    rail: "PLATFORM_DIRECT",
                    claimState: "CLAIMED",
                    claimSource: "PLATFORM_DIRECT_SESSION",
                    orderPaymentAttemptId: Number(attempt.id),
                });
            }
            return { session: createdSession, attempt, replayed: false };
        }
        catch (err) {
            lastError = err;
            const isUniqueConstraint = err?.name === "SequelizeUniqueConstraintError" ||
                String(err?.message || "").toLowerCase().includes("duplicate");
            if (!isUniqueConstraint) {
                throw err;
            }
        }
    }
    throw lastError || new Error("Gagal membuat sesi pembayaran langsung.");
};
