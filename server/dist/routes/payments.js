import { Router } from "express";
import { z } from "zod";
import requireAuth from "../middleware/requireAuth.js";
import { Order, OrderCollectionClaim, OrderPaymentAttempt, OrderPaymentAttemptEvent, Payment, PaymentProof, PaymentStatusLog, Product, Store, StorePaymentProfile, Suborder, SuborderItem, User, DuitkuCallbackInbox, IpaymuCallbackInbox, sequelize, } from "../models/index.js";
import { recalculateParentOrderFulfillmentStatus, recalculateParentOrderPaymentStatus, } from "../services/orderPaymentAggregation.service.js";
import { expirePaymentIfNeeded } from "../services/paymentExpiry.service.js";
import { appendPaymentStatusLog } from "../services/paymentStatusLog.service.js";
import { buildBuyerCancelActionability, resolveBuyerFacingPaymentStatus, } from "../services/paymentCheckoutView.service.js";
import { buildGroupedPaymentReadModel } from "../services/groupedPaymentReadModel.service.js";
import { buildPaymentCollectionDto } from "../services/payments/paymentCollectionDto.service.js";
import { parseIpaymuDirectInstruction } from "../services/ipaymu/ipaymuPaymentChannels.service.js";
import { createSellerNotificationsForStoreRecipients } from "../services/notification.service.js";
import { appendAuditNote, getRequestTraceId, } from "../services/operationalAudit.service.js";
import { paymentMutationRateLimit } from "../middleware/rateLimit.js";
const router = Router();
const proofPayloadSchema = z.object({
    proofImageUrl: z.string().trim().min(5).max(2_000_000),
    senderName: z.string().trim().min(2).max(160),
    senderBankOrWallet: z.string().trim().min(2).max(160),
    transferAmount: z.number().positive(),
    transferTime: z.string().datetime({ offset: true }),
    note: z.string().trim().max(2_000).optional().nullable(),
});
const getAuthUser = (req) => {
    const userId = Number(req?.user?.id);
    return {
        id: Number.isFinite(userId) ? userId : null,
        role: String(req?.user?.role || "").toLowerCase().trim(),
    };
};
const isAdminRole = (role) => role === "admin" || role === "super_admin" || role === "staff";
const getAttr = (row, key) => row?.getDataValue?.(key) ?? row?.get?.(key) ?? row?.dataValues?.[key];
const toNumber = (value, fallback = 0) => {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : fallback;
};
const normalizeJsonValue = (value) => {
    if (typeof value !== "string")
        return value;
    try {
        return JSON.parse(value);
    }
    catch {
        return value;
    }
};
const restoreProductVariationStock = (rawVariations, variantQtyByKey) => {
    if (variantQtyByKey.size === 0) {
        return { changed: false, value: rawVariations };
    }
    const normalized = normalizeJsonValue(rawVariations);
    if (!normalized || typeof normalized !== "object") {
        return { changed: false, value: rawVariations };
    }
    const raw = Array.isArray(normalized)
        ? { hasVariants: normalized.length > 0, variants: normalized }
        : normalized;
    const variants = Array.isArray(raw?.variants) ? raw.variants : [];
    let changed = false;
    const nextVariants = variants.map((variant) => {
        const key = String(variant?.combinationKey || "").trim().toLowerCase();
        const restoreQty = key ? variantQtyByKey.get(key) || 0 : 0;
        if (restoreQty <= 0)
            return variant;
        const quantityRaw = variant?.quantity === null ||
            typeof variant?.quantity === "undefined" ||
            variant?.quantity === ""
            ? variant?.stock
            : variant?.quantity;
        const currentVariantStock = Number.isFinite(Number(quantityRaw))
            ? Math.max(0, Math.round(Number(quantityRaw)))
            : 0;
        changed = true;
        return {
            ...variant,
            ...(Object.prototype.hasOwnProperty.call(variant || {}, "stock")
                ? { stock: currentVariantStock + restoreQty }
                : {}),
            quantity: currentVariantStock + restoreQty,
        };
    });
    if (!changed)
        return { changed: false, value: rawVariations };
    return {
        changed: true,
        value: {
            ...raw,
            hasVariants: Boolean(raw?.hasVariants) || nextVariants.length > 0,
            variants: nextVariants,
        },
    };
};
const restoreSuborderInventory = async (suborderId, transaction) => {
    if (!Number.isFinite(Number(suborderId)) || Number(suborderId) <= 0) {
        return [];
    }
    const items = await SuborderItem.findAll({
        where: { suborderId: Number(suborderId) },
        attributes: ["id", "productId", "qty", "variantKey"],
        transaction,
    });
    const restoreByProduct = new Map();
    for (const item of items) {
        const productId = toNumber(getAttr(item, "productId"), 0);
        const qty = Math.max(0, Math.round(toNumber(getAttr(item, "qty"), 0)));
        if (productId <= 0 || qty <= 0)
            continue;
        const entry = restoreByProduct.get(productId) || { totalQty: 0, variants: new Map() };
        entry.totalQty += qty;
        const variantKey = String(getAttr(item, "variantKey") || "").trim().toLowerCase();
        if (variantKey) {
            entry.variants.set(variantKey, (entry.variants.get(variantKey) || 0) + qty);
        }
        restoreByProduct.set(productId, entry);
    }
    const restored = [];
    for (const [productId, entry] of restoreByProduct.entries()) {
        const product = await Product.findByPk(productId, {
            attributes: ["id", "stock", "variations"],
            transaction,
            lock: transaction?.LOCK?.UPDATE,
        });
        if (!product)
            continue;
        const currentStock = Math.max(0, Math.round(toNumber(getAttr(product, "stock"), 0)));
        product.set("stock", currentStock + entry.totalQty);
        const variationRestore = restoreProductVariationStock(getAttr(product, "variations"), entry.variants);
        if (variationRestore.changed) {
            product.set("variations", variationRestore.value);
        }
        await product.save({ transaction });
        restored.push({ productId, qty: entry.totalQty });
    }
    return restored;
};
const normalizeProofSummary = (proofs) => {
    if (!Array.isArray(proofs) || proofs.length === 0)
        return null;
    const latest = [...proofs]
        .sort((left, right) => {
        const leftTime = new Date(getAttr(left, "createdAt") || 0).getTime();
        const rightTime = new Date(getAttr(right, "createdAt") || 0).getTime();
        if (rightTime !== leftTime)
            return rightTime - leftTime;
        return toNumber(getAttr(right, "id")) - toNumber(getAttr(left, "id"));
    })[0];
    return {
        id: toNumber(getAttr(latest, "id")),
        proofImageUrl: String(getAttr(latest, "proofImageUrl") || ""),
        senderName: String(getAttr(latest, "senderName") || ""),
        senderBankOrWallet: String(getAttr(latest, "senderBankOrWallet") || ""),
        transferAmount: toNumber(getAttr(latest, "transferAmount")),
        transferTime: getAttr(latest, "transferTime") || null,
        note: getAttr(latest, "note") ? String(getAttr(latest, "note")) : null,
        reviewNote: getAttr(latest, "reviewNote") ? String(getAttr(latest, "reviewNote")) : null,
        reviewStatus: String(getAttr(latest, "reviewStatus") || "PENDING"),
        uploadedByUserId: toNumber(getAttr(latest, "uploadedByUserId"), 0) || null,
        reviewedByUserId: toNumber(getAttr(latest, "reviewedByUserId"), 0) || null,
        reviewedAt: getAttr(latest, "reviewedAt") || null,
        createdAt: getAttr(latest, "createdAt") || null,
    };
};
const serializePaymentStatusLogs = (logs) => {
    if (!Array.isArray(logs) || logs.length === 0)
        return [];
    return [...logs]
        .sort((left, right) => {
        const leftTime = new Date(getAttr(left, "createdAt") || 0).getTime();
        const rightTime = new Date(getAttr(right, "createdAt") || 0).getTime();
        return leftTime - rightTime;
    })
        .map((log) => {
        const actorUser = log?.actorUser ?? log?.get?.("actorUser") ?? null;
        return {
            id: toNumber(getAttr(log, "id")),
            oldStatus: getAttr(log, "oldStatus") ? String(getAttr(log, "oldStatus")) : null,
            newStatus: String(getAttr(log, "newStatus") || ""),
            actorType: String(getAttr(log, "actorType") || "SYSTEM"),
            actorId: toNumber(getAttr(log, "actorId"), 0) || null,
            actorName: getAttr(actorUser, "name") ? String(getAttr(actorUser, "name")) : null,
            note: getAttr(log, "note") ? String(getAttr(log, "note")) : null,
            createdAt: getAttr(log, "createdAt") || null,
        };
    });
};
const serializePaymentDetail = (payment) => {
    const suborder = payment?.suborder ?? payment?.get?.("suborder") ?? null;
    const order = suborder?.order ?? suborder?.get?.("order") ?? null;
    const store = payment?.store ?? payment?.get?.("store") ?? suborder?.store ?? null;
    const paymentProfile = payment?.paymentProfile ?? payment?.get?.("paymentProfile") ?? suborder?.paymentProfile ?? null;
    const proofs = payment?.proofs ?? payment?.get?.("proofs") ?? [];
    const proof = normalizeProofSummary(proofs);
    const readModel = buildGroupedPaymentReadModel({
        paymentStatus: getAttr(payment, "status") || "CREATED",
        suborderPaymentStatus: getAttr(suborder, "paymentStatus") || "UNPAID",
        expiresAt: getAttr(payment, "expiresAt") || null,
        hasPaymentRecord: true,
    });
    const displayStatus = readModel.status;
    const collection = buildPaymentCollectionDto({ order, payments: payment ? [payment] : [] });
    return {
        paymentId: toNumber(getAttr(payment, "id")),
        suborderId: toNumber(getAttr(payment, "suborderId")),
        orderId: toNumber(getAttr(suborder?.order, "id"), 0) || null,
        orderRef: getAttr(suborder?.order, "invoiceNo")
            ? String(getAttr(suborder?.order, "invoiceNo"))
            : null,
        storeId: toNumber(getAttr(payment, "storeId")),
        storeName: String(getAttr(store, "name") || `Store #${getAttr(payment, "storeId")}`),
        amount: toNumber(getAttr(payment, "amount")),
        paymentChannel: String(getAttr(payment, "paymentChannel") || "QRIS"),
        paymentType: String(getAttr(payment, "paymentType") || "QRIS_STATIC"),
        paymentCode: collection.paymentCode,
        paymentMethodLabel: collection.paymentMethodLabel || String(getAttr(payment, "paymentChannel") || "QRIS"),
        status: String(getAttr(payment, "status") || "CREATED"),
        qrImageUrl: getAttr(payment, "qrImageUrl") ? String(getAttr(payment, "qrImageUrl")) : null,
        qrPayload: getAttr(payment, "qrPayload") ? String(getAttr(payment, "qrPayload")) : null,
        ipaymuDirectInstruction: parseIpaymuDirectInstruction(getAttr(payment, "qrPayload")),
        instructionText: getAttr(paymentProfile, "instructionText")
            ? String(getAttr(paymentProfile, "instructionText"))
            : null,
        merchantName: getAttr(paymentProfile, "merchantName")
            ? String(getAttr(paymentProfile, "merchantName"))
            : null,
        accountName: getAttr(paymentProfile, "accountName")
            ? String(getAttr(paymentProfile, "accountName"))
            : null,
        internalReference: String(getAttr(payment, "internalReference") || ""),
        displayStatus,
        expiresAt: getAttr(payment, "expiresAt") || null,
        paidAt: getAttr(payment, "paidAt") || null,
        proofSubmitted: Array.isArray(proofs) && proofs.length > 0,
        proof,
        proofActionability: readModel.proofActionability,
        cancelability: readModel.cancelability,
        readModel,
        collection,
        collectionRail: collection.collectionRail,
        claimState: collection.claimState,
        attemptStatus: collection.attemptStatus,
        paymentUrl: collection.paymentUrl,
        callbackState: collection.callbackState,
        manualReviewReason: collection.manualReviewReason,
        allocations: collection.allocations,
        logs: serializePaymentStatusLogs(payment?.statusLogs ?? payment?.get?.("statusLogs") ?? []),
    };
};
const loadPaymentForActor = async (paymentId) => Payment.findByPk(paymentId, {
    include: [
        {
            model: Store,
            as: "store",
            attributes: ["id", "name", "slug", "status", "ownerUserId"],
        },
        {
            model: StorePaymentProfile,
            as: "paymentProfile",
            attributes: [
                "id",
                "storeId",
                "providerCode",
                "paymentType",
                "verificationStatus",
                "instructionText",
                "merchantName",
                "accountName",
            ],
        },
        {
            model: PaymentProof,
            as: "proofs",
            attributes: [
                "id",
                "paymentId",
                "uploadedByUserId",
                "proofImageUrl",
                "senderName",
                "senderBankOrWallet",
                "transferAmount",
                "transferTime",
                "note",
                "reviewNote",
                "reviewStatus",
                "reviewedByUserId",
                "reviewedAt",
                "createdAt",
            ],
        },
        {
            model: PaymentStatusLog,
            as: "statusLogs",
            attributes: ["id", "paymentId", "oldStatus", "newStatus", "actorType", "actorId", "note", "createdAt"],
            required: false,
            include: [
                {
                    model: User,
                    as: "actorUser",
                    attributes: ["id", "name", "email"],
                    required: false,
                },
            ],
        },
        {
            model: Suborder,
            as: "suborder",
            attributes: ["id", "orderId", "storeId", "paymentStatus"],
            include: [
                {
                    model: Order,
                    as: "order",
                    attributes: ["id", "invoiceNo", "userId", "paymentStatus", "status"],
                    include: [
                        {
                            model: OrderCollectionClaim,
                            as: "collectionClaim",
                            attributes: ["id", "orderId", "rail", "claimState", "claimSource", "orderPaymentAttemptId", "claimedAt", "paidAt", "terminalAt", "createdAt", "updatedAt"],
                            required: false,
                        },
                        {
                            model: OrderPaymentAttempt,
                            as: "paymentAttempts",
                            attributes: ["id", "orderId", "provider", "status", "manualReviewReason", "merchantOrderId", "providerReference", "paymentUrl", "amount", "currency", "expiresAt", "paidAt", "createdAt", "updatedAt"],
                            required: false,
                            include: [
                                {
                                    model: OrderPaymentAttemptEvent,
                                    as: "events",
                                    attributes: ["id", "paymentAttemptId", "eventType", "paymentCode", "processingResult", "lastReceivedAt", "createdAt", "updatedAt"],
                                    required: false,
                                },
                                {
                                    model: DuitkuCallbackInbox,
                                    as: "callbackInboxRows",
                                    attributes: ["id", "paymentAttemptId", "resolvedPaymentAttemptId", "merchantOrderIdRaw", "providerReferenceRaw", "paymentCodeRaw", "amountRaw", "bindingState", "processingResult", "lastReceivedAt", "createdAt", "updatedAt"],
                                    required: false,
                                },
                                {
                                    model: IpaymuCallbackInbox,
                                    as: "ipaymuCallbackInboxRows",
                                    attributes: ["id", "paymentAttemptId", "resolvedPaymentAttemptId", "trxIdRaw", "sidRaw", "referenceIdRaw", "statusRaw", "statusCodeRaw", "viaRaw", "channelRaw", "totalRaw", "feeRaw", "paidOffRaw", "bindingState", "processingResult", "lastReceivedAt", "createdAt", "updatedAt"],
                                    required: false,
                                },
                            ],
                        },
                    ],
                },
                {
                    model: Store,
                    as: "store",
                    attributes: ["id", "name", "slug", "status"],
                },
            ],
        },
    ],
});
router.use(requireAuth);
router.get("/:paymentId", async (req, res) => {
    try {
        const authUser = getAuthUser(req);
        if (!authUser.id) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }
        const paymentId = Number(req.params.paymentId);
        if (!Number.isFinite(paymentId) || paymentId <= 0) {
            return res.status(400).json({ success: false, message: "Invalid payment id." });
        }
        const payment = await loadPaymentForActor(paymentId);
        if (!payment) {
            return res.status(404).json({ success: false, message: "Payment not found." });
        }
        const suborder = payment?.suborder ?? payment?.get?.("suborder") ?? null;
        const ownerUserId = Number(getAttr(suborder?.order, "userId") || 0);
        const paymentStore = payment?.store ?? payment?.get?.("store") ?? null;
        const storeOwnerUserId = Number(getAttr(paymentStore, "ownerUserId") || 0);
        const canAccess = ownerUserId === authUser.id ||
            storeOwnerUserId === authUser.id ||
            isAdminRole(authUser.role);
        if (!canAccess) {
            return res.status(403).json({
                success: false,
                message: "You do not have access to this payment.",
            });
        }
        const expired = await expirePaymentIfNeeded(paymentId);
        const resolvedPayment = expired ? await loadPaymentForActor(paymentId) : payment;
        return res.json({
            success: true,
            data: serializePaymentDetail(resolvedPayment),
        });
    }
    catch (error) {
        console.error("[payments/detail] error", error);
        return res.status(500).json({
            success: false,
            message: "Failed to load payment detail.",
        });
    }
});
router.post("/:paymentId/proof", paymentMutationRateLimit, async (req, res) => {
    try {
        const authUser = getAuthUser(req);
        if (!authUser.id) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }
        const paymentId = Number(req.params.paymentId);
        if (!Number.isFinite(paymentId) || paymentId <= 0) {
            return res.status(400).json({ success: false, message: "Invalid payment id." });
        }
        const parsed = proofPayloadSchema.safeParse(req.body ?? {});
        if (!parsed.success) {
            return res.status(400).json({
                success: false,
                message: "Invalid proof payload.",
                errors: parsed.error.flatten(),
            });
        }
        const payment = await loadPaymentForActor(paymentId);
        if (!payment) {
            return res.status(404).json({ success: false, message: "Payment not found." });
        }
        const suborder = payment?.suborder ?? payment?.get?.("suborder") ?? null;
        const ownerUserId = Number(getAttr(suborder?.order, "userId") || 0);
        if (ownerUserId !== authUser.id) {
            return res.status(403).json({
                success: false,
                message: "You do not have access to submit proof for this payment.",
            });
        }
        const expired = await expirePaymentIfNeeded(paymentId);
        const paymentForSubmit = expired ? await loadPaymentForActor(paymentId) : payment;
        if (!paymentForSubmit) {
            return res.status(404).json({ success: false, message: "Payment not found." });
        }
        const currentStatus = String(getAttr(paymentForSubmit, "status") || "CREATED").toUpperCase();
        if (currentStatus === "EXPIRED") {
            return res.status(409).json({
                success: false,
                message: "Payment deadline has expired. Create a new order if you still want to pay this store.",
            });
        }
        const canSubmitProof = currentStatus === "CREATED" || currentStatus === "REJECTED";
        if (!canSubmitProof) {
            return res.status(409).json({
                success: false,
                message: "Payment proof can only be submitted while payment is waiting for first proof or after a rejected proof.",
            });
        }
        const tx = await sequelize.transaction();
        try {
            await PaymentProof.create({
                paymentId,
                uploadedByUserId: authUser.id,
                proofImageUrl: parsed.data.proofImageUrl,
                senderName: parsed.data.senderName,
                senderBankOrWallet: parsed.data.senderBankOrWallet,
                transferAmount: parsed.data.transferAmount,
                transferTime: new Date(parsed.data.transferTime),
                note: parsed.data.note || null,
                reviewStatus: "PENDING",
                reviewedByUserId: null,
                reviewedAt: null,
            }, { transaction: tx });
            await paymentForSubmit.update({
                status: "PENDING_CONFIRMATION",
            }, { transaction: tx });
            const suborder = paymentForSubmit?.suborder ?? paymentForSubmit?.get?.("suborder") ?? null;
            if (suborder) {
                await suborder.update({
                    paymentStatus: "PENDING_CONFIRMATION",
                }, { transaction: tx });
                const orderId = Number(getAttr(suborder, "orderId") || 0);
                if (orderId > 0) {
                    await recalculateParentOrderPaymentStatus(orderId, tx);
                }
            }
            await appendPaymentStatusLog({
                paymentId,
                oldStatus: currentStatus,
                newStatus: "PENDING_CONFIRMATION",
                actorType: "BUYER",
                actorId: authUser.id,
                traceId: getRequestTraceId(req),
                note: appendAuditNote(`Proof submitted by ${parsed.data.senderName} for ${parsed.data.transferAmount}.`, {
                    source: "payments:proof-submit",
                    traceId: getRequestTraceId(req),
                    paymentId,
                    orderId: Number(getAttr(suborder?.order, "id") || 0) || null,
                    invoiceNo: String(getAttr(suborder?.order, "invoiceNo") || ""),
                    suborderId: Number(getAttr(suborder, "id") || 0) || null,
                    suborderNumber: String(getAttr(suborder, "suborderNumber") || ""),
                    storeId: Number(getAttr(paymentForSubmit, "storeId") || getAttr(suborder, "storeId") || 0) || null,
                }),
            }, tx);
            await tx.commit();
        }
        catch (error) {
            await tx.rollback();
            throw error;
        }
        try {
            const notifySuborder = paymentForSubmit?.suborder ?? paymentForSubmit?.get?.("suborder") ?? null;
            const notifyStore = paymentForSubmit?.store ??
                paymentForSubmit?.get?.("store") ??
                notifySuborder?.store ??
                null;
            const notifyStoreId = Number(getAttr(paymentForSubmit, "storeId") || getAttr(notifySuborder, "storeId") || 0);
            const notifyPaymentId = Number(getAttr(paymentForSubmit, "id") || paymentId || 0);
            const notifySuborderId = Number(getAttr(notifySuborder, "id") || 0);
            const notifyOrderId = Number(getAttr(notifySuborder?.order, "id") || 0);
            const notifyStoreSlug = String(getAttr(notifyStore, "slug") || "").trim();
            const notifyStoreName = String(getAttr(notifyStore, "name") || `Store #${notifyStoreId}`);
            const proofAmount = Number(parsed.data.transferAmount || 0);
            if (notifyStoreId > 0) {
                await createSellerNotificationsForStoreRecipients({
                    storeId: notifyStoreId,
                    type: "SELLER_PAYMENT_REVIEW_REQUIRED",
                    title: `Payment proof requires review for ${notifyStoreName}`,
                    actionCode: "SELLER_PAYMENT_REVIEW_REQUIRED",
                    orderId: notifyOrderId || null,
                    suborderId: notifySuborderId || null,
                    paymentId: notifyPaymentId || null,
                    route: notifyStoreSlug
                        ? `/seller/stores/${encodeURIComponent(notifyStoreSlug)}/payment-review`
                        : null,
                    message: `${parsed.data.senderName} submitted a payment proof that now needs seller review.`,
                    meta: {
                        transferAmount: proofAmount,
                        senderName: parsed.data.senderName,
                        suborderNumber: String(getAttr(notifySuborder, "suborderNumber") || ""),
                        invoiceNo: String(getAttr(notifySuborder?.order, "invoiceNo") || ""),
                    },
                });
            }
        }
        catch (notifyError) {
            console.warn("[payments/proof] failed to create seller notification", notifyError);
        }
        const refreshed = await loadPaymentForActor(paymentId);
        return res.status(201).json({
            success: true,
            data: serializePaymentDetail(refreshed),
        });
    }
    catch (error) {
        console.error("[payments/proof] error", error);
        return res.status(500).json({
            success: false,
            message: "Failed to submit payment proof.",
        });
    }
});
router.post("/:paymentId/cancel", paymentMutationRateLimit, async (req, res) => {
    try {
        const authUser = getAuthUser(req);
        if (!authUser.id) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }
        const paymentId = Number(req.params.paymentId);
        if (!Number.isFinite(paymentId) || paymentId <= 0) {
            return res.status(400).json({ success: false, message: "Invalid payment id." });
        }
        const payment = await loadPaymentForActor(paymentId);
        if (!payment) {
            return res.status(404).json({ success: false, message: "Payment not found." });
        }
        const suborder = payment?.suborder ?? payment?.get?.("suborder") ?? null;
        const ownerUserId = Number(getAttr(suborder?.order, "userId") || 0);
        if (ownerUserId !== authUser.id) {
            return res.status(403).json({
                success: false,
                message: "You do not have access to cancel this payment.",
            });
        }
        const expired = await expirePaymentIfNeeded(paymentId);
        const paymentForCancel = expired ? await loadPaymentForActor(paymentId) : payment;
        if (!paymentForCancel) {
            return res.status(404).json({ success: false, message: "Payment not found." });
        }
        const activeSuborder = paymentForCancel?.suborder ?? paymentForCancel?.get?.("suborder") ?? null;
        const displayStatus = resolveBuyerFacingPaymentStatus({
            paymentStatus: getAttr(paymentForCancel, "status") || "CREATED",
            suborderPaymentStatus: getAttr(activeSuborder, "paymentStatus") || "UNPAID",
            expiresAt: getAttr(paymentForCancel, "expiresAt") || null,
        });
        const cancelability = buildBuyerCancelActionability(displayStatus);
        if (!cancelability.canCancel) {
            return res.status(409).json({
                success: false,
                code: "PAYMENT_CANCEL_NOT_ALLOWED",
                message: cancelability.reason || "This payment can no longer be cancelled.",
            });
        }
        const tx = await sequelize.transaction();
        let restoredInventory = [];
        try {
            const lockedPayment = await Payment.findByPk(paymentId, {
                transaction: tx,
                lock: tx.LOCK.UPDATE,
            });
            const lockedSuborderId = Number(getAttr(activeSuborder, "id") || 0);
            const lockedSuborder = lockedSuborderId > 0
                ? await Suborder.findByPk(lockedSuborderId, {
                    transaction: tx,
                    lock: tx.LOCK.UPDATE,
                })
                : null;
            const lockedDisplayStatus = resolveBuyerFacingPaymentStatus({
                paymentStatus: getAttr(lockedPayment, "status") || "CREATED",
                suborderPaymentStatus: getAttr(lockedSuborder, "paymentStatus") || "UNPAID",
                expiresAt: getAttr(lockedPayment, "expiresAt") || null,
            });
            const lockedCancelability = buildBuyerCancelActionability(lockedDisplayStatus);
            if (!lockedPayment || !lockedCancelability.canCancel) {
                await tx.rollback();
                return res.status(409).json({
                    success: false,
                    code: "PAYMENT_CANCEL_NOT_ALLOWED",
                    message: lockedCancelability.reason || "This payment can no longer be cancelled.",
                });
            }
            const currentStatus = String(getAttr(lockedPayment, "status") || "CREATED").toUpperCase();
            const orderId = Number(getAttr(lockedSuborder, "orderId") || 0);
            const suborderId = Number(getAttr(lockedSuborder, "id") || 0);
            await lockedPayment.update({
                status: "CANCELLED",
                paidAt: null,
            }, { transaction: tx });
            if (lockedSuborder) {
                await lockedSuborder.update({
                    paymentStatus: "CANCELLED",
                    fulfillmentStatus: "CANCELLED",
                    paidAt: null,
                }, { transaction: tx });
            }
            restoredInventory = await restoreSuborderInventory(suborderId, tx);
            await appendPaymentStatusLog({
                paymentId,
                oldStatus: currentStatus,
                newStatus: "CANCELLED",
                actorType: "BUYER",
                actorId: authUser.id,
                traceId: getRequestTraceId(req),
                note: appendAuditNote("Buyer cancelled this payment before final confirmation.", {
                    source: "payments:cancel",
                    traceId: getRequestTraceId(req),
                    paymentId,
                    orderId,
                    invoiceNo: String(getAttr(activeSuborder?.order, "invoiceNo") || ""),
                    suborderId: Number(getAttr(lockedSuborder, "id") || 0) || null,
                    suborderNumber: String(getAttr(lockedSuborder, "suborderNumber") || ""),
                    storeId: Number(getAttr(lockedPayment, "storeId") || getAttr(lockedSuborder, "storeId") || 0) ||
                        null,
                    restoredInventory,
                }),
            }, tx);
            if (orderId > 0) {
                const nextParentPayStatus = await recalculateParentOrderPaymentStatus(orderId, tx);
                await recalculateParentOrderFulfillmentStatus(orderId, tx);
                // Keep OrderPaymentAttempt & OrderCollectionClaim synchronized when order has no remaining unpaid/paid suborders
                const normalizedParentPay = String(nextParentPayStatus || "").toUpperCase();
                if (normalizedParentPay === "CANCELLED" || normalizedParentPay === "EXPIRED") {
                    const cancelNow = new Date();
                    await OrderPaymentAttempt.update({
                        status: "CANCELLED",
                        cancelledAt: cancelNow,
                    }, {
                        where: {
                            orderId,
                            status: ["CREATED", "PENDING"],
                        },
                        transaction: tx,
                    }).catch(() => { });
                    await OrderCollectionClaim.update({
                        claimState: "CANCELLED",
                        terminalAt: cancelNow,
                    }, {
                        where: {
                            orderId,
                            claimState: ["CLAIMED"],
                        },
                        transaction: tx,
                    }).catch(() => { });
                }
            }
            await tx.commit();
        }
        catch (error) {
            await tx.rollback();
            throw error;
        }
        try {
            const notifySuborder = activeSuborder;
            const notifyStore = paymentForCancel?.store ??
                paymentForCancel?.get?.("store") ??
                notifySuborder?.store ??
                null;
            const notifyStoreId = Number(getAttr(paymentForCancel, "storeId") || getAttr(notifySuborder, "storeId") || 0);
            const notifyPaymentId = Number(getAttr(paymentForCancel, "id") || paymentId || 0);
            const notifySuborderId = Number(getAttr(notifySuborder, "id") || 0);
            const notifyOrderId = Number(getAttr(notifySuborder?.order, "id") || 0);
            const notifyStoreSlug = String(getAttr(notifyStore, "slug") || "").trim();
            const invoiceNo = String(getAttr(notifySuborder?.order, "invoiceNo") || "").trim();
            if (notifyStoreId > 0) {
                await createSellerNotificationsForStoreRecipients({
                    storeId: notifyStoreId,
                    type: "SELLER_PAYMENT_CANCELLED",
                    title: invoiceNo
                        ? `Payment cancelled for order ${invoiceNo}`
                        : "Payment cancelled for a seller suborder",
                    actionCode: "SELLER_PAYMENT_CANCELLED",
                    orderId: notifyOrderId || null,
                    suborderId: notifySuborderId || null,
                    paymentId: notifyPaymentId || null,
                    route: notifyStoreSlug && notifySuborderId
                        ? `/seller/stores/${encodeURIComponent(notifyStoreSlug)}/orders/${notifySuborderId}`
                        : null,
                    message: "Buyer cancelled the payment before confirmation. Reserved stock has been returned to the catalog.",
                    meta: {
                        invoiceNo: invoiceNo || null,
                        suborderNumber: String(getAttr(notifySuborder, "suborderNumber") || ""),
                        restoredInventory,
                    },
                });
            }
        }
        catch (notifyError) {
            console.warn("[payments/cancel] failed to create seller notification", notifyError);
        }
        const refreshed = await loadPaymentForActor(paymentId);
        return res.json({
            success: true,
            message: "Transaction cancelled successfully.",
            data: serializePaymentDetail(refreshed),
        });
    }
    catch (error) {
        console.error("[payments/cancel] error", error);
        return res.status(500).json({
            success: false,
            message: "Failed to cancel payment transaction.",
        });
    }
});
export default router;
