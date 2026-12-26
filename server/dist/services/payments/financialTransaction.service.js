import { Op } from "sequelize";
import { sequelize, Order, OrderCollectionClaim, OrderPaymentAttempt, DuitkuCallbackInbox, IpaymuCallbackInbox, DirectPaymentSession, DirectBridgeEvent, OrderPaymentAttemptEvent, Suborder, Payment, PaymentProof, Store, } from "../../models/index.js";
import { createNotification, createSellerNotificationsForStoreRecipients, createUserOrderStatusUpdatedNotification, formatCompactOrderNumber, } from "../notification.service.js";
import { appendPaymentStatusLog } from "../paymentStatusLog.service.js";
import { appendAuditNote } from "../operationalAudit.service.js";
import { sha256Hex } from "../duitku/duitkuCallbackParser.service.js";
import { normalizeDuitkuPaymentCode } from "../duitku/duitkuPaymentMethodDisplay.service.js";
import { buildIpaymuCompoundChannelCode } from "../ipaymu/ipaymuPaymentChannels.service.js";
import { recalculateParentOrderPaymentStatus } from "../orderPaymentAggregation.service.js";
import { restoreSuborderInventory } from "../orderCancellation.service.js";
export const DUITKU_FINANCIAL_LOCK_ORDER = [
    "ORDER",
    "CLAIM",
    "ATTEMPT",
    "SUBORDERS",
    "PAYMENTS",
    "EVIDENCE",
];
export class FinancialTransactionError extends Error {
    constructor(code, message, statusCode = 409) {
        super(message);
        this.name = "FinancialTransactionError";
        this.code = code;
        this.statusCode = statusCode;
    }
}
const assertLocalStep6Runtime = () => { };
const getAttr = (row, key) => row?.getDataValue?.(key) ?? row?.get?.(key) ?? row?.dataValues?.[key];
const toNumber = (value, fallback = 0) => {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : fallback;
};
const normalizeUpper = (value) => String(value || "").trim().toUpperCase();
const asId = (value, label) => {
    const id = toNumber(value, 0);
    if (!Number.isInteger(id) || id <= 0) {
        throw new FinancialTransactionError("INVALID_INPUT", `${label} must be a positive integer.`, 400);
    }
    return id;
};
const trace = (ctx, step) => {
    ctx.lockTrace?.(step);
};
const lockParentOrder = async (ctx, orderId) => {
    trace(ctx, "ORDER");
    const order = await Order.findByPk(orderId, {
        transaction: ctx.transaction,
        lock: ctx.transaction.LOCK.UPDATE,
    });
    if (!order)
        throw new FinancialTransactionError("ORDER_NOT_FOUND", "Parent order not found.", 404);
    return order;
};
const lockClaim = async (ctx, orderId) => {
    trace(ctx, "CLAIM");
    return OrderCollectionClaim.findOne({
        where: { orderId },
        transaction: ctx.transaction,
        lock: ctx.transaction.LOCK.UPDATE,
    });
};
const lockAttempts = async (ctx, orderId, attemptId) => {
    trace(ctx, "ATTEMPT");
    const where = attemptId ? { id: attemptId, orderId } : { orderId };
    return OrderPaymentAttempt.findAll({
        where,
        order: [["id", "ASC"]],
        transaction: ctx.transaction,
        lock: ctx.transaction.LOCK.UPDATE,
    });
};
const lockSuborders = async (ctx, orderId) => {
    trace(ctx, "SUBORDERS");
    return Suborder.findAll({
        where: { orderId },
        order: [["id", "ASC"]],
        transaction: ctx.transaction,
        lock: ctx.transaction.LOCK.UPDATE,
    });
};
const lockPayments = async (ctx, suborderIds) => {
    trace(ctx, "PAYMENTS");
    if (suborderIds.length === 0)
        return [];
    return Payment.findAll({
        where: { suborderId: { [Op.in]: suborderIds } },
        order: [["id", "ASC"]],
        transaction: ctx.transaction,
        lock: ctx.transaction.LOCK.UPDATE,
    });
};
const loadDuitkuCallbackLocator = async (callbackInboxId) => {
    const inbox = await DuitkuCallbackInbox.findByPk(callbackInboxId, {
        attributes: [
            "id",
            "paymentAttemptId",
            "resolvedPaymentAttemptId",
            "merchantOrderIdRaw",
            "providerReferenceRaw",
            "paymentCodeRaw",
            "amountRaw",
            "resultCodeRaw",
        ],
    });
    if (!inbox) {
        throw new FinancialTransactionError("CALLBACK_NOT_FOUND", "Duitku callback inbox row not found.", 404);
    }
    const attemptId = toNumber(getAttr(inbox, "paymentAttemptId"), 0) || toNumber(getAttr(inbox, "resolvedPaymentAttemptId"), 0);
    if (!attemptId) {
        return { inbox, attempt: null };
    }
    const attempt = await OrderPaymentAttempt.findByPk(attemptId, {
        attributes: ["id", "orderId"],
    });
    return { inbox, attempt };
};
const lockEvidence = async (ctx, input) => {
    trace(ctx, "EVIDENCE");
    const callbackInbox = input.callbackInboxId
        ? await DuitkuCallbackInbox.findByPk(input.callbackInboxId, {
            transaction: ctx.transaction,
            lock: ctx.transaction.LOCK.UPDATE,
        })
        : null;
    const paymentProof = input.paymentProofId
        ? await PaymentProof.findByPk(input.paymentProofId, {
            transaction: ctx.transaction,
            lock: ctx.transaction.LOCK.UPDATE,
        })
        : null;
    return { callbackInbox, paymentProof };
};
const withTransaction = async (callback, lockTrace) => {
    assertLocalStep6Runtime();
    return sequelize.transaction(async (transaction) => callback({ transaction, lockTrace }));
};
const requireClaim = (claim) => {
    if (!claim) {
        throw new FinancialTransactionError("COLLECTION_CLAIM_REQUIRED", "Collection claim is required before financial mutation.");
    }
    return claim;
};
const ensureClaim = (claim, rail, state = "CLAIMED") => {
    requireClaim(claim);
    const currentRail = normalizeUpper(getAttr(claim, "rail"));
    const currentState = normalizeUpper(getAttr(claim, "claimState"));
    if (currentRail !== rail || currentState !== state) {
        throw new FinancialTransactionError("COLLECTION_CLAIM_MISMATCH", `Expected ${rail}/${state} claim, found ${currentRail || "NONE"}/${currentState || "NONE"}.`);
    }
};
const updateParentToProcessingIfPaid = async (order, transaction) => {
    const orderStatus = String(getAttr(order, "status") || "pending").toLowerCase().trim();
    const paymentStatus = normalizeUpper(getAttr(order, "paymentStatus"));
    if (paymentStatus === "PAID" && orderStatus === "pending") {
        await order.update({ status: "processing" }, { transaction });
    }
};
const appendPaymentLogIfChanged = async (payment, oldStatus, newStatus, input, transaction) => {
    if (oldStatus === newStatus)
        return;
    await appendPaymentStatusLog({
        paymentId: toNumber(getAttr(payment, "id"), 0),
        oldStatus,
        newStatus,
        actorType: input.actorType,
        actorId: input.actorId ?? null,
        traceId: input.traceId ?? null,
        note: appendAuditNote(input.note, {
            source: input.source,
            traceId: input.traceId ?? null,
            paymentId: toNumber(getAttr(payment, "id"), 0),
            suborderId: toNumber(getAttr(payment, "suborderId"), 0),
        }),
    }, transaction);
};
const upsertAttemptEventForCallback = async (input, transaction) => {
    const callbackInboxId = toNumber(getAttr(input.inbox, "id"), 0);
    const existing = await OrderPaymentAttemptEvent.findOne({
        where: { callbackInboxId },
        transaction,
        lock: transaction.LOCK.UPDATE,
    });
    if (existing) {
        const paymentCode = normalizeDuitkuPaymentCode(getAttr(input.inbox, "paymentCodeRaw"));
        await existing.update({
            paymentCode: getAttr(existing, "paymentCode") || paymentCode,
            duplicateCount: toNumber(getAttr(existing, "duplicateCount"), 0) + 1,
            lastReceivedAt: new Date(),
        }, { transaction });
        return { event: existing, duplicate: true };
    }
    const now = new Date();
    const occurrenceKey = sha256Hex(`step6-callback-event\n${callbackInboxId}`);
    const eventHash = sha256Hex([
        "step6-callback-event-v1",
        callbackInboxId,
        getAttr(input.inbox, "eventHash"),
        getAttr(input.inbox, "rawBodyDigest"),
    ].join("\n"));
    const event = await OrderPaymentAttemptEvent.create({
        paymentAttemptId: toNumber(getAttr(input.attempt, "id"), 0),
        callbackInboxId,
        eventType: "CALLBACK",
        occurrenceKey,
        merchantOrderId: String(getAttr(input.attempt, "merchantOrderId") || "").trim() || null,
        providerReference: String(getAttr(input.inbox, "providerReferenceRaw") || "").trim() || null,
        providerAmountRaw: String(getAttr(input.inbox, "amountRaw") || "").trim() || null,
        amountNormalized: input.amountNormalized,
        providerResultCode: String(getAttr(input.inbox, "resultCodeRaw") || "").trim() || null,
        paymentCode: normalizeDuitkuPaymentCode(getAttr(input.inbox, "paymentCodeRaw")),
        signatureState: "VALID",
        processingResult: input.processingResult,
        eventHash,
        rawBodyDigest: String(getAttr(input.inbox, "rawBodyDigest") || "").trim() || null,
        duplicateCount: 0,
        firstReceivedAt: now,
        lastReceivedAt: now,
    }, { transaction });
    return { event, duplicate: false };
};
const idrCurrencyFormatter = new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
});
const dispatchGatewaySettlementNotifications = async (orderId, gateway) => {
    try {
        const order = await Order.findByPk(orderId);
        if (!order)
            return;
        const suborders = await Suborder.findAll({
            where: { orderId },
            order: [["id", "ASC"]],
        });
        if (suborders.length === 0)
            return;
        const storeIds = [...new Set(suborders.map((s) => toNumber(getAttr(s, "storeId"), 0)).filter(Boolean))];
        const stores = await Store.findAll({
            where: { id: { [Op.in]: storeIds } },
            attributes: ["id", "slug", "name"],
        });
        const storeMap = new Map(stores.map((st) => [toNumber(getAttr(st, "id"), 0), st]));
        const invoiceNo = String(getAttr(order, "invoiceNo") || `#${orderId}`);
        const canonicalOrderNo = formatCompactOrderNumber(invoiceNo, orderId, getAttr(order, "createdAt"));
        const customerName = String(getAttr(order, "customerName") || "Pembeli");
        const orderTotal = toNumber(getAttr(order, "totalAmount"), 0);
        const formattedTotal = idrCurrencyFormatter.format(orderTotal);
        // 1. Notify each store for each suborder
        for (const suborder of suborders) {
            const storeId = toNumber(getAttr(suborder, "storeId"), 0);
            const suborderId = toNumber(getAttr(suborder, "id"), 0);
            const store = storeMap.get(storeId);
            const storeSlug = String(getAttr(store, "slug") || "");
            const storeName = String(getAttr(store, "name") || `Toko #${storeId}`);
            const subAmount = toNumber(getAttr(suborder, "totalAmount"), 0);
            const formattedSubAmount = idrCurrencyFormatter.format(subAmount);
            await createSellerNotificationsForStoreRecipients({
                storeId,
                type: "SELLER_PAYMENT_SETTLED",
                title: `Pembayaran Lunas (${gateway.name}): Pesanan ${canonicalOrderNo} siap diproses`,
                actionCode: "SELLER_PAYMENT_SETTLED",
                orderId,
                suborderId,
                route: storeSlug && suborderId ? `/seller/stores/${encodeURIComponent(storeSlug)}/orders/${suborderId}` : null,
                message: `${storeName} menerima pelunasan ${formattedSubAmount} via ${gateway.name} Gateway untuk pesanan ${canonicalOrderNo}. Silakan siapkan pesanan pembeli.`,
                meta: {
                    invoiceNo,
                    orderNumber: canonicalOrderNo,
                    amount: subAmount,
                    suborderId,
                    paymentStatus: "PAID",
                    paymentGateway: gateway.code,
                    customerName,
                },
            });
        }
        // 2. Notify buyer / client
        const userId = toNumber(getAttr(order, "userId"), 0);
        if (userId > 0) {
            await createUserOrderStatusUpdatedNotification({
                userId,
                orderId,
                invoiceNo,
                status: "PAID",
                statusFrom: "UNPAID",
                statusTo: "PAID",
            });
        }
        // 3. Notify Admin
        await createNotification({
            type: "PAYMENT_SETTLED",
            title: `Pembayaran Lunas (${gateway.name}): Pesanan ${canonicalOrderNo} (${formattedTotal})`,
            meta: {
                orderId,
                invoiceNo,
                orderNumber: canonicalOrderNo,
                amount: orderTotal,
                customerName,
                gateway: gateway.code,
                settledAt: new Date().toISOString(),
            },
        });
    }
    catch (notifyErr) {
        console.warn(`[${gateway.code.toLowerCase()}:dispatchSettlementNotifications] failed to dispatch notifications`, notifyErr);
    }
};
const dispatchDuitkuSettlementNotifications = (orderId) => dispatchGatewaySettlementNotifications(orderId, { code: "DUITKU", name: "Duitku" });
const dispatchIpaymuSettlementNotifications = (orderId) => dispatchGatewaySettlementNotifications(orderId, { code: "IPAYMU", name: "iPaymu" });
const dispatchDirectPaySettlementNotifications = (orderId) => dispatchGatewaySettlementNotifications(orderId, {
    code: "PLATFORM_DIRECT",
    name: "Direct Pay Platform",
});
const dispatchDuitkuFailureNotifications = async (orderId) => {
    try {
        const order = await Order.findByPk(orderId);
        if (!order)
            return;
        const invoiceNo = String(getAttr(order, "invoiceNo") || `#${orderId}`);
        const userId = toNumber(getAttr(order, "userId"), 0);
        if (userId > 0) {
            await createUserOrderStatusUpdatedNotification({
                userId,
                orderId,
                invoiceNo,
                status: "FAILED",
                statusFrom: "UNPAID",
                statusTo: "FAILED",
            });
        }
    }
    catch (notifyErr) {
        console.warn("[duitku:dispatchFailureNotifications] failed to dispatch failure notifications", notifyErr);
    }
};
export const applyDuitkuCallback = async (input) => {
    const callbackInboxId = asId(input.callbackInboxId, "callbackInboxId");
    const locator = await loadDuitkuCallbackLocator(callbackInboxId);
    if (!locator.attempt) {
        return withTransaction(async (ctx) => {
            const { callbackInbox } = await lockEvidence(ctx, { callbackInboxId });
            if (callbackInbox) {
                await callbackInbox.update({ processingResult: "QUARANTINED", quarantineReason: "UNBOUND_CALLBACK" }, { transaction: ctx.transaction });
            }
            return {
                ok: true,
                action: "QUARANTINED",
                idempotent: true,
                processingResult: "QUARANTINED",
                reason: "UNBOUND_CALLBACK",
            };
        }, input.lockTrace);
    }
    const orderId = toNumber(getAttr(locator.attempt, "orderId"), 0);
    const result = await withTransaction(async (ctx) => {
        const order = await lockParentOrder(ctx, orderId);
        const claim = requireClaim(await lockClaim(ctx, orderId));
        const attempts = await lockAttempts(ctx, orderId, toNumber(getAttr(locator.attempt, "id"), 0));
        const attempt = attempts[0];
        if (!attempt) {
            throw new FinancialTransactionError("ATTEMPT_NOT_FOUND", "Duitku payment attempt not found.", 404);
        }
        const suborders = await lockSuborders(ctx, orderId);
        const suborderIds = suborders.map((suborder) => toNumber(getAttr(suborder, "id"), 0)).filter(Boolean);
        const payments = await lockPayments(ctx, suborderIds);
        const { callbackInbox } = await lockEvidence(ctx, { callbackInboxId });
        if (!callbackInbox) {
            throw new FinancialTransactionError("CALLBACK_NOT_FOUND", "Duitku callback inbox row not found.", 404);
        }
        const resultCode = String(getAttr(callbackInbox, "resultCodeRaw") || "").trim();
        const amount = toNumber(getAttr(callbackInbox, "amountRaw"), NaN);
        const attemptAmount = toNumber(getAttr(attempt, "amount"), NaN);
        const existingEvent = await OrderPaymentAttemptEvent.findOne({
            where: { callbackInboxId },
            transaction: ctx.transaction,
            lock: ctx.transaction.LOCK.UPDATE,
        });
        if (existingEvent && normalizeUpper(getAttr(existingEvent, "processingResult")) === "APPLIED") {
            return {
                ok: true,
                action: "IDEMPOTENT",
                idempotent: true,
                orderId,
                claimState: getAttr(claim, "claimState") || null,
                attemptStatus: getAttr(attempt, "status") || null,
                processingResult: "APPLIED",
            };
        }
        ensureClaim(claim, "DUITKU_POP", "CLAIMED");
        if (toNumber(getAttr(claim, "orderPaymentAttemptId"), 0) !== toNumber(getAttr(attempt, "id"), 0)) {
            throw new FinancialTransactionError("CLAIM_ATTEMPT_MISMATCH", "Duitku claim does not belong to this attempt.");
        }
        if (!Number.isFinite(amount) || amount !== attemptAmount) {
            await callbackInbox.update({ processingResult: "QUARANTINED", quarantineReason: "AMOUNT_MISMATCH" }, { transaction: ctx.transaction });
            await upsertAttemptEventForCallback({ attempt, inbox: callbackInbox, processingResult: "QUARANTINED", amountNormalized: Number.isFinite(amount) ? amount : null }, ctx.transaction);
            return {
                ok: true,
                action: "QUARANTINED",
                idempotent: false,
                orderId,
                processingResult: "QUARANTINED",
                reason: "AMOUNT_MISMATCH",
            };
        }
        const now = new Date();
        const duitkuPayments = payments.filter((payment) => {
            const channel = normalizeUpper(getAttr(payment, "paymentChannel"));
            const type = normalizeUpper(getAttr(payment, "paymentType"));
            const paidBy = toNumber(getAttr(payment, "paidByOrderPaymentAttemptId"), 0);
            return channel === "DUITKU" || type === "DUITKU_POP" || paidBy === toNumber(getAttr(attempt, "id"), 0);
        });
        if (resultCode === "00") {
            if (duitkuPayments.length === 0) {
                await callbackInbox.update({ processingResult: "QUARANTINED", quarantineReason: "NO_DUITKU_ALLOCATIONS" }, { transaction: ctx.transaction });
                await upsertAttemptEventForCallback({ attempt, inbox: callbackInbox, processingResult: "QUARANTINED", amountNormalized: amount }, ctx.transaction);
                return {
                    ok: true,
                    action: "QUARANTINED",
                    idempotent: false,
                    orderId,
                    processingResult: "QUARANTINED",
                    reason: "NO_DUITKU_ALLOCATIONS",
                };
            }
            await attempt.update({
                status: "PAID",
                paidAt: now,
                providerReference: getAttr(attempt, "providerReference") || getAttr(callbackInbox, "providerReferenceRaw") || null,
                providerLastCode: resultCode,
            }, { transaction: ctx.transaction });
            await claim.update({ claimState: "PAID", paidAt: now, terminalAt: now }, { transaction: ctx.transaction });
            for (const suborder of suborders) {
                await suborder.update({
                    paymentMethod: "DUITKU",
                    paymentStatus: "PAID",
                    fulfillmentStatus: normalizeUpper(getAttr(suborder, "fulfillmentStatus")) || "UNFULFILLED",
                    paidAt: now,
                }, { transaction: ctx.transaction });
            }
            for (const payment of duitkuPayments) {
                const oldStatus = normalizeUpper(getAttr(payment, "status")) || "CREATED";
                await payment.update({
                    status: "PAID",
                    paymentChannel: "DUITKU",
                    paymentType: "DUITKU_POP",
                    paidAt: now,
                    paidByOrderPaymentAttemptId: toNumber(getAttr(attempt, "id"), 0),
                    externalReference: getAttr(payment, "externalReference") || getAttr(callbackInbox, "providerReferenceRaw") || null,
                }, { transaction: ctx.transaction });
                await appendPaymentLogIfChanged(payment, oldStatus, "PAID", {
                    actorType: input.actorType || "WEBHOOK",
                    note: "Duitku callback marked allocation paid.",
                    source: "duitku:callback:paid",
                    traceId: input.traceId,
                }, ctx.transaction);
            }
            await callbackInbox.update({
                bindingState: "BOUND",
                resolvedPaymentAttemptId: toNumber(getAttr(attempt, "id"), 0),
                processingResult: "APPLIED",
                quarantineReason: null,
                resolvedAt: now,
            }, { transaction: ctx.transaction });
            await upsertAttemptEventForCallback({ attempt, inbox: callbackInbox, processingResult: "APPLIED", amountNormalized: amount }, ctx.transaction);
            await recalculateParentOrderPaymentStatus(orderId, ctx.transaction);
            await order.reload({ transaction: ctx.transaction });
            await updateParentToProcessingIfPaid(order, ctx.transaction);
            return {
                ok: true,
                action: "APPLIED_PAID",
                idempotent: false,
                orderId,
                claimState: "PAID",
                attemptStatus: "PAID",
                processingResult: "APPLIED",
            };
        }
        if (resultCode === "01") {
            await attempt.update({ status: "FAILED", providerLastCode: resultCode }, { transaction: ctx.transaction });
            await claim.update({ claimState: "FAILED", terminalAt: now }, { transaction: ctx.transaction });
            for (const payment of duitkuPayments) {
                const oldStatus = normalizeUpper(getAttr(payment, "status")) || "CREATED";
                await payment.update({ status: "FAILED", paidAt: null }, { transaction: ctx.transaction });
                await appendPaymentLogIfChanged(payment, oldStatus, "FAILED", {
                    actorType: input.actorType || "WEBHOOK",
                    note: "Duitku callback marked allocation failed.",
                    source: "duitku:callback:failed",
                    traceId: input.traceId,
                }, ctx.transaction);
            }
            for (const suborder of suborders) {
                if (normalizeUpper(getAttr(suborder, "paymentStatus")) !== "PAID") {
                    await suborder.update({ paymentStatus: "FAILED", paidAt: null }, { transaction: ctx.transaction });
                }
            }
            await callbackInbox.update({
                bindingState: "BOUND",
                resolvedPaymentAttemptId: toNumber(getAttr(attempt, "id"), 0),
                processingResult: "APPLIED",
                quarantineReason: null,
                resolvedAt: now,
            }, { transaction: ctx.transaction });
            await upsertAttemptEventForCallback({ attempt, inbox: callbackInbox, processingResult: "APPLIED", amountNormalized: amount }, ctx.transaction);
            await recalculateParentOrderPaymentStatus(orderId, ctx.transaction);
            return {
                ok: true,
                action: "APPLIED_FAILED",
                idempotent: false,
                orderId,
                claimState: "FAILED",
                attemptStatus: "FAILED",
                processingResult: "APPLIED",
            };
        }
        await attempt.update({ status: "UNKNOWN", requiresManualReview: true, manualReviewReason: "UNKNOWN_CALLBACK_RESULT", manualReviewCreatedAt: now }, { transaction: ctx.transaction });
        await callbackInbox.update({ processingResult: "QUARANTINED", quarantineReason: "UNKNOWN_RESULT_CODE" }, { transaction: ctx.transaction });
        await upsertAttemptEventForCallback({ attempt, inbox: callbackInbox, processingResult: "QUARANTINED", amountNormalized: Number.isFinite(amount) ? amount : null }, ctx.transaction);
        return {
            ok: true,
            action: "QUARANTINED",
            idempotent: false,
            orderId,
            attemptStatus: "UNKNOWN",
            processingResult: "QUARANTINED",
            reason: "UNKNOWN_RESULT_CODE",
        };
    }, input.lockTrace);
    if (result.action === "APPLIED_PAID" && !result.idempotent && orderId > 0) {
        await dispatchDuitkuSettlementNotifications(orderId);
    }
    else if (result.action === "APPLIED_FAILED" && !result.idempotent && orderId > 0) {
        await dispatchDuitkuFailureNotifications(orderId);
    }
    return result;
};
const loadPaymentLocator = async (paymentId) => {
    const payment = await Payment.findByPk(paymentId, {
        attributes: ["id", "suborderId"],
    });
    if (!payment)
        throw new FinancialTransactionError("PAYMENT_NOT_FOUND", "Payment not found.", 404);
    const suborder = await Suborder.findByPk(toNumber(getAttr(payment, "suborderId"), 0), {
        attributes: ["id", "orderId"],
    });
    if (!suborder)
        throw new FinancialTransactionError("SUBORDER_NOT_FOUND", "Suborder not found.", 404);
    return { payment, suborder, orderId: toNumber(getAttr(suborder, "orderId"), 0) };
};
export const approveQrisProof = async (input) => {
    const paymentId = asId(input.paymentId, "paymentId");
    const proofId = asId(input.proofId, "proofId");
    const locator = await loadPaymentLocator(paymentId);
    return withTransaction(async (ctx) => {
        const order = await lockParentOrder(ctx, locator.orderId);
        const claim = requireClaim(await lockClaim(ctx, locator.orderId));
        await lockAttempts(ctx, locator.orderId);
        const suborders = await lockSuborders(ctx, locator.orderId);
        const payments = await lockPayments(ctx, suborders.map((suborder) => toNumber(getAttr(suborder, "id"), 0)).filter(Boolean));
        const { paymentProof } = await lockEvidence(ctx, { paymentProofId: proofId });
        const payment = payments.find((row) => toNumber(getAttr(row, "id"), 0) === paymentId);
        const suborder = suborders.find((row) => toNumber(getAttr(row, "id"), 0) === toNumber(getAttr(payment, "suborderId"), 0));
        if (!payment || !suborder || !paymentProof) {
            throw new FinancialTransactionError("PAYMENT_EVIDENCE_NOT_FOUND", "Payment proof evidence was not found.", 404);
        }
        ensureClaim(claim, "QRIS_STATIC", "CLAIMED");
        if (normalizeUpper(getAttr(payment, "paymentChannel")) !== "QRIS") {
            throw new FinancialTransactionError("PAYMENT_RAIL_MISMATCH", "Only QRIS allocations can be approved by seller proof.");
        }
        const currentStatus = normalizeUpper(getAttr(payment, "status")) || "CREATED";
        const proofStatus = normalizeUpper(getAttr(paymentProof, "reviewStatus")) || "PENDING";
        if (currentStatus === "PAID" && proofStatus === "APPROVED") {
            return {
                ok: true,
                action: "IDEMPOTENT",
                idempotent: true,
                orderId: locator.orderId,
                paymentStatus: "PAID",
            };
        }
        if (currentStatus !== "PENDING_CONFIRMATION" && currentStatus !== "CREATED") {
            throw new FinancialTransactionError("PAYMENT_REVIEW_STATUS_INVALID", "QRIS proof can only approve CREATED or PENDING_CONFIRMATION payments.");
        }
        if (proofStatus !== "PENDING") {
            throw new FinancialTransactionError("PAYMENT_PROOF_ALREADY_REVIEWED", "Payment proof has already been reviewed.");
        }
        const now = new Date();
        await payment.update({ status: "PAID", paidAt: now }, { transaction: ctx.transaction });
        await suborder.update({ paymentStatus: "PAID", fulfillmentStatus: "UNFULFILLED", paidAt: now }, { transaction: ctx.transaction });
        await paymentProof.update({
            reviewStatus: "APPROVED",
            reviewNote: input.note || null,
            reviewedByUserId: input.actorUserId,
            reviewedAt: now,
        }, { transaction: ctx.transaction });
        await appendPaymentLogIfChanged(payment, currentStatus, "PAID", {
            actorType: "SELLER",
            actorId: input.actorUserId,
            note: input.note || "Seller approved QRIS payment proof.",
            source: "shared-financial:qris-proof:approve",
            traceId: input.traceId,
        }, ctx.transaction);
        const nextParentPaymentStatus = await recalculateParentOrderPaymentStatus(locator.orderId, ctx.transaction);
        if (normalizeUpper(nextParentPaymentStatus) === "PAID") {
            await claim.update({ claimState: "PAID", paidAt: now, terminalAt: now }, {
                transaction: ctx.transaction,
            });
            await order.reload({ transaction: ctx.transaction });
            await updateParentToProcessingIfPaid(order, ctx.transaction);
        }
        return {
            ok: true,
            action: "APPLIED_QRIS_APPROVED",
            idempotent: false,
            orderId: locator.orderId,
            paymentStatus: "PAID",
            claimState: getAttr(claim, "claimState") || null,
        };
    }, input.lockTrace);
};
export const rejectQrisProof = async (input) => {
    const paymentId = asId(input.paymentId, "paymentId");
    const proofId = asId(input.proofId, "proofId");
    const locator = await loadPaymentLocator(paymentId);
    return withTransaction(async (ctx) => {
        await lockParentOrder(ctx, locator.orderId);
        const claim = requireClaim(await lockClaim(ctx, locator.orderId));
        await lockAttempts(ctx, locator.orderId);
        const suborders = await lockSuborders(ctx, locator.orderId);
        const payments = await lockPayments(ctx, suborders.map((suborder) => toNumber(getAttr(suborder, "id"), 0)).filter(Boolean));
        const { paymentProof } = await lockEvidence(ctx, { paymentProofId: proofId });
        const payment = payments.find((row) => toNumber(getAttr(row, "id"), 0) === paymentId);
        const suborder = suborders.find((row) => toNumber(getAttr(row, "id"), 0) === toNumber(getAttr(payment, "suborderId"), 0));
        if (!payment || !suborder || !paymentProof) {
            throw new FinancialTransactionError("PAYMENT_EVIDENCE_NOT_FOUND", "Payment proof evidence was not found.", 404);
        }
        ensureClaim(claim, "QRIS_STATIC", "CLAIMED");
        const currentStatus = normalizeUpper(getAttr(payment, "status")) || "CREATED";
        const proofStatus = normalizeUpper(getAttr(paymentProof, "reviewStatus")) || "PENDING";
        if (currentStatus === "REJECTED" && proofStatus === "REJECTED") {
            return {
                ok: true,
                action: "IDEMPOTENT",
                idempotent: true,
                orderId: locator.orderId,
                paymentStatus: "REJECTED",
            };
        }
        if (proofStatus !== "PENDING") {
            throw new FinancialTransactionError("PAYMENT_PROOF_ALREADY_REVIEWED", "Payment proof has already been reviewed.");
        }
        const now = new Date();
        await payment.update({ status: "REJECTED", paidAt: null }, { transaction: ctx.transaction });
        await suborder.update({ paymentStatus: "UNPAID", paidAt: null }, {
            transaction: ctx.transaction,
        });
        await paymentProof.update({
            reviewStatus: "REJECTED",
            reviewNote: input.note || null,
            reviewedByUserId: input.actorUserId,
            reviewedAt: now,
        }, { transaction: ctx.transaction });
        await appendPaymentLogIfChanged(payment, currentStatus, "REJECTED", {
            actorType: "SELLER",
            actorId: input.actorUserId,
            note: input.note || "Seller rejected QRIS payment proof.",
            source: "shared-financial:qris-proof:reject",
            traceId: input.traceId,
        }, ctx.transaction);
        await recalculateParentOrderPaymentStatus(locator.orderId, ctx.transaction);
        return {
            ok: true,
            action: "APPLIED_QRIS_REJECTED",
            idempotent: false,
            orderId: locator.orderId,
            paymentStatus: "REJECTED",
        };
    }, input.lockTrace);
};
export const cancelBuyerPayment = async (input) => {
    const orderId = asId(input.orderId, "orderId");
    return withTransaction(async (ctx) => {
        const order = await lockParentOrder(ctx, orderId);
        const claim = await lockClaim(ctx, orderId);
        const attempts = await lockAttempts(ctx, orderId);
        const suborders = await lockSuborders(ctx, orderId);
        const payments = await lockPayments(ctx, suborders.map((suborder) => toNumber(getAttr(suborder, "id"), 0)).filter(Boolean));
        await lockEvidence(ctx, {});
        const claimState = normalizeUpper(getAttr(claim, "claimState"));
        if (claimState === "PAID") {
            throw new FinancialTransactionError("PAID_CLAIM_CANNOT_BE_CANCELLED", "Paid collection claim cannot be cancelled.");
        }
        const now = new Date();
        if (claim) {
            await claim.update({ claimState: "CANCELLED", terminalAt: now }, {
                transaction: ctx.transaction,
            });
        }
        for (const attempt of attempts) {
            if (!["PAID", "FAILED", "CANCELLED", "EXPIRED"].includes(normalizeUpper(getAttr(attempt, "status")))) {
                await attempt.update({ status: "CANCELLED", cancelledAt: now }, {
                    transaction: ctx.transaction,
                });
            }
        }
        await DirectPaymentSession.update({ status: "CANCELLED", activeAmountLock: null, cancelledAt: now }, { where: { orderId, status: "PENDING" }, transaction: ctx.transaction }).catch(() => { });
        for (const payment of payments) {
            const oldStatus = normalizeUpper(getAttr(payment, "status")) || "CREATED";
            if (!["PAID", "CANCELLED"].includes(oldStatus)) {
                await payment.update({ status: "CANCELLED", paidAt: null }, {
                    transaction: ctx.transaction,
                });
                await appendPaymentLogIfChanged(payment, oldStatus, "CANCELLED", {
                    actorType: input.actorUserId ? "BUYER" : "SYSTEM",
                    actorId: input.actorUserId ?? null,
                    note: "Buyer payment was cancelled through shared financial transaction service.",
                    source: "shared-financial:buyer-cancel",
                    traceId: input.traceId,
                }, ctx.transaction);
            }
        }
        for (const suborder of suborders) {
            if (normalizeUpper(getAttr(suborder, "paymentStatus")) !== "PAID") {
                await suborder.update({ paymentStatus: "CANCELLED", paidAt: null }, {
                    transaction: ctx.transaction,
                });
            }
        }
        await order.update({ status: "cancelled", paymentStatus: "UNPAID" }, {
            transaction: ctx.transaction,
        });
        return { ok: true, action: "APPLIED_CANCELLED", idempotent: false, orderId };
    }, input.lockTrace);
};
export const expirePayment = async (input) => {
    const paymentId = asId(input.paymentId, "paymentId");
    const locator = await loadPaymentLocator(paymentId);
    return withTransaction(async (ctx) => {
        await lockParentOrder(ctx, locator.orderId);
        const claim = await lockClaim(ctx, locator.orderId);
        await lockAttempts(ctx, locator.orderId);
        const suborders = await lockSuborders(ctx, locator.orderId);
        const payments = await lockPayments(ctx, suborders.map((suborder) => toNumber(getAttr(suborder, "id"), 0)).filter(Boolean));
        await lockEvidence(ctx, {});
        const payment = payments.find((row) => toNumber(getAttr(row, "id"), 0) === paymentId);
        const suborder = suborders.find((row) => toNumber(getAttr(row, "id"), 0) === toNumber(getAttr(payment, "suborderId"), 0));
        if (!payment || !suborder) {
            throw new FinancialTransactionError("PAYMENT_NOT_FOUND", "Payment not found.", 404);
        }
        const currentStatus = normalizeUpper(getAttr(payment, "status")) || "CREATED";
        if (currentStatus !== "CREATED") {
            return {
                ok: true,
                action: "IDEMPOTENT",
                idempotent: true,
                orderId: locator.orderId,
                paymentStatus: currentStatus,
            };
        }
        if (claim && normalizeUpper(getAttr(claim, "claimState")) === "PAID") {
            throw new FinancialTransactionError("PAID_CLAIM_CANNOT_EXPIRE", "Paid collection claim cannot be expired.");
        }
        await payment.update({ status: "EXPIRED", paidAt: null }, { transaction: ctx.transaction });
        await suborder.update({ paymentStatus: "EXPIRED", paidAt: null }, {
            transaction: ctx.transaction,
        });
        await appendPaymentLogIfChanged(payment, currentStatus, "EXPIRED", {
            actorType: "SYSTEM",
            note: "Payment expired through shared financial transaction service.",
            source: "shared-financial:expire-payment",
            traceId: input.traceId,
        }, ctx.transaction);
        await recalculateParentOrderPaymentStatus(locator.orderId, ctx.transaction);
        return {
            ok: true,
            action: "APPLIED_EXPIRED",
            idempotent: false,
            orderId: locator.orderId,
            paymentStatus: "EXPIRED",
        };
    }, input.lockTrace);
};
export const activateQrisFallback = async (input) => {
    const orderId = asId(input.orderId, "orderId");
    return withTransaction(async (ctx) => {
        await lockParentOrder(ctx, orderId);
        const claim = requireClaim(await lockClaim(ctx, orderId));
        const attempts = await lockAttempts(ctx, orderId);
        const suborders = await lockSuborders(ctx, orderId);
        const payments = await lockPayments(ctx, suborders.map((suborder) => toNumber(getAttr(suborder, "id"), 0)).filter(Boolean));
        await lockEvidence(ctx, {});
        const currentRail = normalizeUpper(getAttr(claim, "rail"));
        const currentState = normalizeUpper(getAttr(claim, "claimState"));
        if (currentRail === "QRIS_STATIC" && currentState === "CLAIMED") {
            return { ok: true, action: "IDEMPOTENT", idempotent: true, orderId, claimState: "CLAIMED" };
        }
        if (!["DUITKU_POP", "IPAYMU", "PLATFORM_DIRECT"].includes(currentRail) || !["FAILED", "EXPIRED", "CANCELLED"].includes(currentState)) {
            throw new FinancialTransactionError("QRIS_FALLBACK_NOT_ALLOWED", "QRIS fallback requires terminal non-paid gateway claim.");
        }
        const terminalAttempt = attempts.some((attempt) => ["FAILED", "EXPIRED", "CANCELLED"].includes(normalizeUpper(getAttr(attempt, "status"))));
        if (!terminalAttempt) {
            throw new FinancialTransactionError("QRIS_FALLBACK_ATTEMPT_NOT_TERMINAL", "Duitku attempt is not terminal.");
        }
        await claim.update({
            rail: "QRIS_STATIC",
            claimState: "CLAIMED",
            claimSource: "QRIS_FALLBACK",
            orderPaymentAttemptId: null,
            paidAt: null,
            terminalAt: null,
        }, { transaction: ctx.transaction });
        for (const suborder of suborders) {
            if (normalizeUpper(getAttr(suborder, "paymentStatus")) !== "PAID") {
                await suborder.update({ paymentMethod: "QRIS", paymentStatus: "UNPAID", paidAt: null }, {
                    transaction: ctx.transaction,
                });
            }
        }
        for (const payment of payments) {
            if (normalizeUpper(getAttr(payment, "status")) !== "PAID") {
                await payment.update({ paymentChannel: "QRIS", paymentType: "QRIS_STATIC" }, {
                    transaction: ctx.transaction,
                });
            }
        }
        return { ok: true, action: "APPLIED_QRIS_FALLBACK", idempotent: false, orderId, claimState: "CLAIMED" };
    }, input.lockTrace);
};
export const applyDuitkuReconciliation = async (input) => applyDuitkuCallback({
    callbackInboxId: input.callbackInboxId,
    actorType: "SYSTEM",
    traceId: input.traceId,
    lockTrace: input.lockTrace,
});
const loadIpaymuCallbackLocator = async (callbackInboxId) => {
    const inbox = await IpaymuCallbackInbox.findByPk(callbackInboxId);
    if (!inbox) {
        throw new FinancialTransactionError("CALLBACK_NOT_FOUND", "iPaymu callback inbox row not found.", 404);
    }
    const attemptId = toNumber(getAttr(inbox, "paymentAttemptId"), 0) ||
        toNumber(getAttr(inbox, "resolvedPaymentAttemptId"), 0);
    if (!attemptId) {
        return { inbox, attempt: null };
    }
    const attempt = await OrderPaymentAttempt.findByPk(attemptId, {
        attributes: ["id", "orderId"],
    });
    return { inbox, attempt };
};
const upsertAttemptEventForIpaymuCallback = async (input, transaction) => {
    const ipaymuInboxId = toNumber(getAttr(input.inbox, "id"), 0);
    const occurrenceKey = sha256Hex(`ipaymu-callback-event\n${ipaymuInboxId}`);
    const existing = await OrderPaymentAttemptEvent.findOne({
        where: { occurrenceKey },
        transaction,
        lock: transaction.LOCK.UPDATE,
    });
    const paymentCode = buildIpaymuCompoundChannelCode(getAttr(input.inbox, "viaRaw"), getAttr(input.inbox, "channelRaw"));
    if (existing) {
        await existing.update({
            paymentCode: getAttr(existing, "paymentCode") || paymentCode,
            duplicateCount: toNumber(getAttr(existing, "duplicateCount"), 0) + 1,
            lastReceivedAt: new Date(),
        }, { transaction });
        return { event: existing, duplicate: true };
    }
    const now = new Date();
    const eventHash = sha256Hex([
        "ipaymu-callback-event-v1",
        ipaymuInboxId,
        getAttr(input.inbox, "eventHash"),
        getAttr(input.inbox, "rawBodyDigest"),
    ].join("\n"));
    const event = await OrderPaymentAttemptEvent.create({
        paymentAttemptId: toNumber(getAttr(input.attempt, "id"), 0),
        callbackInboxId: null,
        eventType: "CALLBACK",
        occurrenceKey,
        merchantOrderId: String(getAttr(input.attempt, "merchantOrderId") || "").trim() || null,
        providerReference: String(getAttr(input.inbox, "trxIdRaw") || getAttr(input.inbox, "sidRaw") || "").trim() ||
            null,
        providerAmountRaw: String(getAttr(input.inbox, "totalRaw") || getAttr(input.inbox, "paidOffRaw") || "").trim() ||
            null,
        amountNormalized: input.amountNormalized,
        providerResultCode: String(getAttr(input.inbox, "statusCodeRaw") || "").trim() || null,
        paymentCode: paymentCode ? paymentCode.slice(0, 40) : null,
        signatureState: "VALID",
        processingResult: input.processingResult,
        eventHash,
        rawBodyDigest: String(getAttr(input.inbox, "rawBodyDigest") || "").trim() || null,
        duplicateCount: 0,
        firstReceivedAt: now,
        lastReceivedAt: now,
    }, { transaction });
    return { event, duplicate: false };
};
export const applyIpaymuCallback = async (input) => {
    const callbackInboxId = asId(input.callbackInboxId, "callbackInboxId");
    const locator = await loadIpaymuCallbackLocator(callbackInboxId);
    if (!locator.attempt) {
        return withTransaction(async (ctx) => {
            trace(ctx, "EVIDENCE");
            const inbox = await IpaymuCallbackInbox.findByPk(callbackInboxId, {
                transaction: ctx.transaction,
                lock: ctx.transaction.LOCK.UPDATE,
            });
            if (inbox) {
                await inbox.update({ processingResult: "QUARANTINED", quarantineReason: "UNBOUND_CALLBACK" }, { transaction: ctx.transaction });
            }
            return {
                ok: true,
                action: "QUARANTINED",
                idempotent: true,
                processingResult: "QUARANTINED",
                reason: "UNBOUND_CALLBACK",
            };
        }, input.lockTrace);
    }
    const orderId = toNumber(getAttr(locator.attempt, "orderId"), 0);
    const result = await withTransaction(async (ctx) => {
        const order = await lockParentOrder(ctx, orderId);
        const claim = requireClaim(await lockClaim(ctx, orderId));
        const attempts = await lockAttempts(ctx, orderId, toNumber(getAttr(locator.attempt, "id"), 0));
        const attempt = attempts[0];
        if (!attempt) {
            throw new FinancialTransactionError("ATTEMPT_NOT_FOUND", "iPaymu payment attempt not found.", 404);
        }
        const suborders = await lockSuborders(ctx, orderId);
        const suborderIds = suborders.map((suborder) => toNumber(getAttr(suborder, "id"), 0)).filter(Boolean);
        const payments = await lockPayments(ctx, suborderIds);
        trace(ctx, "EVIDENCE");
        const callbackInbox = await IpaymuCallbackInbox.findByPk(callbackInboxId, {
            transaction: ctx.transaction,
            lock: ctx.transaction.LOCK.UPDATE,
        });
        if (!callbackInbox) {
            throw new FinancialTransactionError("CALLBACK_NOT_FOUND", "iPaymu callback inbox row not found.", 404);
        }
        const occurrenceKey = sha256Hex(`ipaymu-callback-event\n${callbackInboxId}`);
        const existingEvent = await OrderPaymentAttemptEvent.findOne({
            where: { occurrenceKey },
            transaction: ctx.transaction,
            lock: ctx.transaction.LOCK.UPDATE,
        });
        if (existingEvent && normalizeUpper(getAttr(existingEvent, "processingResult")) === "APPLIED") {
            return {
                ok: true,
                action: "IDEMPOTENT",
                idempotent: true,
                orderId,
                claimState: getAttr(claim, "claimState") || null,
                attemptStatus: getAttr(attempt, "status") || null,
                processingResult: "APPLIED",
            };
        }
        // If claim is already PAID, treat repeat paid callback idempotently
        if (normalizeUpper(getAttr(claim, "claimState")) === "PAID") {
            await callbackInbox.update({
                bindingState: "BOUND",
                resolvedPaymentAttemptId: toNumber(getAttr(attempt, "id"), 0),
                processingResult: "IGNORED",
                quarantineReason: null,
                resolvedAt: new Date(),
            }, { transaction: ctx.transaction });
            return {
                ok: true,
                action: "IDEMPOTENT",
                idempotent: true,
                orderId,
                claimState: "PAID",
                attemptStatus: getAttr(attempt, "status") || null,
                processingResult: "IGNORED",
            };
        }
        const statusCodeRaw = String(input.verifiedRemoteStatusCode ?? getAttr(callbackInbox, "statusCodeRaw") ?? "").trim();
        const statusText = String(getAttr(callbackInbox, "statusRaw") || "").trim().toLowerCase();
        const attemptAmount = toNumber(getAttr(attempt, "amount"), NaN);
        // Resolve amount from remote checkTransaction, total, or paid_off + fee
        const totalNum = toNumber(getAttr(callbackInbox, "totalRaw"), NaN);
        const paidOffNum = toNumber(getAttr(callbackInbox, "paidOffRaw"), NaN);
        const feeNum = toNumber(getAttr(callbackInbox, "feeRaw"), 0);
        const candidateAmounts = [
            input.verifiedRemoteAmount,
            totalNum,
            paidOffNum,
            Number.isFinite(paidOffNum) ? paidOffNum + feeNum : NaN,
            Number.isFinite(totalNum) && feeNum > 0 ? totalNum - feeNum : NaN,
        ].filter((val) => typeof val === "number" && Number.isFinite(val) && val > 0);
        const matchedAmount = candidateAmounts.find((val) => Math.abs(val - attemptAmount) <= 1);
        const normalizedAmount = matchedAmount ?? candidateAmounts[0] ?? attemptAmount;
        const isPaid = statusCodeRaw === "1" || statusText === "berhasil" || statusText === "success";
        const isExpired = statusCodeRaw === "-2" || statusText === "expired";
        const isPending = statusCodeRaw === "0" || statusText === "pending";
        const currentClaimRail = normalizeUpper(getAttr(claim, "rail"));
        const currentClaimState = normalizeUpper(getAttr(claim, "claimState"));
        const claimAttemptId = toNumber(getAttr(claim, "orderPaymentAttemptId"), 0);
        const thisAttemptId = toNumber(getAttr(attempt, "id"), 0);
        // Handle terminal non-PAID claim safely (e.g., late paid callback after auto-expiry/cancellation)
        if (currentClaimRail !== "IPAYMU" || currentClaimState !== "CLAIMED") {
            if (isPaid && ["EXPIRED", "CANCELLED", "FAILED"].includes(currentClaimState)) {
                await attempt.update({
                    requiresManualReview: true,
                    manualReviewReason: `LATE_PAID_ON_${currentClaimState}_CLAIM`,
                    manualReviewCreatedAt: new Date(),
                    providerLastCode: statusCodeRaw || "1",
                    providerLastMessage: statusText || "berhasil",
                }, { transaction: ctx.transaction });
                await callbackInbox.update({
                    bindingState: "BOUND",
                    resolvedPaymentAttemptId: thisAttemptId,
                    processingResult: "QUARANTINED",
                    quarantineReason: `LATE_PAID_ON_${currentClaimState}_CLAIM`,
                }, { transaction: ctx.transaction });
                await upsertAttemptEventForIpaymuCallback({ attempt, inbox: callbackInbox, processingResult: "QUARANTINED", amountNormalized: normalizedAmount }, ctx.transaction);
                return {
                    ok: true,
                    action: "QUARANTINED",
                    idempotent: false,
                    orderId,
                    claimState: currentClaimState,
                    attemptStatus: getAttr(attempt, "status") || null,
                    processingResult: "QUARANTINED",
                    reason: `LATE_PAID_ON_${currentClaimState}_CLAIM`,
                };
            }
            // For non-paid callbacks on already terminal claims, ignore idempotently instead of throwing 500
            await callbackInbox.update({
                bindingState: "BOUND",
                resolvedPaymentAttemptId: thisAttemptId,
                processingResult: "IGNORED",
                quarantineReason: null,
                resolvedAt: new Date(),
            }, { transaction: ctx.transaction });
            return {
                ok: true,
                action: "IGNORED_TERMINAL_CLAIM",
                idempotent: true,
                orderId,
                claimState: currentClaimState,
                attemptStatus: getAttr(attempt, "status") || null,
                processingResult: "IGNORED",
            };
        }
        // Multi-attempt retry safety:
        // If buyer changed channel/retried, claim points to the newer attempt.
        // - If an OLD attempt receives EXPIRED/PENDING, mark only that old attempt expired and DO NOT touch the active order/claim!
        // - If an OLD attempt actually gets PAID while claim is still CLAIMED (unpaid), re-bind claim to the paid attempt and settle the order!
        const isStaleAttempt = claimAttemptId > 0 && claimAttemptId !== thisAttemptId;
        if (isStaleAttempt && !isPaid) {
            if (isExpired) {
                await attempt.update({ status: "EXPIRED", expiredAt: new Date(), providerLastCode: statusCodeRaw || "-2", providerLastMessage: statusText || "expired" }, { transaction: ctx.transaction });
            }
            await callbackInbox.update({
                bindingState: "BOUND",
                resolvedPaymentAttemptId: thisAttemptId,
                processingResult: "IGNORED",
                quarantineReason: "STALE_ATTEMPT_SUPERSEDED",
                resolvedAt: new Date(),
            }, { transaction: ctx.transaction });
            await upsertAttemptEventForIpaymuCallback({ attempt, inbox: callbackInbox, processingResult: "IGNORED", amountNormalized: normalizedAmount }, ctx.transaction);
            return {
                ok: true,
                action: "IGNORED_STALE_ATTEMPT",
                idempotent: true,
                orderId,
                claimState: currentClaimState,
                attemptStatus: isExpired ? "EXPIRED" : getAttr(attempt, "status") || null,
                processingResult: "IGNORED",
            };
        }
        if (isPaid && candidateAmounts.length > 0 && matchedAmount === undefined) {
            await callbackInbox.update({ processingResult: "QUARANTINED", quarantineReason: "AMOUNT_MISMATCH" }, { transaction: ctx.transaction });
            await upsertAttemptEventForIpaymuCallback({ attempt, inbox: callbackInbox, processingResult: "QUARANTINED", amountNormalized: candidateAmounts[0] }, ctx.transaction);
            return {
                ok: true,
                action: "QUARANTINED",
                idempotent: false,
                orderId,
                processingResult: "QUARANTINED",
                reason: "AMOUNT_MISMATCH",
            };
        }
        const now = new Date();
        const ipaymuPayments = payments.filter((payment) => {
            const channel = normalizeUpper(getAttr(payment, "paymentChannel"));
            const type = normalizeUpper(getAttr(payment, "paymentType"));
            const paidBy = toNumber(getAttr(payment, "paidByOrderPaymentAttemptId"), 0);
            return (channel === "IPAYMU" ||
                type.startsWith("IPAYMU") ||
                paidBy === toNumber(getAttr(attempt, "id"), 0));
        });
        if (isPaid) {
            if (ipaymuPayments.length === 0) {
                await callbackInbox.update({ processingResult: "QUARANTINED", quarantineReason: "NO_IPAYMU_ALLOCATIONS" }, { transaction: ctx.transaction });
                await upsertAttemptEventForIpaymuCallback({ attempt, inbox: callbackInbox, processingResult: "QUARANTINED", amountNormalized: normalizedAmount }, ctx.transaction);
                return {
                    ok: true,
                    action: "QUARANTINED",
                    idempotent: false,
                    orderId,
                    processingResult: "QUARANTINED",
                    reason: "NO_IPAYMU_ALLOCATIONS",
                };
            }
            const externalRef = String(getAttr(callbackInbox, "trxIdRaw") || getAttr(callbackInbox, "sidRaw") || "").trim() ||
                null;
            await attempt.update({
                status: "PAID",
                paidAt: now,
                providerReference: getAttr(attempt, "providerReference") || externalRef,
                providerLastCode: statusCodeRaw || "1",
                providerLastMessage: statusText || "berhasil",
            }, { transaction: ctx.transaction });
            await claim.update({
                claimState: "PAID",
                orderPaymentAttemptId: thisAttemptId,
                paidAt: now,
                terminalAt: now,
            }, { transaction: ctx.transaction });
            for (const suborder of suborders) {
                await suborder.update({
                    paymentMethod: "IPAYMU",
                    paymentStatus: "PAID",
                    fulfillmentStatus: normalizeUpper(getAttr(suborder, "fulfillmentStatus")) || "UNFULFILLED",
                    paidAt: now,
                }, { transaction: ctx.transaction });
            }
            for (const payment of ipaymuPayments) {
                const oldStatus = normalizeUpper(getAttr(payment, "status")) || "CREATED";
                const existingType = normalizeUpper(getAttr(payment, "paymentType"));
                await payment.update({
                    status: "PAID",
                    paymentChannel: "IPAYMU",
                    paymentType: existingType === "IPAYMU_DIRECT" ? "IPAYMU_DIRECT" : "IPAYMU_REDIRECT",
                    paidAt: now,
                    paidByOrderPaymentAttemptId: thisAttemptId,
                    externalReference: getAttr(payment, "externalReference") || externalRef,
                }, { transaction: ctx.transaction });
                await appendPaymentLogIfChanged(payment, oldStatus, "PAID", {
                    actorType: input.actorType || "WEBHOOK",
                    note: "iPaymu callback marked allocation paid.",
                    source: "ipaymu:callback:paid",
                    traceId: input.traceId,
                }, ctx.transaction);
            }
            await callbackInbox.update({
                bindingState: "BOUND",
                resolvedPaymentAttemptId: toNumber(getAttr(attempt, "id"), 0),
                processingResult: "APPLIED",
                quarantineReason: null,
                resolvedAt: now,
            }, { transaction: ctx.transaction });
            await upsertAttemptEventForIpaymuCallback({ attempt, inbox: callbackInbox, processingResult: "APPLIED", amountNormalized: normalizedAmount }, ctx.transaction);
            await recalculateParentOrderPaymentStatus(orderId, ctx.transaction);
            await order.reload({ transaction: ctx.transaction });
            await updateParentToProcessingIfPaid(order, ctx.transaction);
            return {
                ok: true,
                action: "APPLIED_PAID",
                idempotent: false,
                orderId,
                claimState: "PAID",
                attemptStatus: "PAID",
                processingResult: "APPLIED",
            };
        }
        if (isExpired) {
            await attempt.update({ status: "EXPIRED", expiredAt: now, providerLastCode: statusCodeRaw || "-2", providerLastMessage: statusText || "expired" }, { transaction: ctx.transaction });
            await claim.update({ claimState: "EXPIRED", terminalAt: now }, { transaction: ctx.transaction });
            for (const payment of ipaymuPayments) {
                const oldStatus = normalizeUpper(getAttr(payment, "status")) || "CREATED";
                await payment.update({ status: "EXPIRED", paidAt: null }, { transaction: ctx.transaction });
                await appendPaymentLogIfChanged(payment, oldStatus, "EXPIRED", {
                    actorType: input.actorType || "WEBHOOK",
                    note: "iPaymu callback marked allocation expired.",
                    source: "ipaymu:callback:expired",
                    traceId: input.traceId,
                }, ctx.transaction);
            }
            for (const suborder of suborders) {
                const subStatus = normalizeUpper(getAttr(suborder, "paymentStatus"));
                if (subStatus !== "PAID" && subStatus !== "EXPIRED" && subStatus !== "CANCELLED") {
                    await suborder.update({ paymentStatus: "EXPIRED", fulfillmentStatus: "CANCELLED", paidAt: null }, { transaction: ctx.transaction });
                    await restoreSuborderInventory(toNumber(getAttr(suborder, "id"), 0), ctx.transaction);
                }
            }
            await callbackInbox.update({
                bindingState: "BOUND",
                resolvedPaymentAttemptId: thisAttemptId,
                processingResult: "APPLIED",
                quarantineReason: null,
                resolvedAt: now,
            }, { transaction: ctx.transaction });
            await upsertAttemptEventForIpaymuCallback({ attempt, inbox: callbackInbox, processingResult: "APPLIED", amountNormalized: normalizedAmount }, ctx.transaction);
            await recalculateParentOrderPaymentStatus(orderId, ctx.transaction);
            await order.reload({ transaction: ctx.transaction });
            if (String(getAttr(order, "status") || "").toLowerCase() === "pending") {
                await order.update({ status: "cancelled" }, { transaction: ctx.transaction });
            }
            return {
                ok: true,
                action: "APPLIED_EXPIRED",
                idempotent: false,
                orderId,
                claimState: "EXPIRED",
                attemptStatus: "EXPIRED",
                processingResult: "APPLIED",
            };
        }
        if (isPending) {
            await callbackInbox.update({
                bindingState: "BOUND",
                resolvedPaymentAttemptId: toNumber(getAttr(attempt, "id"), 0),
                processingResult: "IGNORED",
                quarantineReason: null,
                resolvedAt: now,
            }, { transaction: ctx.transaction });
            await upsertAttemptEventForIpaymuCallback({ attempt, inbox: callbackInbox, processingResult: "IGNORED", amountNormalized: normalizedAmount }, ctx.transaction);
            return {
                ok: true,
                action: "IGNORED_PENDING",
                idempotent: false,
                orderId,
                claimState: getAttr(claim, "claimState") || null,
                attemptStatus: getAttr(attempt, "status") || null,
                processingResult: "IGNORED",
            };
        }
        await attempt.update({
            status: "UNKNOWN",
            requiresManualReview: true,
            manualReviewReason: "UNKNOWN_IPAYMU_CALLBACK_STATUS",
            manualReviewCreatedAt: now,
        }, { transaction: ctx.transaction });
        await callbackInbox.update({ processingResult: "QUARANTINED", quarantineReason: "UNKNOWN_STATUS_CODE" }, { transaction: ctx.transaction });
        await upsertAttemptEventForIpaymuCallback({ attempt, inbox: callbackInbox, processingResult: "QUARANTINED", amountNormalized: normalizedAmount }, ctx.transaction);
        return {
            ok: true,
            action: "QUARANTINED",
            idempotent: false,
            orderId,
            attemptStatus: "UNKNOWN",
            processingResult: "QUARANTINED",
            reason: "UNKNOWN_STATUS_CODE",
        };
    }, input.lockTrace);
    if (result.action === "APPLIED_PAID" && !result.idempotent && orderId > 0) {
        await dispatchIpaymuSettlementNotifications(orderId);
    }
    else if (result.action === "APPLIED_EXPIRED" && !result.idempotent && orderId > 0) {
        await dispatchDuitkuFailureNotifications(orderId);
    }
    return result;
};
export const applyDirectPaymentSettlement = async (input) => {
    const sessionId = asId(input.sessionId, "sessionId");
    const initialSession = await DirectPaymentSession.findByPk(sessionId, {
        attributes: ["id", "orderId", "paymentAttemptId"],
    });
    if (!initialSession) {
        throw new FinancialTransactionError("DIRECT_SESSION_NOT_FOUND", "Direct payment session not found.", 404);
    }
    const orderId = toNumber(getAttr(initialSession, "orderId"), 0);
    const attemptId = toNumber(getAttr(initialSession, "paymentAttemptId"), 0) || null;
    const result = await withTransaction(async (ctx) => {
        const order = await lockParentOrder(ctx, orderId);
        const claim = requireClaim(await lockClaim(ctx, orderId));
        const attempts = await lockAttempts(ctx, orderId, attemptId);
        const attempt = attempts[0] || null;
        const suborders = await lockSuborders(ctx, orderId);
        const suborderIds = suborders
            .map((suborder) => toNumber(getAttr(suborder, "id"), 0))
            .filter(Boolean);
        const payments = await lockPayments(ctx, suborderIds);
        trace(ctx, "EVIDENCE");
        const session = await DirectPaymentSession.findByPk(sessionId, {
            transaction: ctx.transaction,
            lock: ctx.transaction.LOCK.UPDATE,
        });
        if (!session) {
            throw new FinancialTransactionError("DIRECT_SESSION_NOT_FOUND", "Direct payment session not found.", 404);
        }
        const bridgeEvent = input.bridgeEventId
            ? await DirectBridgeEvent.findByPk(input.bridgeEventId, {
                transaction: ctx.transaction,
                lock: ctx.transaction.LOCK.UPDATE,
            })
            : null;
        if (normalizeUpper(getAttr(session, "status")) === "PAID" ||
            normalizeUpper(getAttr(claim, "claimState")) === "PAID") {
            if (bridgeEvent) {
                await bridgeEvent.update({ processingResult: "IGNORED", quarantineReason: null, resolvedAt: new Date() }, { transaction: ctx.transaction });
            }
            return {
                ok: true,
                action: "IDEMPOTENT",
                idempotent: true,
                orderId,
                claimState: "PAID",
                attemptStatus: attempt ? getAttr(attempt, "status") : "PAID",
                processingResult: "IGNORED",
            };
        }
        ensureClaim(claim, "PLATFORM_DIRECT", "CLAIMED");
        const now = new Date();
        const settledBy = input.actorType === "ADMIN" ? "ADMIN_MANUAL" : "BRIDGE_WEBHOOK";
        const channelType = normalizeUpper(getAttr(session, "channelType"));
        const paymentType = channelType === "BANK"
            ? "DIRECT_BANK_TRANSFER"
            : channelType === "EWALLET"
                ? "DIRECT_EWALLET"
                : "DIRECT_QRIS_DYNAMIC";
        const referenceCode = String(getAttr(session, "referenceCode") || "").trim() || null;
        await session.update({
            status: "PAID",
            activeAmountLock: null,
            settledBy,
            settledByUserId: input.actorUserId ?? null,
            paidAt: now,
        }, { transaction: ctx.transaction });
        if (attempt) {
            await attempt.update({
                status: "PAID",
                paidAt: now,
                providerLastCode: settledBy,
                providerLastMessage: input.note ? String(input.note).slice(0, 255) : "PAID",
            }, { transaction: ctx.transaction });
        }
        await claim.update({ claimState: "PAID", paidAt: now, terminalAt: now }, { transaction: ctx.transaction });
        for (const suborder of suborders) {
            await suborder.update({
                paymentMethod: "PLATFORM_DIRECT",
                paymentStatus: "PAID",
                fulfillmentStatus: normalizeUpper(getAttr(suborder, "fulfillmentStatus")) || "UNFULFILLED",
                paidAt: now,
            }, { transaction: ctx.transaction });
        }
        for (const payment of payments) {
            const oldStatus = normalizeUpper(getAttr(payment, "status")) || "CREATED";
            await payment.update({
                status: "PAID",
                paymentChannel: "PLATFORM_DIRECT",
                paymentType,
                paidAt: now,
                paidByOrderPaymentAttemptId: attempt ? toNumber(getAttr(attempt, "id"), 0) : null,
                externalReference: getAttr(payment, "externalReference") || referenceCode,
            }, { transaction: ctx.transaction });
            await appendPaymentLogIfChanged(payment, oldStatus, "PAID", {
                actorType: input.actorType || "WEBHOOK",
                actorId: input.actorUserId ?? null,
                note: input.note || "Platform Direct Pay settled allocation as PAID.",
                source: settledBy === "ADMIN_MANUAL"
                    ? "direct-pay:admin:confirm"
                    : "direct-pay:bridge:paid",
                traceId: input.traceId,
            }, ctx.transaction);
        }
        if (bridgeEvent) {
            await bridgeEvent.update({
                matchedSessionId: sessionId,
                bindingState: "BOUND",
                processingResult: "APPLIED",
                quarantineReason: null,
                resolvedAt: now,
            }, { transaction: ctx.transaction });
        }
        await recalculateParentOrderPaymentStatus(orderId, ctx.transaction);
        await order.reload({ transaction: ctx.transaction });
        await updateParentToProcessingIfPaid(order, ctx.transaction);
        return {
            ok: true,
            action: "APPLIED_PAID",
            idempotent: false,
            orderId,
            claimState: "PAID",
            attemptStatus: "PAID",
            processingResult: "APPLIED",
        };
    }, input.lockTrace);
    if (result.action === "APPLIED_PAID" && !result.idempotent && orderId > 0) {
        await dispatchDirectPaySettlementNotifications(orderId);
    }
    return result;
};
