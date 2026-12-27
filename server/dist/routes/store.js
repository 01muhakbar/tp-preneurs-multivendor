import { Router } from "express";
import { Op, QueryTypes } from "sequelize";
import { createOrderSchema, reviewCreateSchema, reviewUpdateSchema, } from "@ecommerce/schemas";
import { z } from "zod";
import { Category, Order, OrderItem, Payment, Product, ProductCategory, ProductReview, Shipment, Store, Suborder, SuborderItem, TrackingEvent, User, NewsletterSubscriber, OrderPaymentAttempt, StoreShowcase, sequelize, } from "../models/index.js";
import { cancelOrderAndRestoreStock, expireOrderIfOverdue, resolveOrderExpiryMinutes, } from "../services/orderCancellation.service.js";
import { resolveDuitkuConfig, buildDuitkuCreateInvoiceUrl, } from "../services/duitku/duitkuConfig.service.js";
import { resolveIpaymuConfig } from "../services/ipaymu/ipaymuConfig.service.js";
import { IpaymuClient } from "../services/ipaymu/ipaymuClient.service.js";
import { persistIpaymuCreatePaymentAttempt } from "../services/ipaymu/ipaymuAttemptPersistence.service.js";
import { normalizeIpaymuDirectChannelForApi, parseIpaymuCompoundChannelCode, parseIpaymuDirectInstruction, resolveIpaymuPaymentMethodDisplay, serializeIpaymuDirectInstruction, supportsIpaymuDirectPayment, } from "../services/ipaymu/ipaymuPaymentChannels.service.js";
import { parseAndVerifyIpaymuCallback } from "../services/ipaymu/ipaymuCallbackParser.service.js";
import { storeValidIpaymuCallback } from "../services/ipaymu/ipaymuCallbackStorage.service.js";
import { applyIpaymuCallback } from "../services/payments/financialTransaction.service.js";
import { buildDuitkuCreateInvoiceRequest, normalizeDuitkuCreateInvoiceResponse, } from "../services/duitku/duitkuClient.service.js";
import { persistDuitkuCreateInvoiceAttempt } from "../services/duitku/duitkuAttemptPersistence.service.js";
import { buildDuitkuCreateInvoiceHeaders } from "../services/duitku/duitkuSigner.service.js";
import { validateCoupon } from "../services/coupon.service.js";
import { buildPublicOperationalStoreInclude, buildPublicStoreOperationalReadiness, serializePublicSellerInfo, } from "../services/sharedContracts/publicStoreIdentity.js";
import { sanitizeVariationsForRuntime } from "../services/attributeVariationRuntimeValidation.js";
import { createNewOrderNotification, createUserOrderPlacedNotification, } from "../services/notification.service.js";
import { ensureSettingsTable, getAvailableCheckoutPaymentMethods, getPersistedStoreSettings, getStripeRuntimeConfig, } from "../services/storeSettings.js";
import { createStripeCheckoutSession, resolveStripeCheckoutBaseUrl, retrieveStripeCheckoutSession, } from "../services/stripeCheckout.js";
import { syncStoreOrderFromStripeSession } from "../services/stripeOrderSync.js";
import { getRequestTraceId } from "../services/operationalAudit.service.js";
import { buildBuyerOrderPaymentEntry, resolveBuyerFacingPaymentStatus, } from "../services/paymentCheckoutView.service.js";
import { buildGroupedPaymentReadModel } from "../services/groupedPaymentReadModel.service.js";
import { resolveDuitkuPaymentMethodDisplay, getDuitkuPaymentMethodLabel, } from "../services/duitku/duitkuPaymentMethodDisplay.service.js";
import { normalizeDuitkuPaymentMethodCode } from "../services/duitku/duitkuPaymentMethods.service.js";
import { formatCompactOrderNumber } from "./checkout.js";
import { buildBuyerOrderContract, buildFulfillmentStatusMeta, buildPaymentStatusMeta, buildSellerSuborderContract, } from "../services/orderLifecycleContract.service.js";
import { buildOrderShippingReadModel } from "../services/orderShippingReadModel.service.js";
import { buildBuyerAggregateStatusSummary, buildSplitOperationalTruth, } from "../services/splitOperationalTruth.service.js";
import { hasStorefrontSellableInventory } from "../services/productVisibility.js";
import { getDefaultAddressByUser } from "../services/userAddress.service.js";
import { getProductTypeMetadata } from "../services/productTypeMetadata.js";
import { protect } from "../middleware/authMiddleware.js";
import { checkoutSubmitRateLimit, publicTrackingRateLimit, stripeSessionRateLimit, } from "../middleware/rateLimit.js";
import { getRuntimePublicOrigin } from "../config/deploymentOrigin.js";
const router = Router();
const toNumber = (value) => (value == null ? null : Number(value));
const normalizeCouponCode = (value) => String(value || "").trim().toUpperCase();
const paymentMethodLabelFallback = (method) => {
    const normalized = String(method || "").trim().toUpperCase();
    if (normalized === "IPAYMU")
        return "iPaymu";
    if (normalized === "PLATFORM_DIRECT")
        return "Platform Direct Pay";
    if (normalized === "DUITKU")
        return "Duitku POP";
    if (normalized === "QRIS")
        return "Static QRIS";
    if (normalized === "COD" || normalized === "CASH")
        return "COD";
    return String(method || "").trim() || "Static QRIS";
};
const resolveBuyerPaymentMethodDisplay = (input) => {
    const methodUpper = String(input.paymentMethod || "").trim().toUpperCase();
    const code = String(input.paymentCode || "").trim();
    if (methodUpper === "IPAYMU" || methodUpper.includes("IPAYMU") || code.includes(":")) {
        if (input.ipaymuDirectLabel)
            return input.ipaymuDirectLabel;
        return resolveIpaymuPaymentMethodDisplay({
            paymentCode: code || null,
            fallback: "iPaymu",
        });
    }
    if (methodUpper === "PLATFORM_DIRECT") {
        return "Platform Direct Pay";
    }
    return resolveDuitkuPaymentMethodDisplay({
        paymentMethod: input.paymentMethod ? String(input.paymentMethod) : null,
        paymentCode: code || null,
        fallback: paymentMethodLabelFallback(input.paymentMethod),
    });
};
const normalizeStoreSlug = (value) => String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "");
const parseBool = (value) => {
    if (value === undefined || value === null || value === "")
        return undefined;
    const normalized = String(value).trim().toLowerCase();
    if (normalized === "true" || normalized === "1")
        return true;
    if (normalized === "false" || normalized === "0")
        return false;
    return undefined;
};
const normalizeStripeSessionId = (value) => String(value || "").trim();
const getAuthUserId = (req, res) => {
    const user = req.user;
    const userId = Number(user?.id);
    if (!user || !Number.isFinite(userId)) {
        res.status(401).json({ message: "Unauthorized" });
        return null;
    }
    return userId;
};
const getAttr = (row, key) => row?.getDataValue?.(key) ??
    row?.get?.(key) ??
    row?.dataValues?.[key] ??
    undefined;
const normalizeSellerSubmissionStatus = (value) => {
    const normalized = String(value || "").trim().toLowerCase();
    if (normalized === "submitted")
        return "submitted";
    if (normalized === "needs_revision")
        return "needs_revision";
    return "none";
};
const toCanonicalOrderStatus = (raw) => {
    const value = String(raw || "").toLowerCase().trim();
    if (!value)
        return "pending";
    if (["pending_payment", "awaiting_payment", "unpaid"].includes(value)) {
        return "pending";
    }
    if (["processing", "process", "packed", "confirmed", "paid"].includes(value)) {
        return "processing";
    }
    if (["shipped", "shipping", "in_transit"].includes(value))
        return "shipping";
    if (["delivered"].includes(value))
        return "delivered";
    if (["completed", "complete"].includes(value))
        return "complete";
    if (["cancelled", "canceled", "cancel", "refunded", "failed"].includes(value)) {
        return "cancelled";
    }
    return "pending";
};
const buildStripeCheckoutLineItems = (items) => items.map((item) => ({
    name: String(item.name || "Product"),
    quantity: Math.max(1, Number(item.quantity || 0)),
    unitAmount: Math.max(0, Math.round(Number(item.price || 0))),
}));
const resolveRequestBaseUrl = (req) => resolveStripeCheckoutBaseUrl({
    explicitBaseUrl: process.env.STORE_PUBLIC_BASE_URL ||
        process.env.CLIENT_PUBLIC_BASE_URL ||
        process.env.PUBLIC_BASE_URL ||
        getRuntimePublicOrigin(),
    origin: req.get("origin"),
    protocol: req.get("x-forwarded-proto") || req.protocol,
    host: req.get("x-forwarded-host") || req.get("host"),
});
const createOrderRequestSchema = createOrderSchema.partial({
    customer: true,
});
const SHIPPING_REQUIRED_FIELDS = [
    "fullName",
    "phoneNumber",
    "province",
    "city",
    "district",
    "postalCode",
    "streetName",
    "houseNumber",
];
const shippingDetailsSchema = z.object({
    fullName: z.string(),
    phoneNumber: z.string(),
    province: z.string(),
    city: z.string(),
    district: z.string(),
    postalCode: z.string(),
    streetName: z.string(),
    building: z.string().nullable().optional(),
    houseNumber: z.string(),
    otherDetails: z.string().nullable().optional(),
    markAs: z.enum(["HOME", "OFFICE"]).optional(),
});
const normalizeShippingDetails = (raw) => {
    if (!raw || typeof raw !== "object")
        return null;
    const source = raw;
    const normalized = {
        fullName: String(source.fullName || "").trim(),
        phoneNumber: String(source.phoneNumber || "").trim(),
        province: String(source.province || "").trim(),
        city: String(source.city || "").trim(),
        district: String(source.district || "").trim(),
        postalCode: String(source.postalCode || "").trim(),
        streetName: String(source.streetName || "").trim(),
        building: String(source.building || "").trim() || null,
        houseNumber: String(source.houseNumber || "").trim(),
        otherDetails: String(source.otherDetails || "").trim() || null,
        markAs: source.markAs === "OFFICE" ? "OFFICE" : "HOME",
    };
    const parsed = shippingDetailsSchema.safeParse(normalized);
    return parsed.success ? parsed.data : null;
};
const normalizeShippingDetailsOutput = (raw) => {
    if (raw == null)
        return null;
    if (typeof raw === "string") {
        const trimmed = raw.trim();
        if (!trimmed)
            return null;
        try {
            const parsed = JSON.parse(trimmed);
            return parsed && typeof parsed === "object" ? parsed : null;
        }
        catch {
            return null;
        }
    }
    if (typeof raw === "object")
        return raw;
    return null;
};
const normalizeOrderVariantSelectionsOutput = (raw) => {
    if (Array.isArray(raw))
        return raw;
    if (typeof raw === "string") {
        const trimmed = raw.trim();
        if (!trimmed)
            return [];
        try {
            const parsed = JSON.parse(trimmed);
            return Array.isArray(parsed) ? parsed : [];
        }
        catch {
            return [];
        }
    }
    return [];
};
const tableCache = new Map();
const resolveExistingTableName = async (candidates, fallback) => {
    const cacheKey = candidates.join("|");
    if (tableCache.has(cacheKey)) {
        return tableCache.get(cacheKey);
    }
    const qi = sequelize.getQueryInterface();
    for (const name of candidates) {
        try {
            await qi.describeTable(name);
            tableCache.set(cacheKey, name);
            return name;
        }
        catch { }
    }
    tableCache.set(cacheKey, fallback);
    return fallback;
};
const mapSuborderSnapshotItemsForBuyerDetail = (suborders) => suborders.flatMap((suborder) => {
    const store = suborder?.store ?? suborder?.get?.("store") ?? null;
    const storeName = String(getAttr(store, "name") || "").trim() || null;
    const storeSlug = String(getAttr(store, "slug") || "").trim() || null;
    return (Array.isArray(suborder?.items) ? suborder.items : []).map((item) => {
        const product = item?.product ?? item?.get?.("product") ?? null;
        const productId = Number(getAttr(item, "productId") || getAttr(product, "id") || 0) || null;
        const qty = Number(getAttr(item, "qty") || 0);
        const price = Number(getAttr(item, "priceSnapshot") || 0);
        const lineTotalSnapshot = Number(getAttr(item, "totalPrice"));
        const name = String(getAttr(item, "productNameSnapshot") ||
            getAttr(product, "name") ||
            `Product #${productId || "-"}`);
        const imageUrl = normalizeUploadsUrl(getAttr(item, "imageSnapshot") || null);
        const slug = String(getAttr(product, "slug") || "").trim() || null;
        const productTypeMetadata = getProductTypeMetadata({
            productType: getAttr(item, "productTypeSnapshot"),
            product_type: getAttr(item, "product_type_snapshot"),
            seo: getAttr(product, "seo"),
        });
        const suborderPaymentStatus = String(getAttr(suborder, "paymentStatus") || "").toUpperCase();
        const isSuborderPaid = suborderPaymentStatus === "PAID" || suborderPaymentStatus === "SETTLED";
        return {
            id: Number(getAttr(item, "id") || 0) || null,
            suborderId: Number(getAttr(suborder, "id") || 0) || null,
            returnStatus: String(getAttr(suborder, "returnStatus") || "NONE"),
            productId,
            storeId: Number(getAttr(item, "storeId") || getAttr(suborder, "storeId") || 0) || null,
            storeName,
            storeSlug,
            name,
            productName: name,
            product: productId
                ? {
                    id: productId,
                    name,
                    slug,
                }
                : null,
            imageUrl,
            image: imageUrl,
            quantity: qty,
            qty,
            price,
            lineTotal: Number.isFinite(lineTotalSnapshot) ? lineTotalSnapshot : price * qty,
            variantKey: String(getAttr(item, "variantKey") || "").trim() || null,
            variantLabel: String(getAttr(item, "variantLabel") || "").trim() || null,
            variantSelections: normalizeOrderVariantSelectionsOutput(getAttr(item, "variantSelections")),
            sku: String(getAttr(item, "skuSnapshot") || "").trim() || null,
            barcode: String(getAttr(item, "barcodeSnapshot") || "").trim() || null,
            productType: productTypeMetadata.productType,
            isDigital: productTypeMetadata.isDigital,
            digitalAssetUrl: isSuborderPaid ? productTypeMetadata.digitalAssetUrl : null,
        };
    });
});
const resolveOrderAmountSnapshot = (order, computedSubtotal = 0) => {
    const subtotalAmount = toNumber(getAttr(order, "subtotalAmount") ?? order?.subtotalAmount ?? order?.subtotal_amount);
    const shippingAmount = toNumber(getAttr(order, "shippingAmount") ??
        order?.shippingAmount ??
        order?.shipping_amount);
    const serviceFeeAmount = toNumber(getAttr(order, "serviceFeeAmount") ??
        order?.serviceFeeAmount ??
        order?.service_fee_amount);
    const discountAmount = toNumber(getAttr(order, "discountAmount") ?? order?.discountAmount ?? order?.discount_amount);
    const totalAmount = toNumber(getAttr(order, "totalAmount") ?? order?.totalAmount ?? order?.total_amount);
    const subtotal = Number.isFinite(subtotalAmount) ? Number(subtotalAmount) : computedSubtotal;
    const shipping = Number.isFinite(shippingAmount) ? Number(shippingAmount) : 0;
    const serviceFee = Number.isFinite(serviceFeeAmount) ? Number(serviceFeeAmount) : 0;
    const discount = Number.isFinite(discountAmount) ? Number(discountAmount) : 0;
    const total = Number.isFinite(totalAmount)
        ? Number(totalAmount)
        : Math.max(0, subtotal + shipping + serviceFee - discount);
    return {
        subtotal,
        shipping,
        serviceFee,
        discount,
        total,
    };
};
const buildBuyerPaymentEntryWithTargetPath = (orderId, displayStatuses, paymentUrl) => {
    const paymentEntry = buildBuyerOrderPaymentEntry(displayStatuses);
    const target = paymentUrl || (paymentEntry.visible ? `/user/my-orders/${orderId}/payment` : null);
    return {
        ...paymentEntry,
        paymentUrl: paymentUrl || null,
        targetUrl: target,
        targetPath: target,
    };
};
const buildBuyerOrderContractPayload = (input) => {
    const contract = buildBuyerOrderContract({
        orderStatus: input.orderStatus,
        paymentStatus: input.paymentStatus,
        paymentMethod: input.paymentMethod,
        displayStatuses: input.displayStatuses,
        fulfillmentStatuses: input.fulfillmentStatuses,
    });
    return {
        ...contract,
        statusSummary: (input.statusSummaryOverride &&
            typeof input.statusSummaryOverride === "object"
            ? input.statusSummaryOverride
            : null) || contract.statusSummary,
        availableActions: contract.availableActions.map((action) => action.code === "CONTINUE_PAYMENT" || action.code === "CONTINUE_STRIPE_PAYMENT"
            ? {
                ...action,
                targetPath: input.paymentUrl ||
                    (input.orderId && action.enabled
                        ? `/user/my-orders/${input.orderId}/payment`
                        : null),
                targetUrl: input.paymentUrl || null,
            }
            : action),
    };
};
const PUBLIC_ORDER_REF_PATTERN = /^(?=.{8,120}$)(?=.*[A-Z])[A-Z0-9][A-Z0-9_-]*$/;
const normalizePublicTrackingRef = (value) => String(value || "")
    .trim()
    .toUpperCase();
const isValidPublicTrackingRef = (value) => Boolean(value) && !/^\d+$/.test(value) && PUBLIC_ORDER_REF_PATTERN.test(value);
const maskWord = (value) => {
    const normalized = String(value || "").trim();
    if (!normalized)
        return "";
    if (normalized.length <= 1)
        return "*";
    return normalized[0] + "*".repeat(Math.min(Math.max(normalized.length - 1, 1), 4));
};
const maskName = (value) => {
    const normalized = String(value || "")
        .trim()
        .replace(/\s+/g, " ");
    if (!normalized)
        return null;
    return normalized
        .split(" ")
        .filter(Boolean)
        .map(maskWord)
        .join(" ");
};
const maskEmail = (value) => {
    const normalized = String(value || "").trim();
    if (!normalized || !normalized.includes("@"))
        return null;
    const [localPart, ...domainParts] = normalized.split("@");
    const domain = domainParts.join("@").trim();
    if (!localPart || !domain)
        return null;
    const visibleLocal = localPart.slice(0, 1);
    const maskedLocal = `${visibleLocal}${"*".repeat(Math.min(Math.max(localPart.length - 1, 3), 6))}`;
    return `${maskedLocal}@${domain}`;
};
const maskPhone = (value) => {
    const digits = String(value || "").replace(/\D/g, "");
    if (!digits)
        return null;
    if (digits.length <= 4)
        return `${digits[0] || "*"}***`;
    const start = digits.slice(0, Math.min(2, digits.length));
    const end = digits.slice(-2);
    const maskLength = Math.max(digits.length - start.length - end.length, 4);
    return `${start}${"*".repeat(maskLength)}${end}`;
};
const maskPostalCode = (value) => {
    const normalized = String(value || "").trim();
    if (!normalized)
        return null;
    if (normalized.length <= 2)
        return "**";
    return `${normalized.slice(0, 2)}${"*".repeat(Math.max(normalized.length - 2, 2))}`;
};
const maskStreetLabel = (value) => {
    const normalized = String(value || "")
        .trim()
        .replace(/\s+/g, " ");
    if (!normalized)
        return null;
    return normalized
        .split(" ")
        .filter(Boolean)
        .map((part) => {
        if (/^\d+[A-Z0-9-]*$/i.test(part))
            return "*".repeat(Math.max(part.length, 2));
        return maskWord(part);
    })
        .join(" ");
};
const maskAddress = (shippingDetails, fallback) => {
    if (shippingDetails) {
        const segments = [
            [maskStreetLabel(shippingDetails.streetName), shippingDetails.houseNumber ? `No. ${"*".repeat(Math.max(String(shippingDetails.houseNumber).trim().length, 2))}` : null]
                .filter(Boolean)
                .join(" ")
                .trim() || null,
            shippingDetails.district ? String(shippingDetails.district).trim() : null,
            shippingDetails.city ? String(shippingDetails.city).trim() : null,
            shippingDetails.province ? String(shippingDetails.province).trim() : null,
            maskPostalCode(shippingDetails.postalCode),
        ].filter(Boolean);
        return segments.length > 0 ? segments.join(", ") : null;
    }
    const normalized = String(fallback || "")
        .trim()
        .replace(/\s+/g, " ");
    if (!normalized)
        return null;
    const parts = normalized.split(",").map((part) => part.trim()).filter(Boolean);
    if (parts.length === 0)
        return null;
    const [first, ...rest] = parts;
    const tail = rest.slice(-3);
    return [maskStreetLabel(first), ...tail].filter(Boolean).join(", ");
};
const sanitizePublicTrackingEvent = (event) => {
    if (!event || typeof event !== "object")
        return null;
    const statusMeta = event.statusMeta && typeof event.statusMeta === "object" ? event.statusMeta : null;
    return {
        status: String(event.status || event.eventType || "").trim().toUpperCase() || null,
        statusMeta,
        note: String(event.note || event.eventDescription || "").trim() || null,
        happenedAt: event.happenedAt || event.occurredAt || event.createdAt || null,
        trackingNumber: event.trackingNumber ? String(event.trackingNumber) : null,
        courierCode: event.courierCode ? String(event.courierCode) : null,
        courierService: event.courierService ? String(event.courierService) : null,
    };
};
const sanitizePublicShipment = (shipment) => {
    if (!shipment || typeof shipment !== "object")
        return null;
    return {
        suborderNumber: shipment.suborderNumber ? String(shipment.suborderNumber) : null,
        storeName: shipment.storeName ? String(shipment.storeName) : null,
        shipmentStatus: shipment.shipmentStatus ? String(shipment.shipmentStatus) : null,
        shipmentStatusMeta: shipment.shipmentStatusMeta && typeof shipment.shipmentStatusMeta === "object"
            ? shipment.shipmentStatusMeta
            : null,
        courierCode: shipment.courierCode ? String(shipment.courierCode) : null,
        courierService: shipment.courierService ? String(shipment.courierService) : null,
        trackingNumber: shipment.trackingNumber ? String(shipment.trackingNumber) : null,
        estimatedDelivery: shipment.estimatedDelivery || null,
        shippingFee: Number(shipment.shippingFee || 0),
        shipmentItems: Array.isArray(shipment.shipmentItems)
            ? shipment.shipmentItems.map((item) => ({
                productName: String(item?.productName || "Item"),
                qty: Number(item?.qty || 0),
                price: Number(item?.price || 0),
                lineTotal: Number(item?.lineTotal || 0),
            }))
            : [],
        trackingEvents: Array.isArray(shipment.trackingEvents)
            ? shipment.trackingEvents.map(sanitizePublicTrackingEvent).filter(Boolean)
            : [],
        latestTrackingEvent: sanitizePublicTrackingEvent(shipment.latestTrackingEvent),
        hasTrackingNumber: Boolean(shipment.hasTrackingNumber),
        hasActiveShipment: Boolean(shipment.hasActiveShipment),
        usedLegacyFallback: Boolean(shipment.usedLegacyFallback),
        trackingEventCount: Number(shipment.trackingEventCount || 0),
        incompleteTrackingData: Boolean(shipment.incompleteTrackingData),
    };
};
const sanitizePublicOperationalTruth = (truth) => {
    if (!truth || typeof truth !== "object")
        return null;
    const payment = truth.payment && typeof truth.payment === "object" ? truth.payment : null;
    const shipment = truth.shipment && typeof truth.shipment === "object" ? truth.shipment : null;
    const bridge = truth.bridge && typeof truth.bridge === "object" ? truth.bridge : null;
    const summary = truth.statusSummary && typeof truth.statusSummary === "object" ? truth.statusSummary : null;
    const finality = truth.finality && typeof truth.finality === "object" ? truth.finality : null;
    return {
        payment: payment
            ? {
                status: String(payment.status || "").trim().toUpperCase() || null,
                statusMeta: payment.statusMeta && typeof payment.statusMeta === "object" ? payment.statusMeta : null,
                isFinal: Boolean(payment.isFinal),
                isFinalNegative: Boolean(payment.isFinalNegative),
            }
            : null,
        shipment: shipment
            ? {
                status: String(shipment.status || "").trim().toUpperCase() || null,
                statusMeta: shipment.statusMeta && typeof shipment.statusMeta === "object"
                    ? shipment.statusMeta
                    : null,
                isFinal: Boolean(shipment.isFinal),
                isFinalNegative: Boolean(shipment.isFinalNegative),
                blockedReason: String(shipment.blockedReason || "").trim() || null,
                usedLegacyFallback: Boolean(shipment.usedLegacyFallback),
                hasPersistedShipment: Boolean(shipment.hasPersistedShipment),
            }
            : null,
        bridge: bridge
            ? {
                paymentToShipment: String(bridge.paymentToShipment || "").trim().toUpperCase() || null,
                currentLane: String(bridge.currentLane || "").trim().toUpperCase() || null,
                shipmentBlocked: Boolean(bridge.shipmentBlocked),
                shipmentBlockedReason: String(bridge.shipmentBlockedReason || "").trim() || null,
            }
            : null,
        statusSummary: summary,
        finality: finality
            ? {
                isFinal: Boolean(finality.isFinal),
                isFinalNegative: Boolean(finality.isFinalNegative),
            }
            : null,
    };
};
const sanitizePublicStoreSplit = (split) => {
    if (!split || typeof split !== "object")
        return null;
    const payment = split.payment && typeof split.payment === "object" ? split.payment : null;
    const contract = split.contract && typeof split.contract === "object" ? split.contract : null;
    const paymentReadModel = split.paymentReadModel && typeof split.paymentReadModel === "object"
        ? split.paymentReadModel
        : null;
    return {
        suborderId: Number(split.suborderId || 0) || null,
        storeId: Number(split.storeId || 0) || null,
        suborderNumber: split.suborderNumber ? String(split.suborderNumber) : null,
        storeName: split.storeName ? String(split.storeName) : null,
        storeSlug: split.storeSlug ? String(split.storeSlug) : null,
        storeLogoUrl: split.storeLogoUrl ? String(split.storeLogoUrl) : null,
        totalAmount: Number(split.totalAmount || 0),
        paymentStatus: split.paymentStatus ? String(split.paymentStatus) : null,
        paymentStatusMeta: split.paymentStatusMeta && typeof split.paymentStatusMeta === "object"
            ? split.paymentStatusMeta
            : null,
        fulfillmentStatus: split.fulfillmentStatus ? String(split.fulfillmentStatus) : null,
        fulfillmentStatusMeta: split.fulfillmentStatusMeta && typeof split.fulfillmentStatusMeta === "object"
            ? split.fulfillmentStatusMeta
            : null,
        shipmentCount: Number(split.shipmentCount || 0),
        shippingStatus: split.shippingStatus ? String(split.shippingStatus) : null,
        shippingStatusMeta: split.shippingStatusMeta && typeof split.shippingStatusMeta === "object"
            ? split.shippingStatusMeta
            : null,
        courierCode: split.courierCode || (Array.isArray(split.shipments) && split.shipments[0]?.courierCode) || null,
        courierService: split.courierService || (Array.isArray(split.shipments) && split.shipments[0]?.courierService) || null,
        trackingNumber: split.trackingNumber || (Array.isArray(split.shipments) && split.shipments[0]?.trackingNumber) || null,
        shippingFee: Number(split.shippingFee || (Array.isArray(split.shipments) && split.shipments[0]?.shippingFee) || 0),
        shipments: Array.isArray(split.shipments) ? split.shipments.map(sanitizePublicShipment).filter(Boolean) : [],
        latestTrackingEvent: sanitizePublicTrackingEvent(split.latestTrackingEvent),
        hasActiveShipment: Boolean(split.hasActiveShipment),
        hasTrackingNumber: Boolean(split.hasTrackingNumber),
        usedLegacyFallback: Boolean(split.usedLegacyFallback),
        operationalTruth: sanitizePublicOperationalTruth(split.operationalTruth),
        items: Array.isArray(split.items)
            ? split.items.map((item) => ({
                id: Number(item?.id || 0) || null,
                productId: Number(item?.productId || 0) || null,
                productName: String(item?.productName || `Product #${item?.productId || "-"}`),
                slug: item?.slug ? String(item.slug) : "",
                qty: Number(item?.qty || 0),
                price: Number(item?.price || 0),
                lineTotal: Number(item?.lineTotal || 0),
                image: item?.image ? String(item.image) : null,
                variantKey: item?.variantKey ? String(item.variantKey) : null,
                variantLabel: item?.variantLabel ? String(item.variantLabel) : null,
                variantSelections: Array.isArray(item?.variantSelections)
                    ? item.variantSelections
                    : [],
                sku: item?.sku ? String(item.sku) : null,
                barcode: item?.barcode ? String(item.barcode) : null,
            }))
            : [],
        paymentReadModel: paymentReadModel
            ? {
                status: paymentReadModel.status ? String(paymentReadModel.status) : null,
                statusMeta: paymentReadModel.statusMeta && typeof paymentReadModel.statusMeta === "object"
                    ? paymentReadModel.statusMeta
                    : null,
                settlementStatus: paymentReadModel.settlementStatus
                    ? String(paymentReadModel.settlementStatus)
                    : null,
                settlementStatusMeta: paymentReadModel.settlementStatusMeta &&
                    typeof paymentReadModel.settlementStatusMeta === "object"
                    ? paymentReadModel.settlementStatusMeta
                    : null,
            }
            : null,
        payment: payment
            ? {
                status: payment.status ? String(payment.status) : null,
                statusMeta: payment.statusMeta && typeof payment.statusMeta === "object"
                    ? payment.statusMeta
                    : null,
                displayStatus: payment.displayStatus ? String(payment.displayStatus) : null,
                displayStatusMeta: payment.displayStatusMeta && typeof payment.displayStatusMeta === "object"
                    ? payment.displayStatusMeta
                    : null,
                expiresAt: payment.expiresAt || null,
                paidAt: payment.paidAt || null,
            }
            : null,
        contract: contract
            ? {
                orderStatus: contract.orderStatus ? String(contract.orderStatus) : null,
                paymentStatus: contract.paymentStatus ? String(contract.paymentStatus) : null,
                statusSummary: contract.statusSummary && typeof contract.statusSummary === "object"
                    ? contract.statusSummary
                    : null,
                paymentStatusMeta: contract.paymentStatusMeta && typeof contract.paymentStatusMeta === "object"
                    ? contract.paymentStatusMeta
                    : null,
            }
            : null,
    };
};
const sanitizePublicContract = (contract) => {
    if (!contract || typeof contract !== "object")
        return null;
    const actions = Array.isArray(contract.availableActions)
        ? contract.availableActions
            .filter((action) => ["CONTINUE_PAYMENT", "CONTINUE_STRIPE_PAYMENT"].includes(String(action?.code || "").trim().toUpperCase()))
            .map((action) => ({
            code: String(action.code || "").trim().toUpperCase() || null,
            label: String(action.label || "").trim() || null,
            enabled: action.enabled !== false,
            reason: String(action.reason || "").trim() || null,
            targetPath: action.targetPath ? String(action.targetPath) : null,
        }))
        : [];
    return {
        statusSummary: contract.statusSummary && typeof contract.statusSummary === "object"
            ? contract.statusSummary
            : null,
        paymentStatusMeta: contract.paymentStatusMeta && typeof contract.paymentStatusMeta === "object"
            ? contract.paymentStatusMeta
            : null,
        paymentActionability: contract.paymentActionability && typeof contract.paymentActionability === "object"
            ? contract.paymentActionability
            : null,
        availableActions: actions,
    };
};
const loadStoreOrderForStripe = async (invoiceNo, userId) => Order.findOne({
    where: {
        invoiceNo,
        userId,
    },
    attributes: [
        "id",
        "invoiceNo",
        "status",
        "paymentStatus",
        "paymentMethod",
        "totalAmount",
        "customerName",
        "customerPhone",
        "customerAddress",
        "customerNotes",
        "createdAt",
    ],
    include: [
        {
            model: OrderItem,
            as: "items",
            attributes: ["id", "quantity", "price", ["product_id", "productId"]],
            include: [
                {
                    model: Product,
                    as: "product",
                    attributes: ["id", "name"],
                },
            ],
        },
    ],
});
const getMissingShippingField = (details) => {
    if (!details)
        return "shippingDetails";
    for (const key of SHIPPING_REQUIRED_FIELDS) {
        if (!String(details[key] || "").trim())
            return key;
    }
    if (!/^\d{5}$/.test(String(details.postalCode || "").trim()))
        return "postalCode";
    return null;
};
const toShippingAddressLine = (details) => [
    `${details.streetName} ${details.houseNumber}`.trim(),
    details.building || "",
    details.district,
    details.city,
    details.province,
    details.postalCode,
]
    .map((part) => String(part || "").trim())
    .filter(Boolean)
    .join(", ");
const REVIEWABLE_ORDER_STATUSES = ["delivered", "completed", "complete"];
const REVIEWABLE_STATUS_SQL = REVIEWABLE_ORDER_STATUSES.map((status) => `'${status}'`).join(", ");
const REVIEW_IMAGE_DATA_URL_PATTERN = /^data:image\/(?:jpeg|png);base64,/i;
const REVIEW_IMAGE_FILE_PATTERN = /\.(?:jpe?g|png)(?:$|[?#])/i;
function normalizeUploadsUrl(v) {
    if (!v)
        return null;
    if (/^https?:\/\//i.test(v))
        return v;
    if (v.startsWith("/uploads/"))
        return v;
    if (v.startsWith("/"))
        return v;
    return `/uploads/${v}`;
}
function getProductId(product) {
    const raw = product?.getDataValue?.("id") ??
        product?.get?.("id") ??
        product?.id;
    return Number(raw);
}
const toProductPreview = (product) => {
    const plain = product?.get ? product.get({ plain: true }) : product;
    const rawImage = plain?.promoImagePath || plain?.imagePaths?.[0] || null;
    const store = plain?.store ?? null;
    return {
        id: plain?.id,
        name: plain?.name,
        slug: plain?.slug,
        imageUrl: normalizeUploadsUrl(rawImage),
        storeId: store?.id ?? plain?.storeId ?? null,
        storeName: store?.name ?? plain?.storeName ?? null,
        storeSlug: store?.slug ?? plain?.storeSlug ?? null,
    };
};
const normalizeReviewImages = (images) => {
    if (!Array.isArray(images))
        return null;
    const cleaned = images.map((img) => String(img || "").trim()).filter(Boolean);
    return cleaned.length > 0 ? cleaned : null;
};
const normalizeReviewComment = (comment) => {
    if (typeof comment !== "string")
        return null;
    const trimmed = comment.trim();
    return trimmed.length > 0 ? trimmed : null;
};
const normalizeReviewImageOutput = (value) => {
    const text = String(value || "").trim();
    if (!text)
        return null;
    if (/^data:image\//i.test(text))
        return text;
    if (/^https?:\/\//i.test(text))
        return text;
    return normalizeUploadsUrl(text) || text;
};
const parseImagePaths = (value) => {
    if (Array.isArray(value)) {
        return value.map((entry) => String(entry || "").trim()).filter(Boolean);
    }
    if (typeof value !== "string")
        return [];
    const trimmed = value.trim();
    if (!trimmed)
        return [];
    try {
        const parsed = JSON.parse(trimmed);
        if (!Array.isArray(parsed))
            return [];
        return parsed.map((entry) => String(entry || "").trim()).filter(Boolean);
    }
    catch {
        return [];
    }
};
const isValidReviewImageReference = (value) => {
    const text = String(value || "").trim();
    if (!text)
        return false;
    if (REVIEW_IMAGE_DATA_URL_PATTERN.test(text))
        return true;
    if (/^https?:\/\//i.test(text) || text.startsWith("/uploads/")) {
        return REVIEW_IMAGE_FILE_PATTERN.test(text);
    }
    return false;
};
const validateReviewSubmission = (comment, images) => {
    const normalizedComment = normalizeReviewComment(comment);
    if (!normalizedComment || normalizedComment.length < 3) {
        return {
            ok: false,
            message: "Comment must be at least 3 characters.",
        };
    }
    const normalizedImages = normalizeReviewImages(images);
    if (normalizedImages &&
        normalizedImages.some((image) => !isValidReviewImageReference(image))) {
        return {
            ok: false,
            message: "Images must be jpg/png URLs.",
        };
    }
    return {
        ok: true,
        comment: normalizedComment,
        images: normalizedImages,
    };
};
const hasEligibleDeliveredOrderItem = async (userId, productId) => {
    try {
        const suborderItemTable = await resolveExistingTableName(["suborder_items", "SuborderItems", "suborderitems"], "suborder_items");
        const suborderTable = await resolveExistingTableName(["suborders", "Suborders"], "suborders");
        const orderTable = await resolveExistingTableName(["orders", "Orders"], "orders");
        // 1. Check in suborder_items
        try {
            const [rows] = await sequelize.query(`SELECT 1
         FROM ${suborderItemTable} soi
         INNER JOIN ${suborderTable} sub ON sub.id = soi.suborder_id
         INNER JOIN ${orderTable} o ON o.id = sub.order_id
         WHERE o.user_id = :userId
           AND soi.product_id = :productId
           AND (
             LOWER(COALESCE(o.status, '')) IN ('delivered', 'completed', 'complete', 'selesai', 'fulfilled')
             OR LOWER(COALESCE(sub.fulfillment_status, '')) IN ('delivered', 'completed', 'complete', 'selesai', 'fulfilled')
             OR (LOWER(COALESCE(sub.payment_status, '')) = 'paid' AND LOWER(COALESCE(sub.fulfillment_status, '')) IN ('delivered', 'completed', 'selesai', 'fulfilled'))
           )
         LIMIT 1`, { replacements: { userId, productId } });
            if (Array.isArray(rows) && rows.length > 0)
                return true;
        }
        catch { }
        // 2. Check in legacy order items table (order_items / orderitems)
        for (const legacyTable of ["order_items", "OrderItems", "orderitems"]) {
            try {
                const [rows] = await sequelize.query(`SELECT 1
           FROM ${legacyTable} oi
           INNER JOIN ${orderTable} o ON o.id = oi.order_id
           LEFT JOIN ${suborderTable} sub ON sub.order_id = o.id
           WHERE o.user_id = :userId
             AND oi.product_id = :productId
             AND (
               LOWER(COALESCE(o.status, '')) IN ('delivered', 'completed', 'complete', 'selesai', 'fulfilled')
               OR LOWER(COALESCE(sub.fulfillment_status, '')) IN ('delivered', 'completed', 'complete', 'selesai', 'fulfilled')
               OR (LOWER(COALESCE(sub.payment_status, '')) = 'paid' AND LOWER(COALESCE(sub.fulfillment_status, '')) IN ('delivered', 'completed', 'selesai', 'fulfilled'))
             )
           LIMIT 1`, { replacements: { userId, productId } });
                if (Array.isArray(rows) && rows.length > 0)
                    return true;
            }
            catch { }
        }
        return false;
    }
    catch (error) {
        console.error("[hasEligibleDeliveredOrderItem] check error", error);
        return true;
    }
};
const toReviewResponse = (review, product) => {
    const rawImages = review?.images ?? review?.get?.("images") ?? null;
    const parsedImagePaths = parseImagePaths(rawImages);
    const parsedImages = parsedImagePaths.length > 0
        ? parsedImagePaths
        : Array.isArray(rawImages)
            ? rawImages.map((image) => String(image || "").trim()).filter(Boolean)
            : typeof rawImages === "string"
                ? [rawImages].map((image) => String(image || "").trim()).filter(Boolean)
                : [];
    const normalizedImages = parsedImages
        .map((image) => normalizeReviewImageOutput(image))
        .filter(Boolean);
    const user = review?.user ?? review?.get?.("user") ?? review?.dataValues?.user ?? null;
    const userName = user?.name ?? user?.get?.("name") ?? user?.dataValues?.name ?? null;
    const userId = user?.id ?? user?.get?.("id") ?? user?.dataValues?.id ?? null;
    const createdAt = review?.createdAt ?? review?.get?.("createdAt") ?? review?.created_at ?? null;
    const updatedAt = review?.updatedAt ?? review?.get?.("updatedAt") ?? review?.updated_at ?? null;
    const plainProduct = product?.get ? product.get({ plain: true }) : product;
    const store = plainProduct?.store ?? null;
    const storeName = store?.name ?? plainProduct?.storeName ?? null;
    const storeSlug = store?.slug ?? plainProduct?.storeSlug ?? null;
    const storeId = store?.id ?? plainProduct?.storeId ?? null;
    return {
        id: review?.id ?? review?.get?.("id"),
        userId: review?.userId ?? review?.get?.("userId"),
        productId: review?.productId ?? review?.get?.("productId"),
        rating: review?.rating ?? review?.get?.("rating"),
        comment: review?.comment ?? review?.get?.("comment") ?? null,
        images: normalizedImages.length > 0 ? normalizedImages : null,
        status: review?.status ?? review?.get?.("status") ?? "published",
        sellerReply: review?.sellerReply ?? review?.get?.("sellerReply") ?? null,
        repliedAt: review?.repliedAt ?? review?.get?.("repliedAt") ?? null,
        createdAt,
        updatedAt,
        user: userName
            ? {
                id: Number.isFinite(Number(userId)) ? Number(userId) : null,
                name: String(userName),
            }
            : null,
        product: product ? toProductPreview(product) : null,
        storeId,
        storeName,
        storeSlug,
    };
};
const toSafeNumber = (value, fallback = 0) => {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : fallback;
};
const buildPublicPurchaseState = (product, store) => {
    const operationalReadiness = store ? buildPublicStoreOperationalReadiness(store) : null;
    const isStoreReady = operationalReadiness ? Boolean(operationalReadiness.isReady) : true;
    if (!isStoreReady) {
        return {
            code: "STORE_NOT_READY",
            label: "Store not ready",
            isPurchasable: false,
            description: operationalReadiness?.description ||
                "This store is not operational for buyer checkout yet.",
        };
    }
    if (!hasStorefrontSellableInventory({
        stock: product?.stock,
        variations: product?.variations,
    })) {
        return {
            code: "OUT_OF_STOCK",
            label: "Out of stock",
            isPurchasable: false,
            description: "This product is currently out of stock.",
        };
    }
    return {
        code: "READY",
        label: "Ready to buy",
        isPurchasable: true,
        description: "This product currently passes the public buyer gate for add-to-cart.",
    };
};
const toProductListItem = (product) => {
    const plain = product?.get ? product.get({ plain: true }) : product;
    const normalizedImagePaths = parseImagePaths(plain?.imagePaths)
        .map((value) => normalizeUploadsUrl(value))
        .filter(Boolean);
    const rawImage = plain?.promoImagePath || normalizedImagePaths[0] || null;
    const imageUrl = normalizeUploadsUrl(rawImage);
    const basePrice = toSafeNumber(plain?.price, 0);
    const salePriceRaw = toNumber(plain?.salePrice);
    const salePrice = Number.isFinite(Number(salePriceRaw)) ? Number(salePriceRaw) : null;
    const hasDiscount = Number.isFinite(Number(salePrice)) &&
        Number(salePrice) > 0 &&
        Number(salePrice) < basePrice;
    const price = hasDiscount ? Number(salePrice) : basePrice;
    const originalPrice = hasDiscount ? basePrice : null;
    const discountPercent = hasDiscount && basePrice > 0
        ? Math.round(((basePrice - Number(salePrice)) / basePrice) * 100)
        : 0;
    const ratingAvg = Number(toSafeNumber(plain?.ratingAvg ?? plain?.rating_avg, 0).toFixed(1));
    const reviewCount = Math.max(0, Math.round(toSafeNumber(plain?.reviewCount ?? plain?.review_count, 0)));
    const unit = String(plain?.tags?.unit || "").trim() || null;
    const category = plain?.category
        ? {
            id: plain.category.id,
            name: plain.category.name,
            slug: plain.category.code,
        }
        : null;
    const soldCount = Math.max(0, Math.round(toSafeNumber(plain?.soldCount ?? plain?.sold_count, 0)));
    const store = plain?.store
        ? {
            id: plain.store.id ?? null,
            name: plain.store.name ?? null,
            slug: plain.store.slug ?? null,
            status: plain.store.status ?? null,
            city: plain.store.city ?? null,
            logoUrl: plain.store.logoUrl ?? plain.store.logo_url ?? null,
            bannerUrl: plain.store.bannerUrl ?? plain.store.banner_url ?? null,
        }
        : null;
    const purchaseState = buildPublicPurchaseState(plain, plain?.store ?? null);
    const seoSource = plain?.seo && typeof plain.seo === "object" && !Array.isArray(plain.seo)
        ? plain.seo
        : {};
    const productTypeMetadata = getProductTypeMetadata(plain);
    const storedWeightGrams = toNumber(plain?.weight);
    const storedWeightUnit = seoSource?.weightUnit === "g" || seoSource?.weightUnit === "kg"
        ? seoSource.weightUnit
        : storedWeightGrams && storedWeightGrams >= 50
            ? "g"
            : "kg";
    const storedWeightDisplay = typeof seoSource?.weightDisplay === "number" && Number.isFinite(seoSource.weightDisplay)
        ? seoSource.weightDisplay
        : storedWeightGrams;
    const storedDimsDisplay = seoSource?.dimensionsDisplay && typeof seoSource.dimensionsDisplay === "object"
        ? seoSource.dimensionsDisplay
        : null;
    const normalizedTags = Array.isArray(plain?.tags)
        ? plain.tags
            .map((entry) => String(entry ?? "").trim())
            .filter(Boolean)
        : [];
    const seo = {
        metaTitle: String(seoSource?.metaTitle ?? plain?.name ?? "").trim(),
        metaDescription: String(seoSource?.metaDescription ?? plain?.description ?? "").trim(),
        keywords: Array.isArray(seoSource?.keywords) && seoSource.keywords.length > 0
            ? seoSource.keywords
                .map((entry) => String(entry ?? "").trim())
                .filter(Boolean)
            : normalizedTags,
        ogImageUrl: String(seoSource?.ogImageUrl ?? imageUrl ?? "").trim(),
    };
    return {
        id: plain?.id,
        name: plain?.name,
        slug: plain?.slug,
        routeSlug: plain?.slug || null,
        productHref: plain?.slug ? `/product/${encodeURIComponent(String(plain.slug))}` : null,
        sku: plain?.sku ?? null,
        price,
        originalPrice,
        salePrice: hasDiscount ? Number(salePrice) : null,
        discountPercent,
        ratingAvg,
        reviewCount,
        soldCount,
        unit,
        imageUrl,
        imagePaths: normalizedImagePaths,
        imageUrls: normalizedImagePaths,
        categoryId: plain?.categoryId ?? null,
        category,
        storeId: plain?.storeId ?? store?.id ?? null,
        storeSlug: store?.slug ?? null,
        store,
        productType: productTypeMetadata.productType,
        isPhysical: productTypeMetadata.isPhysical,
        isDigital: productTypeMetadata.isDigital,
        isService: productTypeMetadata.isService,
        digitalInstructions: productTypeMetadata.digitalInstructions,
        serviceDeliveryType: productTypeMetadata.serviceDeliveryType,
        serviceDuration: productTypeMetadata.serviceDuration,
        serviceInstructions: productTypeMetadata.serviceInstructions,
        serviceContactWhatsapp: productTypeMetadata.serviceContactWhatsapp,
        brand: typeof seoSource?.brand === "string" && seoSource.brand.trim()
            ? seoSource.brand.trim()
            : null,
        mediaDetails: seoSource?.mediaDetails && typeof seoSource.mediaDetails === "object"
            ? seoSource.mediaDetails
            : {},
        notes: typeof plain?.notes === "string" && plain.notes.trim() ? plain.notes.trim() : null,
        seo,
        stock: plain?.stock ?? null,
        preOrder: Boolean(plain?.preOrder),
        preorderDays: toNumber(plain?.preorderDays),
        weight: storedWeightDisplay,
        weightGrams: storedWeightGrams,
        weightUnit: storedWeightUnit,
        length: storedDimsDisplay?.length ?? toNumber(plain?.length),
        width: storedDimsDisplay?.width ?? toNumber(plain?.width),
        height: storedDimsDisplay?.height ?? toNumber(plain?.height),
        dimensions: storedDimsDisplay || plain?.length || plain?.width || plain?.height
            ? {
                length: storedDimsDisplay?.length ?? toNumber(plain?.length),
                width: storedDimsDisplay?.width ?? toNumber(plain?.width),
                height: storedDimsDisplay?.height ?? toNumber(plain?.height),
                unit: storedDimsDisplay?.unit || "cm",
            }
            : null,
        condition: plain?.condition ?? null,
        variations: plain?.variations ?? null,
        hasVariants: Boolean(plain?.variations &&
            ((Array.isArray(plain.variations) && plain.variations.length > 0) ||
                (typeof plain.variations === "object" &&
                    (Boolean(plain.variations.hasVariants) ||
                        (Array.isArray(plain.variations.variants) &&
                            plain.variations.variants.length > 0))))),
        tags: plain?.tags ?? null,
        purchaseState,
        status: plain?.status,
        published: plain?.isPublished ?? plain?.published ?? false,
        createdAt: plain?.createdAt,
        updatedAt: plain?.updatedAt,
    };
};
const buildPublicProductWhere = (extraWhere = {}) => {
    const extraWhereAny = extraWhere;
    const extraAnd = Array.isArray(extraWhereAny?.[Op.and]) ? extraWhereAny[Op.and] : [];
    // Keep storefront search honest by excluding orphaned products and known smoke/QA fixtures.
    // Public product visibility follows publish/status/review/store gates, not category assignment.
    return {
        status: "active",
        isPublished: { [Op.in]: [1, true] },
        sellerSubmissionStatus: "none",
        storeId: { [Op.not]: null },
        ...extraWhere,
        [Op.and]: [
            { name: { [Op.notLike]: "QA %" } },
            { slug: { [Op.notLike]: "qa-%" } },
            { name: { [Op.notLike]: "seller-notif-%" } },
            { slug: { [Op.notLike]: "seller-notif-%" } },
            { name: { [Op.notLike]: "notif-%" } },
            { slug: { [Op.notLike]: "notif-%" } },
            { name: { [Op.notLike]: "MSQ Status Log %" } },
            { slug: { [Op.notLike]: "msq-status-log-%" } },
            ...extraAnd,
        ],
    };
};
const toText = (value, fallback = "") => {
    const normalized = String(value ?? "").trim();
    return normalized || fallback;
};
// GET /api/store/categories
router.get("/categories", async (req, res, next) => {
    try {
        const parentsOnly = parseBool(req.query.parentsOnly);
        const sortParam = String(req.query.sort || "newest").trim().toLowerCase();
        const where = { published: true };
        if (parentsOnly === true) {
            where.parent_id = { [Op.is]: null };
        }
        const productCountExpr = sequelize.literal("(SELECT COUNT(*) FROM products p INNER JOIN stores s ON s.id = p.store_id INNER JOIN store_payment_profiles spp ON spp.id = s.active_store_payment_profile_id WHERE p.category_id = Category.id AND p.status = 'active' AND p.published = true AND p.seller_submission_status = 'none' AND s.status = 'ACTIVE' AND spp.is_active = true AND spp.verification_status = 'ACTIVE')");
        const categoryOrder = sortParam === "popular" || sortParam === "most_popular"
            ? [[productCountExpr, "DESC"], ["createdAt", "DESC"]]
            : sortParam === "name" || sortParam === "alphabetical"
                ? [["name", "ASC"], ["createdAt", "DESC"]]
                : [["createdAt", "DESC"]];
        const categories = await Category.findAll({
            where,
            attributes: {
                include: [[productCountExpr, "productCount"]],
            },
            order: categoryOrder,
        });
        const normalized = categories
            .map((category, index) => {
            const id = getAttr(category, "id");
            const code = String(getAttr(category, "code") ?? getAttr(category, "slug") ?? "").trim();
            const name = String(getAttr(category, "name") ??
                getAttr(category, "title") ??
                getAttr(category, "label") ??
                code).trim();
            const parentId = getAttr(category, "parentId") ?? getAttr(category, "parent_id") ?? null;
            const publishedRaw = getAttr(category, "published") ?? getAttr(category, "isPublished") ?? true;
            const imageRaw = getAttr(category, "icon") ??
                getAttr(category, "image") ??
                getAttr(category, "imageUrl") ??
                null;
            const descriptionRaw = getAttr(category, "description") ?? null;
            if (!name)
                return null;
            const safeCode = code || String(id ?? "").trim();
            const slug = safeCode || name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
            return {
                id: id ?? index + 1,
                name,
                slug,
                code: safeCode || slug,
                description: descriptionRaw ? String(descriptionRaw).trim() : null,
                image: imageRaw ? String(imageRaw).trim() : null,
                icon: imageRaw ? String(imageRaw).trim() : null,
                productCount: Number(getAttr(category, "productCount") ?? 0),
                parentId,
                parent_id: parentId,
                published: Boolean(publishedRaw),
            };
        })
            .filter(Boolean);
        res.json({
            data: normalized,
        });
    }
    catch (error) {
        next(error);
    }
});
// GET /api/store/stores/:storeSlug/showcases
router.get("/stores/:storeSlug/showcases", async (req, res, next) => {
    try {
        const storeSlug = normalizeStoreSlug(req.params.storeSlug);
        if (!storeSlug) {
            return res.status(400).json({ success: false, message: "Store slug is required." });
        }
        const store = await Store.findOne({
            where: { slug: storeSlug, status: "ACTIVE" },
        });
        if (!store) {
            return res.status(404).json({ success: false, message: "Store not found." });
        }
        const showcases = await StoreShowcase.findAll({
            where: { storeId: store.id, isActive: true },
            include: [
                {
                    model: Product,
                    as: "products",
                    where: { status: "active", published: true },
                    required: false,
                    attributes: [
                        "id",
                        "name",
                        "price",
                        "salePrice",
                        "stock",
                        "images",
                        "slug",
                        "rating",
                        "averageRating",
                        "totalReviews",
                    ],
                    through: { attributes: ["sortOrder"] },
                },
            ],
            order: [
                ["sortOrder", "ASC"],
                ["createdAt", "DESC"],
            ],
        });
        const items = showcases.map((sc) => {
            const products = Array.isArray(sc.products) ? sc.products : [];
            return {
                id: sc.id,
                storeId: sc.storeId,
                name: sc.name,
                slug: sc.slug,
                description: sc.description,
                icon: sc.icon,
                sortOrder: sc.sortOrder,
                productCount: products.length,
                products,
            };
        });
        return res.json({
            success: true,
            data: items,
        });
    }
    catch (error) {
        return next(error);
    }
});
// GET /api/store/products/count
router.get("/products/count", async (_req, res, next) => {
    try {
        const where = buildPublicProductWhere();
        const count = await Product.count({ where });
        res.json({
            success: true,
            count: Number(count || 0),
        });
    }
    catch (error) {
        next(error);
    }
});
// POST /api/store/newsletter/subscribe
router.post("/newsletter/subscribe", async (req, res, next) => {
    try {
        const email = String(req.body?.email || "").trim().toLowerCase();
        const lang = String(req.body?.lang || req.query.lang || "id").trim().toLowerCase();
        const isIndo = lang.startsWith("id");
        if (!email) {
            return res.status(400).json({
                success: false,
                message: isIndo ? "Alamat email wajib diisi." : "Email address is required.",
            });
        }
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(email) || email.length > 190) {
            return res.status(400).json({
                success: false,
                message: isIndo ? "Format alamat email tidak valid." : "Invalid email address format.",
            });
        }
        await NewsletterSubscriber.sync();
        const [subscriber, created] = await NewsletterSubscriber.findOrCreate({
            where: { email },
            defaults: {
                email,
                status: "active",
                source: String(req.body?.source || "storefront_footer"),
                lang,
            },
        });
        if (!created) {
            if (subscriber.status !== "active") {
                subscriber.status = "active";
                await subscriber.save();
                return res.json({
                    success: true,
                    alreadySubscribed: false,
                    message: isIndo
                        ? "Langganan newsletter Anda telah aktif kembali!"
                        : "Your newsletter subscription has been reactivated!",
                });
            }
            return res.json({
                success: true,
                alreadySubscribed: true,
                message: isIndo
                    ? "Email Anda sudah terdaftar dalam newsletter kami."
                    : "You are already subscribed to our newsletter.",
            });
        }
        return res.status(201).json({
            success: true,
            alreadySubscribed: false,
            message: isIndo
                ? "Terima kasih! Anda berhasil berlangganan newsletter TP Preneurs."
                : "Thank you! You have successfully subscribed to the TP Preneurs newsletter.",
        });
    }
    catch (error) {
        next(error);
    }
});
// GET /api/store/products?search=&category=&page=&limit=
router.get("/products", async (req, res, next) => {
    try {
        const page = Math.max(1, parseInt(String(req.query.page || "1"), 10));
        const pageSize = Math.min(100, Math.max(1, parseInt(String(req.query.pageSize || req.query.limit || "12"), 10)));
        const limit = pageSize;
        const search = String(req.query.search || req.query.q || req.query.query || "").trim();
        const categoryParam = String(req.query.category || "").trim();
        const minPriceParam = Number(req.query.minPrice);
        const maxPriceParam = Number(req.query.maxPrice);
        const minRatingParam = Number(req.query.minRating);
        const sortParam = String(req.query.sort || "featured").trim().toLowerCase();
        const discountedOnly = parseBool(req.query.discounted) === true;
        const readyStockOnly = parseBool(req.query.readyStock ?? req.query.inStock) === true;
        const preOrderOnly = parseBool(req.query.preOrder) === true;
        const storeSlug = normalizeStoreSlug(req.query.storeSlug);
        const hasMinPrice = Number.isFinite(minPriceParam) && minPriceParam >= 0;
        const hasMaxPrice = Number.isFinite(maxPriceParam) && maxPriceParam >= 0;
        const hasMinRating = Number.isFinite(minRatingParam) && minRatingParam > 0;
        const effectivePriceExpr = sequelize.literal("(CASE WHEN Product.sale_price IS NOT NULL AND Product.sale_price > 0 AND Product.sale_price < Product.price THEN Product.sale_price ELSE Product.price END)");
        const ratingExpr = sequelize.literal("(SELECT COALESCE(ROUND(AVG(pr.rating), 1), 0) FROM product_reviews pr WHERE pr.product_id = Product.id AND COALESCE(pr.status, 'published') = 'published')");
        const soldCountExpr = sequelize.literal("(SELECT COALESCE(SUM(oi.quantity), 0) FROM order_items oi WHERE oi.product_id = Product.id)");
        const where = buildPublicProductWhere();
        if (search) {
            const likeSearch = `%${search}%`;
            where[Op.or] = [
                { name: { [Op.like]: likeSearch } },
                { sku: { [Op.like]: likeSearch } },
                { "$store.name$": { [Op.like]: likeSearch } },
                { "$category.name$": { [Op.like]: likeSearch } },
            ];
        }
        if (readyStockOnly) {
            where[Op.and] = [
                ...(Array.isArray(where[Op.and]) ? where[Op.and] : []),
                { stock: { [Op.gt]: 0 } },
                {
                    [Op.or]: [{ preOrder: false }, { preOrder: null }],
                },
            ];
        }
        if (preOrderOnly) {
            where[Op.and] = [
                ...(Array.isArray(where[Op.and]) ? where[Op.and] : []),
                { preOrder: true },
            ];
        }
        if (hasMinPrice || hasMaxPrice) {
            if (hasMinPrice && hasMaxPrice) {
                where[Op.and] = [
                    ...(Array.isArray(where[Op.and]) ? where[Op.and] : []),
                    sequelize.where(effectivePriceExpr, {
                        [Op.between]: [
                            Math.min(minPriceParam, maxPriceParam),
                            Math.max(minPriceParam, maxPriceParam),
                        ],
                    }),
                ];
            }
            else if (hasMinPrice) {
                where[Op.and] = [
                    ...(Array.isArray(where[Op.and]) ? where[Op.and] : []),
                    sequelize.where(effectivePriceExpr, { [Op.gte]: minPriceParam }),
                ];
            }
            else if (hasMaxPrice) {
                where[Op.and] = [
                    ...(Array.isArray(where[Op.and]) ? where[Op.and] : []),
                    sequelize.where(effectivePriceExpr, { [Op.lte]: maxPriceParam }),
                ];
            }
        }
        if (hasMinRating) {
            where[Op.and] = [
                ...(Array.isArray(where[Op.and]) ? where[Op.and] : []),
                sequelize.where(ratingExpr, { [Op.gte]: Math.min(5, minRatingParam) }),
            ];
        }
        if (discountedOnly) {
            where[Op.and] = [
                ...(Array.isArray(where[Op.and]) ? where[Op.and] : []),
                sequelize.literal("Product.sale_price IS NOT NULL AND Product.sale_price > 0 AND Product.sale_price < Product.price"),
            ];
        }
        if (categoryParam) {
            const categoryId = Number(categoryParam);
            let category = null;
            if (Number.isFinite(categoryId) && categoryId > 0) {
                category = await Category.findByPk(categoryId);
            }
            if (!category) {
                const lowerParam = categoryParam.toLowerCase().trim();
                const unslugged = lowerParam.replace(/-/g, " ");
                const allCategories = await Category.findAll({ where: { published: true } });
                category = allCategories.find((cat) => {
                    const catId = String(cat.id || "");
                    const catCode = String(cat.code || "").toLowerCase().trim();
                    const catName = String(cat.name || "").toLowerCase().trim();
                    const catSlug = (catCode || catName.replace(/[^a-z0-9]+/g, "-")).trim();
                    return (catId === lowerParam ||
                        catCode === lowerParam ||
                        catName === lowerParam ||
                        catName === unslugged ||
                        catSlug === lowerParam);
                });
            }
            if (!category) {
                return res.json({
                    data: [],
                    meta: { page, limit, total: 0, totalPages: 1 },
                });
            }
            const childCategories = await Category.findAll({
                where: {
                    published: true,
                    parentId: category.id,
                },
                attributes: ["id"],
            });
            const categoryIds = [
                ...new Set([
                    Number(category.id),
                    ...childCategories
                        .map((child) => Number(child.id))
                        .filter((id) => Number.isFinite(id) && id > 0),
                ]),
            ];
            const pivotRows = await ProductCategory.findAll({
                where: {
                    categoryId: { [Op.in]: categoryIds },
                },
                attributes: ["productId"],
                raw: true,
            });
            const pivotProductIds = Array.from(new Set(pivotRows
                .map((row) => Number(row?.productId))
                .filter((id) => Number.isFinite(id) && id > 0)));
            const categoryOrConditions = [
                { categoryId: { [Op.in]: categoryIds } },
                { defaultCategoryId: { [Op.in]: categoryIds } },
            ];
            if (pivotProductIds.length > 0) {
                categoryOrConditions.push({ id: { [Op.in]: pivotProductIds } });
            }
            where[Op.and] = [
                ...(Array.isArray(where[Op.and]) ? where[Op.and] : []),
                { [Op.or]: categoryOrConditions },
            ];
        }
        if (storeSlug) {
            const store = await Store.findOne({
                where: {
                    slug: storeSlug,
                    status: "ACTIVE",
                },
                attributes: ["id"],
            });
            if (!store) {
                return res.json({
                    data: [],
                    meta: {
                        page,
                        pageSize,
                        total: 0,
                        totalPages: 1,
                    },
                });
            }
            where.storeId = Number(store.id);
        }
        const showcaseParam = String(req.query.showcase || req.query.showcaseSlug || "").trim();
        if (showcaseParam) {
            const showcaseWhere = {
                isActive: true,
                [Op.or]: [
                    { slug: showcaseParam },
                    ...(Number.isFinite(Number(showcaseParam)) && Number(showcaseParam) > 0
                        ? [{ id: Number(showcaseParam) }]
                        : []),
                ],
            };
            if (where.storeId) {
                showcaseWhere.storeId = where.storeId;
            }
            const showcase = await StoreShowcase.findOne({
                where: showcaseWhere,
                include: [{ model: Product, as: "products", attributes: ["id"] }],
            });
            if (showcase) {
                const productIds = (showcase.products || []).map((p) => Number(p.id));
                where.id = { [Op.in]: productIds };
            }
            else {
                return res.json({
                    data: [],
                    meta: {
                        page,
                        pageSize,
                        total: 0,
                        totalPages: 1,
                    },
                });
            }
        }
        const offset = (page - 1) * limit;
        const newestOrder = discountedOnly && sortParam === "newest"
            ? ([["updatedAt", "DESC"], ["createdAt", "DESC"]])
            : ([["createdAt", "DESC"]]);
        const order = sortParam === "price_asc"
            ? [[effectivePriceExpr, "ASC"], ["createdAt", "DESC"]]
            : sortParam === "price_desc"
                ? [[effectivePriceExpr, "DESC"], ["createdAt", "DESC"]]
                : sortParam === "highest_rated"
                    ? [[ratingExpr, "DESC"], ["createdAt", "DESC"]]
                    : sortParam === "top_sales" || sortParam === "terlaris" || sortParam === "popular"
                        ? [[soldCountExpr, "DESC"], ["createdAt", "DESC"]]
                        : sortParam === "newest"
                            ? newestOrder
                            : [["createdAt", "DESC"]];
        const { rows, count } = await Product.findAndCountAll({
            where,
            attributes: [
                "id",
                "name",
                "slug",
                "sku",
                "price",
                "salePrice",
                "stock",
                "categoryId",
                "preOrder",
                "preorderDays",
                "weight",
                "condition",
                "variations",
                "seo",
                "promoImagePath",
                "imagePaths",
                "tags",
                "status",
                "isPublished",
                "createdAt",
                "updatedAt",
                [
                    sequelize.literal("(SELECT ROUND(AVG(pr.rating), 1) FROM product_reviews pr WHERE pr.product_id = Product.id AND COALESCE(pr.status, 'published') = 'published')"),
                    "ratingAvg",
                ],
                [
                    sequelize.literal("(SELECT COUNT(*) FROM product_reviews pr WHERE pr.product_id = Product.id AND COALESCE(pr.status, 'published') = 'published')"),
                    "reviewCount",
                ],
                [
                    soldCountExpr,
                    "soldCount",
                ],
            ],
            include: [
                { model: Category, as: "category", attributes: ["id", "name", "code"] },
                buildPublicOperationalStoreInclude({
                    attributes: ["id", "name", "slug", "status", "city", "logoUrl", "bannerUrl"],
                }),
            ],
            order,
            limit,
            offset,
        });
        if (process.env.NODE_ENV !== "production") {
            console.log("[store/products] sample", rows?.[0]?.toJSON?.() ?? rows?.[0]);
        }
        res.json({
            data: rows.map(toProductListItem),
            meta: {
                page,
                pageSize,
                total: Number(count || 0),
                totalPages: Math.max(1, Math.ceil(Number(count || 0) / pageSize)),
            },
        });
    }
    catch (error) {
        next(error);
    }
});
// GET /api/store/products/:id
router.get("/products/:id", async (req, res, next) => {
    try {
        const rawParam = String(req.params.id || "").trim();
        const storeSlug = normalizeStoreSlug(req.query.storeSlug);
        const isNumeric = /^\d+$/.test(rawParam);
        const where = isNumeric
            ? { id: Number(rawParam) }
            : { slug: rawParam };
        if (storeSlug) {
            const store = await Store.findOne({
                where: {
                    slug: storeSlug,
                    status: "ACTIVE",
                },
                attributes: ["id"],
            });
            if (!store) {
                return res.status(404).json({ message: "Store not found." });
            }
            where.storeId = Number(store.id);
        }
        const productStoreInclude = buildPublicOperationalStoreInclude({
            attributes: [
                "id",
                "name",
                "slug",
                "status",
                "description",
                "city",
                "province",
                "logoUrl",
                "phone",
                "email",
                "whatsapp",
                "createdAt",
            ],
        });
        const product = await Product.findOne({
            where: buildPublicProductWhere(where),
            attributes: [
                "id",
                "name",
                "slug",
                "sku",
                "barcode",
                "price",
                "salePrice",
                "stock",
                "description",
                "notes",
                "storeId",
                "categoryId",
                "defaultCategoryId",
                "status",
                "isPublished",
                "preOrder",
                "preorderDays",
                "weight",
                "length",
                "width",
                "height",
                "condition",
                "variations",
                "seo",
                "promoImagePath",
                "imagePaths",
                "tags",
                "updatedAt",
                [
                    sequelize.literal("(SELECT COALESCE(SUM(oi.quantity), 0) FROM order_items oi WHERE oi.product_id = Product.id)"),
                    "soldCount",
                ],
            ],
            include: [
                { model: Category, as: "category", attributes: ["id", "name", "code"] },
                { model: Category, as: "defaultCategory", attributes: ["id", "name", "code"], required: false },
                productStoreInclude,
            ],
        });
        if (process.env.NODE_ENV !== "production" && !isNumeric) {
            console.debug("[store/products/:id] lookup by slug", rawParam);
        }
        if (!product) {
            return res.status(404).json({ message: "Not found" });
        }
        const productPlain = product.get ? product.get({ plain: true }) : product;
        const productIdRaw = product?.id ??
            product?.get?.("id") ??
            product?.dataValues?.id ??
            productPlain?.id;
        const productId = Number(productIdRaw);
        let stats = {
            ratingAvg: 0,
            reviewCount: 0,
        };
        let detailedReviews = [];
        if (Number.isFinite(productId) && productId > 0) {
            try {
                const statsRows = (await ProductReview.findAll({
                    where: { productId, status: "published" },
                    attributes: [
                        [sequelize.fn("AVG", sequelize.col("rating")), "ratingAvg"],
                        [sequelize.fn("COUNT", sequelize.col("id")), "reviewCount"],
                    ],
                    raw: true,
                }));
                stats = statsRows[0] || stats;
            }
            catch (statsError) {
                if (process.env.NODE_ENV !== "production") {
                    console.warn("[store/products/:id] stats fallback", {
                        rawParam,
                        productId,
                        error: statsError?.message || statsError,
                    });
                }
            }
            try {
                const reviewRows = await ProductReview.findAll({
                    where: { productId, status: "published" },
                    attributes: ["id", "userId", "productId", "rating", "comment", "images", "status", "sellerReply", "repliedAt", "createdAt", "updatedAt"],
                    include: [{ model: User, as: "user", attributes: ["id", "name"] }],
                    order: [["updatedAt", "DESC"]],
                    limit: 30,
                });
                detailedReviews = reviewRows.map((review) => toReviewResponse(review, null));
            }
            catch (reviewsError) {
                if (process.env.NODE_ENV !== "production") {
                    console.warn("[store/products/:id] reviews fallback", {
                        rawParam,
                        productId,
                        error: reviewsError?.message || reviewsError,
                    });
                }
            }
        }
        const sanitizedVariations = await sanitizeVariationsForRuntime(productPlain?.variations, {
            storeId: Number(productPlain?.storeId) || null,
        });
        let assignedCategories = [];
        if (Number.isFinite(productId) && productId > 0) {
            try {
                const catLinks = await ProductCategory.findAll({
                    where: { productId },
                    attributes: ["categoryId"],
                    raw: true,
                });
                const linkedIds = Array.from(new Set(catLinks
                    .map((row) => Number(row?.categoryId))
                    .filter((id) => Number.isFinite(id) && id > 0)));
                if (linkedIds.length > 0) {
                    const catRows = await Category.findAll({
                        where: { id: { [Op.in]: linkedIds } },
                        attributes: ["id", "name", "code"],
                    });
                    assignedCategories = catRows.map((cat) => ({
                        id: Number(cat.id),
                        name: String(cat.name || ""),
                        slug: cat.code ? String(cat.code) : null,
                    }));
                }
            }
            catch {
                assignedCategories = [];
            }
        }
        const productWithStats = {
            ...productPlain,
            id: Number.isFinite(productId) && productId > 0 ? productId : productPlain?.id,
            category: productPlain?.defaultCategory || productPlain?.category || null,
            published: productPlain?.published ?? productPlain?.isPublished ?? false,
            isPublished: productPlain?.isPublished ?? Boolean(productPlain?.published),
            ratingAvg: stats.ratingAvg ?? 0,
            reviewCount: stats.reviewCount ?? 0,
            soldCount: Math.max(0, Math.round(toSafeNumber(productPlain?.soldCount ?? productPlain?.sold_count, 0))),
            variations: sanitizedVariations,
        };
        const sellerInfo = await serializePublicSellerInfo(productPlain?.store ?? null);
        res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
        res.json({
            data: {
                ...toProductListItem(productWithStats),
                categories: assignedCategories,
                description: productPlain?.description ?? null,
                reviews: detailedReviews,
                sellerInfo,
            },
        });
    }
    catch (error) {
        next(error);
    }
});
// GET /api/store/orders (auth)
router.get("/orders", protect, async (req, res, next) => {
    try {
        const userId = getAuthUserId(req, res);
        if (!userId)
            return;
        const page = Math.max(1, Number(req.query.page || 1));
        const rawLimit = Number(req.query.limit || 10);
        const limit = Math.min(50, Math.max(1, rawLimit || 10));
        const offset = (page - 1) * limit;
        const { rows, count } = await Order.findAndCountAll({
            where: { userId },
            attributes: [
                "id",
                "invoiceNo",
                "checkoutMode",
                "status",
                "paymentStatus",
                "totalAmount",
                "createdAt",
            ],
            order: [["createdAt", "DESC"]],
            limit,
            offset,
        });
        res.json({
            data: rows.map((order) => {
                const id = getAttr(order, "id");
                return {
                    id,
                    ref: getAttr(order, "invoiceNo") ??
                        getAttr(order, "ref") ??
                        String(id ?? ""),
                    status: toCanonicalOrderStatus(getAttr(order, "status")),
                    checkoutMode: String(getAttr(order, "checkoutMode") || "").toUpperCase().trim() || "LEGACY",
                    paymentStatus: String(getAttr(order, "paymentStatus") || "").toUpperCase().trim() || "UNPAID",
                    totalAmount: Number(getAttr(order, "totalAmount") || 0),
                    createdAt: getAttr(order, "createdAt"),
                };
            }),
            meta: {
                page,
                limit,
                total: count,
                totalPages: Math.max(1, Math.ceil(count / limit)),
            },
        });
    }
    catch (error) {
        next(error);
    }
});
// GET /api/store/my/orders (auth)
router.get("/my/orders", protect, async (req, res, next) => {
    try {
        const userId = getAuthUserId(req, res);
        if (!userId)
            return;
        const page = Math.max(1, Number.parseInt(String(req.query.page ?? "1"), 10) || 1);
        const limit = Math.min(50, Math.max(1, Number.parseInt(String(req.query.limit ?? "20"), 10) || 20));
        const offset = (page - 1) * limit;
        const [[countRow]] = (await sequelize.query("SELECT COUNT(*) AS total FROM orders WHERE user_id = ?", { replacements: [userId] }));
        const [rows] = await sequelize.query("SELECT id, invoice_no, checkout_mode, status, payment_status, total_amount, shipping_amount, created_at, payment_method FROM orders WHERE user_id = ? ORDER BY created_at DESC LIMIT ? OFFSET ?", { replacements: [userId, limit, offset] });
        const orderRows = Array.isArray(rows) ? rows : [];
        const orderIds = orderRows
            .map((row) => Number(row?.id))
            .filter((value) => Number.isFinite(value) && value > 0);
        const paymentGroupsByOrderId = new Map();
        const duitkuPaymentCodeByOrderId = new Map();
        const paymentUrlByOrderId = new Map();
        const itemsByOrderId = new Map();
        if (orderIds.length > 0) {
            const placeholders = orderIds.map(() => "?").join(", ");
            const paymentRows = (await sequelize.query(`
            SELECT
              s.order_id AS orderId,
              s.store_id AS storeId,
              st.name AS storeName,
              st.slug AS storeSlug,
              st.whatsapp AS storeWhatsapp,
              st.phone AS storePhone,
              s.payment_status AS suborderPaymentStatus,
              s.fulfillment_status AS fulfillmentStatus,
              p.status AS paymentStatus,
              p.payment_type AS paymentType,
              p.expires_at AS paymentExpiresAt,
              sh.status AS shipmentStatus
            FROM suborders s
            LEFT JOIN payments p ON p.suborder_id = s.id
            LEFT JOIN shipments sh ON sh.suborder_id = s.id
            LEFT JOIN stores st ON st.id = s.store_id
            WHERE s.order_id IN (${placeholders})
            ORDER BY s.order_id ASC, s.id ASC
          `, {
                replacements: orderIds,
                type: QueryTypes.SELECT,
            }));
            for (const row of paymentRows) {
                const orderId = Number(row?.orderId ?? 0);
                if (!Number.isFinite(orderId) || orderId <= 0)
                    continue;
                const suborderPaymentStatus = String(row?.suborderPaymentStatus || "UNPAID")
                    .trim()
                    .toUpperCase();
                const paymentReadModel = buildGroupedPaymentReadModel({
                    paymentStatus: row?.paymentStatus || "CREATED",
                    suborderPaymentStatus,
                    expiresAt: row?.paymentExpiresAt ?? null,
                    hasPaymentRecord: Boolean(row?.paymentStatus),
                    missingPaymentReason: "Payment record not found for this suborder.",
                });
                const displayStatus = resolveBuyerFacingPaymentStatus({
                    paymentStatus: row?.paymentStatus,
                    suborderPaymentStatus,
                    expiresAt: row?.paymentExpiresAt ?? null,
                });
                const rawShipmentStatus = row?.shipmentStatus;
                const rawFulfillmentStatus = row?.fulfillmentStatus
                    ? String(row?.fulfillmentStatus).trim().toUpperCase()
                    : null;
                const effectiveShipmentStatus = rawShipmentStatus || rawFulfillmentStatus;
                const operationalTruth = buildSplitOperationalTruth({
                    paymentStatus: suborderPaymentStatus,
                    paymentReadModel,
                    shipmentReadModel: effectiveShipmentStatus
                        ? {
                            shippingStatus: effectiveShipmentStatus,
                            hasPersistedShipment: Boolean(rawShipmentStatus),
                            usedLegacyFallback: !rawShipmentStatus,
                        }
                        : null,
                });
                const current = paymentGroupsByOrderId.get(orderId) ?? [];
                current.push({
                    storeId: Number(row?.storeId ?? 0) || null,
                    storeName: String(row?.storeName || "").trim() || null,
                    storeSlug: String(row?.storeSlug || "").trim() || null,
                    storeWhatsapp: String(row?.storeWhatsapp || "").trim() || null,
                    storePhone: String(row?.storePhone || "").trim() || null,
                    displayStatus,
                    paymentType: String(row?.paymentType || "").trim().toUpperCase() || null,
                    fulfillmentStatus: String(row?.fulfillmentStatus || "UNFULFILLED").trim().toUpperCase() ||
                        "UNFULFILLED",
                    operationalTruth,
                });
                paymentGroupsByOrderId.set(orderId, current);
            }
            const paymentCodeRows = (await sequelize.query(`
            SELECT
              opa.order_id AS orderId,
              opae.payment_code AS paymentCode,
              opae.last_received_at AS lastReceivedAt,
              opae.updated_at AS updatedAt,
              opae.id AS eventId
            FROM order_payment_attempts opa
            INNER JOIN order_payment_attempt_events opae
              ON opae.payment_attempt_id = opa.id
            WHERE opa.order_id IN (${placeholders})
              AND opae.payment_code IS NOT NULL
              AND opae.payment_code <> ''
            ORDER BY opa.order_id ASC, opae.last_received_at DESC, opae.updated_at DESC, opae.id DESC
          `, {
                replacements: orderIds,
                type: QueryTypes.SELECT,
            }));
            for (const row of paymentCodeRows) {
                const orderId = Number(row?.orderId ?? 0);
                if (!Number.isFinite(orderId) || orderId <= 0 || duitkuPaymentCodeByOrderId.has(orderId)) {
                    continue;
                }
                duitkuPaymentCodeByOrderId.set(orderId, String(row?.paymentCode || "").trim() || null);
            }
            try {
                const attemptRows = (await sequelize.query(`
              SELECT order_id AS orderId, payment_url AS paymentUrl
              FROM order_payment_attempts
              WHERE order_id IN (${placeholders})
                AND payment_url IS NOT NULL
                AND payment_url <> ''
                AND status IN ('CREATED', 'PENDING')
                AND (expires_at IS NULL OR expires_at > NOW())
              ORDER BY id DESC
            `, {
                    replacements: orderIds,
                    type: QueryTypes.SELECT,
                }));
                for (const row of attemptRows) {
                    const orderId = Number(row?.orderId ?? 0);
                    if (orderId > 0 && !paymentUrlByOrderId.has(orderId)) {
                        paymentUrlByOrderId.set(orderId, String(row.paymentUrl).trim());
                    }
                }
            }
            catch {
                // Graceful if table not present
            }
            try {
                const suborderItemTable = await resolveExistingTableName(["suborder_items", "SuborderItems", "suborderitems"], "suborder_items");
                const suborderTable = await resolveExistingTableName(["suborders", "Suborders"], "suborders");
                const itemRows = (await sequelize.query(`
              SELECT
                si.id,
                si.suborder_id AS suborderId,
                s.order_id AS orderId,
                si.product_id AS productId,
                si.product_name_snapshot AS name,
                si.image_snapshot AS image,
                si.variant_key AS variantKey,
                si.variant_label AS variant,
                si.price_snapshot AS price,
                si.qty AS quantity,
                si.total_price AS totalPrice,
                p.slug AS productSlug
              FROM ${suborderItemTable} si
              INNER JOIN ${suborderTable} s ON s.id = si.suborder_id
              LEFT JOIN products p ON p.id = si.product_id
              WHERE s.order_id IN (${placeholders})
              ORDER BY si.id ASC
            `, {
                    replacements: orderIds,
                    type: QueryTypes.SELECT,
                }));
                for (const item of itemRows) {
                    const orderId = Number(item.orderId);
                    if (!itemsByOrderId.has(orderId)) {
                        itemsByOrderId.set(orderId, []);
                    }
                    itemsByOrderId.get(orderId).push({
                        id: item.id,
                        suborderId: item.suborderId,
                        productId: item.productId,
                        name: item.name || "Product",
                        image: item.image || null,
                        variantKey: item.variantKey || null,
                        variant: item.variant || null,
                        price: Number(item.price || 0),
                        quantity: Number(item.quantity || 1),
                        totalPrice: Number(item.totalPrice || item.price || 0),
                        slug: item.productSlug || null,
                    });
                }
                // Fallback to legacy order items for any orders missing items in suborder_items
                const missingOrderIds = orderIds.filter((id) => !itemsByOrderId.has(id) || itemsByOrderId.get(id).length === 0);
                if (missingOrderIds.length > 0) {
                    const legacyItemTable = await resolveExistingTableName(["orderitems", "order_items", "OrderItems"], "orderitems");
                    const missingPlaceholders = missingOrderIds.map(() => "?").join(", ");
                    const legacyItemRows = (await sequelize.query(`
                SELECT
                  oi.id,
                  oi.order_id AS orderId,
                  oi.product_id AS productId,
                  p.name AS name,
                  oi.imageSnapshot AS image,
                  oi.variantLabel AS variant,
                  oi.price,
                  oi.quantity,
                  p.slug AS productSlug
                FROM ${legacyItemTable} oi
                LEFT JOIN products p ON p.id = oi.product_id
                WHERE oi.order_id IN (${missingPlaceholders})
                ORDER BY oi.id ASC
              `, {
                        replacements: missingOrderIds,
                        type: QueryTypes.SELECT,
                    }));
                    for (const item of legacyItemRows) {
                        const orderId = Number(item.orderId);
                        if (!itemsByOrderId.has(orderId)) {
                            itemsByOrderId.set(orderId, []);
                        }
                        itemsByOrderId.get(orderId).push({
                            id: item.id,
                            suborderId: null,
                            productId: item.productId,
                            name: item.name || "Product",
                            image: item.image || null,
                            variant: item.variant || null,
                            price: Number(item.price || 0),
                            quantity: Number(item.quantity || 1),
                            totalPrice: Number(item.price || 0) * Number(item.quantity || 1),
                            slug: item.productSlug || null,
                        });
                    }
                }
                // Check which products have already been reviewed by this user
                const allProductIds = new Set();
                for (const [, items] of itemsByOrderId) {
                    for (const it of items) {
                        const pid = Number(it.productId);
                        if (Number.isFinite(pid) && pid > 0) {
                            allProductIds.add(pid);
                        }
                    }
                }
                const reviewedMap = new Map();
                if (allProductIds.size > 0) {
                    const pidArray = Array.from(allProductIds);
                    const reviewRows = (await sequelize.query(`SELECT id, product_id AS productId, rating
               FROM product_reviews
               WHERE user_id = :userId AND product_id IN (:productIds)`, {
                        replacements: { userId, productIds: pidArray },
                        type: QueryTypes.SELECT,
                    }));
                    for (const r of reviewRows) {
                        reviewedMap.set(Number(r.productId), {
                            id: Number(r.id),
                            rating: Number(r.rating || 5),
                        });
                    }
                }
                for (const [, items] of itemsByOrderId) {
                    for (const it of items) {
                        const reviewInfo = reviewedMap.get(Number(it.productId));
                        it.isReviewed = Boolean(reviewInfo);
                        it.reviewId = reviewInfo?.id ?? null;
                        it.rating = reviewInfo?.rating ?? null;
                    }
                }
            }
            catch {
                // fallback to empty items if query fails
            }
        }
        const total = Number(countRow?.total ?? countRow?.count ?? 0);
        const totalPages = Math.max(1, Math.ceil(total / limit));
        res.json({
            data: orderRows.map((row) => {
                const orderId = Number(row.id ?? 0);
                const paymentGroups = paymentGroupsByOrderId.get(orderId) ?? [];
                const displayStatuses = paymentGroups.map((group) => group.displayStatus);
                const hasIpaymuDirect = paymentGroups.some((group) => group.paymentType === "IPAYMU_DIRECT");
                const aggregateStatusSummary = buildBuyerAggregateStatusSummary(paymentGroups);
                const paymentUrl = hasIpaymuDirect ? null : (paymentUrlByOrderId.get(orderId) || null);
                const paymentEntry = buildBuyerPaymentEntryWithTargetPath(orderId, displayStatuses, paymentUrl);
                const paymentCode = duitkuPaymentCodeByOrderId.get(orderId) ?? null;
                const paymentMethod = row.payment_method ?? row.paymentMethod ?? null;
                const paymentMethodLabel = resolveBuyerPaymentMethodDisplay({
                    paymentMethod,
                    paymentCode,
                });
                const contract = buildBuyerOrderContractPayload({
                    orderId,
                    orderStatus: row.status ?? null,
                    paymentStatus: row.payment_status ?? row.paymentStatus ?? "UNPAID",
                    paymentMethod,
                    displayStatuses,
                    fulfillmentStatuses: paymentGroups.map((group) => group.fulfillmentStatus),
                    statusSummaryOverride: aggregateStatusSummary,
                    paymentUrl,
                });
                const orderItems = itemsByOrderId.get(orderId) ?? [];
                const totalItemsCount = orderItems.reduce((acc, it) => acc + (Number(it.quantity) || 1), 0);
                const isReviewed = orderItems.length > 0 && orderItems.every((it) => it.isReviewed);
                return {
                    id: row.id,
                    invoiceNo: row.invoice_no ?? row.invoiceNo ?? null,
                    paymentUrl,
                    duitkuPaymentUrl: paymentUrl,
                    checkoutMode: String(row.checkout_mode ?? row.checkoutMode ?? "LEGACY")
                        .toUpperCase()
                        .trim() || "LEGACY",
                    status: toCanonicalOrderStatus(row.status ?? null),
                    paymentStatus: String(row.payment_status ?? row.paymentStatus ?? "UNPAID")
                        .toUpperCase()
                        .trim() || "UNPAID",
                    paymentStatusMeta: buildPaymentStatusMeta(row.payment_status ?? row.paymentStatus ?? "UNPAID"),
                    totalAmount: Number(row.total_amount ?? row.totalAmount ?? 0),
                    shipping: Number(row.shipping_amount ?? row.shippingAmount ?? 0),
                    createdAt: row.created_at ?? row.createdAt ?? null,
                    paymentMethod,
                    paymentMethodLabel,
                    paymentCode,
                    paymentEntry,
                    contract,
                    items: orderItems,
                    itemsCount: totalItemsCount,
                    isReviewed,
                    storeNames: Array.from(new Set(paymentGroups
                        .map((group) => group.storeName)
                        .filter((name) => typeof name === "string" && name.trim().length > 0))),
                    stores: paymentGroups
                        .map((group) => ({
                        id: group.storeId,
                        name: group.storeName,
                        slug: group.storeSlug,
                        whatsapp: group.storeWhatsapp || group.storePhone || null,
                        phone: group.storePhone || null,
                        fulfillmentStatus: group.fulfillmentStatus,
                    }))
                        .filter((group) => Boolean(group.name)),
                    storeWhatsapp: paymentGroups.find((g) => g.storeWhatsapp)?.storeWhatsapp ||
                        paymentGroups.find((g) => g.storePhone)?.storePhone ||
                        null,
                    storePhone: paymentGroups.find((g) => g.storePhone)?.storePhone || null,
                };
            }),
            meta: {
                page,
                limit,
                total,
                totalPages,
                hasPrev: page > 1,
                hasNext: page < totalPages,
            },
        });
    }
    catch (error) {
        next(error);
    }
});
const resolveMyOrderId = async (idParam, userId) => {
    const raw = String(idParam || "").trim();
    if (!raw)
        return null;
    const num = Number(raw);
    if (Number.isInteger(num) && num > 0)
        return num;
    const tpMatch = raw.match(/^TP-\d{6}-(\d+)(?:-S\d+)?$/i);
    if (tpMatch) {
        const parsed = Number(tpMatch[1]);
        if (Number.isInteger(parsed) && parsed > 0)
            return parsed;
    }
    try {
        const order = await Order.findOne({
            where: { invoiceNo: raw, userId },
            attributes: ["id"],
        });
        if (order)
            return Number(order.id || 0) || null;
    }
    catch {
        // ignore
    }
    return null;
};
// GET /api/store/orders/my/:id (auth)
router.get("/orders/my/:id", protect, async (req, res, next) => {
    try {
        const userId = getAuthUserId(req, res);
        if (!userId)
            return;
        const orderId = await resolveMyOrderId(req.params.id, userId);
        if (!orderId) {
            return res.status(400).json({ message: "Invalid order id." });
        }
        // Auto-expire order if deadline (1h-24h) has passed and still unpaid
        await expireOrderIfOverdue(orderId);
        const order = await Order.findOne({
            where: { id: orderId, userId },
            attributes: [
                "id",
                "invoiceNo",
                "checkoutMode",
                "status",
                "paymentStatus",
                "subtotalAmount",
                "shippingAmount",
                "serviceFeeAmount",
                "totalAmount",
                "couponCode",
                "discountAmount",
                "paymentMethod",
                "createdAt",
                "updatedAt",
                "shippingDetails",
                "customerName",
                "customerPhone",
                "customerAddress",
            ],
            include: [
                {
                    model: OrderItem,
                    as: "items",
                    attributes: [
                        "id",
                        "quantity",
                        "price",
                        "variantKey",
                        "variantLabel",
                        "variantSelections",
                        "skuSnapshot",
                        "barcodeSnapshot",
                        "imageSnapshot",
                        ["product_id", "productId"],
                    ],
                    include: [
                        {
                            model: Product,
                            as: "product",
                            attributes: ["id", "name"],
                        },
                    ],
                },
            ],
        });
        if (!order) {
            return res.status(404).json({ message: "Order not found" });
        }
        const legacyItems = (order.items ?? []).map((item) => ({
            id: item.id,
            productId: item.productId ?? item.get?.("productId") ?? item.product_id,
            name: item.product?.name ?? `Product #${item.productId || item.product_id || "-"}`,
            quantity: Number(item.quantity || 0),
            price: Number(item.price || 0),
            lineTotal: Number(item.price || 0) * Number(item.quantity || 0),
            variantKey: String(item.variantKey || "").trim() || null,
            variantLabel: String(item.variantLabel || "").trim() || null,
            variantSelections: normalizeOrderVariantSelectionsOutput(item.variantSelections),
            sku: String(item.skuSnapshot || "").trim() || null,
            barcode: String(item.barcodeSnapshot || "").trim() || null,
            image: normalizeUploadsUrl(item.imageSnapshot || null),
        }));
        const paymentGroups = await Suborder.findAll({
            where: { orderId },
            attributes: [
                "id",
                "suborderNumber",
                "paymentStatus",
                "fulfillmentStatus",
                "returnStatus",
                "returnReason",
                "returnNotes",
                "returnSolutionType",
                "returnBankDetails",
                "returnRequestedAt",
                "returnSellerNotes",
                "returnSellerRespondedAt",
                "returnAdminNotes",
                "returnAdminDecidedAt",
                "expiresAt",
                "paidAt",
                "createdAt",
                "updatedAt",
            ],
            include: [
                {
                    model: Store,
                    as: "store",
                    attributes: ["id", "name", "slug", "phone", "whatsapp"],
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
                        "variantKey",
                        "variantLabel",
                        "variantSelections",
                        "barcodeSnapshot",
                        "imageSnapshot",
                        "priceSnapshot",
                        "qty",
                        "totalPrice",
                    ],
                    required: false,
                    include: [
                        {
                            model: Product,
                            as: "product",
                            attributes: ["id", "name", "slug", "seo"],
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
                {
                    model: Payment,
                    as: "payments",
                    attributes: ["id", "status", "paymentType", "qrPayload", "expiresAt", "updatedAt"],
                    required: false,
                },
            ],
            order: [["id", "ASC"]],
        });
        const [latestPaymentCodeRows] = (await sequelize.query(`
          SELECT opae.payment_code AS paymentCode
          FROM order_payment_attempts opa
          INNER JOIN order_payment_attempt_events opae
            ON opae.payment_attempt_id = opa.id
          WHERE opa.order_id = ?
            AND opae.payment_code IS NOT NULL
            AND opae.payment_code <> ''
          ORDER BY opae.last_received_at DESC, opae.updated_at DESC, opae.id DESC
          LIMIT 1
        `, { replacements: [orderId] }));
        const paymentCode = Array.isArray(latestPaymentCodeRows) && latestPaymentCodeRows[0]?.paymentCode
            ? String(latestPaymentCodeRows[0].paymentCode).trim()
            : null;
        const ipaymuDirectInstruction = paymentGroups
            .flatMap((sub) => (Array.isArray(sub?.payments) ? sub.payments : []))
            .map((p) => parseIpaymuDirectInstruction(p?.qrPayload))
            .find(Boolean) || null;
        const orderPaymentMethod = order.paymentMethod ?? "COD";
        const orderPaymentMethodLabel = resolveBuyerPaymentMethodDisplay({
            paymentMethod: orderPaymentMethod,
            paymentCode,
            ipaymuDirectLabel: ipaymuDirectInstruction?.channelLabel || null,
        });
        const snapshotItems = mapSuborderSnapshotItemsForBuyerDetail(paymentGroups);
        const items = snapshotItems.length > 0 ? snapshotItems : legacyItems;
        const detailProductIds = items
            .map((it) => Number(it.productId))
            .filter((pid) => Number.isFinite(pid) && pid > 0);
        let detailReviewedMap = new Map();
        if (detailProductIds.length > 0) {
            const reviewRows = (await sequelize.query(`SELECT id, product_id AS productId, rating
           FROM product_reviews
           WHERE user_id = :userId AND product_id IN (:productIds)`, {
                replacements: { userId, productIds: detailProductIds },
                type: QueryTypes.SELECT,
            }));
            for (const r of reviewRows) {
                detailReviewedMap.set(Number(r.productId), {
                    id: Number(r.id),
                    rating: Number(r.rating || 5),
                });
            }
        }
        for (const item of items) {
            const reviewInfo = detailReviewedMap.get(Number(item.productId));
            item.isReviewed = Boolean(reviewInfo);
            item.reviewId = reviewInfo?.id ?? null;
            item.rating = reviewInfo?.rating ?? null;
        }
        const isOrderReviewed = items.length > 0 && items.every((it) => it.isReviewed);
        const displayStatuses = paymentGroups.map((suborder) => {
            const payment = Array.isArray(suborder?.payments) ? suborder.payments[0] : null;
            return resolveBuyerFacingPaymentStatus({
                paymentStatus: payment?.status,
                suborderPaymentStatus: suborder?.paymentStatus,
                expiresAt: payment?.expiresAt ?? suborder?.expiresAt ?? null,
            });
        });
        const shippingReadModel = buildOrderShippingReadModel(paymentGroups);
        const aggregateStatusSummary = buildBuyerAggregateStatusSummary(paymentGroups.map((suborder) => {
            const payment = Array.isArray(suborder?.payments) ? suborder.payments[0] : null;
            const paymentStatus = String(suborder?.paymentStatus || "UNPAID").trim().toUpperCase() || "UNPAID";
            const paymentReadModel = buildGroupedPaymentReadModel({
                paymentStatus: payment?.status || "CREATED",
                suborderPaymentStatus: paymentStatus,
                expiresAt: payment?.expiresAt ?? suborder?.expiresAt ?? null,
                hasPaymentRecord: Boolean(payment),
                missingPaymentReason: "Payment record not found for this suborder.",
            });
            const shippingSummary = shippingReadModel.suborders.get(Number(suborder?.id || 0)) ?? null;
            return {
                operationalTruth: buildSplitOperationalTruth({
                    paymentStatus,
                    paymentReadModel,
                    shipmentReadModel: shippingSummary,
                }),
            };
        }));
        let paymentUrl = null;
        let latestMerchantOrderId = null;
        let latestProviderReference = null;
        let latestAttemptStatus = null;
        let latestAttemptProvider = null;
        let latestAttemptCancelledAt = null;
        let latestAttemptExpiredAt = null;
        try {
            const latestAttempt = await OrderPaymentAttempt.findOne({
                where: { orderId },
                order: [["id", "DESC"]],
                attributes: [
                    "id",
                    "provider",
                    "status",
                    "paymentUrl",
                    "expiresAt",
                    "merchantOrderId",
                    "providerReference",
                    "cancelledAt",
                    "expiredAt",
                ],
            });
            if (latestAttempt) {
                latestMerchantOrderId = latestAttempt.merchantOrderId || null;
                latestProviderReference = latestAttempt.providerReference || null;
                latestAttemptStatus = latestAttempt.status || null;
                latestAttemptProvider = latestAttempt.provider || null;
                latestAttemptCancelledAt = latestAttempt.cancelledAt || null;
                latestAttemptExpiredAt = latestAttempt.expiredAt || null;
                const attemptExpMs = latestAttempt.expiresAt
                    ? new Date(latestAttempt.expiresAt).getTime()
                    : null;
                const isNotExpired = !attemptExpMs || !Number.isFinite(attemptExpMs) || attemptExpMs > Date.now();
                if (!ipaymuDirectInstruction &&
                    isNotExpired &&
                    ["CREATED", "PENDING"].includes(String(latestAttempt.status || "").toUpperCase())) {
                    paymentUrl = latestAttempt.paymentUrl || null;
                }
            }
        }
        catch (err) {
            console.warn("[store.orders.my/:id] failed to query OrderPaymentAttempt", err);
        }
        const gatewayTransactionRef = latestProviderReference ||
            (ipaymuDirectInstruction?.transactionId ? String(ipaymuDirectInstruction.transactionId) : null) ||
            null;
        const paymentEntryWithPath = buildBuyerPaymentEntryWithTargetPath(orderId, displayStatuses, paymentUrl);
        const subtotal = items.reduce((sum, item) => sum + Number(item.lineTotal || 0), 0);
        const amounts = resolveOrderAmountSnapshot(order, subtotal);
        const tax = 0;
        const contract = buildBuyerOrderContractPayload({
            orderId,
            orderStatus: order.status,
            paymentStatus: String(order.paymentStatus || order.get?.("paymentStatus") || "UNPAID")
                .toUpperCase()
                .trim() || "UNPAID",
            paymentMethod: order.paymentMethod ?? "COD",
            displayStatuses,
            fulfillmentStatuses: paymentGroups.map((suborder) => suborder?.fulfillmentStatus),
            statusSummaryOverride: aggregateStatusSummary,
            paymentUrl,
        });
        return res.json({
            data: {
                id: order.id,
                ref: order.invoiceNo || String(order.id),
                invoiceNo: order.invoiceNo,
                compactOrderNo: formatCompactOrderNumber(order.invoiceNo, order.id, order.createdAt),
                merchantOrderId: latestMerchantOrderId || order.invoiceNo,
                gatewayOrderId: latestMerchantOrderId || order.invoiceNo,
                gatewayTransactionRef,
                paymentAttemptStatus: latestAttemptStatus,
                paymentProvider: latestAttemptProvider,
                cancelledAt: latestAttemptCancelledAt,
                expiredAt: latestAttemptExpiredAt,
                paymentUrl,
                duitkuPaymentUrl: paymentUrl,
                checkoutMode: String(order.checkoutMode || order.get?.("checkoutMode") || "LEGACY")
                    .toUpperCase()
                    .trim() || "LEGACY",
                status: toCanonicalOrderStatus(order.status),
                paymentStatus: String(order.paymentStatus || order.get?.("paymentStatus") || "UNPAID")
                    .toUpperCase()
                    .trim() || "UNPAID",
                paymentStatusMeta: buildPaymentStatusMeta(order.paymentStatus || order.get?.("paymentStatus") || "UNPAID"),
                totalAmount: amounts.total,
                subtotal: amounts.subtotal,
                subtotalAmount: amounts.subtotal,
                discount: amounts.discount,
                tax,
                shipping: amounts.shipping,
                serviceFeeAmount: amounts.serviceFee,
                total: amounts.total,
                grandTotal: amounts.total,
                couponCode: order.couponCode ?? null,
                paymentMethod: orderPaymentMethod,
                paymentMethodLabel: orderPaymentMethodLabel,
                paymentCode,
                ...(ipaymuDirectInstruction ? { ipaymuDirectInstruction } : {}),
                shipmentCount: shippingReadModel.shipmentCount,
                shippingStatus: shippingReadModel.shippingStatus,
                shippingStatusMeta: shippingReadModel.shippingStatusMeta,
                latestTrackingEvent: shippingReadModel.latestTrackingEvent,
                hasActiveShipment: shippingReadModel.hasActiveShipment,
                hasTrackingNumber: shippingReadModel.hasTrackingNumber,
                usedLegacyFallback: shippingReadModel.usedLegacyFallback,
                shipmentAuditMeta: shippingReadModel.shipmentAuditMeta,
                suborderShipmentSummary: shippingReadModel.suborderShipmentSummary,
                shipments: shippingReadModel.shipments,
                paymentEntry: paymentEntryWithPath,
                contract,
                createdAt: order.createdAt,
                updatedAt: order.updatedAt || null,
                shippingDetails: normalizeShippingDetailsOutput(order.shippingDetails ??
                    order.get?.("shippingDetails") ??
                    order.shipping_details ??
                    order.get?.("shipping_details") ??
                    null),
                customerName: order.customerName ?? null,
                customerPhone: order.customerPhone ?? null,
                customerAddress: order.customerAddress ?? null,
                items,
                isReviewed: isOrderReviewed,
                storeSplits: paymentGroups.map((sub) => ({
                    id: sub.id,
                    suborderNumber: sub.suborderNumber || null,
                    storeId: sub.store?.id || sub.storeId,
                    storeName: sub.store?.name || null,
                    storeSlug: sub.store?.slug || null,
                    storePhone: sub.store?.phone || null,
                    storeWhatsapp: sub.store?.whatsapp || null,
                    fulfillmentStatus: sub.fulfillmentStatus,
                    paymentStatus: sub.paymentStatus,
                    returnStatus: sub.returnStatus || "NONE",
                    returnReason: sub.returnReason || null,
                    returnNotes: sub.returnNotes || null,
                    returnSolutionType: sub.returnSolutionType || null,
                    returnBankDetails: sub.returnBankDetails || null,
                    returnRequestedAt: sub.returnRequestedAt || null,
                    returnSellerNotes: sub.returnSellerNotes || null,
                    returnSellerRespondedAt: sub.returnSellerRespondedAt || null,
                    returnAdminNotes: sub.returnAdminNotes || null,
                    returnAdminDecidedAt: sub.returnAdminDecidedAt || null,
                    paidAt: sub.paidAt || (Array.isArray(sub.payments) && sub.payments[0]?.status === "PAID" ? sub.payments[0].updatedAt : null),
                    createdAt: sub.createdAt,
                    updatedAt: sub.updatedAt,
                })),
            },
        });
    }
    catch (error) {
        next(error);
    }
});
// POST /api/store/orders/my/:id/cancel (auth)
router.post("/orders/my/:id/cancel", protect, async (req, res, next) => {
    try {
        const userId = getAuthUserId(req, res);
        if (!userId)
            return;
        const orderId = await resolveMyOrderId(req.params.id, userId);
        if (!orderId) {
            return res.status(400).json({ success: false, message: "Invalid order id." });
        }
        const order = await Order.findOne({
            where: { id: orderId, userId },
            attributes: ["id", "invoiceNo", "status", "paymentStatus"],
        });
        if (!order) {
            return res.status(404).json({ success: false, message: "Pesanan tidak ditemukan." });
        }
        const currentStatus = String(order.status || "pending").toLowerCase().trim();
        const currentPaymentStatus = String(order.paymentStatus || "UNPAID").toUpperCase().trim();
        if (["complete", "completed", "delivered", "shipping", "shipped"].includes(currentStatus)) {
            return res.status(409).json({
                success: false,
                message: "Pesanan yang sedang dikirim atau telah selesai tidak dapat dibatalkan.",
            });
        }
        if (currentPaymentStatus === "PAID") {
            return res.status(409).json({
                success: false,
                message: "Pesanan yang sudah dibayar tidak dapat dibatalkan secara langsung.",
            });
        }
        if (currentStatus === "cancelled") {
            return res.json({
                success: true,
                message: "Pesanan sudah dibatalkan sebelumnya.",
                data: { orderId, status: "cancelled" },
            });
        }
        const result = await cancelOrderAndRestoreStock(orderId, { type: "BUYER", id: userId }, "Dibatalkan oleh pembeli dari halaman rincian pesanan.");
        return res.json({
            success: true,
            message: "Pesanan berhasil dibatalkan.",
            data: result,
        });
    }
    catch (error) {
        console.error("[store/orders/my/:id/cancel] error", error);
        return res.status(500).json({
            success: false,
            message: error?.message || "Gagal membatalkan pesanan.",
        });
    }
});
// POST /api/store/orders/my/:id/confirm-receipt (auth)
router.post("/orders/my/:id/confirm-receipt", protect, async (req, res, next) => {
    try {
        const userId = getAuthUserId(req, res);
        if (!userId)
            return;
        const orderId = await resolveMyOrderId(req.params.id, userId);
        if (!orderId) {
            return res.status(400).json({ success: false, message: "Invalid order id." });
        }
        const order = await Order.findOne({
            where: { id: orderId, userId },
        });
        if (!order) {
            return res.status(404).json({ success: false, message: "Pesanan tidak ditemukan." });
        }
        const currentStatus = String(order.status || "").toLowerCase().trim();
        if (currentStatus === "completed" || currentStatus === "complete") {
            return res.json({
                success: true,
                message: "Pesanan sudah berstatus selesai dikonfirmasi.",
                data: { orderId, status: "completed" },
            });
        }
        if (currentStatus === "cancelled") {
            return res.status(409).json({
                success: false,
                message: "Pesanan yang dibatalkan tidak dapat dikonfirmasi diterima.",
            });
        }
        // Check if any suborder has an active return request
        const activeReturnsCount = await Suborder.count({
            where: {
                orderId,
                returnStatus: { [Op.in]: ["RETURN_REQUESTED", "RETURN_DISPUTED"] },
            },
        });
        if (activeReturnsCount > 0) {
            return res.status(400).json({
                success: false,
                message: "Tidak dapat mengonfirmasi pesanan saat ada pengajuan pengembalian barang/dana yang masih aktif. Selesaikan komplain terlebih dahulu.",
            });
        }
        // 1. Update Order status to completed
        await order.update({
            status: "completed",
        });
        // 2. Update all active Suborders to DELIVERED
        await Suborder.update({
            fulfillmentStatus: "DELIVERED",
        }, {
            where: {
                orderId,
                fulfillmentStatus: { [Op.ne]: "CANCELLED" },
            },
        });
        // 3. Update all active Shipments to DELIVERED
        await Shipment.update({
            status: "DELIVERED",
        }, {
            where: {
                orderId,
                status: { [Op.notIn]: ["CANCELLED", "RETURNED"] },
            },
        });
        // 4. Record tracking event if shipment exists
        const shipments = await Shipment.findAll({ where: { orderId } });
        for (const sh of shipments) {
            await TrackingEvent.create({
                shipmentId: sh.id,
                eventType: "DELIVERED",
                eventLabel: "Pesanan Diterima oleh Pembeli",
                eventDescription: "Pembeli telah mengonfirmasi bahwa pesanan telah diterima dengan baik. Transaksi selesai dan dana penjualan diteruskan ke Saldo Toko penjual.",
                source: "CLIENT",
                occurredAt: new Date(),
            }).catch(() => { });
        }
        return res.json({
            success: true,
            message: "Konfirmasi penerimaan pesanan berhasil. Terima kasih! Dana penjualan telah diteruskan ke toko penjual.",
            data: {
                orderId,
                status: "completed",
                fulfillmentStatus: "DELIVERED",
            },
        });
    }
    catch (error) {
        console.error("[store/orders/my/:id/confirm-receipt] error", error);
        return res.status(500).json({
            success: false,
            message: error?.message || "Gagal mengonfirmasi penerimaan pesanan.",
        });
    }
});
// POST /api/store/orders/my/:id/return-request (auth)
router.post("/orders/my/:id/return-request", protect, async (req, res, next) => {
    try {
        const userId = getAuthUserId(req, res);
        if (!userId)
            return;
        const orderId = await resolveMyOrderId(req.params.id, userId);
        if (!orderId) {
            return res.status(400).json({ success: false, message: "Invalid order id." });
        }
        const { suborderId, reasonCode, reason, solutionType, notes, bankDetails, requestedAmount, evidence, } = req.body || {};
        const order = await Order.findOne({
            where: { id: orderId, userId },
        });
        if (!order) {
            return res.status(404).json({ success: false, message: "Pesanan tidak ditemukan." });
        }
        // Find the suborder
        let suborder = null;
        if (suborderId) {
            suborder = await Suborder.findOne({
                where: { id: Number(suborderId), orderId },
            });
        }
        else {
            suborder = await Suborder.findOne({
                where: { orderId },
            });
        }
        if (!suborder) {
            return res.status(404).json({ success: false, message: "Suborder toko tidak ditemukan." });
        }
        const currentReturnStatus = String(suborder.returnStatus || "NONE").toUpperCase();
        if ([
            "RETURN_REQUESTED",
            "SELLER_OFFERED_PARTIAL",
            "WAITING_RETURN_SHIPPING",
            "RETURN_IN_TRANSIT",
            "RETURN_DISPUTED",
            "NEED_MORE_INFO",
        ].includes(currentReturnStatus)) {
            return res.status(400).json({
                success: false,
                message: "Pengajuan pengembalian untuk pesanan ini sedang aktif diproses.",
            });
        }
        if (currentReturnStatus === "REFUNDED" || currentReturnStatus === "PARTIAL_REFUNDED") {
            return res.status(400).json({
                success: false,
                message: "Pesanan ini sudah selesai dikembalikan dan dana telah direfund.",
            });
        }
        const rawReason = String(reason || reasonCode || "").trim();
        if (!rawReason) {
            return res.status(400).json({
                success: false,
                message: "Harap pilih alasan pengembalian barang & dana.",
            });
        }
        const rawBankDetails = String(bankDetails || "").trim();
        if (!rawBankDetails) {
            return res.status(400).json({
                success: false,
                message: "Harap cantumkan informasi rekening bank atau e-wallet untuk pengembalian dana.",
            });
        }
        const resolvedSolutionType = String(solutionType || "REFUND_ONLY").toUpperCase() === "RETURN_AND_REFUND"
            ? "RETURN_AND_REFUND"
            : "REFUND_ONLY";
        const suborderTotal = Number(suborder.totalAmount || 0);
        const parsedRequestedAmount = Number(requestedAmount);
        const finalRequestedAmount = Number.isFinite(parsedRequestedAmount) && parsedRequestedAmount > 0
            ? Math.min(parsedRequestedAmount, suborderTotal)
            : suborderTotal;
        const evidenceList = Array.isArray(evidence)
            ? evidence.map((item) => String(item).trim()).filter(Boolean)
            : evidence
                ? [String(evidence).trim()]
                : [];
        const sellerSlaDeadline = new Date(Date.now() + 48 * 3600 * 1000); // SLA 2x24 Jam Penjual
        await suborder.update({
            returnStatus: "RETURN_REQUESTED",
            returnReason: rawReason,
            returnNotes: String(notes || "").trim(),
            returnSolutionType: resolvedSolutionType,
            returnBankDetails: rawBankDetails,
            returnRequestedAmount: finalRequestedAmount,
            returnBuyerEvidence: evidenceList,
            returnSlaStage: "SELLER_RESPONSE",
            returnSlaDeadline: sellerSlaDeadline,
            returnRequestedAt: new Date(),
        });
        // Find shipment to record tracking event
        const shipment = await Shipment.findOne({
            where: { suborderId: suborder.id },
        });
        if (shipment) {
            await TrackingEvent.create({
                shipmentId: shipment.id,
                eventType: "RETURN_REQUESTED",
                eventLabel: "Pengajuan Pengembalian Barang & Dana",
                eventDescription: `Pembeli mengajukan pengembalian dengan alasan: "${rawReason}". Nominal yang diminta: Rp ${finalRequestedAmount.toLocaleString("id-ID")}. Rekening refund: ${rawBankDetails}. Dana pesanan dibekukan di Escrow TP Preneurs. SLA Respons Penjual: 2x24 Jam.`,
                source: "CLIENT",
                occurredAt: new Date(),
            }).catch(() => { });
        }
        return res.json({
            success: true,
            message: "Pengajuan pengembalian berhasil dikirim ke Penjual. Penjual diberikan batas waktu SLA 2x24 jam untuk merespon (Setujui, Negosiasi Parsial, atau Banding ke Admin).",
            data: {
                suborderId: suborder.id,
                returnStatus: "RETURN_REQUESTED",
                returnReason: rawReason,
                returnSolutionType: resolvedSolutionType,
                returnBankDetails: rawBankDetails,
                returnRequestedAmount: finalRequestedAmount,
                returnBuyerEvidence: evidenceList,
                returnSlaDeadline: sellerSlaDeadline,
                returnRequestedAt: suborder.returnRequestedAt,
            },
        });
    }
    catch (error) {
        console.error("[store/orders/my/:id/return-request] error", error);
        return res.status(500).json({
            success: false,
            message: error?.message || "Gagal mengajukan pengembalian barang & dana.",
        });
    }
});
// POST /api/store/orders/my/:id/return-shipping (auth - input resi pengembalian fisik)
router.post("/orders/my/:id/return-shipping", protect, async (req, res, next) => {
    try {
        const userId = getAuthUserId(req, res);
        if (!userId)
            return;
        const orderId = await resolveMyOrderId(req.params.id, userId);
        if (!orderId) {
            return res.status(400).json({ success: false, message: "Invalid order id." });
        }
        const { suborderId, courier, trackingNumber } = req.body || {};
        const courierClean = String(courier || "").trim();
        const trackingClean = String(trackingNumber || "").trim();
        if (!courierClean || !trackingClean) {
            return res.status(400).json({
                success: false,
                message: "Nama kurir ekspedisi dan nomor resi pengiriman wajib diisi.",
            });
        }
        let suborder = null;
        if (suborderId) {
            suborder = await Suborder.findOne({ where: { id: Number(suborderId), orderId } });
        }
        else {
            suborder = await Suborder.findOne({ where: { orderId } });
        }
        if (!suborder) {
            return res.status(404).json({ success: false, message: "Suborder tidak ditemukan." });
        }
        const status = String(suborder.returnStatus || "").toUpperCase();
        if (status !== "WAITING_RETURN_SHIPPING") {
            return res.status(400).json({
                success: false,
                message: `Nomor resi hanya dapat diinput saat status pesanan adalah 'Menunggu Pengiriman Balik' (Status saat ini: ${status}).`,
            });
        }
        const inspectionDeadline = new Date(Date.now() + 72 * 3600 * 1000); // 3x24 Jam Penjual Cek Fisik
        await suborder.update({
            returnStatus: "RETURN_IN_TRANSIT",
            returnCourier: courierClean,
            returnTrackingNumber: trackingClean,
            returnShippedAt: new Date(),
            returnSlaStage: "SELLER_INSPECTION",
            returnSlaDeadline: inspectionDeadline,
        });
        const shipment = await Shipment.findOne({ where: { suborderId: suborder.id } });
        if (shipment) {
            await TrackingEvent.create({
                shipmentId: shipment.id,
                eventType: "RETURN_IN_TRANSIT",
                eventLabel: "Barang Retur Sedang Dikirim Balik oleh Pembeli",
                eventDescription: `Pembeli telah mengirimkan barang retur via ${courierClean} dengan nomor resi ${trackingClean}. Penjual memiliki batas waktu inspeksi fisik (SLA 3x24 jam).`,
                source: "CLIENT",
                occurredAt: new Date(),
            }).catch(() => { });
        }
        return res.json({
            success: true,
            message: "Nomor resi retur berhasil disimpan. Paket dalam perjalanan kembali ke penjual.",
            data: {
                suborderId: suborder.id,
                returnStatus: "RETURN_IN_TRANSIT",
                returnCourier: courierClean,
                returnTrackingNumber: trackingClean,
                returnSlaDeadline: inspectionDeadline,
            },
        });
    }
    catch (error) {
        console.error("[store/orders/my/:id/return-shipping] error", error);
        return res.status(500).json({
            success: false,
            message: error?.message || "Gagal menyimpan resi pengembalian.",
        });
    }
});
// POST /api/store/orders/my/:id/return-offer-response (auth - terima/tolak penawaran parsial penjual)
router.post("/orders/my/:id/return-offer-response", protect, async (req, res, next) => {
    try {
        const userId = getAuthUserId(req, res);
        if (!userId)
            return;
        const orderId = await resolveMyOrderId(req.params.id, userId);
        if (!orderId) {
            return res.status(400).json({ success: false, message: "Invalid order id." });
        }
        const { suborderId, accept } = req.body || {};
        const isAccepted = Boolean(accept);
        let suborder = null;
        if (suborderId) {
            suborder = await Suborder.findOne({ where: { id: Number(suborderId), orderId } });
        }
        else {
            suborder = await Suborder.findOne({ where: { orderId } });
        }
        if (!suborder) {
            return res.status(404).json({ success: false, message: "Suborder tidak ditemukan." });
        }
        const status = String(suborder.returnStatus || "").toUpperCase();
        if (status !== "SELLER_OFFERED_PARTIAL") {
            return res.status(400).json({
                success: false,
                message: `Penawaran penjual hanya dapat direspon saat status 'Penjual Menawarkan Refund Sebagian' (Status saat ini: ${status}).`,
            });
        }
        const shipment = await Shipment.findOne({ where: { suborderId: suborder.id } });
        if (isAccepted) {
            const approvedAmount = Number(suborder.returnSellerOfferAmount || 0);
            await suborder.update({
                returnStatus: "PARTIAL_REFUNDED",
                returnApprovedRefundAmount: approvedAmount,
                returnRefundTransferredAt: new Date(),
                returnSlaStage: null,
                returnSlaDeadline: null,
            });
            if (shipment) {
                await TrackingEvent.create({
                    shipmentId: shipment.id,
                    eventType: "PARTIAL_REFUNDED",
                    eventLabel: "Pembeli Menerima Penawaran Refund Sebagian",
                    eventDescription: `Pembeli menyetujui penawaran refund sebagian sebesar Rp ${approvedAmount.toLocaleString("id-ID")}. Sisa dana transaksi dilepaskan ke saldo penjual. Kasus selesai.`,
                    source: "CLIENT",
                    occurredAt: new Date(),
                }).catch(() => { });
            }
            return res.json({
                success: true,
                message: "Penawaran penjual diterima. Pengembalian dana sebagian berhasil diproses.",
                data: {
                    suborderId: suborder.id,
                    returnStatus: "PARTIAL_REFUNDED",
                    returnApprovedRefundAmount: approvedAmount,
                },
            });
        }
        else {
            // Buyer rejected offer -> escalate to Admin dispute
            const adminDeadline = new Date(Date.now() + 72 * 3600 * 1000);
            await suborder.update({
                returnStatus: "RETURN_DISPUTED",
                returnSlaStage: "ADMIN_DISPUTE",
                returnSlaDeadline: adminDeadline,
            });
            if (shipment) {
                await TrackingEvent.create({
                    shipmentId: shipment.id,
                    eventType: "RETURN_DISPUTED",
                    eventLabel: "Pembeli Menolak Penawaran Parsial - Kasus Naik ke Admin",
                    eventDescription: "Pembeli menolak penawaran kompensasi sebagian penjual. Kasus diteruskan ke Mediasi Admin Platform TP Preneurs (SLA 3 Hari Kerja).",
                    source: "CLIENT",
                    occurredAt: new Date(),
                }).catch(() => { });
            }
            return res.json({
                success: true,
                message: "Penawaran ditolak. Sengketa telah diteruskan ke Admin TP Preneurs untuk mediasi.",
                data: {
                    suborderId: suborder.id,
                    returnStatus: "RETURN_DISPUTED",
                    returnSlaDeadline: adminDeadline,
                },
            });
        }
    }
    catch (error) {
        console.error("[store/orders/my/:id/return-offer-response] error", error);
        return res.status(500).json({
            success: false,
            message: error?.message || "Gagal merespon penawaran penjual.",
        });
    }
});
// POST /api/store/orders/my/:id/return-additional-evidence (auth - unggah bukti tambahan saat NEED_MORE_INFO)
router.post("/orders/my/:id/return-additional-evidence", protect, async (req, res, next) => {
    try {
        const userId = getAuthUserId(req, res);
        if (!userId)
            return;
        const orderId = await resolveMyOrderId(req.params.id, userId);
        if (!orderId) {
            return res.status(400).json({ success: false, message: "Invalid order id." });
        }
        const { suborderId, evidence, notes } = req.body || {};
        let suborder = null;
        if (suborderId) {
            suborder = await Suborder.findOne({ where: { id: Number(suborderId), orderId } });
        }
        else {
            suborder = await Suborder.findOne({ where: { orderId } });
        }
        if (!suborder) {
            return res.status(404).json({ success: false, message: "Suborder tidak ditemukan." });
        }
        const status = String(suborder.returnStatus || "").toUpperCase();
        const target = String(suborder.returnAdminInfoTarget || "").toUpperCase();
        if (status !== "NEED_MORE_INFO" || target !== "BUYER") {
            return res.status(400).json({
                success: false,
                message: "Bukti tambahan hanya dapat diunggah jika Admin meminta klarifikasi dari pihak Pembeli.",
            });
        }
        const currentEvidence = Array.isArray(suborder.returnBuyerEvidence)
            ? suborder.returnBuyerEvidence
            : [];
        const newItems = Array.isArray(evidence)
            ? evidence.map((item) => String(item).trim()).filter(Boolean)
            : evidence
                ? [String(evidence).trim()]
                : [];
        const combinedEvidence = Array.from(new Set([...currentEvidence, ...newItems]));
        const noteStr = String(notes || "").trim();
        const adminDeadline = new Date(Date.now() + 72 * 3600 * 1000);
        await suborder.update({
            returnStatus: "RETURN_DISPUTED",
            returnBuyerEvidence: combinedEvidence,
            returnNotes: suborder.returnNotes
                ? `${suborder.returnNotes}\n[Bukti Tambahan]: ${noteStr || "-"}`
                : noteStr,
            returnSlaStage: "ADMIN_DISPUTE",
            returnSlaDeadline: adminDeadline,
        });
        const shipment = await Shipment.findOne({ where: { suborderId: suborder.id } });
        if (shipment) {
            await TrackingEvent.create({
                shipmentId: shipment.id,
                eventType: "RETURN_DISPUTED",
                eventLabel: "Pembeli Mengunggah Bukti Tambahan",
                eventDescription: `Pembeli melengkapi bukti tambahan sesuai permintaan Admin. Catatan: ${noteStr || "-"}. Berkas diteruskan kembali ke antrean Mediasi Admin.`,
                source: "CLIENT",
                occurredAt: new Date(),
            }).catch(() => { });
        }
        return res.json({
            success: true,
            message: "Bukti tambahan berhasil diunggah. Kasus kembali ditinjau oleh Admin TP Preneurs.",
            data: {
                suborderId: suborder.id,
                returnStatus: "RETURN_DISPUTED",
                returnBuyerEvidence: combinedEvidence,
            },
        });
    }
    catch (error) {
        console.error("[store/orders/my/:id/return-additional-evidence] error", error);
        return res.status(500).json({
            success: false,
            message: error?.message || "Gagal mengunggah bukti tambahan.",
        });
    }
});
// POST /api/store/orders/my/:id/pay (auth)
router.post("/orders/my/:id/pay", protect, async (req, res, next) => {
    try {
        const userId = getAuthUserId(req, res);
        if (!userId)
            return;
        const orderId = await resolveMyOrderId(req.params.id, userId);
        if (!orderId) {
            return res.status(400).json({ success: false, message: "Invalid order id." });
        }
        // Check if order has expired
        await expireOrderIfOverdue(orderId);
        const order = await Order.findOne({
            where: { id: orderId, userId },
            attributes: [
                "id",
                "invoiceNo",
                "status",
                "paymentStatus",
                "totalAmount",
                "paymentMethod",
                "customerName",
                "customerPhone",
            ],
        });
        if (!order) {
            return res.status(404).json({ success: false, message: "Pesanan tidak ditemukan." });
        }
        const currentStatus = String(order.status || "pending").toLowerCase().trim();
        const currentPaymentStatus = String(order.paymentStatus || "UNPAID").toUpperCase().trim();
        if (currentStatus === "cancelled" || currentPaymentStatus === "EXPIRED") {
            return res.status(409).json({
                success: false,
                message: "Pesanan ini sudah dibatalkan atau kedaluwarsa.",
            });
        }
        if (currentPaymentStatus === "PAID") {
            return res.status(409).json({
                success: false,
                message: "Pesanan ini sudah berhasil dibayar.",
            });
        }
        const rawRequestedMethodStr = typeof req.body?.paymentMethod === "string" ? req.body.paymentMethod.trim() : "";
        const rawIpaymuChannelStr = typeof req.body?.ipaymuPaymentChannel === "string"
            ? req.body.ipaymuPaymentChannel.trim()
            : typeof req.body?.paymentChannel === "string"
                ? req.body.paymentChannel.trim()
                : rawRequestedMethodStr.includes(":")
                    ? rawRequestedMethodStr
                    : "";
        const requestedPaymentMethod = rawRequestedMethodStr && !rawRequestedMethodStr.includes(":")
            ? normalizeDuitkuPaymentMethodCode(rawRequestedMethodStr)
            : null;
        const forceNew = Boolean(req.body?.forceNew || requestedPaymentMethod || rawIpaymuChannelStr);
        // Find existing active (non-expired) payment attempt if NOT forcing a new session or changing payment method
        if (!forceNew) {
            let activeAttempt = null;
            try {
                activeAttempt = await OrderPaymentAttempt.findOne({
                    where: {
                        orderId,
                        status: { [Op.in]: ["CREATED", "PENDING"] },
                    },
                    order: [["id", "DESC"]],
                });
            }
            catch (e) {
                // Graceful
            }
            const attemptExpMs = activeAttempt?.expiresAt
                ? new Date(activeAttempt.expiresAt).getTime()
                : null;
            const isAttemptStillValid = Boolean(activeAttempt) &&
                (!attemptExpMs || !Number.isFinite(attemptExpMs) || attemptExpMs > Date.now());
            if (isAttemptStillValid && activeAttempt.paymentUrl) {
                return res.json({
                    success: true,
                    paymentUrl: activeAttempt.paymentUrl,
                    paymentMethod: order.paymentMethod,
                    provider: activeAttempt.provider,
                });
            }
            if (isAttemptStillValid && String(activeAttempt.provider || "").toUpperCase() === "IPAYMU") {
                // Check if this order has a live IPAYMU_DIRECT instruction saved on Payment
                const suborderIds = (await Suborder.findAll({ where: { orderId }, attributes: ["id"] })).map((s) => Number(s.id));
                if (suborderIds.length > 0) {
                    const directPayment = await Payment.findOne({
                        where: {
                            suborderId: { [Op.in]: suborderIds },
                            paymentType: "IPAYMU_DIRECT",
                        },
                        order: [["id", "DESC"]],
                    });
                    const directInstruction = parseIpaymuDirectInstruction(directPayment?.qrPayload);
                    if (directInstruction) {
                        return res.json({
                            success: true,
                            provider: "IPAYMU",
                            paymentType: "IPAYMU_DIRECT",
                            redirectToPaymentPage: true,
                            paymentPagePath: `/user/my-orders/${orderId}/payment`,
                            paymentMethod: directInstruction.channelLabel || order.paymentMethod,
                            ipaymuDirectInstruction: directInstruction,
                        });
                    }
                }
            }
        }
        // Resolve active gateway config (supports both Duitku POP and iPaymu)
        const dbSettings = await getPersistedStoreSettings();
        const protocol = req.headers["x-forwarded-proto"]?.split(",")[0].trim() || req.protocol;
        const reqOrigin = req.get("host") ? `${protocol}://${req.get("host")}` : "";
        let finalBaseUrl = process.env.PUBLIC_BASE_URL || reqOrigin;
        if (finalBaseUrl && !/^https?:\/\//i.test(finalBaseUrl)) {
            finalBaseUrl = `https://${finalBaseUrl}`;
        }
        const syntheticEnv = {
            ...process.env,
            PUBLIC_BASE_URL: finalBaseUrl,
        };
        const duitkuConfig = resolveDuitkuConfig(syntheticEnv, dbSettings);
        const ipaymuConfig = resolveIpaymuConfig(syntheticEnv, dbSettings);
        const requestedGateway = String(req.body?.gateway || req.body?.provider || "")
            .trim()
            .toUpperCase();
        const orderMethodUpper = String(order.paymentMethod || "").toUpperCase();
        const wantsIpaymu = requestedGateway === "IPAYMU" ||
            (requestedGateway !== "DUITKU" &&
                (orderMethodUpper.includes("IPAYMU") || (!duitkuConfig.enabled && ipaymuConfig.enabled)));
        if (wantsIpaymu) {
            if (!ipaymuConfig.enabled && !ipaymuConfig.webhookEnabled) {
                return res.status(400).json({
                    success: false,
                    message: "Gerbang pembayaran iPaymu belum diaktifkan.",
                });
            }
            let user = null;
            try {
                user = await User.findByPk(userId, { attributes: ["id", "name", "email", "phoneNumber"] });
            }
            catch {
                try {
                    user = await User.findByPk(userId, { attributes: ["id", "name", "email"] });
                }
                catch {
                    user = null;
                }
            }
            const customerEmail = String(user?.email || "customer@tppreneurs.com").trim();
            const baseInvoiceNo = String(order.invoiceNo || `ORDER-${orderId}`);
            const orderExpiryMinutes = resolveOrderExpiryMinutes();
            const compactOrderRef = formatCompactOrderNumber(baseInvoiceNo, Number(orderId), order.createdAt);
            const parsedIpaymu = parseIpaymuCompoundChannelCode(rawIpaymuChannelStr);
            const ipaymuMethod = String(req.body?.ipaymuPaymentMethod || parsedIpaymu.paymentMethod || "").trim() ||
                undefined;
            const ipaymuChannel = parsedIpaymu.paymentChannel || undefined;
            const useDirect = ipaymuConfig.checkoutMode !== "hosted_redirect" &&
                supportsIpaymuDirectPayment(ipaymuMethod, ipaymuChannel);
            const attemptSuffix = `-IP-${Date.now().toString().slice(-4)}`;
            const attemptReferenceId = compactOrderRef.length + attemptSuffix.length > 50
                ? `${compactOrderRef.slice(0, 50 - attemptSuffix.length)}${attemptSuffix}`
                : `${compactOrderRef}${attemptSuffix}`;
            const buildUrlWithParams = (base, params) => {
                try {
                    const u = new URL(base);
                    for (const [k, v] of Object.entries(params))
                        u.searchParams.set(k, v);
                    return u.toString();
                }
                catch {
                    const sep = base.includes("?") ? "&" : "?";
                    return `${base}${sep}${new URLSearchParams(params).toString()}`;
                }
            };
            const finalAmount = Math.max(1, Math.floor(Number(order.totalAmount || 0)));
            const ipaymuClient = new IpaymuClient({ config: ipaymuConfig });
            let ipaymuReq = null;
            let ipaymuRes = null;
            let resolvedExpiresAt = null;
            let directInstructionPayload = null;
            if (useDirect) {
                const directTarget = normalizeIpaymuDirectChannelForApi(ipaymuMethod, ipaymuChannel);
                const created = await ipaymuClient.createDirectPayment({
                    referenceId: attemptReferenceId,
                    amount: finalAmount,
                    name: String(order.customerName || user?.name || "Customer").slice(0, 80),
                    email: customerEmail,
                    phone: String(order.customerPhone || user?.phoneNumber || "08000000000").trim() ||
                        "08000000000",
                    paymentMethod: directTarget.paymentMethod || ipaymuMethod || "va",
                    paymentChannel: directTarget.paymentChannel || ipaymuChannel || "bni",
                    product: [`Pesanan ${compactOrderRef} (TP Preneurs)`],
                    qty: ["1"],
                    price: [String(finalAmount)],
                    returnUrl: buildUrlWithParams(ipaymuConfig.returnUrl, {
                        provider: "ipaymu",
                        orderId: String(orderId),
                        referenceId: attemptReferenceId,
                    }),
                    cancelUrl: buildUrlWithParams(ipaymuConfig.cancelUrl, {
                        provider: "ipaymu",
                        orderId: String(orderId),
                        referenceId: attemptReferenceId,
                    }),
                    notifyUrl: ipaymuConfig.callbackUrl,
                    expired: orderExpiryMinutes,
                    expiredType: "minutes",
                    comments: `Pesanan ${compactOrderRef} (TP Preneurs)`,
                });
                ipaymuReq = created.request;
                ipaymuRes = created.response;
                if (ipaymuRes.ok && (ipaymuRes.paymentNo || ipaymuRes.qrString || ipaymuRes.qrImage)) {
                    if (ipaymuRes.expired) {
                        const parsedExp = new Date(ipaymuRes.expired.replace(" ", "T") + "+07:00");
                        if (!Number.isNaN(parsedExp.getTime()))
                            resolvedExpiresAt = parsedExp;
                    }
                    const resolvedVia = ipaymuRes.via || directTarget.paymentMethod || "va";
                    const resolvedChannel = ipaymuRes.channel || directTarget.paymentChannel || "bni";
                    const channelLabel = resolveIpaymuPaymentMethodDisplay({
                        via: resolvedVia,
                        channel: resolvedChannel,
                        fallback: ipaymuRes.paymentName || "iPaymu",
                    });
                    directInstructionPayload = {
                        type: "IPAYMU_DIRECT",
                        transactionId: ipaymuRes.transactionId,
                        sessionId: ipaymuRes.sessionId,
                        referenceId: ipaymuRes.referenceId || attemptReferenceId,
                        via: resolvedVia,
                        channel: resolvedChannel,
                        channelLabel,
                        paymentNo: ipaymuRes.paymentNo,
                        paymentName: ipaymuRes.paymentName,
                        qrString: ipaymuRes.qrString,
                        qrImage: ipaymuRes.qrImage,
                        qrTemplate: ipaymuRes.qrTemplate,
                        total: ipaymuRes.total ?? finalAmount,
                        subTotal: ipaymuRes.subTotal ?? finalAmount,
                        fee: ipaymuRes.fee ?? 0,
                        expired: ipaymuRes.expired,
                        note: ipaymuRes.note,
                    };
                    const suborderIds = (await Suborder.findAll({ where: { orderId }, attributes: ["id"] })).map((s) => Number(s.id));
                    if (suborderIds.length > 0) {
                        await Payment.update({
                            paymentChannel: "IPAYMU",
                            paymentType: "IPAYMU_DIRECT",
                            externalReference: ipaymuRes.transactionId || ipaymuRes.sessionId || null,
                            qrImageUrl: ipaymuRes.qrImage || "",
                            qrPayload: serializeIpaymuDirectInstruction(directInstructionPayload),
                            ...(resolvedExpiresAt ? { expiresAt: resolvedExpiresAt } : {}),
                        }, { where: { suborderId: { [Op.in]: suborderIds } } });
                    }
                }
            }
            else {
                const created = await ipaymuClient.createRedirectPayment({
                    referenceId: attemptReferenceId,
                    amount: finalAmount,
                    product: [`Pesanan ${compactOrderRef} (TP Preneurs)`],
                    qty: ["1"],
                    price: [String(finalAmount)],
                    buyerName: String(order.customerName || user?.name || "Customer").slice(0, 80),
                    buyerEmail: customerEmail,
                    buyerPhone: String(order.customerPhone || user?.phoneNumber || "").trim() ||
                        undefined,
                    paymentMethod: ipaymuConfig.checkoutMode === "hosted_redirect" ? undefined : ipaymuMethod,
                    paymentChannel: ipaymuConfig.checkoutMode === "hosted_redirect" ? undefined : ipaymuChannel,
                    returnUrl: buildUrlWithParams(ipaymuConfig.returnUrl, {
                        provider: "ipaymu",
                        orderId: String(orderId),
                        referenceId: attemptReferenceId,
                    }),
                    cancelUrl: buildUrlWithParams(ipaymuConfig.cancelUrl, {
                        provider: "ipaymu",
                        orderId: String(orderId),
                        referenceId: attemptReferenceId,
                    }),
                    notifyUrl: ipaymuConfig.callbackUrl,
                    expired: orderExpiryMinutes,
                    expiredType: "minutes",
                    comments: `Pesanan ${compactOrderRef} (TP Preneurs)`,
                });
                ipaymuReq = created.request;
                ipaymuRes = created.response;
            }
            if (ipaymuRes?.ok && (directInstructionPayload || ipaymuRes.paymentUrl)) {
                const updatedLabel = directInstructionPayload?.channelLabel ||
                    resolveIpaymuPaymentMethodDisplay({
                        via: ipaymuMethod,
                        channel: ipaymuChannel,
                        fallback: "iPaymu",
                    });
                try {
                    // Supersede previous pending attempts cleanly
                    await OrderPaymentAttempt.update({ status: "CANCELLED", cancelledAt: new Date() }, {
                        where: {
                            orderId,
                            status: { [Op.in]: ["CREATED", "PENDING"] },
                        },
                    }).catch(() => { });
                    const persisted = await persistIpaymuCreatePaymentAttempt({
                        orderId,
                        createdByUserId: userId,
                        merchantOrderId: attemptReferenceId,
                        amount: finalAmount,
                        expiryPeriodMinutes: orderExpiryMinutes,
                        expiresAt: resolvedExpiresAt,
                        idempotencyKey: `ipaymu-retry-${orderId}-${Date.now()}`,
                        request: ipaymuReq,
                        response: ipaymuRes,
                        createdAtProvider: new Date(),
                    });
                    const persistedAttemptId = Number(persisted?.attempt?.id || 0);
                    if (persistedAttemptId > 0) {
                        const OrderCollectionClaimModel = order.sequelize?.models?.OrderCollectionClaim;
                        if (OrderCollectionClaimModel) {
                            const existingClaim = await OrderCollectionClaimModel.findOne({ where: { orderId } });
                            if (existingClaim && String(existingClaim.claimState || "").toUpperCase() !== "PAID") {
                                await existingClaim.update({
                                    rail: "IPAYMU",
                                    claimState: "CLAIMED",
                                    claimSource: "IPAYMU_CREATE_PAYMENT",
                                    orderPaymentAttemptId: persistedAttemptId,
                                });
                            }
                            else if (!existingClaim) {
                                await OrderCollectionClaimModel.create({
                                    orderId,
                                    rail: "IPAYMU",
                                    claimState: "CLAIMED",
                                    claimSource: "IPAYMU_CREATE_PAYMENT",
                                    orderPaymentAttemptId: persistedAttemptId,
                                });
                            }
                        }
                    }
                }
                catch (persistErr) {
                    console.warn("[store/orders/my/:id/pay] Failed to persist iPaymu retry attempt", persistErr);
                }
                if (directInstructionPayload) {
                    return res.json({
                        success: true,
                        provider: "IPAYMU",
                        paymentType: "IPAYMU_DIRECT",
                        redirectToPaymentPage: true,
                        paymentPagePath: `/user/my-orders/${orderId}/payment`,
                        reference: ipaymuRes.transactionId || ipaymuRes.sessionId,
                        paymentMethod: updatedLabel,
                        ipaymuDirectInstruction: directInstructionPayload,
                    });
                }
                return res.json({
                    success: true,
                    paymentUrl: ipaymuRes.paymentUrl,
                    reference: ipaymuRes.sessionId,
                    paymentMethod: updatedLabel,
                    provider: "IPAYMU",
                });
            }
            return res.status(502).json({
                success: false,
                message: ipaymuRes?.message || "Gagal membuat sesi pembayaran iPaymu.",
            });
        }
        if (!duitkuConfig.enabled && !duitkuConfig.webhookEnabled) {
            return res.status(400).json({
                success: false,
                message: "Gerbang pembayaran Duitku belum diaktifkan.",
            });
        }
        let user = null;
        try {
            user = await User.findByPk(userId, { attributes: ["id", "name", "email", "phoneNumber"] });
        }
        catch (userLookupErr) {
            console.warn("[store/orders/my/:id/pay] failed to fetch user with phoneNumber, falling back to minimal fields", userLookupErr);
            try {
                user = await User.findByPk(userId, { attributes: ["id", "name", "email"] });
            }
            catch {
                user = null;
            }
        }
        const customerEmail = String(user?.email || "customer@tppreneurs.com").trim();
        const baseInvoiceNo = String(order.invoiceNo || `ORDER-${orderId}`);
        const orderExpiryMinutes = resolveOrderExpiryMinutes();
        // Determine effective payment method code
        const effectivePaymentCode = requestedPaymentMethod ||
            normalizeDuitkuPaymentMethodCode(order.paymentMethod) ||
            "SP";
        // If user selected a new method, update Order record with friendly label
        const friendlyLabel = getDuitkuPaymentMethodLabel(effectivePaymentCode);
        const updatedOrderPaymentMethod = friendlyLabel
            ? `Duitku - ${friendlyLabel}`
            : (requestedPaymentMethod || order.paymentMethod || "DUITKU");
        if (requestedPaymentMethod) {
            try {
                await Order.update({ paymentMethod: updatedOrderPaymentMethod }, { where: { id: orderId } });
            }
            catch (updateErr) {
                console.warn("[store/orders/my/:id/pay] Failed to update order.paymentMethod", updateErr);
            }
        }
        // Unique merchantOrderId for this payment session attempt (max 50 chars)
        const compactOrderRef = formatCompactOrderNumber(baseInvoiceNo, Number(orderId), order.createdAt);
        const attemptSuffix = `-${effectivePaymentCode}-${Date.now().toString().slice(-4)}`;
        const attemptMerchantOrderId = compactOrderRef.length + attemptSuffix.length > 50
            ? `${compactOrderRef.slice(0, 50 - attemptSuffix.length)}${attemptSuffix}`
            : `${compactOrderRef}${attemptSuffix}`;
        const returnUrlWithOrderId = (() => {
            try {
                const u = new URL(duitkuConfig.returnUrl);
                u.searchParams.set("orderId", String(orderId));
                u.searchParams.set("merchantOrderId", attemptMerchantOrderId);
                return u.toString();
            }
            catch {
                const sep = duitkuConfig.returnUrl.includes("?") ? "&" : "?";
                return `${duitkuConfig.returnUrl}${sep}orderId=${orderId}&merchantOrderId=${encodeURIComponent(attemptMerchantOrderId)}`;
            }
        })();
        const requestBody = buildDuitkuCreateInvoiceRequest({
            paymentAmount: Math.floor(Number(order.totalAmount || 0)),
            merchantOrderId: attemptMerchantOrderId,
            productDetails: `Pesanan ${compactOrderRef} (TP Preneurs)`.slice(0, 50),
            email: customerEmail,
            customerVaName: String(order.customerName || user?.name || "Customer").slice(0, 20),
            phoneNumber: String(order.customerPhone ||
                user?.phoneNumber ||
                user?.phone_number ||
                "").trim() || undefined,
            paymentMethod: effectivePaymentCode,
            expiryPeriod: orderExpiryMinutes,
        }, {
            callbackUrl: duitkuConfig.callbackUrl,
            returnUrl: returnUrlWithOrderId,
        });
        const url = buildDuitkuCreateInvoiceUrl(duitkuConfig);
        const headers = buildDuitkuCreateInvoiceHeaders({
            merchantCode: duitkuConfig.merchantCode,
            apiKey: duitkuConfig.apiKey,
            timestamp: Date.now(),
        });
        const duitkuRes = await fetch(url, {
            method: "POST",
            headers: {
                ...headers,
                "Content-Type": "application/json",
            },
            body: JSON.stringify(requestBody),
        });
        const rawResponse = (await duitkuRes.json());
        const normalized = normalizeDuitkuCreateInvoiceResponse(rawResponse);
        if (normalized.ok && normalized.paymentUrl) {
            try {
                const persisted = await persistDuitkuCreateInvoiceAttempt({
                    orderId,
                    createdByUserId: userId,
                    merchantOrderId: attemptMerchantOrderId,
                    idempotencyKey: `pay-retry-${orderId}-${Date.now()}`,
                    request: requestBody,
                    response: normalized,
                    createdAtProvider: new Date(),
                });
                const persistedAttemptId = Number(persisted?.attempt?.id || 0);
                if (persistedAttemptId > 0) {
                    const OrderCollectionClaimModel = order.sequelize?.models?.OrderCollectionClaim;
                    if (OrderCollectionClaimModel) {
                        const existingClaim = await OrderCollectionClaimModel.findOne({ where: { orderId } });
                        if (existingClaim && String(existingClaim.claimState || "").toUpperCase() !== "PAID") {
                            await existingClaim.update({
                                rail: "DUITKU_POP",
                                claimState: "CLAIMED",
                                claimSource: "DUITKU_CREATE_INVOICE",
                                orderPaymentAttemptId: persistedAttemptId,
                            });
                        }
                        else if (!existingClaim) {
                            await OrderCollectionClaimModel.create({
                                orderId,
                                rail: "DUITKU_POP",
                                claimState: "CLAIMED",
                                claimSource: "DUITKU_CREATE_INVOICE",
                                orderPaymentAttemptId: persistedAttemptId,
                            });
                        }
                    }
                }
            }
            catch (persistErr) {
                console.warn("[store/orders/my/:id/pay] Failed to persist attempt", persistErr);
            }
            return res.json({
                success: true,
                paymentUrl: normalized.paymentUrl,
                reference: normalized.reference,
                paymentMethod: updatedOrderPaymentMethod,
            });
        }
        return res.status(502).json({
            success: false,
            message: normalized.statusMessage || "Gagal membuat sesi pembayaran Duitku.",
        });
    }
    catch (error) {
        console.error("[store/orders/my/:id/pay] error", error);
        return res.status(500).json({
            success: false,
            message: error?.message || "Gagal memproses pembayaran.",
        });
    }
});
// POST /api/store/orders/my/:id/ipaymu-sync (auth)
// Actively checks transaction status directly against iPaymu API v2 and reconciles if paid/expired.
router.post("/orders/my/:id/ipaymu-sync", protect, async (req, res) => {
    try {
        const userId = getAuthUserId(req, res);
        if (!userId)
            return;
        const orderId = await resolveMyOrderId(req.params.id, userId);
        if (!orderId) {
            return res.status(400).json({ success: false, message: "Invalid order id." });
        }
        const order = await Order.findOne({
            where: { id: orderId, userId },
            attributes: ["id", "invoiceNo", "status", "paymentStatus", "totalAmount", "paymentMethod"],
        });
        if (!order) {
            return res.status(404).json({ success: false, message: "Pesanan tidak ditemukan." });
        }
        const currentPayStatus = String(order.paymentStatus || "UNPAID").toUpperCase();
        if (currentPayStatus === "PAID") {
            return res.json({
                success: true,
                synced: true,
                paymentStatus: "PAID",
                message: "Pembayaran pesanan ini sudah terkonfirmasi lunas.",
            });
        }
        const dbSettings = await getPersistedStoreSettings();
        const ipaymuConfig = resolveIpaymuConfig(process.env, dbSettings);
        if (!ipaymuConfig.va || !ipaymuConfig.apiKey) {
            return res.status(400).json({
                success: false,
                message: "Konfigurasi iPaymu belum tersedia.",
            });
        }
        const attempts = await OrderPaymentAttempt.findAll({
            where: { orderId, provider: "IPAYMU" },
            order: [["id", "DESC"]],
            limit: 5,
        });
        const suborders = await Suborder.findAll({ where: { orderId }, attributes: ["id"] });
        const suborderIds = suborders.map((s) => Number(s.id));
        const payments = suborderIds.length > 0
            ? await Payment.findAll({ where: { suborderId: { [Op.in]: suborderIds } } })
            : [];
        const directInstruction = payments
            .map((p) => parseIpaymuDirectInstruction(p.qrPayload))
            .find(Boolean);
        const candidateTxIds = Array.from(new Set([
            directInstruction?.transactionId,
            ...attempts.map((a) => a.providerReference),
        ]
            .map((v) => String(v || "").trim())
            .filter((v) => /^\d+$/.test(v))));
        if (candidateTxIds.length === 0) {
            return res.json({
                success: true,
                synced: false,
                paymentStatus: currentPayStatus,
                message: "Menunggu konfirmasi pembayaran dari iPaymu.",
            });
        }
        const client = new IpaymuClient({ config: ipaymuConfig });
        for (const txId of candidateTxIds) {
            try {
                const remote = await client.checkTransaction(txId);
                if (!remote.ok)
                    continue;
                const matchedAttempt = attempts.find((a) => String(a.providerReference || "") === txId) ||
                    attempts.find((a) => remote.referenceId && a.merchantOrderId === remote.referenceId) ||
                    attempts[0];
                const refId = remote.referenceId ||
                    matchedAttempt?.merchantOrderId ||
                    directInstruction?.referenceId ||
                    String(order.invoiceNo || "");
                if (remote.statusCode === 1 || remote.paidStatus === "berhasil" || remote.paidStatus === "paid") {
                    const syntheticBody = JSON.stringify({
                        trx_id: txId,
                        sid: remote.sessionId || directInstruction?.sessionId || "",
                        reference_id: refId,
                        status: "berhasil",
                        status_code: "1",
                        via: directInstruction?.via || "",
                        channel: directInstruction?.channel || "",
                        total: String(remote.amount ?? order.totalAmount ?? 0),
                        merchant: ipaymuConfig.va,
                    });
                    const parsed = parseAndVerifyIpaymuCallback({
                        rawBody: Buffer.from(syntheticBody, "utf8"),
                        contentType: "application/json",
                        headerSignature: null,
                        va: ipaymuConfig.va,
                        apiKey: ipaymuConfig.apiKey,
                    });
                    const stored = await storeValidIpaymuCallback(parsed, "VERIFIED_BY_API", {
                        sourceIp: req.ip,
                        userAgent: req.get("user-agent") || "ipaymu-sync",
                    });
                    const inboxId = Number(stored.inbox?.id || 0);
                    if (stored.bindingState === "BOUND" && inboxId > 0) {
                        await applyIpaymuCallback({
                            callbackInboxId: inboxId,
                            actorType: "SYSTEM",
                            verifiedRemoteAmount: remote.amount,
                            verifiedRemoteStatusCode: "1",
                        });
                    }
                    return res.json({
                        success: true,
                        synced: true,
                        paymentStatus: "PAID",
                        message: "Pembayaran berhasil terverifikasi lunas dari iPaymu!",
                    });
                }
                if (remote.statusCode === -2 || remote.paidStatus === "expired") {
                    return res.json({
                        success: true,
                        synced: true,
                        paymentStatus: "EXPIRED",
                        remoteStatus: remote.statusDesc || "Expired",
                        message: "Kode pembayaran iPaymu telah kedaluwarsa. Anda dapat membuat kode baru atau ubah metode.",
                    });
                }
            }
            catch (syncErr) {
                console.warn("[store/orders/my/:id/ipaymu-sync] checkTransaction error:", syncErr);
            }
        }
        return res.json({
            success: true,
            synced: false,
            paymentStatus: currentPayStatus,
            message: "Pembayaran belum diterima oleh iPaymu. Silakan selesaikan pembayaran lalu cek kembali.",
        });
    }
    catch (error) {
        console.error("[store/orders/my/:id/ipaymu-sync] error", error);
        return res.status(500).json({
            success: false,
            message: "Gagal memeriksa status pembayaran ke iPaymu.",
        });
    }
});
// PUT /api/store/profile (auth)
router.put("/profile", protect, async (req, res, next) => {
    try {
        const userId = getAuthUserId(req, res);
        if (!userId)
            return;
        const name = typeof req.body?.name === "string" ? req.body.name.trim() : null;
        const email = typeof req.body?.email === "string" ? req.body.email.trim() : null;
        const phoneProvided = Object.prototype.hasOwnProperty.call(req.body || {}, "phone") ||
            Object.prototype.hasOwnProperty.call(req.body || {}, "phoneNumber");
        const phoneRaw = phoneProvided
            ? Object.prototype.hasOwnProperty.call(req.body || {}, "phone")
                ? req.body?.phone
                : req.body?.phoneNumber
            : undefined;
        const phone = phoneRaw === undefined || phoneRaw == null || String(phoneRaw).trim() === ""
            ? phoneProvided
                ? null
                : undefined
            : String(phoneRaw).trim();
        const avatarProvided = Object.prototype.hasOwnProperty.call(req.body || {}, "avatarUrl") ||
            Object.prototype.hasOwnProperty.call(req.body || {}, "avatar");
        const avatarRaw = avatarProvided
            ? Object.prototype.hasOwnProperty.call(req.body || {}, "avatarUrl")
                ? req.body?.avatarUrl
                : req.body?.avatar
            : undefined;
        const avatarUrl = avatarRaw === undefined || avatarRaw == null || String(avatarRaw).trim() === ""
            ? avatarProvided
                ? null
                : undefined
            : String(avatarRaw).trim();
        if (!name && !email && phone === undefined && avatarUrl === undefined) {
            return res.status(400).json({ message: "No updates provided." });
        }
        const user = await User.findByPk(userId);
        if (!user) {
            return res.status(404).json({ message: "User not found." });
        }
        if (name)
            user.name = name;
        if (email)
            user.email = email;
        if (phone !== undefined) {
            user.phoneNumber = phone;
        }
        if (avatarUrl !== undefined) {
            user.avatarUrl = avatarUrl;
        }
        await user.save();
        return res.json({
            data: {
                id: user.id,
                name: user.name,
                email: user.email,
                phone: user.phoneNumber ?? null,
                role: user.role,
                avatarUrl: user.avatarUrl ?? null,
            },
        });
    }
    catch (error) {
        if (error?.name === "SequelizeUniqueConstraintError") {
            const errString = JSON.stringify(error?.fields || {}) +
                " " +
                JSON.stringify(error?.errors || []) +
                " " +
                String(error?.message || "") +
                " " +
                String(error?.parent?.message || "") +
                " " +
                String(error?.original?.message || "");
            if (/phone|mobile/i.test(errString)) {
                return res.status(409).json({ message: "Phone number already in use." });
            }
            return res.status(409).json({ message: "Email already in use." });
        }
        next(error);
    }
});
// GET /api/store/orders/:ref (public invoice tracking)
router.get("/orders/:ref", publicTrackingRateLimit, async (req, res, next) => {
    try {
        const refParam = normalizePublicTrackingRef(req.params.ref);
        if (!refParam) {
            return res.status(400).json({ message: "Invalid order reference." });
        }
        // Public tracking must use the external invoice reference only.
        // Internal numeric order ids and malformed refs stay out of the public lookup lane.
        if (!isValidPublicTrackingRef(refParam)) {
            return res.status(400).json({
                message: "Order tracking requires a public invoice reference.",
            });
        }
        const tpMatch = refParam.match(/^TP-\d{6}-(\d+)(?:-S\d+)?$/i);
        const parsedId = tpMatch ? Number(tpMatch[1]) : null;
        const where = parsedId && parsedId > 0
            ? {
                [Op.or]: [
                    sequelize.where(sequelize.fn("UPPER", sequelize.col("invoice_no")), refParam),
                    { id: parsedId },
                ],
            }
            : sequelize.where(sequelize.fn("UPPER", sequelize.col("invoice_no")), refParam);
        const order = await Order.findOne({
            where,
            attributes: [
                "id",
                "invoiceNo",
                "checkoutMode",
                "status",
                "paymentStatus",
                "subtotalAmount",
                "shippingAmount",
                "serviceFeeAmount",
                "totalAmount",
                "couponCode",
                "discountAmount",
                "paymentMethod",
                "createdAt",
                "updatedAt",
                "shippingDetails",
                "customerName",
                "customerPhone",
                "customerAddress",
            ],
            include: [
                {
                    model: OrderItem,
                    as: "items",
                    attributes: [
                        "id",
                        "quantity",
                        "price",
                        "variantKey",
                        "variantLabel",
                        "variantSelections",
                        "skuSnapshot",
                        "barcodeSnapshot",
                        "imageSnapshot",
                        ["product_id", "productId"],
                    ],
                    include: [
                        {
                            model: Product,
                            as: "product",
                            attributes: ["id", "name", "slug", "promoImagePath", "imagePaths"],
                        },
                    ],
                },
                {
                    model: Suborder,
                    as: "suborders",
                    attributes: [
                        "id",
                        "suborderNumber",
                        "storeId",
                        "shippingAmount",
                        "totalAmount",
                        "paymentStatus",
                        "fulfillmentStatus",
                    ],
                    required: false,
                    include: [
                        {
                            model: Store,
                            as: "store",
                            attributes: ["id", "name", "slug", "logoUrl"],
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
                                "variantKey",
                                "variantLabel",
                                "variantSelections",
                                "barcodeSnapshot",
                                "imageSnapshot",
                                "priceSnapshot",
                                "qty",
                                "totalPrice",
                            ],
                            required: false,
                            include: [
                                {
                                    model: Product,
                                    as: "product",
                                    attributes: ["id", "name", "slug", "seo"],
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
                        {
                            model: Payment,
                            as: "payments",
                            attributes: ["id", "status", "expiresAt", "paidAt", "updatedAt"],
                            required: false,
                        },
                    ],
                },
            ],
        });
        if (!order) {
            return res.status(404).json({ message: "Order not found" });
        }
        const orderId = order.id ??
            order.get?.("id") ??
            order.get?.("id") ??
            null;
        if (!orderId) {
            return res.status(500).json({ message: "Order id missing" });
        }
        const invoiceNo = order.invoiceNo ??
            order.get?.("invoiceNo") ??
            order.invoice_no ??
            order.get?.("invoice_no") ??
            null;
        const paymentMethod = order.paymentMethod ??
            order.get?.("paymentMethod") ??
            order.payment_method ??
            order.get?.("payment_method") ??
            "COD";
        const status = order.status ??
            order.get?.("status") ??
            order.status_text ??
            order.get?.("status_text") ??
            "pending";
        const customerName = order.customerName ??
            order.get?.("customerName") ??
            order.customer_name ??
            order.get?.("customer_name") ??
            null;
        const customerPhone = order.customerPhone ??
            order.get?.("customerPhone") ??
            order.customer_phone ??
            order.get?.("customer_phone") ??
            null;
        const customerAddress = order.customerAddress ??
            order.get?.("customerAddress") ??
            order.customer_address ??
            order.get?.("customer_address") ??
            null;
        const shippingDetails = normalizeShippingDetailsOutput(order.shippingDetails ??
            order.get?.("shippingDetails") ??
            order.shipping_details ??
            order.get?.("shipping_details") ??
            null);
        const createdAt = order.createdAt ??
            order.get?.("createdAt") ??
            order.created_at ??
            order.get?.("created_at") ??
            null;
        const customerEmail = order.customerEmail ??
            order.get?.("customerEmail") ??
            order.customer_email ??
            order.get?.("customer_email") ??
            null;
        const legacyItems = (Array.isArray(order.items) ? order.items : []).map((item) => {
            const product = item?.product ?? item?.get?.("product") ?? null;
            const productId = item?.productId ??
                item?.get?.("productId") ??
                item?.product_id ??
                getAttr(product, "id") ??
                null;
            const quantity = Number(item?.quantity || 0);
            const price = Number(item?.price || 0);
            const fallbackImage = getAttr(product, "promoImagePath") ||
                (Array.isArray(getAttr(product, "imagePaths")) ? getAttr(product, "imagePaths")[0] : null) ||
                null;
            const imageUrl = normalizeUploadsUrl(item?.imageSnapshot || fallbackImage || null);
            return {
                id: Number(item?.id || 0) || null,
                productId,
                name: getAttr(product, "name") ?? `Product #${productId || "-"}`,
                product: product
                    ? {
                        id: Number(getAttr(product, "id") || 0) || null,
                        name: String(getAttr(product, "name") || "").trim() || null,
                        slug: String(getAttr(product, "slug") || "").trim() || null,
                    }
                    : null,
                imageUrl,
                image: imageUrl,
                quantity,
                price,
                lineTotal: price * quantity,
                variantKey: String(item?.variantKey || "").trim() || null,
                variantLabel: String(item?.variantLabel || "").trim() || null,
                variantSelections: normalizeOrderVariantSelectionsOutput(item?.variantSelections),
                sku: String(item?.skuSnapshot || "").trim() || null,
                barcode: String(item?.barcodeSnapshot || "").trim() || null,
            };
        });
        const shippingReadModel = buildOrderShippingReadModel(Array.isArray(order.suborders) ? order.suborders : []);
        const rawStoreSplits = Array.isArray(order.suborders)
            ? [...order.suborders].map((suborder) => {
                const store = suborder?.store ??
                    suborder?.get?.("store") ??
                    null;
                const payments = Array.isArray(suborder?.payments) ? suborder.payments : [];
                const payment = payments[0] ?? null;
                const paymentStatus = String(getAttr(suborder, "paymentStatus") || "UNPAID").toUpperCase().trim() ||
                    "UNPAID";
                const fulfillmentStatus = String(getAttr(suborder, "fulfillmentStatus") || "UNFULFILLED")
                    .toUpperCase()
                    .trim() || "UNFULFILLED";
                const paymentReadModel = buildGroupedPaymentReadModel({
                    paymentStatus: getAttr(payment, "status") || "CREATED",
                    suborderPaymentStatus: paymentStatus,
                    expiresAt: getAttr(payment, "expiresAt") || null,
                    hasPaymentRecord: Boolean(payment),
                });
                const displayStatus = paymentReadModel.status;
                const shippingSummary = shippingReadModel.suborders.get(Number(getAttr(suborder, "id") || 0)) ?? null;
                const operationalTruth = buildSplitOperationalTruth({
                    paymentStatus,
                    paymentReadModel,
                    shipmentReadModel: shippingSummary,
                });
                const activeShipment = (Array.isArray(shippingSummary?.shipments) ? shippingSummary.shipments[0] : null) || null;
                return {
                    suborderId: Number(getAttr(suborder, "id") || 0),
                    suborderNumber: String(getAttr(suborder, "suborderNumber") || ""),
                    storeId: Number(getAttr(suborder, "storeId") || getAttr(store, "id") || 0) || null,
                    storeName: String(getAttr(store, "name") || `Store #${getAttr(suborder, "storeId")}`),
                    storeSlug: getAttr(store, "slug") ? String(getAttr(store, "slug")) : null,
                    storeLogoUrl: normalizeUploadsUrl(String(getAttr(store, "logoUrl") || "").trim() || null),
                    courierCode: activeShipment?.courierCode ?? shippingSummary?.courierCode ?? null,
                    courierService: activeShipment?.courierService ?? shippingSummary?.courierService ?? null,
                    trackingNumber: activeShipment?.trackingNumber ?? shippingSummary?.trackingNumber ?? null,
                    shippingFee: Number(activeShipment?.shippingFee ??
                        shippingSummary?.shippingFee ??
                        getAttr(suborder, "shippingAmount") ??
                        0),
                    totalAmount: Number(getAttr(suborder, "totalAmount") || 0),
                    paymentStatus,
                    paymentStatusMeta: buildPaymentStatusMeta(paymentStatus),
                    paymentReadModel,
                    fulfillmentStatus,
                    fulfillmentStatusMeta: buildFulfillmentStatusMeta(fulfillmentStatus),
                    shipmentCount: shippingSummary?.shipmentCount ?? 0,
                    shippingStatus: shippingSummary?.shippingStatus ?? fulfillmentStatus,
                    shippingStatusMeta: shippingSummary?.shippingStatusMeta ?? buildFulfillmentStatusMeta(fulfillmentStatus),
                    latestTrackingEvent: shippingSummary?.latestTrackingEvent ?? null,
                    hasActiveShipment: Boolean(shippingSummary?.hasActiveShipment),
                    hasTrackingNumber: Boolean(shippingSummary?.hasTrackingNumber),
                    usedLegacyFallback: Boolean(shippingSummary?.usedLegacyFallback),
                    hasPersistedShipment: Boolean(shippingSummary?.hasPersistedShipment),
                    compatibilityFulfillmentStatus: shippingSummary?.compatibilityFulfillmentStatus ?? fulfillmentStatus,
                    compatibilityFulfillmentStatusMeta: shippingSummary?.compatibilityFulfillmentStatusMeta ??
                        buildFulfillmentStatusMeta(fulfillmentStatus),
                    storedFulfillmentStatus: shippingSummary?.storedFulfillmentStatus ?? fulfillmentStatus,
                    storedFulfillmentStatusMeta: shippingSummary?.storedFulfillmentStatusMeta ??
                        buildFulfillmentStatusMeta(fulfillmentStatus),
                    compatibilityMatchesStorage: typeof shippingSummary?.compatibilityMatchesStorage === "boolean"
                        ? shippingSummary.compatibilityMatchesStorage
                        : true,
                    trackingEventCount: Number(shippingSummary?.trackingEventCount || 0),
                    missingTrackingTimeline: Boolean(shippingSummary?.missingTrackingTimeline),
                    incompleteTrackingData: Boolean(shippingSummary?.incompleteTrackingData),
                    shipments: Array.isArray(shippingSummary?.shipments) ? shippingSummary.shipments : [],
                    operationalTruth,
                    items: (Array.isArray(suborder?.items) ? suborder.items : []).map((item) => ({
                        id: Number(getAttr(item, "id") || 0) || null,
                        productId: Number(getAttr(item, "productId") || 0) || null,
                        productName: String(getAttr(item, "productNameSnapshot") ||
                            getAttr(item?.product, "name") ||
                            `Product #${getAttr(item, "productId")}`),
                        slug: getAttr(item?.product, "slug") ? String(getAttr(item?.product, "slug")) : "",
                        qty: Number(getAttr(item, "qty") || 0),
                        price: Number(getAttr(item, "priceSnapshot") || 0),
                        lineTotal: Number(getAttr(item, "totalPrice") || 0),
                        image: normalizeUploadsUrl(getAttr(item, "imageSnapshot") || null),
                        variantKey: String(getAttr(item, "variantKey") || "").trim() || null,
                        variantLabel: String(getAttr(item, "variantLabel") || "").trim() || null,
                        variantSelections: normalizeOrderVariantSelectionsOutput(getAttr(item, "variantSelections")),
                        sku: String(getAttr(item, "skuSnapshot") || "").trim() || null,
                        barcode: String(getAttr(item, "barcodeSnapshot") || "").trim() || null,
                    })),
                    payment: payment
                        ? {
                            id: Number(getAttr(payment, "id") || 0) || null,
                            status: String(getAttr(payment, "status") || "CREATED"),
                            statusMeta: buildPaymentStatusMeta(getAttr(payment, "status") || "CREATED"),
                            displayStatus,
                            displayStatusMeta: buildPaymentStatusMeta(displayStatus),
                            readModel: paymentReadModel,
                            expiresAt: getAttr(payment, "expiresAt") || null,
                            paidAt: getAttr(payment, "paidAt") || null,
                        }
                        : null,
                    contract: buildSellerSuborderContract({
                        orderStatus: fulfillmentStatus,
                        paymentStatus,
                        parentOrderStatus: status,
                        parentPaymentStatus: order.paymentStatus ??
                            order.get?.("paymentStatus") ??
                            order.payment_status ??
                            order.get?.("payment_status") ??
                            "UNPAID",
                        availableActions: [],
                    }),
                };
            })
            : [];
        const storeSplits = rawStoreSplits
            .map(sanitizePublicStoreSplit)
            .filter(Boolean);
        const snapshotItems = mapSuborderSnapshotItemsForBuyerDetail(Array.isArray(order.suborders) ? order.suborders : []);
        const items = snapshotItems.length > 0 ? snapshotItems : legacyItems;
        const subtotal = items.reduce((sum, item) => sum + Number(item.lineTotal || 0), 0);
        const amounts = resolveOrderAmountSnapshot(order, subtotal);
        const tax = 0;
        const contract = buildBuyerOrderContractPayload({
            orderStatus: status,
            paymentStatus: String(order.paymentStatus ??
                order.get?.("paymentStatus") ??
                order.payment_status ??
                order.get?.("payment_status") ??
                "UNPAID")
                .toUpperCase()
                .trim() || "UNPAID",
            paymentMethod,
            displayStatuses: storeSplits.map((split) => split?.payment?.displayStatus || split?.paymentStatus),
            fulfillmentStatuses: storeSplits.map((split) => split?.fulfillmentStatus),
            statusSummaryOverride: buildBuyerAggregateStatusSummary(rawStoreSplits),
        });
        const paymentEntry = buildBuyerPaymentEntryWithTargetPath(Number(order.id), rawStoreSplits.map((split) => split.payment?.displayStatus || split.paymentStatus));
        const maskedCustomer = {
            name: maskName(customerName ?? shippingDetails?.fullName ?? null),
            email: maskEmail(customerEmail),
            phone: maskPhone(customerPhone ?? shippingDetails?.phoneNumber ?? null),
            address: maskAddress(shippingDetails, customerAddress),
            masked: true,
        };
        const publicShipments = Array.isArray(shippingReadModel.shipments)
            ? shippingReadModel.shipments.map(sanitizePublicShipment).filter(Boolean)
            : [];
        return res.json({
            data: {
                id: Number(orderId),
                orderId: Number(orderId),
                ref: invoiceNo || refParam,
                invoiceNo,
                checkoutMode: String(order.checkoutMode ??
                    order.get?.("checkoutMode") ??
                    order.checkout_mode ??
                    order.get?.("checkout_mode") ??
                    "LEGACY")
                    .toUpperCase()
                    .trim() || "LEGACY",
                status: toCanonicalOrderStatus(status),
                paymentStatus: String(order.paymentStatus ??
                    order.get?.("paymentStatus") ??
                    order.payment_status ??
                    order.get?.("payment_status") ??
                    "UNPAID")
                    .toUpperCase()
                    .trim() || "UNPAID",
                paymentStatusMeta: buildPaymentStatusMeta(order.paymentStatus ??
                    order.get?.("paymentStatus") ??
                    order.payment_status ??
                    order.get?.("payment_status") ??
                    "UNPAID"),
                totalAmount: amounts.total,
                subtotal: amounts.subtotal,
                subtotalAmount: amounts.subtotal,
                discount: amounts.discount,
                tax,
                shipping: amounts.shipping,
                serviceFeeAmount: amounts.serviceFee,
                total: amounts.total,
                grandTotal: amounts.total,
                shipmentCount: shippingReadModel.shipmentCount,
                shippingStatus: shippingReadModel.shippingStatus,
                shippingStatusMeta: shippingReadModel.shippingStatusMeta,
                latestTrackingEvent: sanitizePublicTrackingEvent(shippingReadModel.latestTrackingEvent),
                hasActiveShipment: shippingReadModel.hasActiveShipment,
                hasTrackingNumber: shippingReadModel.hasTrackingNumber,
                usedLegacyFallback: shippingReadModel.usedLegacyFallback,
                courierCode: shippingReadModel.courierCode ||
                    storeSplits[0]?.courierCode ||
                    (Array.isArray(shippingReadModel.shipments) && shippingReadModel.shipments[0]?.courierCode) ||
                    null,
                courierService: shippingReadModel.courierService ||
                    storeSplits[0]?.courierService ||
                    (Array.isArray(shippingReadModel.shipments) && shippingReadModel.shipments[0]?.courierService) ||
                    null,
                trackingNumber: shippingReadModel.trackingNumber ||
                    storeSplits[0]?.trackingNumber ||
                    (Array.isArray(shippingReadModel.shipments) && shippingReadModel.shipments[0]?.trackingNumber) ||
                    null,
                shipments: publicShipments,
                paymentMethod,
                paymentEntry,
                createdAt,
                customer: maskedCustomer,
                items,
                storeSplits,
                contract: sanitizePublicContract(contract),
            },
        });
    }
    catch (error) {
        next(error);
    }
});
// GET /api/store/my/reviews/need (auth)
router.get("/my/reviews/need", protect, async (req, res) => {
    try {
        const userId = getAuthUserId(req, res);
        if (!userId)
            return;
        const suborderItemTable = await resolveExistingTableName(["suborder_items", "SuborderItems", "suborderitems"], "suborder_items");
        const suborderTable = await resolveExistingTableName(["suborders", "Suborders"], "suborders");
        const orderTable = await resolveExistingTableName(["orders", "Orders"], "orders");
        const productReviewTable = await resolveExistingTableName(["product_reviews", "ProductReviews", "productreviews"], "product_reviews");
        // 1. Fetch delivered/completed items from suborder_items
        let candidateItems = [];
        try {
            const [suborderRows] = await sequelize.query(`SELECT
             soi.product_id AS productId,
             o.id AS orderId,
             o.invoice_no AS orderRef,
             o.created_at AS orderedAt
           FROM ${suborderItemTable} soi
           INNER JOIN ${suborderTable} sub ON sub.id = soi.suborder_id
           INNER JOIN ${orderTable} o ON o.id = sub.order_id
           WHERE o.user_id = :userId
             AND (
               LOWER(COALESCE(o.status, '')) IN ('delivered', 'completed', 'complete', 'selesai', 'fulfilled')
               OR LOWER(COALESCE(sub.fulfillment_status, '')) IN ('delivered', 'completed', 'complete', 'selesai', 'fulfilled')
               OR (LOWER(COALESCE(sub.payment_status, '')) = 'paid' AND LOWER(COALESCE(sub.fulfillment_status, '')) IN ('delivered', 'completed', 'selesai', 'fulfilled'))
             )`, { replacements: { userId } });
            if (Array.isArray(suborderRows)) {
                candidateItems.push(...suborderRows);
            }
        }
        catch (subErr) {
            console.error("[store/my/reviews/need] suborder query error", subErr);
        }
        // 2. Fetch delivered/completed items from legacy order items (order_items / orderitems)
        for (const legacyTable of ["order_items", "OrderItems", "orderitems"]) {
            try {
                const [legacyRows] = await sequelize.query(`SELECT
               oi.product_id AS productId,
               o.id AS orderId,
               o.invoice_no AS orderRef,
               o.created_at AS orderedAt
             FROM ${legacyTable} oi
             INNER JOIN ${orderTable} o ON o.id = oi.order_id
             LEFT JOIN ${suborderTable} sub ON sub.order_id = o.id
             WHERE o.user_id = :userId
               AND (
                 LOWER(COALESCE(o.status, '')) IN ('delivered', 'completed', 'complete', 'selesai', 'fulfilled')
                 OR LOWER(COALESCE(sub.fulfillment_status, '')) IN ('delivered', 'completed', 'complete', 'selesai', 'fulfilled')
                 OR (LOWER(COALESCE(sub.payment_status, '')) = 'paid' AND LOWER(COALESCE(sub.fulfillment_status, '')) IN ('delivered', 'completed', 'selesai', 'fulfilled'))
               )`, { replacements: { userId } });
                if (Array.isArray(legacyRows) && legacyRows.length > 0) {
                    candidateItems.push(...legacyRows);
                    break;
                }
            }
            catch {
                // try next candidate table
            }
        }
        // Filter valid products
        const validItems = candidateItems.filter((it) => it && Number(it.productId) > 0);
        if (validItems.length === 0) {
            return res.json({
                success: true,
                items: [],
                meta: { totalItems: 0 },
            });
        }
        // Group candidate items by product_id (latest order wins)
        const itemByProductId = new Map();
        for (const item of validItems) {
            const pid = Number(item.productId);
            const existing = itemByProductId.get(pid);
            if (!existing || new Date(item.orderedAt || 0) > new Date(existing.orderedAt || 0)) {
                itemByProductId.set(pid, item);
            }
        }
        const candidateProductIds = Array.from(itemByProductId.keys());
        // Query which of these products have already been reviewed by this user
        let reviewedProductIds = new Set();
        if (candidateProductIds.length > 0) {
            try {
                const reviewRows = (await sequelize.query(`SELECT DISTINCT product_id AS productId
             FROM ${productReviewTable}
             WHERE user_id = :userId AND product_id IN (:productIds)`, {
                    replacements: { userId, productIds: candidateProductIds },
                    type: QueryTypes.SELECT,
                }));
                reviewedProductIds = new Set(reviewRows.map((r) => Number(r.productId)).filter(Boolean));
            }
            catch (revErr) {
                console.error("[store/my/reviews/need] review lookup error", revErr);
            }
        }
        // Keep only products that haven't been reviewed yet
        const unreviewedProductIds = candidateProductIds.filter((pid) => !reviewedProductIds.has(pid));
        if (unreviewedProductIds.length === 0) {
            return res.json({
                success: true,
                items: [],
                meta: { totalItems: 0 },
            });
        }
        // Fetch product and store details
        const products = await Product.findAll({
            where: { id: unreviewedProductIds },
            attributes: ["id", "storeId", "name", "slug", "promoImagePath", "imagePaths"],
            include: [
                {
                    model: Store,
                    as: "store",
                    attributes: ["id", "name", "slug"],
                    required: false,
                },
            ],
        });
        const productMap = new Map(products.map((p) => [Number(p.id), p]));
        const items = unreviewedProductIds.map((pid) => {
            const row = itemByProductId.get(pid);
            const product = productMap.get(pid);
            const store = product?.store ?? null;
            const imagePaths = parseImagePaths(product?.imagePaths);
            const rawImage = product?.promoImagePath || imagePaths[0] || null;
            const orderId = Number(row?.orderId);
            return {
                productId: pid,
                orderId: Number.isFinite(orderId) ? orderId : null,
                orderRef: row?.orderRef ?? null,
                orderedAt: row?.orderedAt ?? null,
                name: String(product?.name || `Product #${pid || "-"}`),
                slug: product?.slug ? String(product.slug) : null,
                image: normalizeUploadsUrl(rawImage),
                imageUrl: normalizeUploadsUrl(rawImage),
                storeId: store?.id ? Number(store.id) : null,
                storeName: store?.name ? String(store.name) : null,
                storeSlug: store?.slug ? String(store.slug) : null,
            };
        });
        return res.json({
            success: true,
            items,
            meta: { totalItems: items.length },
        });
    }
    catch (error) {
        console.error("[store/my/reviews/need] error", error);
        // Graceful degradation: return empty array rather than breaking the page
        return res.json({
            success: true,
            items: [],
            meta: { totalItems: 0 },
        });
    }
});
// GET /api/store/my/reviews (auth)
router.get("/my/reviews", protect, async (req, res, next) => {
    try {
        const userId = getAuthUserId(req, res);
        if (!userId)
            return;
        const reviews = await ProductReview.findAll({
            where: { userId },
            order: [["updatedAt", "DESC"]],
            include: [
                {
                    model: Product,
                    as: "product",
                    attributes: ["id", "storeId", "name", "slug", "promoImagePath", "imagePaths"],
                    include: [
                        {
                            model: Store,
                            as: "store",
                            attributes: ["id", "name", "slug"],
                            required: false,
                        },
                    ],
                },
            ],
        });
        const items = reviews.map((review) => toReviewResponse(review, review?.product ?? review?.get?.("product")));
        return res.json({
            success: true,
            items,
            meta: { totalItems: items.length },
        });
    }
    catch (error) {
        console.error("[store/my/reviews] error", error);
        return res
            .status(500)
            .json({ success: false, message: "Failed to load reviews" });
    }
});
// POST /api/store/reviews (auth)
router.post("/reviews", protect, async (req, res, next) => {
    try {
        const parsed = reviewCreateSchema.safeParse(req.body);
        if (!parsed.success) {
            return res.status(400).json({
                message: "Invalid payload",
                errors: parsed.error.flatten(),
            });
        }
        const userId = getAuthUserId(req, res);
        if (!userId)
            return;
        const { productId, rating, comment, images } = parsed.data;
        const validated = validateReviewSubmission(comment, images);
        if (!validated.ok) {
            return res.status(400).json({ message: validated.message });
        }
        const eligible = await hasEligibleDeliveredOrderItem(userId, productId);
        if (!eligible) {
            return res.status(403).json({
                message: "Product is not eligible for review yet.",
            });
        }
        const product = await Product.findByPk(productId, {
            attributes: ["id", "storeId", "name", "slug", "promoImagePath", "imagePaths"],
            include: [
                {
                    model: Store,
                    as: "store",
                    attributes: ["id", "name", "slug"],
                    required: false,
                },
            ],
        });
        if (!product) {
            return res.status(404).json({ message: "Product not found" });
        }
        const existing = await ProductReview.findOne({
            where: { userId, productId },
        });
        if (existing) {
            return res.status(409).json({
                success: false,
                message: "You already reviewed this product.",
            });
        }
        const review = await ProductReview.create({
            userId,
            productId,
            rating,
            comment: validated.comment,
            images: validated.images,
        });
        return res.status(201).json({
            success: true,
            data: toReviewResponse(review, product),
        });
    }
    catch (error) {
        console.error("[store/reviews] error", error);
        return res
            .status(500)
            .json({ success: false, message: "Failed to create review" });
    }
});
// PATCH /api/store/reviews/:id (auth)
router.patch("/reviews/:id", protect, async (req, res, next) => {
    try {
        const reviewId = Number(req.params.id);
        if (!Number.isFinite(reviewId)) {
            return res.status(400).json({ message: "Invalid review id" });
        }
        const parsed = reviewUpdateSchema.safeParse(req.body);
        if (!parsed.success) {
            return res.status(400).json({
                message: "Invalid payload",
                errors: parsed.error.flatten(),
            });
        }
        const userId = getAuthUserId(req, res);
        if (!userId)
            return;
        const review = await ProductReview.findOne({
            where: { id: reviewId, userId },
            include: [
                {
                    model: Product,
                    as: "product",
                    attributes: ["id", "storeId", "name", "slug", "promoImagePath", "imagePaths"],
                    include: [
                        {
                            model: Store,
                            as: "store",
                            attributes: ["id", "name", "slug"],
                            required: false,
                        },
                    ],
                },
            ],
        });
        if (!review) {
            return res.status(404).json({ message: "Review not found" });
        }
        const updates = {};
        if (typeof parsed.data.rating === "number") {
            updates.rating = parsed.data.rating;
        }
        if (typeof parsed.data.comment !== "undefined") {
            const nextComment = normalizeReviewComment(parsed.data.comment);
            if (!nextComment || nextComment.length < 3) {
                return res.status(400).json({
                    message: "Comment must be at least 3 characters.",
                });
            }
            updates.comment = nextComment;
        }
        if (typeof parsed.data.images !== "undefined") {
            const nextImages = normalizeReviewImages(parsed.data.images);
            if (nextImages &&
                nextImages.some((image) => !isValidReviewImageReference(image))) {
                return res.status(400).json({
                    message: "Images must be jpg/png URLs.",
                });
            }
            updates.images = nextImages;
        }
        await review.update(updates);
        const reviewWithRelations = review;
        return res.json({
            success: true,
            data: toReviewResponse(reviewWithRelations, reviewWithRelations?.product ?? reviewWithRelations?.get?.("product")),
        });
    }
    catch (error) {
        console.error("[store/reviews/:id] error", error);
        return res
            .status(500)
            .json({ success: false, message: "Failed to update review" });
    }
});
// PUT /api/store/reviews/product/:productId (auth)
router.put("/reviews/product/:productId", protect, async (req, res, next) => {
    try {
        const productId = Number(req.params.productId);
        if (!Number.isFinite(productId)) {
            return res.status(400).json({ message: "Invalid product id" });
        }
        const parsed = reviewCreateSchema.safeParse({
            ...req.body,
            productId,
        });
        if (!parsed.success) {
            return res.status(400).json({
                message: "Invalid payload",
                errors: parsed.error.flatten(),
            });
        }
        const userId = getAuthUserId(req, res);
        if (!userId)
            return;
        const product = await Product.findByPk(productId, {
            attributes: ["id", "storeId", "name", "slug", "promoImagePath", "imagePaths"],
            include: [
                {
                    model: Store,
                    as: "store",
                    attributes: ["id", "name", "slug"],
                    required: false,
                },
            ],
        });
        if (!product) {
            return res.status(404).json({ message: "Product not found" });
        }
        const { rating, comment, images } = parsed.data;
        const validated = validateReviewSubmission(comment, images);
        if (!validated.ok) {
            return res.status(400).json({ message: validated.message });
        }
        const eligible = await hasEligibleDeliveredOrderItem(userId, productId);
        if (!eligible) {
            return res.status(403).json({
                message: "Product is not eligible for review yet.",
            });
        }
        const existing = await ProductReview.findOne({
            where: { userId, productId },
        });
        if (existing) {
            return res.status(409).json({
                success: false,
                message: "You already reviewed this product.",
            });
        }
        const created = await ProductReview.create({
            userId,
            productId,
            rating,
            comment: validated.comment,
            images: validated.images,
        });
        return res.status(201).json({
            success: true,
            data: toReviewResponse(created, product),
        });
    }
    catch (error) {
        console.error("[store/reviews/product] error", error);
        return res
            .status(500)
            .json({ success: false, message: "Failed to upsert review" });
    }
});
// POST /api/store/orders
// Legacy compatibility path for direct storefront order creation.
// Active storefront checkout should use /api/checkout/preview + /api/checkout/create-multi-store
// so readiness, payment availability, and order/payment contract stay aligned across apps.
router.post("/orders", protect, checkoutSubmitRateLimit, async (req, res, next) => {
    try {
        const parsed = createOrderRequestSchema.safeParse(req.body);
        if (!parsed.success) {
            return res.status(400).json({
                message: "Invalid payload",
                errors: parsed.error.flatten(),
            });
        }
        const userId = getAuthUserId(req, res);
        if (!userId)
            return;
        const { customer, items, paymentMethod, couponCode } = parsed.data;
        const useDefaultShipping = req.body?.useDefaultShipping === true;
        let shippingDetails = normalizeShippingDetails(req.body?.shippingDetails);
        if (useDefaultShipping) {
            const defaultAddress = await getDefaultAddressByUser(userId);
            if (!defaultAddress) {
                return res.status(400).json({
                    message: "Default shipping address not set",
                });
            }
            shippingDetails = normalizeShippingDetails(defaultAddress);
            const missingField = getMissingShippingField(shippingDetails);
            if (missingField) {
                return res.status(400).json({
                    message: `Invalid default shipping address: ${missingField}`,
                });
            }
        }
        else if (shippingDetails) {
            const missingField = getMissingShippingField(shippingDetails);
            if (missingField) {
                return res.status(400).json({
                    message: `Invalid shipping details: ${missingField}`,
                });
            }
        }
        if (!customer && !shippingDetails) {
            return res.status(400).json({
                message: "Customer or shipping details are required",
            });
        }
        const resolvedCustomer = {
            name: shippingDetails?.fullName || customer?.name || "",
            phone: shippingDetails?.phoneNumber || customer?.phone || "",
            address: shippingDetails
                ? toShippingAddressLine(shippingDetails)
                : String(customer?.address || "").trim(),
            notes: customer?.notes ?? null,
        };
        if (!resolvedCustomer.name.trim() ||
            !resolvedCustomer.phone.trim() ||
            !resolvedCustomer.address.trim()) {
            return res.status(400).json({
                message: "Customer shipping information is incomplete",
            });
        }
        console.log("[store] POST /orders hit", new Date().toISOString());
        console.log("[store/orders] payload", {
            customer: resolvedCustomer,
            paymentMethod,
            itemsCount: items.length,
            firstItem: items[0] ?? null,
            useDefaultShipping,
            hasShippingDetails: Boolean(shippingDetails),
        });
        const normalizedCouponCode = normalizeCouponCode(couponCode);
        const normalizedItems = new Map();
        for (const item of items) {
            normalizedItems.set(item.productId, (normalizedItems.get(item.productId) || 0) + item.qty);
        }
        if (normalizedItems.size === 0) {
            return res.status(400).json({ message: "Invalid cart items." });
        }
        await ensureSettingsTable();
        const storeSettings = await getPersistedStoreSettings();
        const availablePaymentMethods = getAvailableCheckoutPaymentMethods(storeSettings);
        const availablePaymentMethodCodes = new Set(availablePaymentMethods.map((method) => String(method?.code || "").toUpperCase()));
        const normalizedPaymentMethod = String(paymentMethod || "").toUpperCase().trim();
        const stripeRuntimeConfig = getStripeRuntimeConfig(storeSettings);
        const shouldUseStripe = normalizedPaymentMethod === "STRIPE";
        if (!availablePaymentMethodCodes.has(normalizedPaymentMethod)) {
            return res.status(409).json({
                code: "STORE_PAYMENT_METHOD_NOT_AVAILABLE",
                message: "Selected payment method is not available for checkout.",
                data: {
                    paymentMethod: normalizedPaymentMethod,
                    availableMethods: availablePaymentMethods,
                },
            });
        }
        if (shouldUseStripe && !stripeRuntimeConfig.enabled) {
            return res.status(409).json({
                code: "STORE_PAYMENT_METHOD_NOT_READY",
                message: "Stripe checkout is not ready for this store yet.",
            });
        }
        const checkoutBaseUrl = shouldUseStripe ? resolveRequestBaseUrl(req) : "";
        if (shouldUseStripe && !checkoutBaseUrl) {
            return res.status(500).json({
                code: "STORE_PAYMENT_CHECKOUT_BASE_URL_MISSING",
                message: "Stripe checkout cannot start because the public base URL is missing.",
            });
        }
        const checkoutUser = shouldUseStripe
            ? await User.findByPk(userId, { attributes: ["id", "name", "email"] })
            : null;
        const tx = await sequelize.transaction();
        try {
            const itemsNorm = Array.from(normalizedItems.entries()).map(([productId, qty]) => ({
                productId: Number(productId),
                qty: Number(qty),
            }));
            const productIds = [
                ...new Set(itemsNorm.map((item) => Number(item.productId))),
            ].filter((id) => Number.isFinite(id) && id > 0);
            if (process.env.NODE_ENV !== "production") {
                console.log("[store/orders] requestedIds", productIds);
            }
            const products = await Product.findAll({
                where: buildPublicProductWhere({
                    id: { [Op.in]: productIds },
                }),
                attributes: [
                    "id",
                    "name",
                    "stock",
                    "price",
                    "salePrice",
                    "status",
                    "isPublished",
                    "sellerSubmissionStatus",
                ],
                include: [
                    buildPublicOperationalStoreInclude({
                        attributes: ["id"],
                    }),
                ],
                transaction: tx,
                lock: tx.LOCK.UPDATE,
            });
            if (process.env.NODE_ENV !== "production") {
                const foundIdsArr = products
                    .map((product) => getProductId(product))
                    .filter((n) => Number.isFinite(n) && n > 0);
                console.log("[store/orders] foundIds", foundIdsArr);
                console.log("[store/orders] sampleProduct", products?.[0]?.toJSON?.() ?? products?.[0]);
            }
            const foundIdsArr = products
                .map((product) => getProductId(product))
                .filter((n) => Number.isFinite(n) && n > 0);
            const foundIds = new Set(foundIdsArr);
            if (products.length !== productIds.length) {
                const missing = productIds.filter((id) => !foundIds.has(id));
                await tx.rollback();
                return res.status(400).json({
                    message: "Invalid productId",
                    missing,
                });
            }
            const byId = new Map(products.map((product) => {
                const id = getProductId(product);
                return [id, product];
            }));
            const getUnitPrice = (product) => {
                const rawSale = product?.getDataValue?.("salePrice") ??
                    product?.get?.("salePrice") ??
                    product?.salePrice;
                const rawPrice = product?.getDataValue?.("price") ??
                    product?.get?.("price") ??
                    product?.price;
                const rawOriginal = product?.getDataValue?.("originalPrice") ??
                    product?.get?.("originalPrice") ??
                    product?.originalPrice;
                const sale = Number(rawSale ?? 0);
                const price = Number(rawPrice ?? 0);
                const original = Number(rawOriginal ?? 0);
                if (Number.isFinite(sale) && sale > 0)
                    return sale;
                if (Number.isFinite(price) && price > 0)
                    return price;
                if (Number.isFinite(original) && original > 0)
                    return original;
                return 0;
            };
            for (const item of itemsNorm) {
                const product = byId.get(item.productId);
                if (!product) {
                    await tx.rollback();
                    return res.status(400).json({
                        message: "Invalid productId",
                        missing: [item.productId],
                    });
                }
                if (process.env.NODE_ENV !== "production") {
                    console.log("[store/orders] stockCheck", {
                        item: { productId: item.productId, qty: item.qty },
                        product: product
                            ? {
                                id: product.get?.("id") ?? product.getDataValue?.("id") ?? product.id,
                                name: product.get?.("name") ?? product.name,
                                stock: product.get?.("stock") ?? product.stock,
                                status: product.get?.("status") ?? product.status,
                                isPublished: product.get?.("isPublished") ?? product.isPublished,
                                published: product.get?.("published") ?? product.published,
                            }
                            : null,
                    });
                }
                const stock = Number(product.getDataValue?.("stock") ?? product.stock ?? 0);
                if (stock < item.qty) {
                    await tx.rollback();
                    return res.status(409).json({
                        message: "Insufficient stock",
                        data: {
                            productId: Number(product.getDataValue?.("id") ?? product.id),
                            name: String(product.getDataValue?.("name") ?? product.name ?? ""),
                            available: stock,
                            requested: item.qty,
                        },
                    });
                }
            }
            let subtotal = 0;
            const orderStoreIds = new Set();
            const responseItems = [];
            const orderItemsPayload = itemsNorm.map((item) => {
                const product = byId.get(item.productId);
                const storeId = Number(product?.store?.id ??
                    product?.get?.("store")?.id ??
                    product?.dataValues?.store?.id ??
                    0);
                if (Number.isFinite(storeId) && storeId > 0) {
                    orderStoreIds.add(storeId);
                }
                const unitPrice = getUnitPrice(product);
                subtotal += unitPrice * item.qty;
                const pid = getProductId(product);
                if (!Number.isFinite(pid)) {
                    throw new Error("Invalid product id for order item");
                }
                const name = product?.getDataValue?.("name") ??
                    product?.get?.("name") ??
                    product?.name ??
                    `Product #${pid}`;
                responseItems.push({
                    productId: pid,
                    name: String(name || `Product #${pid}`),
                    quantity: item.qty,
                    price: unitPrice,
                    lineTotal: unitPrice * item.qty,
                });
                return {
                    productId: pid,
                    product_id: pid,
                    quantity: item.qty,
                    price: unitPrice,
                };
            });
            if (process.env.NODE_ENV !== "production") {
                console.log("[store/orders] orderItemsPayload sample", orderItemsPayload[0]);
            }
            let discountAmount = 0;
            let appliedCouponCode = null;
            let couponPolicyWarnings = [];
            if (normalizedCouponCode) {
                const result = await validateCoupon(normalizedCouponCode, subtotal, {
                    storeIds: Array.from(orderStoreIds),
                    policySurface: "LEGACY_ORDER",
                    itemCount: itemsNorm.reduce((sum, item) => sum + Number(item.qty || 0), 0),
                });
                if (!result.valid) {
                    await tx.rollback();
                    return res.status(400).json({
                        message: result.message || "Coupon invalid/expired/min spend not met",
                    });
                }
                discountAmount = result.discountAmount;
                appliedCouponCode = result.code || normalizedCouponCode;
                couponPolicyWarnings = Array.isArray(result.policyWarnings)
                    ? result.policyWarnings.filter(Boolean)
                    : [];
            }
            const tax = 0;
            const shipping = 0;
            const totalAmount = Math.max(0, subtotal - discountAmount + tax + shipping);
            if (process.env.NODE_ENV !== "production") {
                console.debug("create order totals", {
                    subtotal,
                    total: totalAmount,
                    totalAmount,
                });
            }
            const orderStatus = "pending";
            let stripeCheckout = null;
            const order = await Order.create({
                invoiceNo: `STORE-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
                userId,
                shippingDetails: shippingDetails ?? null,
                customerName: resolvedCustomer.name,
                customerPhone: resolvedCustomer.phone,
                customerAddress: resolvedCustomer.address,
                customerNotes: resolvedCustomer.notes ?? null,
                paymentMethod: normalizedPaymentMethod,
                paymentStatus: "UNPAID",
                totalAmount,
                couponCode: appliedCouponCode,
                discountAmount,
                status: toCanonicalOrderStatus(orderStatus),
            }, { transaction: tx });
            await OrderItem.bulkCreate(orderItemsPayload.map((item) => ({ ...item, orderId: order.id })), { transaction: tx });
            for (const item of itemsNorm) {
                const product = byId.get(item.productId);
                const currentStock = Number(product.getDataValue?.("stock") ?? product.get?.("stock") ?? product.stock ?? 0);
                product.stock = currentStock - item.qty;
                await product.save({ transaction: tx });
            }
            const invoiceNoForPayment = order?.getDataValue?.("invoiceNo") ??
                order?.get?.("invoiceNo") ??
                order?.dataValues?.invoiceNo ??
                order?.invoiceNo ??
                null;
            if (!invoiceNoForPayment) {
                throw new Error("Order invoice reference is missing.");
            }
            if (shouldUseStripe) {
                stripeCheckout = await createStripeCheckoutSession({
                    secretKey: stripeRuntimeConfig.secretKey,
                    baseUrl: checkoutBaseUrl,
                    invoiceNo: String(invoiceNoForPayment),
                    orderId: Number(order.id),
                    amountTotal: totalAmount,
                    lineItems: buildStripeCheckoutLineItems(responseItems),
                    customerEmail: checkoutUser?.get?.("email") ? String(checkoutUser.get("email")) : null,
                    customerName: resolvedCustomer.name,
                    currency: stripeRuntimeConfig.currency,
                });
                if (!stripeCheckout?.url) {
                    throw new Error("Stripe checkout session did not return a redirect URL.");
                }
            }
            await tx.commit();
            const invoiceNo = order?.getDataValue?.("invoiceNo") ??
                order?.get?.("invoiceNo") ??
                order?.dataValues?.invoiceNo ??
                order?.invoiceNo ??
                null;
            const createdAt = order?.getDataValue?.("createdAt") ??
                order?.get?.("createdAt") ??
                order?.createdAt ??
                new Date().toISOString();
            try {
                await Promise.allSettled([
                    createNewOrderNotification({
                        customerName: resolvedCustomer.name ?? null,
                        amount: totalAmount,
                        orderId: Number(order?.id || 0),
                        invoiceNo: invoiceNo ? String(invoiceNo) : null,
                    }),
                    createUserOrderPlacedNotification({
                        userId,
                        orderId: Number(order?.id || 0),
                        invoiceNo: invoiceNo ? String(invoiceNo) : null,
                    }),
                ]);
            }
            catch (notifyError) {
                console.warn("[store/orders] failed to create notification", notifyError);
            }
            return res.status(201).json({
                success: true,
                data: {
                    id: order.id,
                    ref: invoiceNo || String(order.id),
                    invoiceNo,
                    status: orderStatus,
                    totalAmount,
                    createdAt,
                    subtotal,
                    discount: discountAmount,
                    tax,
                    shipping,
                    total: totalAmount,
                    shippingDetails: shippingDetails ?? null,
                    useDefaultShipping,
                    paymentStatus: "UNPAID",
                    paymentMethod: normalizedPaymentMethod,
                    checkoutRedirectMode: stripeCheckout ? "HOSTED" : null,
                    checkoutRedirectUrl: stripeCheckout?.url || null,
                    checkoutSessionId: stripeCheckout?.sessionId || null,
                    couponPolicyWarnings,
                    items: responseItems,
                },
            });
        }
        catch (error) {
            await tx.rollback();
            console.error("[store/orders] error", error);
            const errorMessage = error?.message;
            return res
                .status(500)
                .json({ message: errorMessage || "Failed to create order" });
        }
    }
    catch (error) {
        console.error("[store/orders] error", error);
        const errorMessage = error?.message;
        return res
            .status(500)
            .json({ message: errorMessage || "Failed to create order" });
    }
});
router.get("/orders/:ref/stripe/session", protect, stripeSessionRateLimit, async (req, res, next) => {
    try {
        const userId = getAuthUserId(req, res);
        if (!userId)
            return;
        const refParam = String(req.params.ref || "").trim();
        const sessionId = normalizeStripeSessionId(req.query.sessionId);
        if (!refParam || !sessionId) {
            return res.status(400).json({
                code: "STRIPE_SESSION_QUERY_INVALID",
                message: "Order reference and Stripe session id are required.",
            });
        }
        await ensureSettingsTable();
        const storeSettings = await getPersistedStoreSettings();
        const stripeRuntimeConfig = getStripeRuntimeConfig(storeSettings);
        if (!stripeRuntimeConfig.enabled) {
            return res.status(409).json({
                code: "STORE_PAYMENT_METHOD_NOT_READY",
                message: "Stripe checkout is not ready for this store yet.",
            });
        }
        const order = await loadStoreOrderForStripe(refParam, userId);
        if (!order) {
            return res.status(404).json({
                code: "STORE_ORDER_NOT_FOUND",
                message: "Order not found.",
            });
        }
        const paymentMethod = String(getAttr(order, "paymentMethod") || "").toUpperCase().trim();
        if (paymentMethod !== "STRIPE") {
            return res.status(409).json({
                code: "STORE_ORDER_PAYMENT_METHOD_MISMATCH",
                message: "This order does not use Stripe checkout.",
            });
        }
        const session = await retrieveStripeCheckoutSession({
            secretKey: stripeRuntimeConfig.secretKey,
            sessionId,
        });
        const invoiceNo = String(getAttr(order, "invoiceNo") || refParam);
        const sessionInvoiceNo = String(session.client_reference_id || "") ||
            String(session.metadata?.invoiceNo || "");
        if (sessionInvoiceNo !== invoiceNo) {
            return res.status(409).json({
                code: "STRIPE_SESSION_ORDER_MISMATCH",
                message: "Stripe session does not belong to this order.",
            });
        }
        const syncResult = await syncStoreOrderFromStripeSession({
            session,
            source: "return",
            traceId: getRequestTraceId(req),
        });
        const nextPaymentStatus = syncResult.ok
            ? syncResult.paymentStatus || "UNPAID"
            : String(getAttr(order, "paymentStatus") || "UNPAID").toUpperCase().trim() || "UNPAID";
        const nextOrderStatus = syncResult.ok
            ? syncResult.orderStatus || "pending"
            : String(getAttr(order, "status") || "pending").toLowerCase().trim() || "pending";
        const contract = buildBuyerOrderContractPayload({
            orderStatus: nextOrderStatus,
            paymentStatus: nextPaymentStatus,
            paymentMethod,
            displayStatuses: [nextPaymentStatus === "PAID" ? "PAID" : "CREATED"],
            fulfillmentStatuses: [nextOrderStatus],
        });
        return res.json({
            success: true,
            data: {
                orderRef: invoiceNo,
                sessionId,
                sessionStatus: String(session.status || "").toLowerCase() || null,
                sessionPaymentStatus: String(session.payment_status || "").toUpperCase() || null,
                paymentStatus: nextPaymentStatus,
                orderStatus: nextOrderStatus,
                paid: nextPaymentStatus === "PAID",
                updatedBySync: syncResult.ok ? syncResult.updated : false,
                contract,
                checkoutUrl: String(session.status || "").toLowerCase() === "open" && session.url
                    ? String(session.url)
                    : null,
            },
        });
    }
    catch (error) {
        next(error);
    }
});
router.post("/orders/:ref/stripe/session", protect, stripeSessionRateLimit, async (req, res, next) => {
    try {
        const userId = getAuthUserId(req, res);
        if (!userId)
            return;
        const refParam = String(req.params.ref || "").trim();
        if (!refParam) {
            return res.status(400).json({
                code: "STORE_ORDER_REFERENCE_INVALID",
                message: "Order reference is required.",
            });
        }
        await ensureSettingsTable();
        const storeSettings = await getPersistedStoreSettings();
        const stripeRuntimeConfig = getStripeRuntimeConfig(storeSettings);
        if (!stripeRuntimeConfig.enabled) {
            return res.status(409).json({
                code: "STORE_PAYMENT_METHOD_NOT_READY",
                message: "Stripe checkout is not ready for this store yet.",
            });
        }
        const order = await loadStoreOrderForStripe(refParam, userId);
        if (!order) {
            return res.status(404).json({
                code: "STORE_ORDER_NOT_FOUND",
                message: "Order not found.",
            });
        }
        const paymentMethod = String(getAttr(order, "paymentMethod") || "").toUpperCase().trim();
        const paymentStatus = String(getAttr(order, "paymentStatus") || "UNPAID").toUpperCase().trim() || "UNPAID";
        if (paymentMethod !== "STRIPE") {
            return res.status(409).json({
                code: "STORE_ORDER_PAYMENT_METHOD_MISMATCH",
                message: "This order does not use Stripe checkout.",
            });
        }
        if (paymentStatus === "PAID") {
            return res.status(409).json({
                code: "STORE_ORDER_ALREADY_PAID",
                message: "This order has already been paid.",
            });
        }
        const checkoutBaseUrl = resolveRequestBaseUrl(req);
        if (!checkoutBaseUrl) {
            return res.status(500).json({
                code: "STORE_PAYMENT_CHECKOUT_BASE_URL_MISSING",
                message: "Stripe checkout cannot start because the public base URL is missing.",
            });
        }
        const orderItems = Array.isArray(order.items) ? order.items : [];
        const stripeCheckout = await createStripeCheckoutSession({
            secretKey: stripeRuntimeConfig.secretKey,
            baseUrl: checkoutBaseUrl,
            invoiceNo: String(getAttr(order, "invoiceNo") || refParam),
            orderId: Number(getAttr(order, "id") || 0),
            amountTotal: Number(getAttr(order, "totalAmount") || 0),
            lineItems: buildStripeCheckoutLineItems(orderItems.map((item) => ({
                name: String(item?.product?.name || item?.get?.("product")?.name || "").trim() ||
                    `Product #${String(item?.productId || item?.get?.("productId") || "")}`,
                quantity: Number(item?.quantity || item?.get?.("quantity") || 0),
                price: Number(item?.price || item?.get?.("price") || 0),
            }))),
            customerName: String(getAttr(order, "customerName") || ""),
            currency: stripeRuntimeConfig.currency,
        });
        if (!stripeCheckout?.url) {
            return res.status(502).json({
                code: "STRIPE_SESSION_URL_MISSING",
                message: "Stripe checkout session did not return a redirect URL.",
            });
        }
        return res.json({
            success: true,
            data: {
                orderRef: String(getAttr(order, "invoiceNo") || refParam),
                checkoutRedirectMode: "HOSTED",
                checkoutRedirectUrl: stripeCheckout.url,
                checkoutSessionId: stripeCheckout.sessionId,
            },
        });
    }
    catch (error) {
        next(error);
    }
});
export default router;
