import { Op } from "sequelize";
import { Router } from "express";
import { DirectPaymentSession, DuitkuCallbackInbox, IpaymuCallbackInbox, Order, OrderCollectionClaim, OrderItem, OrderPaymentAttempt, OrderPaymentAttemptEvent, Payment, PaymentProof, PaymentStatusLog, Product, Shipment, Store, StorePaymentProfile, Suborder, SuborderItem, TrackingEvent, User, } from "../models/index.js";
import { deriveLegacyPaymentStatus, serializeSplitOrder } from "./checkout.js";
import { expireOverduePaymentsForOrder } from "../services/paymentExpiry.service.js";
import { buildGroupedPaymentReadModel } from "../services/groupedPaymentReadModel.service.js";
import { getLatestTimelineRecord, sortTimelineDesc, } from "../services/paymentReadModel.js";
import { buildFulfillmentStatusMeta, buildOrderStatusMeta, buildPaymentStatusMeta, } from "../services/orderLifecycleContract.service.js";
import { buildSuborderShippingReadModel } from "../services/orderShippingReadModel.service.js";
import { buildSplitOperationalTruth } from "../services/splitOperationalTruth.service.js";
import { buildPaymentCollectionDto } from "../services/payments/paymentCollectionDto.service.js";
import { formatCompactOrderNumber } from "../services/notification.service.js";
import { recalculateParentOrderFulfillmentStatus, recalculateParentOrderPaymentStatus, } from "../services/orderPaymentAggregation.service.js";
import { requireAdmin } from "../middleware/requireRole.js";
const router = Router();
const asSingle = (value) => (Array.isArray(value) ? value[0] : value);
const getAttr = (row, key) => row?.getDataValue?.(key) ?? row?.get?.(key) ?? row?.dataValues?.[key];
const toNumber = (value, fallback = 0) => {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : fallback;
};
const toUpper = (value, fallback = "") => String(value || fallback)
    .toUpperCase()
    .trim();
const parsePositiveInt = (raw, fallback, min, max) => {
    const parsed = Number(raw);
    if (!Number.isFinite(parsed))
        return fallback;
    return Math.max(min, Math.min(max, Math.floor(parsed)));
};
const allowedParentPaymentStatuses = new Set(["UNPAID", "PARTIALLY_PAID", "PAID"]);
const allowedReviewStatuses = new Set(["PENDING", "APPROVED", "REJECTED"]);
const allowedCheckoutModes = new Set(["LEGACY", "SINGLE_STORE", "MULTI_STORE"]);
const expireOverduePaymentsForAuditOrders = async (orders) => {
    const orderIds = Array.from(new Set((Array.isArray(orders) ? orders : [])
        .map((order) => toNumber(getAttr(order, "id"), 0))
        .filter((orderId) => orderId > 0)));
    let changed = false;
    for (const orderId of orderIds) {
        const expired = await expireOverduePaymentsForOrder(orderId);
        changed = changed || expired;
    }
    return changed;
};
const normalizeProofSummary = (proofs) => {
    const latest = getLatestTimelineRecord(proofs);
    if (!latest)
        return null;
    const uploadedBy = latest?.uploadedByUser ?? latest?.get?.("uploadedByUser") ?? null;
    const reviewedBy = latest?.reviewedByUser ?? latest?.get?.("reviewedByUser") ?? null;
    const reviewStatus = toUpper(getAttr(latest, "reviewStatus"), "PENDING");
    return {
        id: toNumber(getAttr(latest, "id")),
        proofImageUrl: String(getAttr(latest, "proofImageUrl") || ""),
        senderName: String(getAttr(latest, "senderName") || ""),
        senderBankOrWallet: String(getAttr(latest, "senderBankOrWallet") || ""),
        transferAmount: toNumber(getAttr(latest, "transferAmount")),
        transferTime: getAttr(latest, "transferTime") || null,
        note: getAttr(latest, "note") ? String(getAttr(latest, "note")) : null,
        reviewNote: getAttr(latest, "reviewNote") ? String(getAttr(latest, "reviewNote")) : null,
        reviewStatus,
        reviewMeta: {
            code: reviewStatus,
            label: reviewStatus === "APPROVED"
                ? "Approved"
                : reviewStatus === "REJECTED"
                    ? "Rejected"
                    : "Pending",
            tone: reviewStatus === "APPROVED"
                ? "emerald"
                : reviewStatus === "REJECTED"
                    ? "rose"
                    : "amber",
        },
        reviewedByUserId: toNumber(getAttr(latest, "reviewedByUserId"), 0) || null,
        reviewedByName: getAttr(reviewedBy, "name") ? String(getAttr(reviewedBy, "name")) : null,
        uploadedByUserId: toNumber(getAttr(latest, "uploadedByUserId"), 0) || null,
        uploadedByName: getAttr(uploadedBy, "name") ? String(getAttr(uploadedBy, "name")) : null,
        reviewedAt: getAttr(latest, "reviewedAt") || null,
        createdAt: getAttr(latest, "createdAt") || null,
    };
};
const normalizePaymentStatusLogs = (logs) => {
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
        const oldStatus = getAttr(log, "oldStatus") ? String(getAttr(log, "oldStatus")) : null;
        const newStatus = toUpper(getAttr(log, "newStatus"), "");
        return {
            id: toNumber(getAttr(log, "id")),
            oldStatus,
            oldStatusMeta: oldStatus ? buildPaymentStatusMeta(oldStatus) : null,
            newStatus,
            newStatusMeta: newStatus ? buildPaymentStatusMeta(newStatus) : null,
            actorType: toUpper(getAttr(log, "actorType"), "SYSTEM"),
            actorId: toNumber(getAttr(log, "actorId"), 0) || null,
            actorName: getAttr(actorUser, "name") ? String(getAttr(actorUser, "name")) : null,
            note: getAttr(log, "note") ? String(getAttr(log, "note")) : null,
            createdAt: getAttr(log, "createdAt") || null,
        };
    });
};
const buildAuditWhere = async (query) => {
    const where = {};
    const search = String(asSingle(query.search) ?? asSingle(query.q) ?? "").trim();
    const paymentStatus = toUpper(asSingle(query.paymentStatus));
    const reviewStatus = toUpper(asSingle(query.reviewStatus));
    const checkoutMode = toUpper(asSingle(query.checkoutMode));
    const storeId = toNumber(asSingle(query.storeId), 0);
    if (search) {
        const likeSearch = `%${search}%`;
        const orClauses = [
            { invoiceNo: { [Op.like]: likeSearch } },
            { customerName: { [Op.like]: likeSearch } },
            { "$customer.name$": { [Op.like]: likeSearch } },
            { "$customer.email$": { [Op.like]: likeSearch } },
        ];
        const tpMatch = /^TP-\d{6}-(\d+)$/i.exec(search);
        if (tpMatch) {
            const parsedId = Number(tpMatch[1]);
            if (Number.isFinite(parsedId) && parsedId > 0) {
                orClauses.push({ id: parsedId });
            }
        }
        else if (/^\d+$/.test(search)) {
            const parsedId = Number(search);
            if (Number.isFinite(parsedId) && parsedId > 0) {
                orClauses.push({ id: parsedId });
            }
        }
        where[Op.or] = orClauses;
    }
    if (allowedParentPaymentStatuses.has(paymentStatus)) {
        where.paymentStatus = paymentStatus;
    }
    if (allowedCheckoutModes.has(checkoutMode)) {
        where.checkoutMode = checkoutMode;
    }
    if (storeId > 0) {
        const matchedSuborders = await Suborder.findAll({
            where: { storeId },
            attributes: ["orderId"],
            raw: true,
        });
        const orderIds = Array.from(new Set(matchedSuborders
            .map((row) => toNumber(row.orderId, 0))
            .filter((orderId) => orderId > 0)));
        where.id = { [Op.in]: orderIds.length > 0 ? orderIds : [0] };
    }
    if (allowedReviewStatuses.has(reviewStatus)) {
        const matchedProofs = await PaymentProof.findAll({
            where: { reviewStatus },
            attributes: [],
            include: [
                {
                    model: Payment,
                    as: "payment",
                    attributes: [],
                    required: true,
                    include: [
                        {
                            model: Suborder,
                            as: "suborder",
                            attributes: ["orderId"],
                            required: true,
                        },
                    ],
                },
            ],
            raw: true,
        });
        const reviewOrderIds = Array.from(new Set(matchedProofs
            .map((row) => toNumber(row["payment.suborder.orderId"], 0))
            .filter((orderId) => orderId > 0)));
        const currentIds = where.id?.[Op.in];
        const mergedIds = Array.isArray(currentIds)
            ? currentIds.filter((orderId) => reviewOrderIds.includes(orderId))
            : reviewOrderIds;
        where.id = { [Op.in]: mergedIds.length > 0 ? mergedIds : [0] };
    }
    return {
        where,
        filters: {
            search,
            paymentStatus: allowedParentPaymentStatuses.has(paymentStatus) ? paymentStatus : "",
            reviewStatus: allowedReviewStatuses.has(reviewStatus) ? reviewStatus : "",
            checkoutMode: allowedCheckoutModes.has(checkoutMode) ? checkoutMode : "",
            storeId: storeId > 0 ? storeId : null,
        },
    };
};
const auditListInclude = [
    {
        model: User,
        as: "customer",
        attributes: ["id", "name", "email", "phoneNumber"],
        required: false,
    },
    {
        model: OrderCollectionClaim,
        as: "collectionClaim",
        attributes: ["id", "orderId", "rail", "claimState", "claimSource", "orderPaymentAttemptId", "claimedAt", "paidAt", "terminalAt", "createdAt", "updatedAt"],
        required: false,
    },
    {
        model: OrderPaymentAttempt,
        as: "paymentAttempts",
        attributes: ["id", "orderId", "provider", "status", "manualReviewReason", "merchantOrderId", "providerReference", "providerLastMessage", "paymentUrl", "amount", "currency", "expiresAt", "paidAt", "createdAt", "updatedAt"],
        required: false,
        include: [
            {
                model: DuitkuCallbackInbox,
                as: "callbackInboxRows",
                attributes: ["id", "paymentAttemptId", "resolvedPaymentAttemptId", "merchantOrderIdRaw", "providerReferenceRaw", "amountRaw", "paymentCodeRaw", "bindingState", "processingResult", "lastReceivedAt", "createdAt", "updatedAt"],
                required: false,
            },
            {
                model: IpaymuCallbackInbox,
                as: "ipaymuCallbackInboxRows",
                attributes: ["id", "paymentAttemptId", "resolvedPaymentAttemptId", "trxIdRaw", "viaRaw", "channelRaw", "bindingState", "processingResult", "lastReceivedAt", "createdAt", "updatedAt"],
                required: false,
            },
            {
                model: OrderPaymentAttemptEvent,
                as: "events",
                attributes: ["id", "paymentAttemptId", "paymentCode", "lastReceivedAt", "updatedAt"],
                required: false,
            },
        ],
    },
    {
        model: Suborder,
        as: "suborders",
        attributes: ["id", "storeId", "paymentStatus"],
        required: false,
        include: [
            {
                model: Store,
                as: "store",
                attributes: ["id", "name", "slug", "phone", "whatsapp"],
                required: false,
            },
            {
                model: Payment,
                as: "payments",
                attributes: ["id", "suborderId", "storeId", "paymentChannel", "paymentType", "amount", "status"],
                required: false,
                include: [
                    {
                        model: PaymentProof,
                        as: "proofs",
                        attributes: ["id", "reviewStatus", "createdAt"],
                        required: false,
                    },
                ],
            },
            {
                model: Shipment,
                as: "shipment",
                attributes: [
                    "id",
                    "orderId",
                    "suborderId",
                    "storeId",
                    "sellerUserId",
                    "status",
                    "courierCode",
                    "courierService",
                    "trackingNumber",
                    "estimatedDelivery",
                    "shippingFee",
                    "shippingAddressSnapshot",
                    "shippingRateSnapshot",
                    "createdAt",
                    "updatedAt",
                ],
                required: false,
                include: [
                    {
                        model: TrackingEvent,
                        as: "trackingEvents",
                        attributes: [
                            "id",
                            "shipmentId",
                            "eventType",
                            "eventLabel",
                            "eventDescription",
                            "occurredAt",
                            "source",
                            "actorType",
                            "actorId",
                            "metadata",
                            "createdAt",
                        ],
                        required: false,
                    },
                ],
            },
        ],
    },
];
const detailInclude = [
    {
        model: User,
        as: "customer",
        attributes: ["id", "name", "email", "phoneNumber", "role"],
        required: false,
    },
    {
        model: OrderCollectionClaim,
        as: "collectionClaim",
        attributes: ["id", "orderId", "rail", "claimState", "claimSource", "orderPaymentAttemptId", "claimedAt", "paidAt", "terminalAt", "createdAt", "updatedAt"],
        required: false,
    },
    {
        model: OrderPaymentAttempt,
        as: "paymentAttempts",
        attributes: ["id", "orderId", "provider", "status", "manualReviewReason", "merchantOrderId", "providerReference", "providerLastMessage", "paymentUrl", "amount", "currency", "expiresAt", "paidAt", "createdAt", "updatedAt"],
        required: false,
        include: [
            {
                model: DuitkuCallbackInbox,
                as: "callbackInboxRows",
                attributes: ["id", "paymentAttemptId", "resolvedPaymentAttemptId", "merchantOrderIdRaw", "providerReferenceRaw", "amountRaw", "paymentCodeRaw", "bindingState", "processingResult", "lastReceivedAt", "createdAt", "updatedAt"],
                required: false,
            },
            {
                model: IpaymuCallbackInbox,
                as: "ipaymuCallbackInboxRows",
                attributes: ["id", "paymentAttemptId", "resolvedPaymentAttemptId", "trxIdRaw", "viaRaw", "channelRaw", "bindingState", "processingResult", "lastReceivedAt", "createdAt", "updatedAt"],
                required: false,
            },
            {
                model: OrderPaymentAttemptEvent,
                as: "events",
                attributes: ["id", "paymentAttemptId", "paymentCode", "lastReceivedAt", "updatedAt"],
                required: false,
            },
        ],
    },
    {
        model: OrderItem,
        as: "items",
        attributes: ["id", "productId", "quantity", "price"],
        required: false,
        include: [
            {
                model: Product,
                as: "product",
                attributes: ["id", "name", "slug"],
                required: false,
            },
        ],
    },
    {
        model: Suborder,
        as: "suborders",
        attributes: [
            "id",
            "orderId",
            "suborderNumber",
            "storeId",
            "storePaymentProfileId",
            "subtotalAmount",
            "shippingAmount",
            "serviceFeeAmount",
            "totalAmount",
            "paymentMethod",
            "paymentStatus",
            "fulfillmentStatus",
            "expiresAt",
            "paidAt",
            "createdAt",
        ],
        required: false,
        include: [
            {
                model: Store,
                as: "store",
                attributes: ["id", "ownerUserId", "name", "slug", "status", "phone", "whatsapp"],
                required: false,
            },
            {
                model: StorePaymentProfile,
                as: "paymentProfile",
                attributes: [
                    "id",
                    "storeId",
                    "providerCode",
                    "paymentType",
                    "accountName",
                    "merchantName",
                    "merchantId",
                    "isActive",
                    "verificationStatus",
                    "instructionText",
                ],
                required: false,
            },
            {
                model: SuborderItem,
                as: "items",
                attributes: [
                    "id",
                    "productId",
                    "storeId",
                    "productNameSnapshot",
                    "skuSnapshot",
                    "priceSnapshot",
                    "qty",
                    "totalPrice",
                ],
                required: false,
                include: [
                    {
                        model: Product,
                        as: "product",
                        attributes: ["id", "name", "slug"],
                        required: false,
                    },
                ],
            },
            {
                model: Payment,
                as: "payments",
                attributes: [
                    "id",
                    "suborderId",
                    "storeId",
                    "storePaymentProfileId",
                    "paymentChannel",
                    "paymentType",
                    "externalReference",
                    "internalReference",
                    "amount",
                    "qrImageUrl",
                    "qrPayload",
                    "status",
                    "expiresAt",
                    "paidAt",
                    "createdAt",
                ],
                required: false,
                include: [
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
                        required: false,
                        include: [
                            {
                                model: User,
                                as: "uploadedByUser",
                                attributes: ["id", "name", "email"],
                                required: false,
                            },
                            {
                                model: User,
                                as: "reviewedByUser",
                                attributes: ["id", "name", "email"],
                                required: false,
                            },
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
                ],
            },
        ],
    },
];
const summarizeAuditRow = (order) => {
    const suborders = Array.isArray(order?.suborders) ? order.suborders : [];
    const allPayments = suborders.flatMap((suborder) => Array.isArray(suborder?.payments) ? suborder.payments : []);
    const collection = buildPaymentCollectionDto({ order, payments: allPayments });
    const paymentStatus = toUpper(getAttr(order, "paymentStatus"), suborders.length > 0 ? "UNPAID" : deriveLegacyPaymentStatus(order));
    let paidSuborders = 0;
    let pendingSuborders = 0;
    let unpaidSuborders = 0;
    let rejectedPayments = 0;
    let operationalPaidSuborders = 0;
    let operationalPendingSuborders = 0;
    let operationalUnpaidSuborders = 0;
    let operationalShipmentLaneSuborders = 0;
    let operationalFinalNegativeSuborders = 0;
    suborders.forEach((suborder) => {
        const suborderStatus = toUpper(getAttr(suborder, "paymentStatus"), "UNPAID");
        if (suborderStatus === "PAID")
            paidSuborders += 1;
        else if (suborderStatus === "PENDING_CONFIRMATION")
            pendingSuborders += 1;
        else
            unpaidSuborders += 1;
        const payments = Array.isArray(suborder?.payments) ? suborder.payments : [];
        const latestPayment = sortTimelineDesc(payments)[0] ?? null;
        const paymentReadModel = buildGroupedPaymentReadModel({
            paymentStatus: getAttr(latestPayment, "status") || "CREATED",
            suborderPaymentStatus: suborderStatus,
            expiresAt: getAttr(latestPayment, "expiresAt") || null,
            hasPaymentRecord: Boolean(latestPayment),
            missingPaymentReason: "Payment record not found for this suborder.",
        });
        const shippingReadModel = buildSuborderShippingReadModel(suborder);
        const operationalTruth = buildSplitOperationalTruth({
            paymentStatus: suborderStatus,
            paymentReadModel,
            shipmentReadModel: shippingReadModel,
        });
        const operationalPaymentStatus = toUpper(operationalTruth?.payment?.settlementStatus || operationalTruth?.payment?.status, suborderStatus);
        const operationalSummaryCode = toUpper(operationalTruth?.statusSummary?.code, operationalPaymentStatus);
        const operationalSummaryLane = toUpper(operationalTruth?.statusSummary?.lane, operationalPaymentStatus === "PAID" ? "SHIPMENT" : "PAYMENT");
        const operationalFinalNegative = Boolean(operationalTruth?.finality?.isFinalNegative);
        if (operationalPaymentStatus === "PAID")
            operationalPaidSuborders += 1;
        else if (operationalPaymentStatus === "PENDING_CONFIRMATION") {
            operationalPendingSuborders += 1;
        }
        else {
            operationalUnpaidSuborders += 1;
        }
        if (operationalSummaryLane === "SHIPMENT" && !operationalFinalNegative) {
            operationalShipmentLaneSuborders += 1;
        }
        if (operationalFinalNegative ||
            ["FAILED", "EXPIRED", "CANCELLED", "RETURNED", "FAILED_DELIVERY"].includes(operationalSummaryCode)) {
            operationalFinalNegativeSuborders += 1;
        }
        payments.forEach((payment) => {
            const latestProof = normalizeProofSummary(payment?.proofs ?? []);
            const paymentState = toUpper(getAttr(payment, "status"), "CREATED");
            if (paymentState === "REJECTED" || latestProof?.reviewStatus === "REJECTED") {
                rejectedPayments += 1;
            }
        });
    });
    const storesMap = new Map();
    suborders.forEach((suborder) => {
        const storeId = toNumber(getAttr(suborder, "storeId"), 0);
        if (storeId > 0 && !storesMap.has(storeId)) {
            storesMap.set(storeId, {
                id: storeId,
                name: String(getAttr(suborder?.store, "name") || `Store #${storeId}`),
                slug: getAttr(suborder?.store, "slug") ? String(getAttr(suborder?.store, "slug")) : null,
                phone: getAttr(suborder?.store, "phone") ? String(getAttr(suborder?.store, "phone")) : null,
                whatsapp: getAttr(suborder?.store, "whatsapp")
                    ? String(getAttr(suborder?.store, "whatsapp"))
                    : null,
            });
        }
    });
    const stores = Array.from(storesMap.values());
    const customer = order?.customer ?? order?.get?.("customer") ?? null;
    const orderId = toNumber(getAttr(order, "id"));
    const invoiceNo = String(getAttr(order, "invoiceNo") || "");
    const createdAt = getAttr(order, "createdAt") || null;
    const updatedAt = getAttr(order, "updatedAt") || createdAt;
    const compactOrderNo = formatCompactOrderNumber(invoiceNo, orderId, createdAt);
    const orderStatus = String(getAttr(order, "status") || "pending");
    const paidLikeSet = new Set(["PAID", "APPROVED", "SETTLED", "SUCCESS", "COMPLETED", "GATEWAY_VERIFIED"]);
    const blockedLikeSet = new Set(["BLOCKED", "FAILED", "REJECTED"]);
    const closedLikeSet = new Set(["EXPIRED", "CANCELLED", "EXPIRED_CLOSED", "GATEWAY_CLOSED"]);
    const isPaid = (val) => paidLikeSet.has(toUpper(val));
    const isBlocked = (val) => blockedLikeSet.has(toUpper(val));
    const railUpper = toUpper(collection.collectionRail, "");
    const isGateway = railUpper.includes("DUITKU") ||
        railUpper.includes("IPAYMU") ||
        railUpper.includes("PLATFORM_DIRECT") ||
        railUpper.includes("STRIPE") ||
        railUpper.includes("MIDTRANS");
    const isTerminalUnpaid = !isPaid(paymentStatus) &&
        (toUpper(orderStatus) === "CANCELLED" ||
            toUpper(orderStatus) === "EXPIRED" ||
            toUpper(collection.claimState) === "EXPIRED" ||
            toUpper(collection.attemptStatus) === "EXPIRED" ||
            toUpper(collection.attemptStatus) === "CANCELLED");
    let splitStatus = paymentStatus || "UNKNOWN";
    if (rejectedPayments > 0) {
        splitStatus = "REJECTED";
    }
    else if (isTerminalUnpaid ||
        (operationalFinalNegativeSuborders > 0 && paidSuborders === 0 && !isPaid(paymentStatus))) {
        splitStatus =
            toUpper(orderStatus) === "EXPIRED" || toUpper(collection.attemptStatus) === "EXPIRED"
                ? "EXPIRED"
                : "CANCELLED";
    }
    else if (pendingSuborders > 0) {
        splitStatus = "PENDING";
    }
    else if (unpaidSuborders > 0) {
        splitStatus = paidSuborders > 0 ? "MISMATCH" : "UNPAID";
    }
    else if (paidSuborders > 0) {
        splitStatus = "PAID";
    }
    const latestProofs = allPayments
        .map((p) => normalizeProofSummary(p?.proofs ?? []))
        .filter(Boolean);
    let proofReviewStatus = "NO_PROOF";
    if (latestProofs.some((p) => p.reviewStatus === "REJECTED") || rejectedPayments > 0) {
        proofReviewStatus = "REJECTED";
    }
    else if (latestProofs.some((p) => ["PENDING", "UNDER_REVIEW"].includes(p.reviewStatus))) {
        proofReviewStatus = "UNDER_REVIEW";
    }
    else if (latestProofs.some((p) => p.reviewStatus === "APPROVED")) {
        proofReviewStatus = "APPROVED";
    }
    else if (isGateway) {
        if (paidSuborders > 0 || isPaid(paymentStatus))
            proofReviewStatus = "GATEWAY_VERIFIED";
        else if (isTerminalUnpaid)
            proofReviewStatus = "GATEWAY_CLOSED";
        else
            proofReviewStatus = "AWAITING_GATEWAY";
    }
    else if (pendingSuborders > 0) {
        proofReviewStatus = "UNDER_REVIEW";
    }
    else if (paidSuborders > 0) {
        proofReviewStatus = "APPROVED";
    }
    const hasMismatch = splitStatus === "MISMATCH" ||
        (isPaid(paymentStatus) && !isPaid(splitStatus)) ||
        (!isPaid(paymentStatus) && isPaid(splitStatus)) ||
        (isGateway &&
            toUpper(collection.callbackState) === "BOUND" &&
            toUpper(collection.claimState) === "PAID" &&
            !isPaid(paymentStatus));
    let risk = "clear";
    if (hasMismatch) {
        risk = "mismatch";
    }
    else if (isBlocked(paymentStatus) || isBlocked(splitStatus) || isBlocked(proofReviewStatus)) {
        risk = "blocked";
    }
    else if (proofReviewStatus === "UNDER_REVIEW") {
        risk = "proof_review";
    }
    else if (closedLikeSet.has(toUpper(splitStatus)) && !isPaid(paymentStatus)) {
        risk = "clear";
    }
    else if (!isPaid(paymentStatus) || !isPaid(splitStatus)) {
        risk = "urgent";
    }
    return {
        orderId,
        orderNumber: String(invoiceNo || orderId || ""),
        invoiceNo,
        compactOrderNo,
        checkoutMode: toUpper(getAttr(order, "checkoutMode"), suborders.length > 1 ? "MULTI_STORE" : "LEGACY") ||
            "LEGACY",
        buyerName: String(getAttr(order, "customerName") || getAttr(customer, "name") || "Guest"),
        buyerEmail: getAttr(customer, "email") ? String(getAttr(customer, "email")) : null,
        buyerPhone: getAttr(order, "customerPhone")
            ? String(getAttr(order, "customerPhone"))
            : getAttr(customer, "phoneNumber")
                ? String(getAttr(customer, "phoneNumber"))
                : null,
        totalStores: stores.length,
        stores,
        grandTotal: toNumber(getAttr(order, "totalAmount")),
        orderStatus,
        orderStatusMeta: buildOrderStatusMeta(orderStatus),
        paymentStatus,
        paymentStatusMeta: buildPaymentStatusMeta(paymentStatus),
        splitStatus,
        proofReviewStatus,
        hasMismatch,
        risk,
        createdAt,
        updatedAt,
        collection,
        collectionRail: collection.collectionRail,
        claimState: collection.claimState,
        attemptStatus: collection.attemptStatus,
        paymentUrl: collection.paymentUrl,
        callbackState: collection.callbackState,
        manualReviewReason: collection.manualReviewReason,
        counts: {
            paidSuborders,
            pendingSuborders,
            unpaidSuborders,
            rejectedPayments,
        },
        operationalCounts: {
            paidSuborders: operationalPaidSuborders,
            pendingSuborders: operationalPendingSuborders,
            unpaidSuborders: operationalUnpaidSuborders,
            rejectedPayments,
            shipmentLaneSuborders: operationalShipmentLaneSuborders,
            finalNegativeSuborders: operationalFinalNegativeSuborders,
        },
    };
};
const serializeAuditDetail = (order) => {
    const split = serializeSplitOrder(order);
    const customer = order?.customer ?? order?.get?.("customer") ?? null;
    const suborders = Array.isArray(order?.suborders) ? order.suborders : [];
    const allPayments = suborders.flatMap((suborder) => Array.isArray(suborder?.payments) ? suborder.payments : []);
    const parentCollection = buildPaymentCollectionDto({ order, payments: allPayments });
    const parentOrderId = toNumber(getAttr(order, "id"));
    const parentInvoiceNo = String(getAttr(order, "invoiceNo") || "");
    const parentCreatedAt = getAttr(order, "createdAt") || null;
    const parentCompactOrderNo = formatCompactOrderNumber(parentInvoiceNo, parentOrderId, parentCreatedAt);
    return {
        parent: {
            orderId: parentOrderId,
            orderNumber: String(parentInvoiceNo || parentOrderId || ""),
            invoiceNo: parentInvoiceNo,
            compactOrderNo: parentCompactOrderNo,
            checkoutMode: split.checkoutMode,
            paymentStatus: split.paymentStatus,
            paymentStatusMeta: buildPaymentStatusMeta(split.paymentStatus),
            orderStatus: String(getAttr(order, "status") || "pending"),
            orderStatusMeta: buildOrderStatusMeta(getAttr(order, "status") || "pending"),
            paymentMethod: getAttr(order, "paymentMethod")
                ? String(getAttr(order, "paymentMethod"))
                : null,
            customerName: String(getAttr(order, "customerName") || getAttr(customer, "name") || "Guest"),
            customerPhone: getAttr(order, "customerPhone")
                ? String(getAttr(order, "customerPhone"))
                : null,
            customerAddress: getAttr(order, "customerAddress")
                ? String(getAttr(order, "customerAddress"))
                : null,
            buyer: customer
                ? {
                    id: toNumber(getAttr(customer, "id"), 0) || null,
                    name: String(getAttr(customer, "name") || ""),
                    email: getAttr(customer, "email") ? String(getAttr(customer, "email")) : null,
                    phone: getAttr(customer, "phoneNumber")
                        ? String(getAttr(customer, "phoneNumber"))
                        : getAttr(order, "customerPhone")
                            ? String(getAttr(order, "customerPhone"))
                            : null,
                    role: getAttr(customer, "role") ? String(getAttr(customer, "role")) : null,
                }
                : null,
            summary: split.summary,
            collection: parentCollection,
            collectionRail: parentCollection.collectionRail,
            claimState: parentCollection.claimState,
            attemptStatus: parentCollection.attemptStatus,
            paymentUrl: parentCollection.paymentUrl,
            callbackState: parentCollection.callbackState,
            manualReviewReason: parentCollection.manualReviewReason,
            createdAt: getAttr(order, "createdAt") || null,
            updatedAt: getAttr(order, "updatedAt") || null,
        },
        counts: summarizeAuditRow(order).counts,
        split,
        suborders: suborders.map((suborder) => {
            const payments = sortTimelineDesc(Array.isArray(suborder?.payments) ? suborder.payments : []);
            const collection = buildPaymentCollectionDto({ order, payments });
            const latestPayment = payments[0] ?? null;
            const paymentStatus = String(getAttr(suborder, "paymentStatus") || "UNPAID");
            const paymentReadModel = buildGroupedPaymentReadModel({
                paymentStatus: getAttr(latestPayment, "status") || "CREATED",
                suborderPaymentStatus: paymentStatus,
                expiresAt: getAttr(latestPayment, "expiresAt") || null,
                hasPaymentRecord: Boolean(latestPayment),
                missingPaymentReason: "Payment record not found for this suborder.",
            });
            const shippingReadModel = buildSuborderShippingReadModel(suborder);
            const operationalTruth = buildSplitOperationalTruth({
                paymentStatus,
                paymentReadModel,
                shipmentReadModel: shippingReadModel,
            });
            return {
                suborderId: toNumber(getAttr(suborder, "id")),
                suborderNumber: String(getAttr(suborder, "suborderNumber") || ""),
                compactSuborderNo: String(getAttr(suborder, "suborderNumber") || "").replace(/^STORE-IDEMP-[A-Za-z0-9]+/, parentCompactOrderNo) || `${parentCompactOrderNo}-S01`,
                store: {
                    id: toNumber(getAttr(suborder?.store, "id"), 0) || null,
                    ownerUserId: toNumber(getAttr(suborder?.store, "ownerUserId"), 0) || null,
                    name: String(getAttr(suborder?.store, "name") || `Store #${getAttr(suborder, "storeId")}`),
                    slug: getAttr(suborder?.store, "slug")
                        ? String(getAttr(suborder?.store, "slug"))
                        : null,
                    status: getAttr(suborder?.store, "status")
                        ? String(getAttr(suborder?.store, "status"))
                        : null,
                    phone: getAttr(suborder?.store, "phone")
                        ? String(getAttr(suborder?.store, "phone"))
                        : null,
                    whatsapp: getAttr(suborder?.store, "whatsapp")
                        ? String(getAttr(suborder?.store, "whatsapp"))
                        : null,
                },
                subtotalAmount: toNumber(getAttr(suborder, "subtotalAmount")),
                shippingAmount: toNumber(getAttr(suborder, "shippingAmount")),
                serviceFeeAmount: toNumber(getAttr(suborder, "serviceFeeAmount")),
                totalAmount: toNumber(getAttr(suborder, "totalAmount")),
                paymentMethod: String(getAttr(suborder, "paymentMethod") || "QRIS"),
                paymentStatus,
                paymentStatusMeta: buildPaymentStatusMeta(paymentStatus),
                fulfillmentStatus: String(getAttr(suborder, "fulfillmentStatus") || "UNFULFILLED"),
                fulfillmentStatusMeta: buildFulfillmentStatusMeta(getAttr(suborder, "fulfillmentStatus") || "UNFULFILLED"),
                paidAt: getAttr(suborder, "paidAt") || null,
                collection,
                collectionRail: collection.collectionRail,
                claimState: collection.claimState,
                attemptStatus: collection.attemptStatus,
                paymentUrl: collection.paymentUrl,
                callbackState: collection.callbackState,
                manualReviewReason: collection.manualReviewReason,
                shippingStatus: shippingReadModel.shippingStatus,
                shippingStatusMeta: shippingReadModel.shippingStatusMeta,
                latestTrackingEvent: shippingReadModel.latestTrackingEvent,
                hasActiveShipment: shippingReadModel.hasActiveShipment,
                hasTrackingNumber: shippingReadModel.hasTrackingNumber,
                usedLegacyFallback: shippingReadModel.usedLegacyFallback,
                hasPersistedShipment: shippingReadModel.hasPersistedShipment,
                trackingEventCount: shippingReadModel.trackingEventCount,
                missingTrackingTimeline: shippingReadModel.missingTrackingTimeline,
                incompleteTrackingData: shippingReadModel.incompleteTrackingData,
                shipments: shippingReadModel.shipments,
                operationalTruth,
                paymentProfile: getAttr(suborder?.paymentProfile, "id")
                    ? {
                        id: toNumber(getAttr(suborder?.paymentProfile, "id")),
                        providerCode: String(getAttr(suborder?.paymentProfile, "providerCode") || ""),
                        paymentType: String(getAttr(suborder?.paymentProfile, "paymentType") || ""),
                        accountName: String(getAttr(suborder?.paymentProfile, "accountName") || ""),
                        merchantName: String(getAttr(suborder?.paymentProfile, "merchantName") || ""),
                        merchantId: getAttr(suborder?.paymentProfile, "merchantId")
                            ? String(getAttr(suborder?.paymentProfile, "merchantId"))
                            : null,
                        isActive: Boolean(getAttr(suborder?.paymentProfile, "isActive")),
                        verificationStatus: String(getAttr(suborder?.paymentProfile, "verificationStatus") || "INACTIVE"),
                        instructionText: getAttr(suborder?.paymentProfile, "instructionText")
                            ? String(getAttr(suborder?.paymentProfile, "instructionText"))
                            : null,
                    }
                    : null,
                items: (Array.isArray(suborder?.items) ? suborder.items : []).map((item) => ({
                    id: toNumber(getAttr(item, "id")),
                    productId: toNumber(getAttr(item, "productId")),
                    productName: String(getAttr(item, "productNameSnapshot") ||
                        getAttr(item?.product, "name") ||
                        `Product #${getAttr(item, "productId")}`),
                    slug: getAttr(item?.product, "slug") ? String(getAttr(item?.product, "slug")) : "",
                    sku: getAttr(item, "skuSnapshot") ? String(getAttr(item, "skuSnapshot")) : null,
                    qty: toNumber(getAttr(item, "qty")),
                    price: toNumber(getAttr(item, "priceSnapshot")),
                    totalPrice: toNumber(getAttr(item, "totalPrice")),
                })),
                payments: payments.map((payment) => ({
                    id: toNumber(getAttr(payment, "id")),
                    internalReference: String(getAttr(payment, "internalReference") || ""),
                    externalReference: getAttr(payment, "externalReference")
                        ? String(getAttr(payment, "externalReference"))
                        : null,
                    paymentChannel: String(getAttr(payment, "paymentChannel") || "QRIS"),
                    paymentType: String(getAttr(payment, "paymentType") || "QRIS_STATIC"),
                    amount: toNumber(getAttr(payment, "amount")),
                    status: String(getAttr(payment, "status") || "CREATED"),
                    statusMeta: buildPaymentStatusMeta(getAttr(payment, "status") || "CREATED"),
                    qrImageUrl: getAttr(payment, "qrImageUrl")
                        ? String(getAttr(payment, "qrImageUrl"))
                        : null,
                    qrPayload: getAttr(payment, "qrPayload")
                        ? String(getAttr(payment, "qrPayload"))
                        : null,
                    expiresAt: getAttr(payment, "expiresAt") || null,
                    paidAt: getAttr(payment, "paidAt") || null,
                    proofSubmitted: Array.isArray(payment?.proofs) && payment.proofs.length > 0,
                    proof: normalizeProofSummary(payment?.proofs ?? []),
                    collection,
                    collectionRail: collection.collectionRail,
                    claimState: collection.claimState,
                    attemptStatus: collection.attemptStatus,
                    paymentUrl: collection.paymentUrl,
                    callbackState: collection.callbackState,
                    manualReviewReason: collection.manualReviewReason,
                    logs: normalizePaymentStatusLogs(payment?.statusLogs ?? []),
                })),
            };
        }),
    };
};
router.get("/", async (req, res) => {
    try {
        const page = parsePositiveInt(asSingle(req.query.page), 1, 1, 1_000_000);
        const pageSize = parsePositiveInt(asSingle(req.query.pageSize) ?? asSingle(req.query.limit), 10, 1, 100);
        const search = String(asSingle(req.query.search) ?? asSingle(req.query.q) ?? "").trim();
        const paymentStatus = toUpper(asSingle(req.query.paymentStatus));
        const reviewStatus = toUpper(asSingle(req.query.reviewStatus));
        const checkoutMode = toUpper(asSingle(req.query.checkoutMode));
        const riskFilter = String(asSingle(req.query.risk) ?? "all").trim().toLowerCase() || "all";
        const storeId = toNumber(asSingle(req.query.storeId), 0);
        const parsed = await buildAuditWhere({
            checkoutMode,
            storeId: storeId > 0 ? storeId : undefined,
        });
        const loadAllRows = () => Order.findAll({
            where: parsed.where,
            include: auditListInclude,
            attributes: [
                "id",
                "invoiceNo",
                "checkoutMode",
                "customerName",
                "customerPhone",
                "paymentStatus",
                "status",
                "totalAmount",
                "createdAt",
                "updatedAt",
            ],
            order: [["createdAt", "DESC"]],
        });
        const [initialRows, allStores] = await Promise.all([
            loadAllRows(),
            Store.findAll({
                attributes: ["id", "name", "slug"],
                order: [["name", "ASC"]],
            }),
        ]);
        let rows = initialRows;
        const unpaidCandidates = rows.filter((order) => toUpper(getAttr(order, "paymentStatus"), "UNPAID") === "UNPAID");
        if (unpaidCandidates.length > 0) {
            const expired = await expireOverduePaymentsForAuditOrders(unpaidCandidates);
            if (expired) {
                rows = await loadAllRows();
            }
        }
        const searchLower = search.toLowerCase();
        const paidStatuses = new Set(["PAID", "APPROVED", "SETTLED", "SUCCESS", "COMPLETED", "GATEWAY_VERIFIED"]);
        const baseFiltered = rows.map(summarizeAuditRow).filter((item) => {
            if (searchLower) {
                const haystacks = [
                    item.compactOrderNo,
                    item.invoiceNo,
                    item.orderNumber,
                    item.buyerName,
                    item.buyerEmail,
                    item.buyerPhone,
                    item.collection?.paymentCode,
                    `PP-${item.orderId}`,
                    ...item.stores.flatMap((store) => [store.name, store.slug]),
                ]
                    .filter(Boolean)
                    .map((value) => String(value).toLowerCase());
                if (!haystacks.some((textVal) => textVal.includes(searchLower))) {
                    return false;
                }
            }
            if (paymentStatus) {
                const parentSt = toUpper(item.paymentStatus);
                const splitSt = toUpper(item.splitStatus);
                if (parentSt !== paymentStatus && splitSt !== paymentStatus) {
                    return false;
                }
            }
            if (reviewStatus && toUpper(item.proofReviewStatus) !== reviewStatus) {
                return false;
            }
            return true;
        });
        const summary = baseFiltered.reduce((acc, item) => {
            if (item.risk !== "clear")
                acc.flagged += 1;
            if (paidStatuses.has(toUpper(item.paymentStatus)))
                acc.paid += 1;
            if (toUpper(item.proofReviewStatus) === "UNDER_REVIEW")
                acc.proofReview += 1;
            if (item.hasMismatch)
                acc.mismatch += 1;
            acc[item.risk] = (acc[item.risk] || 0) + 1;
            return acc;
        }, {
            totalOrders: baseFiltered.length,
            flagged: 0,
            paid: 0,
            proofReview: 0,
            mismatch: 0,
            urgent: 0,
            proof_review: 0,
            blocked: 0,
            clear: 0,
        });
        const riskFiltered = riskFilter && riskFilter !== "all"
            ? baseFiltered.filter((item) => item.risk === riskFilter)
            : baseFiltered;
        const total = riskFiltered.length;
        const totalPages = Math.max(1, Math.ceil(total / pageSize));
        const safePage = Math.min(page, totalPages);
        const offset = (safePage - 1) * pageSize;
        const pagedItems = riskFiltered.slice(offset, offset + pageSize);
        return res.json({
            success: true,
            data: {
                items: pagedItems,
                total,
                page: safePage,
                pageSize,
                totalPages,
                summary,
                storeOptions: allStores.map((store) => ({
                    id: toNumber(getAttr(store, "id")),
                    name: String(getAttr(store, "name") || ""),
                    slug: getAttr(store, "slug") ? String(getAttr(store, "slug")) : null,
                })),
                lastSyncedAt: new Date().toISOString(),
                filters: {
                    search,
                    paymentStatus,
                    reviewStatus,
                    checkoutMode: allowedCheckoutModes.has(checkoutMode) ? checkoutMode : "",
                    storeId: storeId > 0 ? storeId : null,
                    risk: riskFilter,
                },
            },
        });
    }
    catch (error) {
        console.error("[admin/payments/audit:list] error", error);
        return res.status(500).json({
            success: false,
            message: "Failed to load payment audit list.",
        });
    }
});
const resolveAuditOrderWhere = (lookupRaw) => {
    const lookup = String(lookupRaw || "").trim();
    if (/^\d+$/.test(lookup))
        return { id: Number(lookup) };
    const tpMatch = /^TP-\d{6}-(\d+)$/i.exec(lookup);
    if (tpMatch) {
        const parsedId = Number(tpMatch[1]);
        if (Number.isFinite(parsedId) && parsedId > 0) {
            return { [Op.or]: [{ invoiceNo: lookup }, { id: parsedId }] };
        }
    }
    return { invoiceNo: lookup };
};
router.get("/:orderId", async (req, res) => {
    try {
        const where = resolveAuditOrderWhere(req.params.orderId);
        const loadOrder = () => Order.findOne({
            where,
            include: detailInclude,
        });
        let order = await loadOrder();
        if (!order) {
            return res.status(404).json({
                success: false,
                message: "Audit order not found.",
            });
        }
        const orderId = toNumber(getAttr(order, "id"), 0);
        if (orderId > 0) {
            const expired = await expireOverduePaymentsForOrder(orderId);
            if (expired) {
                order = await loadOrder();
            }
        }
        let directSession = null;
        if (orderId > 0) {
            try {
                const latestDirect = await DirectPaymentSession.findOne({
                    where: { orderId },
                    order: [["id", "DESC"]],
                });
                if (latestDirect) {
                    const s = latestDirect;
                    directSession = {
                        id: Number(s.id),
                        orderId: Number(s.orderId),
                        referenceCode: String(s.referenceCode || ""),
                        channelId: String(s.channelId || ""),
                        channelType: String(s.channelType || "QRIS"),
                        channelLabel: String(s.channelLabel || ""),
                        bankOrProviderCode: String(s.bankOrProviderCode || ""),
                        accountNumber: s.accountNumber || null,
                        accountName: s.accountName || null,
                        merchantName: s.merchantName || null,
                        baseAmount: Number(s.baseAmount || 0),
                        uniqueCode: Number(s.uniqueCode || 0),
                        payableAmount: Number(s.payableAmount || 0),
                        status: String(s.status || "PENDING"),
                        settledSource: s.settledSource || null,
                        settledAt: s.settledAt || null,
                        expiresAt: s.expiresAt || null,
                    };
                }
            }
            catch {
                // DirectPaymentSession table may not exist in legacy environments
            }
        }
        return res.json({
            success: true,
            data: {
                ...serializeAuditDetail(order),
                directSession,
            },
        });
    }
    catch (error) {
        console.error("[admin/payments/audit:detail] error", error);
        return res.status(500).json({
            success: false,
            message: "Failed to load payment audit detail.",
        });
    }
});
router.post("/:orderId/reconcile", requireAdmin, async (req, res) => {
    try {
        const where = resolveAuditOrderWhere(req.params.orderId);
        const actorUserId = toNumber(req.user?.id, 0) || null;
        const note = String(req.body?.note || "").trim();
        let order = await Order.findOne({
            where,
            include: detailInclude,
        });
        if (!order) {
            return res.status(404).json({
                success: false,
                message: "Audit order not found.",
            });
        }
        const orderId = toNumber(getAttr(order, "id"), 0);
        if (orderId > 0) {
            await expireOverduePaymentsForOrder(orderId);
            await recalculateParentOrderPaymentStatus(orderId);
            await recalculateParentOrderFulfillmentStatus(orderId);
            // Reload suborder payments to record an admin audit reconciliation log
            const suborders = Array.isArray(order.suborders) ? order.suborders : [];
            for (const sub of suborders) {
                const payments = Array.isArray(sub?.payments) ? sub.payments : [];
                for (const p of payments) {
                    const pId = toNumber(getAttr(p, "id"), 0);
                    const pStatus = toUpper(getAttr(p, "status"), "CREATED");
                    if (pId > 0) {
                        await PaymentStatusLog.create({
                            paymentId: pId,
                            oldStatus: pStatus,
                            newStatus: pStatus,
                            actorType: "ADMIN",
                            actorId: actorUserId,
                            note: note ||
                                "Admin executed Payment Audit synchronization & reconciliation check.",
                        }).catch(() => { });
                    }
                }
            }
            order = await Order.findOne({
                where: { id: orderId },
                include: detailInclude,
            });
        }
        return res.json({
            success: true,
            message: "Payment audit synchronized and reconciled successfully.",
            data: serializeAuditDetail(order),
        });
    }
    catch (error) {
        console.error("[admin/payments/audit:reconcile] error", error);
        return res.status(500).json({
            success: false,
            message: "Failed to reconcile payment audit.",
        });
    }
});
export default router;
