import { QueryTypes } from "sequelize";
import { sequelize } from "../models/index.js";
import { isMissingUploadAsset } from "../utils/uploadAsset.js";
import { isDirectChannelUsable, resolveDirectPayEnvFallback, sanitizeDirectPayChannels, toPublicDirectPayChannel, } from "./directPay/directPayConfig.service.js";
import { validateEmvcoQrisPayload } from "./directPay/qrisDynamicGenerator.service.js";
export const STORE_SETTINGS_KEY = "storeSettings";
export const CANONICAL_BRANDING_CLIENT_LOGO_URL = "/uploads/branding/branding-client-1782537187787-ixm5z6x.png";
export const CANONICAL_BRANDING_ADMIN_LOGO_URL = "/uploads/branding/branding-admin-1782538251335-qthh5fo.png";
export const CANONICAL_BRANDING_SELLER_LOGO_URL = "/uploads/branding/branding-seller-1782538255759-ow5kggx.png";
export const DEFAULT_STORE_SETTINGS = {
    payments: {
        gatewayRoutingMode: "SINGLE_PRIMARY",
        primaryGateway: "DUITKU",
        cashOnDeliveryEnabled: true,
        manualTransferEnabled: true,
        stripeEnabled: false,
        stripeKey: "",
        stripeSecret: "",
        stripeWebhookSecret: "",
        razorPayEnabled: false,
        razorPayKeyId: "",
        razorPayKeySecret: "",
        duitkuEnabled: false,
        duitkuEnvironment: "sandbox",
        duitkuSandboxMerchantCode: "",
        duitkuSandboxApiKey: "",
        duitkuProductionMerchantCode: "",
        duitkuProductionApiKey: "",
        ipaymuEnabled: false,
        ipaymuEnvironment: "sandbox",
        ipaymuCheckoutMode: "channel_select",
        ipaymuSandboxVa: "",
        ipaymuSandboxApiKey: "",
        ipaymuProductionVa: "",
        ipaymuProductionApiKey: "",
        platformDirect: {
            enabled: false,
            uniqueCodeEnabled: true,
            uniqueCodeMin: 1,
            uniqueCodeMax: 999,
            expiryMinutes: 60,
            allowManualProofFallback: true,
            bridgeEnabled: false,
            bridgeAuthMode: "HMAC_STRICT",
            bridgeApiKey: "",
            bridgeWebhookSecret: "",
            channels: [],
        },
    },
    socialLogin: {
        googleEnabled: true,
        googleClientId: "",
        googleSecretKey: "",
        githubEnabled: true,
        githubId: "",
        githubSecret: "",
        facebookEnabled: true,
        facebookId: "",
        facebookSecret: "",
    },
    analytics: {
        googleAnalyticsEnabled: true,
        googleAnalyticKey: "",
    },
    chat: {
        tawkEnabled: true,
        tawkPropertyId: "",
        tawkWidgetId: "",
    },
    branding: {
        clientLogoUrl: CANONICAL_BRANDING_CLIENT_LOGO_URL,
        adminLogoUrl: CANONICAL_BRANDING_ADMIN_LOGO_URL,
        sellerLogoUrl: CANONICAL_BRANDING_SELLER_LOGO_URL,
        adminLoginHeroUrl: "",
        adminForgotPasswordHeroUrl: "",
        adminCreateAccountHeroUrl: "",
        workspaceBrandName: "TP PRENEURS",
    },
    maintenance: {
        client: {
            enabled: false,
            title: "Toko Sedang Dalam Pemeliharaan",
            message: "Kami sedang melakukan pembaruan sistem untuk meningkatkan pengalaman belanja Anda. Silakan kembali beberapa saat lagi.",
            translations: {
                id: {
                    title: "Toko Sedang Dalam Pemeliharaan",
                    message: "Kami sedang melakukan pembaruan sistem untuk meningkatkan pengalaman belanja Anda. Silakan kembali beberapa saat lagi.",
                },
                en: {
                    title: "Store Under Maintenance",
                    message: "We are upgrading our system to improve your shopping experience. Please check back shortly.",
                },
            },
            estimatedEndAt: "",
            autoDisableOnSchedule: false,
            supportContact: "",
        },
        seller: {
            enabled: false,
            title: "Portal Seller Sedang Dalam Pemeliharaan",
            message: "Kami sedang melakukan pemeliharaan sistem pada portal penjual. Operasional toko akan segera kembali normal.",
            translations: {
                id: {
                    title: "Portal Seller Sedang Dalam Pemeliharaan",
                    message: "Kami sedang melakukan pemeliharaan sistem pada portal penjual. Operasional toko akan segera kembali normal.",
                },
                en: {
                    title: "Seller Portal Under Maintenance",
                    message: "We are performing scheduled maintenance on the seller portal. Store operations will resume shortly.",
                },
            },
            estimatedEndAt: "",
            autoDisableOnSchedule: false,
            supportContact: "",
        },
        updatedAt: "",
        updatedByName: "",
        updatedByEmail: "",
    },
};
const PAYMENT_RUNTIME_SUPPORTED = {
    COD: true,
    MANUAL_QRIS: true,
    STRIPE: true,
    RAZORPAY: false,
    DUITKU: true,
    IPAYMU: true,
    PLATFORM_DIRECT: true,
};
const SOCIAL_RUNTIME_SUPPORTED = {
    google: false,
    github: false,
    facebook: false,
};
const STRIPE_PUBLISHABLE_KEY_REGEX = /^pk_(test|live)_[A-Za-z0-9]+$/;
const STRIPE_SECRET_KEY_REGEX = /^sk_(test|live)_[A-Za-z0-9]+$/;
const STRIPE_WEBHOOK_SECRET_REGEX = /^whsec_[A-Za-z0-9]+$/;
const RAZORPAY_KEY_ID_REGEX = /^rzp_(test|live)_[A-Za-z0-9]+$/;
const RAZORPAY_SECRET_REGEX = /^[A-Za-z0-9_-]{8,128}$/;
const DUITKU_MERCHANT_CODE_REGEX = /^[A-Za-z0-9]+$/;
const DUITKU_API_KEY_REGEX = /^[A-Za-z0-9]+$/;
const IPAYMU_VA_REGEX = /^[A-Za-z0-9]{6,64}$/;
const IPAYMU_API_KEY_REGEX = /^[A-Za-z0-9._-]{8,128}$/;
const GOOGLE_ANALYTICS_KEY_REGEX = /^(G|AW|UA)-[A-Z0-9-]+$/;
const TAWK_ID_REGEX = /^[A-Za-z0-9]{6,64}$/;
const isPlainObject = (value) => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const cloneDefaults = () => JSON.parse(JSON.stringify(DEFAULT_STORE_SETTINGS));
const defaultsPlatformDirectFallback = () => JSON.parse(JSON.stringify(DEFAULT_STORE_SETTINGS.payments.platformDirect));
const toText = (value, fallback = "") => {
    const normalized = String(value ?? "").trim();
    return normalized || fallback;
};
const resolveSafeBrandingAsset = (candidate, fallback) => {
    const text = toText(candidate, "");
    if (!text)
        return fallback;
    if (isMissingUploadAsset(text)) {
        return fallback;
    }
    return text;
};
const toBool = (value, fallback = false) => {
    if (typeof value === "boolean")
        return value;
    if (typeof value === "number")
        return value !== 0;
    if (typeof value === "string") {
        const normalized = value.trim().toLowerCase();
        if (["true", "1", "yes", "on"].includes(normalized))
            return true;
        if (["false", "0", "no", "off"].includes(normalized))
            return false;
    }
    return fallback;
};
const normalizeDuitkuEnvironment = (value, fallback = "sandbox") => {
    const normalized = toText(value, fallback).toLowerCase();
    return normalized === "production" ? "production" : "sandbox";
};
const normalizeGatewayRoutingMode = (value, fallback = "SINGLE_PRIMARY") => {
    const normalized = toText(value, fallback).toUpperCase();
    return normalized === "MULTI_GATEWAY_CHOICE" ? "MULTI_GATEWAY_CHOICE" : "SINGLE_PRIMARY";
};
const normalizePrimaryGateway = (value, fallback = "DUITKU") => {
    const normalized = toText(value, fallback).toUpperCase();
    if (normalized === "IPAYMU")
        return "IPAYMU";
    if (normalized === "PLATFORM_DIRECT")
        return "PLATFORM_DIRECT";
    return "DUITKU";
};
const normalizeIpaymuCheckoutMode = (value, fallback = "channel_select") => {
    const normalized = toText(value, fallback).toLowerCase();
    return normalized === "hosted_redirect" ? "hosted_redirect" : "channel_select";
};
const mergeDeep = (base, source) => {
    if (!isPlainObject(base))
        return source;
    const output = { ...base };
    if (!isPlainObject(source))
        return output;
    for (const [key, sourceValue] of Object.entries(source)) {
        const baseValue = output[key];
        if (isPlainObject(baseValue) && isPlainObject(sourceValue)) {
            output[key] = mergeDeep(baseValue, sourceValue);
        }
        else {
            output[key] = sourceValue;
        }
    }
    return output;
};
const maskSecret = (value) => {
    const normalized = toText(value, "");
    if (!normalized)
        return "";
    if (normalized.length <= 6)
        return "••••••";
    return `${normalized.slice(0, 3)}••••${normalized.slice(-2)}`;
};
const normalizeGoogleAnalyticsKey = (value) => {
    const normalized = toText(value, "").toUpperCase();
    return GOOGLE_ANALYTICS_KEY_REGEX.test(normalized) ? normalized : "";
};
const normalizeTawkId = (value) => {
    const normalized = toText(value, "");
    return TAWK_ID_REGEX.test(normalized) ? normalized : "";
};
const normalizeMaintenanceTimestamp = (value) => {
    const raw = toText(value, "");
    if (!raw)
        return "";
    const parsed = Date.parse(raw);
    if (!Number.isFinite(parsed))
        return "";
    return new Date(parsed).toISOString();
};
const sanitizeMaintenanceTranslations = (rawTranslations, defaultTranslations) => {
    const source = isPlainObject(rawTranslations) ? rawTranslations : {};
    const fallbackId = isPlainObject(defaultTranslations?.id) ? defaultTranslations.id : {};
    const fallbackEn = isPlainObject(defaultTranslations?.en) ? defaultTranslations.en : {};
    const rawId = isPlainObject(source.id) ? source.id : {};
    const rawEn = isPlainObject(source.en) ? source.en : {};
    return {
        id: {
            title: toText(rawId.title, "").slice(0, 140),
            message: toText(rawId.message, "").slice(0, 600),
        },
        en: {
            title: toText(rawEn.title, toText(fallbackEn.title, "")).slice(0, 140),
            message: toText(rawEn.message, toText(fallbackEn.message, "")).slice(0, 600),
        },
    };
};
const sanitizeMaintenanceScope = (rawScope, defaults) => {
    const source = isPlainObject(rawScope) ? rawScope : {};
    const title = toText(source.title, defaults.title).slice(0, 140);
    const message = toText(source.message, defaults.message).slice(0, 600);
    const translations = sanitizeMaintenanceTranslations(source.translations, defaults.translations || {});
    if (!translations.id.title)
        translations.id.title = title;
    if (!translations.id.message)
        translations.id.message = message;
    return {
        enabled: toBool(source.enabled, Boolean(defaults.enabled)),
        title,
        message,
        translations,
        estimatedEndAt: normalizeMaintenanceTimestamp(source.estimatedEndAt),
        autoDisableOnSchedule: toBool(source.autoDisableOnSchedule, Boolean(defaults.autoDisableOnSchedule)),
        supportContact: toText(source.supportContact, "").slice(0, 160),
    };
};
export const isMaintenanceScopeEffectivelyActive = (scope, nowMs = Date.now()) => {
    if (!isPlainObject(scope) || !scope.enabled)
        return false;
    if (scope.autoDisableOnSchedule && scope.estimatedEndAt) {
        const endMs = Date.parse(String(scope.estimatedEndAt));
        if (Number.isFinite(endMs) && nowMs >= endMs) {
            return false;
        }
    }
    return true;
};
export const resolveEffectiveMaintenanceContracts = (maintenanceRaw, nowMs = Date.now()) => {
    const defaults = DEFAULT_STORE_SETTINGS.maintenance;
    const source = isPlainObject(maintenanceRaw) ? maintenanceRaw : {};
    const client = sanitizeMaintenanceScope(source.client, defaults.client);
    const seller = sanitizeMaintenanceScope(source.seller, defaults.seller);
    const clientActive = isMaintenanceScopeEffectivelyActive(client, nowMs);
    const sellerActive = isMaintenanceScopeEffectivelyActive(seller, nowMs);
    return {
        client: {
            ...client,
            effectiveEnabled: clientActive,
        },
        seller: {
            ...seller,
            effectiveEnabled: sellerActive,
        },
        updatedAt: normalizeMaintenanceTimestamp(source.updatedAt),
    };
};
const buildStatus = (input) => {
    const requestedEnabled = Boolean(input.requestedEnabled);
    const configured = Boolean(input.configured);
    const valid = Boolean(input.valid);
    const effectiveEnabled = Boolean(input.effectiveEnabled);
    const runtimeSupported = Boolean(input.runtimeSupported);
    const missingFields = Array.isArray(input.missingFields) ? input.missingFields : [];
    const invalidFields = Array.isArray(input.invalidFields) ? input.invalidFields : [];
    if (!requestedEnabled) {
        return {
            code: "DISABLED",
            label: input.disabledLabel || "Disabled",
            tone: "slate",
            missingFields,
            invalidFields,
        };
    }
    if (invalidFields.length > 0) {
        return {
            code: "INVALID",
            label: "Invalid configuration",
            tone: "rose",
            missingFields,
            invalidFields,
        };
    }
    if (missingFields.length > 0 || !configured) {
        return {
            code: "INCOMPLETE",
            label: "Missing credentials",
            tone: "amber",
            missingFields,
            invalidFields,
        };
    }
    if (!runtimeSupported) {
        return {
            code: "CONFIGURED",
            label: input.configuredButUnavailableLabel || "Configured",
            tone: "blue",
            missingFields,
            invalidFields,
        };
    }
    if (effectiveEnabled && valid) {
        return {
            code: "READY",
            label: input.readyLabel || "Ready",
            tone: "emerald",
            missingFields,
            invalidFields,
        };
    }
    return {
        code: "INCOMPLETE",
        label: "Incomplete",
        tone: "amber",
        missingFields,
        invalidFields,
    };
};
export const sanitizeStoreSettings = (rawData) => {
    const defaults = cloneDefaults();
    const source = isPlainObject(rawData) ? rawData : {};
    const sourceWithoutLegacyDuitkuRoot = { ...source };
    delete sourceWithoutLegacyDuitkuRoot.duitkuEnabled;
    delete sourceWithoutLegacyDuitkuRoot.duitkuEnvironment;
    delete sourceWithoutLegacyDuitkuRoot.duitkuSandboxMerchantCode;
    delete sourceWithoutLegacyDuitkuRoot.duitkuSandboxApiKey;
    delete sourceWithoutLegacyDuitkuRoot.duitkuProductionMerchantCode;
    delete sourceWithoutLegacyDuitkuRoot.duitkuProductionApiKey;
    delete sourceWithoutLegacyDuitkuRoot.ipaymuEnabled;
    delete sourceWithoutLegacyDuitkuRoot.ipaymuEnvironment;
    delete sourceWithoutLegacyDuitkuRoot.ipaymuCheckoutMode;
    delete sourceWithoutLegacyDuitkuRoot.ipaymuSandboxVa;
    delete sourceWithoutLegacyDuitkuRoot.ipaymuSandboxApiKey;
    delete sourceWithoutLegacyDuitkuRoot.ipaymuProductionVa;
    delete sourceWithoutLegacyDuitkuRoot.ipaymuProductionApiKey;
    delete sourceWithoutLegacyDuitkuRoot.gatewayRoutingMode;
    delete sourceWithoutLegacyDuitkuRoot.primaryGateway;
    const paymentsSource = isPlainObject(source.payments) ? source.payments : {};
    const paymentMethodsSource = isPlainObject(source.paymentMethods) ? source.paymentMethods : {};
    const duitkuMethodSource = isPlainObject(paymentMethodsSource.duitku)
        ? paymentMethodsSource.duitku
        : {};
    const ipaymuMethodSource = isPlainObject(paymentMethodsSource.ipaymu)
        ? paymentMethodsSource.ipaymu
        : {};
    const socialLoginSource = isPlainObject(source.socialLogin) ? source.socialLogin : {};
    const analyticsSource = isPlainObject(source.analytics) ? source.analytics : {};
    const chatSource = isPlainObject(source.chat) ? source.chat : {};
    const brandingSource = isPlainObject(source.branding) ? source.branding : {};
    const maintenanceSource = isPlainObject(source.maintenance) ? source.maintenance : {};
    const duitkuEnvironment = normalizeDuitkuEnvironment(paymentsSource.duitkuEnvironment ??
        duitkuMethodSource.environment ??
        source.duitkuEnvironment, defaults.payments.duitkuEnvironment);
    const ipaymuEnvironment = normalizeDuitkuEnvironment(paymentsSource.ipaymuEnvironment ??
        ipaymuMethodSource.environment ??
        source.ipaymuEnvironment, defaults.payments.ipaymuEnvironment);
    const ipaymuCheckoutMode = normalizeIpaymuCheckoutMode(paymentsSource.ipaymuCheckoutMode ??
        ipaymuMethodSource.checkoutMode ??
        source.ipaymuCheckoutMode, defaults.payments.ipaymuCheckoutMode);
    const gatewayRoutingMode = normalizeGatewayRoutingMode(paymentsSource.gatewayRoutingMode ?? source.gatewayRoutingMode, defaults.payments.gatewayRoutingMode);
    const primaryGateway = normalizePrimaryGateway(paymentsSource.primaryGateway ?? source.primaryGateway, defaults.payments.primaryGateway);
    const fallbackDuitkuMerchantCode = duitkuEnvironment === "production"
        ? source.duitkuProductionMerchantCode ??
            duitkuMethodSource.productionMerchantCode ??
            duitkuMethodSource.merchantCode
        : source.duitkuSandboxMerchantCode ??
            duitkuMethodSource.sandboxMerchantCode ??
            duitkuMethodSource.merchantCode;
    const fallbackDuitkuApiKey = duitkuEnvironment === "production"
        ? source.duitkuProductionApiKey ??
            duitkuMethodSource.productionApiKey ??
            duitkuMethodSource.apiKey
        : source.duitkuSandboxApiKey ??
            duitkuMethodSource.sandboxApiKey ??
            duitkuMethodSource.apiKey;
    const sanitized = {
        ...defaults,
        ...sourceWithoutLegacyDuitkuRoot,
        payments: {
            ...defaults.payments,
            ...paymentsSource,
            gatewayRoutingMode,
            primaryGateway,
            cashOnDeliveryEnabled: toBool(paymentsSource.cashOnDeliveryEnabled, defaults.payments.cashOnDeliveryEnabled),
            manualTransferEnabled: toBool(paymentsSource.manualTransferEnabled, defaults.payments.manualTransferEnabled),
            stripeEnabled: toBool(paymentsSource.stripeEnabled, defaults.payments.stripeEnabled),
            stripeKey: toText(paymentsSource.stripeKey, ""),
            stripeSecret: toText(paymentsSource.stripeSecret, ""),
            stripeWebhookSecret: toText(paymentsSource.stripeWebhookSecret, ""),
            razorPayEnabled: toBool(paymentsSource.razorPayEnabled, defaults.payments.razorPayEnabled),
            razorPayKeyId: toText(paymentsSource.razorPayKeyId, ""),
            razorPayKeySecret: toText(paymentsSource.razorPayKeySecret, ""),
            duitkuEnabled: toBool(paymentsSource.duitkuEnabled ?? duitkuMethodSource.enabled ?? source.duitkuEnabled, defaults.payments.duitkuEnabled),
            duitkuEnvironment: duitkuEnvironment,
            duitkuSandboxMerchantCode: toText(paymentsSource.duitkuSandboxMerchantCode ??
                duitkuMethodSource.sandboxMerchantCode ??
                (duitkuEnvironment === "sandbox" ? fallbackDuitkuMerchantCode : ""), ""),
            duitkuSandboxApiKey: toText(paymentsSource.duitkuSandboxApiKey ??
                duitkuMethodSource.sandboxApiKey ??
                (duitkuEnvironment === "sandbox" ? fallbackDuitkuApiKey : ""), ""),
            duitkuProductionMerchantCode: toText(paymentsSource.duitkuProductionMerchantCode ??
                duitkuMethodSource.productionMerchantCode ??
                (duitkuEnvironment === "production" ? fallbackDuitkuMerchantCode : ""), ""),
            duitkuProductionApiKey: toText(paymentsSource.duitkuProductionApiKey ??
                duitkuMethodSource.productionApiKey ??
                (duitkuEnvironment === "production" ? fallbackDuitkuApiKey : ""), ""),
            ipaymuEnabled: toBool(paymentsSource.ipaymuEnabled ?? ipaymuMethodSource.enabled ?? source.ipaymuEnabled, defaults.payments.ipaymuEnabled),
            ipaymuEnvironment,
            ipaymuCheckoutMode,
            ipaymuSandboxVa: toText(paymentsSource.ipaymuSandboxVa ?? ipaymuMethodSource.sandboxVa ?? source.ipaymuSandboxVa, ""),
            ipaymuSandboxApiKey: toText(paymentsSource.ipaymuSandboxApiKey ??
                ipaymuMethodSource.sandboxApiKey ??
                source.ipaymuSandboxApiKey, ""),
            ipaymuProductionVa: toText(paymentsSource.ipaymuProductionVa ??
                ipaymuMethodSource.productionVa ??
                source.ipaymuProductionVa, ""),
            ipaymuProductionApiKey: toText(paymentsSource.ipaymuProductionApiKey ??
                ipaymuMethodSource.productionApiKey ??
                source.ipaymuProductionApiKey, ""),
            platformDirect: (() => {
                const dp = isPlainObject(paymentsSource.platformDirect)
                    ? paymentsSource.platformDirect
                    : {};
                const minNum = Math.min(900, Math.max(1, Math.round(Number(dp.uniqueCodeMin ?? defaults.payments.platformDirect.uniqueCodeMin) || 1)));
                const maxNum = Math.min(9999, Math.max(minNum + 1, Math.round(Number(dp.uniqueCodeMax ?? defaults.payments.platformDirect.uniqueCodeMax) || 999)));
                const expiryNum = Math.min(1440, Math.max(10, Math.round(Number(dp.expiryMinutes ?? defaults.payments.platformDirect.expiryMinutes) || 60)));
                return {
                    enabled: toBool(dp.enabled, defaults.payments.platformDirect.enabled),
                    uniqueCodeEnabled: toBool(dp.uniqueCodeEnabled, defaults.payments.platformDirect.uniqueCodeEnabled),
                    uniqueCodeMin: minNum,
                    uniqueCodeMax: maxNum,
                    expiryMinutes: expiryNum,
                    allowManualProofFallback: toBool(dp.allowManualProofFallback, defaults.payments.platformDirect.allowManualProofFallback),
                    bridgeEnabled: toBool(dp.bridgeEnabled, defaults.payments.platformDirect.bridgeEnabled),
                    bridgeAuthMode: String(dp.bridgeAuthMode || "").trim().toUpperCase() === "KEY_AND_TOKEN"
                        ? "KEY_AND_TOKEN"
                        : "HMAC_STRICT",
                    bridgeApiKey: toText(dp.bridgeApiKey, ""),
                    bridgeWebhookSecret: toText(dp.bridgeWebhookSecret, ""),
                    channels: sanitizeDirectPayChannels(dp.channels),
                };
            })(),
        },
        paymentMethods: {
            ...defaults.paymentMethods,
            ...paymentMethodsSource,
        },
        socialLogin: {
            ...defaults.socialLogin,
            ...socialLoginSource,
            googleEnabled: toBool(socialLoginSource.googleEnabled, defaults.socialLogin.googleEnabled),
            googleClientId: toText(socialLoginSource.googleClientId, ""),
            googleSecretKey: toText(socialLoginSource.googleSecretKey, ""),
            githubEnabled: toBool(socialLoginSource.githubEnabled, defaults.socialLogin.githubEnabled),
            githubId: toText(socialLoginSource.githubId, ""),
            githubSecret: toText(socialLoginSource.githubSecret, ""),
            facebookEnabled: toBool(socialLoginSource.facebookEnabled, defaults.socialLogin.facebookEnabled),
            facebookId: toText(socialLoginSource.facebookId, ""),
            facebookSecret: toText(socialLoginSource.facebookSecret, ""),
        },
        analytics: {
            ...defaults.analytics,
            ...analyticsSource,
            googleAnalyticsEnabled: toBool(analyticsSource.googleAnalyticsEnabled, defaults.analytics.googleAnalyticsEnabled),
            googleAnalyticKey: toText(analyticsSource.googleAnalyticKey, ""),
        },
        chat: {
            ...defaults.chat,
            ...chatSource,
            tawkEnabled: toBool(chatSource.tawkEnabled, defaults.chat.tawkEnabled),
            tawkPropertyId: toText(chatSource.tawkPropertyId, ""),
            tawkWidgetId: toText(chatSource.tawkWidgetId, ""),
        },
        branding: {
            ...defaults.branding,
            ...brandingSource,
            clientLogoUrl: resolveSafeBrandingAsset(brandingSource.clientLogoUrl, defaults.branding.clientLogoUrl),
            adminLogoUrl: resolveSafeBrandingAsset(brandingSource.adminLogoUrl, defaults.branding.adminLogoUrl),
            sellerLogoUrl: resolveSafeBrandingAsset(brandingSource.sellerLogoUrl, defaults.branding.sellerLogoUrl),
            adminLoginHeroUrl: toText(brandingSource.adminLoginHeroUrl, defaults.branding.adminLoginHeroUrl),
            adminForgotPasswordHeroUrl: toText(brandingSource.adminForgotPasswordHeroUrl, defaults.branding.adminForgotPasswordHeroUrl),
            adminCreateAccountHeroUrl: toText(brandingSource.adminCreateAccountHeroUrl, defaults.branding.adminCreateAccountHeroUrl),
            workspaceBrandName: toText(brandingSource.workspaceBrandName, defaults.branding.workspaceBrandName),
        },
        maintenance: {
            client: sanitizeMaintenanceScope(maintenanceSource.client, defaults.maintenance.client),
            seller: sanitizeMaintenanceScope(maintenanceSource.seller, defaults.maintenance.seller),
            updatedAt: normalizeMaintenanceTimestamp(maintenanceSource.updatedAt),
            updatedByName: toText(maintenanceSource.updatedByName, "").slice(0, 120),
            updatedByEmail: toText(maintenanceSource.updatedByEmail, "").slice(0, 160),
        },
    };
    if (!sanitized.paymentMethods) {
        sanitized.paymentMethods = {};
    }
    sanitized.paymentMethods.duitku = {
        ...(sanitized.paymentMethods.duitku || {}),
        enabled: sanitized.payments.duitkuEnabled,
        environment: sanitized.payments.duitkuEnvironment,
        sandboxMerchantCode: sanitized.payments.duitkuSandboxMerchantCode,
        sandboxApiKey: sanitized.payments.duitkuSandboxApiKey,
        productionMerchantCode: sanitized.payments.duitkuProductionMerchantCode,
        productionApiKey: sanitized.payments.duitkuProductionApiKey,
        apiKey: sanitized.payments.duitkuEnvironment === "production" ? sanitized.payments.duitkuProductionApiKey : sanitized.payments.duitkuSandboxApiKey,
        merchantCode: sanitized.payments.duitkuEnvironment === "production" ? sanitized.payments.duitkuProductionMerchantCode : sanitized.payments.duitkuSandboxMerchantCode,
    };
    sanitized.paymentMethods.ipaymu = {
        ...(sanitized.paymentMethods.ipaymu || {}),
        enabled: sanitized.payments.ipaymuEnabled,
        environment: sanitized.payments.ipaymuEnvironment,
        checkoutMode: sanitized.payments.ipaymuCheckoutMode,
        sandboxVa: sanitized.payments.ipaymuSandboxVa,
        sandboxApiKey: sanitized.payments.ipaymuSandboxApiKey,
        productionVa: sanitized.payments.ipaymuProductionVa,
        productionApiKey: sanitized.payments.ipaymuProductionApiKey,
        va: sanitized.payments.ipaymuEnvironment === "production" ? sanitized.payments.ipaymuProductionVa : sanitized.payments.ipaymuSandboxVa,
        apiKey: sanitized.payments.ipaymuEnvironment === "production" ? sanitized.payments.ipaymuProductionApiKey : sanitized.payments.ipaymuSandboxApiKey,
    };
    return sanitized;
};
export const mergeStoreSettingsForUpdate = (existingRaw, incomingRaw) => {
    const existing = sanitizeStoreSettings(existingRaw);
    const incoming = sanitizeStoreSettings(mergeDeep(existing, isPlainObject(incomingRaw) ? incomingRaw : {}));
    return sanitizeStoreSettings({
        ...incoming,
        payments: {
            ...incoming.payments,
            stripeSecret: toText(incoming.payments.stripeSecret, "") || existing.payments.stripeSecret,
            stripeWebhookSecret: toText(incoming.payments.stripeWebhookSecret, "") ||
                existing.payments.stripeWebhookSecret,
            razorPayKeySecret: toText(incoming.payments.razorPayKeySecret, "") || existing.payments.razorPayKeySecret,
            duitkuSandboxApiKey: toText(incoming.payments.duitkuSandboxApiKey, "") || existing.payments.duitkuSandboxApiKey,
            duitkuProductionApiKey: toText(incoming.payments.duitkuProductionApiKey, "") || existing.payments.duitkuProductionApiKey,
            ipaymuSandboxApiKey: toText(incoming.payments.ipaymuSandboxApiKey, "") || existing.payments.ipaymuSandboxApiKey,
            ipaymuProductionApiKey: toText(incoming.payments.ipaymuProductionApiKey, "") || existing.payments.ipaymuProductionApiKey,
            platformDirect: {
                ...(incoming.payments.platformDirect || {}),
                bridgeApiKey: toText(incoming.payments.platformDirect?.bridgeApiKey, "") ||
                    existing.payments.platformDirect?.bridgeApiKey ||
                    "",
                bridgeWebhookSecret: toText(incoming.payments.platformDirect?.bridgeWebhookSecret, "") ||
                    existing.payments.platformDirect?.bridgeWebhookSecret ||
                    "",
                // Replace channels array cleanly from incoming payload if provided
                channels: Array.isArray(incomingRaw?.payments?.platformDirect?.channels)
                    ? sanitizeDirectPayChannels(incomingRaw.payments.platformDirect.channels)
                    : incoming.payments.platformDirect?.channels || existing.payments.platformDirect?.channels || [],
            },
        },
        socialLogin: {
            ...incoming.socialLogin,
            googleSecretKey: toText(incoming.socialLogin.googleSecretKey, "") || existing.socialLogin.googleSecretKey,
            githubSecret: toText(incoming.socialLogin.githubSecret, "") || existing.socialLogin.githubSecret,
            facebookSecret: toText(incoming.socialLogin.facebookSecret, "") || existing.socialLogin.facebookSecret,
        },
    });
};
let settingsTableSchemaUpgraded = false;
export const ensureSettingsTable = async () => {
    await sequelize.query(`
    CREATE TABLE IF NOT EXISTS settings (
      \`key\` VARCHAR(191) NOT NULL,
      \`value\` LONGTEXT NOT NULL,
      createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (\`key\`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
    if (!settingsTableSchemaUpgraded) {
        settingsTableSchemaUpgraded = true;
        try {
            await sequelize.query("ALTER TABLE settings MODIFY COLUMN `value` LONGTEXT NOT NULL");
        }
        catch {
            // Ignore on engines where MODIFY COLUMN is unsupported (e.g. SQLite) or insufficient ALTER privilege
        }
    }
};
export const buildEnvHydratedStoreSettings = (env = process.env) => {
    const duitkuEnvMode = normalizeDuitkuEnvironment(env.DUITKU_ENV || env.DUITKU_ENVIRONMENT, "sandbox");
    const ipaymuEnvMode = normalizeDuitkuEnvironment(env.IPAYMU_ENV || env.IPAYMU_ENVIRONMENT, "sandbox");
    const dpEnv = resolveDirectPayEnvFallback(env);
    return sanitizeStoreSettings({
        payments: {
            gatewayRoutingMode: normalizeGatewayRoutingMode(env.PAYMENT_ROUTING_MODE, DEFAULT_STORE_SETTINGS.payments.gatewayRoutingMode),
            primaryGateway: normalizePrimaryGateway(env.PAYMENT_PRIMARY_GATEWAY, dpEnv.enabled && dpEnv.channels.length > 0
                ? "PLATFORM_DIRECT"
                : toBool(env.IPAYMU_ENABLED, false)
                    ? "IPAYMU"
                    : DEFAULT_STORE_SETTINGS.payments.primaryGateway),
            duitkuEnabled: toBool(env.DUITKU_ENABLED, false),
            duitkuEnvironment: duitkuEnvMode,
            duitkuSandboxMerchantCode: toText(env.DUITKU_SANDBOX_MERCHANT_CODE, "") ||
                (duitkuEnvMode === "sandbox" ? toText(env.DUITKU_MERCHANT_CODE, "") : ""),
            duitkuSandboxApiKey: toText(env.DUITKU_SANDBOX_API_KEY, "") ||
                (duitkuEnvMode === "sandbox" ? toText(env.DUITKU_API_KEY, "") : ""),
            duitkuProductionMerchantCode: toText(env.DUITKU_PRODUCTION_MERCHANT_CODE, "") ||
                (duitkuEnvMode === "production" ? toText(env.DUITKU_MERCHANT_CODE, "") : ""),
            duitkuProductionApiKey: toText(env.DUITKU_PRODUCTION_API_KEY, "") ||
                (duitkuEnvMode === "production" ? toText(env.DUITKU_API_KEY, "") : ""),
            ipaymuEnabled: toBool(env.IPAYMU_ENABLED, false),
            ipaymuEnvironment: ipaymuEnvMode,
            ipaymuCheckoutMode: normalizeIpaymuCheckoutMode(env.IPAYMU_CHECKOUT_MODE, DEFAULT_STORE_SETTINGS.payments.ipaymuCheckoutMode),
            ipaymuSandboxVa: toText(env.IPAYMU_SANDBOX_VA, "") ||
                (ipaymuEnvMode === "sandbox" ? toText(env.IPAYMU_VA, "") : ""),
            ipaymuSandboxApiKey: toText(env.IPAYMU_SANDBOX_API_KEY, "") ||
                (ipaymuEnvMode === "sandbox" ? toText(env.IPAYMU_API_KEY, "") : ""),
            ipaymuProductionVa: toText(env.IPAYMU_PRODUCTION_VA, "") ||
                (ipaymuEnvMode === "production" ? toText(env.IPAYMU_VA, "") : ""),
            ipaymuProductionApiKey: toText(env.IPAYMU_PRODUCTION_API_KEY, "") ||
                (ipaymuEnvMode === "production" ? toText(env.IPAYMU_API_KEY, "") : ""),
            platformDirect: {
                enabled: dpEnv.enabled,
                uniqueCodeEnabled: dpEnv.uniqueCodeEnabled,
                uniqueCodeMin: dpEnv.uniqueCodeMin,
                uniqueCodeMax: dpEnv.uniqueCodeMax,
                expiryMinutes: dpEnv.expiryMinutes,
                allowManualProofFallback: dpEnv.allowManualProofFallback,
                bridgeEnabled: dpEnv.bridgeEnabled,
                bridgeAuthMode: dpEnv.bridgeAuthMode,
                bridgeApiKey: dpEnv.bridgeApiKey,
                bridgeWebhookSecret: dpEnv.bridgeWebhookSecret,
                channels: dpEnv.channels,
            },
        },
    });
};
const getSettingsRow = async (key) => {
    const rows = await sequelize.query(`
      SELECT \`key\`, \`value\`
      FROM settings
      WHERE \`key\` = :key
      LIMIT 1
    `, {
        type: QueryTypes.SELECT,
        replacements: { key },
    });
    return rows[0] || null;
};
export const getPersistedStoreSettings = async () => {
    const row = await getSettingsRow(STORE_SETTINGS_KEY);
    if (!row?.value) {
        return buildEnvHydratedStoreSettings(process.env);
    }
    try {
        return sanitizeStoreSettings(JSON.parse(row.value));
    }
    catch {
        return buildEnvHydratedStoreSettings(process.env);
    }
};
export const upsertStoreSettings = async (settings) => {
    const value = JSON.stringify(sanitizeStoreSettings(settings));
    await sequelize.query(`
      INSERT INTO settings (\`key\`, \`value\`, createdAt, updatedAt)
      VALUES (:key, :value, NOW(), NOW())
      ON DUPLICATE KEY UPDATE
        \`value\` = VALUES(\`value\`),
        updatedAt = VALUES(updatedAt)
    `, {
        replacements: { key: STORE_SETTINGS_KEY, value },
    });
};
export const buildStoreSettingsContracts = (rawSettings) => {
    const settings = sanitizeStoreSettings(rawSettings);
    const stripeKey = toText(settings.payments.stripeKey, "");
    const stripeSecret = toText(settings.payments.stripeSecret, "");
    const stripeWebhookSecret = toText(settings.payments.stripeWebhookSecret, "");
    const stripeMissingFields = [];
    const stripeInvalidFields = [];
    if (!stripeKey)
        stripeMissingFields.push("stripeKey");
    if (!stripeSecret)
        stripeMissingFields.push("stripeSecret");
    if (stripeKey && !STRIPE_PUBLISHABLE_KEY_REGEX.test(stripeKey)) {
        stripeInvalidFields.push("stripeKey");
    }
    if (stripeSecret && !STRIPE_SECRET_KEY_REGEX.test(stripeSecret)) {
        stripeInvalidFields.push("stripeSecret");
    }
    const stripeConfigured = Boolean(stripeKey && stripeSecret);
    const stripeValid = stripeConfigured && stripeInvalidFields.length === 0;
    const stripeEffectiveEnabled = Boolean(settings.payments.stripeEnabled) &&
        stripeValid &&
        PAYMENT_RUNTIME_SUPPORTED.STRIPE;
    const stripeStatus = buildStatus({
        requestedEnabled: settings.payments.stripeEnabled,
        configured: stripeConfigured,
        valid: stripeValid,
        effectiveEnabled: stripeEffectiveEnabled,
        runtimeSupported: PAYMENT_RUNTIME_SUPPORTED.STRIPE,
        missingFields: stripeMissingFields,
        invalidFields: stripeInvalidFields,
        configuredButUnavailableLabel: "Configured, runtime unavailable",
    });
    const stripeWebhookMissingFields = [];
    const stripeWebhookInvalidFields = [];
    if (!stripeWebhookSecret)
        stripeWebhookMissingFields.push("stripeWebhookSecret");
    if (stripeWebhookSecret &&
        !STRIPE_WEBHOOK_SECRET_REGEX.test(stripeWebhookSecret)) {
        stripeWebhookInvalidFields.push("stripeWebhookSecret");
    }
    const stripeWebhookConfigured = Boolean(stripeWebhookSecret);
    const stripeWebhookValid = stripeWebhookConfigured && stripeWebhookInvalidFields.length === 0;
    const stripeWebhookEffectiveEnabled = stripeEffectiveEnabled && stripeWebhookValid && PAYMENT_RUNTIME_SUPPORTED.STRIPE;
    const stripeWebhookStatus = buildStatus({
        requestedEnabled: Boolean(settings.payments.stripeEnabled),
        configured: stripeWebhookConfigured,
        valid: stripeWebhookValid,
        effectiveEnabled: stripeWebhookEffectiveEnabled,
        runtimeSupported: PAYMENT_RUNTIME_SUPPORTED.STRIPE,
        missingFields: stripeWebhookMissingFields,
        invalidFields: stripeWebhookInvalidFields,
        readyLabel: "Ready for webhook verification",
    });
    const razorPayKeyId = toText(settings.payments.razorPayKeyId, "");
    const razorPayKeySecret = toText(settings.payments.razorPayKeySecret, "");
    const razorPayMissingFields = [];
    const razorPayInvalidFields = [];
    if (!razorPayKeyId)
        razorPayMissingFields.push("razorPayKeyId");
    if (!razorPayKeySecret)
        razorPayMissingFields.push("razorPayKeySecret");
    if (razorPayKeyId && !RAZORPAY_KEY_ID_REGEX.test(razorPayKeyId)) {
        razorPayInvalidFields.push("razorPayKeyId");
    }
    if (razorPayKeySecret && !RAZORPAY_SECRET_REGEX.test(razorPayKeySecret)) {
        razorPayInvalidFields.push("razorPayKeySecret");
    }
    const razorPayConfigured = Boolean(razorPayKeyId && razorPayKeySecret);
    const razorPayValid = razorPayConfigured && razorPayInvalidFields.length === 0;
    const razorPayEffectiveEnabled = Boolean(settings.payments.razorPayEnabled) &&
        razorPayValid &&
        PAYMENT_RUNTIME_SUPPORTED.RAZORPAY;
    const razorPayStatus = buildStatus({
        requestedEnabled: settings.payments.razorPayEnabled,
        configured: razorPayConfigured,
        valid: razorPayValid,
        effectiveEnabled: razorPayEffectiveEnabled,
        runtimeSupported: PAYMENT_RUNTIME_SUPPORTED.RAZORPAY,
        missingFields: razorPayMissingFields,
        invalidFields: razorPayInvalidFields,
        configuredButUnavailableLabel: "Configured, runtime unavailable",
    });
    const gatewayRoutingMode = normalizeGatewayRoutingMode(settings.payments.gatewayRoutingMode, "SINGLE_PRIMARY");
    const primaryGateway = normalizePrimaryGateway(settings.payments.primaryGateway, "DUITKU");
    const duitkuEnvEnabled = settings.payments.duitkuEnabled !== undefined && settings.payments.duitkuEnabled !== null
        ? Boolean(settings.payments.duitkuEnabled)
        : toBool(process.env.DUITKU_ENABLED, false);
    const duitkuEnvironment = normalizeDuitkuEnvironment(settings.payments.duitkuEnvironment, process.env.DUITKU_ENV || "sandbox");
    const duitkuProcessEnvMode = normalizeDuitkuEnvironment(process.env.DUITKU_ENV, "sandbox");
    const duitkuEnvMerchantCode = toText(process.env.DUITKU_MERCHANT_CODE, "");
    const duitkuEnvApiKey = toText(process.env.DUITKU_API_KEY, "");
    const duitkuSandboxMerchantCode = toText(settings.payments.duitkuSandboxMerchantCode, "") ||
        toText(process.env.DUITKU_SANDBOX_MERCHANT_CODE, "") ||
        (duitkuProcessEnvMode === "sandbox" ? duitkuEnvMerchantCode : "");
    const duitkuSandboxApiKey = toText(settings.payments.duitkuSandboxApiKey, "") ||
        toText(process.env.DUITKU_SANDBOX_API_KEY, "") ||
        (duitkuProcessEnvMode === "sandbox" ? duitkuEnvApiKey : "");
    const duitkuProductionMerchantCode = toText(settings.payments.duitkuProductionMerchantCode, "") ||
        toText(process.env.DUITKU_PRODUCTION_MERCHANT_CODE, "") ||
        (duitkuProcessEnvMode === "production" ? duitkuEnvMerchantCode : "");
    const duitkuProductionApiKey = toText(settings.payments.duitkuProductionApiKey, "") ||
        toText(process.env.DUITKU_PRODUCTION_API_KEY, "") ||
        (duitkuProcessEnvMode === "production" ? duitkuEnvApiKey : "");
    const duitkuMerchantCode = duitkuEnvironment === "sandbox" ? duitkuSandboxMerchantCode : duitkuProductionMerchantCode;
    const duitkuApiKey = duitkuEnvironment === "sandbox" ? duitkuSandboxApiKey : duitkuProductionApiKey;
    const duitkuMissingFields = [];
    const duitkuInvalidFields = [];
    if (!duitkuMerchantCode)
        duitkuMissingFields.push("duitkuMerchantCode");
    if (!duitkuApiKey)
        duitkuMissingFields.push("duitkuApiKey");
    if (duitkuMerchantCode && !DUITKU_MERCHANT_CODE_REGEX.test(duitkuMerchantCode)) {
        duitkuInvalidFields.push("duitkuMerchantCode");
    }
    if (duitkuApiKey && !DUITKU_API_KEY_REGEX.test(duitkuApiKey)) {
        duitkuInvalidFields.push("duitkuApiKey");
    }
    const duitkuConfigured = Boolean(duitkuMerchantCode && duitkuApiKey);
    const duitkuValid = duitkuConfigured && duitkuInvalidFields.length === 0;
    const duitkuEffectiveEnabled = duitkuEnvEnabled &&
        duitkuValid &&
        PAYMENT_RUNTIME_SUPPORTED.DUITKU;
    const duitkuCheckoutActive = duitkuEffectiveEnabled &&
        (gatewayRoutingMode !== "SINGLE_PRIMARY" || primaryGateway === "DUITKU");
    const duitkuStandby = duitkuValid &&
        gatewayRoutingMode === "SINGLE_PRIMARY" &&
        primaryGateway !== "DUITKU";
    const duitkuStatus = buildStatus({
        requestedEnabled: duitkuEnvEnabled,
        configured: duitkuConfigured,
        valid: duitkuValid,
        effectiveEnabled: duitkuEffectiveEnabled,
        runtimeSupported: PAYMENT_RUNTIME_SUPPORTED.DUITKU,
        missingFields: duitkuMissingFields,
        invalidFields: duitkuInvalidFields,
        configuredButUnavailableLabel: "Configured, runtime unavailable",
        readyLabel: duitkuStandby ? "Standby" : "Ready",
    });
    const ipaymuEnvEnabled = settings.payments.ipaymuEnabled !== undefined && settings.payments.ipaymuEnabled !== null
        ? Boolean(settings.payments.ipaymuEnabled)
        : toBool(process.env.IPAYMU_ENABLED, false);
    const ipaymuEnvironment = normalizeDuitkuEnvironment(settings.payments.ipaymuEnvironment, process.env.IPAYMU_ENV || "sandbox");
    const hasDbIpaymuCreds = Boolean(toText(settings.payments.ipaymuSandboxVa, "") ||
        toText(settings.payments.ipaymuSandboxApiKey, "") ||
        toText(settings.payments.ipaymuProductionVa, "") ||
        toText(settings.payments.ipaymuProductionApiKey, ""));
    const ipaymuCheckoutMode = normalizeIpaymuCheckoutMode(!hasDbIpaymuCreds && toText(process.env.IPAYMU_CHECKOUT_MODE, "")
        ? process.env.IPAYMU_CHECKOUT_MODE
        : settings.payments.ipaymuCheckoutMode, normalizeIpaymuCheckoutMode(process.env.IPAYMU_CHECKOUT_MODE, "channel_select"));
    const ipaymuProcessEnvMode = normalizeDuitkuEnvironment(process.env.IPAYMU_ENV || process.env.IPAYMU_ENVIRONMENT, "sandbox");
    const ipaymuEnvVa = toText(process.env.IPAYMU_VA, "");
    const ipaymuEnvApiKey = toText(process.env.IPAYMU_API_KEY, "");
    const ipaymuSandboxVa = toText(settings.payments.ipaymuSandboxVa, "") ||
        toText(process.env.IPAYMU_SANDBOX_VA, "") ||
        (ipaymuProcessEnvMode === "sandbox" ? ipaymuEnvVa : "");
    const ipaymuSandboxApiKey = toText(settings.payments.ipaymuSandboxApiKey, "") ||
        toText(process.env.IPAYMU_SANDBOX_API_KEY, "") ||
        (ipaymuProcessEnvMode === "sandbox" ? ipaymuEnvApiKey : "");
    const ipaymuProductionVa = toText(settings.payments.ipaymuProductionVa, "") ||
        toText(process.env.IPAYMU_PRODUCTION_VA, "") ||
        (ipaymuProcessEnvMode === "production" ? ipaymuEnvVa : "");
    const ipaymuProductionApiKey = toText(settings.payments.ipaymuProductionApiKey, "") ||
        toText(process.env.IPAYMU_PRODUCTION_API_KEY, "") ||
        (ipaymuProcessEnvMode === "production" ? ipaymuEnvApiKey : "");
    const ipaymuVa = ipaymuEnvironment === "sandbox" ? ipaymuSandboxVa : ipaymuProductionVa;
    const ipaymuApiKey = ipaymuEnvironment === "sandbox" ? ipaymuSandboxApiKey : ipaymuProductionApiKey;
    const ipaymuMissingFields = [];
    const ipaymuInvalidFields = [];
    if (!ipaymuVa)
        ipaymuMissingFields.push("ipaymuVa");
    if (!ipaymuApiKey)
        ipaymuMissingFields.push("ipaymuApiKey");
    if (ipaymuVa && !IPAYMU_VA_REGEX.test(ipaymuVa)) {
        ipaymuInvalidFields.push("ipaymuVa");
    }
    if (ipaymuApiKey && !IPAYMU_API_KEY_REGEX.test(ipaymuApiKey)) {
        ipaymuInvalidFields.push("ipaymuApiKey");
    }
    const ipaymuConfigured = Boolean(ipaymuVa && ipaymuApiKey);
    const ipaymuValid = ipaymuConfigured && ipaymuInvalidFields.length === 0;
    const ipaymuEffectiveEnabled = ipaymuEnvEnabled &&
        ipaymuValid &&
        PAYMENT_RUNTIME_SUPPORTED.IPAYMU;
    const ipaymuCheckoutActive = ipaymuEffectiveEnabled &&
        (gatewayRoutingMode !== "SINGLE_PRIMARY" || primaryGateway === "IPAYMU");
    const ipaymuStandby = ipaymuValid &&
        gatewayRoutingMode === "SINGLE_PRIMARY" &&
        primaryGateway !== "IPAYMU";
    const ipaymuStatus = buildStatus({
        requestedEnabled: ipaymuEnvEnabled,
        configured: ipaymuConfigured,
        valid: ipaymuValid,
        effectiveEnabled: ipaymuEffectiveEnabled,
        runtimeSupported: PAYMENT_RUNTIME_SUPPORTED.IPAYMU,
        missingFields: ipaymuMissingFields,
        invalidFields: ipaymuInvalidFields,
        configuredButUnavailableLabel: "Configured, runtime unavailable",
        readyLabel: ipaymuStandby ? "Standby" : "Ready",
    });
    const cashOnDeliveryStatus = buildStatus({
        requestedEnabled: settings.payments.cashOnDeliveryEnabled,
        configured: true,
        valid: true,
        effectiveEnabled: Boolean(settings.payments.cashOnDeliveryEnabled),
        runtimeSupported: PAYMENT_RUNTIME_SUPPORTED.COD,
    });
    const manualTransferStatus = buildStatus({
        requestedEnabled: settings.payments.manualTransferEnabled,
        configured: true,
        valid: true,
        effectiveEnabled: Boolean(settings.payments.manualTransferEnabled),
        runtimeSupported: PAYMENT_RUNTIME_SUPPORTED.MANUAL_QRIS,
    });
    const dpSettings = settings.payments.platformDirect || defaultsPlatformDirectFallback();
    const dpEnvFallback = resolveDirectPayEnvFallback(process.env);
    const dpDbChannels = sanitizeDirectPayChannels(dpSettings.channels);
    const dpChannels = dpDbChannels.length > 0 ? dpDbChannels : dpEnvFallback.channels;
    const dpUsableChannels = dpChannels.filter(isDirectChannelUsable);
    const dpInvalidFields = [];
    const dpMissingFields = [];
    if (dpUsableChannels.length === 0) {
        dpMissingFields.push("platformDirectChannels");
    }
    for (const ch of dpChannels) {
        if (ch.enabled && ch.type === "QRIS" && ch.qrisStaticPayload) {
            const check = validateEmvcoQrisPayload(ch.qrisStaticPayload);
            if (!check.valid) {
                dpInvalidFields.push(`platformDirectQris:${ch.id}`);
            }
        }
    }
    const dpBridgeSecret = toText(dpSettings.bridgeWebhookSecret, "") || dpEnvFallback.bridgeWebhookSecret;
    const dpBridgeApiKey = toText(dpSettings.bridgeApiKey, "") || dpEnvFallback.bridgeApiKey;
    if (dpSettings.bridgeEnabled && !dpBridgeSecret) {
        dpMissingFields.push("platformDirectBridgeSecret");
    }
    const platformDirectConfigured = dpUsableChannels.length > 0;
    const platformDirectValid = platformDirectConfigured && dpInvalidFields.length === 0;
    const platformDirectEffectiveEnabled = Boolean(dpSettings.enabled) &&
        platformDirectValid &&
        PAYMENT_RUNTIME_SUPPORTED.PLATFORM_DIRECT;
    const platformDirectCheckoutActive = platformDirectEffectiveEnabled &&
        (gatewayRoutingMode !== "SINGLE_PRIMARY" || primaryGateway === "PLATFORM_DIRECT");
    const platformDirectStandby = platformDirectEffectiveEnabled &&
        gatewayRoutingMode === "SINGLE_PRIMARY" &&
        primaryGateway !== "PLATFORM_DIRECT";
    const platformDirectStatus = buildStatus({
        requestedEnabled: Boolean(dpSettings.enabled),
        configured: platformDirectConfigured,
        valid: platformDirectValid,
        effectiveEnabled: platformDirectEffectiveEnabled,
        runtimeSupported: PAYMENT_RUNTIME_SUPPORTED.PLATFORM_DIRECT,
        missingFields: dpMissingFields,
        invalidFields: dpInvalidFields,
        readyLabel: platformDirectStandby ? "Standby" : "Ready",
    });
    const buildSocialProvider = (code, enabled, clientId, secret) => {
        const missingFields = [];
        if (!clientId)
            missingFields.push("clientId");
        if (!secret)
            missingFields.push("secret");
        const configured = Boolean(clientId && secret);
        const runtimeSupported = SOCIAL_RUNTIME_SUPPORTED[code];
        const effectiveEnabled = enabled && configured && runtimeSupported;
        const status = buildStatus({
            requestedEnabled: enabled,
            configured,
            valid: configured,
            effectiveEnabled,
            runtimeSupported,
            missingFields,
            configuredButUnavailableLabel: "Configured, runtime unavailable",
        });
        return {
            requestedEnabled: Boolean(enabled),
            configured,
            valid: configured,
            runtimeSupported,
            effectiveEnabled,
            clientIdConfigured: Boolean(clientId),
            secretConfigured: Boolean(secret),
            secretMask: maskSecret(secret),
            status,
        };
    };
    const googleAnalyticsKey = toText(settings.analytics.googleAnalyticKey, "");
    const normalizedAnalyticsKey = normalizeGoogleAnalyticsKey(googleAnalyticsKey);
    const analyticsMissingFields = [];
    const analyticsInvalidFields = [];
    if (!googleAnalyticsKey)
        analyticsMissingFields.push("googleAnalyticKey");
    if (googleAnalyticsKey && !normalizedAnalyticsKey) {
        analyticsInvalidFields.push("googleAnalyticKey");
    }
    const analyticsConfigured = Boolean(googleAnalyticsKey);
    const analyticsValid = Boolean(normalizedAnalyticsKey);
    const analyticsEffectiveEnabled = Boolean(settings.analytics.googleAnalyticsEnabled) && analyticsValid;
    const analyticsStatus = buildStatus({
        requestedEnabled: settings.analytics.googleAnalyticsEnabled,
        configured: analyticsConfigured,
        valid: analyticsValid,
        effectiveEnabled: analyticsEffectiveEnabled,
        runtimeSupported: true,
        missingFields: analyticsMissingFields,
        invalidFields: analyticsInvalidFields,
    });
    const tawkPropertyId = toText(settings.chat.tawkPropertyId, "");
    const tawkWidgetId = toText(settings.chat.tawkWidgetId, "");
    const normalizedTawkPropertyId = normalizeTawkId(tawkPropertyId);
    const normalizedTawkWidgetId = normalizeTawkId(tawkWidgetId);
    const tawkMissingFields = [];
    const tawkInvalidFields = [];
    if (!tawkPropertyId)
        tawkMissingFields.push("tawkPropertyId");
    if (!tawkWidgetId)
        tawkMissingFields.push("tawkWidgetId");
    if (tawkPropertyId && !normalizedTawkPropertyId) {
        tawkInvalidFields.push("tawkPropertyId");
    }
    if (tawkWidgetId && !normalizedTawkWidgetId) {
        tawkInvalidFields.push("tawkWidgetId");
    }
    const tawkConfigured = Boolean(tawkPropertyId && tawkWidgetId);
    const tawkValid = Boolean(normalizedTawkPropertyId && normalizedTawkWidgetId);
    const tawkEffectiveEnabled = Boolean(settings.chat.tawkEnabled) && tawkValid;
    const tawkStatus = buildStatus({
        requestedEnabled: settings.chat.tawkEnabled,
        configured: tawkConfigured,
        valid: tawkValid,
        effectiveEnabled: tawkEffectiveEnabled,
        runtimeSupported: true,
        missingFields: tawkMissingFields,
        invalidFields: tawkInvalidFields,
    });
    const availableMethods = [];
    const allAutomaticRails = ["PLATFORM_DIRECT", "DUITKU", "IPAYMU"];
    const orderedGateways = [
        primaryGateway,
        ...allAutomaticRails.filter((rail) => rail !== primaryGateway),
    ];
    for (const gw of orderedGateways) {
        if (gw === "PLATFORM_DIRECT" && platformDirectCheckoutActive) {
            availableMethods.push({
                code: "PLATFORM_DIRECT",
                label: "Pembayaran Langsung Platform",
                description: "Bayar langsung ke QRIS Dinamis, Rekening Bank, atau E-Wallet milik Platform (0% biaya gateway).",
            });
        }
        if (gw === "DUITKU" && duitkuCheckoutActive) {
            availableMethods.push({
                code: "DUITKU",
                label: "Duitku POP",
                description: "Pay with Duitku POP payment gateway (VA, E-Wallet, QRIS, Retail).",
            });
        }
        if (gw === "IPAYMU" && ipaymuCheckoutActive) {
            availableMethods.push({
                code: "IPAYMU",
                label: "iPaymu",
                description: "Pay with iPaymu payment gateway (VA, QRIS, E-Wallet, Minimarket).",
            });
        }
    }
    if (Boolean(settings.payments.manualTransferEnabled) && !platformDirectCheckoutActive) {
        availableMethods.push({
            code: "MANUAL_QRIS",
            label: "Manual Transfer (QRIS by Store)",
            description: "Pay via manual transfer or QRIS by Store.",
        });
    }
    if (Boolean(settings.payments.cashOnDeliveryEnabled)) {
        availableMethods.push({
            code: "COD",
            label: "Cash on Delivery",
            description: "Pay when your order arrives.",
        });
    }
    if (stripeEffectiveEnabled) {
        availableMethods.push({
            code: "STRIPE",
            label: "Stripe",
            description: "Pay securely with card via Stripe Checkout.",
        });
    }
    const fatalIssues = [];
    for (const field of [
        ...stripeInvalidFields,
        ...stripeWebhookInvalidFields,
        ...razorPayInvalidFields,
        ...duitkuInvalidFields,
        ...ipaymuInvalidFields,
        ...dpInvalidFields,
    ]) {
        fatalIssues.push({
            section: "payments",
            field,
            message: `${field} format is invalid.`,
        });
    }
    for (const field of analyticsInvalidFields) {
        fatalIssues.push({
            section: "analytics",
            field,
            message: `${field} format is invalid.`,
        });
    }
    for (const field of tawkInvalidFields) {
        fatalIssues.push({
            section: "chat",
            field,
            message: `${field} format is invalid.`,
        });
    }
    const redactedPaymentMethods = {
        ...(isPlainObject(settings.paymentMethods) ? settings.paymentMethods : {}),
    };
    if (isPlainObject(redactedPaymentMethods.stripe)) {
        redactedPaymentMethods.stripe = {
            ...redactedPaymentMethods.stripe,
            secret: "",
            webhookSecret: "",
        };
    }
    if (isPlainObject(redactedPaymentMethods.razorpay)) {
        redactedPaymentMethods.razorpay = {
            ...redactedPaymentMethods.razorpay,
            keySecret: "",
        };
    }
    if (isPlainObject(redactedPaymentMethods.duitku)) {
        redactedPaymentMethods.duitku = {
            ...redactedPaymentMethods.duitku,
            sandboxApiKey: "",
            productionApiKey: "",
            apiKey: "",
        };
    }
    if (isPlainObject(redactedPaymentMethods.ipaymu)) {
        redactedPaymentMethods.ipaymu = {
            ...redactedPaymentMethods.ipaymu,
            sandboxApiKey: "",
            productionApiKey: "",
            apiKey: "",
        };
    }
    const redactedSocialLogin = {
        ...settings.socialLogin,
        googleSecretKey: "",
        githubSecret: "",
        facebookSecret: "",
        facebookAppSecret: "",
    };
    if (isPlainObject(redactedSocialLogin.google)) {
        redactedSocialLogin.google = { ...redactedSocialLogin.google, secret: "" };
    }
    if (isPlainObject(redactedSocialLogin.github)) {
        redactedSocialLogin.github = { ...redactedSocialLogin.github, secret: "" };
    }
    if (isPlainObject(redactedSocialLogin.facebook)) {
        redactedSocialLogin.facebook = { ...redactedSocialLogin.facebook, secret: "" };
    }
    const adminSafeRootSettings = { ...settings };
    delete adminSafeRootSettings.stripeSecret;
    delete adminSafeRootSettings.stripeWebhookSecret;
    delete adminSafeRootSettings.razorpayKeySecret;
    delete adminSafeRootSettings.googleSecretKey;
    delete adminSafeRootSettings.githubSecret;
    delete adminSafeRootSettings.facebookSecret;
    delete adminSafeRootSettings.facebookAppSecret;
    return {
        persisted: settings,
        admin: {
            storeSettings: {
                ...adminSafeRootSettings,
                payments: {
                    ...settings.payments,
                    duitkuEnvironment,
                    duitkuSandboxMerchantCode,
                    duitkuProductionMerchantCode,
                    ipaymuEnvironment,
                    ipaymuCheckoutMode,
                    ipaymuSandboxVa,
                    ipaymuProductionVa,
                    stripeSecret: "",
                    stripeWebhookSecret: "",
                    razorPayKeySecret: "",
                    duitkuSandboxApiKey: "",
                    duitkuProductionApiKey: "",
                    ipaymuSandboxApiKey: "",
                    ipaymuProductionApiKey: "",
                    platformDirect: {
                        ...dpSettings,
                        channels: dpChannels,
                        bridgeApiKey: "",
                        bridgeWebhookSecret: "",
                    },
                },
                paymentMethods: redactedPaymentMethods,
                socialLogin: redactedSocialLogin,
            },
            diagnostics: {
                payments: {
                    routing: {
                        gatewayRoutingMode,
                        primaryGateway,
                        activeAutomaticGateways: [
                            ...(platformDirectCheckoutActive ? ["PLATFORM_DIRECT"] : []),
                            ...(duitkuCheckoutActive ? ["DUITKU"] : []),
                            ...(ipaymuCheckoutActive ? ["IPAYMU"] : []),
                        ],
                    },
                    checkout: {
                        availableMethods,
                        availableMethodCodes: availableMethods.map((method) => method.code),
                    },
                    cashOnDelivery: {
                        requestedEnabled: Boolean(settings.payments.cashOnDeliveryEnabled),
                        effectiveEnabled: Boolean(settings.payments.cashOnDeliveryEnabled),
                        runtimeSupported: PAYMENT_RUNTIME_SUPPORTED.COD,
                        status: cashOnDeliveryStatus,
                    },
                    manualTransfer: {
                        requestedEnabled: Boolean(settings.payments.manualTransferEnabled),
                        effectiveEnabled: Boolean(settings.payments.manualTransferEnabled),
                        runtimeSupported: PAYMENT_RUNTIME_SUPPORTED.MANUAL_QRIS,
                        status: manualTransferStatus,
                    },
                    stripe: {
                        requestedEnabled: Boolean(settings.payments.stripeEnabled),
                        configured: stripeConfigured,
                        valid: stripeValid,
                        runtimeSupported: PAYMENT_RUNTIME_SUPPORTED.STRIPE,
                        effectiveEnabled: stripeEffectiveEnabled,
                        publicKeyConfigured: Boolean(stripeKey),
                        secretConfigured: Boolean(stripeSecret),
                        secretMask: maskSecret(stripeSecret),
                        status: stripeStatus,
                    },
                    stripeWebhook: {
                        requestedEnabled: Boolean(settings.payments.stripeEnabled),
                        configured: stripeWebhookConfigured,
                        valid: stripeWebhookValid,
                        runtimeSupported: PAYMENT_RUNTIME_SUPPORTED.STRIPE,
                        effectiveEnabled: stripeWebhookEffectiveEnabled,
                        secretConfigured: Boolean(stripeWebhookSecret),
                        secretMask: maskSecret(stripeWebhookSecret),
                        status: stripeWebhookStatus,
                    },
                    razorpay: {
                        requestedEnabled: Boolean(settings.payments.razorPayEnabled),
                        configured: razorPayConfigured,
                        valid: razorPayValid,
                        runtimeSupported: PAYMENT_RUNTIME_SUPPORTED.RAZORPAY,
                        effectiveEnabled: razorPayEffectiveEnabled,
                        keyIdConfigured: Boolean(razorPayKeyId),
                        secretConfigured: Boolean(razorPayKeySecret),
                        secretMask: maskSecret(razorPayKeySecret),
                        status: razorPayStatus,
                    },
                    duitku: {
                        requestedEnabled: duitkuEnvEnabled,
                        configured: duitkuConfigured,
                        valid: duitkuValid,
                        runtimeSupported: PAYMENT_RUNTIME_SUPPORTED.DUITKU,
                        effectiveEnabled: duitkuEffectiveEnabled,
                        checkoutActive: duitkuCheckoutActive,
                        standby: duitkuStandby,
                        webhookReady: duitkuValid,
                        sandboxMerchantCodeConfigured: Boolean(duitkuSandboxMerchantCode),
                        sandboxApiKeyConfigured: Boolean(duitkuSandboxApiKey),
                        sandboxApiKeyMask: maskSecret(duitkuSandboxApiKey),
                        productionMerchantCodeConfigured: Boolean(duitkuProductionMerchantCode),
                        productionApiKeyConfigured: Boolean(duitkuProductionApiKey),
                        productionApiKeyMask: maskSecret(duitkuProductionApiKey),
                        secretConfigured: Boolean(duitkuApiKey),
                        credentialSource: toText(settings.payments.duitkuSandboxApiKey || settings.payments.duitkuProductionApiKey, "")
                            ? "database"
                            : duitkuApiKey
                                ? "env"
                                : "none",
                        status: duitkuStatus,
                    },
                    ipaymu: {
                        requestedEnabled: ipaymuEnvEnabled,
                        configured: ipaymuConfigured,
                        valid: ipaymuValid,
                        runtimeSupported: PAYMENT_RUNTIME_SUPPORTED.IPAYMU,
                        effectiveEnabled: ipaymuEffectiveEnabled,
                        checkoutActive: ipaymuCheckoutActive,
                        standby: ipaymuStandby,
                        webhookReady: ipaymuValid,
                        checkoutMode: ipaymuCheckoutMode,
                        sandboxVaConfigured: Boolean(ipaymuSandboxVa),
                        sandboxApiKeyConfigured: Boolean(ipaymuSandboxApiKey),
                        sandboxApiKeyMask: maskSecret(ipaymuSandboxApiKey),
                        productionVaConfigured: Boolean(ipaymuProductionVa),
                        productionApiKeyConfigured: Boolean(ipaymuProductionApiKey),
                        productionApiKeyMask: maskSecret(ipaymuProductionApiKey),
                        secretConfigured: Boolean(ipaymuApiKey),
                        credentialSource: toText(settings.payments.ipaymuSandboxApiKey || settings.payments.ipaymuProductionApiKey, "")
                            ? "database"
                            : ipaymuApiKey
                                ? "env"
                                : "none",
                        status: ipaymuStatus,
                    },
                    platformDirect: {
                        requestedEnabled: Boolean(dpSettings.enabled),
                        configured: platformDirectConfigured,
                        valid: platformDirectValid,
                        runtimeSupported: PAYMENT_RUNTIME_SUPPORTED.PLATFORM_DIRECT,
                        effectiveEnabled: platformDirectEffectiveEnabled,
                        checkoutActive: platformDirectCheckoutActive,
                        standby: platformDirectStandby,
                        webhookReady: Boolean(dpBridgeSecret),
                        bridgeEnabled: Boolean(dpSettings.bridgeEnabled && dpBridgeSecret),
                        bridgeAuthMode: String(dpSettings.bridgeAuthMode || "").trim().toUpperCase() === "KEY_AND_TOKEN"
                            ? "KEY_AND_TOKEN"
                            : "HMAC_STRICT",
                        bridgeApiKeyConfigured: Boolean(dpBridgeApiKey),
                        bridgeApiKeyMask: maskSecret(dpBridgeApiKey),
                        bridgeWebhookSecretConfigured: Boolean(dpBridgeSecret),
                        bridgeWebhookSecretMask: maskSecret(dpBridgeSecret),
                        channelCount: dpChannels.length,
                        activeChannelCount: dpUsableChannels.length,
                        credentialSource: dpDbChannels.length > 0 || toText(dpSettings.bridgeWebhookSecret, "")
                            ? "database"
                            : dpEnvFallback.hasEnvConfig
                                ? "env"
                                : "none",
                        status: platformDirectStatus,
                    },
                },
                socialLogin: {
                    google: buildSocialProvider("google", Boolean(settings.socialLogin.googleEnabled), toText(settings.socialLogin.googleClientId, ""), toText(settings.socialLogin.googleSecretKey, "")),
                    github: buildSocialProvider("github", Boolean(settings.socialLogin.githubEnabled), toText(settings.socialLogin.githubId, ""), toText(settings.socialLogin.githubSecret, "")),
                    facebook: buildSocialProvider("facebook", Boolean(settings.socialLogin.facebookEnabled), toText(settings.socialLogin.facebookId, ""), toText(settings.socialLogin.facebookSecret, "")),
                },
                analytics: {
                    googleAnalytics: {
                        requestedEnabled: Boolean(settings.analytics.googleAnalyticsEnabled),
                        configured: analyticsConfigured,
                        valid: analyticsValid,
                        effectiveEnabled: analyticsEffectiveEnabled,
                        status: analyticsStatus,
                    },
                },
                chat: {
                    tawk: {
                        requestedEnabled: Boolean(settings.chat.tawkEnabled),
                        configured: tawkConfigured,
                        valid: tawkValid,
                        effectiveEnabled: tawkEffectiveEnabled,
                        status: tawkStatus,
                    },
                },
                validation: {
                    fatalIssues,
                },
            },
        },
        public: {
            storeSettings: {
                payments: {
                    gatewayRoutingMode,
                    primaryGateway,
                    cashOnDeliveryEnabled: Boolean(settings.payments.cashOnDeliveryEnabled),
                    manualTransferEnabled: Boolean(settings.payments.manualTransferEnabled) && !platformDirectCheckoutActive,
                    stripeEnabled: stripeEffectiveEnabled,
                    razorPayEnabled: razorPayEffectiveEnabled,
                    duitkuEnabled: duitkuCheckoutActive,
                    ipaymuEnabled: ipaymuCheckoutActive,
                    ipaymuCheckoutMode,
                    platformDirectEnabled: platformDirectCheckoutActive,
                    platformDirectUniqueCodeEnabled: Boolean(dpSettings.uniqueCodeEnabled),
                    platformDirectChannels: platformDirectCheckoutActive
                        ? dpUsableChannels.map(toPublicDirectPayChannel)
                        : [],
                    stripeKey: stripeEffectiveEnabled ? stripeKey : "",
                    razorPayKeyId: razorPayEffectiveEnabled ? razorPayKeyId : "",
                    methods: availableMethods,
                },
                socialLogin: {
                    googleEnabled: false,
                    githubEnabled: false,
                    facebookEnabled: false,
                    googleClientId: "",
                    githubId: "",
                    facebookId: "",
                },
                analytics: {
                    googleAnalyticsEnabled: analyticsEffectiveEnabled,
                    googleAnalyticKey: analyticsEffectiveEnabled ? normalizedAnalyticsKey : "",
                },
                chat: {
                    tawkEnabled: tawkEffectiveEnabled,
                    tawkPropertyId: tawkEffectiveEnabled ? normalizedTawkPropertyId : "",
                    tawkWidgetId: tawkEffectiveEnabled ? normalizedTawkWidgetId : "",
                },
                branding: {
                    clientLogoUrl: toText(settings.branding.clientLogoUrl, ""),
                    adminLogoUrl: toText(settings.branding.adminLogoUrl, ""),
                    sellerLogoUrl: toText(settings.branding.sellerLogoUrl, ""),
                    adminLoginHeroUrl: toText(settings.branding.adminLoginHeroUrl, ""),
                    adminForgotPasswordHeroUrl: toText(settings.branding.adminForgotPasswordHeroUrl, ""),
                    adminCreateAccountHeroUrl: toText(settings.branding.adminCreateAccountHeroUrl, ""),
                    workspaceBrandName: toText(settings.branding.workspaceBrandName, "TP PRENEURS"),
                },
                maintenance: (() => {
                    const effective = resolveEffectiveMaintenanceContracts(settings.maintenance);
                    return {
                        client: {
                            enabled: effective.client.effectiveEnabled,
                            title: effective.client.title,
                            message: effective.client.message,
                            estimatedEndAt: effective.client.estimatedEndAt,
                            supportContact: effective.client.supportContact,
                        },
                        seller: {
                            enabled: effective.seller.effectiveEnabled,
                            title: effective.seller.title,
                            message: effective.seller.message,
                            estimatedEndAt: effective.seller.estimatedEndAt,
                            supportContact: effective.seller.supportContact,
                        },
                        updatedAt: effective.updatedAt,
                    };
                })(),
            },
        },
    };
};
export const getAvailableCheckoutPaymentMethods = (rawSettings) => {
    const contracts = buildStoreSettingsContracts(rawSettings);
    return Array.isArray(contracts.admin.diagnostics.payments.checkout.availableMethods)
        ? contracts.admin.diagnostics.payments.checkout.availableMethods
        : [];
};
export const getStripeRuntimeConfig = (rawSettings) => {
    const settings = sanitizeStoreSettings(rawSettings);
    const stripeKey = toText(settings.payments.stripeKey, "");
    const stripeSecret = toText(settings.payments.stripeSecret, "");
    const valid = Boolean(settings.payments.stripeEnabled) &&
        STRIPE_PUBLISHABLE_KEY_REGEX.test(stripeKey) &&
        STRIPE_SECRET_KEY_REGEX.test(stripeSecret);
    return {
        enabled: valid && PAYMENT_RUNTIME_SUPPORTED.STRIPE,
        publishableKey: stripeKey,
        secretKey: stripeSecret,
        currency: "idr",
    };
};
export const getStripeWebhookConfig = (rawSettings) => {
    const settings = sanitizeStoreSettings(rawSettings);
    const signingSecret = toText(settings.payments.stripeWebhookSecret, "");
    return {
        enabled: STRIPE_WEBHOOK_SECRET_REGEX.test(signingSecret),
        signingSecret,
    };
};
