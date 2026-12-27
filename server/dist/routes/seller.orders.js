import { Op, col, where as sqlWhere } from "sequelize";
import { Router } from "express";
import requireSellerStoreAccess from "../middleware/requireSellerStoreAccess.js";
import { sellerHasPermission } from "../services/seller/resolveSellerAccess.js";
import { createUserOrderStatusUpdatedNotification, formatCompactOrderNumber, } from "../services/notification.service.js";
import { sendOrderDeliveredEmail } from "../services/orderNotificationEmail.service.js";
import { recalculateParentOrderFulfillmentStatus } from "../services/orderPaymentAggregation.service.js";
import { expireOverduePaymentsForOrder } from "../services/paymentExpiry.service.js";
import { buildGroupedPaymentReadModel } from "../services/groupedPaymentReadModel.service.js";
import { getLatestTimelineRecord } from "../services/paymentReadModel.js";
import { buildSellerSuborderContract } from "../services/orderLifecycleContract.service.js";
import { buildSuborderShippingReadModel } from "../services/orderShippingReadModel.service.js";
import { applySellerShipmentFulfillment } from "../services/shipmentMutation.service.js";
import { buildPaymentCollectionDto } from "../services/payments/paymentCollectionDto.service.js";
import { buildStoreShippingSetupReadiness } from "../services/sellerShippingSetup.service.js";
import { buildSplitOperationalTruth } from "../services/splitOperationalTruth.service.js";
import { resolveDuitkuPaymentMethodDisplay } from "../services/duitku/duitkuPaymentMethodDisplay.service.js";
import { parseIpaymuDirectInstruction, resolveIpaymuPaymentMethodDisplay, } from "../services/ipaymu/ipaymuPaymentChannels.service.js";
import { getProductTypeMetadata } from "../services/productTypeMetadata.js";
import { buildWithdrawalEligibilityMeta } from "../services/withdrawals/withdrawalEligibility.service.js";
import { isMultistoreShipmentMvpEnabled, isMultistoreShipmentMutationEnabled, } from "../services/featureFlags.service.js";
import { getRequestTraceId, logOperationalAuditEvent, } from "../services/operationalAudit.service.js";
import { assertSellerBulkOrderDeletionAllowed, deleteOrderCascade, } from "../services/orderDeletion.service.js";
import { Order, DuitkuCallbackInbox, OrderPaymentAttempt, OrderPaymentAttemptEvent, Payment, PaymentProof, Product, Shipment, sequelize, Store, StoreAuditLog, StorePaymentProfile, Suborder, SuborderItem, TrackingEvent, User, } from "../models/index.js";
const router = Router();
const ORDER_FULFILLMENT_PERMISSION = "ORDER_FULFILLMENT_MANAGE";
const SELLER_FULFILLMENT_CANDIDATE_ACTIONS = [
    "MARK_PROCESSING",
    "MARK_SHIPPED",
    "MARK_DELIVERED",
    "MARK_FAILED_DELIVERY",
    "MARK_RETURNED",
    "CANCEL_SHIPMENT",
];
const SELLER_FULFILLMENT_READ_ONLY_ACTIONS = [
    "VIEW_PAYMENT_PROOF",
    "VIEW_PARENT_ORDER_REFERENCE",
    "VIEW_PAYMENT_RECORD",
];
const SELLER_FULFILLMENT_ADMIN_ONLY_ACTIONS = [
    "UPDATE_PARENT_ORDER_STATUS",
    "UPDATE_PARENT_PAYMENT_STATUS",
    "REVIEW_PAYMENT_RECORD",
    "REFUND_OR_DISPUTE",
    "CANCEL_PARENT_ORDER",
];
const SELLER_FULFILLMENT_AUDIT_ACTIONS = {
    MARK_PROCESSING: "SELLER_SUBORDER_MARK_PROCESSING",
    MARK_SHIPPED: "SELLER_SUBORDER_MARK_SHIPPED",
    MARK_DELIVERED: "SELLER_SUBORDER_MARK_DELIVERED",
    MARK_FAILED_DELIVERY: "SELLER_SUBORDER_MARK_FAILED_DELIVERY",
    MARK_RETURNED: "SELLER_SUBORDER_MARK_RETURNED",
    CANCEL_SHIPMENT: "SELLER_SUBORDER_CANCEL_SHIPMENT",
};
const FULFILLMENT_ACTIONS = {
    MARK_PROCESSING: {
        code: "MARK_PROCESSING",
        label: "Mark packed",
        nextStatus: "PROCESSING",
        shipmentStatus: "PACKED",
        allowedFrom: ["UNFULFILLED"],
        description: "Pack the shipment; compatibility fulfillment remains PROCESSING.",
        successMessage: "Shipment marked as packed.",
        auditAction: SELLER_FULFILLMENT_AUDIT_ACTIONS.MARK_PROCESSING,
    },
    MARK_SHIPPED: {
        code: "MARK_SHIPPED",
        label: "Mark shipped",
        nextStatus: "SHIPPED",
        shipmentStatus: "SHIPPED",
        allowedFrom: ["UNFULFILLED", "PROCESSING", "PACKED"],
        description: "Confirm the suborder has been dispatched from the store.",
        successMessage: "Suborder marked as shipped.",
        auditAction: SELLER_FULFILLMENT_AUDIT_ACTIONS.MARK_SHIPPED,
    },
    UPDATE_TRACKING: {
        code: "UPDATE_TRACKING",
        label: "Update tracking",
        nextStatus: "SHIPPED",
        shipmentStatus: "SHIPPED",
        allowedFrom: ["PROCESSING", "PACKED", "SHIPPED"],
        description: "Update shipping courier details and tracking number for this suborder.",
        successMessage: "Informasi pengiriman dan nomor resi berhasil diperbarui.",
        auditAction: SELLER_FULFILLMENT_AUDIT_ACTIONS.MARK_SHIPPED,
    },
    MARK_DELIVERED: {
        code: "MARK_DELIVERED",
        label: "Mark delivered",
        nextStatus: "DELIVERED",
        shipmentStatus: "DELIVERED",
        allowedFrom: ["SHIPPED"],
        description: "Confirm the seller-side delivery step is complete.",
        successMessage: "Suborder marked as delivered.",
        auditAction: SELLER_FULFILLMENT_AUDIT_ACTIONS.MARK_DELIVERED,
    },
    MARK_FAILED_DELIVERY: {
        code: "MARK_FAILED_DELIVERY",
        label: "Mark delivery failed",
        nextStatus: "SHIPPED",
        shipmentStatus: "FAILED_DELIVERY",
        allowedFrom: ["SHIPPED"],
        description: "Record a failed delivery exception; compatibility fulfillment remains SHIPPED.",
        successMessage: "Shipment marked as failed delivery.",
        auditAction: SELLER_FULFILLMENT_AUDIT_ACTIONS.MARK_FAILED_DELIVERY,
    },
    MARK_RETURNED: {
        code: "MARK_RETURNED",
        label: "Mark returned",
        nextStatus: "SHIPPED",
        shipmentStatus: "RETURNED",
        allowedFrom: ["SHIPPED"],
        description: "Record that a failed-delivery shipment was returned; compatibility fulfillment remains SHIPPED.",
        successMessage: "Shipment marked as returned.",
        auditAction: SELLER_FULFILLMENT_AUDIT_ACTIONS.MARK_RETURNED,
    },
    CANCEL_SHIPMENT: {
        code: "CANCEL_SHIPMENT",
        label: "Cancel shipment",
        nextStatus: "CANCELLED",
        shipmentStatus: "CANCELLED",
        allowedFrom: ["UNFULFILLED", "PROCESSING"],
        description: "Cancel a shipment before dispatch.",
        successMessage: "Shipment cancelled.",
        auditAction: SELLER_FULFILLMENT_AUDIT_ACTIONS.CANCEL_SHIPMENT,
    },
};
const getAttr = (row, key) => row?.getDataValue?.(key) ?? row?.get?.(key) ?? row?.dataValues?.[key] ?? row?.[key];
const toNumber = (value, fallback = 0) => {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : fallback;
};
const parseOptionalNonNegativeAmount = (value) => {
    if (value === null || typeof value === "undefined")
        return null;
    const normalized = String(value).trim();
    if (!normalized)
        return null;
    const parsed = Number(normalized);
    if (!Number.isFinite(parsed) || parsed < 0)
        return null;
    return Math.round(parsed);
};
const parseOptionalNonNegativeDecimal = (value) => {
    if (value === null || typeof value === "undefined")
        return null;
    const normalized = String(value).trim().replace(",", ".");
    if (!normalized)
        return null;
    const parsed = Number(normalized);
    if (!Number.isFinite(parsed) || parsed < 0)
        return null;
    return Math.round(parsed * 100) / 100;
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
const allowedPaymentStatuses = new Set([
    "UNPAID",
    "PARTIALLY_PAID",
    "PENDING_CONFIRMATION",
    "PAID",
    "FAILED",
    "EXPIRED",
    "CANCELLED",
]);
const allowedFulfillmentStatuses = new Set([
    "UNFULFILLED",
    "PROCESSING",
    "SHIPPED",
    "DELIVERED",
    "CANCELLED",
]);
const allowedPaymentRecordStatuses = new Set([
    "CREATED",
    "PENDING_CONFIRMATION",
    "PAID",
    "FAILED",
    "EXPIRED",
    "REJECTED",
]);
const allowedOrderStatuses = new Set([
    "pending",
    "paid",
    "processing",
    "shipped",
    "delivered",
    "completed",
    "cancelled",
]);
const normalizePaymentStatus = (value) => {
    const normalized = toUpper(value, "UNPAID");
    return allowedPaymentStatuses.has(normalized) ? normalized : "UNPAID";
};
const normalizeFulfillmentStatus = (value) => {
    const normalized = toUpper(value, "UNFULFILLED");
    return allowedFulfillmentStatuses.has(normalized) ? normalized : "UNFULFILLED";
};
const normalizePaymentRecordStatus = (value) => {
    const normalized = toUpper(value, "CREATED");
    return allowedPaymentRecordStatuses.has(normalized) ? normalized : "CREATED";
};
const normalizeOrderStatus = (value) => {
    const normalized = String(value || "pending").trim().toLowerCase();
    return allowedOrderStatuses.has(normalized) ? normalized : "pending";
};
const normalizeSnapshotObject = (value) => {
    if (!value)
        return null;
    if (typeof value === "string") {
        try {
            const parsed = JSON.parse(value);
            return parsed && typeof parsed === "object" ? parsed : null;
        }
        catch {
            return null;
        }
    }
    return typeof value === "object" ? { ...value } : null;
};
const normalizeVariantSelectionsSnapshot = (value) => {
    if (Array.isArray(value))
        return value;
    if (typeof value === "string") {
        try {
            const parsed = JSON.parse(value);
            return Array.isArray(parsed) ? parsed : [];
        }
        catch {
            return [];
        }
    }
    return [];
};
const getRecordTime = (row) => new Date(getAttr(row, "lastReceivedAt") || getAttr(row, "updatedAt") || getAttr(row, "createdAt") || 0).getTime();
const readAssociatedRows = (row, key) => {
    const value = getAttr(row, key);
    return Array.isArray(value) ? value : [];
};
const extractLatestPaymentCodeFromOrder = (order) => {
    const attempts = readAssociatedRows(order, "paymentAttempts");
    const events = attempts.flatMap((attempt) => readAssociatedRows(attempt, "events"));
    const latestEvent = events
        .filter((event) => String(getAttr(event, "paymentCode") || "").trim())
        .sort((left, right) => {
        const timeDiff = getRecordTime(right) - getRecordTime(left);
        if (timeDiff !== 0)
            return timeDiff;
        return toNumber(getAttr(right, "id"), 0) - toNumber(getAttr(left, "id"), 0);
    })[0];
    return latestEvent ? String(getAttr(latestEvent, "paymentCode") || "").trim() || null : null;
};
const paymentMethodFallback = (method) => {
    const normalized = String(method || "").trim().toUpperCase();
    if (normalized === "IPAYMU")
        return "iPaymu";
    if (normalized === "PLATFORM_DIRECT")
        return "Platform Direct Pay";
    if (normalized === "DUITKU")
        return "Duitku POP";
    if (normalized === "QRIS")
        return "Static QRIS";
    if (normalized === "COD")
        return "COD";
    return String(method || "").trim() || "Online Payment";
};
const resolveSellerPaymentMethodSummary = (input) => {
    const suborderMethod = toUpper(getAttr(input.suborder, "paymentMethod"));
    const orderMethod = toUpper(getAttr(input.order, "paymentMethod"));
    const paymentChannel = toUpper(getAttr(input.latestPayment, "paymentChannel"));
    const paymentType = toUpper(getAttr(input.latestPayment, "paymentType"));
    const allTokens = [suborderMethod, orderMethod, paymentChannel, paymentType];
    const hasIpaymu = allTokens.some((value) => value.includes("IPAYMU"));
    const hasPlatformDirect = allTokens.some((value) => value.includes("PLATFORM_DIRECT"));
    const hasDuitku = allTokens.some((value) => value.includes("DUITKU"));
    const hasQris = allTokens.some((value) => value.includes("QRIS"));
    const ipaymuDirect = parseIpaymuDirectInstruction(getAttr(input.latestPayment, "qrPayload"));
    const paymentMethod = hasIpaymu
        ? "IPAYMU"
        : hasPlatformDirect
            ? "PLATFORM_DIRECT"
            : hasDuitku
                ? "DUITKU"
                : hasQris
                    ? "QRIS"
                    : suborderMethod || orderMethod || paymentChannel || "QRIS";
    const collection = buildPaymentCollectionDto({ order: input.order });
    const paymentCode = collection.paymentCode || extractLatestPaymentCodeFromOrder(input.order);
    let paymentMethodLabel = "";
    if (paymentMethod === "IPAYMU" || ipaymuDirect) {
        paymentMethodLabel =
            ipaymuDirect?.channelLabel ||
                resolveIpaymuPaymentMethodDisplay({
                    paymentCode: paymentCode || null,
                    fallback: "iPaymu",
                });
    }
    else if (paymentMethod === "PLATFORM_DIRECT") {
        paymentMethodLabel = collection.paymentMethodLabel || "Platform Direct Pay";
    }
    else {
        paymentMethodLabel =
            collection.paymentMethodLabel ||
                resolveDuitkuPaymentMethodDisplay({
                    paymentMethod,
                    paymentCode,
                    fallback: paymentMethodFallback(paymentMethod),
                }) ||
                paymentMethodFallback(paymentMethod);
    }
    return {
        paymentMethod,
        paymentMethodLabel,
        paymentCode,
        paymentChannel: paymentChannel || paymentMethod,
        paymentType: paymentType ||
            (paymentMethod === "IPAYMU"
                ? ipaymuDirect
                    ? "IPAYMU_DIRECT"
                    : "IPAYMU_REDIRECT"
                : paymentMethod === "DUITKU"
                    ? "DUITKU_POP"
                    : paymentMethod === "QRIS"
                        ? "QRIS_STATIC"
                        : null),
    };
};
const syncSellerShipmentFinancials = async (input) => {
    const currentSuborderShippingAmount = toNumber(getAttr(input.suborder, "shippingAmount"), 0);
    const currentSuborderTotalAmount = toNumber(getAttr(input.suborder, "totalAmount"), 0);
    const canMutateFee = Boolean(input.allowShippingFeeMutation &&
        input.shippingFee !== undefined &&
        input.shippingFee !== null);
    const nextShippingFee = canMutateFee
        ? Math.max(0, toNumber(input.shippingFee, currentSuborderShippingAmount))
        : currentSuborderShippingAmount;
    const shippingDelta = canMutateFee ? nextShippingFee - currentSuborderShippingAmount : 0;
    const currentRateSnapshot = normalizeSnapshotObject(getAttr(input.shipment, "shippingRateSnapshot"));
    const weightPatch = input.totalWeight !== undefined && input.totalWeight !== null && input.totalWeight > 0
        ? { totalWeight: input.totalWeight, weight: input.totalWeight, weightUnit: "kg" }
        : {};
    const nextRateSnapshot = currentRateSnapshot && typeof currentRateSnapshot === "object"
        ? {
            ...currentRateSnapshot,
            ...(canMutateFee ? { amount: nextShippingFee } : {}),
            ...weightPatch,
        }
        : {
            source: "SELLER_SHIPMENT_UPDATE",
            amount: nextShippingFee,
            ...weightPatch,
        };
    await input.shipment.update({
        ...(canMutateFee ? { shippingFee: nextShippingFee } : {}),
        shippingRateSnapshot: nextRateSnapshot,
    }, { transaction: input.transaction });
    if (canMutateFee && shippingDelta !== 0) {
        await input.suborder.update({
            shippingAmount: nextShippingFee,
            totalAmount: Math.max(0, currentSuborderTotalAmount + shippingDelta),
        }, { transaction: input.transaction });
        const scopedSuborders = await Suborder.findAll({
            where: { orderId: input.orderId },
            attributes: ["subtotalAmount", "shippingAmount", "serviceFeeAmount", "totalAmount"],
            transaction: input.transaction,
        });
        const parentSubtotalAmount = scopedSuborders.reduce((sum, suborder) => sum + toNumber(getAttr(suborder, "subtotalAmount"), 0), 0);
        const parentShippingAmount = scopedSuborders.reduce((sum, suborder) => sum + toNumber(getAttr(suborder, "shippingAmount"), 0), 0);
        const parentServiceFeeAmount = scopedSuborders.reduce((sum, suborder) => sum + toNumber(getAttr(suborder, "serviceFeeAmount"), 0), 0);
        const parentTotalAmount = scopedSuborders.reduce((sum, suborder) => sum + toNumber(getAttr(suborder, "totalAmount"), 0), 0);
        await Order.update({
            subtotalAmount: parentSubtotalAmount,
            shippingAmount: parentShippingAmount,
            serviceFeeAmount: parentServiceFeeAmount,
            totalAmount: parentTotalAmount,
        }, {
            where: { id: input.orderId },
            transaction: input.transaction,
        });
    }
};
const serializePaymentStatusMeta = (status) => ({
    code: status,
    label: status === "PENDING_CONFIRMATION"
        ? "Awaiting Review"
        : status === "UNPAID"
            ? "Unpaid"
            : status === "PARTIALLY_PAID"
                ? "Partially Paid"
                : status === "PAID"
                    ? "Paid"
                    : status === "FAILED"
                        ? "Failed"
                        : status === "EXPIRED"
                            ? "Expired"
                            : "Cancelled",
    description: status === "PENDING_CONFIRMATION"
        ? "Payment proof exists and is waiting for review."
        : status === "UNPAID"
            ? "The store split has not been settled yet."
            : status === "PARTIALLY_PAID"
                ? "At least one store split is settled, but the full parent payment is not complete yet."
                : status === "PAID"
                    ? "The store split is settled."
                    : status === "FAILED"
                        ? "The latest payment attempt failed."
                        : status === "EXPIRED"
                            ? "The payment window expired before settlement."
                            : "The store split was cancelled.",
});
const serializePaymentRecordStatusMeta = (status) => ({
    code: status,
    label: status === "PENDING_CONFIRMATION"
        ? "Awaiting Review"
        : status === "CREATED"
            ? "Created"
            : status === "PAID"
                ? "Paid"
                : status === "FAILED"
                    ? "Failed"
                    : status === "EXPIRED"
                        ? "Expired"
                        : "Rejected",
    description: status === "PENDING_CONFIRMATION"
        ? "Proof was submitted and is still waiting for approval."
        : status === "CREATED"
            ? "Payment record exists but proof or settlement is not complete yet."
            : status === "PAID"
                ? "Payment record is settled."
                : status === "FAILED"
                    ? "Payment record failed."
                    : status === "EXPIRED"
                        ? "Payment record expired."
                        : "Payment proof or payment record was rejected.",
});
const serializeFulfillmentStatusMeta = (status) => ({
    code: status,
    label: status === "UNFULFILLED"
        ? "Unfulfilled"
        : status === "PROCESSING"
            ? "Processing"
            : status === "SHIPPED"
                ? "Shipped"
                : status === "DELIVERED"
                    ? "Delivered"
                    : "Cancelled",
    description: status === "UNFULFILLED"
        ? "The seller has not started fulfillment yet."
        : status === "PROCESSING"
            ? "The seller is preparing or packing the suborder."
            : status === "SHIPPED"
                ? "The suborder is already in delivery."
                : status === "DELIVERED"
                    ? "The suborder reached the buyer."
                    : "The suborder fulfillment was cancelled.",
});
const serializeOrderStatusMeta = (status) => ({
    code: status,
    label: status === "pending"
        ? "Pending"
        : status === "paid"
            ? "Paid"
            : status === "processing"
                ? "Processing"
                : status === "shipped"
                    ? "Shipped"
                    : status === "delivered"
                        ? "Delivered"
                        : status === "completed"
                            ? "Completed"
                            : "Cancelled",
    description: status === "pending"
        ? "Parent order is still waiting for the next lifecycle transition."
        : status === "paid"
            ? "Parent order is paid at order level."
            : status === "processing"
                ? "Parent order is being processed."
                : status === "shipped"
                    ? "Parent order has been shipped."
                    : status === "delivered"
                        ? "Parent order was delivered."
                        : status === "completed"
                            ? "Parent order is completed."
                            : "Parent order was cancelled.",
});
const serializeCheckoutModeMeta = (mode) => ({
    code: mode,
    label: mode === "MULTI_STORE"
        ? "Multi-store"
        : mode === "SINGLE_STORE"
            ? "Single-store"
            : "Legacy",
    description: mode === "MULTI_STORE"
        ? "One parent order is split into multiple seller suborders."
        : mode === "SINGLE_STORE"
            ? "One parent order maps to a single seller suborder."
            : "Older order flow without the new split-payment structure.",
});
const serializeProofReviewMeta = (status) => ({
    code: status,
    label: status === "APPROVED" ? "Approved" : status === "REJECTED" ? "Rejected" : "Pending",
});
const normalizeProofSummary = (proofs) => {
    const latest = getLatestTimelineRecord(proofs);
    if (!latest)
        return null;
    return {
        id: toNumber(getAttr(latest, "id")),
        reviewStatus: toUpper(getAttr(latest, "reviewStatus"), "PENDING"),
        reviewMeta: serializeProofReviewMeta(toUpper(getAttr(latest, "reviewStatus"), "PENDING")),
        senderName: String(getAttr(latest, "senderName") || ""),
        transferAmount: toNumber(getAttr(latest, "transferAmount")),
        transferTime: getAttr(latest, "transferTime") || null,
        createdAt: getAttr(latest, "createdAt") || null,
    };
};
const buildShippingSummary = (order) => {
    const rawShippingDetails = getAttr(order, "shippingDetails") || null;
    let shippingDetails = rawShippingDetails;
    if (typeof rawShippingDetails === "string") {
        try {
            const parsed = JSON.parse(rawShippingDetails);
            shippingDetails = parsed && typeof parsed === "object" ? parsed : null;
        }
        catch {
            shippingDetails = null;
        }
    }
    if (shippingDetails && typeof shippingDetails === "object") {
        const addressParts = [
            shippingDetails.streetName,
            shippingDetails.houseNumber,
            shippingDetails.building,
            shippingDetails.district,
            shippingDetails.city,
            shippingDetails.province,
            shippingDetails.postalCode,
        ]
            .map((part) => String(part || "").trim())
            .filter(Boolean);
        return {
            fullName: String(shippingDetails.fullName || getAttr(order, "customerName") || "Customer"),
            phoneNumber: String(shippingDetails.phoneNumber || getAttr(order, "customerPhone") || ""),
            addressLine: addressParts.join(", ") || null,
            markAs: shippingDetails.markAs ? String(shippingDetails.markAs) : null,
        };
    }
    return {
        fullName: String(getAttr(order, "customerName") || "Customer"),
        phoneNumber: getAttr(order, "customerPhone")
            ? String(getAttr(order, "customerPhone"))
            : null,
        addressLine: getAttr(order, "customerAddress")
            ? String(getAttr(order, "customerAddress"))
            : null,
        markAs: null,
    };
};
const readShippingDetailsObject = (order) => {
    const rawShippingDetails = getAttr(order, "shippingDetails") || null;
    if (rawShippingDetails && typeof rawShippingDetails === "object") {
        return rawShippingDetails;
    }
    if (typeof rawShippingDetails !== "string")
        return null;
    try {
        const parsed = JSON.parse(rawShippingDetails);
        return parsed && typeof parsed === "object" ? parsed : null;
    }
    catch {
        return null;
    }
};
const upperText = (value, fallback = "") => String(value || fallback)
    .trim()
    .toUpperCase();
const resolveCourierDisplay = (shipment) => {
    const code = upperText(getAttr(shipment, "courierCode"));
    const service = upperText(getAttr(shipment, "courierService"), "STANDARD");
    const knownNames = {
        SPX: "SPX Express",
        SHOPEE: "SPX Express",
        JNE: "JNE",
        JNT: "J&T Express",
        "J&T": "J&T Express",
        SICEPAT: "SiCepat",
        ANTERAJA: "Anteraja",
        POS: "POS Indonesia",
        TIKI: "TIKI",
        GRAB: "GrabExpress",
        GRABEXPRESS: "GrabExpress",
        GOSEND: "GoSend",
        GOJEK: "GoSend",
        LION: "Lion Parcel",
        WAHANA: "Wahana",
        NINJA: "Ninja Xpress",
        SAPX: "SAPX Express",
        KURIR_TOKO: "Kurir Toko",
    };
    const logoText = code === "SHOPEE"
        ? "SPX"
        : code || service.split(/\s+/).filter(Boolean)[0] || "TP";
    return {
        code: code || null,
        service,
        name: knownNames[code] || code || service || "TP LOGISTICS",
        logoText,
        logoUrl: null,
    };
};
const resolveLabelProductType = (item) => {
    const product = item?.product ?? item?.get?.("product") ?? null;
    return getProductTypeMetadata({
        productType: getAttr(item, "productTypeSnapshot"),
        product_type: getAttr(item, "product_type_snapshot"),
        seo: getAttr(product, "seo"),
    }).productType;
};
const buildShippingLabelItem = (item, index) => {
    const product = item?.product ?? item?.get?.("product") ?? null;
    const qty = toNumber(getAttr(item, "qty"), 0);
    const productType = resolveLabelProductType(item);
    const weight = Math.max(0, toNumber(getAttr(product, "weight"), 0));
    return {
        id: toNumber(getAttr(item, "id"), 0) || index + 1,
        productId: toNumber(getAttr(item, "productId"), 0) || null,
        productName: String(getAttr(item, "productNameSnapshot") || `Product #${getAttr(item, "productId")}`),
        sku: String(getAttr(item, "skuSnapshot") || getAttr(product, "sku") || "").trim() ||
            null,
        barcode: String(getAttr(item, "barcodeSnapshot") || getAttr(product, "barcode") || "").trim() ||
            null,
        variantLabel: String(getAttr(item, "variantLabel") || "").trim() || null,
        qty,
        productType,
        weight,
        lineWeight: weight * qty,
    };
};
const addBusinessDays = (baseDate, businessDays) => {
    const result = new Date(baseDate.getTime());
    let added = 0;
    while (added < businessDays) {
        result.setDate(result.getDate() + 1);
        // Skip Sunday (0) for Indonesian courier SLA
        if (result.getDay() !== 0) {
            added += 1;
        }
    }
    return result;
};
const extractPostalCodeFromText = (rawAddress) => {
    const matches = String(rawAddress || "").match(/\b(\d{5})\b/g);
    return matches && matches.length > 0 ? matches[matches.length - 1] : null;
};
const formatCanonicalSuborderRef = (rawSuborderNumber, canonicalOrderNumber, suborderId) => {
    const clean = String(rawSuborderNumber || "").trim();
    if (/^TP-\d{6}-\w+-S\d+$/i.test(clean))
        return clean;
    const suffixMatch = clean.match(/-(S\d+)$/i);
    const suffix = suffixMatch ? suffixMatch[1].toUpperCase() : "S01";
    if (canonicalOrderNumber && canonicalOrderNumber !== "-") {
        return `${canonicalOrderNumber}-${suffix}`;
    }
    return suborderId > 0 ? `TP-S${String(suborderId).padStart(4, "0")}` : clean || "-";
};
export const buildSellerShippingLabel = (suborder) => {
    const order = suborder?.order ?? suborder?.get?.("order") ?? null;
    const store = suborder?.store ?? suborder?.get?.("store") ?? null;
    const shipment = suborder?.shipment ?? suborder?.get?.("shipment") ?? null;
    const storeShippingSetup = buildStoreShippingSetupReadiness(store);
    const shippingSummary = buildShippingSummary(order);
    const shippingDetails = readShippingDetailsObject(order);
    const items = (Array.isArray(suborder?.items) ? suborder.items : []).map(buildShippingLabelItem);
    const physicalItems = items.filter((item) => item.productType === "physical");
    const hasNonPhysicalItems = items.some((item) => item.productType !== "physical");
    const courier = resolveCourierDisplay(shipment);
    const trackingNumber = String(getAttr(shipment, "trackingNumber") || "").trim();
    const orderId = toNumber(getAttr(order, "id"), 0);
    const suborderId = toNumber(getAttr(suborder, "id"), 0);
    const orderCreatedAt = getAttr(order, "createdAt") || getAttr(suborder, "createdAt") || null;
    const rawOrderNumber = String(getAttr(order, "invoiceNo") || "").trim();
    const rawSuborderNumber = String(getAttr(suborder, "suborderNumber") || "").trim();
    const canonicalOrderNumber = formatCompactOrderNumber(rawOrderNumber, orderId || suborderId, orderCreatedAt);
    const canonicalSuborderNumber = formatCanonicalSuborderRef(rawSuborderNumber, canonicalOrderNumber, suborderId);
    const pickupCode = `TP${String(suborderId || orderId).padStart(4, "0")}`;
    // Never encode a 38-char STORE-IDEMP-* string into thermal CODE128 barcode
    const barcodeValue = trackingNumber || canonicalSuborderNumber || pickupCode;
    const paymentMethod = upperText(getAttr(suborder, "paymentMethod") || getAttr(order, "paymentMethod"));
    const paymentStatus = normalizePaymentStatus(getAttr(suborder, "paymentStatus"));
    const fulfillmentStatus = normalizeFulfillmentStatus(getAttr(suborder, "fulfillmentStatus"));
    const isCod = paymentMethod === "COD" || paymentMethod === "CASH";
    const isPaidOrCod = isCod || paymentStatus === "PAID";
    const isCancelled = fulfillmentStatus === "CANCELLED" ||
        paymentStatus === "CANCELLED" ||
        paymentStatus === "EXPIRED";
    const recipientAddress = String(shippingSummary.addressLine || "").trim();
    const recipientPostalCode = (shippingDetails?.postalCode ? String(shippingDetails.postalCode).trim() : "") ||
        extractPostalCodeFromText(recipientAddress) ||
        null;
    const senderSummary = storeShippingSetup.shippingSetupSummary || {};
    const senderAddress = String(senderSummary.originAddressLine || "").trim();
    const totalWeight = physicalItems.reduce((sum, item) => sum + item.lineWeight, 0);
    const formattedWeight = totalWeight > 0
        ? `${Number(totalWeight.toFixed(2))} kg`
        : "-";
    // Deterministic ship-by deadline (SLA) if shipment.estimatedDelivery is not yet set
    const rawEstimatedDelivery = getAttr(shipment, "estimatedDelivery") || null;
    const paymentsList = Array.isArray(suborder?.payments) ? suborder.payments : [];
    const latestPaidAt = paymentsList
        .map((p) => getAttr(p, "paidAt"))
        .filter(Boolean)
        .sort((a, b) => new Date(b).getTime() - new Date(a).getTime())[0] || null;
    const slaBaseDate = latestPaidAt || orderCreatedAt;
    const serviceUpper = upperText(courier.service || "STANDARD");
    const isExpressOrSameDay = /INSTANT|SAME\s*DAY|SAMEDAY|EXPRESS|NEXT\s*DAY/.test(serviceUpper);
    let shipByDeadline = null;
    let shipBySource = "NONE";
    if (rawEstimatedDelivery) {
        shipByDeadline = new Date(rawEstimatedDelivery).toISOString();
        shipBySource = "SHIPMENT_ETA";
    }
    else if (isPaidOrCod && !isCancelled && slaBaseDate) {
        const parsedBase = new Date(slaBaseDate);
        if (!Number.isNaN(parsedBase.getTime())) {
            const deadline = addBusinessDays(parsedBase, isExpressOrSameDay ? 1 : 2);
            shipByDeadline = deadline.toISOString();
            shipBySource = "SLA_COMPUTED";
        }
    }
    const canPrint = physicalItems.length > 0 &&
        !isCancelled &&
        isPaidOrCod &&
        Boolean(recipientAddress) &&
        Boolean(senderAddress) &&
        Boolean(storeShippingSetup.isShippingReady);
    const reason = physicalItems.length === 0
        ? "Label pengiriman hanya tersedia untuk produk Fisik (produk Digital & Layanan tidak memerlukan resi kurir)."
        : isCancelled
            ? "Label pengiriman tidak tersedia karena pesanan sudah dibatalkan."
            : !isPaidOrCod
                ? "Label pengiriman baru dapat dicetak setelah pembayaran pesanan terkonfirmasi lunas."
                : !recipientAddress
                    ? "Alamat penerima belum tersedia."
                    : !senderAddress || !storeShippingSetup.isShippingReady
                        ? String(storeShippingSetup.shippingSetupMeta?.message || "").trim() ||
                            "Alamat asal pengiriman toko belum lengkap."
                        : null;
    return {
        canPrint,
        reason,
        platform: {
            name: "TP PRENEURS",
            logoUrl: null,
        },
        courier,
        serviceLabel: courier.service || "STANDARD",
        order: {
            orderId: orderId || null,
            orderNumber: canonicalOrderNumber,
            rawOrderNumber,
            suborderId: suborderId || null,
            suborderNumber: canonicalSuborderNumber,
            rawSuborderNumber,
            createdAt: orderCreatedAt,
            paymentMethod,
            paymentStatus,
            fulfillmentStatus,
            cod: isCod,
            cashless: !isCod,
        },
        shipment: {
            shipmentId: toNumber(getAttr(shipment, "id"), 0) || null,
            status: upperText(getAttr(shipment, "status"), "READY_TO_FULFILL"),
            trackingNumber: trackingNumber || null,
            barcodeValue,
            qrValue: `https://tppreneurs.com/order/tracking/${encodeURIComponent(canonicalOrderNumber)}`,
            pickupCode,
            estimatedDelivery: rawEstimatedDelivery,
            shipByDeadline,
            shipBySource,
        },
        recipient: {
            name: shippingSummary.fullName,
            phone: shippingSummary.phoneNumber,
            address: recipientAddress,
            markAs: shippingSummary.markAs,
            district: shippingDetails?.district ? String(shippingDetails.district) : null,
            city: shippingDetails?.city ? String(shippingDetails.city) : null,
            province: shippingDetails?.province ? String(shippingDetails.province) : null,
            postalCode: recipientPostalCode,
        },
        sender: {
            name: String(senderSummary.originContactName || getAttr(store, "name") || "").trim() ||
                "Seller",
            storeName: String(getAttr(store, "name") || "").trim() || null,
            phone: String(senderSummary.originPhone || getAttr(store, "phone") || getAttr(store, "whatsapp") || "").trim() ||
                null,
            address: senderAddress,
            city: String(getAttr(store, "city") || "").trim() || null,
            district: String(getAttr(store, "district") || "").trim() || null,
            province: String(getAttr(store, "province") || "").trim() || null,
            postalCode: String(getAttr(store, "postalCode") || "").trim() || null,
        },
        package: {
            weight: totalWeight || null,
            weightLabel: formattedWeight,
            totalPhysicalItems: physicalItems.reduce((sum, item) => sum + item.qty, 0),
        },
        items: physicalItems,
        meta: {
            hasPhysicalItems: physicalItems.length > 0,
            hasNonPhysicalItems,
            totalItems: items.length,
            source: "SELLER_SUBORDER_SHIPPING_LABEL",
        },
    };
};
const countSuborderItems = (suborder) => Array.isArray(suborder?.items)
    ? suborder.items.reduce((sum, item) => sum + toNumber(getAttr(item, "qty")), 0)
    : 0;
const buildSellerReadModel = (input) => {
    const fulfillmentMeta = serializeFulfillmentStatusMeta(input.fulfillmentStatus);
    const paymentMeta = serializePaymentStatusMeta(input.paymentStatus);
    const parentOrderMeta = serializeOrderStatusMeta(input.parentOrderStatus);
    const parentPaymentMeta = serializePaymentStatusMeta(input.parentPaymentStatus);
    const checkoutModeMeta = serializeCheckoutModeMeta(input.checkoutMode);
    const itemCount = countSuborderItems(input.suborder);
    const subtotalAmount = toNumber(getAttr(input.suborder, "subtotalAmount"));
    const shippingAmount = toNumber(getAttr(input.suborder, "shippingAmount"));
    const serviceFeeAmount = toNumber(getAttr(input.suborder, "serviceFeeAmount"));
    const totalAmount = toNumber(getAttr(input.suborder, "totalAmount"));
    return {
        primaryStatus: {
            code: input.fulfillmentStatus,
            label: fulfillmentMeta.label,
            description: fulfillmentMeta.description,
            source: "SUBORDER.fulfillmentStatus",
            scope: "SELLER_SUBORDER",
        },
        paymentState: {
            code: input.paymentStatus,
            label: paymentMeta.label,
            description: paymentMeta.description,
            source: "SUBORDER.paymentStatus",
            scope: "SELLER_SUBORDER",
        },
        parentOrder: {
            orderNumber: String(getAttr(input.order, "invoiceNo") || ""),
            status: input.parentOrderStatus,
            statusMeta: parentOrderMeta,
            paymentStatus: input.parentPaymentStatus,
            paymentStatusMeta: parentPaymentMeta,
            checkoutMode: input.checkoutMode,
            checkoutModeMeta,
            source: "ORDER",
            note: input.checkoutMode === "MULTI_STORE"
                ? "Parent order lifecycle can differ from this store split because one checkout is shared across multiple seller suborders."
                : "Parent order lifecycle is a read-only reference. Seller operations stay scoped to this store suborder.",
        },
        sellerScope: {
            entity: "SUBORDER",
            itemCount,
            subtotalAmount,
            shippingAmount,
            serviceFeeAmount,
            totalAmount,
            itemScopeLabel: "Item counts and totals only include this store-owned suborder.",
            parentReferenceLabel: "Parent order lifecycle and parent payment remain read-only references in seller workspace.",
        },
        operationalNote: input.paymentStatus === "PAID"
            ? "Use seller fulfillment as the primary operational status for this store split. Payment for this suborder is already settled."
            : "Use suborder payment readiness and seller fulfillment as the operational truth. Parent order status can move on a separate global lane.",
    };
};
const serializeAuditState = (value) => value ? JSON.stringify(value) : null;
const expireOverduePaymentsForSerializedOrders = async (rows) => {
    const orderIds = Array.from(new Set((Array.isArray(rows) ? rows : [])
        .map((row) => {
        const order = row?.order ?? row?.get?.("order") ?? null;
        return toNumber(getAttr(order, "id"), 0);
    })
        .filter((orderId) => orderId > 0)));
    let changed = false;
    for (const orderId of orderIds) {
        const expired = await expireOverduePaymentsForOrder(orderId);
        changed = changed || expired;
    }
    return changed;
};
const resolveFulfillmentTransitionBlocker = (input) => {
    if (input.orderStatus === "cancelled") {
        return {
            code: "PARENT_ORDER_CANCELLED",
            message: "Parent order is cancelled, so seller fulfillment can no longer move forward.",
        };
    }
    if (input.orderStatus === "delivered" || input.orderStatus === "completed") {
        return {
            code: "PARENT_ORDER_FINALIZED",
            message: "Parent order is already in a final delivered state, so seller fulfillment can no longer move forward.",
        };
    }
    if (input.paymentStatus !== "PAID") {
        return {
            code: "SUBORDER_PAYMENT_NOT_SETTLED",
            message: "Seller fulfillment can move forward only after this store split is paid.",
        };
    }
    return null;
};
const buildAvailableFulfillmentActions = (currentStatus, sellerAccess, blockerCode) => {
    if (!currentStatus)
        return [];
    if (!sellerHasPermission(sellerAccess, ORDER_FULFILLMENT_PERMISSION))
        return [];
    if (blockerCode)
        return [];
    return Object.values(FULFILLMENT_ACTIONS)
        .filter((definition) => definition.allowedFrom.includes(currentStatus))
        .map((definition) => ({
        code: definition.code,
        label: definition.label,
        nextStatus: definition.nextStatus,
        allowedFrom: [...definition.allowedFrom],
        description: definition.description,
    }));
};
const buildFulfillmentGovernance = (sellerAccess, currentStatus = null, options) => {
    const actorHasManagePermission = sellerHasPermission(sellerAccess, ORDER_FULFILLMENT_PERMISSION);
    const availableActions = buildAvailableFulfillmentActions(currentStatus, sellerAccess, options?.blockerCode);
    const isFinal = currentStatus === "DELIVERED" || currentStatus === "CANCELLED";
    return {
        entity: "SUBORDER",
        scopeLabel: "Fulfillment actions must stay scoped to the active store suborder.",
        permissionKey: ORDER_FULFILLMENT_PERMISSION,
        actorHasManagePermission,
        currentMode: actorHasManagePermission ? "PHASE_1_ACTIVE" : "READ_ONLY",
        mutationOpened: true,
        currentStatus,
        isFinal,
        availableActions,
        mutationBlockedReason: actorHasManagePermission
            ? isFinal
                ? "This suborder is already in a final fulfillment state."
                : options?.blockerMessage
                    ? options.blockerMessage
                    : availableActions.length > 0
                        ? "Seller fulfillment allows only the next forward transition for this suborder."
                        : currentStatus
                            ? "No forward fulfillment transition is available from the current suborder status."
                            : "Seller fulfillment is active for suborder-scoped transitions only."
            : "This actor can view seller orders, but fulfillment mutations require ORDER_FULFILLMENT_MANAGE.",
        sellerCandidateActions: [...SELLER_FULFILLMENT_CANDIDATE_ACTIONS],
        readOnlyActions: [...SELLER_FULFILLMENT_READ_ONLY_ACTIONS],
        adminOnlyActions: [...SELLER_FULFILLMENT_ADMIN_ONLY_ACTIONS],
        auditRequired: true,
        parentOrderMutationAllowed: false,
    };
};
const recordSellerFulfillmentAudit = async (payload) => StoreAuditLog.create({
    storeId: payload.storeId,
    actorUserId: payload.actorUserId ?? null,
    targetUserId: payload.targetUserId ?? null,
    targetMemberId: null,
    action: payload.action,
    beforeState: serializeAuditState(payload.beforeState),
    afterState: serializeAuditState(payload.afterState),
}, {
    transaction: payload.transaction,
});
const listInclude = [
    {
        model: Store,
        as: "store",
        attributes: [
            "id",
            "name",
            "slug",
            "phone",
            "whatsapp",
            "addressLine1",
            "addressLine2",
            "district",
            "city",
            "province",
            "postalCode",
            "country",
            "shippingSetup",
        ],
        required: false,
    },
    {
        model: Order,
        as: "order",
        attributes: [
            "id",
            "invoiceNo",
            "userId",
            "customerName",
            "customerPhone",
            "customerAddress",
            "shippingDetails",
            "paymentMethod",
            "paymentStatus",
            "status",
            "checkoutMode",
            "createdAt",
        ],
        include: [
            {
                model: User,
                as: "customer",
                attributes: ["id", "name", "email"],
                required: false,
            },
            {
                model: OrderPaymentAttempt,
                as: "paymentAttempts",
                attributes: ["id", "provider", "status", "merchantOrderId", "updatedAt"],
                required: false,
                separate: true,
                include: [
                    {
                        model: DuitkuCallbackInbox,
                        as: "callbackInboxRows",
                        attributes: ["id", "paymentCodeRaw", "lastReceivedAt", "updatedAt"],
                        required: false,
                    },
                    {
                        model: OrderPaymentAttemptEvent,
                        as: "events",
                        attributes: ["id", "paymentCode", "lastReceivedAt", "updatedAt"],
                        required: false,
                    },
                ],
            },
        ],
    },
    {
        model: SuborderItem,
        as: "items",
        attributes: [
            "id",
            "productId",
            "productNameSnapshot",
            "productTypeSnapshot",
            "variantKey",
            "variantLabel",
            "variantSelections",
            "skuSnapshot",
            "barcodeSnapshot",
            "imageSnapshot",
            "qty",
            "priceSnapshot",
            "totalPrice",
        ],
        required: false,
        include: [
            {
                model: Product,
                as: "product",
                attributes: ["id", "sku", "barcode", "weight", "length", "width", "height", "seo"],
                required: false,
            },
        ],
    },
    {
        model: Payment,
        as: "payments",
        attributes: [
            "id",
            "internalReference",
            "amount",
            "status",
            "paymentChannel",
            "paymentType",
            "qrPayload",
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
                    "senderName",
                    "transferAmount",
                    "transferTime",
                    "reviewStatus",
                    "createdAt",
                ],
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
];
const detailInclude = [
    ...listInclude,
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
        ],
        required: false,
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
];
let suborderItemProductTypeSnapshotSupportPromise = null;
const supportsSuborderItemProductTypeSnapshot = async () => {
    if (!suborderItemProductTypeSnapshotSupportPromise) {
        suborderItemProductTypeSnapshotSupportPromise = (async () => {
            for (const tableName of ["suborder_items", "SuborderItems"]) {
                try {
                    const table = await sequelize.getQueryInterface().describeTable(tableName);
                    return Boolean(table.product_type_snapshot);
                }
                catch {
                    // try next candidate table name
                }
            }
            return false;
        })();
    }
    return suborderItemProductTypeSnapshotSupportPromise;
};
const filterUnsupportedSuborderItemSnapshotFields = async (include) => {
    if (await supportsSuborderItemProductTypeSnapshot())
        return include;
    return include.map((entry) => {
        if (entry?.as !== "items" || !Array.isArray(entry.attributes))
            return entry;
        return {
            ...entry,
            attributes: entry.attributes.filter((attribute) => attribute !== "productTypeSnapshot"),
        };
    });
};
const getListInclude = () => filterUnsupportedSuborderItemSnapshotFields(listInclude);
export const getSellerSuborderDetailInclude = () => filterUnsupportedSuborderItemSnapshotFields(detailInclude);
const getDetailInclude = getSellerSuborderDetailInclude;
const serializeListItem = (suborder, sellerAccess = null) => {
    const order = suborder?.order ?? suborder?.get?.("order") ?? null;
    const buyer = order?.customer ?? order?.get?.("customer") ?? null;
    const payments = Array.isArray(suborder?.payments) ? suborder.payments : [];
    const latestPayment = getLatestTimelineRecord(payments);
    const paymentMethodSummary = resolveSellerPaymentMethodSummary({
        suborder,
        order,
        latestPayment,
    });
    const paymentStatus = normalizePaymentStatus(getAttr(suborder, "paymentStatus"));
    const fulfillmentStatus = normalizeFulfillmentStatus(getAttr(suborder, "fulfillmentStatus"));
    const checkoutMode = toUpper(getAttr(order, "checkoutMode"), "LEGACY") || "LEGACY";
    const orderStatus = normalizeOrderStatus(getAttr(order, "status"));
    const parentPaymentStatus = normalizePaymentStatus(getAttr(order, "paymentStatus"));
    const withdrawalEligibility = buildWithdrawalEligibilityMeta({
        paymentStatus,
        fulfillmentStatus,
        shippingStatus: getAttr(suborder?.shipment, "status"),
        orderStatus,
        returnStatus: getAttr(suborder, "returnStatus"),
        totalAmount: getAttr(suborder, "totalAmount"),
        serviceFeeAmount: getAttr(suborder, "serviceFeeAmount"),
    });
    const fulfillmentBlocker = resolveFulfillmentTransitionBlocker({
        orderStatus,
        paymentStatus,
    });
    const readModel = buildSellerReadModel({
        suborder,
        order,
        fulfillmentStatus,
        paymentStatus,
        parentOrderStatus: orderStatus,
        parentPaymentStatus,
        checkoutMode,
    });
    const governance = {
        fulfillment: buildFulfillmentGovernance(sellerAccess, fulfillmentStatus, {
            blockerCode: fulfillmentBlocker?.code,
            blockerMessage: fulfillmentBlocker?.message,
        }),
    };
    const store = suborder?.store ?? suborder?.get?.("store") ?? null;
    const storeShippingSetup = buildStoreShippingSetupReadiness(store);
    const shippingReadModel = buildSuborderShippingReadModel(suborder, {
        enforceStoreShippingSetup: true,
    });
    const paymentReadModel = buildGroupedPaymentReadModel({
        paymentStatus: getAttr(latestPayment, "status") || "CREATED",
        suborderPaymentStatus: paymentStatus,
        expiresAt: getAttr(latestPayment, "expiresAt") || null,
        hasPaymentRecord: Boolean(latestPayment),
        missingPaymentReason: "Payment record not found for this suborder.",
    });
    const contract = buildSellerSuborderContract({
        orderStatus: fulfillmentStatus,
        paymentStatus,
        parentOrderStatus: orderStatus,
        parentPaymentStatus,
        availableActions: governance.fulfillment.availableActions,
    });
    const operationalTruth = buildSplitOperationalTruth({
        paymentStatus,
        paymentReadModel,
        shipmentReadModel: shippingReadModel,
        sellerFulfillmentActions: governance.fulfillment.availableActions,
    });
    return {
        suborderId: toNumber(getAttr(suborder, "id")),
        suborderNumber: String(getAttr(suborder, "suborderNumber") || ""),
        orderId: toNumber(getAttr(order, "id")),
        orderNumber: String(getAttr(order, "invoiceNo") || ""),
        checkoutMode,
        checkoutModeMeta: serializeCheckoutModeMeta(checkoutMode),
        paymentMethod: paymentMethodSummary.paymentMethod,
        paymentMethodLabel: paymentMethodSummary.paymentMethodLabel,
        paymentCode: paymentMethodSummary.paymentCode,
        paymentStatus,
        paymentStatusMeta: serializePaymentStatusMeta(paymentStatus),
        withdrawalEligibility,
        fulfillmentStatus,
        fulfillmentStatusMeta: serializeFulfillmentStatusMeta(fulfillmentStatus),
        totalAmount: readModel.sellerScope.totalAmount,
        itemCount: readModel.sellerScope.itemCount,
        createdAt: getAttr(suborder, "createdAt") || null,
        order: {
            id: toNumber(getAttr(order, "id")),
            orderNumber: String(getAttr(order, "invoiceNo") || ""),
            checkoutMode,
            checkoutModeMeta: serializeCheckoutModeMeta(checkoutMode),
            status: orderStatus,
            statusMeta: serializeOrderStatusMeta(orderStatus),
            paymentStatus: parentPaymentStatus,
            paymentStatusMeta: serializePaymentStatusMeta(parentPaymentStatus),
            paymentMethod: paymentMethodSummary.paymentMethod,
            paymentMethodLabel: paymentMethodSummary.paymentMethodLabel,
            paymentCode: paymentMethodSummary.paymentCode,
            createdAt: getAttr(order, "createdAt") || null,
        },
        scope: {
            storeId: toNumber(getAttr(suborder, "storeId")),
            relationLabel: "Seller suborder for the active store only.",
        },
        readModel,
        governance,
        contract,
        operationalTruth,
        buyer: {
            userId: toNumber(getAttr(order, "userId"), 0) || null,
            name: String(getAttr(buyer, "name") || getAttr(order, "customerName") || "Customer"),
            email: getAttr(buyer, "email") ? String(getAttr(buyer, "email")) : null,
            phone: getAttr(order, "customerPhone") ? String(getAttr(order, "customerPhone")) : null,
        },
        shipmentCount: shippingReadModel.shipmentCount,
        shippingStatus: shippingReadModel.shippingStatus,
        shippingStatusMeta: shippingReadModel.shippingStatusMeta,
        latestTrackingEvent: shippingReadModel.latestTrackingEvent,
        hasActiveShipment: shippingReadModel.hasActiveShipment,
        hasTrackingNumber: shippingReadModel.hasTrackingNumber,
        usedLegacyFallback: shippingReadModel.usedLegacyFallback,
        hasPersistedShipment: shippingReadModel.hasPersistedShipment,
        compatibilityFulfillmentStatus: shippingReadModel.compatibilityFulfillmentStatus,
        compatibilityFulfillmentStatusMeta: shippingReadModel.compatibilityFulfillmentStatusMeta,
        storedFulfillmentStatus: shippingReadModel.storedFulfillmentStatus,
        storedFulfillmentStatusMeta: shippingReadModel.storedFulfillmentStatusMeta,
        compatibilityMatchesStorage: shippingReadModel.compatibilityMatchesStorage,
        trackingEventCount: shippingReadModel.trackingEventCount,
        missingTrackingTimeline: shippingReadModel.missingTrackingTimeline,
        incompleteTrackingData: shippingReadModel.incompleteTrackingData,
        shipments: shippingReadModel.shipments,
        paymentSummary: latestPayment
            ? {
                id: toNumber(getAttr(latestPayment, "id")),
                internalReference: String(getAttr(latestPayment, "internalReference") || ""),
                paymentMethod: paymentMethodSummary.paymentMethod,
                paymentMethodLabel: paymentMethodSummary.paymentMethodLabel,
                paymentCode: paymentMethodSummary.paymentCode,
                paymentChannel: paymentMethodSummary.paymentChannel,
                paymentType: paymentMethodSummary.paymentType,
                status: normalizePaymentRecordStatus(getAttr(latestPayment, "status")),
                statusMeta: serializePaymentRecordStatusMeta(normalizePaymentRecordStatus(getAttr(latestPayment, "status"))),
                amount: toNumber(getAttr(latestPayment, "amount")),
                paidAt: getAttr(latestPayment, "paidAt") || null,
                proof: normalizeProofSummary(latestPayment?.proofs ?? []),
            }
            : null,
    };
};
const buildSuborderLookupWhere = async (storeId, suborderParam) => {
    const raw = String(suborderParam || "").trim();
    const num = Number(raw);
    const isNum = Number.isInteger(num) && num > 0;
    if (isNum) {
        return {
            storeId,
            [Op.or]: [
                { id: num },
                { orderId: num },
            ],
        };
    }
    if (raw) {
        const tpMatch = raw.match(/^TP-\d{6}-(\d+)(?:-S\d+)?$/i);
        const parsedOrderId = tpMatch ? Number(tpMatch[1]) : null;
        if (parsedOrderId && parsedOrderId > 0) {
            return {
                storeId,
                [Op.or]: [
                    { suborderNumber: raw },
                    { suborderNumber: { [Op.like]: `${raw}%` } },
                    { orderId: parsedOrderId },
                ],
            };
        }
        try {
            const parentOrder = await Order.findOne({
                where: { invoiceNo: raw },
                attributes: ["id"],
            });
            if (parentOrder) {
                const orderId = Number(getAttr(parentOrder, "id") || 0);
                if (orderId > 0) {
                    return {
                        storeId,
                        [Op.or]: [
                            { suborderNumber: raw },
                            { orderId },
                        ],
                    };
                }
            }
        }
        catch {
            // ignore
        }
        return {
            storeId,
            [Op.or]: [
                { suborderNumber: raw },
                { suborderNumber: { [Op.like]: `${raw}%` } },
            ],
        };
    }
    return null;
};
const serializeDetail = (suborder, sellerAccess = null) => {
    const order = suborder?.order ?? suborder?.get?.("order") ?? null;
    const buyer = order?.customer ?? order?.get?.("customer") ?? null;
    const payments = Array.isArray(suborder?.payments) ? suborder.payments : [];
    const latestPayment = getLatestTimelineRecord(payments);
    const paymentMethodSummary = resolveSellerPaymentMethodSummary({
        suborder,
        order,
        latestPayment,
    });
    const paymentProfile = suborder?.paymentProfile ?? suborder?.get?.("paymentProfile") ?? null;
    const paymentStatus = normalizePaymentStatus(getAttr(suborder, "paymentStatus"));
    const fulfillmentStatus = normalizeFulfillmentStatus(getAttr(suborder, "fulfillmentStatus"));
    const orderStatus = normalizeOrderStatus(getAttr(order, "status"));
    const parentPaymentStatus = normalizePaymentStatus(getAttr(order, "paymentStatus"));
    const checkoutMode = toUpper(getAttr(order, "checkoutMode"), "LEGACY") || "LEGACY";
    const withdrawalEligibility = buildWithdrawalEligibilityMeta({
        paymentStatus,
        fulfillmentStatus,
        shippingStatus: getAttr(suborder?.shipment, "status"),
        orderStatus,
        returnStatus: getAttr(suborder, "returnStatus"),
        totalAmount: getAttr(suborder, "totalAmount"),
        serviceFeeAmount: getAttr(suborder, "serviceFeeAmount"),
    });
    const fulfillmentBlocker = resolveFulfillmentTransitionBlocker({
        orderStatus,
        paymentStatus,
    });
    const readModel = buildSellerReadModel({
        suborder,
        order,
        fulfillmentStatus,
        paymentStatus,
        parentOrderStatus: orderStatus,
        parentPaymentStatus,
        checkoutMode,
    });
    const governance = {
        fulfillment: buildFulfillmentGovernance(sellerAccess, fulfillmentStatus, {
            blockerCode: fulfillmentBlocker?.code,
            blockerMessage: fulfillmentBlocker?.message,
        }),
    };
    const store = suborder?.store ?? suborder?.get?.("store") ?? null;
    const storeShippingSetup = buildStoreShippingSetupReadiness(store);
    const shippingReadModel = buildSuborderShippingReadModel(suborder, {
        enforceStoreShippingSetup: true,
    });
    const paymentReadModel = buildGroupedPaymentReadModel({
        paymentStatus: getAttr(latestPayment, "status") || "CREATED",
        suborderPaymentStatus: paymentStatus,
        expiresAt: getAttr(latestPayment, "expiresAt") || null,
        hasPaymentRecord: Boolean(latestPayment),
        missingPaymentReason: "Payment record not found for this suborder.",
    });
    const contract = buildSellerSuborderContract({
        orderStatus: fulfillmentStatus,
        paymentStatus,
        parentOrderStatus: orderStatus,
        parentPaymentStatus,
        availableActions: governance.fulfillment.availableActions,
    });
    const operationalTruth = buildSplitOperationalTruth({
        paymentStatus,
        paymentReadModel,
        shipmentReadModel: shippingReadModel,
        sellerFulfillmentActions: governance.fulfillment.availableActions,
    });
    const shippingLabel = buildSellerShippingLabel(suborder);
    return {
        suborderId: toNumber(getAttr(suborder, "id")),
        suborderNumber: String(getAttr(suborder, "suborderNumber") || ""),
        storeId: toNumber(getAttr(suborder, "storeId")),
        returnStatus: String(getAttr(suborder, "returnStatus") || "NONE"),
        returnReason: getAttr(suborder, "returnReason") || null,
        returnNotes: getAttr(suborder, "returnNotes") || null,
        returnSolutionType: getAttr(suborder, "returnSolutionType") || null,
        returnBankDetails: getAttr(suborder, "returnBankDetails") || null,
        returnRequestedAmount: toNumber(getAttr(suborder, "returnRequestedAmount")),
        returnSellerOfferAmount: toNumber(getAttr(suborder, "returnSellerOfferAmount")),
        returnApprovedRefundAmount: toNumber(getAttr(suborder, "returnApprovedRefundAmount")),
        returnBuyerEvidence: getAttr(suborder, "returnBuyerEvidence") || [],
        returnSellerEvidence: getAttr(suborder, "returnSellerEvidence") || [],
        returnAdminInfoTarget: getAttr(suborder, "returnAdminInfoTarget") || null,
        returnAdminInfoNote: getAttr(suborder, "returnAdminInfoNote") || null,
        returnCourier: getAttr(suborder, "returnCourier") || null,
        returnTrackingNumber: getAttr(suborder, "returnTrackingNumber") || null,
        returnShippedAt: getAttr(suborder, "returnShippedAt") || null,
        returnReceivedBySellerAt: getAttr(suborder, "returnReceivedBySellerAt") || null,
        returnSlaDeadline: getAttr(suborder, "returnSlaDeadline") || null,
        returnSlaStage: getAttr(suborder, "returnSlaStage") || null,
        returnRefundTransferredAt: getAttr(suborder, "returnRefundTransferredAt") || null,
        returnRefundProofUrl: getAttr(suborder, "returnRefundProofUrl") || null,
        returnRequestedAt: getAttr(suborder, "returnRequestedAt") || null,
        returnSellerNotes: getAttr(suborder, "returnSellerNotes") || null,
        returnSellerRespondedAt: getAttr(suborder, "returnSellerRespondedAt") || null,
        returnAdminNotes: getAttr(suborder, "returnAdminNotes") || null,
        returnAdminDecidedAt: getAttr(suborder, "returnAdminDecidedAt") || null,
        order: {
            id: toNumber(getAttr(order, "id")),
            orderNumber: String(getAttr(order, "invoiceNo") || ""),
            status: orderStatus,
            statusMeta: serializeOrderStatusMeta(orderStatus),
            paymentStatus: parentPaymentStatus,
            paymentStatusMeta: serializePaymentStatusMeta(parentPaymentStatus),
            paymentMethod: paymentMethodSummary.paymentMethod,
            paymentMethodLabel: paymentMethodSummary.paymentMethodLabel,
            paymentCode: paymentMethodSummary.paymentCode,
            checkoutMode,
            checkoutModeMeta: serializeCheckoutModeMeta(checkoutMode),
            createdAt: getAttr(order, "createdAt") || null,
        },
        scope: {
            storeId: toNumber(getAttr(suborder, "storeId")),
            relationLabel: "This seller detail is scoped to one store-owned suborder.",
        },
        store: store
            ? {
                id: toNumber(getAttr(store, "id")),
                name: String(getAttr(store, "name") || "").trim() || null,
                slug: String(getAttr(store, "slug") || "").trim() || null,
                city: String(getAttr(store, "city") || "").trim() || null,
                province: String(getAttr(store, "province") || "").trim() || null,
                phone: String(getAttr(store, "phone") || getAttr(store, "whatsapp") || "").trim() || null,
                whatsapp: String(getAttr(store, "whatsapp") || getAttr(store, "phone") || "").trim() || null,
            }
            : null,
        readModel,
        governance,
        contract,
        operationalTruth,
        buyer: {
            userId: toNumber(getAttr(order, "userId"), 0) || null,
            name: String(getAttr(buyer, "name") || getAttr(order, "customerName") || "Customer"),
            recipientName: String(shippingLabel.recipient?.name ||
                buildShippingSummary(order).fullName ||
                getAttr(order, "customerName") ||
                "").trim() || null,
            email: getAttr(buyer, "email") ? String(getAttr(buyer, "email")) : null,
            phone: String(buildShippingSummary(order).phoneNumber || getAttr(order, "customerPhone") || "").trim() || null,
        },
        shipping: {
            ...buildShippingSummary(order),
            courier: shippingReadModel.courierCode ||
                (Array.isArray(shippingReadModel.shipments) && shippingReadModel.shipments[0]?.courierCode) ||
                shippingLabel.courier?.name ||
                null,
            courierName: shippingLabel.courier?.name || null,
            courierCode: shippingReadModel.courierCode ||
                (Array.isArray(shippingReadModel.shipments) && shippingReadModel.shipments[0]?.courierCode) ||
                null,
            courierService: shippingReadModel.courierService ||
                (Array.isArray(shippingReadModel.shipments) && shippingReadModel.shipments[0]?.courierService) ||
                shippingLabel.courier?.service ||
                null,
            trackingNumber: shippingReadModel.trackingNumber ||
                (Array.isArray(shippingReadModel.shipments) && shippingReadModel.shipments[0]?.trackingNumber) ||
                null,
            trackingNo: shippingReadModel.trackingNumber ||
                (Array.isArray(shippingReadModel.shipments) && shippingReadModel.shipments[0]?.trackingNumber) ||
                null,
            shipmentRef: shippingLabel.shipment?.barcodeValue ||
                shippingLabel.shipment?.trackingNumber ||
                null,
            shipByDeadline: shippingLabel.shipment?.shipByDeadline || null,
            shippingFee: Number(shippingReadModel.shippingFee ?? getAttr(suborder, "shippingAmount") ?? 0),
            totalWeight: Number(shippingLabel.package?.weight ?? 0) || null,
        },
        courierCode: shippingReadModel.courierCode ||
            (Array.isArray(shippingReadModel.shipments) && shippingReadModel.shipments[0]?.courierCode) ||
            null,
        courierService: shippingReadModel.courierService ||
            (Array.isArray(shippingReadModel.shipments) && shippingReadModel.shipments[0]?.courierService) ||
            null,
        trackingNumber: shippingReadModel.trackingNumber ||
            (Array.isArray(shippingReadModel.shipments) && shippingReadModel.shipments[0]?.trackingNumber) ||
            null,
        shippingFee: Number(shippingReadModel.shippingFee ?? getAttr(suborder, "shippingAmount") ?? 0),
        shippingSetup: storeShippingSetup.shippingSetup,
        shippingSetupStatus: storeShippingSetup.shippingSetupStatus,
        shippingSetupMeta: storeShippingSetup.shippingSetupMeta,
        isShippingReady: storeShippingSetup.isShippingReady,
        missingShippingFields: storeShippingSetup.missingShippingFields,
        shippingSetupSummary: storeShippingSetup.shippingSetupSummary,
        printLabel: {
            canPrint: shippingLabel.canPrint,
            reason: shippingLabel.reason,
            endpoint: `/api/seller/stores/${toNumber(getAttr(suborder, "storeId"))}/suborders/${toNumber(getAttr(suborder, "id"))}/shipping-label`,
        },
        shipmentCount: shippingReadModel.shipmentCount,
        shippingStatus: shippingReadModel.shippingStatus,
        shippingStatusMeta: shippingReadModel.shippingStatusMeta,
        latestTrackingEvent: shippingReadModel.latestTrackingEvent,
        hasActiveShipment: shippingReadModel.hasActiveShipment,
        hasTrackingNumber: shippingReadModel.hasTrackingNumber,
        usedLegacyFallback: shippingReadModel.usedLegacyFallback,
        hasPersistedShipment: shippingReadModel.hasPersistedShipment,
        compatibilityFulfillmentStatus: shippingReadModel.compatibilityFulfillmentStatus,
        compatibilityFulfillmentStatusMeta: shippingReadModel.compatibilityFulfillmentStatusMeta,
        storedFulfillmentStatus: shippingReadModel.storedFulfillmentStatus,
        storedFulfillmentStatusMeta: shippingReadModel.storedFulfillmentStatusMeta,
        compatibilityMatchesStorage: shippingReadModel.compatibilityMatchesStorage,
        trackingEventCount: shippingReadModel.trackingEventCount,
        missingTrackingTimeline: shippingReadModel.missingTrackingTimeline,
        incompleteTrackingData: shippingReadModel.incompleteTrackingData,
        shipments: shippingReadModel.shipments,
        paymentStatus,
        paymentStatusMeta: serializePaymentStatusMeta(paymentStatus),
        withdrawalEligibility,
        paymentMethod: paymentMethodSummary.paymentMethod,
        paymentMethodLabel: paymentMethodSummary.paymentMethodLabel,
        paymentCode: paymentMethodSummary.paymentCode,
        fulfillmentStatus,
        fulfillmentStatusMeta: serializeFulfillmentStatusMeta(fulfillmentStatus),
        totals: {
            subtotalAmount: readModel.sellerScope.subtotalAmount,
            shippingAmount: readModel.sellerScope.shippingAmount,
            serviceFeeAmount: readModel.sellerScope.serviceFeeAmount,
            totalAmount: readModel.sellerScope.totalAmount,
        },
        paidAt: getAttr(suborder, "paidAt") || null,
        createdAt: getAttr(suborder, "createdAt") || null,
        internalNotes: getAttr(suborder, "internalNotes") || null,
        items: (Array.isArray(suborder?.items) ? suborder.items : []).map((item) => {
            const product = item?.product ?? item?.get?.("product") ?? null;
            const weight = Math.max(0, toNumber(getAttr(product, "weight"), 0));
            const qty = toNumber(getAttr(item, "qty"), 0);
            const productTypeMetadata = getProductTypeMetadata({
                productType: getAttr(item, "productTypeSnapshot"),
                product_type: getAttr(item, "product_type_snapshot"),
                seo: getAttr(product, "seo"),
            });
            return {
                id: toNumber(getAttr(item, "id")),
                productId: toNumber(getAttr(item, "productId")),
                productName: String(getAttr(item, "productNameSnapshot") || `Product #${getAttr(item, "productId")}`),
                qty,
                price: toNumber(getAttr(item, "priceSnapshot")),
                totalPrice: toNumber(getAttr(item, "totalPrice")),
                variantKey: String(getAttr(item, "variantKey") || "").trim() || null,
                variantLabel: String(getAttr(item, "variantLabel") || "").trim() || null,
                variantSelections: normalizeVariantSelectionsSnapshot(getAttr(item, "variantSelections")),
                sku: String(getAttr(item, "skuSnapshot") || getAttr(product, "sku") || "").trim() ||
                    `SKU-${toNumber(getAttr(item, "productId"), 0) || toNumber(getAttr(item, "id"), 0)}`,
                barcode: String(getAttr(item, "barcodeSnapshot") || "").trim() || null,
                image: String(getAttr(item, "imageSnapshot") || "").trim() || null,
                productType: productTypeMetadata.productType,
                isPhysical: productTypeMetadata.isPhysical,
                isDigital: productTypeMetadata.isDigital,
                isService: productTypeMetadata.isService,
                isWeightless: productTypeMetadata.isWeightless,
                digitalAssetUrl: productTypeMetadata.digitalAssetUrl,
                digitalInstructions: productTypeMetadata.digitalInstructions,
                serviceDeliveryType: productTypeMetadata.serviceDeliveryType,
                serviceDuration: productTypeMetadata.serviceDuration,
                serviceInstructions: productTypeMetadata.serviceInstructions,
                serviceContactWhatsapp: productTypeMetadata.serviceContactWhatsapp,
                weight: productTypeMetadata.isWeightless ? 0 : weight,
                lineWeight: productTypeMetadata.isWeightless ? 0 : weight * qty,
            };
        }),
        package: (() => {
            const activeShipment = (shippingReadModel.shipments || [])[0] || null;
            const rawShipmentSnapshotWeight = activeShipment?.shippingRateSnapshot?.totalWeight ?? activeShipment?.shippingRateSnapshot?.weight;
            const calculatedWeight = (Array.isArray(suborder?.items) ? suborder.items : []).reduce((sum, it) => {
                const prod = it?.product ?? it?.get?.("product") ?? null;
                const w = Math.max(0, toNumber(getAttr(prod, "weight"), 0));
                return sum + (w * toNumber(getAttr(it, "qty"), 0));
            }, 0);
            const resolvedWeight = rawShipmentSnapshotWeight !== undefined && rawShipmentSnapshotWeight !== null && Number(rawShipmentSnapshotWeight) > 0
                ? Number(rawShipmentSnapshotWeight)
                : calculatedWeight;
            return {
                weight: resolvedWeight,
                weightLabel: resolvedWeight > 0 ? `${resolvedWeight} kg` : "-",
                calculatedWeight,
                totalPhysicalItems: (Array.isArray(suborder?.items) ? suborder.items : []).reduce((sum, it) => sum + toNumber(getAttr(it, "qty"), 0), 0),
            };
        })(),
        paymentSummary: latestPayment
            ? {
                id: toNumber(getAttr(latestPayment, "id")),
                internalReference: String(getAttr(latestPayment, "internalReference") || ""),
                paymentMethod: paymentMethodSummary.paymentMethod,
                paymentMethodLabel: paymentMethodSummary.paymentMethodLabel,
                paymentCode: paymentMethodSummary.paymentCode,
                paymentChannel: paymentMethodSummary.paymentChannel,
                paymentType: paymentMethodSummary.paymentType,
                status: normalizePaymentRecordStatus(getAttr(latestPayment, "status")),
                statusMeta: serializePaymentRecordStatusMeta(normalizePaymentRecordStatus(getAttr(latestPayment, "status"))),
                amount: toNumber(getAttr(latestPayment, "amount")),
                expiresAt: getAttr(latestPayment, "expiresAt") || null,
                paidAt: getAttr(latestPayment, "paidAt") || null,
                proof: normalizeProofSummary(latestPayment?.proofs ?? []),
            }
            : {
                id: null,
                internalReference: "",
                paymentMethod: paymentMethodSummary.paymentMethod,
                paymentMethodLabel: paymentMethodSummary.paymentMethodLabel,
                paymentCode: paymentMethodSummary.paymentCode,
                paymentChannel: paymentMethodSummary.paymentChannel,
                paymentType: paymentMethodSummary.paymentType,
                status: paymentStatus === "PAID" ? "PAID" : "CREATED",
                statusMeta: serializePaymentRecordStatusMeta(paymentStatus === "PAID" ? "PAID" : "CREATED"),
                amount: toNumber(getAttr(suborder, "totalAmount")),
                expiresAt: null,
                paidAt: getAttr(suborder, "paidAt") || null,
                proof: null,
            },
        paymentProfileSummary: paymentProfile
            ? {
                id: toNumber(getAttr(paymentProfile, "id")),
                accountName: String(getAttr(paymentProfile, "accountName") || ""),
                merchantName: String(getAttr(paymentProfile, "merchantName") || ""),
                verificationStatus: String(getAttr(paymentProfile, "verificationStatus") || "PENDING"),
                isActive: Boolean(getAttr(paymentProfile, "isActive")),
            }
            : null,
        isDigital: Array.isArray(suborder?.items) &&
            suborder.items.length > 0 &&
            suborder.items.every((it) => {
                const prod = it?.product ?? it?.get?.("product") ?? null;
                return getProductTypeMetadata({
                    productType: getAttr(it, "productTypeSnapshot"),
                    product_type: getAttr(it, "product_type_snapshot"),
                    seo: getAttr(prod, "seo"),
                }).isDigital;
            }),
        isService: Array.isArray(suborder?.items) &&
            suborder.items.length > 0 &&
            suborder.items.every((it) => {
                const prod = it?.product ?? it?.get?.("product") ?? null;
                return getProductTypeMetadata({
                    productType: getAttr(it, "productTypeSnapshot"),
                    product_type: getAttr(it, "product_type_snapshot"),
                    seo: getAttr(prod, "seo"),
                }).isService;
            }),
        isNonPhysical: Array.isArray(suborder?.items) &&
            suborder.items.length > 0 &&
            suborder.items.every((it) => {
                const prod = it?.product ?? it?.get?.("product") ?? null;
                return getProductTypeMetadata({
                    productType: getAttr(it, "productTypeSnapshot"),
                    product_type: getAttr(it, "product_type_snapshot"),
                    seo: getAttr(prod, "seo"),
                }).isWeightless;
            }),
        hasDigitalItems: Array.isArray(suborder?.items) &&
            suborder.items.some((it) => {
                const prod = it?.product ?? it?.get?.("product") ?? null;
                return getProductTypeMetadata({
                    productType: getAttr(it, "productTypeSnapshot"),
                    product_type: getAttr(it, "product_type_snapshot"),
                    seo: getAttr(prod, "seo"),
                }).isDigital;
            }),
        hasServiceItems: Array.isArray(suborder?.items) &&
            suborder.items.some((it) => {
                const prod = it?.product ?? it?.get?.("product") ?? null;
                return getProductTypeMetadata({
                    productType: getAttr(it, "productTypeSnapshot"),
                    product_type: getAttr(it, "product_type_snapshot"),
                    seo: getAttr(prod, "seo"),
                }).isService;
            }),
    };
};
router.get("/stores/:storeId/suborders", requireSellerStoreAccess(["ORDER_VIEW"]), async (req, res) => {
    try {
        const storeId = Number(req.params.storeId);
        const page = parsePositiveInt(req.query.page, 1, 1, 10_000);
        const limit = parsePositiveInt(req.query.limit, 20, 1, 50);
        const offset = (page - 1) * limit;
        const keyword = String(req.query.keyword || "").trim();
        const statusBucket = String(req.query.status || "").trim().toLowerCase();
        const paymentStatus = toUpper(req.query.paymentStatus);
        const fulfillmentStatus = toUpper(req.query.fulfillmentStatus);
        const courierFilter = String(req.query.courier || "").trim();
        const dateFromRaw = String(req.query.dateFrom || "").trim();
        const dateToRaw = String(req.query.dateTo || "").trim();
        const where = { storeId };
        const andConditions = [];
        if (allowedPaymentStatuses.has(paymentStatus)) {
            where.paymentStatus = paymentStatus;
        }
        if (allowedFulfillmentStatuses.has(fulfillmentStatus)) {
            where.fulfillmentStatus = fulfillmentStatus;
        }
        // Semantic status bucket filter aligned with Seller Orders KPI cards
        if (statusBucket && statusBucket !== "all" && !allowedPaymentStatuses.has(paymentStatus) && !allowedFulfillmentStatuses.has(fulfillmentStatus)) {
            if (statusBucket === "unpaid" || statusBucket === "pending") {
                where.paymentStatus = { [Op.in]: ["UNPAID", "PARTIALLY_PAID", "PENDING_CONFIRMATION"] };
            }
            else if (statusBucket === "to_pack" || statusBucket === "processing") {
                where.paymentStatus = "PAID";
                where.fulfillmentStatus = { [Op.in]: ["UNFULFILLED", "PROCESSING"] };
            }
            else if (statusBucket === "shipping" || statusBucket === "shipped") {
                where.fulfillmentStatus = "SHIPPED";
            }
            else if (statusBucket === "delivered" || statusBucket === "completed") {
                where.fulfillmentStatus = "DELIVERED";
            }
            else if (statusBucket === "cancelled") {
                andConditions.push({
                    [Op.or]: [
                        { fulfillmentStatus: "CANCELLED" },
                        { paymentStatus: { [Op.in]: ["CANCELLED", "EXPIRED", "FAILED"] } },
                    ],
                });
            }
        }
        if (courierFilter && courierFilter.toLowerCase() !== "all") {
            const courierLike = `%${courierFilter}%`;
            andConditions.push({
                [Op.or]: [
                    sqlWhere(col("shipment.courier_code"), { [Op.like]: courierLike }),
                    sqlWhere(col("shipment.courier_service"), { [Op.like]: courierLike }),
                ],
            });
        }
        if (dateFromRaw) {
            const fromDate = new Date(`${dateFromRaw}T00:00:00`);
            if (!Number.isNaN(fromDate.getTime())) {
                andConditions.push({ createdAt: { [Op.gte]: fromDate } });
            }
        }
        if (dateToRaw) {
            const toDate = new Date(`${dateToRaw}T23:59:59.999`);
            if (!Number.isNaN(toDate.getTime())) {
                andConditions.push({ createdAt: { [Op.lte]: toDate } });
            }
        }
        if (keyword) {
            const cleanDigits = keyword.replace(/^#/, "").trim();
            const numericId = /^\d+$/.test(cleanDigits) ? Number(cleanDigits) : null;
            const likeKeyword = `%${keyword}%`;
            const orConditions = [
                { suborderNumber: { [Op.like]: likeKeyword } },
                sqlWhere(col("order.invoice_no"), { [Op.like]: likeKeyword }),
                sqlWhere(col("order.customer_name"), { [Op.like]: likeKeyword }),
                sqlWhere(col("order.customer_phone"), { [Op.like]: likeKeyword }),
            ];
            if (numericId && Number.isFinite(numericId) && numericId > 0) {
                orConditions.push({ id: numericId });
                orConditions.push({ orderId: numericId });
            }
            andConditions.push({ [Op.or]: orConditions });
        }
        if (andConditions.length > 0) {
            where[Op.and] = andConditions;
        }
        const loadResult = async () => Promise.all([
            Store.findByPk(storeId, {
                attributes: [
                    "id",
                    "name",
                    "slug",
                    "status",
                    "phone",
                    "whatsapp",
                    "addressLine1",
                    "addressLine2",
                    "district",
                    "city",
                    "province",
                    "postalCode",
                    "country",
                    "shippingSetup",
                ],
            }),
            Suborder.findAndCountAll({
                where,
                attributes: [
                    "id",
                    "orderId",
                    "suborderNumber",
                    "storeId",
                    "subtotalAmount",
                    "shippingAmount",
                    "serviceFeeAmount",
                    "totalAmount",
                    "paymentMethod",
                    "paymentStatus",
                    "fulfillmentStatus",
                    "paidAt",
                    "createdAt",
                ],
                include: await getListInclude(),
                order: [["createdAt", "DESC"]],
                limit,
                offset,
                distinct: true,
                subQuery: false,
            }),
            Suborder.findAll({
                where: { storeId },
                attributes: ["paymentStatus", "fulfillmentStatus", "totalAmount"],
                raw: true,
            }),
        ]);
        let [store, result, allStoreSuborders] = await loadResult();
        const expired = await expireOverduePaymentsForSerializedOrders(result.rows);
        if (expired) {
            [store, result, allStoreSuborders] = await loadResult();
        }
        const storeShippingSetup = buildStoreShippingSetupReadiness(store);
        const storeSummary = {
            total: allStoreSuborders.length,
            paymentPending: 0,
            paymentPendingAmount: 0,
            processing: 0,
            processingAmount: 0,
            shipped: 0,
            shippedAmount: 0,
            delivered: 0,
            deliveredAmount: 0,
            cancelled: 0,
            cancelledAmount: 0,
        };
        for (const row of allStoreSuborders) {
            const pay = toUpper(row.paymentStatus, "UNPAID");
            const ful = toUpper(row.fulfillmentStatus, "UNFULFILLED");
            const amt = toNumber(row.totalAmount, 0);
            if (ful === "CANCELLED" || pay === "CANCELLED" || pay === "EXPIRED" || pay === "FAILED") {
                storeSummary.cancelled += 1;
                storeSummary.cancelledAmount += amt;
            }
            else if (pay === "UNPAID" || pay === "PARTIALLY_PAID" || pay === "PENDING_CONFIRMATION") {
                storeSummary.paymentPending += 1;
                storeSummary.paymentPendingAmount += amt;
            }
            else if (ful === "DELIVERED") {
                storeSummary.delivered += 1;
                storeSummary.deliveredAmount += amt;
            }
            else if (ful === "SHIPPED") {
                storeSummary.shipped += 1;
                storeSummary.shippedAmount += amt;
            }
            else if (pay === "PAID") {
                storeSummary.processing += 1;
                storeSummary.processingAmount += amt;
            }
        }
        return res.json({
            success: true,
            data: {
                items: result.rows.map((suborder) => serializeListItem(suborder, req.sellerAccess)),
                summary: storeSummary,
                storeShippingSetup: {
                    shippingSetupStatus: storeShippingSetup.shippingSetupStatus,
                    shippingSetupMeta: storeShippingSetup.shippingSetupMeta,
                    isShippingReady: storeShippingSetup.isShippingReady,
                    missingShippingFields: storeShippingSetup.missingShippingFields,
                    missingShippingFieldsCount: Array.isArray(storeShippingSetup.missingShippingFields)
                        ? storeShippingSetup.missingShippingFields.length
                        : 0,
                },
                governance: {
                    fulfillment: buildFulfillmentGovernance(req.sellerAccess),
                },
                filters: {
                    status: statusBucket || "",
                    paymentStatus: allowedPaymentStatuses.has(paymentStatus) ? paymentStatus : "",
                    fulfillmentStatus: allowedFulfillmentStatuses.has(fulfillmentStatus)
                        ? fulfillmentStatus
                        : "",
                    courier: courierFilter,
                    dateFrom: dateFromRaw,
                    dateTo: dateToRaw,
                    keyword,
                },
                pagination: {
                    page,
                    limit,
                    total: result.count,
                },
            },
        });
    }
    catch (error) {
        console.error("[seller/orders/list] error", error);
        return res.status(500).json({
            success: false,
            message: "Failed to load seller suborders.",
        });
    }
});
router.get("/stores/:storeId/suborders/:suborderId/shipping-label", requireSellerStoreAccess(["ORDER_VIEW"]), async (req, res) => {
    try {
        const storeId = Number(req.params.storeId);
        const whereCondition = await buildSuborderLookupWhere(storeId, req.params.suborderId);
        if (!whereCondition) {
            return res.status(400).json({
                success: false,
                message: "Invalid suborder id.",
            });
        }
        const suborder = await Suborder.findOne({
            where: whereCondition,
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
                "paidAt",
                "createdAt",
                "updatedAt",
            ],
            include: await getDetailInclude(),
        });
        if (!suborder) {
            return res.status(404).json({
                success: false,
                message: "Suborder not found.",
            });
        }
        const label = buildSellerShippingLabel(suborder);
        return res.json({
            success: true,
            data: label,
        });
    }
    catch (error) {
        console.error("[seller/orders/shipping-label] error", error);
        return res.status(500).json({
            success: false,
            message: "Failed to load seller shipping label.",
        });
    }
});
router.get("/stores/:storeId/suborders/:suborderId", requireSellerStoreAccess(["ORDER_VIEW"]), async (req, res) => {
    try {
        const storeId = Number(req.params.storeId);
        const whereCondition = await buildSuborderLookupWhere(storeId, req.params.suborderId);
        if (!whereCondition) {
            return res.status(400).json({
                success: false,
                message: "Invalid suborder id.",
            });
        }
        const loadSuborder = async () => Suborder.findOne({
            where: whereCondition,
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
                "internalNotes",
                "returnStatus",
                "returnReason",
                "returnNotes",
                "returnSolutionType",
                "returnBankDetails",
                "returnRequestedAmount",
                "returnSellerOfferAmount",
                "returnApprovedRefundAmount",
                "returnBuyerEvidence",
                "returnSellerEvidence",
                "returnAdminInfoTarget",
                "returnAdminInfoNote",
                "returnCourier",
                "returnTrackingNumber",
                "returnShippedAt",
                "returnReceivedBySellerAt",
                "returnSlaDeadline",
                "returnSlaStage",
                "returnRefundTransferredAt",
                "returnRefundProofUrl",
                "returnRequestedAt",
                "returnSellerNotes",
                "returnSellerRespondedAt",
                "returnAdminNotes",
                "returnAdminDecidedAt",
                "paidAt",
                "createdAt",
            ],
            include: await getDetailInclude(),
        });
        let suborder = await loadSuborder();
        if (!suborder) {
            return res.status(404).json({
                success: false,
                message: "Suborder not found.",
            });
        }
        const orderId = toNumber(getAttr(suborder, "orderId"), 0);
        if (orderId > 0) {
            const expired = await expireOverduePaymentsForOrder(orderId);
            if (expired) {
                suborder = await loadSuborder();
            }
        }
        const serializedDetail = serializeDetail(suborder, req.sellerAccess);
        return res.json({
            success: true,
            data: serializedDetail,
        });
    }
    catch (error) {
        console.error("[seller/orders/detail] error", error);
        return res.status(500).json({
            success: false,
            message: "Failed to load seller suborder detail.",
        });
    }
});
router.post("/stores/:storeId/suborders/bulk-delete", requireSellerStoreAccess(["ORDER_VIEW", "ORDER_FULFILLMENT_MANAGE"]), async (req, res) => {
    let tx = null;
    try {
        const storeId = Number(req.params.storeId);
        const actorUserId = Number(req.user?.id || 0) || null;
        const ids = Array.from(new Set((Array.isArray(req.body?.ids) ? req.body.ids : [])
            .map((value) => Number(value))
            .filter((value) => Number.isInteger(value) && value > 0)));
        if (ids.length === 0) {
            return res.status(400).json({
                success: false,
                code: "INVALID_SUBORDER_IDS",
                message: "Select at least one seller order to delete.",
            });
        }
        tx = await sequelize.transaction();
        const deletableOrders = await assertSellerBulkOrderDeletionAllowed({
            storeId,
            suborderIds: ids,
            transaction: tx,
        });
        for (const item of deletableOrders) {
            await deleteOrderCascade(item.orderId, tx);
        }
        await tx.commit();
        tx = null;
        logOperationalAuditEvent("seller.orders.bulk_delete", {
            traceId: getRequestTraceId(req),
            actorUserId,
            storeId,
            deletedCount: deletableOrders.length,
            deletedOrders: deletableOrders,
            selectedSuborderIds: ids,
        });
        return res.json({
            success: true,
            message: deletableOrders.length === 1
                ? "Seller order deleted."
                : `${deletableOrders.length} seller orders deleted.`,
            data: {
                deletedOrderIds: deletableOrders.map((item) => item.orderId),
                deletedOrders: deletableOrders,
            },
        });
    }
    catch (error) {
        if (tx) {
            try {
                await tx.rollback();
            }
            catch {
                // ignore rollback failure after primary error
            }
        }
        const code = String(error?.code || "").toUpperCase();
        const statusCode = Number(error?.statusCode || 0) || 500;
        if (code) {
            return res.status(statusCode).json({
                success: false,
                code,
                message: error?.message || "Failed to delete selected seller orders.",
                data: error?.data || null,
            });
        }
        console.error("[seller/orders bulk-delete] error", error);
        return res.status(500).json({
            success: false,
            message: "Failed to delete selected seller orders.",
        });
    }
});
router.patch("/stores/:storeId/suborders/:suborderId/fulfillment", requireSellerStoreAccess(["ORDER_VIEW", "ORDER_FULFILLMENT_MANAGE"]), async (req, res) => {
    let tx = null;
    try {
        const storeId = Number(req.params.storeId);
        const whereCondition = await buildSuborderLookupWhere(storeId, req.params.suborderId);
        const actorUserId = Number(req.user?.id || 0) || null;
        const actionCode = toUpper(req.body?.action);
        const courierCode = String(req.body?.courierCode || "").trim() || null;
        const courierService = String(req.body?.courierService || "").trim() || null;
        const trackingNumber = String(req.body?.trackingNumber || "").trim() || null;
        const rawShippingFee = req.body?.shippingFee;
        const rawPackageWeight = req.body?.packageWeight ?? req.body?.totalWeight;
        const actionDefinition = FULFILLMENT_ACTIONS[actionCode] ?? null;
        const isShippingAction = actionCode === "MARK_SHIPPED" ||
            actionCode === "MARK_PROCESSING" ||
            actionCode === "UPDATE_TRACKING";
        const shippingFee = isShippingAction
            ? parseOptionalNonNegativeAmount(rawShippingFee)
            : null;
        const packageWeight = isShippingAction
            ? parseOptionalNonNegativeDecimal(rawPackageWeight)
            : null;
        if (!whereCondition) {
            return res.status(400).json({
                success: false,
                code: "INVALID_SUBORDER_ID",
                message: "Invalid suborder id.",
            });
        }
        if (!actionDefinition) {
            return res.status(400).json({
                success: false,
                code: "INVALID_FULFILLMENT_ACTION",
                message: "Invalid seller fulfillment action.",
            });
        }
        if (isShippingAction &&
            rawShippingFee !== undefined &&
            rawShippingFee !== null &&
            String(rawShippingFee).trim() !== "" &&
            shippingFee === null) {
            return res.status(400).json({
                success: false,
                code: "INVALID_SHIPPING_FEE",
                message: "Shipping fee must be a non-negative number.",
            });
        }
        tx = await sequelize.transaction();
        const lockedSuborder = await Suborder.findOne({
            where: whereCondition,
            attributes: ["id", "orderId", "fulfillmentStatus"],
            transaction: tx,
            lock: tx.LOCK.UPDATE,
        });
        if (!lockedSuborder) {
            await tx.rollback();
            tx = null;
            return res.status(404).json({
                success: false,
                code: "SUBORDER_NOT_FOUND",
                message: "Suborder not found.",
            });
        }
        const suborderId = lockedSuborder.id;
        const suborder = await Suborder.findOne({
            where: { id: suborderId, storeId },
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
                "paidAt",
                "createdAt",
                "updatedAt",
            ],
            include: await getDetailInclude(),
            transaction: tx,
        });
        if (!suborder) {
            await tx.rollback();
            tx = null;
            return res.status(404).json({
                success: false,
                code: "SUBORDER_NOT_FOUND",
                message: "Suborder not found.",
            });
        }
        const currentFulfillmentStatus = normalizeFulfillmentStatus(getAttr(suborder, "fulfillmentStatus"));
        const hydratedSuborder = suborder;
        const order = hydratedSuborder?.order ?? hydratedSuborder?.get?.("order") ?? null;
        const latestPayment = getLatestTimelineRecord(hydratedSuborder?.payments);
        const beforeState = {
            suborderId: toNumber(getAttr(suborder, "id")),
            suborderNumber: String(getAttr(suborder, "suborderNumber") || ""),
            fulfillmentStatus: currentFulfillmentStatus,
            paymentStatus: normalizePaymentStatus(getAttr(suborder, "paymentStatus")),
            shippingAmount: toNumber(getAttr(suborder, "shippingAmount"), 0),
            totalAmount: toNumber(getAttr(suborder, "totalAmount"), 0),
            paymentRecordStatus: latestPayment
                ? normalizePaymentRecordStatus(getAttr(latestPayment, "status"))
                : null,
            orderStatus: normalizeOrderStatus(getAttr(order, "status")),
            orderPaymentStatus: normalizePaymentStatus(getAttr(order, "paymentStatus")),
            orderShippingAmount: toNumber(getAttr(order, "shippingAmount"), 0),
            orderTotalAmount: toNumber(getAttr(order, "totalAmount"), 0),
        };
        const transitionBlocker = resolveFulfillmentTransitionBlocker({
            orderStatus: beforeState.orderStatus,
            paymentStatus: beforeState.paymentStatus,
        });
        if (transitionBlocker) {
            logOperationalAuditEvent("seller.fulfillment.blocked_by_payment", {
                traceId: getRequestTraceId(req),
                actorUserId,
                storeId,
                suborderId,
                suborderNumber: beforeState.suborderNumber,
                orderId: toNumber(getAttr(order, "id"), 0),
                invoiceNo: String(getAttr(order, "invoiceNo") || ""),
                paymentStatus: beforeState.paymentStatus,
                paymentRecordStatus: beforeState.paymentRecordStatus,
                orderPaymentStatus: beforeState.orderPaymentStatus,
                blockerCode: transitionBlocker.code,
                action: actionDefinition.code,
            });
            await tx.rollback();
            tx = null;
            return res.status(409).json({
                success: false,
                code: transitionBlocker.code,
                message: transitionBlocker.message,
            });
        }
        if (isMultistoreShipmentMvpEnabled() &&
            !isMultistoreShipmentMutationEnabled()) {
            await tx.rollback();
            tx = null;
            return res.status(409).json({
                success: false,
                code: "SHIPMENT_MUTATION_DISABLED",
                message: "Shipment mutation is disabled for the current rollout.",
            });
        }
        const isCanonicalShipmentTransition = Boolean(actionDefinition.shipmentStatus) &&
            actionDefinition.shipmentStatus !== actionDefinition.nextStatus;
        // Gracefully handle idempotent MARK_PROCESSING if suborder is already packed/processing
        if (actionDefinition.code === "MARK_PROCESSING" &&
            (currentFulfillmentStatus === "PROCESSING" || currentFulfillmentStatus === "PACKED")) {
            // Persist any updated shipping information provided by the seller
            if (courierCode || courierService || trackingNumber || shippingFee !== null || packageWeight !== null) {
                const shipmentSync = await applySellerShipmentFulfillment({
                    suborder,
                    actionCode: "UPDATE_TRACKING",
                    actorUserId,
                    transaction: tx,
                    payload: {
                        courierCode,
                        courierService,
                        trackingNumber,
                    },
                });
                if ((shippingFee !== null || packageWeight !== null) && shipmentSync.shipment) {
                    const allowShippingFeeMutation = beforeState.paymentStatus !== "PAID";
                    await syncSellerShipmentFinancials({
                        orderId: toNumber(getAttr(suborder, "orderId"), 0),
                        suborder,
                        shipment: shipmentSync.shipment,
                        shippingFee: shippingFee !== null ? shippingFee : toNumber(getAttr(shipmentSync.shipment, "shippingFee"), 0),
                        totalWeight: packageWeight,
                        allowShippingFeeMutation,
                        transaction: tx,
                    });
                }
                await tx.commit();
                tx = null;
                return res.status(200).json({
                    success: true,
                    code: "FULFILLMENT_SHIPPING_INFO_UPDATED",
                    message: "Informasi pengiriman dan nomor resi berhasil disimpan.",
                    fulfillmentStatus: currentFulfillmentStatus,
                });
            }
            await tx.rollback();
            tx = null;
            return res.status(200).json({
                success: true,
                code: "FULFILLMENT_ALREADY_PACKED",
                message: "Pesanan sudah dalam status dikemas (Packed). Silakan masukkan nomor resi pengiriman dan klik Kirim Pesanan.",
                fulfillmentStatus: currentFulfillmentStatus,
            });
        }
        if (actionDefinition.code !== "UPDATE_TRACKING" &&
            currentFulfillmentStatus === actionDefinition.nextStatus &&
            !isCanonicalShipmentTransition) {
            await tx.rollback();
            tx = null;
            return res.status(409).json({
                success: false,
                code: "FULFILLMENT_STATUS_ALREADY_SET",
                message: `Suborder is already ${serializeFulfillmentStatusMeta(currentFulfillmentStatus).label.toLowerCase()}.`,
            });
        }
        if (!actionDefinition.allowedFrom.includes(currentFulfillmentStatus)) {
            await tx.rollback();
            tx = null;
            return res.status(409).json({
                success: false,
                code: "INVALID_FULFILLMENT_TRANSITION",
                message: `Cannot ${actionDefinition.label.toLowerCase()} from ${serializeFulfillmentStatusMeta(currentFulfillmentStatus).label.toLowerCase()}.`,
            });
        }
        const shipmentSync = await applySellerShipmentFulfillment({
            suborder,
            actionCode: actionDefinition.code,
            actorUserId,
            transaction: tx,
            payload: {
                courierCode,
                courierService,
                trackingNumber,
            },
        });
        if ((actionDefinition.code === "MARK_SHIPPED" ||
            actionDefinition.code === "MARK_PROCESSING" ||
            actionDefinition.code === "UPDATE_TRACKING") &&
            (shippingFee !== null || packageWeight !== null) &&
            shipmentSync.shipment) {
            const allowShippingFeeMutation = beforeState.paymentStatus !== "PAID";
            await syncSellerShipmentFinancials({
                orderId: toNumber(getAttr(suborder, "orderId"), 0),
                suborder,
                shipment: shipmentSync.shipment,
                shippingFee: shippingFee !== null ? shippingFee : toNumber(getAttr(shipmentSync.shipment, "shippingFee"), 0),
                totalWeight: packageWeight,
                allowShippingFeeMutation,
                transaction: tx,
            });
        }
        const nextFulfillmentStatus = actionDefinition.code === "UPDATE_TRACKING" &&
            ["SHIPPED", "IN_TRANSIT", "OUT_FOR_DELIVERY", "DELIVERED"].includes(currentFulfillmentStatus)
            ? currentFulfillmentStatus
            : shipmentSync.compatibilityFulfillmentStatus || actionDefinition.nextStatus;
        await suborder.update({
            fulfillmentStatus: nextFulfillmentStatus,
        }, { transaction: tx });
        const parentOrderSync = await recalculateParentOrderFulfillmentStatus(toNumber(getAttr(suborder, "orderId"), 0), tx);
        const refreshed = await Suborder.findOne({
            where: { id: suborderId, storeId },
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
                "internalNotes",
                "paidAt",
                "createdAt",
                "updatedAt",
            ],
            include: await getDetailInclude(),
            transaction: tx,
        });
        if (!refreshed) {
            await tx.rollback();
            tx = null;
            return res.status(500).json({
                success: false,
                message: "Seller fulfillment was updated, but the refreshed suborder could not be loaded.",
            });
        }
        const hydratedRefreshed = refreshed;
        const refreshedOrder = hydratedRefreshed?.order ?? hydratedRefreshed?.get?.("order") ?? null;
        const refreshedLatestPayment = getLatestTimelineRecord(hydratedRefreshed?.payments);
        const afterState = {
            suborderId: toNumber(getAttr(refreshed, "id")),
            suborderNumber: String(getAttr(refreshed, "suborderNumber") || ""),
            fulfillmentStatus: normalizeFulfillmentStatus(getAttr(refreshed, "fulfillmentStatus")),
            paymentStatus: normalizePaymentStatus(getAttr(refreshed, "paymentStatus")),
            shippingAmount: toNumber(getAttr(refreshed, "shippingAmount"), 0),
            totalAmount: toNumber(getAttr(refreshed, "totalAmount"), 0),
            paymentRecordStatus: refreshedLatestPayment
                ? normalizePaymentRecordStatus(getAttr(refreshedLatestPayment, "status"))
                : null,
            orderStatus: normalizeOrderStatus(getAttr(refreshedOrder, "status")),
            orderPaymentStatus: normalizePaymentStatus(getAttr(refreshedOrder, "paymentStatus")),
            orderShippingAmount: toNumber(getAttr(refreshedOrder, "shippingAmount"), 0),
            orderTotalAmount: toNumber(getAttr(refreshedOrder, "totalAmount"), 0),
        };
        const auditLog = await recordSellerFulfillmentAudit({
            storeId,
            actorUserId,
            targetUserId: toNumber(getAttr(refreshedOrder, "userId"), 0) || null,
            action: actionDefinition.auditAction,
            beforeState,
            afterState,
            transaction: tx,
        });
        await tx.commit();
        tx = null;
        logOperationalAuditEvent("seller.shipment.transition", {
            traceId: getRequestTraceId(req),
            actorUserId,
            storeId,
            suborderId,
            suborderNumber: afterState.suborderNumber,
            orderId: toNumber(getAttr(refreshedOrder, "id"), 0),
            invoiceNo: String(getAttr(refreshedOrder, "invoiceNo") || ""),
            action: actionDefinition.code,
            compatibilityFrom: currentFulfillmentStatus,
            compatibilityTo: shipmentSync.compatibilityFulfillmentStatus || actionDefinition.nextStatus,
            shipmentTo: String(getAttr(shipmentSync.shipment, "status") || actionDefinition.shipmentStatus || ""),
            usedLegacyFallback: Boolean(shipmentSync.usedLegacyFallback),
        });
        if (parentOrderSync?.changed && parentOrderSync.userId) {
            try {
                await createUserOrderStatusUpdatedNotification({
                    userId: parentOrderSync.userId,
                    orderId: toNumber(getAttr(refreshedOrder, "id"), 0),
                    invoiceNo: parentOrderSync.invoiceNo ||
                        String(getAttr(refreshedOrder, "invoiceNo") || "").trim() ||
                        null,
                    statusFrom: parentOrderSync.previousStatus,
                    statusTo: parentOrderSync.nextStatus,
                });
            }
            catch (notifyError) {
                console.warn("[seller/orders:fulfillment] failed to create user status notification", notifyError);
            }
        }
        if (actionDefinition.code === "MARK_DELIVERED") {
            try {
                const buyer = refreshedOrder?.customer ?? refreshedOrder?.get?.("customer") ?? null;
                const buyerEmail = String(getAttr(buyer, "email") || "").trim();
                const buyerName = String(getAttr(buyer, "name") || getAttr(refreshedOrder, "customerName") || "Pelanggan").trim();
                const parentOrderId = toNumber(getAttr(refreshedOrder, "id"), 0);
                const rawInvoice = String(getAttr(refreshedOrder, "invoiceNo") || "").trim() ||
                    String(getAttr(refreshed, "suborderNumber") || "").trim();
                const canonicalOrderNumber = formatCompactOrderNumber(rawInvoice, parentOrderId, getAttr(refreshedOrder, "createdAt"));
                // Resolve store name accurately for this suborder:
                // 1. Check req.sellerAccess?.store (object or model)
                // 2. Check hydrated suborder store (from listInclude)
                // 3. Fallback to Store query by suborder.storeId
                const accessStoreName = String(req.sellerAccess?.store?.name ||
                    getAttr(req.sellerAccess?.store, "name") ||
                    "").trim();
                const suborderStoreObj = refreshed?.store;
                const suborderStoreName = String(suborderStoreObj?.name ||
                    getAttr(suborderStoreObj, "name") ||
                    "").trim();
                let finalStoreName = accessStoreName || suborderStoreName;
                if (!finalStoreName) {
                    const suborderStoreId = toNumber(getAttr(refreshed, "storeId"), storeId);
                    if (suborderStoreId) {
                        const storeRecord = await Store.findByPk(suborderStoreId, { attributes: ["id", "name"] });
                        finalStoreName = String(storeRecord?.name || getAttr(storeRecord, "name") || "").trim();
                    }
                }
                if (!finalStoreName) {
                    finalStoreName = "TP Preneurs Store";
                }
                const courierCode = String(getAttr(shipmentSync?.shipment, "courierCode") || "").trim();
                const courierService = String(getAttr(shipmentSync?.shipment, "courierService") || "").trim();
                const trackingNumber = String(getAttr(shipmentSync?.shipment, "trackingNumber") || "").trim();
                if (buyerEmail) {
                    void sendOrderDeliveredEmail({
                        recipientEmail: buyerEmail,
                        recipientName: buyerName,
                        orderNumber: canonicalOrderNumber,
                        orderId: parentOrderId,
                        createdAt: getAttr(refreshedOrder, "createdAt"),
                        storeName: finalStoreName,
                        totalAmount: toNumber(getAttr(refreshed, "totalAmount"), 0),
                        deliveryDate: new Date(),
                        courierName: [courierCode, courierService].filter(Boolean).join(" - ") || "Kurir Pengiriman",
                        trackingNumber: trackingNumber || "-",
                        returnWindowDays: 7,
                        storeReturnDays: 2,
                    });
                }
            }
            catch (emailError) {
                console.warn("[seller/orders:fulfillment] failed to send delivery email", emailError);
            }
        }
        const successMessage = parentOrderSync?.changed
            ? `${actionDefinition.successMessage} Parent order synced to ${serializeOrderStatusMeta(parentOrderSync.nextStatus).label.toLowerCase()}.`
            : actionDefinition.successMessage;
        return res.json({
            success: true,
            message: successMessage,
            data: {
                action: actionDefinition.code,
                transition: {
                    from: currentFulfillmentStatus,
                    to: actionDefinition.nextStatus,
                    shipmentTo: actionDefinition.shipmentStatus || null,
                },
                parentOrderSync: parentOrderSync
                    ? {
                        changed: Boolean(parentOrderSync.changed),
                        from: parentOrderSync.previousStatus,
                        to: parentOrderSync.nextStatus,
                        source: "SUBORDER_FULFILLMENT_AGGREGATION",
                    }
                    : null,
                shipmentSync: {
                    usedLegacyFallback: Boolean(shipmentSync.usedLegacyFallback),
                    shipmentId: toNumber(getAttr(shipmentSync.shipment, "id"), 0) || null,
                },
                auditLogId: toNumber(getAttr(auditLog, "id"), 0) || null,
                suborder: serializeDetail(refreshed, req.sellerAccess),
            },
        });
    }
    catch (error) {
        if (tx) {
            try {
                await tx.rollback();
            }
            catch {
                // ignore rollback failure after primary error
            }
        }
        console.error("[seller/orders:fulfillment] error", error);
        const code = String(error?.code || "").toUpperCase();
        const statusCode = Number(error?.statusCode || 0) || 500;
        if (code) {
            return res.status(statusCode).json({
                success: false,
                code,
                message: error?.message || "Failed to update seller fulfillment status.",
            });
        }
        return res.status(500).json({
            success: false,
            message: "Failed to update seller fulfillment status.",
        });
    }
});
const handleUpdateInternalNote = async (req, res) => {
    try {
        const storeId = Number(req.params.storeId);
        const whereCondition = await buildSuborderLookupWhere(storeId, req.params.suborderId);
        const { note } = req.body;
        if (!sellerHasPermission(req.sellerAccess, ORDER_FULFILLMENT_PERMISSION)) {
            return res.status(403).json({
                success: false,
                message: "You don't have permission to manage order fulfillment and notes.",
            });
        }
        if (!whereCondition) {
            return res.status(400).json({ success: false, message: "Invalid suborder id." });
        }
        const suborder = await Suborder.findOne({
            where: whereCondition,
        });
        if (!suborder) {
            return res.status(404).json({ success: false, message: "Suborder not found." });
        }
        await suborder.update({ internalNotes: note || null });
        return res.json({
            success: true,
            message: "Internal note saved successfully.",
            data: { internalNotes: suborder.internalNotes },
        });
    }
    catch (error) {
        console.error("[seller/orders:internal-notes] error", error);
        return res.status(500).json({
            success: false,
            message: "Failed to save internal note.",
        });
    }
};
router.post("/stores/:storeId/suborders/:suborderId/internal-notes", requireSellerStoreAccess(["ORDER_VIEW", "ORDER_FULFILLMENT_MANAGE"]), handleUpdateInternalNote);
router.post("/stores/:storeId/orders/:suborderId/internal-notes", requireSellerStoreAccess(["ORDER_VIEW", "ORDER_FULFILLMENT_MANAGE"]), handleUpdateInternalNote);
router.post("/:storeId/orders/:suborderId/internal-notes", requireSellerStoreAccess(["ORDER_VIEW", "ORDER_FULFILLMENT_MANAGE"]), handleUpdateInternalNote);
const handleReturnResponse = async (req, res) => {
    try {
        const storeId = Number(req.params.storeId);
        const whereCondition = await buildSuborderLookupWhere(storeId, req.params.suborderId);
        if (!whereCondition) {
            return res.status(400).json({ success: false, message: "Invalid suborder id." });
        }
        const suborder = await Suborder.findOne({ where: whereCondition });
        if (!suborder) {
            return res.status(404).json({ success: false, message: "Suborder not found." });
        }
        const currentReturnStatus = String(suborder.returnStatus || "NONE").toUpperCase();
        const { action, sellerNotes, sellerOfferAmount, sellerEvidence } = req.body || {};
        const normalizedAction = String(action || "").toUpperCase().trim();
        // Check if handling NEED_MORE_INFO from admin
        if (currentReturnStatus === "NEED_MORE_INFO" &&
            String(suborder.returnAdminInfoTarget || "").toUpperCase() === "SELLER") {
            if (normalizedAction !== "SUBMIT_MORE_INFO" && normalizedAction !== "DISPUTE") {
                return res.status(400).json({
                    success: false,
                    message: "Harap kirimkan klarifikasi bukti tambahan dengan aksi 'SUBMIT_MORE_INFO'.",
                });
            }
            const notes = String(sellerNotes || "").trim();
            const currentSellerEv = Array.isArray(suborder.returnSellerEvidence)
                ? suborder.returnSellerEvidence
                : [];
            const newItems = Array.isArray(sellerEvidence)
                ? sellerEvidence.map((it) => String(it).trim()).filter(Boolean)
                : sellerEvidence
                    ? [String(sellerEvidence).trim()]
                    : [];
            const mergedEv = Array.from(new Set([...currentSellerEv, ...newItems]));
            const adminDeadline = new Date(Date.now() + 72 * 3600 * 1000);
            await suborder.update({
                returnStatus: "RETURN_DISPUTED",
                returnSellerEvidence: mergedEv,
                returnSellerNotes: suborder.returnSellerNotes
                    ? `${suborder.returnSellerNotes}\n[Klarifikasi]: ${notes || "-"}`
                    : notes,
                returnSellerRespondedAt: new Date(),
                returnSlaStage: "ADMIN_DISPUTE",
                returnSlaDeadline: adminDeadline,
            });
            return res.json({
                success: true,
                message: "Bukti klarifikasi penjual berhasil dikirimkan ke Admin TP Preneurs.",
                data: {
                    suborderId: suborder.id,
                    returnStatus: "RETURN_DISPUTED",
                },
            });
        }
        if (currentReturnStatus !== "RETURN_REQUESTED") {
            return res.status(400).json({
                success: false,
                message: `Tidak dapat merespon pengembalian karena status saat ini adalah '${currentReturnStatus}'.`,
            });
        }
        if (!["APPROVE", "OFFER_PARTIAL", "DISPUTE"].includes(normalizedAction)) {
            return res.status(400).json({
                success: false,
                message: "Aksi tidak valid. Pilih 'APPROVE' (setujui), 'OFFER_PARTIAL' (negosiasi sebagian), atau 'DISPUTE' (banding admin).",
            });
        }
        const notes = String(sellerNotes || "").trim();
        const solutionType = String(suborder.returnSolutionType || "REFUND_ONLY").toUpperCase();
        const shipment = await Shipment.findOne({ where: { suborderId: suborder.id } });
        if (normalizedAction === "APPROVE") {
            if (solutionType === "RETURN_AND_REFUND") {
                const buyerDeadline = new Date(Date.now() + 96 * 3600 * 1000); // 4x24 jam buyer shipping
                await suborder.update({
                    returnStatus: "WAITING_RETURN_SHIPPING",
                    returnSellerNotes: notes,
                    returnSellerRespondedAt: new Date(),
                    returnSlaStage: "BUYER_SHIPPING",
                    returnSlaDeadline: buyerDeadline,
                });
                if (shipment) {
                    await TrackingEvent.create({
                        shipmentId: shipment.id,
                        eventType: "WAITING_RETURN_SHIPPING",
                        eventLabel: "Pengembalian Barang Disetujui Penjual",
                        eventDescription: `Penjual menyetujui pengembalian fisik barang. Pembeli diberikan SLA 4 hari untuk mengirim paket retur dan memasukkan nomor resi. Catatan penjual: ${notes || "-"}`,
                        source: "SELLER",
                        occurredAt: new Date(),
                    }).catch(() => { });
                }
                return res.json({
                    success: true,
                    message: "Pengembalian barang disetujui. Menunggu pembeli mengirimkan barang retur dan menginput nomor resi (SLA 4x24 jam).",
                    data: {
                        suborderId: suborder.id,
                        returnStatus: "WAITING_RETURN_SHIPPING",
                        returnSlaDeadline: buyerDeadline,
                    },
                });
            }
            else {
                // REFUND_ONLY -> Directly REFUNDED
                const refundAmount = Number(suborder.returnRequestedAmount) > 0
                    ? Number(suborder.returnRequestedAmount)
                    : Number(suborder.totalAmount);
                await suborder.update({
                    returnStatus: "REFUNDED",
                    returnApprovedRefundAmount: refundAmount,
                    returnRefundTransferredAt: new Date(),
                    returnSellerNotes: notes,
                    returnSellerRespondedAt: new Date(),
                    returnSlaStage: null,
                    returnSlaDeadline: null,
                });
                if (shipment) {
                    await TrackingEvent.create({
                        shipmentId: shipment.id,
                        eventType: "REFUNDED",
                        eventLabel: "Pengembalian Dana Penuh Disetujui Penjual",
                        eventDescription: `Penjual menyetujui refund dana penuh sebesar Rp ${refundAmount.toLocaleString("id-ID")}. Catatan: ${notes || "-"}`,
                        source: "SELLER",
                        occurredAt: new Date(),
                    }).catch(() => { });
                }
                return res.json({
                    success: true,
                    message: "Pengembalian dana penuh berhasil disetujui. Dana transaksi dikembalikan ke pembeli.",
                    data: {
                        suborderId: suborder.id,
                        returnStatus: "REFUNDED",
                        returnApprovedRefundAmount: refundAmount,
                    },
                });
            }
        }
        else if (normalizedAction === "OFFER_PARTIAL") {
            const parsedOffer = Number(sellerOfferAmount);
            const suborderTotal = Number(suborder.totalAmount || 0);
            if (!Number.isFinite(parsedOffer) || parsedOffer <= 0 || parsedOffer > suborderTotal) {
                return res.status(400).json({
                    success: false,
                    message: `Nominal penawaran refund sebagian harus valid (antara Rp 1 hingga Rp ${suborderTotal.toLocaleString("id-ID")}).`,
                });
            }
            const buyerDeadline = new Date(Date.now() + 48 * 3600 * 1000); // 2x24 jam buyer review
            await suborder.update({
                returnStatus: "SELLER_OFFERED_PARTIAL",
                returnSellerOfferAmount: parsedOffer,
                returnSellerNotes: notes,
                returnSellerRespondedAt: new Date(),
                returnSlaStage: "BUYER_OFFER_REVIEW",
                returnSlaDeadline: buyerDeadline,
            });
            if (shipment) {
                await TrackingEvent.create({
                    shipmentId: shipment.id,
                    eventType: "SELLER_OFFERED_PARTIAL",
                    eventLabel: "Penjual Menawarkan Refund Sebagian (Solusi Negosiasi)",
                    eventDescription: `Penjual menawarkan kompensasi refund sebagian sebesar Rp ${parsedOffer.toLocaleString("id-ID")} tanpa retur barang fisik. Catatan: ${notes || "-"}. Menunggu persetujuan pembeli (SLA 2x24 Jam).`,
                    source: "SELLER",
                    occurredAt: new Date(),
                }).catch(() => { });
            }
            return res.json({
                success: true,
                message: `Penawaran refund sebagian sebesar Rp ${parsedOffer.toLocaleString("id-ID")} berhasil diajukan ke pembeli (SLA respon: 2x24 jam).`,
                data: {
                    suborderId: suborder.id,
                    returnStatus: "SELLER_OFFERED_PARTIAL",
                    returnSellerOfferAmount: parsedOffer,
                    returnSlaDeadline: buyerDeadline,
                },
            });
        }
        else {
            // DISPUTE
            if (notes.length < 5) {
                return res.status(400).json({
                    success: false,
                    message: "Harap sertakan alasan sanggahan atau bukti minimal 5 karakter sebelum mengajukan banding ke Admin.",
                });
            }
            const sellerEvList = Array.isArray(sellerEvidence)
                ? sellerEvidence.map((it) => String(it).trim()).filter(Boolean)
                : sellerEvidence
                    ? [String(sellerEvidence).trim()]
                    : [];
            const adminDeadline = new Date(Date.now() + 72 * 3600 * 1000);
            await suborder.update({
                returnStatus: "RETURN_DISPUTED",
                returnSellerNotes: notes,
                returnSellerEvidence: sellerEvList,
                returnSellerRespondedAt: new Date(),
                returnSlaStage: "ADMIN_DISPUTE",
                returnSlaDeadline: adminDeadline,
            });
            if (shipment) {
                await TrackingEvent.create({
                    shipmentId: shipment.id,
                    eventType: "RETURN_DISPUTED",
                    eventLabel: "Penjual Mengajukan Banding ke Admin Platform",
                    eventDescription: `Penjual menyanggah pengembalian dan melampirkan berkas tandingan ke Mediasi Admin TP Preneurs. Alasan sanggahan: ${notes || "-"}`,
                    source: "SELLER",
                    occurredAt: new Date(),
                }).catch(() => { });
            }
            return res.json({
                success: true,
                message: "Sanggahan/banding berhasil diajukan ke Admin Platform TP Preneurs untuk proses mediasi sengketa.",
                data: {
                    suborderId: suborder.id,
                    returnStatus: "RETURN_DISPUTED",
                    returnSellerNotes: notes,
                    returnSellerEvidence: sellerEvList,
                    returnSlaDeadline: adminDeadline,
                },
            });
        }
    }
    catch (error) {
        console.error("[seller/orders:return-response] error", error);
        return res.status(500).json({
            success: false,
            message: "Gagal memproses tanggapan pengembalian barang & dana.",
        });
    }
};
const handleReturnInspect = async (req, res) => {
    try {
        const storeId = Number(req.params.storeId);
        const whereCondition = await buildSuborderLookupWhere(storeId, req.params.suborderId);
        if (!whereCondition) {
            return res.status(400).json({ success: false, message: "Invalid suborder id." });
        }
        const suborder = await Suborder.findOne({ where: whereCondition });
        if (!suborder) {
            return res.status(404).json({ success: false, message: "Suborder not found." });
        }
        const currentReturnStatus = String(suborder.returnStatus || "NONE").toUpperCase();
        if (currentReturnStatus !== "RETURN_IN_TRANSIT") {
            return res.status(400).json({
                success: false,
                message: `Inspeksi fisik barang retur hanya dapat dilakukan saat status 'Barang Retur Sedang Dikirim' (Status saat ini: ${currentReturnStatus}).`,
            });
        }
        const { action, sellerNotes, sellerEvidence } = req.body || {};
        const normalizedAction = String(action || "").toUpperCase().trim();
        if (!["CONFIRM_GOOD", "DISPUTE_DAMAGED"].includes(normalizedAction)) {
            return res.status(400).json({
                success: false,
                message: "Pilih 'CONFIRM_GOOD' jika barang sesuai atau 'DISPUTE_DAMAGED' jika barang rusak/salah/kurang.",
            });
        }
        const shipment = await Shipment.findOne({ where: { suborderId: suborder.id } });
        const notes = String(sellerNotes || "").trim();
        if (normalizedAction === "CONFIRM_GOOD") {
            const refundAmount = Number(suborder.returnRequestedAmount) > 0
                ? Number(suborder.returnRequestedAmount)
                : Number(suborder.totalAmount);
            await suborder.update({
                returnStatus: "REFUNDED",
                returnReceivedBySellerAt: new Date(),
                returnApprovedRefundAmount: refundAmount,
                returnRefundTransferredAt: new Date(),
                returnSellerNotes: notes
                    ? `${suborder.returnSellerNotes ? suborder.returnSellerNotes + " | " : ""}[Cek Fisik OK]: ${notes}`
                    : suborder.returnSellerNotes,
                returnSlaStage: null,
                returnSlaDeadline: null,
            });
            if (shipment) {
                await TrackingEvent.create({
                    shipmentId: shipment.id,
                    eventType: "REFUNDED",
                    eventLabel: "Penjual Mengonfirmasi Barang Retur Diterima Sesuai",
                    eventDescription: `Barang retur telah diperiksa dan dikonfirmasi dalam kondisi baik oleh penjual. Pengembalian dana penuh sebesar Rp ${refundAmount.toLocaleString("id-ID")} diselesaikan sistem ke rekening pembeli.`,
                    source: "SELLER",
                    occurredAt: new Date(),
                }).catch(() => { });
            }
            return res.json({
                success: true,
                message: "Penerimaan barang retur dikonfirmasi. Pengembalian dana pembeli berhasil diselesaikan.",
                data: {
                    suborderId: suborder.id,
                    returnStatus: "REFUNDED",
                    returnApprovedRefundAmount: refundAmount,
                },
            });
        }
        else {
            // DISPUTE_DAMAGED
            if (notes.length < 5) {
                return res.status(400).json({
                    success: false,
                    message: "Harap jelaskan kendala kondisi fisik barang retur minimal 5 karakter.",
                });
            }
            const sellerEvList = Array.isArray(sellerEvidence)
                ? sellerEvidence.map((it) => String(it).trim()).filter(Boolean)
                : sellerEvidence
                    ? [String(sellerEvidence).trim()]
                    : [];
            const adminDeadline = new Date(Date.now() + 72 * 3600 * 1000);
            await suborder.update({
                returnStatus: "RETURN_DISPUTED",
                returnReceivedBySellerAt: new Date(),
                returnSellerNotes: notes
                    ? `${suborder.returnSellerNotes ? suborder.returnSellerNotes + " | " : ""}[Banding Fisik Rusak]: ${notes}`
                    : suborder.returnSellerNotes,
                returnSellerEvidence: sellerEvList,
                returnSlaStage: "ADMIN_DISPUTE",
                returnSlaDeadline: adminDeadline,
            });
            if (shipment) {
                await TrackingEvent.create({
                    shipmentId: shipment.id,
                    eventType: "RETURN_DISPUTED",
                    eventLabel: "Penjual Mengajukan Banding: Barang Retur Rusak / Tidak Sesuai",
                    eventDescription: `Penjual menyatakan barang retur yang diterima bermasalah/rusak/berbeda dan meneruskan bukti unboxing ke Mediasi Admin TP Preneurs. Catatan: ${notes || "-"}`,
                    source: "SELLER",
                    occurredAt: new Date(),
                }).catch(() => { });
            }
            return res.json({
                success: true,
                message: "Banding kondisi barang retur berhasil diajukan ke Admin Platform TP Preneurs.",
                data: {
                    suborderId: suborder.id,
                    returnStatus: "RETURN_DISPUTED",
                    returnSlaDeadline: adminDeadline,
                },
            });
        }
    }
    catch (error) {
        console.error("[seller/orders:return-inspect] error", error);
        return res.status(500).json({
            success: false,
            message: "Gagal memproses inspeksi fisik pengembalian.",
        });
    }
};
router.post("/stores/:storeId/suborders/:suborderId/return-response", requireSellerStoreAccess(["ORDER_VIEW", "ORDER_FULFILLMENT_MANAGE"]), handleReturnResponse);
router.post("/stores/:storeId/orders/:suborderId/return-response", requireSellerStoreAccess(["ORDER_VIEW", "ORDER_FULFILLMENT_MANAGE"]), handleReturnResponse);
router.post("/stores/:storeId/suborders/:suborderId/return-inspect", requireSellerStoreAccess(["ORDER_VIEW", "ORDER_FULFILLMENT_MANAGE"]), handleReturnInspect);
router.post("/stores/:storeId/orders/:suborderId/return-inspect", requireSellerStoreAccess(["ORDER_VIEW", "ORDER_FULFILLMENT_MANAGE"]), handleReturnInspect);
export default router;
