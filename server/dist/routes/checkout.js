import { createHash } from "node:crypto";
import { Router } from "express";
import { Op } from "sequelize";
import { z } from "zod";
import requireAuth from "../middleware/requireAuth.js";
import { Cart, CartItem, Category, DuitkuCallbackInbox, IpaymuCallbackInbox, Order, OrderCollectionClaim, OrderItem, OrderPaymentAttempt, OrderPaymentAttemptEvent, Payment, PaymentProof, Product, Shipment, Store, StorePaymentProfile, Suborder, SuborderItem, TrackingEvent, User, sequelize, } from "../models/index.js";
import { createNewOrderNotification, createSellerNotificationsForStoreRecipients, createUserOrderPlacedNotification, } from "../services/notification.service.js";
import { resolveDuitkuConfig, buildDuitkuCreateInvoiceUrl, } from "../services/duitku/duitkuConfig.service.js";
import { getPersistedStoreSettings } from "../services/storeSettings.js";
import { resolveIpaymuConfig } from "../services/ipaymu/ipaymuConfig.service.js";
import { IpaymuClient } from "../services/ipaymu/ipaymuClient.service.js";
import { persistIpaymuCreatePaymentAttempt } from "../services/ipaymu/ipaymuAttemptPersistence.service.js";
import { normalizeIpaymuChannel, normalizeIpaymuDirectChannelForApi, normalizeIpaymuMethod, parseIpaymuCompoundChannelCode, parseIpaymuDirectInstruction, resolveIpaymuPaymentMethodDisplay, serializeIpaymuDirectInstruction, supportsIpaymuDirectPayment, } from "../services/ipaymu/ipaymuPaymentChannels.service.js";
import { resolveDirectPayConfig, isDirectChannelUsable, } from "../services/directPay/directPayConfig.service.js";
import { createPlatformDirectPaymentSession } from "../services/directPay/directPaySession.service.js";
import { buildDuitkuCreateInvoiceRequest, normalizeDuitkuCreateInvoiceResponse, } from "../services/duitku/duitkuClient.service.js";
import { persistDuitkuCreateInvoiceAttempt } from "../services/duitku/duitkuAttemptPersistence.service.js";
import { buildDuitkuCreateInvoiceHeaders } from "../services/duitku/duitkuSigner.service.js";
import { deriveLegacyPaymentStatus, recalculateParentOrderPaymentStatus, } from "../services/orderPaymentAggregation.service.js";
import { appendPaymentStatusLog } from "../services/paymentStatusLog.service.js";
import { quoteCoupon } from "../services/coupon.service.js";
import { cancelOrderAndRestoreStock, resolveOrderExpiryMinutes, } from "../services/orderCancellation.service.js";
import { buildBuyerOrderPaymentEntry, } from "../services/paymentCheckoutView.service.js";
import { buildGroupedPaymentReadModel } from "../services/groupedPaymentReadModel.service.js";
import { buildPaymentCollectionDto } from "../services/payments/paymentCollectionDto.service.js";
import { resolveDuitkuPaymentMethodDisplay } from "../services/duitku/duitkuPaymentMethodDisplay.service.js";
import { requireSupportedDuitkuPaymentMethodCode } from "../services/duitku/duitkuPaymentMethods.service.js";
import { getProductTypeMetadata } from "../services/productTypeMetadata.js";
import { buildAdminOrderContract, buildFulfillmentStatusMeta, buildPaymentStatusMeta, buildSellerSuborderContract, } from "../services/orderLifecycleContract.service.js";
import { buildOrderShippingReadModel, buildShipmentStatusMeta, } from "../services/orderShippingReadModel.service.js";
import { createCheckoutShipmentForSuborder } from "../services/shipmentPersistence.service.js";
import { getLatestTimelineRecord, sortTimelineDesc, } from "../services/paymentReadModel.js";
import { resolvePreferredStorePaymentProfile, STORE_PAYMENT_PROFILE_BASE_ATTRIBUTES, } from "../services/sharedContracts/storePaymentProfileCompat.js";
import { buildPublicStoreOperationalReadiness } from "../services/sharedContracts/publicStoreIdentity.js";
import { buildBuyerAggregateStatusSummary, buildSplitOperationalTruth, } from "../services/splitOperationalTruth.service.js";
import { buildStorePaymentProfileActivityMeta, buildStorePaymentProfileVerificationMeta, } from "../services/sharedContracts/storePaymentProfileState.js";
import { getDefaultAddressByUser } from "../services/userAddress.service.js";
import { appendAuditNote, fingerprintAuditValue, getRequestTraceId, logOperationalAuditEvent, } from "../services/operationalAudit.service.js";
import { applyRuntimeVariationSanitizerToProduct } from "../services/attributeVariationRuntimeValidation.js";
import { calculateBilledWeight, calculateVolumetricWeight, determineShippingZone, calculateStandaloneShippingRates, } from "../services/standaloneShippingEngine.js";
import { checkoutPreviewRateLimit, checkoutSubmitRateLimit, } from "../middleware/rateLimit.js";
import { resolvePlatformShippingGovernance, } from "../services/systemSettings.js";
const router = Router();
const previewRequestSchema = z.object({
    cartId: z.number().int().positive().optional(),
    shippingAddressId: z.number().int().positive().optional(),
    city: z.string().optional(),
    province: z.string().optional(),
    district: z.string().optional(),
    destination: z
        .object({
        city: z.string().nullable().optional(),
        province: z.string().nullable().optional(),
        district: z.string().nullable().optional(),
        lat: z.number().nullable().optional(),
        lng: z.number().nullable().optional(),
        latitude: z.number().nullable().optional(),
        longitude: z.number().nullable().optional(),
    })
        .optional(),
});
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
const CHECKOUT_REQUEST_KEY_SOURCE = "CHECKOUT_REQUEST_KEY";
const CHECKOUT_REQUEST_KEY_PATTERN = /^[A-Za-z0-9._:-]{8,120}$/;
const CHECKOUT_IDEMPOTENCY_RETRY_AFTER_SECONDS = 2;
const latestCheckoutCartOrder = [
    ["updatedAt", "DESC"],
    ["id", "DESC"],
];
const createCheckoutRouteError = (statusCode, code, message) => Object.assign(new Error(message), { statusCode, code });
const sendCheckoutRouteError = (res, error, fallbackMessage, debugInfo) => {
    const statusCode = Number(error?.statusCode || 0);
    if (Number.isInteger(statusCode) && statusCode >= 400 && statusCode < 500) {
        return res.status(statusCode).json({
            success: false,
            message: error?.message || fallbackMessage,
            code: error?.code || "CHECKOUT_REQUEST_INVALID",
            ...(debugInfo ?? {}),
        });
    }
    return res.status(500).json({
        success: false,
        message: fallbackMessage,
        ...(debugInfo ?? {}),
    });
};
const createMultiStoreSchema = z.object({
    cartId: z.number().int().positive().optional(),
    shippingAddressId: z.number().int().positive().optional(),
    checkoutRequestKey: z
        .string()
        .trim()
        .min(8)
        .max(120)
        .regex(CHECKOUT_REQUEST_KEY_PATTERN)
        .optional()
        .nullable(),
    useDefaultShipping: z.boolean().optional(),
    customer: z
        .object({
        name: z.string().trim().min(2).optional(),
        phone: z.string().trim().min(8).optional(),
        address: z.string().trim().min(8).optional(),
        notes: z.string().trim().optional(),
    })
        .optional(),
    shippingDetails: shippingDetailsSchema.nullable().optional(),
    couponCode: z.string().trim().min(1).optional().nullable(),
    groupCoupons: z
        .array(z.object({
        storeId: z.number().int().positive(),
        couponCode: z.string().trim().min(1),
    }))
        .max(20)
        .optional()
        .nullable(),
    groupShipping: z
        .array(z.object({
        storeId: z.number().int().positive(),
        courierCode: z.string().trim().min(1).max(64),
        courierService: z.string().trim().min(1).max(64),
        shippingFee: z.number().nonnegative().optional(),
        totalWeight: z.number().nonnegative().optional(),
    }))
        .max(20)
        .optional()
        .nullable(),
    paymentMethod: z.enum(["DUITKU", "IPAYMU", "PLATFORM_DIRECT", "QRIS"]).optional().nullable(),
    duitkuPaymentMethod: z.string().trim().max(20).optional().nullable(),
    ipaymuPaymentMethod: z.string().trim().max(32).optional().nullable(),
    ipaymuPaymentChannel: z.string().trim().max(32).optional().nullable(),
    directChannelId: z.string().trim().max(64).optional().nullable(),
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
export const DEFAULT_SHIPPING_TARIFFS = [
    // 1. JNE Express
    {
        courierCode: "JNE",
        courierName: "JNE Express",
        serviceCode: "REG",
        serviceName: "Reguler (REG)",
        category: "regular",
        categoryLabel: "Reguler",
        categoryLabelEn: "Regular",
        ratePerKg: 10000,
        minWeight: 1,
        minFee: 10000,
        estimate: "1 - 3 Hari",
        estimateEn: "1 - 3 Business Days",
    },
    {
        courierCode: "JNE",
        courierName: "JNE Express",
        serviceCode: "YES",
        serviceName: "Yakin Esok Sampai (YES)",
        category: "express",
        categoryLabel: "Kilat",
        categoryLabelEn: "Express",
        ratePerKg: 18000,
        minWeight: 1,
        minFee: 18000,
        estimate: "1 Hari",
        estimateEn: "1 Business Day",
    },
    {
        courierCode: "JNE",
        courierName: "JNE Express",
        serviceCode: "OKE",
        serviceName: "Ongkos Kirim Ekonomis (OKE)",
        category: "economy",
        categoryLabel: "Ekonomi",
        categoryLabelEn: "Economy",
        ratePerKg: 8000,
        minWeight: 1,
        minFee: 8000,
        estimate: "3 - 6 Hari",
        estimateEn: "3 - 6 Business Days",
    },
    {
        courierCode: "JNE",
        courierName: "JNE Express",
        serviceCode: "JTR",
        serviceName: "JNE Trucking (JTR Kargo)",
        category: "cargo",
        categoryLabel: "Kargo",
        categoryLabelEn: "Cargo",
        ratePerKg: 3500,
        minWeight: 10,
        minFee: 35000,
        estimate: "3 - 7 Hari",
        estimateEn: "3 - 7 Business Days",
    },
    // 2. J&T Express
    {
        courierCode: "JNT",
        courierName: "J&T Express",
        serviceCode: "EZ",
        serviceName: "Reguler (EZ)",
        category: "regular",
        categoryLabel: "Reguler",
        categoryLabelEn: "Regular",
        ratePerKg: 10000,
        minWeight: 1,
        minFee: 10000,
        estimate: "2 - 3 Hari",
        estimateEn: "2 - 3 Business Days",
    },
    {
        courierCode: "JNT",
        courierName: "J&T Express",
        serviceCode: "SUPER",
        serviceName: "J&T Super (Kilat)",
        category: "express",
        categoryLabel: "Kilat",
        categoryLabelEn: "Express",
        ratePerKg: 18000,
        minWeight: 1,
        minFee: 18000,
        estimate: "1 - 2 Hari",
        estimateEn: "1 - 2 Business Days",
    },
    {
        courierCode: "JNT",
        courierName: "J&T Express",
        serviceCode: "ECO",
        serviceName: "J&T ECO (Ekonomis)",
        category: "economy",
        categoryLabel: "Ekonomi",
        categoryLabelEn: "Economy",
        ratePerKg: 7000,
        minWeight: 1,
        minFee: 7000,
        estimate: "3 - 7 Hari",
        estimateEn: "3 - 7 Business Days",
    },
    {
        courierCode: "JNT",
        courierName: "J&T Express",
        serviceCode: "J&T Cargo",
        serviceName: "J&T Cargo (Kargo)",
        category: "cargo",
        categoryLabel: "Kargo",
        categoryLabelEn: "Cargo",
        ratePerKg: 3000,
        minWeight: 10,
        minFee: 30000,
        estimate: "3 - 7 Hari",
        estimateEn: "3 - 7 Business Days",
    },
    // 3. SiCepat Express
    {
        courierCode: "SICEPAT",
        courierName: "SiCepat Express",
        serviceCode: "SIUNTUNG",
        serviceName: "Reguler (SIUNTUNG)",
        category: "regular",
        categoryLabel: "Reguler",
        categoryLabelEn: "Regular",
        ratePerKg: 9500,
        minWeight: 1,
        minFee: 9500,
        estimate: "1 - 3 Hari",
        estimateEn: "1 - 3 Business Days",
    },
    {
        courierCode: "SICEPAT",
        courierName: "SiCepat Express",
        serviceCode: "BEST",
        serviceName: "Besok Sampai (BEST)",
        category: "express",
        categoryLabel: "Kilat",
        categoryLabelEn: "Express",
        ratePerKg: 18000,
        minWeight: 1,
        minFee: 18000,
        estimate: "1 Hari",
        estimateEn: "1 Business Day",
    },
    {
        courierCode: "SICEPAT",
        courierName: "SiCepat Express",
        serviceCode: "HALU",
        serviceName: "HALU (Hemat)",
        category: "economy",
        categoryLabel: "Ekonomi",
        categoryLabelEn: "Economy",
        ratePerKg: 7000,
        minWeight: 1,
        minFee: 7000,
        estimate: "2 - 5 Hari",
        estimateEn: "2 - 5 Business Days",
    },
    {
        courierCode: "SICEPAT",
        courierName: "SiCepat Express",
        serviceCode: "GOKIL",
        serviceName: "GOKIL (Cargo Kilat)",
        category: "cargo",
        categoryLabel: "Kargo",
        categoryLabelEn: "Cargo",
        ratePerKg: 3500,
        minWeight: 10,
        minFee: 35000,
        estimate: "2 - 5 Hari",
        estimateEn: "2 - 5 Business Days",
    },
    // 4. Pos Indonesia
    {
        courierCode: "POS",
        courierName: "Pos Indonesia",
        serviceCode: "Pos Reguler",
        serviceName: "Pos Reguler",
        category: "regular",
        categoryLabel: "Reguler",
        categoryLabelEn: "Regular",
        ratePerKg: 9000,
        minWeight: 1,
        minFee: 9000,
        estimate: "2 - 4 Hari",
        estimateEn: "2 - 4 Business Days",
    },
    {
        courierCode: "POS",
        courierName: "Pos Indonesia",
        serviceCode: "Pos Nextday",
        serviceName: "Pos Nextday (Kilat)",
        category: "express",
        categoryLabel: "Kilat",
        categoryLabelEn: "Express",
        ratePerKg: 16000,
        minWeight: 1,
        minFee: 16000,
        estimate: "1 Hari",
        estimateEn: "1 Business Day",
    },
    {
        courierCode: "POS",
        courierName: "Pos Indonesia",
        serviceCode: "Pos Sameday",
        serviceName: "Pos Sameday (Hari Sama)",
        category: "express",
        categoryLabel: "Kilat",
        categoryLabelEn: "Express",
        ratePerKg: 20000,
        minWeight: 1,
        minFee: 20000,
        estimate: "Hari yang Sama",
        estimateEn: "Same Day Delivery",
    },
    {
        courierCode: "POS",
        courierName: "Pos Indonesia",
        serviceCode: "Pos Jumbo",
        serviceName: "Pos Jumbo (Kargo)",
        category: "cargo",
        categoryLabel: "Kargo",
        categoryLabelEn: "Cargo",
        ratePerKg: 4000,
        minWeight: 5,
        minFee: 20000,
        estimate: "3 - 7 Hari",
        estimateEn: "3 - 7 Business Days",
    },
    // 5. Lion Parcel
    {
        courierCode: "LION",
        courierName: "Lion Parcel",
        serviceCode: "REGPACK",
        serviceName: "REGPACK (Reguler)",
        category: "regular",
        categoryLabel: "Reguler",
        categoryLabelEn: "Regular",
        ratePerKg: 9500,
        minWeight: 1,
        minFee: 9500,
        estimate: "2 - 4 Hari",
        estimateEn: "2 - 4 Business Days",
    },
    {
        courierCode: "LION",
        courierName: "Lion Parcel",
        serviceCode: "ONEPACK",
        serviceName: "ONEPACK (Kilat Esok)",
        category: "express",
        categoryLabel: "Kilat",
        categoryLabelEn: "Express",
        ratePerKg: 17500,
        minWeight: 1,
        minFee: 17500,
        estimate: "1 Hari",
        estimateEn: "1 Business Day",
    },
    {
        courierCode: "LION",
        courierName: "Lion Parcel",
        serviceCode: "JAGOPACK",
        serviceName: "JAGOPACK (Ekonomis)",
        category: "economy",
        categoryLabel: "Ekonomi",
        categoryLabelEn: "Economy",
        ratePerKg: 7000,
        minWeight: 1,
        minFee: 7000,
        estimate: "2 - 7 Hari",
        estimateEn: "2 - 7 Business Days",
    },
    {
        courierCode: "LION",
        courierName: "Lion Parcel",
        serviceCode: "BIGPACK",
        serviceName: "BIGPACK (Kargo Besar)",
        category: "cargo",
        categoryLabel: "Kargo",
        categoryLabelEn: "Cargo",
        ratePerKg: 3500,
        minWeight: 10,
        minFee: 35000,
        estimate: "3 - 6 Hari",
        estimateEn: "3 - 6 Business Days",
    },
    // 6. SAPX Express
    {
        courierCode: "SAPX",
        courierName: "SAPX Express",
        serviceCode: "Satria REG",
        serviceName: "Satria REG (Reguler)",
        category: "regular",
        categoryLabel: "Reguler",
        categoryLabelEn: "Regular",
        ratePerKg: 9500,
        minWeight: 1,
        minFee: 9500,
        estimate: "2 - 4 Hari",
        estimateEn: "2 - 4 Business Days",
    },
    {
        courierCode: "SAPX",
        courierName: "SAPX Express",
        serviceCode: "Satria ODS",
        serviceName: "Satria ODS (One Day Service)",
        category: "express",
        categoryLabel: "Kilat",
        categoryLabelEn: "Express",
        ratePerKg: 17000,
        minWeight: 1,
        minFee: 17000,
        estimate: "1 Hari",
        estimateEn: "1 Business Day",
    },
    {
        courierCode: "SAPX",
        courierName: "SAPX Express",
        serviceCode: "Satria Cargo",
        serviceName: "Satria Cargo (Layanan Kargo)",
        category: "cargo",
        categoryLabel: "Kargo",
        categoryLabelEn: "Cargo",
        ratePerKg: 3500,
        minWeight: 10,
        minFee: 35000,
        estimate: "3 - 7 Hari",
        estimateEn: "3 - 7 Business Days",
    },
    // 7. Anteraja
    {
        courierCode: "ANTERAJA",
        courierName: "Anteraja",
        serviceCode: "Regular",
        serviceName: "Anteraja Regular",
        category: "regular",
        categoryLabel: "Reguler",
        categoryLabelEn: "Regular",
        ratePerKg: 10000,
        minWeight: 1,
        minFee: 10000,
        estimate: "2 - 3 Hari",
        estimateEn: "2 - 3 Business Days",
    },
    {
        courierCode: "ANTERAJA",
        courierName: "Anteraja",
        serviceCode: "Next Day",
        serviceName: "Anteraja Next Day",
        category: "express",
        categoryLabel: "Kilat",
        categoryLabelEn: "Express",
        ratePerKg: 18000,
        minWeight: 1,
        minFee: 18000,
        estimate: "1 Hari",
        estimateEn: "1 Business Day",
    },
    {
        courierCode: "ANTERAJA",
        courierName: "Anteraja",
        serviceCode: "Cargo",
        serviceName: "Anteraja Cargo",
        category: "cargo",
        categoryLabel: "Kargo",
        categoryLabelEn: "Cargo",
        ratePerKg: 3500,
        minWeight: 10,
        minFee: 35000,
        estimate: "3 - 6 Hari",
        estimateEn: "3 - 6 Business Days",
    },
];
export const calculateShippingRatesForWeight = (weightKg, isDigital = false, zone = "ZONA_1", zoneMultiplier = 1.0, cargoMultiplier = 1.0) => {
    return calculateStandaloneShippingRates({
        billedWeightKg: weightKg,
        zone,
        zoneMultiplier,
        cargoMultiplier,
        isDigital,
    });
};
const SHIPPING_PER_STORE_FALLBACK = 10000;
const buildMissingCheckoutPaymentProfileStatusMeta = () => ({
    code: "MISSING",
    label: "Not configured",
    tone: "neutral",
    description: "No store payment profile snapshot is configured for this store yet.",
});
const buildCheckoutPaymentProfileStatusMeta = (paymentProfile) => {
    if (!paymentProfile)
        return buildMissingCheckoutPaymentProfileStatusMeta();
    const verificationMeta = buildStorePaymentProfileVerificationMeta(String(paymentProfile?.verificationStatus || "PENDING").toUpperCase());
    return {
        code: String(verificationMeta.code || "PENDING").toUpperCase(),
        label: String(verificationMeta.label || "Pending review"),
        tone: String(verificationMeta.tone || "warning"),
        description: String(verificationMeta.description || "").trim() || null,
    };
};
const buildCheckoutPaymentAvailabilityMeta = (paymentProfile) => {
    const profileStatusMeta = buildCheckoutPaymentProfileStatusMeta(paymentProfile);
    const activityMeta = paymentProfile
        ? buildStorePaymentProfileActivityMeta(Boolean(paymentProfile?.isActive))
        : null;
    const isAvailable = Boolean(paymentProfile?.isActive) &&
        String(paymentProfile?.verificationStatus || "").toUpperCase() === "ACTIVE";
    if (isAvailable) {
        return {
            code: "AVAILABLE",
            label: "Payment ready",
            reason: "This store has an active approved payment setup and can accept checkout.",
            isAvailable: true,
        };
    }
    if (!paymentProfile) {
        return {
            code: "NOT_CONFIGURED",
            label: "Payment setup missing",
            reason: "No store payment profile snapshot is configured yet for this store.",
            isAvailable: false,
        };
    }
    const verificationCode = String(profileStatusMeta.code || "").toUpperCase();
    const isActive = Boolean(paymentProfile?.isActive);
    if (verificationCode === "REJECTED") {
        return {
            code: "REJECTED",
            label: "Payment setup rejected",
            reason: "The latest store payment setup was rejected and must be revised before checkout can continue.",
            isAvailable: false,
        };
    }
    if (verificationCode === "ACTIVE" && !isActive) {
        return {
            code: "INACTIVE",
            label: "Payment setup inactive",
            reason: activityMeta?.description ||
                "The store payment setup exists, but it is not active for checkout yet.",
            isAvailable: false,
        };
    }
    if (verificationCode === "INACTIVE" || !isActive) {
        return {
            code: "INACTIVE",
            label: "Payment setup inactive",
            reason: activityMeta?.description ||
                "The store payment setup exists, but it is not active for checkout yet.",
            isAvailable: false,
        };
    }
    return {
        code: "PENDING_REVIEW",
        label: "Payment review pending",
        reason: profileStatusMeta.description ||
            "The store payment setup exists, but admin review has not approved it yet.",
        isAvailable: false,
    };
};
const PAYMENT_EXPIRY_MINUTES = 240;
const getAttr = (row, key) => row?.getDataValue?.(key) ?? row?.get?.(key) ?? row?.dataValues?.[key] ?? row?.[key];
const toNumber = (value, fallback = 0) => {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : fallback;
};
const CHECKOUT_CART_ITEM_VARIANT_FIELD_COLUMN_MAP = {
    variantKey: "variant_key",
    variantLabel: "variant_label",
    variantSelections: "variant_selections",
    variantSkuSnapshot: "variant_sku_snapshot",
    variantBarcodeSnapshot: "variant_barcode_snapshot",
    unitPriceSnapshot: "unit_price_snapshot",
    unitSalePriceSnapshot: "unit_sale_price_snapshot",
    variantImageSnapshot: "variant_image_snapshot",
};
const ORDER_ITEM_VARIANT_FIELD_COLUMN_MAP = {
    variantKey: "variantKey",
    variantLabel: "variantLabel",
    variantSelections: "variantSelections",
    skuSnapshot: "skuSnapshot",
    barcodeSnapshot: "barcodeSnapshot",
    imageSnapshot: "imageSnapshot",
};
const SUBORDER_ITEM_VARIANT_FIELD_COLUMN_MAP = {
    productTypeSnapshot: "product_type_snapshot",
    variantKey: "variant_key",
    variantLabel: "variant_label",
    variantSelections: "variant_selections",
    barcodeSnapshot: "barcode_snapshot",
    imageSnapshot: "image_snapshot",
};
const CHECKOUT_CART_ITEM_VARIANT_FIELDS = Object.keys(CHECKOUT_CART_ITEM_VARIANT_FIELD_COLUMN_MAP);
const ORDER_ITEM_VARIANT_FIELDS = Object.keys(ORDER_ITEM_VARIANT_FIELD_COLUMN_MAP);
const SUBORDER_ITEM_VARIANT_FIELDS = Object.keys(SUBORDER_ITEM_VARIANT_FIELD_COLUMN_MAP);
let checkoutCartItemVariantFieldSupportPromise = null;
let orderItemVariantFieldSupportPromise = null;
let suborderItemVariantFieldSupportPromise = null;
const normalizeJsonValue = (value) => {
    if (typeof value !== "string")
        return value;
    const trimmed = value.trim();
    if (!trimmed)
        return null;
    try {
        return JSON.parse(trimmed);
    }
    catch {
        return value;
    }
};
const normalizeVariantSelectionCompareKey = (selection) => `${Number(selection?.attributeId) || 0}:${String(selection?.valueId ?? selection?.value ?? "")
    .trim()
    .toLowerCase()}`;
const buildVariantCombinationKey = (selections) => (Array.isArray(selections) ? selections : [])
    .map(normalizeVariantSelectionCompareKey)
    .join("|");
const normalizeVariantSelections = (value) => Array.isArray(value)
    ? value
        .map((entry) => {
        const attributeId = Number(entry?.attributeId);
        const valueText = String(entry?.value || "").trim();
        if (!Number.isInteger(attributeId) || attributeId <= 0 || !valueText)
            return null;
        return {
            attributeId,
            attributeName: String(entry?.attributeName || "").trim() || undefined,
            valueId: entry?.valueId ?? null,
            value: valueText,
        };
    })
        .filter(Boolean)
    : [];
const normalizeProductVariationState = (value) => {
    const normalized = normalizeJsonValue(value);
    if (!normalized || typeof normalized !== "object") {
        return { hasVariants: false, variants: [] };
    }
    const raw = Array.isArray(normalized)
        ? { hasVariants: normalized.length > 0, variants: normalized }
        : normalized;
    const variants = (Array.isArray(raw?.variants) ? raw.variants : [])
        .map((entry, index) => {
        const selections = normalizeVariantSelections(entry?.selections).map((selection) => ({
            ...selection,
            attributeName: String(selection?.attributeName || "").trim(),
        }));
        const combination = String(entry?.combination || "").trim();
        const combinationKey = String(entry?.combinationKey || buildVariantCombinationKey(selections)).trim();
        if (!combination || !combinationKey || selections.length === 0)
            return null;
        const quantityRaw = entry?.quantity === null || typeof entry?.quantity === "undefined" || entry?.quantity === ""
            ? entry?.stock
            : entry?.quantity;
        return {
            id: String(entry?.id || `variant-${index + 1}`),
            combination,
            combinationKey,
            selections,
            sku: String(entry?.sku || "").trim() || null,
            barcode: String(entry?.barcode || "").trim() || null,
            price: entry?.price === null || typeof entry?.price === "undefined" || entry?.price === ""
                ? null
                : Number(entry.price),
            salePrice: entry?.salePrice === null || typeof entry?.salePrice === "undefined" || entry?.salePrice === ""
                ? null
                : Number(entry.salePrice),
            quantity: quantityRaw === null || typeof quantityRaw === "undefined" || quantityRaw === ""
                ? null
                : Math.max(0, Math.round(Number(quantityRaw))),
            image: normalizeUploadsUrl(entry?.image ? String(entry.image) : null),
        };
    })
        .filter(Boolean);
    return {
        hasVariants: Boolean(raw?.hasVariants) || variants.length > 0,
        variants,
    };
};
const resolveVariantUnitPrice = (variant, product) => {
    const variantPrice = toNumber(variant?.price, 0);
    const variantSalePrice = toNumber(variant?.salePrice, 0);
    if (variantSalePrice > 0 && variantSalePrice < variantPrice) {
        return {
            unitPrice: variantSalePrice,
            unitOriginalPrice: variantPrice,
        };
    }
    const fallbackOriginal = variantPrice > 0 ? variantPrice : toNumber(getAttr(product, "price"), 0);
    return {
        unitPrice: fallbackOriginal,
        unitOriginalPrice: fallbackOriginal,
    };
};
const resolveTableColumnSupport = async (tableNames, fieldColumnMap, supportedFields) => {
    const queryInterface = sequelize.getQueryInterface();
    let description = {};
    for (const tableName of tableNames) {
        try {
            description = (await queryInterface.describeTable(tableName));
            break;
        }
        catch {
            description = {};
        }
    }
    const columns = new Set(Object.keys(description || {}));
    return new Set(supportedFields.filter((field) => columns.has(fieldColumnMap[field])));
};
const getCheckoutCartItemSupportedVariantFields = async () => {
    if (!checkoutCartItemVariantFieldSupportPromise) {
        checkoutCartItemVariantFieldSupportPromise = resolveTableColumnSupport(["cart_items", "CartItems"], CHECKOUT_CART_ITEM_VARIANT_FIELD_COLUMN_MAP, CHECKOUT_CART_ITEM_VARIANT_FIELDS);
    }
    return checkoutCartItemVariantFieldSupportPromise;
};
const getOrderItemSupportedVariantFields = async () => {
    if (!orderItemVariantFieldSupportPromise) {
        orderItemVariantFieldSupportPromise = resolveTableColumnSupport(["OrderItems", "order_items"], ORDER_ITEM_VARIANT_FIELD_COLUMN_MAP, ORDER_ITEM_VARIANT_FIELDS);
    }
    return orderItemVariantFieldSupportPromise;
};
const getSuborderItemSupportedVariantFields = async () => {
    if (!suborderItemVariantFieldSupportPromise) {
        suborderItemVariantFieldSupportPromise = resolveTableColumnSupport(["suborder_items", "SuborderItems"], SUBORDER_ITEM_VARIANT_FIELD_COLUMN_MAP, SUBORDER_ITEM_VARIANT_FIELDS);
    }
    return suborderItemVariantFieldSupportPromise;
};
const buildSupportedSnapshotFields = (snapshot, supportedFields, fields) => fields.reduce((acc, field) => {
    if (supportedFields.has(field)) {
        acc[field] = snapshot[field];
    }
    return acc;
}, {});
const normalizeUploadsUrl = (value) => {
    if (!value)
        return null;
    const text = String(value).trim();
    if (!text)
        return null;
    if (/^https?:\/\//i.test(text))
        return text;
    if (text.startsWith("/"))
        return text;
    return `/uploads/${text}`;
};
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
const resolveCheckoutInvalidItemMessage = (code, extras = {}) => {
    switch (String(code || "").trim().toUpperCase()) {
        case "PRODUCT_VARIANT_REQUIRED":
            return "Choose a variant before continuing with checkout.";
        case "PRODUCT_VARIANT_MISSING":
            return "This cart line has lost its variant selection. Remove it and choose the variant again.";
        case "VARIANT_NOT_AVAILABLE":
            return "This variant is no longer available. Remove it or choose another variant.";
        case "PRODUCT_OUT_OF_STOCK":
            return "This product is currently out of stock.";
        case "PRODUCT_STOCK_REDUCED": {
            const available = Math.max(0, Number(extras.available || 0));
            return `Stock changed. Reduce the quantity to ${available} and try again.`;
        }
        case "PRODUCT_NOT_PUBLIC":
            return "This item is no longer publicly available for checkout.";
        case "PRODUCT_STORE_UNMAPPED":
            return "This item is missing its store checkout binding and cannot proceed.";
        default:
            return "This cart line is currently blocked from checkout.";
    }
};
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
const getProductImage = (product) => {
    const promo = getAttr(product, "promoImagePath");
    if (promo)
        return normalizeUploadsUrl(String(promo));
    const rawImages = getAttr(product, "imagePaths");
    if (Array.isArray(rawImages) && rawImages.length > 0) {
        return normalizeUploadsUrl(String(rawImages[0] || ""));
    }
    if (typeof rawImages === "string") {
        try {
            const parsed = JSON.parse(rawImages);
            if (Array.isArray(parsed) && parsed.length > 0) {
                return normalizeUploadsUrl(String(parsed[0] || ""));
            }
        }
        catch {
            // ignore malformed image payloads
        }
    }
    return null;
};
const getProductImageList = (product) => {
    const rawImages = normalizeJsonValue(getAttr(product, "imagePaths"));
    if (Array.isArray(rawImages)) {
        return rawImages
            .map((entry) => normalizeUploadsUrl(String(entry || "")))
            .filter(Boolean);
    }
    const primary = getProductImage(product);
    return primary ? [primary] : [];
};
const getProductUnitPrice = (product) => {
    const rawSalePrice = toNumber(getAttr(product, "salePrice"), 0);
    const rawPrice = toNumber(getAttr(product, "price"), 0);
    return rawSalePrice > 0 && rawSalePrice < rawPrice ? rawSalePrice : rawPrice;
};
const isStorefrontProductVisible = (product) => {
    const status = String(getAttr(product, "status") || "").trim().toLowerCase();
    const isPublished = Boolean(getAttr(product, "isPublished") ?? getAttr(product, "published"));
    const submissionStatus = String(getAttr(product, "sellerSubmissionStatus") || "none")
        .trim()
        .toLowerCase();
    const store = product?.store ?? product?.get?.("store") ?? null;
    const operationalReadiness = store ? buildPublicStoreOperationalReadiness(store) : null;
    return (status === "active" &&
        isPublished &&
        submissionStatus === "none" &&
        Boolean(getAttr(product, "storeId")) &&
        Boolean(operationalReadiness?.isReady));
};
const getCheckoutStoreReadinessBlocker = (product) => {
    const status = String(getAttr(product, "status") || "").trim().toLowerCase();
    const isPublished = Boolean(getAttr(product, "isPublished") ?? getAttr(product, "published"));
    const submissionStatus = String(getAttr(product, "sellerSubmissionStatus") || "none")
        .trim()
        .toLowerCase();
    const store = product?.store ?? product?.get?.("store") ?? null;
    const storeId = toNumber(getAttr(product, "storeId"), 0);
    if (status !== "active" || !isPublished || submissionStatus !== "none" || !storeId) {
        return null;
    }
    const operationalReadiness = store ? buildPublicStoreOperationalReadiness(store) : null;
    if (operationalReadiness?.isReady)
        return null;
    const storeName = String(getAttr(store, "name") || `Store #${storeId}`);
    const readinessDescription = String(operationalReadiness?.description || "").trim() ||
        "This store is not operational for buyer checkout yet.";
    return {
        reason: "PRODUCT_NOT_PUBLIC",
        message: `${storeName} cannot accept checkout yet. ${readinessDescription}`,
        meta: {
            blockedBy: operationalReadiness?.blockedBy || "STORE_READINESS",
            storeReadinessCode: operationalReadiness?.code || "STORE_NOT_READY",
            storeStatusCode: operationalReadiness?.storeStatusCode || null,
            paymentProfileCode: operationalReadiness?.paymentProfileCode || null,
        },
    };
};
const buildPublicProductWhere = (extraWhere = {}) => ({
    ...extraWhere,
    status: "active",
    isPublished: true,
    sellerSubmissionStatus: "none",
});
const buildCheckoutLineId = (productId, variantKey) => `${productId}:${String(variantKey || "").trim().toLowerCase() || "base"}`;
const cloneCheckoutProductForCartItem = (product, cartItem) => {
    const plain = typeof product?.get === "function" ? product.get({ plain: true }) : { ...(product || {}) };
    plain.CartItem = cartItem ?? null;
    return plain;
};
const resolveCheckoutCartLineSnapshot = (product) => {
    const productId = toNumber(getAttr(product, "id"), 0);
    const cartItem = product?.CartItem ?? product?.cartItem ?? null;
    const variantKey = String(cartItem?.variantKey || "").trim() || null;
    const variantSelections = normalizeVariantSelections(normalizeJsonValue(cartItem?.variantSelections));
    const requestedSelectionKey = variantSelections.length > 0 ? buildVariantCombinationKey(variantSelections) : "";
    const variationState = normalizeProductVariationState(getAttr(product, "variations"));
    const selectedVariant = variationState.hasVariants
        ? variationState.variants.find((entry) => String(entry?.combinationKey || "").trim().toLowerCase() ===
            String(variantKey || "").trim().toLowerCase() ||
            (requestedSelectionKey &&
                buildVariantCombinationKey(Array.isArray(entry?.selections) ? entry.selections : [])
                    .toLowerCase() === requestedSelectionKey.toLowerCase())) || null
        : null;
    const hasVariantSelection = Boolean(variantKey) || variantSelections.length > 0;
    if (variationState.hasVariants && !selectedVariant) {
        return {
            lineId: buildCheckoutLineId(productId, variantKey),
            cartItemId: toNumber(cartItem?.id, 0) || null,
            variantKey,
            variantSelections,
            invalidReason: "PRODUCT_VARIANT_MISSING",
        };
    }
    if (variationState.hasVariants && selectedVariant && String(selectedVariant?.status || "").toLowerCase() === "inactive") {
        return {
            lineId: buildCheckoutLineId(productId, variantKey),
            cartItemId: toNumber(cartItem?.id, 0) || null,
            variantKey,
            variantSelections,
            invalidReason: "VARIANT_NOT_AVAILABLE",
        };
    }
    const variantSnapshot = selectedVariant
        ? resolveVariantUnitPrice(selectedVariant, product)
        : {
            unitPrice: getProductUnitPrice(product),
            unitOriginalPrice: toNumber(getAttr(product, "price"), 0),
        };
    return {
        lineId: buildCheckoutLineId(productId, variantKey),
        cartItemId: toNumber(cartItem?.id, 0) || null,
        variantKey,
        variantLabel: String(cartItem?.variantLabel || selectedVariant?.combination || "").trim() || null,
        variantSelections: variantSelections.length > 0 ? variantSelections : selectedVariant?.selections ?? [],
        sku: String(selectedVariant?.sku || cartItem?.variantSkuSnapshot || getAttr(product, "sku") || "").trim() || null,
        barcode: String(selectedVariant?.barcode || cartItem?.variantBarcodeSnapshot || "").trim() || null,
        image: normalizeUploadsUrl(selectedVariant?.image || cartItem?.variantImageSnapshot || getProductImageList(product)[0] || null),
        unitPrice: variantSnapshot.unitPrice,
        unitOriginalPrice: variantSnapshot.unitOriginalPrice,
        stock: selectedVariant && Number.isFinite(Number(selectedVariant?.quantity))
            ? Math.max(0, Math.round(Number(selectedVariant.quantity)))
            : Math.max(0, toNumber(getAttr(product, "stock"), 0)),
        invalidReason: null,
        hasVariants: variationState.hasVariants,
    };
};
const getAuthUser = (req) => {
    const userId = Number(req?.user?.id);
    return {
        id: Number.isFinite(userId) ? userId : null,
        role: String(req?.user?.role || "").toLowerCase().trim(),
    };
};
const isAdminRole = (role) => role === "admin" || role === "super_admin" || role === "staff";
const buildInvoiceNo = () => `STORE-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
const buildIdempotentInvoiceNo = (userId, requestKey) => {
    const digest = createHash("sha256")
        .update(`${userId}:${requestKey}`)
        .digest("hex")
        .slice(0, 24)
        .toUpperCase();
    return `STORE-IDEMP-${digest}`;
};
const formatCompactOrderNumber = (invoiceNo, orderId, createdAt) => {
    const raw = String(invoiceNo || "").trim();
    if (/^TP-\d{6}-\w+/i.test(raw))
        return raw;
    const d = createdAt ? new Date(createdAt) : new Date();
    const dateStr = !Number.isNaN(d.getTime())
        ? `${String(d.getFullYear()).slice(-2)}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`
        : "261104";
    const numPart = orderId
        ? String(orderId).padStart(4, "0")
        : raw.replace(/[^A-Za-z0-9]/g, "").slice(-4) || "0001";
    return `TP-${dateStr}-${numPart}`;
};
const buildSuborderNumber = (invoiceNo, index) => `${invoiceNo}-S${String(index + 1).padStart(2, "0")}`;
const buildInternalPaymentReference = (suborderNumber) => `${suborderNumber}-PAY`;
const buildAppliedCouponAttribution = (quoted) => {
    if (!quoted?.valid || !quoted.code) {
        return {
            appliedCouponId: null,
            appliedCouponCode: null,
            appliedCouponScopeType: null,
        };
    }
    return {
        appliedCouponId: Number.isFinite(Number(quoted.couponId)) && Number(quoted.couponId) > 0
            ? Number(quoted.couponId)
            : null,
        appliedCouponCode: String(quoted.code).trim().toUpperCase() || null,
        appliedCouponScopeType: quoted.scopeType === "PLATFORM" || quoted.scopeType === "STORE" ? quoted.scopeType : null,
    };
};
const buildPaymentExpiry = () => {
    const expiresAt = new Date();
    expiresAt.setMinutes(expiresAt.getMinutes() + PAYMENT_EXPIRY_MINUTES);
    return expiresAt;
};
const buildCheckoutCartProductSnapshot = (product, cartItem) => {
    const snapshot = {
        id: toNumber(getAttr(cartItem, "id"), 0) || null,
        quantity: toNumber(getAttr(cartItem, "quantity"), 0),
        variantKey: String(getAttr(cartItem, "variantKey") || "").trim() || null,
        variantLabel: String(getAttr(cartItem, "variantLabel") || "").trim() || null,
        variantSelections: Array.isArray(normalizeJsonValue(getAttr(cartItem, "variantSelections")))
            ? normalizeJsonValue(getAttr(cartItem, "variantSelections"))
            : [],
        variantSkuSnapshot: String(getAttr(cartItem, "variantSkuSnapshot") || "").trim() || null,
        variantBarcodeSnapshot: String(getAttr(cartItem, "variantBarcodeSnapshot") || "").trim() || null,
        unitPriceSnapshot: getAttr(cartItem, "unitPriceSnapshot"),
        unitSalePriceSnapshot: getAttr(cartItem, "unitSalePriceSnapshot"),
        variantImageSnapshot: normalizeUploadsUrl(String(getAttr(cartItem, "variantImageSnapshot") || "").trim() || null),
    };
    if (!product)
        return null;
    product.setDataValue?.("CartItem", snapshot);
    product.CartItem = snapshot;
    return product;
};
const getCheckoutCartLineDedupeKey = (product) => {
    const cartItem = product?.CartItem ?? product?.cartItem ?? null;
    const cartItemId = toNumber(cartItem?.id, 0);
    if (cartItemId > 0)
        return `cart-item:${cartItemId}`;
    const productId = toNumber(getAttr(product, "id"), 0);
    const store = product?.store ?? product?.get?.("store") ?? null;
    const storeId = toNumber(getAttr(product, "storeId") ?? getAttr(store, "id"), 0);
    const storeSlug = String(getAttr(store, "slug") || "").trim().toLowerCase();
    const variantKey = String(cartItem?.variantKey || "").trim().toLowerCase();
    const variantSelections = normalizeVariantSelections(normalizeJsonValue(cartItem?.variantSelections));
    const variantIdentity = variantKey ||
        (variantSelections.length > 0
            ? buildVariantCombinationKey(variantSelections).toLowerCase()
            : "base");
    return [
        "cart-line",
        storeId > 0 ? `store-id:${storeId}` : `store-slug:${storeSlug}`,
        `product:${productId}`,
        `variant:${variantIdentity}`,
    ].join("|");
};
const dedupeCheckoutCartProducts = (products, label) => {
    const deduped = new Map();
    const duplicateKeys = [];
    for (const product of Array.isArray(products) ? products : []) {
        const key = getCheckoutCartLineDedupeKey(product);
        if (deduped.has(key)) {
            duplicateKeys.push(key);
            continue;
        }
        deduped.set(key, product);
    }
    if (duplicateKeys.length > 0 && process.env.NODE_ENV !== "production") {
        console.warn("[checkout] duplicate cart lines ignored after read", {
            label,
            duplicateCount: duplicateKeys.length,
            duplicateKeys,
        });
    }
    return Array.from(deduped.values());
};
const buildCartInclude = async (includePaymentMedia = false) => {
    const supportedCartItemFields = await getCheckoutCartItemSupportedVariantFields();
    return [
        {
            model: Product,
            as: "Products",
            attributes: [
                "id",
                "name",
                "slug",
                "sku",
                "price",
                "salePrice",
                "promoImagePath",
                "imagePaths",
                "storeId",
                "stock",
                "status",
                "isPublished",
                "sellerSubmissionStatus",
                "userId",
                "categoryId",
                "variations",
                "seo",
                "weight",
            ],
            through: {
                attributes: [
                    "id",
                    "quantity",
                    ...CHECKOUT_CART_ITEM_VARIANT_FIELDS.filter((field) => supportedCartItemFields.has(field)),
                ],
            },
            include: [
                {
                    model: Category,
                    as: "category",
                    attributes: ["id", "name", "code"],
                },
                {
                    model: Store,
                    as: "store",
                    attributes: ["id", "activeStorePaymentProfileId", "name", "slug", "status"],
                    include: [
                        {
                            model: StorePaymentProfile,
                            as: "activePaymentProfile",
                            attributes: [...STORE_PAYMENT_PROFILE_BASE_ATTRIBUTES],
                            required: false,
                        },
                    ],
                },
            ],
        },
    ];
};
const loadCheckoutCartProducts = async (cartId, transaction, includePaymentMedia = false) => {
    const supportedCartItemFields = await getCheckoutCartItemSupportedVariantFields();
    const rows = await CartItem.findAll({
        where: { cartId },
        attributes: [
            "id",
            "productId",
            "quantity",
            ...CHECKOUT_CART_ITEM_VARIANT_FIELDS.filter((field) => supportedCartItemFields.has(field)),
        ],
        include: [
            {
                model: Product,
                attributes: [
                    "id",
                    "name",
                    "slug",
                    "sku",
                    "price",
                    "salePrice",
                    "promoImagePath",
                    "imagePaths",
                    "storeId",
                    "stock",
                    "status",
                    "isPublished",
                    "sellerSubmissionStatus",
                    "userId",
                    "categoryId",
                    "variations",
                    "seo",
                    "weight",
                ],
                required: true,
                include: [
                    {
                        model: Category,
                        as: "category",
                        attributes: ["id", "name", "code"],
                    },
                    {
                        model: Store,
                        as: "store",
                        attributes: ["id", "activeStorePaymentProfileId", "name", "slug", "status"],
                        include: [
                            {
                                model: StorePaymentProfile,
                                as: "activePaymentProfile",
                                attributes: [...STORE_PAYMENT_PROFILE_BASE_ATTRIBUTES],
                                required: false,
                            },
                        ],
                    },
                ],
            },
        ],
        transaction,
        order: [["id", "ASC"]],
    });
    const products = rows
        .map((row) => buildCheckoutCartProductSnapshot(row?.Product ?? row?.product ?? null, row))
        .filter(Boolean);
    return dedupeCheckoutCartProducts(products, "checkout-cart-products");
};
const findCartForUser = async (userId, cartId, transaction, includePaymentMedia = false) => {
    const where = { userId };
    if (cartId)
        where.id = cartId;
    const cart = await Cart.findOne({
        where,
        ...(cartId ? {} : { order: latestCheckoutCartOrder }),
        transaction,
        lock: transaction?.LOCK?.UPDATE,
    });
    if (!cart)
        return null;
    const resolvedCartId = toNumber(getAttr(cart, "id"), 0);
    if (cartId && resolvedCartId > 0) {
        const latestCart = await Cart.findOne({
            where: { userId },
            attributes: ["id"],
            order: latestCheckoutCartOrder,
            transaction,
            lock: transaction?.LOCK?.UPDATE,
        });
        const latestCartId = toNumber(getAttr(latestCart, "id"), 0);
        if (latestCartId > 0 && latestCartId !== resolvedCartId) {
            throw createCheckoutRouteError(409, "CHECKOUT_CART_STALE", "Checkout cart is stale. Refresh the cart before previewing or placing the order.");
        }
    }
    const products = resolvedCartId > 0
        ? await loadCheckoutCartProducts(resolvedCartId, transaction, includePaymentMedia)
        : [];
    cart.Products = products;
    return cart;
};
const loadCheckoutFallbackPaymentProfiles = async (storeIds, transaction) => {
    if (!storeIds.length)
        return new Map();
    const profiles = await StorePaymentProfile.findAll({
        where: { storeId: { [Op.in]: storeIds } },
        attributes: [...STORE_PAYMENT_PROFILE_BASE_ATTRIBUTES],
        order: [
            ["storeId", "ASC"],
            ["isActive", "DESC"],
            ["updatedAt", "DESC"],
            ["id", "DESC"],
        ],
        transaction,
    });
    const byStoreId = new Map();
    for (const profile of profiles) {
        const storeId = toNumber(getAttr(profile, "storeId"), 0);
        if (storeId > 0 && !byStoreId.has(storeId)) {
            byStoreId.set(storeId, profile);
        }
    }
    return byStoreId;
};
const loadCheckoutStoreSnapshots = async (storeIds, transaction) => {
    const normalizedIds = Array.from(new Set(storeIds.map((value) => toNumber(value, 0)).filter((value) => value > 0)));
    if (!normalizedIds.length) {
        return new Map();
    }
    const stores = await Store.findAll({
        where: { id: { [Op.in]: normalizedIds } },
        attributes: [
            "id",
            "ownerUserId",
            "activeStorePaymentProfileId",
            "name",
            "slug",
            "status",
            "city",
            "district",
            "province",
            "addressLine1",
            "addressLine2",
            "postalCode",
        ],
        include: [
            {
                model: StorePaymentProfile,
                as: "activePaymentProfile",
                attributes: [...STORE_PAYMENT_PROFILE_BASE_ATTRIBUTES],
                required: false,
            },
        ],
        transaction,
    });
    const fallbackProfiles = await loadCheckoutFallbackPaymentProfiles(normalizedIds, transaction);
    for (const store of stores) {
        const storeId = toNumber(getAttr(store, "id"), 0);
        const fallbackProfile = fallbackProfiles.get(storeId) ?? null;
        if (fallbackProfile) {
            store.setDataValue?.("paymentProfile", fallbackProfile);
            store.paymentProfile = fallbackProfile;
        }
    }
    return new Map(stores.map((store) => [toNumber(getAttr(store, "id")), store]));
};
const attachStoreSnapshotsToProducts = async (products, transaction) => {
    const storeSnapshots = await loadCheckoutStoreSnapshots((Array.isArray(products) ? products : []).map((product) => toNumber(getAttr(product, "storeId"), 0)), transaction);
    for (const product of Array.isArray(products) ? products : []) {
        const storeId = toNumber(getAttr(product, "storeId"), 0);
        const store = storeSnapshots.get(storeId);
        if (store) {
            product.setDataValue?.("store", store);
            product.store = store;
        }
        await applyRuntimeVariationSanitizerToProduct(product, { transaction });
    }
    return products;
};
const serializePreviewGroup = (group) => ({
    storeId: group.storeId,
    storeName: group.storeName,
    storeSlug: group.storeSlug,
    city: group.storeOrigin?.city || group.store?.city || "Kota Makassar",
    province: group.storeOrigin?.province || group.store?.province || "Sulawesi Selatan",
    district: group.storeOrigin?.district || group.store?.district || "Rappocini",
    lat: group.storeOrigin?.lat ?? group.store?.lat ?? group.store?.latitude ?? null,
    lng: group.storeOrigin?.lng ?? group.store?.lng ?? group.store?.longitude ?? null,
    shippingSetup: group.shippingSetup || group.store?.shippingSetup || null,
    subtotalAmount: group.subtotalAmount,
    shippingAmount: group.shippingAmount,
    totalAmount: group.totalAmount,
    courierCode: group.courierCode || "JNE",
    courierService: group.courierService || "REG",
    totalPackageWeightKg: group.totalPackageWeightKg ?? 1,
    totalPackageWeightGrams: group.totalPackageWeightGrams ?? 1000,
    hasPhysicalItems: Boolean(group.hasPhysicalItems),
    hasDigitalItems: Boolean(group.hasDigitalItems),
    hasServiceItems: Boolean(group.hasServiceItems),
    isStoreNonPhysical: Boolean(group.isStoreNonPhysical),
    isStoreService: Boolean(group.isStoreService),
    isStoreDigital: Boolean(group.isStoreDigital),
    availableShippingRates: group.availableShippingRates || [],
    defaultShippingOption: group.defaultShippingOption || null,
    paymentAvailable: group.paymentAvailable,
    paymentMethod: group.paymentMethod,
    paymentProfileStatus: group.paymentProfileStatus,
    paymentProfileStatusMeta: group.paymentProfileStatusMeta || null,
    paymentAvailabilityMeta: group.paymentAvailabilityMeta || null,
    merchantName: group.merchantName,
    accountName: group.accountName,
    qrisImageUrl: group.qrisImageUrl,
    qrisPayload: group.qrisPayload,
    paymentInstruction: group.paymentInstruction,
    warning: group.warning,
    items: group.items.map((item) => ({
        lineId: item.lineId,
        cartItemId: item.cartItemId,
        productId: item.productId,
        productName: item.productName,
        slug: item.slug,
        qty: item.qty,
        price: item.price,
        lineTotal: item.lineTotal,
        image: item.image,
        stock: item.stock,
        sku: item.sku,
        barcode: item.barcode,
        weight: item.weight ?? 1000,
        lineWeight: item.lineWeight ?? ((item.weight ?? 1000) * item.qty),
        productType: item.productType || "physical",
        isPhysical: item.isPhysical ?? (item.productType === "physical"),
        isDigital: item.isDigital ?? (item.productType === "digital"),
        isService: item.isService ?? (item.productType === "service"),
        isWeightless: item.isWeightless ?? (item.productType === "digital" || item.productType === "service"),
        serviceDeliveryType: item.serviceDeliveryType,
        serviceDuration: item.serviceDuration,
        serviceInstructions: item.serviceInstructions,
        serviceContactWhatsapp: item.serviceContactWhatsapp,
        digitalInstructions: item.digitalInstructions,
        variantKey: item.variantKey,
        variantLabel: item.variantLabel,
        variantSelections: item.variantSelections ?? [],
        category: item.category,
    })),
});
const buildInvalidCheckoutItem = (product, reason, extras = {}) => {
    const productId = toNumber(getAttr(product, "id"));
    const variantKey = String(product?.CartItem?.variantKey || "").trim() || null;
    const lineId = buildCheckoutLineId(productId, variantKey);
    const available = extras.available == null ? null : Math.max(0, Number(extras.available) || 0);
    const requested = extras.requested == null ? null : Math.max(0, Number(extras.requested) || 0);
    const explicitMessage = String(extras.message || "").trim();
    return {
        lineId,
        cartItemId: toNumber(product?.CartItem?.id, 0) || null,
        productId,
        productName: String(getAttr(product, "name") || `Product #${productId}`),
        code: reason,
        reason,
        variantKey,
        message: explicitMessage || resolveCheckoutInvalidItemMessage(reason, extras),
        meta: {
            productId,
            lineId,
            cartItemId: toNumber(product?.CartItem?.id, 0) || null,
            variantKey,
            availableStock: available,
            requestedQty: requested,
            ...(extras.meta && typeof extras.meta === "object" ? extras.meta : {}),
        },
        available,
        requested,
    };
};
const prepareCartGroups = (cartItems, options = {}) => {
    const groupsMap = new Map();
    const invalidItems = [];
    let totalItems = 0;
    let subtotalAmount = 0;
    for (const product of cartItems) {
        const productId = toNumber(getAttr(product, "id"));
        const storeId = toNumber(getAttr(product, "storeId"));
        const quantity = toNumber(product?.CartItem?.quantity, 0);
        const lineSnapshot = resolveCheckoutCartLineSnapshot(product);
        const stock = Math.max(0, toNumber(lineSnapshot.stock, 0));
        const unitPrice = Math.max(0, toNumber(lineSnapshot.unitPrice, 0));
        const lineTotal = unitPrice * quantity;
        if (!storeId) {
            invalidItems.push(buildInvalidCheckoutItem(product, "PRODUCT_STORE_UNMAPPED"));
            continue;
        }
        if (!isStorefrontProductVisible(product)) {
            const readinessBlocker = getCheckoutStoreReadinessBlocker(product);
            invalidItems.push(buildInvalidCheckoutItem(product, readinessBlocker?.reason || "PRODUCT_NOT_PUBLIC", readinessBlocker || {}));
            continue;
        }
        if (lineSnapshot.invalidReason) {
            invalidItems.push({
                ...buildInvalidCheckoutItem(product, lineSnapshot.invalidReason, {
                    available: stock,
                    requested: quantity,
                }),
                lineId: lineSnapshot.lineId,
                cartItemId: lineSnapshot.cartItemId,
                variantKey: lineSnapshot.variantKey,
            });
            continue;
        }
        if (stock <= 0) {
            invalidItems.push(buildInvalidCheckoutItem(product, "PRODUCT_OUT_OF_STOCK", {
                available: stock,
                requested: quantity,
            }));
            continue;
        }
        if (stock < quantity) {
            invalidItems.push(buildInvalidCheckoutItem(product, "PRODUCT_STOCK_REDUCED", {
                available: stock,
                requested: quantity,
            }));
            continue;
        }
        totalItems += quantity;
        subtotalAmount += lineTotal;
        const store = product?.store ?? product?.get?.("store") ?? null;
        const paymentProfile = resolvePreferredStorePaymentProfile(store);
        const hasManualQris = Boolean(paymentProfile?.isActive) &&
            String(paymentProfile?.verificationStatus || "").toUpperCase() === "ACTIVE";
        const hasPlatformGateway = Boolean(options.activeGatewayCode || options.isDuitkuEnabled);
        const paymentAvailable = Boolean(hasPlatformGateway || hasManualQris);
        const paymentProfileStatus = paymentProfile
            ? String(paymentProfile.verificationStatus || "PENDING").toUpperCase()
            : hasPlatformGateway
                ? "GATEWAY_ACTIVE"
                : "MISSING";
        const paymentProfileStatusMeta = buildCheckoutPaymentProfileStatusMeta(paymentProfile);
        const paymentAvailabilityMeta = buildCheckoutPaymentAvailabilityMeta(paymentProfile);
        if (!groupsMap.has(storeId)) {
            groupsMap.set(storeId, {
                storeId,
                storeName: String(store?.name || `Store #${storeId}`),
                storeSlug: String(store?.slug || ""),
                store,
                paymentProfile,
                subtotalAmount: 0,
                shippingAmount: SHIPPING_PER_STORE_FALLBACK,
                totalAmount: 0,
                paymentAvailable,
                paymentMethod: options.activeGatewayCode ||
                    (options.isDuitkuEnabled ? "DUITKU" : paymentAvailable ? "QRIS" : null),
                paymentProfileStatus,
                paymentProfileStatusMeta,
                paymentAvailabilityMeta,
                merchantName: paymentProfile?.merchantName ? String(paymentProfile.merchantName) : null,
                accountName: paymentProfile?.accountName ? String(paymentProfile.accountName) : null,
                qrisImageUrl: paymentProfile?.qrisImageUrl ? String(paymentProfile.qrisImageUrl) : null,
                qrisPayload: paymentProfile?.qrisPayload ? String(paymentProfile.qrisPayload) : null,
                paymentInstruction: paymentProfile?.instructionText
                    ? String(paymentProfile.instructionText)
                    : null,
                warning: paymentAvailable ? null : paymentAvailabilityMeta.reason,
                items: [],
            });
        }
        const group = groupsMap.get(storeId);
        group.subtotalAmount += lineTotal;
        const itemProductMeta = getProductTypeMetadata(getAttr(product, "seo"));
        const itemProductType = itemProductMeta.productType;
        const isDigitalItem = itemProductType === "digital";
        const isServiceItem = itemProductType === "service";
        const isWeightless = isDigitalItem || isServiceItem;
        const rawWeight = Math.max(0, toNumber(getAttr(product, "weight"), 0));
        const itemWeight = isWeightless ? 0 : (rawWeight > 0 ? rawWeight : 1000);
        const lineWeight = isWeightless ? 0 : itemWeight * quantity;
        group.items.push({
            product,
            lineId: lineSnapshot.lineId,
            cartItemId: lineSnapshot.cartItemId,
            productId,
            productName: String(getAttr(product, "name") || `Product #${productId}`),
            productType: itemProductType,
            isPhysical: itemProductType === "physical",
            isDigital: isDigitalItem,
            isService: isServiceItem,
            isWeightless,
            serviceDeliveryType: itemProductMeta.serviceDeliveryType,
            serviceDuration: itemProductMeta.serviceDuration,
            serviceInstructions: itemProductMeta.serviceInstructions,
            serviceContactWhatsapp: itemProductMeta.serviceContactWhatsapp,
            digitalInstructions: itemProductMeta.digitalInstructions,
            slug: String(getAttr(product, "slug") || ""),
            sku: lineSnapshot.sku,
            barcode: lineSnapshot.barcode,
            qty: quantity,
            price: unitPrice,
            originalPrice: Math.max(0, toNumber(lineSnapshot.unitOriginalPrice, unitPrice)),
            lineTotal,
            image: lineSnapshot.image,
            stock,
            weight: itemWeight,
            lineWeight,
            variantKey: lineSnapshot.variantKey,
            variantLabel: lineSnapshot.variantLabel,
            variantSelections: lineSnapshot.variantSelections ?? [],
            category: product?.category
                ? {
                    id: toNumber(product.category.id),
                    name: String(product.category.name || ""),
                    slug: String(product.category.code || ""),
                }
                : null,
        });
        group.paymentAvailable = group.paymentAvailable && paymentAvailable;
        if (!group.paymentAvailable) {
            group.paymentMethod = null;
            group.paymentProfileStatus = paymentProfileStatus;
            group.paymentProfileStatusMeta = paymentProfileStatusMeta;
            group.paymentAvailabilityMeta = paymentAvailabilityMeta;
            group.merchantName = paymentProfile?.merchantName ? String(paymentProfile.merchantName) : null;
            group.accountName = paymentProfile?.accountName ? String(paymentProfile.accountName) : null;
            group.qrisImageUrl = paymentProfile?.qrisImageUrl ? String(paymentProfile.qrisImageUrl) : null;
            group.qrisPayload = paymentProfile?.qrisPayload ? String(paymentProfile.qrisPayload) : null;
            group.warning = paymentAvailabilityMeta.reason;
        }
    }
    const groups = Array.from(groupsMap.values()).map((group) => {
        const hasPhysicalItems = group.items.some((it) => it.productType === "physical");
        const hasDigitalItems = group.items.some((it) => it.productType === "digital");
        const hasServiceItems = group.items.some((it) => it.productType === "service");
        const isStoreService = group.items.length > 0 && group.items.every((it) => it.productType === "service");
        const isStoreDigital = group.items.length > 0 && group.items.every((it) => it.productType === "digital");
        const isStoreNonPhysical = group.items.length > 0 && !hasPhysicalItems;
        const totalPhysicalWeightGrams = group.items.reduce((sum, it) => sum + toNumber(it.lineWeight, 0), 0);
        const totalVolumetricWeightKg = group.items.reduce((sum, it) => {
            if (it.productType !== "physical")
                return sum;
            const p = it.product;
            const l = toNumber(p?.length ?? p?.get?.("length"), 0);
            const w = toNumber(p?.width ?? p?.get?.("width"), 0);
            const h = toNumber(p?.height ?? p?.get?.("height"), 0);
            return sum + calculateVolumetricWeight(l, w, h, false) * (it.qty || 1);
        }, 0);
        const weightCalc = calculateBilledWeight(totalPhysicalWeightGrams, totalVolumetricWeightKg);
        const totalPackageWeightKg = isStoreNonPhysical ? 0 : weightCalc.billedWeightKg;
        const storeRaw = group.store;
        const rawSetup = storeRaw?.shippingSetup ?? storeRaw?.get?.("shippingSetup") ?? {};
        let shippingSetup = {};
        if (typeof rawSetup === "string") {
            try {
                shippingSetup = JSON.parse(rawSetup || "{}");
            }
            catch {
                shippingSetup = {};
            }
        }
        else if (rawSetup && typeof rawSetup === "object") {
            shippingSetup = rawSetup;
        }
        const storeOrigin = {
            city: shippingSetup?.originCity || storeRaw?.city || "Kota Makassar",
            province: shippingSetup?.originProvince || storeRaw?.province || "Sulawesi Selatan",
            district: shippingSetup?.originDistrict || storeRaw?.district || "Rappocini",
            lat: shippingSetup?.originLatitude != null && !isNaN(Number(shippingSetup.originLatitude))
                ? Number(shippingSetup.originLatitude)
                : storeRaw?.lat ?? storeRaw?.latitude ?? null,
            lng: shippingSetup?.originLongitude != null && !isNaN(Number(shippingSetup.originLongitude))
                ? Number(shippingSetup.originLongitude)
                : storeRaw?.lng ?? storeRaw?.longitude ?? null,
        };
        const zoneInfo = determineShippingZone(storeOrigin, options.destination);
        const gov = options.platformGovernance;
        let zoneMultiplier = zoneInfo.multiplier;
        if (gov?.zoneMultipliers) {
            if (zoneInfo.zone === "ZONA_1")
                zoneMultiplier *= gov.zoneMultipliers.zone1;
            else if (zoneInfo.zone === "ZONA_2")
                zoneMultiplier *= gov.zoneMultipliers.zone2;
            else if (zoneInfo.zone === "ZONA_3")
                zoneMultiplier *= gov.zoneMultipliers.zone3;
        }
        const availableShippingRates = calculateStandaloneShippingRates({
            billedWeightKg: totalPackageWeightKg,
            zone: zoneInfo.zone,
            zoneMultiplier,
            cargoMultiplier: zoneInfo.cargoMultiplier,
            isDigital: isStoreDigital,
            isService: isStoreService,
            origin: storeOrigin,
            destination: options.destination,
            allowedCouriers: shippingSetup?.enabledCouriers,
            allowedCategories: shippingSetup?.enabledCategories,
            platformCouriers: gov?.enabledCouriers,
            platformMandatoryCouriers: gov?.mandatoryCouriers,
            platformCategories: gov?.enabledCategories,
            platformHandlingFee: gov?.platformHandlingFee,
            maintenanceNotices: gov?.maintenanceNotices,
            grabBaseFare: gov?.grabPricing?.baseFare,
            grabPerKmRate: gov?.grabPricing?.perKmRate,
            maxInstantDistanceKm: gov?.grabPricing?.maxDistanceKm,
        });
        const defaultShippingOption = availableShippingRates[0] || null;
        const courierCode = defaultShippingOption?.courierCode || (isStoreService ? "SERVICE" : isStoreDigital ? "DIGITAL" : "JNE");
        const courierService = defaultShippingOption?.serviceCode || (isStoreService ? "DIRECT" : isStoreDigital ? "INSTANT" : "REG");
        const shippingAmount = defaultShippingOption?.shippingFee ?? (isStoreNonPhysical ? 0 : 10000);
        return {
            ...group,
            storeOrigin,
            shippingSetup,
            hasPhysicalItems,
            hasDigitalItems,
            hasServiceItems,
            isStoreNonPhysical,
            isStoreService,
            isStoreDigital,
            totalPackageWeightGrams: totalPhysicalWeightGrams,
            totalPackageWeightKg,
            weightCalculation: weightCalc,
            shippingZone: zoneInfo,
            availableShippingRates,
            defaultShippingOption,
            courierCode,
            courierService,
            shippingAmount,
            totalAmount: group.subtotalAmount + shippingAmount,
        };
    });
    const shippingAmount = groups.reduce((sum, group) => sum + toNumber(group.shippingAmount), 0);
    const grandTotal = groups.reduce((sum, group) => sum + toNumber(group.totalAmount), 0);
    return {
        checkoutMode: groups.length > 1 ? "MULTI_STORE" : "SINGLE_STORE",
        summary: {
            totalItems,
            subtotalAmount,
            shippingAmount,
            grandTotal,
            invalidItemCount: invalidItems.length,
        },
        groups,
        invalidItems,
    };
};
const buildCheckoutProductRequestMap = (groups) => {
    const requestedByProductLine = new Map();
    for (const group of Array.isArray(groups) ? groups : []) {
        for (const item of Array.isArray(group?.items) ? group.items : []) {
            const productId = toNumber(item?.productId, 0);
            if (!Number.isFinite(productId) || productId <= 0)
                continue;
            const variantKey = String(item?.variantKey || "").trim() || null;
            const lineKey = buildCheckoutLineId(productId, variantKey);
            const current = requestedByProductLine.get(lineKey);
            requestedByProductLine.set(lineKey, {
                product: item?.product ?? current?.product ?? null,
                productId,
                variantKey,
                requested: toNumber(current?.requested, 0) + Math.max(0, toNumber(item?.qty, 0)),
                productName: String(item?.productName || current?.productName || `Product #${productId}`),
            });
        }
    }
    return requestedByProductLine;
};
const lockVisibleProductsForCheckout = async (productIds, transaction) => {
    if (!Array.isArray(productIds) || productIds.length === 0)
        return new Map();
    const rows = await Product.findAll({
        where: buildPublicProductWhere({
            id: { [Op.in]: productIds },
        }),
        attributes: [
            "id",
            "name",
            "slug",
            "sku",
            "price",
            "salePrice",
            "promoImagePath",
            "imagePaths",
            "storeId",
            "stock",
            "status",
            "isPublished",
            "sellerSubmissionStatus",
            "userId",
            "categoryId",
            "variations",
            "seo",
            "weight",
        ],
        include: [
            {
                model: Category,
                as: "category",
                attributes: ["id", "name", "code"],
            },
            {
                model: Store,
                as: "store",
                attributes: ["id", "activeStorePaymentProfileId", "name", "slug", "status"],
                required: true,
                where: { status: "ACTIVE" },
                include: [
                    {
                        model: StorePaymentProfile,
                        as: "activePaymentProfile",
                        attributes: [...STORE_PAYMENT_PROFILE_BASE_ATTRIBUTES],
                        required: false,
                    },
                ],
            },
        ],
        transaction,
        lock: transaction.LOCK.UPDATE,
    });
    return new Map(rows.map((product) => [toNumber(getAttr(product, "id")), product]));
};
const serializeCheckoutPreview = (prepared) => ({
    checkoutMode: prepared.checkoutMode,
    summary: prepared.summary,
    groups: prepared.groups.map(serializePreviewGroup),
    invalidItems: prepared.invalidItems,
});
const normalizeProofSummary = (proofs) => {
    const latest = getLatestTimelineRecord(proofs);
    if (!latest)
        return null;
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
const loadOrderWithSplitRelations = async (lookup, transaction) => {
    const trimmed = String(lookup || "").trim();
    let where;
    if (/^\d+$/.test(trimmed)) {
        where = { id: Number(trimmed) };
    }
    else {
        const tpMatch = trimmed.match(/^TP-\d{6}-(\d+)(?:-S\d+)?$/i);
        const parsedId = tpMatch ? Number(tpMatch[1]) : null;
        if (parsedId && parsedId > 0) {
            where = {
                [Op.or]: [
                    { id: parsedId },
                    { invoiceNo: trimmed },
                ],
            };
        }
        else {
            where = { invoiceNo: trimmed };
        }
    }
    return Order.findOne({
        where,
        include: [
            {
                model: OrderItem,
                as: "items",
                attributes: [
                    "id",
                    "productId",
                    "quantity",
                    "price",
                    "variantKey",
                    "variantLabel",
                    "variantSelections",
                    "skuSnapshot",
                    "barcodeSnapshot",
                    "imageSnapshot",
                ],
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
                model: OrderCollectionClaim,
                as: "collectionClaim",
                attributes: [
                    "id",
                    "orderId",
                    "rail",
                    "claimState",
                    "claimSource",
                    "orderPaymentAttemptId",
                    "claimedAt",
                    "paidAt",
                    "terminalAt",
                    "createdAt",
                    "updatedAt",
                ],
                required: false,
            },
            {
                model: OrderPaymentAttempt,
                as: "paymentAttempts",
                attributes: [
                    "id",
                    "orderId",
                    "provider",
                    "status",
                    "manualReviewReason",
                    "merchantOrderId",
                    "providerReference",
                    "paymentUrl",
                    "amount",
                    "currency",
                    "expiresAt",
                    "paidAt",
                    "createdAt",
                    "updatedAt",
                ],
                required: false,
                include: [
                    {
                        model: OrderPaymentAttemptEvent,
                        as: "events",
                        attributes: [
                            "id",
                            "paymentAttemptId",
                            "eventType",
                            "paymentCode",
                            "processingResult",
                            "lastReceivedAt",
                            "createdAt",
                            "updatedAt",
                        ],
                        required: false,
                    },
                    {
                        model: DuitkuCallbackInbox,
                        as: "callbackInboxRows",
                        attributes: [
                            "id",
                            "paymentAttemptId",
                            "resolvedPaymentAttemptId",
                            "merchantOrderIdRaw",
                            "providerReferenceRaw",
                            "paymentCodeRaw",
                            "amountRaw",
                            "bindingState",
                            "processingResult",
                            "lastReceivedAt",
                            "createdAt",
                            "updatedAt",
                        ],
                        required: false,
                    },
                    {
                        model: IpaymuCallbackInbox,
                        as: "ipaymuCallbackInboxRows",
                        attributes: [
                            "id",
                            "paymentAttemptId",
                            "resolvedPaymentAttemptId",
                            "trxIdRaw",
                            "sidRaw",
                            "referenceIdRaw",
                            "statusRaw",
                            "statusCodeRaw",
                            "viaRaw",
                            "channelRaw",
                            "totalRaw",
                            "feeRaw",
                            "paidOffRaw",
                            "bindingState",
                            "processingResult",
                            "lastReceivedAt",
                            "createdAt",
                            "updatedAt",
                        ],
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
                include: [
                    {
                        model: Store,
                        as: "store",
                        attributes: ["id", "name", "slug", "status", "phone", "whatsapp"],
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
                            "qrisImageUrl",
                            "qrisPayload",
                            "instructionText",
                            "isActive",
                            "verificationStatus",
                        ],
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
                            },
                        ],
                    },
                ],
            },
        ],
        transaction,
    });
};
const serializeSplitOrder = (order) => {
    const suborders = Array.isArray(order?.suborders) ? order.suborders : [];
    const legacyItems = Array.isArray(order?.items) ? order.items : [];
    const shippingReadModel = buildOrderShippingReadModel(suborders);
    const checkoutMode = String(getAttr(order, "checkoutMode") || "").toUpperCase() ||
        (suborders.length > 1 ? "MULTI_STORE" : suborders.length === 1 ? "SINGLE_STORE" : "LEGACY");
    const paymentStatus = String(getAttr(order, "paymentStatus") || "").toUpperCase() ||
        deriveLegacyPaymentStatus(order);
    const summary = {
        totalItems: suborders.length
            ? suborders.reduce((sum, suborder) => sum +
                (suborder?.items ?? []).reduce((inner, item) => inner + toNumber(getAttr(item, "qty")), 0), 0)
            : legacyItems.reduce((sum, item) => sum + toNumber(getAttr(item, "quantity")), 0),
        subtotalAmount: toNumber(getAttr(order, "subtotalAmount"), 0),
        shippingAmount: toNumber(getAttr(order, "shippingAmount"), 0),
        serviceFeeAmount: toNumber(getAttr(order, "serviceFeeAmount"), 0),
        grandTotal: toNumber(getAttr(order, "totalAmount"), 0),
    };
    const orderStatus = String(getAttr(order, "status") || "pending");
    const collection = buildPaymentCollectionDto({ order, suborders });
    const orderPaymentMethod = getAttr(order, "paymentMethod")
        ? String(getAttr(order, "paymentMethod"))
        : null;
    const orderPaymentMethodLabel = collection.paymentMethodLabel ||
        resolveDuitkuPaymentMethodDisplay({
            paymentMethod: orderPaymentMethod,
            paymentCode: collection.paymentCode,
            fallback: orderPaymentMethod || undefined,
        });
    if (suborders.length === 0) {
        const contract = buildAdminOrderContract({
            orderStatus,
            paymentStatus,
            paymentMethod: getAttr(order, "paymentMethod"),
            displayStatuses: [],
            fulfillmentStatuses: [orderStatus],
            availableActions: [],
        });
        const operationalTruth = buildSplitOperationalTruth({
            paymentStatus,
            shipmentReadModel: {
                shippingStatus: "WAITING_PAYMENT",
                shippingStatusMeta: buildShipmentStatusMeta("WAITING_PAYMENT"),
                usedLegacyFallback: true,
                hasPersistedShipment: false,
                shipments: [],
            },
        });
        const compactOrderNo = formatCompactOrderNumber(getAttr(order, "invoiceNo"), toNumber(getAttr(order, "id")), getAttr(order, "createdAt"));
        return {
            orderId: toNumber(getAttr(order, "id")),
            ref: compactOrderNo || String(getAttr(order, "invoiceNo") || getAttr(order, "id") || ""),
            orderNumber: compactOrderNo,
            orderRef: compactOrderNo,
            compactOrderNo,
            invoiceNo: String(getAttr(order, "invoiceNo") || ""),
            checkoutMode: checkoutMode === "LEGACY" ? "LEGACY" : "SINGLE_STORE",
            paymentStatus,
            orderStatus,
            paymentMethod: orderPaymentMethod,
            paymentMethodLabel: orderPaymentMethodLabel,
            paymentCode: collection.paymentCode,
            collection,
            createdAt: getAttr(order, "createdAt") || null,
            shipmentCount: 0,
            shippingStatus: "WAITING_PAYMENT",
            shippingStatusMeta: buildShipmentStatusMeta("WAITING_PAYMENT"),
            latestTrackingEvent: null,
            hasActiveShipment: false,
            hasTrackingNumber: false,
            usedLegacyFallback: true,
            shipmentAuditMeta: {
                totalSuborders: 0,
                persistedShipmentCount: 0,
                legacyFallbackSuborderCount: 0,
                compatibilityMismatchCount: 0,
                missingTrackingTimelineCount: 0,
                incompleteTrackingDataCount: 0,
                usedLegacyFallback: true,
                persistedCoverage: "NO_SUBORDERS",
            },
            suborderShipmentSummary: [],
            shipments: [],
            summary,
            contract,
            groups: [
                {
                    legacy: true,
                    storeId: null,
                    storeName: "Legacy Order",
                    storeSlug: null,
                    suborderId: null,
                    suborderNumber: null,
                    subtotalAmount: summary.grandTotal,
                    shippingAmount: 0,
                    serviceFeeAmount: 0,
                    totalAmount: summary.grandTotal,
                    paymentMethod: orderPaymentMethod,
                    paymentMethodLabel: orderPaymentMethodLabel,
                    paymentCode: collection.paymentCode,
                    collection,
                    paymentStatus,
                    fulfillmentStatus: String(getAttr(order, "status") || "pending"),
                    paymentProfileStatus: "LEGACY",
                    paymentAvailable: false,
                    warning: "This order was created before multi-store payment split was enabled.",
                    paymentStatusMeta: buildPaymentStatusMeta(paymentStatus),
                    fulfillmentStatusMeta: buildFulfillmentStatusMeta(orderStatus),
                    shipmentCount: 0,
                    shippingStatus: "WAITING_PAYMENT",
                    shippingStatusMeta: buildShipmentStatusMeta("WAITING_PAYMENT"),
                    latestTrackingEvent: null,
                    hasActiveShipment: false,
                    hasTrackingNumber: false,
                    operationalTruth,
                    shipments: [],
                    items: legacyItems.map((item) => ({
                        id: toNumber(getAttr(item, "id")),
                        productId: toNumber(getAttr(item, "productId")),
                        productName: String(getAttr(item?.product, "name") || `Product #${getAttr(item, "productId")}`),
                        slug: String(getAttr(item?.product, "slug") || ""),
                        qty: toNumber(getAttr(item, "quantity")),
                        price: toNumber(getAttr(item, "price")),
                        lineTotal: toNumber(getAttr(item, "price")) * toNumber(getAttr(item, "quantity")),
                        variantKey: String(getAttr(item, "variantKey") || "").trim() || null,
                        variantLabel: String(getAttr(item, "variantLabel") || "").trim() || null,
                        variantSelections: Array.isArray(normalizeJsonValue(getAttr(item, "variantSelections")))
                            ? normalizeJsonValue(getAttr(item, "variantSelections"))
                            : [],
                        sku: String(getAttr(item, "skuSnapshot") || "").trim() || null,
                        barcode: String(getAttr(item, "barcodeSnapshot") || "").trim() || null,
                        image: normalizeUploadsUrl(getAttr(item, "imageSnapshot") || null),
                    })),
                    payment: null,
                    contract: buildSellerSuborderContract({
                        orderStatus,
                        paymentStatus,
                        parentOrderStatus: orderStatus,
                        parentPaymentStatus: paymentStatus,
                        availableActions: [],
                    }),
                },
            ],
        };
    }
    const groups = suborders.map((suborder) => {
        const payments = sortTimelineDesc(Array.isArray(suborder?.payments) ? suborder.payments : []);
        const payment = payments[0] ?? null;
        const items = Array.isArray(suborder?.items) ? suborder.items : [];
        const proof = normalizeProofSummary(payment?.proofs ?? []);
        const suborderPaymentStatus = String(getAttr(suborder, "paymentStatus") || "UNPAID");
        const fulfillmentStatus = String(getAttr(suborder, "fulfillmentStatus") || "UNFULFILLED");
        const paymentReadModel = buildGroupedPaymentReadModel({
            paymentStatus: getAttr(payment, "status") || "CREATED",
            suborderPaymentStatus,
            expiresAt: getAttr(payment, "expiresAt") || null,
            hasPaymentRecord: Boolean(payment),
            missingPaymentReason: "Payment record not found for this suborder.",
        });
        const displayStatus = paymentReadModel.status;
        const proofActionability = paymentReadModel.proofActionability;
        const cancelability = paymentReadModel.cancelability;
        const shippingSummary = shippingReadModel.suborders.get(toNumber(getAttr(suborder, "id"))) ?? null;
        const operationalTruth = buildSplitOperationalTruth({
            paymentStatus: suborderPaymentStatus,
            paymentReadModel,
            shipmentReadModel: shippingSummary,
        });
        const suborderPaymentMethod = String(getAttr(suborder, "paymentMethod") || "QRIS");
        const suborderPaymentMethodUpper = suborderPaymentMethod.toUpperCase();
        const isSuborderPlatformRail = suborderPaymentMethodUpper === "DUITKU" ||
            suborderPaymentMethodUpper === "IPAYMU" ||
            suborderPaymentMethodUpper === "PLATFORM_DIRECT";
        const suborderRailFallbackLabel = suborderPaymentMethodUpper === "IPAYMU"
            ? "iPaymu"
            : suborderPaymentMethodUpper === "PLATFORM_DIRECT"
                ? "Direct Pay"
                : "Duitku POP";
        const suborderPaymentMethodLabel = isSuborderPlatformRail
            ? orderPaymentMethodLabel || suborderRailFallbackLabel
            : suborderPaymentMethod;
        return {
            suborderId: toNumber(getAttr(suborder, "id")),
            suborderNumber: String(getAttr(suborder, "suborderNumber") || ""),
            storeId: toNumber(getAttr(suborder, "storeId")),
            storeName: String(getAttr(suborder?.store, "name") || `Store #${getAttr(suborder, "storeId")}`),
            storeSlug: getAttr(suborder?.store, "slug")
                ? String(getAttr(suborder?.store, "slug"))
                : null,
            storePhone: getAttr(suborder?.store, "phone")
                ? String(getAttr(suborder?.store, "phone"))
                : null,
            storeWhatsapp: getAttr(suborder?.store, "whatsapp")
                ? String(getAttr(suborder?.store, "whatsapp"))
                : null,
            subtotalAmount: toNumber(getAttr(suborder, "subtotalAmount")),
            shippingAmount: toNumber(getAttr(suborder, "shippingAmount")),
            serviceFeeAmount: toNumber(getAttr(suborder, "serviceFeeAmount")),
            totalAmount: toNumber(getAttr(suborder, "totalAmount")),
            paymentMethod: suborderPaymentMethod,
            paymentMethodLabel: suborderPaymentMethodLabel,
            paymentCode: isSuborderPlatformRail ? collection.paymentCode : null,
            collection: isSuborderPlatformRail ? collection : null,
            paymentStatus: suborderPaymentStatus,
            paymentStatusMeta: buildPaymentStatusMeta(suborderPaymentStatus),
            fulfillmentStatus,
            fulfillmentStatusMeta: buildFulfillmentStatusMeta(fulfillmentStatus),
            paymentProfileStatus: getAttr(suborder?.paymentProfile, "verificationStatus")
                ? String(getAttr(suborder?.paymentProfile, "verificationStatus"))
                : "ACTIVE",
            paymentAvailable: Boolean(payment),
            warning: payment ? null : "Payment record not found for this suborder.",
            paymentReadModel,
            paymentInstruction: getAttr(suborder?.paymentProfile, "instructionText")
                ? String(getAttr(suborder?.paymentProfile, "instructionText"))
                : null,
            merchantName: getAttr(suborder?.paymentProfile, "merchantName")
                ? String(getAttr(suborder?.paymentProfile, "merchantName"))
                : null,
            accountName: getAttr(suborder?.paymentProfile, "accountName")
                ? String(getAttr(suborder?.paymentProfile, "accountName"))
                : null,
            shipmentCount: shippingSummary?.shipmentCount ?? 0,
            shippingStatus: shippingSummary?.shippingStatus ??
                String(getAttr(suborder, "fulfillmentStatus") || "UNFULFILLED").toUpperCase(),
            shippingStatusMeta: shippingSummary?.shippingStatusMeta ??
                buildFulfillmentStatusMeta(getAttr(suborder, "fulfillmentStatus") || "UNFULFILLED"),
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
            items: items.map((item) => ({
                id: toNumber(getAttr(item, "id")),
                productId: toNumber(getAttr(item, "productId")),
                productName: String(getAttr(item, "productNameSnapshot") ||
                    getAttr(item?.product, "name") ||
                    `Product #${getAttr(item, "productId")}`),
                slug: getAttr(item?.product, "slug") ? String(getAttr(item?.product, "slug")) : "",
                qty: toNumber(getAttr(item, "qty")),
                price: toNumber(getAttr(item, "priceSnapshot")),
                lineTotal: toNumber(getAttr(item, "totalPrice")),
                variantKey: String(getAttr(item, "variantKey") || "").trim() || null,
                variantLabel: String(getAttr(item, "variantLabel") || "").trim() || null,
                variantSelections: Array.isArray(normalizeJsonValue(getAttr(item, "variantSelections")))
                    ? normalizeJsonValue(getAttr(item, "variantSelections"))
                    : [],
                sku: String(getAttr(item, "skuSnapshot") || "").trim() || null,
                barcode: String(getAttr(item, "barcodeSnapshot") || "").trim() || null,
                image: normalizeUploadsUrl(getAttr(item, "imageSnapshot") || null),
            })),
            payment: payment
                ? {
                    id: toNumber(getAttr(payment, "id")),
                    internalReference: String(getAttr(payment, "internalReference") || ""),
                    externalReference: getAttr(payment, "externalReference")
                        ? String(getAttr(payment, "externalReference"))
                        : null,
                    paymentChannel: String(getAttr(payment, "paymentChannel") || "QRIS"),
                    paymentType: String(getAttr(payment, "paymentType") || "QRIS_STATIC"),
                    paymentCode: ["DUITKU", "IPAYMU", "PLATFORM_DIRECT"].includes(String(getAttr(payment, "paymentChannel") || "").toUpperCase())
                        ? collection.paymentCode
                        : null,
                    paymentMethodLabel: ["DUITKU", "IPAYMU", "PLATFORM_DIRECT"].includes(String(getAttr(payment, "paymentChannel") || "").toUpperCase())
                        ? orderPaymentMethodLabel ||
                            (String(getAttr(payment, "paymentChannel") || "").toUpperCase() === "IPAYMU"
                                ? "iPaymu"
                                : String(getAttr(payment, "paymentChannel") || "").toUpperCase() ===
                                    "PLATFORM_DIRECT"
                                    ? "Direct Pay"
                                    : "Duitku POP")
                        : String(getAttr(payment, "paymentChannel") || "QRIS"),
                    amount: toNumber(getAttr(payment, "amount")),
                    qrImageUrl: getAttr(payment, "qrImageUrl")
                        ? String(getAttr(payment, "qrImageUrl"))
                        : null,
                    qrPayload: getAttr(payment, "qrPayload")
                        ? String(getAttr(payment, "qrPayload"))
                        : null,
                    ipaymuDirectInstruction: parseIpaymuDirectInstruction(getAttr(payment, "qrPayload")),
                    instructionText: getAttr(suborder?.paymentProfile, "instructionText")
                        ? String(getAttr(suborder?.paymentProfile, "instructionText"))
                        : null,
                    merchantName: getAttr(suborder?.paymentProfile, "merchantName")
                        ? String(getAttr(suborder?.paymentProfile, "merchantName"))
                        : null,
                    accountName: getAttr(suborder?.paymentProfile, "accountName")
                        ? String(getAttr(suborder?.paymentProfile, "accountName"))
                        : null,
                    status: String(getAttr(payment, "status") || "CREATED"),
                    statusMeta: buildPaymentStatusMeta(getAttr(payment, "status") || "CREATED"),
                    displayStatus,
                    displayStatusMeta: buildPaymentStatusMeta(displayStatus),
                    readModel: paymentReadModel,
                    expiresAt: getAttr(payment, "expiresAt") || null,
                    paidAt: getAttr(payment, "paidAt") || null,
                    proofSubmitted: Array.isArray(payment?.proofs) && payment.proofs.length > 0,
                    proof,
                    proofActionability,
                    cancelability,
                }
                : null,
            contract: buildSellerSuborderContract({
                orderStatus: fulfillmentStatus,
                paymentStatus: suborderPaymentStatus,
                parentOrderStatus: orderStatus,
                parentPaymentStatus: paymentStatus,
                availableActions: [],
            }),
        };
    });
    const contract = buildAdminOrderContract({
        orderStatus,
        paymentStatus,
        paymentMethod: getAttr(order, "paymentMethod"),
        displayStatuses: groups.map((group) => group.payment?.displayStatus || group.paymentStatus),
        fulfillmentStatuses: groups.map((group) => group.fulfillmentStatus),
        availableActions: [],
    });
    const aggregateStatusSummary = buildBuyerAggregateStatusSummary(groups, contract.statusSummary);
    const orderId = toNumber(getAttr(order, "id"));
    const paymentEntryBase = buildBuyerOrderPaymentEntry(groups.map((group) => group.paymentReadModel?.status || group.paymentStatus));
    const paymentEntry = {
        ...paymentEntryBase,
        targetPath: paymentEntryBase.visible ? `/user/my-orders/${orderId}/payment` : null,
    };
    const compactOrderNo = formatCompactOrderNumber(getAttr(order, "invoiceNo"), orderId, getAttr(order, "createdAt"));
    const ipaymuDirectInstruction = groups.find((group) => group?.payment?.ipaymuDirectInstruction)?.payment
        ?.ipaymuDirectInstruction || null;
    return {
        orderId,
        ref: compactOrderNo || String(getAttr(order, "invoiceNo") || getAttr(order, "id") || ""),
        orderNumber: compactOrderNo,
        orderRef: compactOrderNo,
        compactOrderNo,
        invoiceNo: String(getAttr(order, "invoiceNo") || ""),
        checkoutMode,
        paymentStatus,
        paymentStatusMeta: buildPaymentStatusMeta(paymentStatus),
        orderStatus,
        paymentMethod: orderPaymentMethod,
        paymentMethodLabel: orderPaymentMethodLabel,
        paymentCode: collection.paymentCode,
        collection,
        ...(ipaymuDirectInstruction ? { ipaymuDirectInstruction } : {}),
        createdAt: getAttr(order, "createdAt") || null,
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
        summary,
        contract: aggregateStatusSummary
            ? {
                ...contract,
                statusSummary: aggregateStatusSummary,
            }
            : contract,
        paymentEntry,
        groups,
    };
};
const serializeIdempotentCheckoutOrder = (order, replayed) => ({
    ...serializeSplitOrder(order),
    idempotency: {
        replayed,
        source: CHECKOUT_REQUEST_KEY_SOURCE,
    },
});
const loadIdempotentCheckoutOrder = async (invoiceNo, userId) => {
    const order = await loadOrderWithSplitRelations(invoiceNo);
    if (!order)
        return null;
    return toNumber(getAttr(order, "userId"), 0) === userId ? order : null;
};
const waitForIdempotentCheckoutOrder = async (invoiceNo, userId) => {
    for (let attempt = 0; attempt < 6; attempt += 1) {
        const existingOrder = await loadIdempotentCheckoutOrder(invoiceNo, userId);
        if (existingOrder)
            return existingOrder;
        await new Promise((resolve) => setTimeout(resolve, 150));
    }
    return null;
};
const isRecoverableIdempotencyRaceError = (error) => {
    const name = String(error?.name || "");
    const code = String(error?.parent?.code || error?.original?.code || error?.code || "");
    return (name === "SequelizeUniqueConstraintError" ||
        code === "ER_DUP_ENTRY" ||
        code === "SQLITE_CONSTRAINT" ||
        code === "SQLITE_BUSY" ||
        code === "ER_LOCK_DEADLOCK" ||
        code === "ER_LOCK_WAIT_TIMEOUT");
};
const resolveCheckoutRequestKey = (req, bodyKey) => {
    const bodyRequestKey = String(bodyKey || "").trim();
    if (bodyRequestKey)
        return { key: bodyRequestKey, invalidHeader: false, source: "body" };
    const headerRequestKey = String(req.get?.("Idempotency-Key") || req.get?.("X-Idempotency-Key") || "").trim();
    if (!headerRequestKey)
        return { key: "", invalidHeader: false, source: null };
    return {
        key: headerRequestKey,
        invalidHeader: !CHECKOUT_REQUEST_KEY_PATTERN.test(headerRequestKey),
        source: "header",
    };
};
router.use(requireAuth);
router.post("/preview", checkoutPreviewRateLimit, async (req, res) => {
    try {
        const parsed = previewRequestSchema.safeParse(req.body ?? {});
        if (!parsed.success) {
            return res.status(400).json({
                success: false,
                message: "Invalid preview payload.",
                errors: parsed.error.flatten(),
            });
        }
        const authUser = getAuthUser(req);
        if (!authUser.id) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }
        const cart = await findCartForUser(authUser.id, parsed.data.cartId);
        const cartItems = Array.isArray(cart?.Products) ? cart.Products : [];
        if (!cart || cartItems.length === 0) {
            return res.status(400).json({
                success: false,
                message: "Cart is empty.",
                code: "CART_EMPTY",
            });
        }
        const dbSettings = await getPersistedStoreSettings();
        const duitkuPreviewConfig = resolveDuitkuConfig(process.env, dbSettings);
        const ipaymuPreviewConfig = resolveIpaymuConfig(process.env, dbSettings);
        const directPayPreviewConfig = resolveDirectPayConfig(process.env, dbSettings);
        const primaryPreviewGateway = String(dbSettings?.payments?.primaryGateway ||
            process.env.PAYMENT_PRIMARY_GATEWAY ||
            "PLATFORM_DIRECT")
            .trim()
            .toUpperCase();
        const activeGatewayCode = primaryPreviewGateway === "PLATFORM_DIRECT" && directPayPreviewConfig.enabled
            ? "PLATFORM_DIRECT"
            : primaryPreviewGateway === "IPAYMU" && ipaymuPreviewConfig.enabled
                ? "IPAYMU"
                : primaryPreviewGateway === "DUITKU" && duitkuPreviewConfig.enabled
                    ? "DUITKU"
                    : directPayPreviewConfig.enabled
                        ? "PLATFORM_DIRECT"
                        : ipaymuPreviewConfig.enabled
                            ? "IPAYMU"
                            : duitkuPreviewConfig.enabled
                                ? "DUITKU"
                                : null;
        const isDuitkuEnabled = Boolean(activeGatewayCode);
        const platformGovernance = await resolvePlatformShippingGovernance();
        const destination = parsed.data.destination || {
            city: parsed.data.city || null,
            province: parsed.data.province || null,
            district: parsed.data.district || null,
            lat: parsed.data.lat ?? parsed.data.latitude ?? null,
            lng: parsed.data.lng ?? parsed.data.longitude ?? null,
        };
        const prepared = prepareCartGroups(await attachStoreSnapshotsToProducts(cartItems), { isDuitkuEnabled, activeGatewayCode, destination, platformGovernance });
        return res.json({
            success: true,
            data: serializeCheckoutPreview(prepared),
        });
    }
    catch (error) {
        console.error("[checkout/preview] error", error);
        return sendCheckoutRouteError(res, error, "Failed to build checkout preview.");
    }
});
router.post("/create-multi-store", checkoutSubmitRateLimit, async (req, res) => {
    try {
        const parsed = createMultiStoreSchema.safeParse(req.body ?? {});
        if (!parsed.success) {
            return res.status(400).json({
                success: false,
                message: "Invalid payload.",
                code: "CHECKOUT_PAYLOAD_INVALID",
                errors: parsed.error.flatten(),
            });
        }
        const authUser = getAuthUser(req);
        if (!authUser.id) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }
        // Fetch email user dari database untuk dikirim ke Duitku (Fix #3)
        let authUserEmail = "noreply@tp-preneurs.com";
        try {
            const userRecord = await User.findOne({
                where: { id: authUser.id },
                attributes: ["id", "email"],
            });
            if (userRecord && userRecord.email) {
                authUserEmail = String(userRecord.email).trim();
            }
        }
        catch (userLookupErr) {
            console.warn("[checkout/create-multi-store] failed to fetch user email, using fallback", userLookupErr);
        }
        const isDuitkuRequested = parsed.data.paymentMethod === "DUITKU";
        const isIpaymuRequested = parsed.data.paymentMethod === "IPAYMU";
        const isPlatformDirectRequested = parsed.data.paymentMethod === "PLATFORM_DIRECT";
        const isPlatformGatewayRequested = isDuitkuRequested || isIpaymuRequested || isPlatformDirectRequested;
        if (isDuitkuRequested &&
            (parsed.data.ipaymuPaymentChannel ||
                parsed.data.ipaymuPaymentMethod ||
                parsed.data.directChannelId)) {
            return res.status(400).json({
                success: false,
                message: "Conflicting payment channel parameters for Duitku checkout.",
                code: "PAYMENT_GATEWAY_CONFLICT",
            });
        }
        if (isIpaymuRequested &&
            (parsed.data.duitkuPaymentMethod || parsed.data.directChannelId)) {
            return res.status(400).json({
                success: false,
                message: "Conflicting payment channel parameters for iPaymu checkout.",
                code: "PAYMENT_GATEWAY_CONFLICT",
            });
        }
        if (isPlatformDirectRequested &&
            (parsed.data.duitkuPaymentMethod ||
                parsed.data.ipaymuPaymentChannel ||
                parsed.data.ipaymuPaymentMethod)) {
            return res.status(400).json({
                success: false,
                message: "Conflicting payment channel parameters for Platform Direct Pay checkout.",
                code: "PAYMENT_GATEWAY_CONFLICT",
            });
        }
        let duitkuPaymentMethod = null;
        let duitkuConfig = null;
        let ipaymuConfig = null;
        let ipaymuPaymentMethod = null;
        let ipaymuPaymentChannel = null;
        let directPayConfig = null;
        let selectedDirectChannel = null;
        if (isPlatformGatewayRequested) {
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
            if (isDuitkuRequested) {
                duitkuPaymentMethod = requireSupportedDuitkuPaymentMethodCode(parsed.data.duitkuPaymentMethod);
                duitkuConfig = resolveDuitkuConfig(syntheticEnv, dbSettings);
                if (!duitkuConfig.enabled) {
                    return res.status(400).json({
                        success: false,
                        message: "Duitku payment is currently disabled or not selected as active gateway.",
                        code: "DUITKU_DISABLED",
                    });
                }
            }
            if (isIpaymuRequested) {
                ipaymuConfig = resolveIpaymuConfig(syntheticEnv, dbSettings);
                if (!ipaymuConfig.enabled) {
                    return res.status(400).json({
                        success: false,
                        message: "iPaymu payment is currently disabled or not selected as active gateway.",
                        code: "IPAYMU_DISABLED",
                    });
                }
                if (ipaymuConfig.checkoutMode === "hosted_redirect") {
                    ipaymuPaymentMethod = null;
                    ipaymuPaymentChannel = null;
                }
                else {
                    const rawChannel = String(parsed.data.ipaymuPaymentChannel || "").trim();
                    const rawMethod = String(parsed.data.ipaymuPaymentMethod || "").trim();
                    if (rawChannel.includes(":")) {
                        const parsedCompound = parseIpaymuCompoundChannelCode(rawChannel);
                        ipaymuPaymentMethod = parsedCompound.paymentMethod;
                        ipaymuPaymentChannel = parsedCompound.paymentChannel;
                    }
                    else {
                        ipaymuPaymentMethod = normalizeIpaymuMethod(rawMethod);
                        ipaymuPaymentChannel = normalizeIpaymuChannel(rawChannel);
                    }
                    if (!ipaymuPaymentMethod && !ipaymuPaymentChannel) {
                        return res.status(400).json({
                            success: false,
                            message: "Please select an iPaymu payment channel before placing the order.",
                            code: "IPAYMU_CHANNEL_REQUIRED",
                        });
                    }
                }
            }
            if (isPlatformDirectRequested) {
                directPayConfig = resolveDirectPayConfig(syntheticEnv, dbSettings);
                if (!directPayConfig.enabled) {
                    return res.status(400).json({
                        success: false,
                        message: "Platform Direct Pay is currently disabled or not selected as active checkout rail.",
                        code: "PLATFORM_DIRECT_DISABLED",
                    });
                }
                const requestedChannelId = String(parsed.data.directChannelId || "").trim();
                const usableChannels = directPayConfig.channels.filter(isDirectChannelUsable);
                selectedDirectChannel = requestedChannelId
                    ? usableChannels.find((ch) => ch.id === requestedChannelId) || null
                    : usableChannels[0] || null;
                if (!selectedDirectChannel) {
                    return res.status(400).json({
                        success: false,
                        message: "Selected Platform Direct Pay channel is unavailable or not configured.",
                        code: "DIRECT_CHANNEL_INVALID",
                    });
                }
            }
        }
        const resolvedCheckoutRequestKey = resolveCheckoutRequestKey(req, parsed.data.checkoutRequestKey);
        const traceId = getRequestTraceId(req);
        if (resolvedCheckoutRequestKey.invalidHeader) {
            logOperationalAuditEvent("checkout.idempotency.invalid_key", {
                traceId,
                userId: authUser.id,
                idempotencySource: resolvedCheckoutRequestKey.source || "header",
            });
            return res.status(400).json({
                success: false,
                message: "Invalid idempotency key. Use 8-120 characters: letters, numbers, dot, underscore, colon, or dash.",
                code: "CHECKOUT_IDEMPOTENCY_KEY_INVALID",
            });
        }
        const checkoutRequestKey = resolvedCheckoutRequestKey.key;
        const idempotencyKeyFingerprint = fingerprintAuditValue(checkoutRequestKey);
        const idempotentInvoiceNo = checkoutRequestKey
            ? buildIdempotentInvoiceNo(authUser.id, checkoutRequestKey)
            : null;
        if (idempotentInvoiceNo) {
            const existingOrder = await loadIdempotentCheckoutOrder(idempotentInvoiceNo, authUser.id);
            if (existingOrder) {
                logOperationalAuditEvent("checkout.idempotency.replay", {
                    traceId,
                    userId: authUser.id,
                    orderId: toNumber(getAttr(existingOrder, "id"), 0),
                    invoiceNo: getAttr(existingOrder, "invoiceNo"),
                    idempotencyKeyFingerprint,
                    idempotencySource: resolvedCheckoutRequestKey.source,
                });
                return res.status(200).json({
                    success: true,
                    data: serializeIdempotentCheckoutOrder(existingOrder, true),
                });
            }
        }
        const normalizedCouponCode = String(parsed.data.couponCode || "").trim().toUpperCase();
        const normalizedGroupCoupons = Array.from(new Map((Array.isArray(parsed.data.groupCoupons) ? parsed.data.groupCoupons : [])
            .map((entry) => ({
            storeId: toNumber(entry?.storeId, 0),
            couponCode: String(entry?.couponCode || "").trim().toUpperCase(),
        }))
            .filter((entry) => Number.isFinite(entry.storeId) && entry.storeId > 0 && entry.couponCode.length > 0)
            .map((entry) => [entry.storeId, entry])).values());
        const useDefaultShipping = parsed.data.useDefaultShipping === true;
        let shippingDetails = normalizeShippingDetails(parsed.data.shippingDetails);
        if (useDefaultShipping) {
            const defaultAddress = await getDefaultAddressByUser(authUser.id);
            if (defaultAddress) {
                shippingDetails = normalizeShippingDetails(defaultAddress);
            }
        }
        const customer = parsed.data.customer ?? {};
        let resolvedCustomer = {
            name: shippingDetails?.fullName || String(customer.name || "").trim(),
            phone: shippingDetails?.phoneNumber || String(customer.phone || "").trim(),
            address: shippingDetails
                ? toShippingAddressLine(shippingDetails)
                : String(customer.address || "").trim(),
            notes: customer.notes ? String(customer.notes).trim() : null,
        };
        const tx = await sequelize.transaction();
        try {
            const cart = await findCartForUser(authUser.id, parsed.data.cartId, tx, true);
            const cartItems = Array.isArray(cart?.Products) ? cart.Products : [];
            if (!cart || cartItems.length === 0) {
                await tx.rollback();
                if (idempotentInvoiceNo) {
                    const existingOrder = await waitForIdempotentCheckoutOrder(idempotentInvoiceNo, authUser.id);
                    if (existingOrder) {
                        logOperationalAuditEvent("checkout.idempotency.empty_cart_replay", {
                            traceId,
                            userId: authUser.id,
                            orderId: toNumber(getAttr(existingOrder, "id"), 0),
                            invoiceNo: getAttr(existingOrder, "invoiceNo"),
                            idempotencyKeyFingerprint,
                            idempotencySource: resolvedCheckoutRequestKey.source,
                        });
                        return res.status(200).json({
                            success: true,
                            data: serializeIdempotentCheckoutOrder(existingOrder, true),
                        });
                    }
                }
                return res.status(400).json({
                    success: false,
                    message: "Cart is empty.",
                    code: "CART_EMPTY",
                });
            }
            const needsPhysicalShipping = cartItems.some((item) => {
                const itemType = getProductTypeMetadata(getAttr(item, "seo")).productType;
                return itemType === "physical";
            });
            if (needsPhysicalShipping) {
                if (useDefaultShipping && !shippingDetails) {
                    await tx.rollback();
                    return res.status(400).json({
                        success: false,
                        message: "Default shipping address not set.",
                    });
                }
                const missingShippingField = getMissingShippingField(shippingDetails);
                if (missingShippingField) {
                    await tx.rollback();
                    return res.status(400).json({
                        success: false,
                        message: `Invalid shipping details: ${missingShippingField}`,
                    });
                }
                if (!resolvedCustomer.name.trim() ||
                    !resolvedCustomer.phone.trim() ||
                    !resolvedCustomer.address.trim()) {
                    await tx.rollback();
                    return res.status(400).json({
                        success: false,
                        message: "Customer shipping information is incomplete.",
                    });
                }
            }
            else {
                // Non-physical items only: if no physical address is provided, populate virtual fulfillment details
                const virtualName = shippingDetails?.fullName || customer.name || "Customer";
                const virtualPhone = shippingDetails?.phoneNumber || customer.phone || "08000000000";
                if (!shippingDetails || getMissingShippingField(shippingDetails)) {
                    shippingDetails = {
                        fullName: virtualName,
                        phoneNumber: virtualPhone,
                        streetName: shippingDetails?.streetName || "Digital / Online Fulfillment",
                        houseNumber: shippingDetails?.houseNumber || "0",
                        district: shippingDetails?.district || "Online",
                        city: shippingDetails?.city || "Online",
                        province: shippingDetails?.province || "Indonesia",
                        postalCode: shippingDetails?.postalCode || "00000",
                        country: "Indonesia",
                    };
                    resolvedCustomer = {
                        name: virtualName,
                        phone: virtualPhone,
                        address: "Digital / Online Fulfillment",
                        notes: customer.notes ? String(customer.notes).trim() : null,
                    };
                }
            }
            const requestedProductIds = Array.from(new Set(cartItems
                .map((item) => toNumber(getAttr(item, "id"), 0))
                .filter((id) => Number.isFinite(id) && id > 0)));
            const lockedProductsById = await lockVisibleProductsForCheckout(requestedProductIds, tx);
            const missingLockedItems = [];
            const lockedCartItems = cartItems
                .map((item) => {
                const productId = toNumber(getAttr(item, "id"), 0);
                const lockedProduct = lockedProductsById.get(productId);
                if (!lockedProduct) {
                    missingLockedItems.push(buildInvalidCheckoutItem(item, "PRODUCT_NOT_PUBLIC"));
                    return null;
                }
                return cloneCheckoutProductForCartItem(lockedProduct, item?.CartItem ?? null);
            })
                .filter(Boolean);
            const platformGovernance = await resolvePlatformShippingGovernance(tx);
            const prepared = prepareCartGroups(await attachStoreSnapshotsToProducts(lockedCartItems, tx), {
                isDuitkuEnabled: isPlatformGatewayRequested ||
                    Boolean(duitkuConfig?.enabled) ||
                    Boolean(ipaymuConfig?.enabled) ||
                    Boolean(directPayConfig?.enabled),
                activeGatewayCode: isPlatformDirectRequested
                    ? "PLATFORM_DIRECT"
                    : isIpaymuRequested
                        ? "IPAYMU"
                        : isDuitkuRequested
                            ? "DUITKU"
                            : null,
                destination: {
                    city: shippingDetails?.city || null,
                    province: shippingDetails?.province || null,
                    district: shippingDetails?.district || null,
                },
                platformGovernance,
            });
            if (missingLockedItems.length > 0) {
                prepared.invalidItems.unshift(...missingLockedItems);
                prepared.summary.invalidItemCount = prepared.invalidItems.length;
            }
            if (prepared.invalidItems.length > 0) {
                await tx.rollback();
                res.set("Retry-After", String(CHECKOUT_IDEMPOTENCY_RETRY_AFTER_SECONDS));
                return res.status(409).json({
                    success: false,
                    message: "Some cart items are no longer eligible for checkout.",
                    code: "CHECKOUT_INVALID_ITEMS",
                    data: {
                        invalidItems: prepared.invalidItems,
                    },
                });
            }
            if (prepared.groups.length === 0) {
                await tx.rollback();
                return res.status(400).json({
                    success: false,
                    message: "No valid store groups were found in the cart.",
                });
            }
            const inactiveGroups = prepared.groups.filter((group) => !group.paymentAvailable);
            if (inactiveGroups.length > 0 && !isPlatformGatewayRequested) {
                await tx.rollback();
                return res.status(409).json({
                    success: false,
                    message: "One or more stores are no longer operationally ready for checkout.",
                    data: {
                        groups: inactiveGroups.map(serializePreviewGroup),
                    },
                });
            }
            const requestedByProductLine = buildCheckoutProductRequestMap(prepared.groups);
            for (const [, entry] of requestedByProductLine.entries()) {
                const lineSnapshot = resolveCheckoutCartLineSnapshot(entry.product);
                const currentStock = Math.max(0, toNumber(lineSnapshot.stock, 0));
                if (currentStock < entry.requested) {
                    await tx.rollback();
                    const stockCode = currentStock <= 0 ? "PRODUCT_OUT_OF_STOCK" : "PRODUCT_STOCK_REDUCED";
                    return res.status(409).json({
                        success: false,
                        message: resolveCheckoutInvalidItemMessage(stockCode, {
                            available: currentStock,
                            requested: entry.requested,
                        }),
                        code: stockCode,
                        meta: {
                            productId: entry.productId,
                            variantKey: entry.variantKey,
                            availableStock: currentStock,
                            requestedQty: entry.requested,
                        },
                        data: {
                            productId: entry.productId,
                            name: entry.productName,
                            available: currentStock,
                            requested: entry.requested,
                            variantKey: entry.variantKey,
                        },
                    });
                }
            }
            if (Array.isArray(parsed.data.groupShipping) && parsed.data.groupShipping.length > 0) {
                const shippingByStoreId = new Map(parsed.data.groupShipping.map((gs) => [Number(gs.storeId), gs]));
                for (const group of prepared.groups) {
                    if (group.isStoreNonPhysical) {
                        group.shippingAmount = 0;
                        group.totalAmount = group.subtotalAmount;
                        continue;
                    }
                    const userSelection = shippingByStoreId.get(Number(group.storeId));
                    if (userSelection) {
                        const matchingRate = (group.availableShippingRates || []).find((r) => String(r.courierCode || "").toUpperCase() ===
                            String(userSelection.courierCode || "").toUpperCase() &&
                            String(r.serviceCode || "").toUpperCase() ===
                                String(userSelection.courierService || "").toUpperCase());
                        if (matchingRate) {
                            group.courierCode = matchingRate.courierCode;
                            group.courierService = matchingRate.serviceCode;
                            group.shippingAmount = Math.max(0, Number(matchingRate.shippingFee || 0));
                        }
                        // Security: Never trust an arbitrary client-supplied shippingFee when no server rate matches.
                        group.totalAmount = group.subtotalAmount + group.shippingAmount;
                    }
                }
                prepared.summary.shippingAmount = prepared.groups.reduce((sum, g) => sum + toNumber(g.shippingAmount, 0), 0);
                prepared.summary.grandTotal = prepared.groups.reduce((sum, g) => sum + toNumber(g.totalAmount, 0), 0);
            }
            if (normalizedCouponCode && normalizedGroupCoupons.length > 0) {
                await tx.rollback();
                return res.status(400).json({
                    success: false,
                    message: "Use either an order-level coupon or store-group coupons, not both.",
                });
            }
            let appliedCouponQuote = null;
            const groupCouponQuotes = new Map();
            if (normalizedCouponCode) {
                if (prepared.groups.length !== 1) {
                    await tx.rollback();
                    return res.status(400).json({
                        success: false,
                        message: "Order-level coupon only supports single-store checkout. Use store-group coupons instead.",
                    });
                }
                const scopedGroup = prepared.groups[0];
                appliedCouponQuote = await quoteCoupon(normalizedCouponCode, prepared.summary.subtotalAmount, prepared.summary.shippingAmount, { storeId: scopedGroup.storeId, policySurface: "MODERN_ORDER" });
                if (!appliedCouponQuote.valid) {
                    await tx.rollback();
                    return res.status(409).json({
                        success: false,
                        message: appliedCouponQuote.message ||
                            "Coupon is not valid for the current single-store checkout.",
                        data: {
                            coupon: appliedCouponQuote,
                        },
                    });
                }
            }
            if (normalizedGroupCoupons.length > 0) {
                const groupsByStoreId = new Map(prepared.groups.map((group) => [toNumber(group.storeId), group]));
                for (const groupCoupon of normalizedGroupCoupons) {
                    const scopedGroup = groupsByStoreId.get(groupCoupon.storeId);
                    if (!scopedGroup) {
                        await tx.rollback();
                        return res.status(400).json({
                            success: false,
                            message: `Coupon store #${groupCoupon.storeId} is not part of this checkout.`,
                        });
                    }
                    const quoted = await quoteCoupon(groupCoupon.couponCode, scopedGroup.subtotalAmount, scopedGroup.shippingAmount, { storeId: scopedGroup.storeId, policySurface: "MODERN_GROUP" });
                    if (!quoted.valid) {
                        await tx.rollback();
                        return res.status(409).json({
                            success: false,
                            message: quoted.message ||
                                `Coupon is not valid for store ${scopedGroup.storeName || scopedGroup.storeId}.`,
                            data: {
                                storeId: scopedGroup.storeId,
                                coupon: quoted,
                            },
                        });
                    }
                    if (String(quoted.scopeType || "").toUpperCase() !== "STORE") {
                        await tx.rollback();
                        return res.status(409).json({
                            success: false,
                            message: "Store-group coupons must be store-scoped. Platform coupons are not open in split checkout yet.",
                            data: {
                                storeId: scopedGroup.storeId,
                                coupon: quoted,
                            },
                        });
                    }
                    groupCouponQuotes.set(scopedGroup.storeId, quoted);
                }
            }
            const orderLevelDiscountAmount = Math.max(0, Number(appliedCouponQuote?.discount || 0));
            const groupDiscountAmount = Array.from(groupCouponQuotes.values()).reduce((sum, quoted) => sum + Math.max(0, Number(quoted?.discount || 0)), 0);
            const discountAmount = orderLevelDiscountAmount + groupDiscountAmount;
            const discountedGrandTotal = Math.max(0, prepared.summary.grandTotal - discountAmount);
            const invoiceNo = idempotentInvoiceNo || buildInvoiceNo();
            const parentOrder = await Order.create({
                invoiceNo,
                userId: authUser.id,
                checkoutMode: prepared.checkoutMode,
                subtotalAmount: prepared.summary.subtotalAmount,
                shippingAmount: prepared.summary.shippingAmount,
                serviceFeeAmount: 0,
                paymentStatus: "UNPAID",
                shippingDetails: shippingDetails ?? null,
                customerName: resolvedCustomer.name,
                customerPhone: resolvedCustomer.phone,
                customerAddress: resolvedCustomer.address,
                customerNotes: resolvedCustomer.notes,
                paymentMethod: isPlatformDirectRequested
                    ? "PLATFORM_DIRECT"
                    : isIpaymuRequested
                        ? "IPAYMU"
                        : isDuitkuRequested
                            ? "DUITKU"
                            : "QRIS",
                totalAmount: discountedGrandTotal,
                couponCode: appliedCouponQuote?.code ||
                    (groupCouponQuotes.size === 1 && prepared.groups.length === 1
                        ? Array.from(groupCouponQuotes.values())[0]?.code || null
                        : null),
                discountAmount,
                status: "pending",
            }, { transaction: tx });
            // Phase 1: create collection claim for legacy QRIS fallback compatibility
            const OrderCollectionClaim = parentOrder.sequelize.models.OrderCollectionClaim;
            if (OrderCollectionClaim) {
                await OrderCollectionClaim.create({
                    orderId: parentOrder.id,
                    rail: isPlatformDirectRequested
                        ? "PLATFORM_DIRECT"
                        : isIpaymuRequested
                            ? "IPAYMU"
                            : isDuitkuRequested
                                ? "DUITKU_POP"
                                : "QRIS_STATIC",
                    claimState: "CLAIMED",
                    claimSource: isPlatformDirectRequested
                        ? "PLATFORM_DIRECT_SESSION"
                        : isIpaymuRequested
                            ? "IPAYMU_CREATE_PAYMENT"
                            : isDuitkuRequested
                                ? "DUITKU_CREATE_INVOICE"
                                : "QRIS_FALLBACK",
                }, { transaction: tx });
            }
            const supportedOrderItemVariantFields = await getOrderItemSupportedVariantFields();
            const supportedSuborderItemVariantFields = await getSuborderItemSupportedVariantFields();
            const flatOrderItems = prepared.groups.flatMap((group) => group.items.map((item) => ({
                orderId: parentOrder.id,
                productId: item.productId,
                quantity: item.qty,
                price: item.price,
                ...buildSupportedSnapshotFields({
                    variantKey: item.variantKey,
                    variantLabel: item.variantLabel,
                    variantSelections: item.variantSelections ?? [],
                    skuSnapshot: item.sku,
                    barcodeSnapshot: item.barcode,
                    imageSnapshot: item.image,
                }, supportedOrderItemVariantFields, ORDER_ITEM_VARIANT_FIELDS),
            })));
            await OrderItem.bulkCreate(flatOrderItems, { transaction: tx });
            const createdSellerSuborders = [];
            const useIpaymuDirect = isIpaymuRequested &&
                ipaymuConfig?.checkoutMode !== "hosted_redirect" &&
                supportsIpaymuDirectPayment(ipaymuPaymentMethod, ipaymuPaymentChannel);
            const createdPaymentIds = [];
            const createdCartSnapshotRows = cartItems.map((item) => ({
                productId: toNumber(getAttr(item, "id"), 0),
                quantity: Math.max(1, toNumber(item?.CartItem?.quantity, 1)),
                variantKey: item?.CartItem?.variantKey ?? null,
                variantLabel: item?.CartItem?.variantLabel ?? null,
                variantSelections: item?.CartItem?.variantSelections ?? null,
                variantSkuSnapshot: item?.CartItem?.variantSkuSnapshot ?? null,
                variantBarcodeSnapshot: item?.CartItem?.variantBarcodeSnapshot ?? null,
                unitPriceSnapshot: item?.CartItem?.unitPriceSnapshot ?? null,
                unitSalePriceSnapshot: item?.CartItem?.unitSalePriceSnapshot ?? null,
                variantImageSnapshot: item?.CartItem?.variantImageSnapshot ?? null,
            }));
            const supportedCartItemVariantFieldsForRestore = await getCheckoutCartItemSupportedVariantFields();
            for (let index = 0; index < prepared.groups.length; index += 1) {
                const group = prepared.groups[index];
                const paymentProfile = group.paymentProfile;
                const suborderNumber = buildSuborderNumber(invoiceNo, index);
                const orderLevelGroupDiscount = appliedCouponQuote && prepared.groups.length === 1 ? orderLevelDiscountAmount : 0;
                const appliedGroupCouponQuote = appliedCouponQuote && prepared.groups.length === 1
                    ? appliedCouponQuote
                    : groupCouponQuotes.get(group.storeId) || null;
                const appliedCouponAttribution = buildAppliedCouponAttribution(appliedGroupCouponQuote);
                const scopedGroupDiscount = Math.max(0, Number(groupCouponQuotes.get(group.storeId)?.discount || 0));
                const totalGroupDiscount = orderLevelGroupDiscount + scopedGroupDiscount;
                const discountedGroupTotal = Math.max(0, group.totalAmount - totalGroupDiscount);
                const expiresAt = buildPaymentExpiry();
                const suborder = await Suborder.create({
                    orderId: parentOrder.id,
                    suborderNumber,
                    storeId: group.storeId,
                    storePaymentProfileId: paymentProfile?.id ? Number(paymentProfile.id) : null,
                    appliedCouponId: appliedCouponAttribution.appliedCouponId,
                    appliedCouponCode: appliedCouponAttribution.appliedCouponCode,
                    appliedCouponScopeType: appliedCouponAttribution.appliedCouponScopeType,
                    subtotalAmount: group.subtotalAmount,
                    shippingAmount: group.shippingAmount,
                    serviceFeeAmount: 0,
                    totalAmount: discountedGroupTotal,
                    paymentMethod: isPlatformDirectRequested
                        ? "PLATFORM_DIRECT"
                        : isIpaymuRequested
                            ? "IPAYMU"
                            : isDuitkuRequested
                                ? "DUITKU"
                                : "QRIS",
                    paymentStatus: "UNPAID",
                    fulfillmentStatus: "UNFULFILLED",
                    expiresAt,
                    paidAt: null,
                }, { transaction: tx });
                await SuborderItem.bulkCreate(group.items.map((item) => ({
                    suborderId: suborder.id,
                    productId: item.productId,
                    storeId: group.storeId,
                    productNameSnapshot: item.productName,
                    skuSnapshot: item.sku,
                    priceSnapshot: item.price,
                    qty: item.qty,
                    totalPrice: item.lineTotal,
                    ...buildSupportedSnapshotFields({
                        variantKey: item.variantKey,
                        variantLabel: item.variantLabel,
                        variantSelections: item.variantSelections ?? [],
                        productTypeSnapshot: item.productType,
                        barcodeSnapshot: item.barcode,
                        imageSnapshot: item.image,
                    }, supportedSuborderItemVariantFields, SUBORDER_ITEM_VARIANT_FIELDS),
                })), { transaction: tx });
                await createCheckoutShipmentForSuborder({
                    transaction: tx,
                    order: parentOrder,
                    suborder,
                    group,
                    shippingDetails,
                });
                const payment = await Payment.create({
                    suborderId: suborder.id,
                    storeId: group.storeId,
                    storePaymentProfileId: paymentProfile?.id ? Number(paymentProfile.id) : null,
                    paymentChannel: isPlatformDirectRequested
                        ? "PLATFORM_DIRECT"
                        : isIpaymuRequested
                            ? "IPAYMU"
                            : isDuitkuRequested
                                ? "DUITKU"
                                : "QRIS",
                    paymentType: isPlatformDirectRequested
                        ? selectedDirectChannel?.type === "BANK"
                            ? "DIRECT_BANK_TRANSFER"
                            : selectedDirectChannel?.type === "EWALLET"
                                ? "DIRECT_EWALLET"
                                : "DIRECT_QRIS_DYNAMIC"
                        : isIpaymuRequested
                            ? useIpaymuDirect
                                ? "IPAYMU_DIRECT"
                                : "IPAYMU_REDIRECT"
                            : isDuitkuRequested
                                ? "DUITKU_POP"
                                : "QRIS_STATIC",
                    internalReference: buildInternalPaymentReference(suborderNumber),
                    amount: discountedGroupTotal,
                    qrImageUrl: String(paymentProfile?.qrisImageUrl || ""),
                    qrPayload: paymentProfile?.qrisPayload ? String(paymentProfile.qrisPayload) : null,
                    status: "CREATED",
                    expiresAt,
                    paidAt: null,
                }, { transaction: tx });
                createdPaymentIds.push(Number(payment.id));
                await appendPaymentStatusLog({
                    paymentId: Number(payment.id),
                    oldStatus: null,
                    newStatus: "CREATED",
                    actorType: "SYSTEM",
                    actorId: null,
                    traceId,
                    note: appendAuditNote("Payment record created during multi-store checkout.", {
                        source: "checkout:create-multi-store",
                        traceId,
                        orderId: Number(parentOrder.id || 0),
                        invoiceNo,
                        suborderId: Number(suborder.id || 0),
                        suborderNumber,
                        storeId: Number(group.storeId || 0),
                        idempotencyKeyFingerprint,
                        idempotencySource: resolvedCheckoutRequestKey.source,
                    }),
                }, tx);
                createdSellerSuborders.push({
                    storeId: Number(group.storeId || 0),
                    storeName: String(group.storeName || `Store #${group.storeId}`),
                    storeSlug: group.storeSlug ? String(group.storeSlug) : null,
                    suborderId: Number(suborder.id || 0),
                    suborderNumber,
                    totalAmount: discountedGroupTotal,
                });
            }
            for (const [, entry] of requestedByProductLine.entries()) {
                const product = lockedProductsById.get(entry.productId) ?? entry.product ?? null;
                if (!product)
                    continue;
                const currentStock = toNumber(getAttr(product, "stock"), 0);
                product.set("stock", Math.max(0, currentStock - entry.requested));
                if (entry.variantKey) {
                    const variationState = normalizeProductVariationState(getAttr(product, "variations"));
                    if (variationState.hasVariants) {
                        const nextVariants = variationState.variants.map((variant) => {
                            if (String(variant?.combinationKey || "").trim().toLowerCase() !==
                                String(entry.variantKey || "").trim().toLowerCase()) {
                                return variant;
                            }
                            const currentVariantStock = Number.isFinite(Number(variant?.quantity))
                                ? Math.max(0, Math.round(Number(variant.quantity)))
                                : 0;
                            return {
                                ...variant,
                                quantity: Math.max(0, currentVariantStock - entry.requested),
                            };
                        });
                        product.set("variations", {
                            hasVariants: variationState.hasVariants,
                            variants: nextVariants,
                        });
                    }
                }
                await product.save({ transaction: tx });
            }
            const cartId = toNumber(getAttr(cart, "id"), 0);
            if (cartId > 0) {
                await CartItem.destroy({
                    where: { cartId },
                    transaction: tx,
                });
            }
            await recalculateParentOrderPaymentStatus(Number(parentOrder.id), tx);
            await tx.commit();
            const canonicalOrderNo = formatCompactOrderNumber(invoiceNo, Number(parentOrder.id), parentOrder.createdAt);
            // Compensating rollback helper if external gateway creation fails after DB commit:
            // cancels the newly created order, restores inventory, and restores cart items so
            // the buyer never loses stock/cart or ends up with an unpayable orphan order.
            const compensateFailedGatewayOrder = async (reason) => {
                try {
                    await cancelOrderAndRestoreStock(Number(parentOrder.id), { type: "SYSTEM" }, reason);
                }
                catch (cancelErr) {
                    console.error("[checkout/create-multi-store] failed to compensate orphan order after gateway error", cancelErr);
                }
                if (cartId > 0 && createdCartSnapshotRows.length > 0) {
                    try {
                        await CartItem.bulkCreate(createdCartSnapshotRows
                            .filter((row) => row.productId > 0)
                            .map((row) => ({
                            cartId,
                            productId: row.productId,
                            quantity: row.quantity,
                            ...buildSupportedSnapshotFields(row, supportedCartItemVariantFieldsForRestore, CHECKOUT_CART_ITEM_VARIANT_FIELDS),
                        })));
                    }
                    catch (cartRestoreErr) {
                        console.warn("[checkout/create-multi-store] failed to restore cart items after gateway error", cartRestoreErr);
                    }
                }
            };
            let paymentUrl = null;
            let directSessionSummary = null;
            let ipaymuDirectInstructionSummary = null;
            if (isDuitkuRequested && duitkuConfig) {
                try {
                    const orderExpiryMinutes = resolveOrderExpiryMinutes();
                    const compactOrderRef = canonicalOrderNo;
                    const duitkuMerchantOrderId = compactOrderRef;
                    const returnUrlWithOrderId = (() => {
                        try {
                            const u = new URL(duitkuConfig.returnUrl);
                            u.searchParams.set("orderId", String(parentOrder.id));
                            u.searchParams.set("merchantOrderId", duitkuMerchantOrderId);
                            return u.toString();
                        }
                        catch {
                            const sep = duitkuConfig.returnUrl.includes("?") ? "&" : "?";
                            return `${duitkuConfig.returnUrl}${sep}orderId=${parentOrder.id}&merchantOrderId=${encodeURIComponent(duitkuMerchantOrderId)}`;
                        }
                    })();
                    const finalPayAmount = Math.floor(discountedGrandTotal);
                    if (finalPayAmount < 1) {
                        const zeroErr = new Error("Total pembayaran tidak valid untuk gateway Duitku.");
                        zeroErr.statusCode = 400;
                        throw zeroErr;
                    }
                    const rawItemSum = prepared.groups.flatMap((g) => g.items)
                        .reduce((sum, it) => sum + Math.floor(it.price) * (Number(it.qty) || 1), 0);
                    const hasDiscountOrAdjustment = rawItemSum !== finalPayAmount;
                    const itemDetailsPayload = hasDiscountOrAdjustment
                        ? [{
                                name: `Pesanan ${compactOrderRef}`.slice(0, 50),
                                price: finalPayAmount,
                                quantity: 1,
                            }]
                        : prepared.groups.flatMap((g) => g.items.map((item) => ({
                            name: String(item.productName || item.product?.title || "Item").slice(0, 50),
                            price: Math.floor(item.price),
                            quantity: Number(item.qty) || 1,
                        })));
                    const requestBody = buildDuitkuCreateInvoiceRequest({
                        paymentAmount: finalPayAmount,
                        merchantOrderId: duitkuMerchantOrderId,
                        productDetails: `Pesanan ${compactOrderRef} (TP Preneurs)`.slice(0, 50),
                        email: authUserEmail,
                        customerVaName: String(resolvedCustomer.name || "Customer").slice(0, 20),
                        phoneNumber: resolvedCustomer.phone || undefined,
                        paymentMethod: duitkuPaymentMethod || undefined,
                        expiryPeriod: orderExpiryMinutes,
                        itemDetails: itemDetailsPayload,
                    }, {
                        callbackUrl: duitkuConfig.callbackUrl,
                        returnUrl: returnUrlWithOrderId
                    });
                    const url = buildDuitkuCreateInvoiceUrl(duitkuConfig);
                    const headers = buildDuitkuCreateInvoiceHeaders({
                        merchantCode: duitkuConfig.merchantCode,
                        apiKey: duitkuConfig.apiKey,
                        timestamp: Date.now()
                    });
                    const response = await fetch(url, {
                        method: "POST",
                        headers: {
                            ...headers,
                            "Content-Type": "application/json"
                        },
                        body: JSON.stringify(requestBody)
                    });
                    const rawResponse = await response.json();
                    const normalized = normalizeDuitkuCreateInvoiceResponse(rawResponse);
                    try {
                        const persistedAttempt = await persistDuitkuCreateInvoiceAttempt({
                            orderId: parentOrder.id,
                            request: requestBody,
                            response: normalized,
                            merchantOrderId: requestBody.merchantOrderId,
                            idempotencyKey: idempotentInvoiceNo || invoiceNo,
                            createdByUserId: authUser.id
                        });
                        const persistedAttemptId = Number(persistedAttempt.attempt?.id || 0);
                        if (persistedAttemptId > 0) {
                            const OrderCollectionClaimModel = parentOrder.sequelize.models.OrderCollectionClaim;
                            if (OrderCollectionClaimModel) {
                                await OrderCollectionClaimModel.update({ orderPaymentAttemptId: persistedAttemptId }, {
                                    where: {
                                        orderId: parentOrder.id,
                                        rail: "DUITKU_POP",
                                        claimState: "CLAIMED",
                                    },
                                });
                            }
                        }
                    }
                    catch (persistErr) {
                        console.error("[checkout/create-multi-store] WARNING: Failed to persist Duitku attempt audit (table may not exist). " +
                            "Run createDuitkuTables.sql on Hostinger DB to fix this permanently.", persistErr?.message || persistErr);
                    }
                    if (normalized.ok && normalized.paymentUrl) {
                        paymentUrl = normalized.paymentUrl;
                    }
                    else {
                        const err = new Error(`Duitku error: ${normalized.statusMessage || "Payment rejected"}`);
                        err.statusCode = 400;
                        throw err;
                    }
                }
                catch (duitkuError) {
                    console.error("[checkout/create-multi-store] Duitku Create Invoice failed:", duitkuError);
                    await compensateFailedGatewayOrder(`Dibatalkan otomatis karena pembuatan sesi Duitku gagal: ${String(duitkuError?.message || "unknown").slice(0, 180)}`);
                    if (!duitkuError.statusCode) {
                        duitkuError.statusCode = 400;
                    }
                    throw duitkuError;
                }
            }
            else if (isIpaymuRequested && ipaymuConfig) {
                try {
                    const orderExpiryMinutes = resolveOrderExpiryMinutes();
                    const compactOrderRef = canonicalOrderNo;
                    const ipaymuReferenceId = compactOrderRef;
                    const buildUrlWithParams = (base, params) => {
                        try {
                            const u = new URL(base);
                            for (const [k, v] of Object.entries(params)) {
                                u.searchParams.set(k, v);
                            }
                            return u.toString();
                        }
                        catch {
                            const sep = base.includes("?") ? "&" : "?";
                            const q = new URLSearchParams(params).toString();
                            return `${base}${sep}${q}`;
                        }
                    };
                    const returnUrlWithOrderId = buildUrlWithParams(ipaymuConfig.returnUrl, {
                        provider: "ipaymu",
                        orderId: String(parentOrder.id),
                        referenceId: ipaymuReferenceId,
                    });
                    const cancelUrlWithOrderId = buildUrlWithParams(ipaymuConfig.cancelUrl, {
                        provider: "ipaymu",
                        orderId: String(parentOrder.id),
                        referenceId: ipaymuReferenceId,
                    });
                    const finalPayAmount = Math.floor(discountedGrandTotal);
                    if (finalPayAmount < 1) {
                        const zeroErr = new Error("Total pembayaran tidak valid untuk gateway iPaymu.");
                        zeroErr.statusCode = 400;
                        throw zeroErr;
                    }
                    const rawItemSum = prepared.groups
                        .flatMap((g) => g.items)
                        .reduce((sum, it) => sum + Math.floor(it.price) * (Number(it.qty) || 1), 0);
                    const hasDiscountOrAdjustment = rawItemSum !== finalPayAmount;
                    const productsArr = hasDiscountOrAdjustment
                        ? [`Pesanan ${compactOrderRef} (TP Preneurs)`]
                        : prepared.groups.flatMap((g) => g.items.map((item) => String(item.productName || item.product?.title || "Produk").slice(0, 120)));
                    const qtyArr = hasDiscountOrAdjustment
                        ? ["1"]
                        : prepared.groups.flatMap((g) => g.items.map((item) => String(Math.max(1, Number(item.qty) || 1))));
                    const priceArr = hasDiscountOrAdjustment
                        ? [String(finalPayAmount)]
                        : prepared.groups.flatMap((g) => g.items.map((item) => String(Math.max(1, Math.floor(item.price)))));
                    const ipaymuClient = new IpaymuClient({ config: ipaymuConfig });
                    let persistedReq = null;
                    let persistedRes = null;
                    let resolvedExpiresAt = null;
                    if (useIpaymuDirect) {
                        const directTarget = normalizeIpaymuDirectChannelForApi(ipaymuPaymentMethod, ipaymuPaymentChannel);
                        const { request: directReq, response: directRes } = await ipaymuClient.createDirectPayment({
                            referenceId: ipaymuReferenceId,
                            amount: finalPayAmount,
                            name: String(resolvedCustomer.name || "Customer").slice(0, 80),
                            phone: resolvedCustomer.phone || "08000000000",
                            email: authUserEmail,
                            paymentMethod: directTarget.paymentMethod || ipaymuPaymentMethod || "va",
                            paymentChannel: directTarget.paymentChannel || ipaymuPaymentChannel || "bni",
                            notifyUrl: ipaymuConfig.callbackUrl,
                            returnUrl: returnUrlWithOrderId,
                            cancelUrl: cancelUrlWithOrderId,
                            product: productsArr,
                            qty: qtyArr,
                            price: priceArr,
                            expired: orderExpiryMinutes,
                            expiredType: "minutes",
                            comments: `Pesanan ${compactOrderRef} (TP Preneurs)`,
                        });
                        persistedReq = directReq;
                        persistedRes = directRes;
                        if (!directRes.ok) {
                            const err = new Error(`iPaymu error: ${directRes.message || "Payment rejected"}`);
                            err.statusCode = 400;
                            throw err;
                        }
                        if (directRes.expired) {
                            const parsedExp = new Date(directRes.expired.replace(" ", "T") + "+07:00");
                            if (!Number.isNaN(parsedExp.getTime())) {
                                resolvedExpiresAt = parsedExp;
                            }
                        }
                        if (directRes.paymentNo || directRes.qrString || directRes.qrImage) {
                            const resolvedVia = directRes.via || directTarget.paymentMethod || "va";
                            const resolvedChannel = directRes.channel || directTarget.paymentChannel || "bni";
                            const channelLabel = resolveIpaymuPaymentMethodDisplay({
                                via: resolvedVia,
                                channel: resolvedChannel,
                                fallback: directRes.paymentName || "iPaymu",
                            });
                            const instructionPayload = {
                                type: "IPAYMU_DIRECT",
                                transactionId: directRes.transactionId,
                                sessionId: directRes.sessionId,
                                referenceId: directRes.referenceId || ipaymuReferenceId,
                                via: resolvedVia,
                                channel: resolvedChannel,
                                channelLabel,
                                paymentNo: directRes.paymentNo,
                                paymentName: directRes.paymentName,
                                qrString: directRes.qrString,
                                qrImage: directRes.qrImage,
                                qrTemplate: directRes.qrTemplate,
                                total: directRes.total ?? finalPayAmount,
                                subTotal: directRes.subTotal ?? finalPayAmount,
                                fee: directRes.fee ?? 0,
                                expired: directRes.expired,
                                note: directRes.note,
                            };
                            ipaymuDirectInstructionSummary = instructionPayload;
                            if (createdPaymentIds.length > 0) {
                                await Payment.update({
                                    paymentType: "IPAYMU_DIRECT",
                                    externalReference: directRes.transactionId || directRes.sessionId || null,
                                    qrImageUrl: directRes.qrImage || "",
                                    qrPayload: serializeIpaymuDirectInstruction(instructionPayload),
                                    ...(resolvedExpiresAt ? { expiresAt: resolvedExpiresAt } : {}),
                                }, {
                                    where: { id: { [Op.in]: createdPaymentIds } },
                                });
                            }
                        }
                        else if (directRes.paymentUrl) {
                            paymentUrl = directRes.paymentUrl;
                        }
                    }
                    else {
                        const { request: ipaymuReq, response: ipaymuRes } = await ipaymuClient.createRedirectPayment({
                            referenceId: ipaymuReferenceId,
                            amount: finalPayAmount,
                            product: productsArr,
                            qty: qtyArr,
                            price: priceArr,
                            buyerName: String(resolvedCustomer.name || "Customer").slice(0, 80),
                            buyerEmail: authUserEmail,
                            buyerPhone: resolvedCustomer.phone || undefined,
                            paymentMethod: ipaymuConfig.checkoutMode === "hosted_redirect"
                                ? undefined
                                : ipaymuPaymentMethod || undefined,
                            paymentChannel: ipaymuConfig.checkoutMode === "hosted_redirect"
                                ? undefined
                                : ipaymuPaymentChannel || undefined,
                            returnUrl: returnUrlWithOrderId,
                            notifyUrl: ipaymuConfig.callbackUrl,
                            cancelUrl: cancelUrlWithOrderId,
                            expired: orderExpiryMinutes,
                            expiredType: "minutes",
                            comments: `Pesanan ${compactOrderRef} (TP Preneurs)`,
                        });
                        persistedReq = ipaymuReq;
                        persistedRes = ipaymuRes;
                        if (ipaymuRes.ok && ipaymuRes.paymentUrl) {
                            paymentUrl = ipaymuRes.paymentUrl;
                        }
                        else {
                            const err = new Error(`iPaymu error: ${ipaymuRes.message || "Payment rejected"}`);
                            err.statusCode = 400;
                            throw err;
                        }
                    }
                    try {
                        const persistedAttempt = await persistIpaymuCreatePaymentAttempt({
                            orderId: parentOrder.id,
                            createdByUserId: authUser.id,
                            merchantOrderId: ipaymuReferenceId,
                            amount: finalPayAmount,
                            expiryPeriodMinutes: orderExpiryMinutes,
                            expiresAt: resolvedExpiresAt,
                            idempotencyKey: idempotentInvoiceNo || invoiceNo,
                            request: persistedReq,
                            response: persistedRes,
                            createdAtProvider: new Date(),
                        });
                        const persistedAttemptId = Number(persistedAttempt.attempt?.id || 0);
                        if (persistedAttemptId > 0) {
                            const OrderCollectionClaimModel = parentOrder.sequelize.models.OrderCollectionClaim;
                            if (OrderCollectionClaimModel) {
                                await OrderCollectionClaimModel.update({ orderPaymentAttemptId: persistedAttemptId }, {
                                    where: {
                                        orderId: parentOrder.id,
                                        rail: "IPAYMU",
                                        claimState: "CLAIMED",
                                    },
                                });
                            }
                        }
                    }
                    catch (persistErr) {
                        console.error("[checkout/create-multi-store] WARNING: Failed to persist iPaymu attempt audit. " +
                            "Run addIpaymuTables.sql on DB to ensure ENUMs & tables are up to date.", persistErr?.message || persistErr);
                    }
                }
                catch (ipaymuError) {
                    console.error("[checkout/create-multi-store] iPaymu Create Payment failed:", ipaymuError);
                    await compensateFailedGatewayOrder(`Dibatalkan otomatis karena pembuatan sesi iPaymu gagal: ${String(ipaymuError?.message || "unknown").slice(0, 180)}`);
                    if (!ipaymuError.statusCode) {
                        ipaymuError.statusCode = 400;
                    }
                    throw ipaymuError;
                }
            }
            else if (isPlatformDirectRequested && directPayConfig && selectedDirectChannel) {
                try {
                    const finalPayAmount = Math.floor(discountedGrandTotal);
                    if (finalPayAmount < 1) {
                        const zeroErr = new Error("Total pembayaran tidak valid untuk Direct Pay.");
                        zeroErr.statusCode = 400;
                        throw zeroErr;
                    }
                    const createdDirect = await createPlatformDirectPaymentSession({
                        orderId: parentOrder.id,
                        createdByUserId: authUser.id,
                        merchantOrderId: canonicalOrderNo,
                        baseAmount: finalPayAmount,
                        idempotencyKey: idempotentInvoiceNo || invoiceNo,
                        channel: selectedDirectChannel,
                        config: directPayConfig,
                    });
                    const s = createdDirect.session;
                    directSessionSummary = {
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
                        dynamicQrisPayload: s.dynamicQrisPayload || null,
                        status: String(s.status || "PENDING"),
                        expiresAt: s.expiresAt || null,
                    };
                }
                catch (directError) {
                    console.error("[checkout/create-multi-store] Platform Direct Pay session creation failed:", directError);
                    await compensateFailedGatewayOrder(`Dibatalkan otomatis karena pembuatan sesi Direct Pay gagal: ${String(directError?.message || "unknown").slice(0, 180)}`);
                    if (!directError.statusCode) {
                        directError.statusCode = 400;
                    }
                    throw directError;
                }
            }
            logOperationalAuditEvent("checkout.create.committed", {
                traceId,
                userId: authUser.id,
                orderId: Number(parentOrder.id || 0),
                invoiceNo,
                checkoutMode: prepared.checkoutMode,
                suborderCount: createdSellerSuborders.length,
                paymentStatus: "UNPAID",
                idempotencyKeyFingerprint,
                idempotencySource: resolvedCheckoutRequestKey.source,
            });
            try {
                await Promise.allSettled([
                    createNewOrderNotification({
                        customerName: resolvedCustomer.name ?? null,
                        amount: discountedGrandTotal,
                        orderId: Number(parentOrder.id || 0),
                        invoiceNo,
                    }),
                    createUserOrderPlacedNotification({
                        userId: authUser.id,
                        orderId: Number(parentOrder.id || 0),
                        invoiceNo,
                    }),
                    ...createdSellerSuborders.map((suborder) => {
                        const formattedSubAmount = new Intl.NumberFormat("id-ID", {
                            style: "currency",
                            currency: "IDR",
                            maximumFractionDigits: 0,
                        }).format(Number(suborder.totalAmount || 0));
                        const gatewayDisplay = isPlatformDirectRequested
                            ? `Pembayaran Langsung Platform (${selectedDirectChannel?.label || "Direct Pay"})`
                            : isIpaymuRequested
                                ? "iPaymu"
                                : isDuitkuRequested
                                    ? "Duitku"
                                    : "Manual Transfer (QRIS)";
                        const gatewayCode = isPlatformDirectRequested
                            ? "PLATFORM_DIRECT"
                            : isIpaymuRequested
                                ? "IPAYMU"
                                : isDuitkuRequested
                                    ? "DUITKU"
                                    : "QRIS";
                        return createSellerNotificationsForStoreRecipients({
                            storeId: suborder.storeId,
                            type: "SELLER_SUBORDER_CREATED",
                            title: `Pesanan Baru: ${invoiceNo} (${formattedSubAmount}) • Menunggu Pembayaran via ${gatewayDisplay}`,
                            actionCode: "SELLER_SUBORDER_CREATED",
                            orderId: Number(parentOrder.id || 0),
                            suborderId: suborder.suborderId,
                            route: suborder.storeSlug && suborder.suborderId
                                ? `/seller/stores/${encodeURIComponent(suborder.storeSlug)}/orders/${suborder.suborderId}`
                                : null,
                            message: `${suborder.storeName} menerima pesanan baru dari checkout ${invoiceNo}. Menunggu pembayaran pembeli melalui ${gatewayDisplay}.`,
                            meta: {
                                invoiceNo,
                                amount: suborder.totalAmount,
                                suborderNumber: suborder.suborderNumber,
                                paymentStatus: "UNPAID",
                                paymentGateway: gatewayCode,
                                fulfillmentStatus: "UNFULFILLED",
                            },
                        });
                    }),
                ]);
            }
            catch (notifyError) {
                console.warn("[checkout/create-multi-store] failed to create notification", notifyError);
            }
            const createdOrder = await loadOrderWithSplitRelations(parentOrder.id);
            return res.status(201).json({
                success: true,
                data: createdOrder
                    ? {
                        ...(idempotentInvoiceNo
                            ? serializeIdempotentCheckoutOrder(createdOrder, false)
                            : serializeSplitOrder(createdOrder)),
                        paymentUrl,
                        ...(directSessionSummary ? { directSession: directSessionSummary } : {}),
                        ...(ipaymuDirectInstructionSummary
                            ? { ipaymuDirectInstruction: ipaymuDirectInstructionSummary }
                            : {}),
                    }
                    : {
                        orderId: parentOrder.id,
                        ref: canonicalOrderNo || invoiceNo,
                        orderNumber: canonicalOrderNo,
                        orderRef: canonicalOrderNo,
                        compactOrderNo: canonicalOrderNo,
                        invoiceNo,
                        checkoutMode: prepared.checkoutMode,
                        paymentStatus: "UNPAID",
                        orderStatus: "pending",
                        paymentMethod: isPlatformDirectRequested
                            ? "PLATFORM_DIRECT"
                            : isIpaymuRequested
                                ? "IPAYMU"
                                : isDuitkuRequested
                                    ? "DUITKU"
                                    : "QRIS",
                        paymentUrl,
                        ...(directSessionSummary ? { directSession: directSessionSummary } : {}),
                        ...(ipaymuDirectInstructionSummary
                            ? { ipaymuDirectInstruction: ipaymuDirectInstructionSummary }
                            : {}),
                        ...(idempotentInvoiceNo
                            ? {
                                idempotency: {
                                    replayed: false,
                                    source: CHECKOUT_REQUEST_KEY_SOURCE,
                                },
                            }
                            : {}),
                    },
            });
        }
        catch (error) {
            const canRecoverIdempotentRace = Boolean(idempotentInvoiceNo) && isRecoverableIdempotencyRaceError(error);
            await tx.rollback().catch((rollbackError) => {
                console.warn("[checkout/create-multi-store] rollback failed", rollbackError);
            });
            if (canRecoverIdempotentRace && idempotentInvoiceNo) {
                const existingOrder = await waitForIdempotentCheckoutOrder(idempotentInvoiceNo, authUser.id);
                if (existingOrder) {
                    logOperationalAuditEvent("checkout.idempotency.race_replay", {
                        traceId,
                        userId: authUser.id,
                        orderId: toNumber(getAttr(existingOrder, "id"), 0),
                        invoiceNo: getAttr(existingOrder, "invoiceNo"),
                        idempotencyKeyFingerprint,
                        idempotencySource: resolvedCheckoutRequestKey.source,
                    });
                    return res.status(200).json({
                        success: true,
                        data: serializeIdempotentCheckoutOrder(existingOrder, true),
                    });
                }
                logOperationalAuditEvent("checkout.idempotency.in_progress", {
                    traceId,
                    userId: authUser.id,
                    invoiceNo: idempotentInvoiceNo,
                    idempotencyKeyFingerprint,
                    idempotencySource: resolvedCheckoutRequestKey.source,
                    retryAfterMs: CHECKOUT_IDEMPOTENCY_RETRY_AFTER_SECONDS * 1000,
                });
                res.set("Retry-After", String(CHECKOUT_IDEMPOTENCY_RETRY_AFTER_SECONDS));
                return res.status(409).json({
                    success: false,
                    message: "Checkout request is already being processed. Please wait a moment and retry.",
                    code: "CHECKOUT_IDEMPOTENCY_IN_PROGRESS",
                    data: {
                        retryable: true,
                        retryAfterMs: CHECKOUT_IDEMPOTENCY_RETRY_AFTER_SECONDS * 1000,
                        idempotency: {
                            replayed: false,
                            source: CHECKOUT_REQUEST_KEY_SOURCE,
                        },
                    },
                });
            }
            console.error("[checkout/create-multi-store] error", error);
            const _debugMsg = error?.message || "";
            const _debugName = error?.name || "";
            const _debugStack = String(error?.stack || "").split("\n").slice(0, 6).join(" | ");
            return sendCheckoutRouteError(res, error, error?.message || "Failed to create multi-store checkout.", { _debugMsg, _debugName, _debugStack });
        }
    }
    catch (error) {
        console.error("[checkout/create-multi-store] fatal error", error);
        const _debugMsg2 = error?.message || "";
        const _debugName2 = error?.name || "";
        const _debugStack2 = String(error?.stack || "").split("\n").slice(0, 6).join(" | ");
        return sendCheckoutRouteError(res, error, "Failed to create multi-store checkout.", { _debugMsg: _debugMsg2, _debugName: _debugName2, _debugStack: _debugStack2 });
    }
});
export { loadOrderWithSplitRelations, serializeSplitOrder, deriveLegacyPaymentStatus, formatCompactOrderNumber, };
export default router;
