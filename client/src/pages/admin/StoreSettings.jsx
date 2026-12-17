import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-hot-toast";
import { useTranslation } from "react-i18next";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  CreditCard,
  ExternalLink,
  Eye,
  EyeOff,
  Info,
  KeyRound,
  Layers,
  Link2,
  Mail,
  MessageSquare,
  Plus,
  QrCode,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldAlert,
  Smartphone,
  Trash2,
  Upload,
  Users,
  Wifi,
} from "lucide-react";
import {
  decodeQrisImageFile,
  renderQrisPayloadToDataUrl,
} from "../../utils/decodeQrisImage.js";
import {
  buildGoogleAppsScriptTemplate,
  buildMacroDroidJsonBody,
  buildTaskerCurlSnippet,
} from "../../utils/bridgeSetupTemplates.js";
import {
  exportAdminDirectBridgeCredentials,
  fetchAdminDirectBridgeEvents,
  fetchAdminStoreSettings,
  generateAdminDirectBridgeKeys,
  matchAdminDirectBridgeEvent,
  testAdminDirectBridge,
  testAdminIpaymuConnection,
  updateAdminStoreSettings,
  validateAdminDirectQris,
} from "../../lib/adminApi.js";
import { clearCachedStoreSettings } from "../../lib/branding.js";
import "./StoreSettings.css";

const STRIPE_PUBLISHABLE_KEY_REGEX = /^pk_(test|live)_[A-Za-z0-9]+$/;
const STRIPE_SECRET_KEY_REGEX = /^sk_(test|live)_[A-Za-z0-9]+$/;
const STRIPE_WEBHOOK_SECRET_REGEX = /^whsec_[A-Za-z0-9]+$/;
const RAZORPAY_KEY_ID_REGEX = /^rzp_(test|live)_[A-Za-z0-9]+$/;
const DUITKU_ALNUM_REGEX = /^[A-Za-z0-9]+$/;
const IPAYMU_VA_REGEX = /^[A-Za-z0-9]{6,64}$/;
const IPAYMU_API_KEY_REGEX = /^[A-Za-z0-9._-]{8,128}$/;
const GOOGLE_ANALYTICS_KEY_REGEX = /^(G|AW|UA)-[A-Z0-9-]+$/i;
const TAWK_ID_REGEX = /^[A-Za-z0-9]{6,64}$/;

const DEFAULT_FORM = {
  gatewayRoutingMode: "SINGLE_PRIMARY",
  primaryGateway: "DUITKU",
  cashOnDelivery: true,
  manualTransferEnabled: true,
  stripeEnabled: false,
  stripeKey: "",
  stripeSecret: "",
  stripeWebhookSecret: "",
  razorpayEnabled: false,
  razorpayKeyId: "",
  razorpayKeySecret: "",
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
  platformDirectEnabled: false,
  platformDirectUniqueCodeEnabled: true,
  platformDirectUniqueCodeMin: 1,
  platformDirectUniqueCodeMax: 999,
  platformDirectExpiryMinutes: 60,
  platformDirectAllowManualProofFallback: true,
  platformDirectBridgeEnabled: false,
  platformDirectBridgeAuthMode: "HMAC_STRICT",
  platformDirectBridgeApiKey: "",
  platformDirectBridgeWebhookSecret: "",
  platformDirectChannels: [],
  googleLogin: false,
  googleClientId: "",
  googleSecretKey: "",
  githubLogin: false,
  githubClientId: "",
  githubSecret: "",
  facebookLogin: false,
  facebookAppId: "",
  facebookSecret: "",
  googleAnalytics: false,
  googleAnalyticKey: "",
  tawkChat: false,
  tawkPropertyId: "",
  tawkWidgetId: "",
};

const isPlainObject = (value) =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value);

const unwrapEnvelope = (response) => response?.data?.data ?? response?.data ?? response ?? {};

const getStoreSettingsPayload = (response) => {
  const payload = unwrapEnvelope(response);
  return payload?.storeSettings ?? payload?.settings ?? payload;
};

const getDiagnosticsPayload = (response) => {
  const payload = unwrapEnvelope(response);
  return payload?.diagnostics ?? {};
};

const text = (value, fallback = "") => {
  const normalized = String(value ?? "").trim();
  return normalized || fallback;
};

const bool = (value, fallback = false) => {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value !== 0;
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    if (["true", "1", "yes", "on"].includes(normalized)) return true;
    if (["false", "0", "no", "off"].includes(normalized)) return false;
  }
  return fallback;
};

const normalizeStoreSettings = (raw) => {
  const source = isPlainObject(raw) ? raw : {};
  const payments = isPlainObject(source.payments) ? source.payments : {};
  const paymentMethods = isPlainObject(source.paymentMethods) ? source.paymentMethods : {};
  const stripe = isPlainObject(paymentMethods.stripe) ? paymentMethods.stripe : {};
  const razorpay = isPlainObject(paymentMethods.razorpay) ? paymentMethods.razorpay : {};
  const cod = isPlainObject(paymentMethods.cashOnDelivery)
    ? paymentMethods.cashOnDelivery
    : {};
  const duitku = isPlainObject(paymentMethods.duitku) ? paymentMethods.duitku : {};
  const ipaymu = isPlainObject(paymentMethods.ipaymu) ? paymentMethods.ipaymu : {};
  const platformDirect = isPlainObject(payments.platformDirect) ? payments.platformDirect : {};
  const social = isPlainObject(source.socialLogin) ? source.socialLogin : {};
  const google = isPlainObject(social.google) ? social.google : {};
  const github = isPlainObject(social.github) ? social.github : {};
  const facebook = isPlainObject(social.facebook) ? social.facebook : {};
  const analytics = isPlainObject(source.analytics) ? source.analytics : {};
  const analyticsGoogle = isPlainObject(analytics.google) ? analytics.google : {};
  const chat = isPlainObject(source.chat) ? source.chat : {};
  const tawk = isPlainObject(chat.tawk) ? chat.tawk : {};

  const rawPrimaryGateway = text(
    payments.primaryGateway ?? source.primaryGateway,
    DEFAULT_FORM.primaryGateway
  ).toUpperCase();
  const normalizedPrimaryGateway =
    rawPrimaryGateway === "IPAYMU"
      ? "IPAYMU"
      : rawPrimaryGateway === "PLATFORM_DIRECT"
        ? "PLATFORM_DIRECT"
        : "DUITKU";

  return {
    gatewayRoutingMode:
      text(
        payments.gatewayRoutingMode ?? source.gatewayRoutingMode,
        DEFAULT_FORM.gatewayRoutingMode
      ).toUpperCase() === "MULTI_GATEWAY_CHOICE"
        ? "MULTI_GATEWAY_CHOICE"
        : "SINGLE_PRIMARY",
    primaryGateway: normalizedPrimaryGateway,
    cashOnDelivery: bool(
      source.cashOnDelivery ?? payments.cashOnDeliveryEnabled ?? cod.enabled,
      DEFAULT_FORM.cashOnDelivery
    ),
    manualTransferEnabled: bool(
      source.manualTransferEnabled ?? payments.manualTransferEnabled ?? source.qrisEnabled,
      DEFAULT_FORM.manualTransferEnabled
    ),
    stripeEnabled: bool(
      source.stripePayment ?? source.stripeEnabled ?? payments.stripeEnabled ?? stripe.enabled,
      DEFAULT_FORM.stripeEnabled
    ),
    stripeKey: text(source.stripeKey ?? payments.stripeKey ?? stripe.key),
    stripeSecret: text(source.stripeSecret || payments.stripeSecret || stripe.secret),
    stripeWebhookSecret: text(
      source.stripeWebhookSecret || payments.stripeWebhookSecret || stripe.webhookSecret
    ),
    razorpayEnabled: bool(
      source.razorpay ?? source.razorpayEnabled ?? payments.razorPayEnabled ?? razorpay.enabled,
      DEFAULT_FORM.razorpayEnabled
    ),
    razorpayKeyId: text(
      source.razorpayKeyId ?? payments.razorPayKeyId ?? razorpay.keyId
    ),
    razorpayKeySecret: text(
      source.razorpayKeySecret || payments.razorPayKeySecret || razorpay.keySecret
    ),
    duitkuEnabled: bool(
      source.duitkuEnabled ?? payments.duitkuEnabled ?? duitku.enabled,
      DEFAULT_FORM.duitkuEnabled
    ),
    duitkuEnvironment: text(
      source.duitkuEnvironment ?? payments.duitkuEnvironment ?? duitku.environment,
      DEFAULT_FORM.duitkuEnvironment
    ).toLowerCase() === "production"
      ? "production"
      : "sandbox",
    duitkuSandboxMerchantCode: text(
      source.duitkuSandboxMerchantCode ??
        payments.duitkuSandboxMerchantCode ??
        duitku.sandboxMerchantCode
    ),
    duitkuSandboxApiKey: text(
      source.duitkuSandboxApiKey || payments.duitkuSandboxApiKey || duitku.sandboxApiKey
    ),
    duitkuProductionMerchantCode: text(
      source.duitkuProductionMerchantCode ??
        payments.duitkuProductionMerchantCode ??
        duitku.productionMerchantCode
    ),
    duitkuProductionApiKey: text(
      source.duitkuProductionApiKey ||
        payments.duitkuProductionApiKey ||
        duitku.productionApiKey
    ),
    ipaymuEnabled: bool(
      source.ipaymuEnabled ?? payments.ipaymuEnabled ?? ipaymu.enabled,
      DEFAULT_FORM.ipaymuEnabled
    ),
    ipaymuEnvironment:
      text(
        source.ipaymuEnvironment ?? payments.ipaymuEnvironment ?? ipaymu.environment,
        DEFAULT_FORM.ipaymuEnvironment
      ).toLowerCase() === "production"
        ? "production"
        : "sandbox",
    ipaymuCheckoutMode:
      text(
        source.ipaymuCheckoutMode ?? payments.ipaymuCheckoutMode ?? ipaymu.checkoutMode,
        DEFAULT_FORM.ipaymuCheckoutMode
      ).toLowerCase() === "hosted_redirect"
        ? "hosted_redirect"
        : "channel_select",
    ipaymuSandboxVa: text(
      source.ipaymuSandboxVa ?? payments.ipaymuSandboxVa ?? ipaymu.sandboxVa
    ),
    ipaymuSandboxApiKey: text(
      source.ipaymuSandboxApiKey || payments.ipaymuSandboxApiKey || ipaymu.sandboxApiKey
    ),
    ipaymuProductionVa: text(
      source.ipaymuProductionVa ?? payments.ipaymuProductionVa ?? ipaymu.productionVa
    ),
    ipaymuProductionApiKey: text(
      source.ipaymuProductionApiKey ||
        payments.ipaymuProductionApiKey ||
        ipaymu.productionApiKey
    ),
    platformDirectEnabled: bool(
      platformDirect.enabled,
      DEFAULT_FORM.platformDirectEnabled
    ),
    platformDirectUniqueCodeEnabled: bool(
      platformDirect.uniqueCodeEnabled,
      DEFAULT_FORM.platformDirectUniqueCodeEnabled
    ),
    platformDirectUniqueCodeMin: Number(platformDirect.uniqueCodeMin ?? 1) || 1,
    platformDirectUniqueCodeMax: Number(platformDirect.uniqueCodeMax ?? 999) || 999,
    platformDirectExpiryMinutes: Number(platformDirect.expiryMinutes ?? 60) || 60,
    platformDirectAllowManualProofFallback: bool(
      platformDirect.allowManualProofFallback,
      DEFAULT_FORM.platformDirectAllowManualProofFallback
    ),
    platformDirectBridgeEnabled: bool(
      platformDirect.bridgeEnabled,
      DEFAULT_FORM.platformDirectBridgeEnabled
    ),
    platformDirectBridgeAuthMode:
      text(platformDirect.bridgeAuthMode, "HMAC_STRICT").toUpperCase() === "KEY_AND_TOKEN"
        ? "KEY_AND_TOKEN"
        : "HMAC_STRICT",
    platformDirectBridgeApiKey: text(platformDirect.bridgeApiKey),
    platformDirectBridgeWebhookSecret: text(platformDirect.bridgeWebhookSecret),
    platformDirectChannels: Array.isArray(platformDirect.channels)
      ? platformDirect.channels.map((ch) => ({
          id: text(ch.id, `ch_${Math.random().toString(36).slice(2, 8)}`),
          type: text(ch.type, "QRIS").toUpperCase(),
          code: text(ch.code, "qris").toLowerCase(),
          label: text(ch.label, "QRIS Dinamis Platform"),
          enabled: bool(ch.enabled, true),
          accountNumber: text(ch.accountNumber),
          accountName: text(ch.accountName),
          merchantName: text(ch.merchantName),
          qrisStaticPayload: text(ch.qrisStaticPayload),
          qrImageUrl: text(ch.qrImageUrl),
          instructionText: text(ch.instructionText),
          matchKeywords: Array.isArray(ch.matchKeywords)
            ? ch.matchKeywords.join(", ")
            : text(ch.matchKeywords),
        }))
      : [],
    googleLogin: bool(
      source.googleLogin ?? social.googleEnabled ?? google.enabled,
      DEFAULT_FORM.googleLogin
    ),
    googleClientId: text(source.googleClientId ?? social.googleClientId ?? google.clientId),
    googleSecretKey: text(source.googleSecretKey || social.googleSecretKey || google.secret),
    githubLogin: bool(
      source.githubLogin ?? social.githubEnabled ?? github.enabled,
      DEFAULT_FORM.githubLogin
    ),
    githubClientId: text(
      source.githubClientId ??
        source.githubId ??
        social.githubClientId ??
        social.githubId ??
        github.clientId
    ),
    githubSecret: text(source.githubSecret || social.githubSecret || github.secret),
    facebookLogin: bool(
      source.facebookLogin ?? social.facebookEnabled ?? facebook.enabled,
      DEFAULT_FORM.facebookLogin
    ),
    facebookAppId: text(
      source.facebookAppId ??
        source.facebookId ??
        social.facebookAppId ??
        social.facebookId ??
        facebook.appId
    ),
    facebookSecret: text(
      source.facebookAppSecret ||
        source.facebookSecret ||
        social.facebookAppSecret ||
        social.facebookSecret ||
        facebook.secret
    ),
    googleAnalytics: bool(
      source.googleAnalytics ?? analytics.googleAnalyticsEnabled ?? analyticsGoogle.enabled,
      DEFAULT_FORM.googleAnalytics
    ),
    googleAnalyticKey: text(
      source.googleAnalyticKey ?? analytics.googleAnalyticKey ?? analyticsGoogle.measurementId
    ),
    tawkChat: bool(source.tawkChat ?? chat.tawkEnabled ?? tawk.enabled, DEFAULT_FORM.tawkChat),
    tawkPropertyId: text(source.tawkPropertyId ?? chat.tawkPropertyId ?? tawk.propertyId),
    tawkWidgetId: text(source.tawkWidgetId ?? chat.tawkWidgetId ?? tawk.widgetId),
  };
};

const getDiagNode = (diagnostics, path) =>
  path.reduce((node, key) => node?.[key], diagnostics);

const hasConfiguredSecret = (diagnostics, path) =>
  getDiagNode(diagnostics, path)?.secretConfigured === true;

const getSecretMask = (diagnostics, path) =>
  text(getDiagNode(diagnostics, path)?.secretMask, "");

const buildUpdatePayload = (rawSettings, form) => {
  const source = isPlainObject(rawSettings) ? rawSettings : {};
  const payments = isPlainObject(source.payments) ? source.payments : {};
  const paymentMethods = isPlainObject(source.paymentMethods) ? source.paymentMethods : {};
  const socialLogin = isPlainObject(source.socialLogin) ? source.socialLogin : {};
  const analytics = isPlainObject(source.analytics) ? source.analytics : {};
  const chat = isPlainObject(source.chat) ? source.chat : {};

  return {
    ...source,
    cashOnDelivery: form.cashOnDelivery,
    manualTransferEnabled: form.manualTransferEnabled,
    stripePayment: form.stripeEnabled,
    stripeEnabled: form.stripeEnabled,
    stripeKey: form.stripeKey,
    stripeSecret: form.stripeSecret,
    stripeWebhookSecret: form.stripeWebhookSecret,
    razorpay: form.razorpayEnabled,
    razorpayEnabled: form.razorpayEnabled,
    razorpayKeyId: form.razorpayKeyId,
    razorpayKeySecret: form.razorpayKeySecret,
    googleLogin: form.googleLogin,
    googleClientId: form.googleClientId,
    googleSecretKey: form.googleSecretKey,
    githubLogin: form.githubLogin,
    githubId: form.githubClientId,
    githubClientId: form.githubClientId,
    githubSecret: form.githubSecret,
    facebookLogin: form.facebookLogin,
    facebookId: form.facebookAppId,
    facebookAppId: form.facebookAppId,
    facebookSecret: form.facebookSecret,
    facebookAppSecret: form.facebookSecret,
    googleAnalytics: form.googleAnalytics,
    googleAnalyticKey: form.googleAnalyticKey,
    tawkChat: form.tawkChat,
    tawkPropertyId: form.tawkPropertyId,
    tawkWidgetId: form.tawkWidgetId,
    payments: {
      ...payments,
      gatewayRoutingMode: form.gatewayRoutingMode,
      primaryGateway: form.primaryGateway,
      cashOnDeliveryEnabled: form.cashOnDelivery,
      manualTransferEnabled: form.manualTransferEnabled,
      stripeEnabled: form.stripeEnabled,
      stripeKey: form.stripeKey,
      stripeSecret: form.stripeSecret,
      stripeWebhookSecret: form.stripeWebhookSecret,
      razorPayEnabled: form.razorpayEnabled,
      razorPayKeyId: form.razorpayKeyId,
      razorPayKeySecret: form.razorpayKeySecret,
      duitkuEnabled: form.duitkuEnabled,
      duitkuEnvironment: form.duitkuEnvironment,
      duitkuSandboxMerchantCode: form.duitkuSandboxMerchantCode,
      duitkuSandboxApiKey: form.duitkuSandboxApiKey,
      duitkuProductionMerchantCode: form.duitkuProductionMerchantCode,
      duitkuProductionApiKey: form.duitkuProductionApiKey,
      ipaymuEnabled: form.ipaymuEnabled,
      ipaymuEnvironment: form.ipaymuEnvironment,
      ipaymuCheckoutMode: form.ipaymuCheckoutMode,
      ipaymuSandboxVa: form.ipaymuSandboxVa,
      ipaymuSandboxApiKey: form.ipaymuSandboxApiKey,
      ipaymuProductionVa: form.ipaymuProductionVa,
      ipaymuProductionApiKey: form.ipaymuProductionApiKey,
      platformDirect: {
        enabled: form.platformDirectEnabled,
        uniqueCodeEnabled: form.platformDirectUniqueCodeEnabled,
        uniqueCodeMin: Number(form.platformDirectUniqueCodeMin) || 1,
        uniqueCodeMax: Number(form.platformDirectUniqueCodeMax) || 999,
        expiryMinutes: Number(form.platformDirectExpiryMinutes) || 60,
        allowManualProofFallback: form.platformDirectAllowManualProofFallback,
        bridgeEnabled: form.platformDirectBridgeEnabled,
        bridgeAuthMode: form.platformDirectBridgeAuthMode,
        bridgeApiKey: form.platformDirectBridgeApiKey,
        bridgeWebhookSecret: form.platformDirectBridgeWebhookSecret,
        channels: (Array.isArray(form.platformDirectChannels) ? form.platformDirectChannels : []).map(
          (ch) => ({
            id: ch.id,
            type: ch.type,
            code: ch.code,
            label: ch.label,
            enabled: Boolean(ch.enabled),
            accountNumber: ch.accountNumber || "",
            accountName: ch.accountName || "",
            merchantName: ch.merchantName || "",
            qrisStaticPayload: ch.qrisStaticPayload || "",
            qrImageUrl: ch.qrImageUrl || "",
            instructionText: ch.instructionText || "",
            matchKeywords: String(ch.matchKeywords || "")
              .split(",")
              .map((k) => k.trim())
              .filter(Boolean),
          })
        ),
      },
    },
    paymentMethods: {
      ...paymentMethods,
      cashOnDelivery: {
        ...(isPlainObject(paymentMethods.cashOnDelivery) ? paymentMethods.cashOnDelivery : {}),
        enabled: form.cashOnDelivery,
      },
      stripe: {
        ...(isPlainObject(paymentMethods.stripe) ? paymentMethods.stripe : {}),
        enabled: form.stripeEnabled,
        key: form.stripeKey,
        secret: form.stripeSecret,
        webhookSecret: form.stripeWebhookSecret,
      },
      razorpay: {
        ...(isPlainObject(paymentMethods.razorpay) ? paymentMethods.razorpay : {}),
        enabled: form.razorpayEnabled,
        keyId: form.razorpayKeyId,
        keySecret: form.razorpayKeySecret,
      },
      duitku: {
        ...(isPlainObject(paymentMethods.duitku) ? paymentMethods.duitku : {}),
        enabled: form.duitkuEnabled,
        environment: form.duitkuEnvironment,
        sandboxMerchantCode: form.duitkuSandboxMerchantCode,
        sandboxApiKey: form.duitkuSandboxApiKey,
        productionMerchantCode: form.duitkuProductionMerchantCode,
        productionApiKey: form.duitkuProductionApiKey,
        merchantCode:
          form.duitkuEnvironment === "production"
            ? form.duitkuProductionMerchantCode
            : form.duitkuSandboxMerchantCode,
        apiKey:
          form.duitkuEnvironment === "production"
            ? form.duitkuProductionApiKey
            : form.duitkuSandboxApiKey,
      },
      ipaymu: {
        ...(isPlainObject(paymentMethods.ipaymu) ? paymentMethods.ipaymu : {}),
        enabled: form.ipaymuEnabled,
        environment: form.ipaymuEnvironment,
        checkoutMode: form.ipaymuCheckoutMode,
        sandboxVa: form.ipaymuSandboxVa,
        sandboxApiKey: form.ipaymuSandboxApiKey,
        productionVa: form.ipaymuProductionVa,
        productionApiKey: form.ipaymuProductionApiKey,
        va:
          form.ipaymuEnvironment === "production"
            ? form.ipaymuProductionVa
            : form.ipaymuSandboxVa,
        apiKey:
          form.ipaymuEnvironment === "production"
            ? form.ipaymuProductionApiKey
            : form.ipaymuSandboxApiKey,
      },
    },
    socialLogin: {
      ...socialLogin,
      googleEnabled: form.googleLogin,
      googleClientId: form.googleClientId,
      googleSecretKey: form.googleSecretKey,
      githubEnabled: form.githubLogin,
      githubId: form.githubClientId,
      githubClientId: form.githubClientId,
      githubSecret: form.githubSecret,
      facebookEnabled: form.facebookLogin,
      facebookId: form.facebookAppId,
      facebookAppId: form.facebookAppId,
      facebookSecret: form.facebookSecret,
      facebookAppSecret: form.facebookSecret,
      google: {
        ...(isPlainObject(socialLogin.google) ? socialLogin.google : {}),
        enabled: form.googleLogin,
        clientId: form.googleClientId,
        secret: form.googleSecretKey,
      },
      github: {
        ...(isPlainObject(socialLogin.github) ? socialLogin.github : {}),
        enabled: form.githubLogin,
        clientId: form.githubClientId,
        secret: form.githubSecret,
      },
      facebook: {
        ...(isPlainObject(socialLogin.facebook) ? socialLogin.facebook : {}),
        enabled: form.facebookLogin,
        appId: form.facebookAppId,
        secret: form.facebookSecret,
      },
    },
    analytics: {
      ...analytics,
      googleAnalyticsEnabled: form.googleAnalytics,
      googleAnalyticKey: form.googleAnalyticKey,
      google: {
        ...(isPlainObject(analytics.google) ? analytics.google : {}),
        enabled: form.googleAnalytics,
        measurementId: form.googleAnalyticKey,
      },
    },
    chat: {
      ...chat,
      tawkEnabled: form.tawkChat,
      tawkPropertyId: form.tawkPropertyId,
      tawkWidgetId: form.tawkWidgetId,
      tawk: {
        ...(isPlainObject(chat.tawk) ? chat.tawk : {}),
        enabled: form.tawkChat,
        propertyId: form.tawkPropertyId,
        widgetId: form.tawkWidgetId,
      },
    },
  };
};

function StatusBadge({ status }) {
  return (
    <span className={`store-settings-badge store-settings-badge--${status.tone}`}>
      {status.label}
    </span>
  );
}

function KpiCard({ icon: Icon, title, value, helper, tone }) {
  return (
    <section className={`store-settings-kpi store-settings-kpi--${tone}`}>
      <div className="store-settings-kpi__icon">
        <Icon size={18} aria-hidden="true" />
      </div>
      <div className="store-settings-kpi__body">
        <span>{title}</span>
        <strong>{value}</strong>
        <small>{helper}</small>
      </div>
    </section>
  );
}

function Toggle({ value, onChange, disabled = false, yesLabel, noLabel }) {
  return (
    <div className="store-settings-toggle" role="group" aria-label="Toggle">
      <button
        type="button"
        disabled={disabled}
        className={value ? "is-active" : ""}
        onClick={() => onChange(true)}
      >
        {yesLabel}
      </button>
      <button
        type="button"
        disabled={disabled}
        className={!value ? "is-active" : ""}
        onClick={() => onChange(false)}
      >
        {noLabel}
      </button>
    </div>
  );
}

function TextField({ label, value, onChange, placeholder, disabled = false }) {
  return (
    <label className="store-settings-field">
      <span className="store-settings-field__head">
        <span>{label}</span>
      </span>
      <input
        type="text"
        value={value}
        placeholder={placeholder}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

function SecretField({
  label,
  value,
  onChange,
  placeholder,
  disabled = false,
  visible,
  onToggle,
  savedMask,
  savedMaskLabel,
  hint,
  toggleAriaLabel,
}) {
  return (
    <div className="store-settings-field">
      <div className="store-settings-field__head">
        <label>{label}</label>
        {savedMask ? (
          <span className="store-settings-secret-chip">{savedMaskLabel}</span>
        ) : null}
      </div>
      <div className="store-settings-secret">
        <input
          type={visible ? "text" : "password"}
          value={value}
          placeholder={placeholder}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
        />
        <button
          type="button"
          onClick={onToggle}
          disabled={disabled}
          aria-label={toggleAriaLabel}
        >
          {visible ? <EyeOff size={16} /> : <Eye size={16} />}
        </button>
      </div>
      {hint ? <small className="store-settings-field__hint">{hint}</small> : null}
    </div>
  );
}

function CopyEndpointBox({ label, url, copyLabel, copiedLabel, onCopied, onCopyFailed }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      onCopied?.();
      setTimeout(() => setCopied(false), 1800);
    } catch {
      onCopyFailed?.();
    }
  };

  return (
    <div className="store-settings-copybox">
      <span className="store-settings-copybox__label">{label}</span>
      <div className="store-settings-copybox__row">
        <code>{url}</code>
        <button type="button" onClick={handleCopy}>
          {copied ? <Check size={14} /> : <Copy size={14} />}
          <span>{copied ? copiedLabel : copyLabel}</span>
        </button>
      </div>
    </div>
  );
}

function Panel({ title, subtitle, badge, children, className = "" }) {
  return (
    <section className={`store-settings-panel ${className}`}>
      <div className="store-settings-panel__head">
        <div>
          <h2>{title}</h2>
          {subtitle ? <p>{subtitle}</p> : null}
        </div>
        {badge ? <StatusBadge status={badge} /> : null}
      </div>
      {children}
    </section>
  );
}

function RuntimeNote({ tone = "info", children }) {
  return (
    <div className={`store-settings-note store-settings-note--${tone}`}>
      <Info size={14} aria-hidden="true" />
      <span>{children}</span>
    </div>
  );
}

function LoadingState({ label }) {
  return (
    <div className="store-settings-2026">
      <div className="store-settings-state">
        <span className="store-settings-spinner" />
        <strong>{label}</strong>
      </div>
    </div>
  );
}

function ErrorState({ title, message, retryLabel, onRetry }) {
  return (
    <div className="store-settings-2026">
      <div className="store-settings-state store-settings-state--error">
        <ShieldAlert size={28} aria-hidden="true" />
        <strong>{title}</strong>
        <p>{message}</p>
        <button type="button" onClick={onRetry}>
          <RefreshCw size={16} aria-hidden="true" />
          {retryLabel}
        </button>
      </div>
    </div>
  );
}

export default function StoreSettingsPage() {
  const { t, i18n } = useTranslation("admin");
  const isIndonesian = String(i18n?.resolvedLanguage || i18n?.language || "en")
    .toLowerCase()
    .startsWith("id");
  const queryClient = useQueryClient();
  const [form, setForm] = useState(DEFAULT_FORM);
  const [serverForm, setServerForm] = useState(DEFAULT_FORM);
  const [rawSettings, setRawSettings] = useState({});
  const [visibleSecrets, setVisibleSecrets] = useState({});
  const [activeTab, setActiveTab] = useState("all");

  const settingsQuery = useQuery({
    queryKey: ["admin-store-settings"],
    queryFn: fetchAdminStoreSettings,
  });

  useEffect(() => {
    if (!settingsQuery.data) return;
    const raw = getStoreSettingsPayload(settingsQuery.data);
    const normalized = normalizeStoreSettings(raw);
    setRawSettings(isPlainObject(raw) ? raw : {});
    setForm(normalized);
    setServerForm(normalized);
  }, [settingsQuery.data]);

  const diagnostics = useMemo(
    () => getDiagnosticsPayload(settingsQuery.data),
    [settingsQuery.data]
  );

  const isDirty = useMemo(
    () => JSON.stringify(form) !== JSON.stringify(serverForm),
    [form, serverForm]
  );

  const originUrl = useMemo(() => {
    if (typeof window !== "undefined" && window.location?.origin) {
      return window.location.origin;
    }
    return "https://tppreneurs.com";
  }, []);

  const duitkuCallbackUrl = `${originUrl}/api/payments/duitku/callback`;
  const ipaymuCallbackUrl = `${originUrl}/api/payments/ipaymu/callback`;
  const directBridgeWebhookUrl = `${originUrl}/api/payments/direct/bridge/webhook`;
  const directBridgeHeartbeatUrl = `${originUrl}/api/payments/direct/bridge/heartbeat`;
  const stripeWebhookUrl = `${originUrl}/api/store/stripe/webhook`;

  const [bridgeWizardTab, setBridgeWizardTab] = useState("gmail");
  const [bridgeSimText, setBridgeSimText] = useState(
    "Pembayaran QRIS masuk sebesar Rp 28.147 berhasil diterima di Akbar Cahaya"
  );
  const [bridgeSimResult, setBridgeSimResult] = useState(null);
  const [selectedMatchByEvent, setSelectedMatchByEvent] = useState({});

  const bridgeMonitorQuery = useQuery({
    queryKey: ["admin", "direct-pay", "bridge-events"],
    queryFn: fetchAdminDirectBridgeEvents,
    enabled: Boolean(form.platformDirectEnabled && form.platformDirectBridgeEnabled),
    refetchInterval: 15000,
    refetchOnWindowFocus: true,
  });

  const matchBridgeEventMutation = useMutation({
    mutationFn: ({ eventId, sessionId }) => matchAdminDirectBridgeEvent(eventId, sessionId),
    onSuccess: () => {
      toast.success(t("storeSettings.providers.platformDirect.matchSuccess"));
      bridgeMonitorQuery.refetch();
      queryClient.invalidateQueries({ queryKey: ["admin", "payment-audit"], exact: false });
      queryClient.invalidateQueries({ queryKey: ["admin-orders"], exact: false });
    },
    onError: (error) => {
      toast.error(
        error?.response?.data?.message ||
          error?.message ||
          t("storeSettings.providers.platformDirect.matchFailed")
      );
    },
  });

  const [qrisPreviewByChannel, setQrisPreviewByChannel] = useState({});
  const [draggingQrisChannelId, setDraggingQrisChannelId] = useState(null);

  const validateQrisMutation = useMutation({
    mutationFn: async ({ channelId, payload, fileName }) => {
      const data = await validateAdminDirectQris(payload);
      const dynamicQrDataUrl = data?.sampleDynamicPayload
        ? await renderQrisPayloadToDataUrl(data.sampleDynamicPayload, 220)
        : "";
      return { channelId, data, dynamicQrDataUrl, fileName };
    },
    onSuccess: ({ channelId, data, dynamicQrDataUrl, fileName }) => {
      if (channelId && data?.merchantName) {
        updateDirectChannel(channelId, {
          merchantName: data.merchantName,
        });
      }
      if (channelId) {
        setQrisPreviewByChannel((prev) => ({
          ...prev,
          [channelId]: {
            scanning: false,
            error: "",
            merchantName: data?.merchantName || "",
            merchantCity: data?.merchantCity || "",
            dynamicQrDataUrl,
            sampleAmount: 10123,
            fileName: fileName || prev[channelId]?.fileName || "",
          },
        }));
      }
      toast.success(
        t("storeSettings.providers.platformDirect.qrisValidSuccess", {
          merchant: data?.merchantName || "Merchant Platform",
        })
      );
    },
    onError: (error, variables) => {
      const msg = error?.response?.data?.message || error?.message || "Payload QRIS tidak valid.";
      if (variables?.channelId) {
        setQrisPreviewByChannel((prev) => ({
          ...prev,
          [variables.channelId]: {
            ...(prev[variables.channelId] || {}),
            scanning: false,
            error: msg,
            dynamicQrDataUrl: "",
          },
        }));
      }
      toast.error(msg);
    },
  });

  const handleUploadQrisImage = async (channelId, file) => {
    if (!file) return;
    setQrisPreviewByChannel((prev) => ({
      ...prev,
      [channelId]: {
        ...(prev[channelId] || {}),
        scanning: true,
        error: "",
        fileName: file.name || "qris-image",
      },
    }));

    try {
      const decoded = await decodeQrisImageFile(file);
      if (!decoded.ok) {
        setQrisPreviewByChannel((prev) => ({
          ...prev,
          [channelId]: {
            ...(prev[channelId] || {}),
            scanning: false,
            error: decoded.error || t("storeSettings.providers.platformDirect.qrisScanFailed"),
            dynamicQrDataUrl: "",
          },
        }));
        toast.error(decoded.error || t("storeSettings.providers.platformDirect.qrisScanFailed"));
        return;
      }

      updateDirectChannel(channelId, {
        qrisStaticPayload: decoded.payload,
      });

      validateQrisMutation.mutate({
        channelId,
        payload: decoded.payload,
        fileName: file.name || "qris-image",
      });
    } catch (err) {
      const msg = err?.message || t("storeSettings.providers.platformDirect.qrisScanFailed");
      setQrisPreviewByChannel((prev) => ({
        ...prev,
        [channelId]: {
          ...(prev[channelId] || {}),
          scanning: false,
          error: msg,
          dynamicQrDataUrl: "",
        },
      }));
      toast.error(msg);
    }
  };

  const generateBridgeKeysMutation = useMutation({
    mutationFn: () => generateAdminDirectBridgeKeys(),
    onSuccess: (data) => {
      if (data?.bridgeApiKey) setField("platformDirectBridgeApiKey", data.bridgeApiKey);
      if (data?.bridgeWebhookSecret) {
        setField("platformDirectBridgeWebhookSecret", data.bridgeWebhookSecret);
      }
      setVisibleSecrets((cur) => ({
        ...cur,
        directBridgeKey: true,
        directBridgeSecret: true,
      }));
      toast.success(t("storeSettings.providers.platformDirect.keysGenerated"));
    },
    onError: (error) => {
      toast.error(error?.response?.data?.message || error?.message || "Gagal membuat kunci Bridge.");
    },
  });

  const testBridgeMutation = useMutation({
    mutationFn: () =>
      testAdminDirectBridge({
        bridgeWebhookSecret: form.platformDirectBridgeWebhookSecret || undefined,
        sampleText: bridgeSimText || undefined,
      }),
    onSuccess: (data) => {
      setBridgeSimResult(data || null);
      const decision = data?.classification?.decision;
      if (decision === "CREDIT") {
        toast.success(
          t("storeSettings.providers.platformDirect.testBridgeSuccess", {
            amount: Number(data?.parsedAmount || 0).toLocaleString("id-ID"),
          })
        );
      } else {
        toast.success(
          t("storeSettings.providers.platformDirect.testBridgeIgnored", {
            reason: data?.classification?.reason || "NON_CREDIT",
          })
        );
      }
    },
    onError: (error) => {
      setBridgeSimResult(null);
      toast.error(error?.response?.data?.message || error?.message || "Gagal menguji Bridge.");
    },
  });

  const [copyingBridgeAction, setCopyingBridgeAction] = useState("");

  const copyPlainText = async (value, successMsg) => {
    try {
      await navigator.clipboard.writeText(String(value || ""));
      toast.success(successMsg || t("storeSettings.toasts.copied"));
    } catch {
      toast.error(t("storeSettings.toasts.copyFailed"));
    }
  };

  const resolveBridgeKeysForCopy = async () => {
    let apiKey = String(form.platformDirectBridgeApiKey || "").trim();
    let webhookSecret = String(form.platformDirectBridgeWebhookSecret || "").trim();

    if ((!apiKey && directBridgeKeyConfigured) || (!webhookSecret && directBridgeSecretConfigured)) {
      const exported = await exportAdminDirectBridgeCredentials();
      if (!apiKey && exported?.bridgeApiKey) apiKey = String(exported.bridgeApiKey).trim();
      if (!webhookSecret && exported?.bridgeWebhookSecret) {
        webhookSecret = String(exported.bridgeWebhookSecret).trim();
      }
    }

    return { apiKey, webhookSecret };
  };

  const handleCopyBridgeCredential = async (which) => {
    setCopyingBridgeAction(which);
    try {
      const { apiKey, webhookSecret } = await resolveBridgeKeysForCopy();
      const targetVal = which === "apiKey" ? apiKey : webhookSecret;
      if (!targetVal) {
        toast.error(t("storeSettings.providers.platformDirect.bridgeKeysMissing"));
        return;
      }
      await copyPlainText(
        targetVal,
        which === "apiKey"
          ? t("storeSettings.providers.platformDirect.copiedBridgeApiKey")
          : t("storeSettings.providers.platformDirect.copiedBridgeSecret")
      );
    } catch (err) {
      toast.error(
        err?.response?.data?.message ||
          err?.message ||
          t("storeSettings.toasts.copyFailed")
      );
    } finally {
      setCopyingBridgeAction("");
    }
  };

  const handleCopyBridgeScript = async (kind) => {
    setCopyingBridgeAction(kind);
    try {
      const { apiKey, webhookSecret } = await resolveBridgeKeysForCopy();
      if (!apiKey || !webhookSecret) {
        toast.error(t("storeSettings.providers.platformDirect.bridgeKeysMissing"));
        return;
      }
      if (kind === "gmail") {
        const script = buildGoogleAppsScriptTemplate({
          webhookUrl: directBridgeWebhookUrl,
          heartbeatUrl: directBridgeHeartbeatUrl,
          apiKey,
          webhookSecret,
        });
        await copyPlainText(script, t("storeSettings.providers.platformDirect.scriptCopiedWithKeys"));
      } else {
        const snippet = buildTaskerCurlSnippet({
          webhookUrl: directBridgeWebhookUrl,
          apiKey,
          webhookSecret,
        });
        await copyPlainText(snippet, "Snippet HMAC-SHA256 (dengan kunci asli) disalin!");
      }
    } catch (err) {
      toast.error(
        err?.response?.data?.message ||
          err?.message ||
          t("storeSettings.toasts.copyFailed")
      );
    } finally {
      setCopyingBridgeAction("");
    }
  };

  const addDirectChannel = (type) => {
    const preset =
      type === "QRIS"
        ? {
            type: "QRIS",
            code: "qris",
            label: "QRIS Dinamis TP Preneurs",
            merchantName: "TP PRENEURS",
            matchKeywords: "QRIS, GOPAY, DANA, OVO",
          }
        : type === "EWALLET"
          ? {
              type: "EWALLET",
              code: "dana",
              label: "DANA Langsung",
              merchantName: "",
              matchKeywords: "DANA",
            }
          : {
              type: "BANK",
              code: "bca",
              label: "Transfer Bank BCA",
              merchantName: "",
              matchKeywords: "BCA, MYBCA, MBCA",
            };
    const nextChannel = {
      id: `${type.toLowerCase()}_${Date.now().toString(36)}`,
      ...preset,
      enabled: true,
      accountNumber: "",
      accountName: "",
      qrisStaticPayload: "",
      qrImageUrl: "",
      instructionText: "",
    };
    setField("platformDirectChannels", [...(form.platformDirectChannels || []), nextChannel]);
  };

  const updateDirectChannel = (channelId, patch) => {
    setField(
      "platformDirectChannels",
      (form.platformDirectChannels || []).map((ch) =>
        ch.id === channelId ? { ...ch, ...patch } : ch
      )
    );
  };

  const removeDirectChannel = (channelId) => {
    setField(
      "platformDirectChannels",
      (form.platformDirectChannels || []).filter((ch) => ch.id !== channelId)
    );
  };

  const testIpaymuMutation = useMutation({
    mutationFn: () => {
      const isProd = form.ipaymuEnvironment === "production";
      return testAdminIpaymuConnection({
        environment: form.ipaymuEnvironment,
        va: isProd ? form.ipaymuProductionVa : form.ipaymuSandboxVa,
        apiKey: isProd ? form.ipaymuProductionApiKey : form.ipaymuSandboxApiKey,
      });
    },
    onSuccess: (data) => {
      toast.success(
        t("storeSettings.providers.ipaymu.testSuccess", {
          count: Number(data?.channelCount || 0),
        })
      );
    },
    onError: (error) => {
      toast.error(
        error?.response?.data?.message ||
          error?.message ||
          t("storeSettings.providers.ipaymu.testFailed")
      );
    },
  });

  const setField = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  const toggleSecret = (key) => {
    setVisibleSecrets((current) => ({ ...current, [key]: !current[key] }));
  };

  const mutation = useMutation({
    mutationFn: (payload) => updateAdminStoreSettings(payload),
    onSuccess: (data) => {
      const raw = getStoreSettingsPayload(data);
      const normalized = normalizeStoreSettings(raw);
      setRawSettings(isPlainObject(raw) ? raw : {});
      setForm(normalized);
      setServerForm(normalized);
      setVisibleSecrets({});
      clearCachedStoreSettings();
      toast.success(t("storeSettings.toasts.updated"));
      queryClient.invalidateQueries({ queryKey: ["admin-store-settings"] });
      queryClient.invalidateQueries({ queryKey: ["store-settings", "public"], exact: false });
      queryClient.invalidateQueries({ queryKey: ["ipaymu-payment-channels"], exact: false });
      queryClient.invalidateQueries({ queryKey: ["direct-pay-channels"], exact: false });
    },
    onError: (error) => {
      toast.error(
        error?.response?.data?.message ||
          error?.message ||
          t("storeSettings.toasts.updateFailed")
      );
    },
  });

  const stripeSecretConfigured = hasConfiguredSecret(diagnostics, ["payments", "stripe"]);
  const stripeWebhookConfigured = hasConfiguredSecret(diagnostics, [
    "payments",
    "stripeWebhook",
  ]);
  const razorpaySecretConfigured = hasConfiguredSecret(diagnostics, [
    "payments",
    "razorpay",
  ]);
  const duitkuSandboxMerchantConfigured =
    diagnostics?.payments?.duitku?.sandboxMerchantCodeConfigured === true;
  const duitkuSandboxSecretConfigured =
    diagnostics?.payments?.duitku?.sandboxApiKeyConfigured === true;
  const duitkuProductionMerchantConfigured =
    diagnostics?.payments?.duitku?.productionMerchantCodeConfigured === true;
  const duitkuProductionSecretConfigured =
    diagnostics?.payments?.duitku?.productionApiKeyConfigured === true;
  const ipaymuSandboxVaConfigured =
    diagnostics?.payments?.ipaymu?.sandboxVaConfigured === true;
  const ipaymuSandboxSecretConfigured =
    diagnostics?.payments?.ipaymu?.sandboxApiKeyConfigured === true;
  const ipaymuProductionVaConfigured =
    diagnostics?.payments?.ipaymu?.productionVaConfigured === true;
  const ipaymuProductionSecretConfigured =
    diagnostics?.payments?.ipaymu?.productionApiKeyConfigured === true;
  const directBridgeKeyConfigured =
    diagnostics?.payments?.platformDirect?.bridgeApiKeyConfigured === true;
  const directBridgeSecretConfigured =
    diagnostics?.payments?.platformDirect?.bridgeWebhookSecretConfigured === true;
  const duitkuCredentialSource = text(diagnostics?.payments?.duitku?.credentialSource, "none");
  const ipaymuCredentialSource = text(diagnostics?.payments?.ipaymu?.credentialSource, "none");
  const directCredentialSource = text(
    diagnostics?.payments?.platformDirect?.credentialSource,
    "none"
  );
  const formatCredentialSourceNote = (source) => {
    if (source === "database") {
      return isIndonesian
        ? "Tersimpan permanen di Database MySQL (aman saat deploy/restart)."
        : "Persisted in MySQL Database (survives deploy/restart).";
    }
    if (source === "env") {
      return isIndonesian
        ? "Dimuat dari Environment Variable (.env) server — klik Simpan untuk menyalin permanen ke Database MySQL."
        : "Loaded from server Environment Variables (.env) — click Save to persist into MySQL Database.";
    }
    return isIndonesian
      ? "Belum ada kredensial tersimpan. Isi form lalu klik Simpan (atau atur di .env server agar tetap aman saat deploy)."
      : "No saved credentials yet. Fill the form and click Save (or mirror in server .env for deploy safety).";
  };

  const googleSecretConfigured = hasConfiguredSecret(diagnostics, ["socialLogin", "google"]);
  const githubSecretConfigured = hasConfiguredSecret(diagnostics, ["socialLogin", "github"]);
  const facebookSecretConfigured = hasConfiguredSecret(diagnostics, [
    "socialLogin",
    "facebook",
  ]);

  const stripeSecretMask = getSecretMask(diagnostics, ["payments", "stripe"]);
  const stripeWebhookMask = getSecretMask(diagnostics, ["payments", "stripeWebhook"]);
  const razorpaySecretMask = getSecretMask(diagnostics, ["payments", "razorpay"]);
  const duitkuSandboxMask = text(diagnostics?.payments?.duitku?.sandboxApiKeyMask, "");
  const duitkuProductionMask = text(diagnostics?.payments?.duitku?.productionApiKeyMask, "");
  const ipaymuSandboxMask = text(diagnostics?.payments?.ipaymu?.sandboxApiKeyMask, "");
  const ipaymuProductionMask = text(diagnostics?.payments?.ipaymu?.productionApiKeyMask, "");
  const directBridgeKeyMask = text(diagnostics?.payments?.platformDirect?.bridgeApiKeyMask, "");
  const directBridgeSecretMask = text(
    diagnostics?.payments?.platformDirect?.bridgeWebhookSecretMask,
    ""
  );
  const googleSecretMask = getSecretMask(diagnostics, ["socialLogin", "google"]);
  const githubSecretMask = getSecretMask(diagnostics, ["socialLogin", "github"]);
  const facebookSecretMask = getSecretMask(diagnostics, ["socialLogin", "facebook"]);

  const razorpayRuntimeSupported =
    diagnostics?.payments?.razorpay?.runtimeSupported === true;
  const googleRuntimeSupported =
    diagnostics?.socialLogin?.google?.runtimeSupported === true;
  const githubRuntimeSupported =
    diagnostics?.socialLogin?.github?.runtimeSupported === true;
  const facebookRuntimeSupported =
    diagnostics?.socialLogin?.facebook?.runtimeSupported === true;

  const resolveStatusBadge = ({
    enabled,
    missing,
    invalid = false,
    runtimeSupported = true,
  }) => {
    if (!enabled) {
      return { code: "DISABLED", label: t("storeSettings.statuses.disabled"), tone: "neutral" };
    }
    if (invalid) {
      return { code: "INVALID", label: t("storeSettings.statuses.invalid"), tone: "danger" };
    }
    if (missing) {
      return { code: "INCOMPLETE", label: t("storeSettings.statuses.missing"), tone: "warning" };
    }
    if (!runtimeSupported) {
      return {
        code: "CONFIGURED",
        label: t("storeSettings.statuses.configuredOnly"),
        tone: "info",
      };
    }
    return { code: "READY", label: t("storeSettings.statuses.ready"), tone: "success" };
  };

  const stripeInvalid =
    (Boolean(form.stripeKey) && !STRIPE_PUBLISHABLE_KEY_REGEX.test(form.stripeKey)) ||
    (Boolean(form.stripeSecret) && !STRIPE_SECRET_KEY_REGEX.test(form.stripeSecret)) ||
    (Boolean(form.stripeWebhookSecret) &&
      !STRIPE_WEBHOOK_SECRET_REGEX.test(form.stripeWebhookSecret));

  const stripeStatus = resolveStatusBadge({
    enabled: form.stripeEnabled,
    invalid: stripeInvalid,
    missing:
      !form.stripeKey ||
      (!form.stripeSecret && !stripeSecretConfigured) ||
      (!form.stripeWebhookSecret && !stripeWebhookConfigured),
    runtimeSupported: true,
  });

  const razorpayInvalid =
    Boolean(form.razorpayKeyId) && !RAZORPAY_KEY_ID_REGEX.test(form.razorpayKeyId);

  const razorpayStatus = resolveStatusBadge({
    enabled: form.razorpayEnabled,
    invalid: razorpayInvalid,
    missing: !form.razorpayKeyId || (!form.razorpayKeySecret && !razorpaySecretConfigured),
    runtimeSupported: razorpayRuntimeSupported,
  });

  const duitkuSandboxInvalid =
    (Boolean(form.duitkuSandboxMerchantCode) &&
      !DUITKU_ALNUM_REGEX.test(form.duitkuSandboxMerchantCode)) ||
    (Boolean(form.duitkuSandboxApiKey) && !DUITKU_ALNUM_REGEX.test(form.duitkuSandboxApiKey));

  const duitkuProductionInvalid =
    (Boolean(form.duitkuProductionMerchantCode) &&
      !DUITKU_ALNUM_REGEX.test(form.duitkuProductionMerchantCode)) ||
    (Boolean(form.duitkuProductionApiKey) &&
      !DUITKU_ALNUM_REGEX.test(form.duitkuProductionApiKey));

  const duitkuMissing =
    form.duitkuEnvironment === "sandbox"
      ? (!form.duitkuSandboxMerchantCode && !duitkuSandboxMerchantConfigured) ||
        (!form.duitkuSandboxApiKey && !duitkuSandboxSecretConfigured)
      : (!form.duitkuProductionMerchantCode && !duitkuProductionMerchantConfigured) ||
        (!form.duitkuProductionApiKey && !duitkuProductionSecretConfigured);

  const duitkuStandby =
    form.duitkuEnabled &&
    !duitkuMissing &&
    !(form.duitkuEnvironment === "sandbox" ? duitkuSandboxInvalid : duitkuProductionInvalid) &&
    form.gatewayRoutingMode === "SINGLE_PRIMARY" &&
    form.primaryGateway !== "DUITKU";

  const duitkuStatus = duitkuStandby
    ? { code: "STANDBY", label: t("storeSettings.statuses.standby"), tone: "info" }
    : resolveStatusBadge({
        enabled: form.duitkuEnabled,
        invalid:
          form.duitkuEnvironment === "sandbox" ? duitkuSandboxInvalid : duitkuProductionInvalid,
        missing: duitkuMissing,
        runtimeSupported: true,
      });

  const ipaymuSandboxInvalid =
    (Boolean(form.ipaymuSandboxVa) && !IPAYMU_VA_REGEX.test(form.ipaymuSandboxVa)) ||
    (Boolean(form.ipaymuSandboxApiKey) && !IPAYMU_API_KEY_REGEX.test(form.ipaymuSandboxApiKey));

  const ipaymuProductionInvalid =
    (Boolean(form.ipaymuProductionVa) && !IPAYMU_VA_REGEX.test(form.ipaymuProductionVa)) ||
    (Boolean(form.ipaymuProductionApiKey) &&
      !IPAYMU_API_KEY_REGEX.test(form.ipaymuProductionApiKey));

  const ipaymuMissing =
    form.ipaymuEnvironment === "sandbox"
      ? (!form.ipaymuSandboxVa && !ipaymuSandboxVaConfigured) ||
        (!form.ipaymuSandboxApiKey && !ipaymuSandboxSecretConfigured)
      : (!form.ipaymuProductionVa && !ipaymuProductionVaConfigured) ||
        (!form.ipaymuProductionApiKey && !ipaymuProductionSecretConfigured);

  const ipaymuStandby =
    form.ipaymuEnabled &&
    !ipaymuMissing &&
    !(form.ipaymuEnvironment === "sandbox" ? ipaymuSandboxInvalid : ipaymuProductionInvalid) &&
    form.gatewayRoutingMode === "SINGLE_PRIMARY" &&
    form.primaryGateway !== "IPAYMU";

  const ipaymuStatus = ipaymuStandby
    ? { code: "STANDBY", label: t("storeSettings.statuses.standby"), tone: "info" }
    : resolveStatusBadge({
        enabled: form.ipaymuEnabled,
        invalid:
          form.ipaymuEnvironment === "sandbox" ? ipaymuSandboxInvalid : ipaymuProductionInvalid,
        missing: ipaymuMissing,
        runtimeSupported: true,
      });

  const codStatus = resolveStatusBadge({
    enabled: form.cashOnDelivery,
    missing: false,
    runtimeSupported: true,
  });

  const directUsableChannels = (form.platformDirectChannels || []).filter((ch) => {
    if (!ch?.enabled) return false;
    if (ch.type === "QRIS") return Boolean(text(ch.qrisStaticPayload) || text(ch.qrImageUrl));
    return Boolean(text(ch.accountNumber) && text(ch.accountName));
  });
  const platformDirectMissing =
    directUsableChannels.length === 0 ||
    (form.platformDirectBridgeEnabled &&
      !form.platformDirectBridgeWebhookSecret &&
      !directBridgeSecretConfigured);
  const platformDirectStandby =
    form.platformDirectEnabled &&
    !platformDirectMissing &&
    form.gatewayRoutingMode === "SINGLE_PRIMARY" &&
    form.primaryGateway !== "PLATFORM_DIRECT";
  const platformDirectStatus = platformDirectStandby
    ? { code: "STANDBY", label: t("storeSettings.statuses.standby"), tone: "info" }
    : resolveStatusBadge({
        enabled: form.platformDirectEnabled,
        missing: platformDirectMissing,
        runtimeSupported: true,
      });

  const googleStatus = resolveStatusBadge({
    enabled: form.googleLogin,
    missing: !form.googleClientId || (!form.googleSecretKey && !googleSecretConfigured),
    runtimeSupported: googleRuntimeSupported,
  });

  const githubStatus = resolveStatusBadge({
    enabled: form.githubLogin,
    missing: !form.githubClientId || (!form.githubSecret && !githubSecretConfigured),
    runtimeSupported: githubRuntimeSupported,
  });

  const facebookStatus = resolveStatusBadge({
    enabled: form.facebookLogin,
    missing: !form.facebookAppId || (!form.facebookSecret && !facebookSecretConfigured),
    runtimeSupported: facebookRuntimeSupported,
  });

  const analyticsInvalid =
    Boolean(form.googleAnalyticKey) && !GOOGLE_ANALYTICS_KEY_REGEX.test(form.googleAnalyticKey);

  const analyticsStatus = resolveStatusBadge({
    enabled: form.googleAnalytics,
    invalid: analyticsInvalid,
    missing: !form.googleAnalyticKey,
    runtimeSupported: true,
  });

  const tawkInvalid =
    (Boolean(form.tawkPropertyId) && !TAWK_ID_REGEX.test(form.tawkPropertyId)) ||
    (Boolean(form.tawkWidgetId) && !TAWK_ID_REGEX.test(form.tawkWidgetId));

  const tawkStatus = resolveStatusBadge({
    enabled: form.tawkChat,
    invalid: tawkInvalid,
    missing: !form.tawkPropertyId || !form.tawkWidgetId,
    runtimeSupported: true,
  });

  const fatalIssues = useMemo(() => {
    const issues = [];
    if (form.stripeKey && !STRIPE_PUBLISHABLE_KEY_REGEX.test(form.stripeKey)) {
      issues.push(t("storeSettings.validation.stripeKeyInvalid"));
    }
    if (form.stripeSecret && !STRIPE_SECRET_KEY_REGEX.test(form.stripeSecret)) {
      issues.push(t("storeSettings.validation.stripeSecretInvalid"));
    }
    if (
      form.stripeWebhookSecret &&
      !STRIPE_WEBHOOK_SECRET_REGEX.test(form.stripeWebhookSecret)
    ) {
      issues.push(t("storeSettings.validation.stripeWebhookInvalid"));
    }
    if (form.razorpayKeyId && !RAZORPAY_KEY_ID_REGEX.test(form.razorpayKeyId)) {
      issues.push(t("storeSettings.validation.razorpayKeyInvalid"));
    }
    if (form.googleAnalyticKey && !GOOGLE_ANALYTICS_KEY_REGEX.test(form.googleAnalyticKey)) {
      issues.push(t("storeSettings.validation.gaKeyInvalid"));
    }
    if (duitkuSandboxInvalid && form.duitkuEnvironment === "sandbox") {
      issues.push(t("storeSettings.validation.duitkuSandboxInvalid"));
    }
    if (duitkuProductionInvalid && form.duitkuEnvironment === "production") {
      issues.push(t("storeSettings.validation.duitkuProductionInvalid"));
    }
    if (ipaymuSandboxInvalid && form.ipaymuEnvironment === "sandbox") {
      issues.push(t("storeSettings.validation.ipaymuSandboxInvalid"));
    }
    if (ipaymuProductionInvalid && form.ipaymuEnvironment === "production") {
      issues.push(t("storeSettings.validation.ipaymuProductionInvalid"));
    }
    if (tawkInvalid) {
      issues.push(t("storeSettings.validation.tawkInvalid"));
    }
    return issues;
  }, [
    duitkuProductionInvalid,
    duitkuSandboxInvalid,
    form.duitkuEnvironment,
    form.googleAnalyticKey,
    form.ipaymuEnvironment,
    form.razorpayKeyId,
    form.stripeKey,
    form.stripeSecret,
    form.stripeWebhookSecret,
    ipaymuProductionInvalid,
    ipaymuSandboxInvalid,
    t,
    tawkInvalid,
  ]);

  const missingWarnings = useMemo(() => {
    const warnings = [];
    if (duitkuStatus.code === "INCOMPLETE") {
      warnings.push(
        t("storeSettings.validation.missingWhenEnabled", {
          provider: t("storeSettings.providers.duitku.title"),
        })
      );
    }
    if (ipaymuStatus.code === "INCOMPLETE") {
      warnings.push(
        t("storeSettings.validation.missingWhenEnabled", {
          provider: t("storeSettings.providers.ipaymu.title"),
        })
      );
    }
    if (platformDirectStatus.code === "INCOMPLETE") {
      warnings.push(
        t("storeSettings.validation.missingWhenEnabled", {
          provider: t("storeSettings.providers.platformDirect.title"),
        })
      );
    }
    if (stripeStatus.code === "INCOMPLETE") {
      warnings.push(
        t("storeSettings.validation.missingWhenEnabled", {
          provider: t("storeSettings.providers.stripe.title"),
        })
      );
    }
    if (razorpayStatus.code === "INCOMPLETE") {
      warnings.push(
        t("storeSettings.validation.missingWhenEnabled", {
          provider: t("storeSettings.providers.razorpay.title"),
        })
      );
    }
    if (analyticsStatus.code === "INCOMPLETE") {
      warnings.push(
        t("storeSettings.validation.missingWhenEnabled", {
          provider: t("storeSettings.integrationsSection.ga.title"),
        })
      );
    }
    if (tawkStatus.code === "INCOMPLETE") {
      warnings.push(
        t("storeSettings.validation.missingWhenEnabled", {
          provider: t("storeSettings.integrationsSection.tawk.title"),
        })
      );
    }
    if (googleStatus.code === "INCOMPLETE") {
      warnings.push(
        t("storeSettings.validation.missingWhenEnabled", {
          provider: t("storeSettings.socialSection.google.title"),
        })
      );
    }
    if (githubStatus.code === "INCOMPLETE") {
      warnings.push(
        t("storeSettings.validation.missingWhenEnabled", {
          provider: t("storeSettings.socialSection.github.title"),
        })
      );
    }
    if (facebookStatus.code === "INCOMPLETE") {
      warnings.push(
        t("storeSettings.validation.missingWhenEnabled", {
          provider: t("storeSettings.socialSection.facebook.title"),
        })
      );
    }
    return warnings;
  }, [
    analyticsStatus.code,
    duitkuStatus.code,
    facebookStatus.code,
    githubStatus.code,
    googleStatus.code,
    ipaymuStatus.code,
    platformDirectStatus.code,
    razorpayStatus.code,
    stripeStatus.code,
    t,
    tawkStatus.code,
  ]);

  const allWarnings = [...fatalIssues, ...missingWarnings];

  // Count checkout methods actually active & exposed on Checkout v2
  const duitkuCheckoutReady = form.duitkuEnabled && duitkuStatus.code === "READY";
  const ipaymuCheckoutReady = form.ipaymuEnabled && ipaymuStatus.code === "READY";
  const platformDirectCheckoutReady =
    form.platformDirectEnabled && platformDirectStatus.code === "READY";
  const checkoutActive = [
    platformDirectCheckoutReady,
    duitkuCheckoutReady,
    ipaymuCheckoutReady,
  ].filter(Boolean).length;

  const selectedPrimaryNotReadyWarning = useMemo(() => {
    if (form.gatewayRoutingMode !== "SINGLE_PRIMARY") return "";
    const statusByGateway = {
      PLATFORM_DIRECT: {
        status: platformDirectStatus,
        label: t("storeSettings.paymentsSection.routing.primaryDirect"),
      },
      DUITKU: {
        status: duitkuStatus,
        label: t("storeSettings.paymentsSection.routing.primaryDuitku"),
      },
      IPAYMU: {
        status: ipaymuStatus,
        label: t("storeSettings.paymentsSection.routing.primaryIpaymu"),
      },
    };
    const selected = statusByGateway[form.primaryGateway] || statusByGateway.PLATFORM_DIRECT;
    if (!selected || selected.status.code === "READY") return "";
    return isIndonesian
      ? `Metode Utama (${selected.label}) saat ini berstatus ${selected.status.label}. Mode Eksklusif 1 Metode Utama tidak akan menampilkan metode otomatis di halaman /checkout sampai metode ini Diaktifkan dan kredensialnya lengkap.`
      : `Selected Primary Method (${selected.label}) is currently ${selected.status.label}. Exclusive 1 Primary Mode will hide automatic payment rails on /checkout until this method is Enabled with complete credentials.`;
  }, [
    duitkuStatus,
    form.gatewayRoutingMode,
    form.primaryGateway,
    ipaymuStatus,
    isIndonesian,
    platformDirectStatus,
    t,
  ]);

  const paymentStatuses = [
    platformDirectStatus,
    duitkuStatus,
    ipaymuStatus,
    codStatus,
    stripeStatus,
    razorpayStatus,
  ];
  const enabledPayments = [
    form.platformDirectEnabled,
    form.duitkuEnabled,
    form.ipaymuEnabled,
    form.cashOnDelivery,
    form.stripeEnabled,
    form.razorpayEnabled,
  ].filter(Boolean).length;
  const readyPayments = paymentStatuses.filter(
    (status) => status.code === "READY" || status.code === "STANDBY"
  ).length;

  const enabledIntegrations = [form.googleAnalytics, form.tawkChat].filter(Boolean).length;
  const readyIntegrations = [analyticsStatus, tawkStatus].filter(
    (status) => status.code === "READY"
  ).length;

  const submitSettings = (event) => {
    event.preventDefault();
    if (fatalIssues.length > 0) {
      toast.error(t("storeSettings.validation.fixBeforeSave"));
      return;
    }
    mutation.mutate({ storeSettings: buildUpdatePayload(rawSettings, form) });
  };

  const resetForm = () => {
    setForm(serverForm);
    setVisibleSecrets({});
    toast.success(t("storeSettings.toasts.reset"));
  };

  if (settingsQuery.isLoading) {
    return <LoadingState label={t("storeSettings.states.loading")} />;
  }

  if (settingsQuery.isError) {
    return (
      <ErrorState
        title={t("storeSettings.states.errorTitle")}
        message={
          settingsQuery.error?.response?.data?.message ||
          settingsQuery.error?.message ||
          t("storeSettings.states.errorFallback")
        }
        retryLabel={t("storeSettings.buttons.retry")}
        onRetry={() => settingsQuery.refetch()}
      />
    );
  }

  const yesLabel = t("storeSettings.buttons.yes");
  const noLabel = t("storeSettings.buttons.no");
  const toggleAriaLabel = t("storeSettings.buttons.toggleSecret");
  const copyLabel = t("storeSettings.buttons.copy");
  const copiedLabel = t("storeSettings.buttons.copied");
  const tawkPreviewUrl =
    form.tawkPropertyId && form.tawkWidgetId
      ? `https://embed.tawk.to/${form.tawkPropertyId}/${form.tawkWidgetId}`
      : "";

  const showPayments = activeTab === "all" || activeTab === "payments";
  const showSocial = activeTab === "all" || activeTab === "social";
  const showIntegrations = activeTab === "all" || activeTab === "integrations";

  return (
    <form className="store-settings-2026" onSubmit={submitSettings}>
      <section className="store-settings-hero">
        <div className="store-settings-hero__copy">
          <div className="store-settings-hero__top">
            <span className="store-settings-eyebrow">{t("storeSettings.eyebrow")}</span>
            <span
              className={`store-settings-sync-pill ${
                isDirty ? "store-settings-sync-pill--dirty" : "store-settings-sync-pill--clean"
              }`}
            >
              {isDirty ? t("storeSettings.dirtyBadge") : t("storeSettings.cleanBadge")}
            </span>
          </div>
          <h1>{t("storeSettings.title")}</h1>
          <p>{t("storeSettings.subtitle")}</p>
        </div>
        <button
          type="submit"
          className="store-settings-primary"
          disabled={mutation.isPending || (!isDirty && fatalIssues.length === 0)}
        >
          <Save size={16} aria-hidden="true" />
          {mutation.isPending
            ? t("storeSettings.buttons.updating")
            : t("storeSettings.buttons.update")}
        </button>
      </section>

      <section className="store-settings-kpis" aria-label={t("storeSettings.title")}>
        <KpiCard
          icon={CheckCircle2}
          title={t("storeSettings.kpis.checkoutTitle")}
          value={checkoutActive}
          helper={
            checkoutActive > 0
              ? t("storeSettings.kpis.checkoutHelper", { count: checkoutActive })
              : t("storeSettings.kpis.checkoutNoneHelper")
          }
          tone={checkoutActive > 0 ? "green" : "amber"}
        />
        <KpiCard
          icon={CreditCard}
          title={t("storeSettings.kpis.paymentsTitle")}
          value={t("storeSettings.kpis.paymentsValue", {
            ready: readyPayments,
            enabled: enabledPayments,
          })}
          helper={
            enabledPayments > 0
              ? t("storeSettings.kpis.paymentsHelper", {
                  ready: readyPayments,
                  enabled: enabledPayments,
                })
              : t("storeSettings.kpis.paymentsNoneHelper")
          }
          tone={enabledPayments > 0 && readyPayments === enabledPayments ? "green" : "amber"}
        />
        <KpiCard
          icon={BarChart3}
          title={t("storeSettings.kpis.integrationsTitle")}
          value={t("storeSettings.kpis.integrationsValue", {
            ready: readyIntegrations,
            total: 2,
          })}
          helper={t("storeSettings.kpis.integrationsHelper", {
            enabled: enabledIntegrations,
            ready: readyIntegrations,
          })}
          tone="blue"
        />
        <KpiCard
          icon={ShieldAlert}
          title={t("storeSettings.kpis.issuesTitle")}
          value={allWarnings.length}
          helper={
            allWarnings.length > 0
              ? t("storeSettings.kpis.issuesHelperNeedsAttention")
              : t("storeSettings.kpis.issuesHelperClear")
          }
          tone={fatalIssues.length > 0 ? "red" : allWarnings.length > 0 ? "amber" : "green"}
        />
      </section>

      <nav className="store-settings-tabs" aria-label="Store settings categories">
        <button
          type="button"
          className={activeTab === "all" ? "is-active" : ""}
          onClick={() => setActiveTab("all")}
        >
          <Layers size={15} aria-hidden="true" />
          <span>{t("storeSettings.tabs.all")}</span>
        </button>
        <button
          type="button"
          className={activeTab === "payments" ? "is-active" : ""}
          onClick={() => setActiveTab("payments")}
        >
          <CreditCard size={15} aria-hidden="true" />
          <span>{t("storeSettings.tabs.payments")}</span>
        </button>
        <button
          type="button"
          className={activeTab === "social" ? "is-active" : ""}
          onClick={() => setActiveTab("social")}
        >
          <Users size={15} aria-hidden="true" />
          <span>{t("storeSettings.tabs.social")}</span>
        </button>
        <button
          type="button"
          className={activeTab === "integrations" ? "is-active" : ""}
          onClick={() => setActiveTab("integrations")}
        >
          <MessageSquare size={15} aria-hidden="true" />
          <span>{t("storeSettings.tabs.integrations")}</span>
        </button>
      </nav>

      {allWarnings.length > 0 ? (
        <section
          className={`store-settings-validation ${
            fatalIssues.length > 0 ? "" : "store-settings-validation--warning"
          }`}
        >
          <AlertTriangle size={22} aria-hidden="true" />
          <div>
            <h2>{t("storeSettings.validation.title", { count: allWarnings.length })}</h2>
            <ul>
              {allWarnings.map((issue) => (
                <li key={issue}>{issue}</li>
              ))}
            </ul>
          </div>
        </section>
      ) : null}

      {showPayments ? (
        <Panel
          title={t("storeSettings.paymentsSection.title")}
          subtitle={t("storeSettings.paymentsSection.subtitle")}
          className="store-settings-panel--wide"
        >
          <div className="store-settings-availability">
            <strong>{t("storeSettings.paymentsSection.availabilityLabel")}</strong>
            <StatusBadge
              status={{
                label: t("storeSettings.statuses.activeCount", { count: checkoutActive }),
                tone: checkoutActive > 0 ? "success" : "warning",
              }}
            />
          </div>

          <div className="store-settings-payment-grid">
            <div className="store-settings-stack">
              <div className="store-settings-group-label">
                {t("storeSettings.paymentsSection.primaryGroupTitle")}
              </div>

              <Panel
                title={t("storeSettings.paymentsSection.routing.title")}
                subtitle={t("storeSettings.paymentsSection.routing.desc")}
                className="store-settings-routing-panel"
              >
                <div className="store-settings-field">
                  <span className="store-settings-field__head">
                    <label>{t("storeSettings.paymentsSection.routing.modeLabel")}</label>
                  </span>
                  <select
                    className="store-settings-select"
                    value={form.gatewayRoutingMode}
                    onChange={(event) => setField("gatewayRoutingMode", event.target.value)}
                  >
                    <option value="SINGLE_PRIMARY">
                      {t("storeSettings.paymentsSection.routing.modeSingle")}
                    </option>
                    <option value="MULTI_GATEWAY_CHOICE">
                      {t("storeSettings.paymentsSection.routing.modeMulti")}
                    </option>
                  </select>
                  <small className="store-settings-field__hint">
                    {form.gatewayRoutingMode === "SINGLE_PRIMARY"
                      ? t("storeSettings.paymentsSection.routing.modeSingleHint")
                      : t("storeSettings.paymentsSection.routing.modeMultiHint")}
                  </small>
                </div>

                <div className="store-settings-field">
                  <span className="store-settings-field__head">
                    <label>{t("storeSettings.paymentsSection.routing.primaryLabel")}</label>
                  </span>
                  <div className="store-settings-toggle store-settings-toggle--3" role="group" aria-label="Primary Gateway">
                    <button
                      type="button"
                      className={form.primaryGateway === "PLATFORM_DIRECT" ? "is-active" : ""}
                      onClick={() => setField("primaryGateway", "PLATFORM_DIRECT")}
                    >
                      {t("storeSettings.paymentsSection.routing.primaryDirect")}
                    </button>
                    <button
                      type="button"
                      className={form.primaryGateway === "DUITKU" ? "is-active" : ""}
                      onClick={() => setField("primaryGateway", "DUITKU")}
                    >
                      {t("storeSettings.paymentsSection.routing.primaryDuitku")}
                    </button>
                    <button
                      type="button"
                      className={form.primaryGateway === "IPAYMU" ? "is-active" : ""}
                      onClick={() => setField("primaryGateway", "IPAYMU")}
                    >
                      {t("storeSettings.paymentsSection.routing.primaryIpaymu")}
                    </button>
                  </div>
                </div>
                {selectedPrimaryNotReadyWarning ? (
                  <RuntimeNote tone="warning">{selectedPrimaryNotReadyWarning}</RuntimeNote>
                ) : null}
              </Panel>

              <Panel
                title={t("storeSettings.providers.duitku.title")}
                subtitle={t("storeSettings.providers.duitku.desc")}
                badge={duitkuStatus}
              >
                <Toggle
                  value={form.duitkuEnabled}
                  yesLabel={yesLabel}
                  noLabel={noLabel}
                  onChange={(value) => {
                    setField("duitkuEnabled", value);
                    if (
                      value &&
                      form.gatewayRoutingMode === "SINGLE_PRIMARY" &&
                      !form.ipaymuEnabled &&
                      !form.platformDirectEnabled
                    ) {
                      setField("primaryGateway", "DUITKU");
                    }
                  }}
                />

                <div className="store-settings-field">
                  <span className="store-settings-field__head">
                    <label>{t("storeSettings.providers.duitku.environmentLabel")}</label>
                  </span>
                  <select
                    className="store-settings-select"
                    value={form.duitkuEnvironment}
                    onChange={(event) => setField("duitkuEnvironment", event.target.value)}
                  >
                    <option value="sandbox">
                      {t("storeSettings.providers.duitku.envSandbox")}
                    </option>
                    <option value="production">
                      {t("storeSettings.providers.duitku.envProduction")}
                    </option>
                  </select>
                </div>

                {form.duitkuEnvironment === "sandbox" ? (
                  <>
                    <TextField
                      label={t("storeSettings.providers.duitku.sandboxMerchantLabel")}
                      value={form.duitkuSandboxMerchantCode}
                      placeholder={t("storeSettings.providers.duitku.sandboxMerchantPlaceholder")}
                      onChange={(value) => setField("duitkuSandboxMerchantCode", value)}
                    />
                    <SecretField
                      label={t("storeSettings.providers.duitku.sandboxApiKeyLabel")}
                      value={form.duitkuSandboxApiKey}
                      placeholder={
                        duitkuSandboxSecretConfigured
                          ? t("storeSettings.providers.duitku.savedKeyPlaceholder")
                          : t("storeSettings.providers.duitku.sandboxApiKeyPlaceholder")
                      }
                      visible={visibleSecrets.duitkuSandbox}
                      onToggle={() => toggleSecret("duitkuSandbox")}
                      onChange={(value) => setField("duitkuSandboxApiKey", value)}
                      savedMask={duitkuSandboxSecretConfigured ? duitkuSandboxMask : ""}
                      savedMaskLabel={t("storeSettings.secretSavedMask", {
                        mask: duitkuSandboxMask,
                      })}
                      hint={
                        duitkuSandboxSecretConfigured ? t("storeSettings.secretSavedHint") : ""
                      }
                      toggleAriaLabel={toggleAriaLabel}
                    />
                  </>
                ) : (
                  <>
                    <TextField
                      label={t("storeSettings.providers.duitku.productionMerchantLabel")}
                      value={form.duitkuProductionMerchantCode}
                      placeholder={t(
                        "storeSettings.providers.duitku.productionMerchantPlaceholder"
                      )}
                      onChange={(value) => setField("duitkuProductionMerchantCode", value)}
                    />
                    <SecretField
                      label={t("storeSettings.providers.duitku.productionApiKeyLabel")}
                      value={form.duitkuProductionApiKey}
                      placeholder={
                        duitkuProductionSecretConfigured
                          ? t("storeSettings.providers.duitku.savedKeyPlaceholder")
                          : t("storeSettings.providers.duitku.productionApiKeyPlaceholder")
                      }
                      visible={visibleSecrets.duitkuProduction}
                      onToggle={() => toggleSecret("duitkuProduction")}
                      onChange={(value) => setField("duitkuProductionApiKey", value)}
                      savedMask={duitkuProductionSecretConfigured ? duitkuProductionMask : ""}
                      savedMaskLabel={t("storeSettings.secretSavedMask", {
                        mask: duitkuProductionMask,
                      })}
                      hint={
                        duitkuProductionSecretConfigured ? t("storeSettings.secretSavedHint") : ""
                      }
                      toggleAriaLabel={toggleAriaLabel}
                    />
                  </>
                )}

                <CopyEndpointBox
                  label={t("storeSettings.copyHelper.duitkuCallbackLabel")}
                  url={duitkuCallbackUrl}
                  copyLabel={copyLabel}
                  copiedLabel={copiedLabel}
                  onCopied={() => toast.success(t("storeSettings.toasts.copied"))}
                  onCopyFailed={() => toast.error(t("storeSettings.toasts.copyFailed"))}
                />
                <RuntimeNote
                  tone={
                    !form.duitkuEnabled ? "info" : duitkuStandby ? "info" : "success"
                  }
                >
                  {!form.duitkuEnabled
                    ? formatCredentialSourceNote(duitkuCredentialSource)
                    : duitkuStandby
                      ? `${t("storeSettings.runtimeNotes.standbyCheckout")} (${formatCredentialSourceNote(duitkuCredentialSource)})`
                      : `${t("storeSettings.runtimeNotes.liveCheckout")} (${formatCredentialSourceNote(duitkuCredentialSource)})`}
                </RuntimeNote>
              </Panel>

              <Panel
                title={t("storeSettings.providers.ipaymu.title")}
                subtitle={t("storeSettings.providers.ipaymu.desc")}
                badge={ipaymuStatus}
              >
                <Toggle
                  value={form.ipaymuEnabled}
                  yesLabel={yesLabel}
                  noLabel={noLabel}
                  onChange={(value) => {
                    setField("ipaymuEnabled", value);
                    if (
                      value &&
                      form.gatewayRoutingMode === "SINGLE_PRIMARY" &&
                      !form.duitkuEnabled &&
                      !form.platformDirectEnabled
                    ) {
                      setField("primaryGateway", "IPAYMU");
                    }
                  }}
                />

                <div className="store-settings-field">
                  <span className="store-settings-field__head">
                    <label>{t("storeSettings.providers.ipaymu.environmentLabel")}</label>
                  </span>
                  <select
                    className="store-settings-select"
                    value={form.ipaymuEnvironment}
                    onChange={(event) => setField("ipaymuEnvironment", event.target.value)}
                  >
                    <option value="sandbox">
                      {t("storeSettings.providers.ipaymu.envSandbox")}
                    </option>
                    <option value="production">
                      {t("storeSettings.providers.ipaymu.envProduction")}
                    </option>
                  </select>
                </div>

                <div className="store-settings-field">
                  <span className="store-settings-field__head">
                    <label>{t("storeSettings.providers.ipaymu.checkoutModeLabel")}</label>
                  </span>
                  <select
                    className="store-settings-select"
                    value={form.ipaymuCheckoutMode}
                    onChange={(event) => setField("ipaymuCheckoutMode", event.target.value)}
                  >
                    <option value="channel_select">
                      {t("storeSettings.providers.ipaymu.checkoutModeChannelSelect")}
                    </option>
                    <option value="hosted_redirect">
                      {t("storeSettings.providers.ipaymu.checkoutModeHostedRedirect")}
                    </option>
                  </select>
                </div>

                {form.ipaymuEnvironment === "sandbox" ? (
                  <>
                    <TextField
                      label={t("storeSettings.providers.ipaymu.sandboxVaLabel")}
                      value={form.ipaymuSandboxVa}
                      placeholder={t("storeSettings.providers.ipaymu.sandboxVaPlaceholder")}
                      onChange={(value) => setField("ipaymuSandboxVa", value)}
                    />
                    <SecretField
                      label={t("storeSettings.providers.ipaymu.sandboxApiKeyLabel")}
                      value={form.ipaymuSandboxApiKey}
                      placeholder={
                        ipaymuSandboxSecretConfigured
                          ? t("storeSettings.providers.ipaymu.savedKeyPlaceholder")
                          : t("storeSettings.providers.ipaymu.sandboxApiKeyPlaceholder")
                      }
                      visible={visibleSecrets.ipaymuSandbox}
                      onToggle={() => toggleSecret("ipaymuSandbox")}
                      onChange={(value) => setField("ipaymuSandboxApiKey", value)}
                      savedMask={ipaymuSandboxSecretConfigured ? ipaymuSandboxMask : ""}
                      savedMaskLabel={t("storeSettings.secretSavedMask", {
                        mask: ipaymuSandboxMask,
                      })}
                      hint={
                        ipaymuSandboxSecretConfigured ? t("storeSettings.secretSavedHint") : ""
                      }
                      toggleAriaLabel={toggleAriaLabel}
                    />
                  </>
                ) : (
                  <>
                    <TextField
                      label={t("storeSettings.providers.ipaymu.productionVaLabel")}
                      value={form.ipaymuProductionVa}
                      placeholder={t("storeSettings.providers.ipaymu.productionVaPlaceholder")}
                      onChange={(value) => setField("ipaymuProductionVa", value)}
                    />
                    <SecretField
                      label={t("storeSettings.providers.ipaymu.productionApiKeyLabel")}
                      value={form.ipaymuProductionApiKey}
                      placeholder={
                        ipaymuProductionSecretConfigured
                          ? t("storeSettings.providers.ipaymu.savedKeyPlaceholder")
                          : t("storeSettings.providers.ipaymu.productionApiKeyPlaceholder")
                      }
                      visible={visibleSecrets.ipaymuProduction}
                      onToggle={() => toggleSecret("ipaymuProduction")}
                      onChange={(value) => setField("ipaymuProductionApiKey", value)}
                      savedMask={ipaymuProductionSecretConfigured ? ipaymuProductionMask : ""}
                      savedMaskLabel={t("storeSettings.secretSavedMask", {
                        mask: ipaymuProductionMask,
                      })}
                      hint={
                        ipaymuProductionSecretConfigured ? t("storeSettings.secretSavedHint") : ""
                      }
                      toggleAriaLabel={toggleAriaLabel}
                    />
                  </>
                )}

                <div className="store-settings-action-row">
                  <button
                    type="button"
                    className="store-settings-secondary store-settings-test-btn"
                    disabled={testIpaymuMutation.isPending}
                    onClick={() => testIpaymuMutation.mutate()}
                  >
                    <Wifi size={15} aria-hidden="true" />
                    <span>
                      {testIpaymuMutation.isPending
                        ? t("storeSettings.providers.ipaymu.testingConnection")
                        : t("storeSettings.providers.ipaymu.testConnection")}
                    </span>
                  </button>
                </div>

                <CopyEndpointBox
                  label={t("storeSettings.copyHelper.ipaymuCallbackLabel")}
                  url={ipaymuCallbackUrl}
                  copyLabel={copyLabel}
                  copiedLabel={copiedLabel}
                  onCopied={() => toast.success(t("storeSettings.toasts.copied"))}
                  onCopyFailed={() => toast.error(t("storeSettings.toasts.copyFailed"))}
                />
                <RuntimeNote
                  tone={
                    !form.ipaymuEnabled ? "info" : ipaymuStandby ? "info" : "success"
                  }
                >
                  {!form.ipaymuEnabled
                    ? formatCredentialSourceNote(ipaymuCredentialSource)
                    : ipaymuStandby
                      ? `${t("storeSettings.runtimeNotes.standbyCheckout")} (${formatCredentialSourceNote(ipaymuCredentialSource)})`
                      : `${t("storeSettings.runtimeNotes.liveCheckout")} (${formatCredentialSourceNote(ipaymuCredentialSource)})`}
                </RuntimeNote>
                {form.ipaymuEnvironment === "production" ? (
                  <RuntimeNote tone="warning">
                    {t("storeSettings.runtimeNotes.ipaymuDomainHint")}
                  </RuntimeNote>
                ) : (
                  <div className="store-settings-bridge-wizard">
                    <div className="store-settings-bridge-wizard__head">
                      <strong>
                        {isIndonesian
                          ? "Panduan Simulasi Callback Sandbox iPaymu"
                          : "iPaymu Sandbox Callback Simulation Guide"}
                      </strong>
                      <small>
                        {isIndonesian
                          ? "URL Callback di atas sudah otomatis dikirim per transaksi. Jangan tempel URL Callback di kolom Transaction ID simulator."
                          : "The Callback URL above is sent automatically per transaction. Do not paste the Callback URL into the simulator's Transaction ID field."}
                      </small>
                    </div>
                    <div className="store-settings-bridge-tab-body">
                      <ol className="store-settings-bridge-steps">
                        {isIndonesian ? (
                          <>
                            <li>
                              Buat 1 pesanan uji coba lewat halaman <strong>/checkout</strong> menggunakan{" "}
                              <strong>iPaymu</strong>, lalu pilih channel bayar (mis. VA/QRIS) di halaman Sandbox iPaymu.
                            </li>
                            <li>
                              Catat <strong>Merchant Ref ID</strong> (Nomor Order TP Preneurs),{" "}
                              <strong>Session ID</strong>, atau <strong>iPaymu Transaction ID</strong> dari transaksi tersebut.
                            </li>
                            <li>
                              Buka simulator di bawah, pilih <strong>Flag</strong> yang sesuai (mis.{" "}
                              <code>Merchant Ref ID</code>), masukkan ID transaksi, pilih status{" "}
                              <strong>Success</strong>, lalu klik <strong>SUBMIT</strong> hingga muncul{" "}
                              <code>Response Code: 200</code> (pesanan otomatis <strong>Lunas</strong>).
                            </li>
                          </>
                        ) : (
                          <>
                            <li>
                              Create 1 test order from <strong>/checkout</strong> using{" "}
                              <strong>iPaymu</strong>, then pick a payment channel (e.g. VA/QRIS) on the iPaymu Sandbox page.
                            </li>
                            <li>
                              Copy the order&apos;s <strong>Merchant Ref ID</strong> (TP Preneurs Order Number),{" "}
                              <strong>Session ID</strong>, or <strong>iPaymu Transaction ID</strong>.
                            </li>
                            <li>
                              Open the simulator below, select the matching <strong>Flag</strong> (e.g.{" "}
                              <code>Merchant Ref ID</code>), enter the transaction ID, set status to{" "}
                              <strong>Success</strong>, and click <strong>SUBMIT</strong> (<code>Response Code: 200</code> marks the order <strong>Paid</strong>).
                            </li>
                          </>
                        )}
                      </ol>
                      <div className="store-settings-action-row">
                        <a
                          href="https://sandbox.ipaymu.com/send-notify"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="store-settings-secondary store-settings-test-btn"
                          style={{ textDecoration: "none" }}
                        >
                          <ExternalLink size={14} aria-hidden="true" />
                          <span>
                            {isIndonesian
                              ? "Buka Simulator Notify Sandbox iPaymu"
                              : "Open iPaymu Sandbox Notify Simulator"}
                          </span>
                        </a>
                      </div>
                    </div>
                  </div>
                )}
              </Panel>

              <Panel
                title={t("storeSettings.providers.platformDirect.title")}
                subtitle={t("storeSettings.providers.platformDirect.desc")}
                badge={platformDirectStatus}
              >
                <Toggle
                  value={form.platformDirectEnabled}
                  yesLabel={yesLabel}
                  noLabel={noLabel}
                  onChange={(value) => {
                    setField("platformDirectEnabled", value);
                    if (
                      value &&
                      form.gatewayRoutingMode === "SINGLE_PRIMARY" &&
                      !form.duitkuEnabled &&
                      !form.ipaymuEnabled
                    ) {
                      setField("primaryGateway", "PLATFORM_DIRECT");
                    }
                  }}
                />

                <div className="store-settings-direct-grid">
                  <div className="store-settings-field">
                    <span className="store-settings-field__head">
                      <label>{t("storeSettings.providers.platformDirect.uniqueCodeLabel")}</label>
                    </span>
                    <Toggle
                      value={form.platformDirectUniqueCodeEnabled}
                      yesLabel={yesLabel}
                      noLabel={noLabel}
                      onChange={(value) => setField("platformDirectUniqueCodeEnabled", value)}
                    />
                    <small className="store-settings-field__hint">
                      {t("storeSettings.providers.platformDirect.uniqueCodeHint")}
                    </small>
                  </div>

                  <div className="store-settings-two-fields">
                    <TextField
                      label={t("storeSettings.providers.platformDirect.uniqueMinLabel")}
                      value={String(form.platformDirectUniqueCodeMin)}
                      disabled={!form.platformDirectUniqueCodeEnabled}
                      onChange={(v) =>
                        setField("platformDirectUniqueCodeMin", Number(v.replace(/\D/g, "")) || 1)
                      }
                    />
                    <TextField
                      label={t("storeSettings.providers.platformDirect.uniqueMaxLabel")}
                      value={String(form.platformDirectUniqueCodeMax)}
                      disabled={!form.platformDirectUniqueCodeEnabled}
                      onChange={(v) =>
                        setField("platformDirectUniqueCodeMax", Number(v.replace(/\D/g, "")) || 999)
                      }
                    />
                  </div>

                  <div className="store-settings-two-fields">
                    <TextField
                      label={t("storeSettings.providers.platformDirect.expiryLabel")}
                      value={String(form.platformDirectExpiryMinutes)}
                      onChange={(v) =>
                        setField("platformDirectExpiryMinutes", Number(v.replace(/\D/g, "")) || 60)
                      }
                    />
                    <div className="store-settings-field">
                      <span className="store-settings-field__head">
                        <label>{t("storeSettings.providers.platformDirect.fallbackLabel")}</label>
                      </span>
                      <Toggle
                        value={form.platformDirectAllowManualProofFallback}
                        yesLabel={yesLabel}
                        noLabel={noLabel}
                        onChange={(value) =>
                          setField("platformDirectAllowManualProofFallback", value)
                        }
                      />
                    </div>
                  </div>
                </div>

                {/* Receiving Channels Manager */}
                <div className="store-settings-direct-section">
                  <div className="store-settings-direct-section__head">
                    <strong>{t("storeSettings.providers.platformDirect.channelsTitle")}</strong>
                    <div className="store-settings-action-row">
                      <button
                        type="button"
                        className="store-settings-secondary store-settings-test-btn"
                        onClick={() => addDirectChannel("QRIS")}
                      >
                        <QrCode size={14} aria-hidden="true" />
                        <span>{t("storeSettings.providers.platformDirect.addQris")}</span>
                      </button>
                      <button
                        type="button"
                        className="store-settings-secondary store-settings-test-btn"
                        onClick={() => addDirectChannel("BANK")}
                      >
                        <Plus size={14} aria-hidden="true" />
                        <span>{t("storeSettings.providers.platformDirect.addBank")}</span>
                      </button>
                      <button
                        type="button"
                        className="store-settings-secondary store-settings-test-btn"
                        onClick={() => addDirectChannel("EWALLET")}
                      >
                        <Plus size={14} aria-hidden="true" />
                        <span>{t("storeSettings.providers.platformDirect.addEwallet")}</span>
                      </button>
                    </div>
                  </div>

                  {(form.platformDirectChannels || []).length === 0 ? (
                    <RuntimeNote tone="warning">
                      {t("storeSettings.providers.platformDirect.emptyChannels")}
                    </RuntimeNote>
                  ) : (
                    <div className="store-settings-direct-channel-list">
                      {(form.platformDirectChannels || []).map((ch) => (
                        <div key={ch.id} className="store-settings-direct-channel-card">
                          <div className="store-settings-direct-channel-card__top">
                            <span className="store-settings-badge store-settings-badge--info">
                              {ch.type}
                            </span>
                            <div className="store-settings-action-row">
                              <Toggle
                                value={ch.enabled}
                                yesLabel={yesLabel}
                                noLabel={noLabel}
                                onChange={(val) => updateDirectChannel(ch.id, { enabled: val })}
                              />
                              <button
                                type="button"
                                className="store-settings-icon-danger"
                                onClick={() => removeDirectChannel(ch.id)}
                                aria-label="Remove channel"
                              >
                                <Trash2 size={15} />
                              </button>
                            </div>
                          </div>

                          <div className="store-settings-two-fields">
                            <TextField
                              label={t("storeSettings.providers.platformDirect.channelLabel")}
                              value={ch.label}
                              onChange={(val) => updateDirectChannel(ch.id, { label: val })}
                            />
                            <TextField
                              label={t("storeSettings.providers.platformDirect.channelCode")}
                              value={ch.code}
                              onChange={(val) =>
                                updateDirectChannel(ch.id, { code: val.toLowerCase() })
                              }
                            />
                          </div>

                          {ch.type === "QRIS" ? (
                            <>
                              {/* Easy Upload / Auto-Scan QRIS Poster Dropzone */}
                              <div className="store-settings-qris-upload-wrap">
                                <label
                                  className={`store-settings-qris-dropzone${
                                    draggingQrisChannelId === ch.id ? " is-dragging" : ""
                                  }`}
                                  onDragOver={(e) => {
                                    e.preventDefault();
                                    setDraggingQrisChannelId(ch.id);
                                  }}
                                  onDragLeave={() => {
                                    setDraggingQrisChannelId((cur) => (cur === ch.id ? null : cur));
                                  }}
                                  onDrop={(e) => {
                                    e.preventDefault();
                                    setDraggingQrisChannelId(null);
                                    const droppedFile = e.dataTransfer?.files?.[0];
                                    if (droppedFile) {
                                      void handleUploadQrisImage(ch.id, droppedFile);
                                    }
                                  }}
                                >
                                  <input
                                    type="file"
                                    accept="image/png,image/jpeg,image/jpg,image/webp"
                                    disabled={Boolean(qrisPreviewByChannel[ch.id]?.scanning)}
                                    onChange={(e) => {
                                      const picked = e.target.files?.[0];
                                      e.target.value = "";
                                      if (picked) {
                                        void handleUploadQrisImage(ch.id, picked);
                                      }
                                    }}
                                  />
                                  <span className="store-settings-qris-dropzone__icon">
                                    {qrisPreviewByChannel[ch.id]?.scanning ? (
                                      <RefreshCw size={18} className="is-spinning" aria-hidden="true" />
                                    ) : (
                                      <Upload size={18} aria-hidden="true" />
                                    )}
                                  </span>
                                  <span className="store-settings-qris-dropzone__copy">
                                    <strong>
                                      {qrisPreviewByChannel[ch.id]?.scanning
                                        ? t("storeSettings.providers.platformDirect.qrisScanning")
                                        : t("storeSettings.providers.platformDirect.qrisUploadTitle")}
                                    </strong>
                                    <small>
                                      {t("storeSettings.providers.platformDirect.qrisUploadHint")}
                                    </small>
                                  </span>
                                  <span className="store-settings-qris-dropzone__btn">
                                    <QrCode size={14} aria-hidden="true" />
                                    <span>
                                      {t("storeSettings.providers.platformDirect.qrisUploadBtn")}
                                    </span>
                                  </span>
                                </label>

                                {qrisPreviewByChannel[ch.id]?.error ? (
                                  <p className="store-settings-qris-error" role="alert">
                                    <AlertTriangle size={14} aria-hidden="true" />
                                    <span>{qrisPreviewByChannel[ch.id].error}</span>
                                  </p>
                                ) : null}

                                {qrisPreviewByChannel[ch.id]?.dynamicQrDataUrl ? (
                                  <div className="store-settings-qris-preview">
                                    <div className="store-settings-qris-preview__img">
                                      <img
                                        src={qrisPreviewByChannel[ch.id].dynamicQrDataUrl}
                                        alt={`Preview QRIS Dinamis ${
                                          qrisPreviewByChannel[ch.id].merchantName || ch.merchantName
                                        }`}
                                      />
                                    </div>
                                    <div className="store-settings-qris-preview__meta">
                                      <span className="store-settings-badge store-settings-badge--success">
                                        <CheckCircle2 size={13} aria-hidden="true" />
                                        <span style={{ marginLeft: 5 }}>
                                          {t("storeSettings.providers.platformDirect.qrisPreviewBadge")}
                                        </span>
                                      </span>
                                      <strong>
                                        {qrisPreviewByChannel[ch.id].merchantName ||
                                          ch.merchantName ||
                                          "Merchant Platform"}
                                      </strong>
                                      {qrisPreviewByChannel[ch.id].merchantCity ? (
                                        <span className="store-settings-qris-preview__city">
                                          {qrisPreviewByChannel[ch.id].merchantCity}
                                        </span>
                                      ) : null}
                                      <p>
                                        {t("storeSettings.providers.platformDirect.qrisPreviewDesc")}
                                      </p>
                                    </div>
                                  </div>
                                ) : null}
                              </div>

                              <TextField
                                label={t("storeSettings.providers.platformDirect.merchantName")}
                                value={ch.merchantName}
                                placeholder="TP PRENEURS"
                                onChange={(val) =>
                                  updateDirectChannel(ch.id, { merchantName: val })
                                }
                              />
                              <label className="store-settings-field">
                                <span className="store-settings-field__head">
                                  <span>
                                    {t("storeSettings.providers.platformDirect.qrisPayloadLabel")}
                                  </span>
                                </span>
                                <textarea
                                  rows={3}
                                  className="store-settings-textarea"
                                  value={ch.qrisStaticPayload}
                                  placeholder={t(
                                    "storeSettings.providers.platformDirect.qrisPayloadPlaceholder"
                                  )}
                                  onChange={(e) =>
                                    updateDirectChannel(ch.id, {
                                      qrisStaticPayload: e.target.value,
                                    })
                                  }
                                />
                                <span className="store-settings-field__help">
                                  {t("storeSettings.providers.platformDirect.qrisPayloadAutoHint")}
                                </span>
                              </label>
                              <div className="store-settings-action-row">
                                <button
                                  type="button"
                                  className="store-settings-secondary store-settings-test-btn"
                                  disabled={
                                    !ch.qrisStaticPayload ||
                                    validateQrisMutation.isPending
                                  }
                                  onClick={() =>
                                    validateQrisMutation.mutate({
                                      channelId: ch.id,
                                      payload: ch.qrisStaticPayload,
                                    })
                                  }
                                >
                                  <QrCode size={14} aria-hidden="true" />
                                  <span>
                                    {t("storeSettings.providers.platformDirect.validateQris")}
                                  </span>
                                </button>
                              </div>
                            </>
                          ) : (
                            <div className="store-settings-two-fields">
                              <TextField
                                label={t("storeSettings.providers.platformDirect.accountNumber")}
                                value={ch.accountNumber}
                                placeholder={ch.type === "EWALLET" ? "08xxxxxxxxxx" : "1234567890"}
                                onChange={(val) =>
                                  updateDirectChannel(ch.id, { accountNumber: val })
                                }
                              />
                              <TextField
                                label={t("storeSettings.providers.platformDirect.accountName")}
                                value={ch.accountName}
                                placeholder="PT / Nama Pemilik Rekening"
                                onChange={(val) =>
                                  updateDirectChannel(ch.id, { accountName: val })
                                }
                              />
                            </div>
                          )}

                          <div className="store-settings-two-fields">
                            <TextField
                              label={t("storeSettings.providers.platformDirect.instructionLabel")}
                              value={ch.instructionText}
                              onChange={(val) =>
                                updateDirectChannel(ch.id, { instructionText: val })
                              }
                            />
                            <TextField
                              label={t("storeSettings.providers.platformDirect.matchKeywordsLabel")}
                              value={ch.matchKeywords}
                              placeholder="BCA, QRIS, DANA"
                              onChange={(val) =>
                                updateDirectChannel(ch.id, { matchKeywords: val })
                              }
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Self-Hosted Bridge Automation */}
                <div className="store-settings-direct-section">
                  <div className="store-settings-direct-section__head">
                    <div>
                      <strong>{t("storeSettings.providers.platformDirect.bridgeTitle")}</strong>
                      <small className="store-settings-field__hint" style={{ display: "block" }}>
                        {t("storeSettings.providers.platformDirect.bridgeDesc")}
                      </small>
                    </div>
                  </div>
                  <Toggle
                    value={form.platformDirectBridgeEnabled}
                    yesLabel={yesLabel}
                    noLabel={noLabel}
                    onChange={(val) => setField("platformDirectBridgeEnabled", val)}
                  />

                  {/* Dual-Mode Auth Selector */}
                  <div className="store-settings-field">
                    <label>{t("storeSettings.providers.platformDirect.bridgeAuthModeLabel")}</label>
                    <div className="store-settings-toggle">
                      <button
                        type="button"
                        className={
                          form.platformDirectBridgeAuthMode === "HMAC_STRICT" ? "is-active" : ""
                        }
                        onClick={() => setField("platformDirectBridgeAuthMode", "HMAC_STRICT")}
                      >
                        {t("storeSettings.providers.platformDirect.bridgeAuthHmac")}
                      </button>
                      <button
                        type="button"
                        className={
                          form.platformDirectBridgeAuthMode === "KEY_AND_TOKEN" ? "is-active" : ""
                        }
                        onClick={() => setField("platformDirectBridgeAuthMode", "KEY_AND_TOKEN")}
                      >
                        {t("storeSettings.providers.platformDirect.bridgeAuthToken")}
                      </button>
                    </div>
                    <small className="store-settings-field__hint">
                      {form.platformDirectBridgeAuthMode === "KEY_AND_TOKEN"
                        ? t("storeSettings.providers.platformDirect.bridgeAuthTokenHint")
                        : t("storeSettings.providers.platformDirect.bridgeAuthHmacHint")}
                    </small>
                  </div>

                  <CopyEndpointBox
                    label={t("storeSettings.providers.platformDirect.bridgeWebhookUrlLabel")}
                    url={directBridgeWebhookUrl}
                    copyLabel={copyLabel}
                    copiedLabel={copiedLabel}
                    onCopied={() => toast.success(t("storeSettings.toasts.copied"))}
                    onCopyFailed={() => toast.error(t("storeSettings.toasts.copyFailed"))}
                  />
                  <SecretField
                    label={t("storeSettings.providers.platformDirect.bridgeApiKeyLabel")}
                    value={form.platformDirectBridgeApiKey}
                    placeholder={
                      directBridgeKeyConfigured
                        ? t("storeSettings.providers.ipaymu.savedKeyPlaceholder")
                        : "tpb_live_..."
                    }
                    visible={visibleSecrets.directBridgeKey}
                    onToggle={() => toggleSecret("directBridgeKey")}
                    onChange={(val) => setField("platformDirectBridgeApiKey", val)}
                    savedMask={directBridgeKeyConfigured ? directBridgeKeyMask : ""}
                    savedMaskLabel={t("storeSettings.secretSavedMask", {
                      mask: directBridgeKeyMask,
                    })}
                    hint={directBridgeKeyConfigured ? t("storeSettings.secretSavedHint") : ""}
                    toggleAriaLabel={toggleAriaLabel}
                  />
                  <SecretField
                    label={t("storeSettings.providers.platformDirect.bridgeSecretLabel")}
                    value={form.platformDirectBridgeWebhookSecret}
                    placeholder={
                      directBridgeSecretConfigured
                        ? t("storeSettings.providers.ipaymu.savedKeyPlaceholder")
                        : "tpbsec_..."
                    }
                    visible={visibleSecrets.directBridgeSecret}
                    onToggle={() => toggleSecret("directBridgeSecret")}
                    onChange={(val) => setField("platformDirectBridgeWebhookSecret", val)}
                    savedMask={directBridgeSecretConfigured ? directBridgeSecretMask : ""}
                    savedMaskLabel={t("storeSettings.secretSavedMask", {
                      mask: directBridgeSecretMask,
                    })}
                    hint={directBridgeSecretConfigured ? t("storeSettings.secretSavedHint") : ""}
                    toggleAriaLabel={toggleAriaLabel}
                  />

                  {/* Interactive Credit-Only Notification Simulator */}
                  <div className="store-settings-bridge-sim">
                    <label className="store-settings-field">
                      <span className="store-settings-field__head">
                        <span>{t("storeSettings.providers.platformDirect.simTitle")}</span>
                      </span>
                      <input
                        type="text"
                        className="store-settings-input"
                        value={bridgeSimText}
                        onChange={(e) => setBridgeSimText(e.target.value)}
                        placeholder="Pembayaran QRIS masuk sebesar Rp 28.147 berhasil diterima di Akbar Cahaya"
                      />
                    </label>
                    <div className="store-settings-bridge-sim__chips">
                      <button
                        type="button"
                        onClick={() =>
                          setBridgeSimText(
                            "Pembayaran QRIS masuk sebesar Rp 28.147 berhasil diterima di Akbar Cahaya"
                          )
                        }
                      >
                        DANA QRIS Masuk
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setBridgeSimText("Transfer berhasil ke Budi sebesar Rp 28.147")
                        }
                      >
                        Transfer Keluar (Debit)
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setBridgeSimText("Promo cashback hingga Rp 28.147 pakai DANA hari ini!")
                        }
                      >
                        Promo / Cashback
                      </button>
                    </div>
                    {bridgeSimResult ? (
                      <div
                        className={`store-settings-bridge-sim__result ${
                          bridgeSimResult.classification?.decision === "CREDIT"
                            ? "is-credit"
                            : "is-ignored"
                        }`}
                      >
                        {bridgeSimResult.classification?.decision === "CREDIT" ? (
                          <CheckCircle2 size={14} aria-hidden="true" />
                        ) : (
                          <ShieldAlert size={14} aria-hidden="true" />
                        )}
                        <span>
                          {bridgeSimResult.classification?.decision === "CREDIT"
                            ? t("storeSettings.providers.platformDirect.simCreditResult", {
                                amount: Number(bridgeSimResult.parsedAmount || 0).toLocaleString(
                                  "id-ID"
                                ),
                              })
                            : t("storeSettings.providers.platformDirect.simIgnoredResult", {
                                reason: bridgeSimResult.classification?.reason || "NON_CREDIT",
                              })}
                        </span>
                      </div>
                    ) : null}
                  </div>

                  <div className="store-settings-action-row">
                    <button
                      type="button"
                      className="store-settings-secondary store-settings-test-btn"
                      disabled={generateBridgeKeysMutation.isPending}
                      onClick={() => generateBridgeKeysMutation.mutate()}
                    >
                      <KeyRound size={14} aria-hidden="true" />
                      <span>{t("storeSettings.providers.platformDirect.generateKeys")}</span>
                    </button>
                    {(directBridgeKeyConfigured || form.platformDirectBridgeApiKey) ? (
                      <button
                        type="button"
                        className="store-settings-secondary store-settings-test-btn"
                        disabled={copyingBridgeAction === "apiKey"}
                        onClick={() => handleCopyBridgeCredential("apiKey")}
                      >
                        <Copy size={14} aria-hidden="true" />
                        <span>
                          {t("storeSettings.providers.platformDirect.copyBridgeApiKeyBtn")}
                        </span>
                      </button>
                    ) : null}
                    {(directBridgeSecretConfigured || form.platformDirectBridgeWebhookSecret) ? (
                      <button
                        type="button"
                        className="store-settings-secondary store-settings-test-btn"
                        disabled={copyingBridgeAction === "secret"}
                        onClick={() => handleCopyBridgeCredential("secret")}
                      >
                        <Copy size={14} aria-hidden="true" />
                        <span>
                          {t("storeSettings.providers.platformDirect.copyBridgeSecretBtn")}
                        </span>
                      </button>
                    ) : null}
                    <button
                      type="button"
                      className="store-settings-secondary store-settings-test-btn"
                      disabled={testBridgeMutation.isPending}
                      onClick={() => testBridgeMutation.mutate()}
                    >
                      <Wifi size={14} aria-hidden="true" />
                      <span>{t("storeSettings.providers.platformDirect.testBridge")}</span>
                    </button>
                  </div>
                  <RuntimeNote tone={directCredentialSource === "none" ? "warning" : "info"}>
                    {formatCredentialSourceNote(directCredentialSource)}
                  </RuntimeNote>

                  {/* 3-Tab Auto-Settlement Setup Wizard */}
                  {form.platformDirectBridgeEnabled ? (
                    <div className="store-settings-bridge-wizard">
                      <div className="store-settings-bridge-wizard__head">
                        <strong>
                          {t("storeSettings.providers.platformDirect.wizardTitle")}
                        </strong>
                        <small>
                          {t("storeSettings.providers.platformDirect.wizardSubtitle")}
                        </small>
                      </div>
                      <div className="store-settings-bridge-tabs">
                        <button
                          type="button"
                          className={bridgeWizardTab === "gmail" ? "is-active" : ""}
                          onClick={() => setBridgeWizardTab("gmail")}
                        >
                          <Mail size={13} aria-hidden="true" />
                          <span>Gmail Apps Script (24/7)</span>
                        </button>
                        <button
                          type="button"
                          className={bridgeWizardTab === "macrodroid" ? "is-active" : ""}
                          onClick={() => setBridgeWizardTab("macrodroid")}
                        >
                          <Smartphone size={13} aria-hidden="true" />
                          <span>Android MacroDroid (1–3 dtk)</span>
                        </button>
                        <button
                          type="button"
                          className={bridgeWizardTab === "custom" ? "is-active" : ""}
                          onClick={() => setBridgeWizardTab("custom")}
                        >
                          <Code2 size={13} aria-hidden="true" />
                          <span>Tasker / Custom APK</span>
                        </button>
                      </div>

                      {bridgeWizardTab === "gmail" ? (
                        <div className="store-settings-bridge-tab-body">
                          <ol className="store-settings-bridge-steps">
                            <li>
                              Buka <strong>script.google.com</strong> (login Gmail penerima notifikasi
                              DANA Bisnis / BCA / BRI / Mandiri / GoBiz) lalu klik <em>New Project</em>.
                            </li>
                            <li>
                              Klik tombol <strong>Salin Script 24/7</strong> di bawah, tempel di editor
                              Google Apps Script, pastikan <code>BRIDGE_API_KEY</code> &amp;{" "}
                              <code>BRIDGE_SECRET</code> sudah sesuai kunci Anda, lalu tekan <strong>Ctrl+S</strong>.
                            </li>
                            <li>
                              Jalankan fungsi <code>checkPaymentEmails</code> 1x untuk memberi izin Gmail.
                            </li>
                            <li>
                              Buka menu <strong>Triggers</strong> (ikon jam) -&gt; <em>Add Trigger</em> -&gt;
                              pilih <code>checkPaymentEmails</code> -&gt; <em>Time-driven</em> -&gt;{" "}
                              <strong>Every minute</strong>. Selesai! Berjalan gratis 24/7 tanpa HP menyala.
                            </li>
                          </ol>
                          <div className="store-settings-action-row">
                            <button
                              type="button"
                              className="store-settings-secondary store-settings-test-btn"
                              disabled={copyingBridgeAction === "gmail"}
                              onClick={() => handleCopyBridgeScript("gmail")}
                            >
                              <Copy size={14} aria-hidden="true" />
                              <span>
                                {copyingBridgeAction === "gmail"
                                  ? t("storeSettings.providers.platformDirect.copyingScript")
                                  : t("storeSettings.providers.platformDirect.copyGmailScript")}
                              </span>
                            </button>
                          </div>
                        </div>
                      ) : bridgeWizardTab === "macrodroid" ? (
                        <div className="store-settings-bridge-tab-body">
                          {form.platformDirectBridgeAuthMode !== "KEY_AND_TOKEN" ? (
                            <div className="store-settings-bridge-callout">
                              <AlertTriangle size={14} aria-hidden="true" />
                              <span>
                                MacroDroid membutuhkan mode <strong>Simple Token HTTPS</strong> agar
                                bisa mengirim notifikasi tanpa script HMAC.
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  setField("platformDirectBridgeAuthMode", "KEY_AND_TOKEN")
                                }
                              >
                                Aktifkan Sekarang
                              </button>
                            </div>
                          ) : null}
                          <ol className="store-settings-bridge-steps">
                            <li>
                              Install <strong>MacroDroid</strong> di HP Android Merchant (beri izin{" "}
                              <em>Notification Access</em> &amp; matikan optimasi baterai).
                            </li>
                            <li>
                              <strong>Trigger:</strong> Device Events -&gt; <em>Notification Received</em>{" "}
                              -&gt; pilih aplikasi <strong>DANA / DANA Bisnis / GoBiz / BCA / BRI / Mandiri</strong>.
                            </li>
                            <li>
                              <strong>Action:</strong> Web Interactions -&gt; <em>HTTP Request</em> -&gt;
                              Method <strong>POST</strong> -&gt; URL Webhook di atas -&gt; Content Type{" "}
                              <code>application/json</code>.
                            </li>
                            <li>
                              Tambahkan 2 HTTP Header: <code>X-Bridge-Key</code> (isi Bridge API Key) dan{" "}
                              <code>X-Bridge-Secret</code> (isi Bridge Secret), lalu tempel JSON Body di bawah:
                            </li>
                          </ol>
                          <pre className="store-settings-code-preview">
                            {buildMacroDroidJsonBody()}
                          </pre>
                          <div className="store-settings-action-row">
                            <button
                              type="button"
                              className="store-settings-secondary store-settings-test-btn"
                              onClick={() =>
                                copyPlainText(
                                  buildMacroDroidJsonBody(),
                                  "JSON Body MacroDroid disalin!"
                                )
                              }
                            >
                              <Copy size={14} aria-hidden="true" />
                              <span>Salin JSON Body MacroDroid</span>
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="store-settings-bridge-tab-body">
                          <pre className="store-settings-code-preview">
                            {buildTaskerCurlSnippet({
                              webhookUrl: directBridgeWebhookUrl,
                              apiKey: form.platformDirectBridgeApiKey,
                              webhookSecret: form.platformDirectBridgeWebhookSecret,
                            })}
                          </pre>
                          <div className="store-settings-action-row">
                            <button
                              type="button"
                              className="store-settings-secondary store-settings-test-btn"
                              disabled={copyingBridgeAction === "custom"}
                              onClick={() => handleCopyBridgeScript("custom")}
                            >
                              <Copy size={14} aria-hidden="true" />
                              <span>Salin Snippet HMAC-SHA256 (Otomatis Isi Kunci)</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  ) : null}

                  {/* Live Bridge Monitor & Incoming Mutation Logs */}
                  {form.platformDirectEnabled && form.platformDirectBridgeEnabled ? (
                    <div className="store-settings-bridge-monitor">
                      <div className="store-settings-bridge-monitor__head">
                        <div className="store-settings-bridge-monitor__title">
                          <Activity size={15} aria-hidden="true" />
                          <strong>
                            {t("storeSettings.providers.platformDirect.monitorTitle")}
                          </strong>
                          <span
                            className={`store-settings-badge ${
                              bridgeMonitorQuery.data?.heartbeat?.online
                                ? "store-settings-badge--success"
                                : "store-settings-badge--neutral"
                            }`}
                          >
                            {bridgeMonitorQuery.data?.heartbeat?.online
                              ? t("storeSettings.providers.platformDirect.monitorOnline")
                              : t("storeSettings.providers.platformDirect.monitorStandby")}
                          </span>
                        </div>
                        <button
                          type="button"
                          className="store-settings-secondary store-settings-test-btn"
                          disabled={bridgeMonitorQuery.isFetching}
                          onClick={() => bridgeMonitorQuery.refetch()}
                        >
                          <RefreshCw
                            size={13}
                            className={bridgeMonitorQuery.isFetching ? "is-spinning" : ""}
                            aria-hidden="true"
                          />
                          <span>Refresh</span>
                        </button>
                      </div>

                      <div className="store-settings-bridge-monitor__meta">
                        <span>
                          {t("storeSettings.providers.platformDirect.monitorPendingCount", {
                            count: (bridgeMonitorQuery.data?.pendingSessions || []).length,
                          })}
                        </span>
                        {bridgeMonitorQuery.data?.heartbeat?.lastSeenAt ? (
                          <span>
                            • Terakhir ping:{" "}
                            {new Date(
                              bridgeMonitorQuery.data.heartbeat.lastSeenAt
                            ).toLocaleTimeString("id-ID")}{" "}
                            ({bridgeMonitorQuery.data.heartbeat.deviceId || "bridge"})
                          </span>
                        ) : (
                          <span>
                            • Belum ada sinyal masuk (pasang Gmail Apps Script / MacroDroid di atas).
                          </span>
                        )}
                      </div>

                      {(bridgeMonitorQuery.data?.events || []).length === 0 ? (
                        <p className="store-settings-bridge-monitor__empty">
                          {t("storeSettings.providers.platformDirect.monitorEmpty")}
                        </p>
                      ) : (
                        <div className="store-settings-bridge-log-list">
                          {(bridgeMonitorQuery.data?.events || []).slice(0, 12).map((ev) => {
                            const proc = String(ev.processingResult || "").toUpperCase();
                            const canManualMatch =
                              proc !== "APPLIED" &&
                              String(ev.signatureState || "").toUpperCase() === "VALID" &&
                              (bridgeMonitorQuery.data?.pendingSessions || []).length > 0;
                            const chosenSessionId =
                              selectedMatchByEvent[ev.id] ||
                              String(bridgeMonitorQuery.data?.pendingSessions?.[0]?.id || "");
                            return (
                              <div key={ev.id} className="store-settings-bridge-log-row">
                                <div className="store-settings-bridge-log-row__top">
                                  <span
                                    className={`store-settings-badge ${
                                      proc === "APPLIED"
                                        ? "store-settings-badge--success"
                                        : proc === "IGNORED"
                                          ? "store-settings-badge--neutral"
                                          : "store-settings-badge--warning"
                                    }`}
                                  >
                                    {proc === "APPLIED"
                                      ? "Lunas Otomatis"
                                      : proc === "IGNORED"
                                        ? "Diabaikan (Non-Kredit)"
                                        : ev.signatureState === "INVALID"
                                          ? "Auth Invalid"
                                          : "Belum Cocok"}
                                  </span>
                                  <strong>
                                    {ev.parsedAmount
                                      ? `Rp ${Number(ev.parsedAmount).toLocaleString("id-ID")}`
                                      : "Nominal -"}
                                  </strong>
                                  <small>
                                    {ev.appPackage || ev.deviceId || "Bridge"} •{" "}
                                    {ev.receivedAt
                                      ? new Date(ev.receivedAt).toLocaleString("id-ID", {
                                          day: "2-digit",
                                          month: "short",
                                          hour: "2-digit",
                                          minute: "2-digit",
                                        })
                                      : "-"}
                                  </small>
                                </div>
                                {ev.titleRaw || ev.textRaw ? (
                                  <p className="store-settings-bridge-log-row__text">
                                    {ev.titleRaw ? <b>{ev.titleRaw}: </b> : null}
                                    {String(ev.textRaw || "").slice(0, 180)}
                                  </p>
                                ) : null}
                                {ev.quarantineReason && proc !== "APPLIED" ? (
                                  <small className="store-settings-bridge-log-row__reason">
                                    Info: {ev.quarantineReason}
                                  </small>
                                ) : null}
                                {canManualMatch ? (
                                  <div className="store-settings-bridge-match-row">
                                    <select
                                      className="store-settings-select"
                                      value={chosenSessionId}
                                      onChange={(e) =>
                                        setSelectedMatchByEvent((prev) => ({
                                          ...prev,
                                          [ev.id]: e.target.value,
                                        }))
                                      }
                                    >
                                      {(bridgeMonitorQuery.data?.pendingSessions || []).map((ps) => (
                                        <option key={ps.id} value={String(ps.id)}>
                                          Order {ps.invoiceNo} — Rp{" "}
                                          {Number(ps.payableAmount || 0).toLocaleString("id-ID")} (
                                          {ps.channelLabel})
                                        </option>
                                      ))}
                                    </select>
                                    <button
                                      type="button"
                                      className="store-settings-secondary store-settings-test-btn"
                                      disabled={
                                        !chosenSessionId || matchBridgeEventMutation.isPending
                                      }
                                      onClick={() => {
                                        if (
                                          window.confirm(
                                            `Pasangkan mutasi #${ev.id} dan lunasi sesi #${chosenSessionId} sekarang?`
                                          )
                                        ) {
                                          matchBridgeEventMutation.mutate({
                                            eventId: ev.id,
                                            sessionId: Number(chosenSessionId),
                                          });
                                        }
                                      }}
                                    >
                                      <Link2 size={13} aria-hidden="true" />
                                      <span>Pasangkan &amp; Lunasi</span>
                                    </button>
                                  </div>
                                ) : null}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  ) : null}
                </div>

                <RuntimeNote tone={platformDirectStandby ? "info" : "success"}>
                  {platformDirectStandby
                    ? t("storeSettings.runtimeNotes.standbyCheckout")
                    : t("storeSettings.runtimeNotes.liveCheckout")}
                </RuntimeNote>
              </Panel>

              <Panel
                title={t("storeSettings.providers.cod.title")}
                subtitle={t("storeSettings.providers.cod.desc")}
                badge={codStatus}
              >
                <Toggle
                  value={form.cashOnDelivery}
                  yesLabel={yesLabel}
                  noLabel={noLabel}
                  onChange={(value) => setField("cashOnDelivery", value)}
                />
                <RuntimeNote tone="info">{t("storeSettings.runtimeNotes.codFlow")}</RuntimeNote>
              </Panel>
            </div>

            <div className="store-settings-stack">
              <div className="store-settings-group-label">
                {t("storeSettings.paymentsSection.gatewayGroupTitle")}
              </div>

              <Panel
                title={t("storeSettings.providers.stripe.title")}
                subtitle={t("storeSettings.providers.stripe.desc")}
                badge={stripeStatus}
              >
                <Toggle
                  value={form.stripeEnabled}
                  yesLabel={yesLabel}
                  noLabel={noLabel}
                  onChange={(value) => setField("stripeEnabled", value)}
                />
                <TextField
                  label={t("storeSettings.providers.stripe.keyLabel")}
                  value={form.stripeKey}
                  placeholder={t("storeSettings.providers.stripe.keyPlaceholder")}
                  disabled={!form.stripeEnabled}
                  onChange={(value) => setField("stripeKey", value)}
                />
                <SecretField
                  label={t("storeSettings.providers.stripe.secretLabel")}
                  value={form.stripeSecret}
                  placeholder={
                    stripeSecretConfigured
                      ? t("storeSettings.providers.stripe.savedPlaceholder")
                      : t("storeSettings.providers.stripe.secretPlaceholder")
                  }
                  disabled={!form.stripeEnabled}
                  visible={visibleSecrets.stripe}
                  onToggle={() => toggleSecret("stripe")}
                  onChange={(value) => setField("stripeSecret", value)}
                  savedMask={stripeSecretConfigured ? stripeSecretMask : ""}
                  savedMaskLabel={t("storeSettings.secretSavedMask", { mask: stripeSecretMask })}
                  hint={stripeSecretConfigured ? t("storeSettings.secretSavedHint") : ""}
                  toggleAriaLabel={toggleAriaLabel}
                />
                <SecretField
                  label={t("storeSettings.providers.stripe.webhookLabel")}
                  value={form.stripeWebhookSecret}
                  placeholder={
                    stripeWebhookConfigured
                      ? t("storeSettings.providers.stripe.savedPlaceholder")
                      : t("storeSettings.providers.stripe.webhookPlaceholder")
                  }
                  disabled={!form.stripeEnabled}
                  visible={visibleSecrets.stripeWebhook}
                  onToggle={() => toggleSecret("stripeWebhook")}
                  onChange={(value) => setField("stripeWebhookSecret", value)}
                  savedMask={stripeWebhookConfigured ? stripeWebhookMask : ""}
                  savedMaskLabel={t("storeSettings.secretSavedMask", { mask: stripeWebhookMask })}
                  hint={stripeWebhookConfigured ? t("storeSettings.secretSavedHint") : ""}
                  toggleAriaLabel={toggleAriaLabel}
                />
                <CopyEndpointBox
                  label={t("storeSettings.copyHelper.stripeWebhookLabel")}
                  url={stripeWebhookUrl}
                  copyLabel={copyLabel}
                  copiedLabel={copiedLabel}
                  onCopied={() => toast.success(t("storeSettings.toasts.copied"))}
                  onCopyFailed={() => toast.error(t("storeSettings.toasts.copyFailed"))}
                />
                <RuntimeNote tone="info">
                  {t("storeSettings.runtimeNotes.stripeFlow")}
                </RuntimeNote>
              </Panel>

              <Panel
                title={t("storeSettings.providers.razorpay.title")}
                subtitle={t("storeSettings.providers.razorpay.desc")}
                badge={razorpayStatus}
              >
                <Toggle
                  value={form.razorpayEnabled}
                  yesLabel={yesLabel}
                  noLabel={noLabel}
                  onChange={(value) => setField("razorpayEnabled", value)}
                />
                <TextField
                  label={t("storeSettings.providers.razorpay.keyIdLabel")}
                  value={form.razorpayKeyId}
                  placeholder={t("storeSettings.providers.razorpay.keyIdPlaceholder")}
                  disabled={!form.razorpayEnabled}
                  onChange={(value) => setField("razorpayKeyId", value)}
                />
                <SecretField
                  label={t("storeSettings.providers.razorpay.secretLabel")}
                  value={form.razorpayKeySecret}
                  placeholder={
                    razorpaySecretConfigured
                      ? t("storeSettings.providers.razorpay.savedPlaceholder")
                      : t("storeSettings.providers.razorpay.secretPlaceholder")
                  }
                  disabled={!form.razorpayEnabled}
                  visible={visibleSecrets.razorpay}
                  onToggle={() => toggleSecret("razorpay")}
                  onChange={(value) => setField("razorpayKeySecret", value)}
                  savedMask={razorpaySecretConfigured ? razorpaySecretMask : ""}
                  savedMaskLabel={t("storeSettings.secretSavedMask", { mask: razorpaySecretMask })}
                  hint={razorpaySecretConfigured ? t("storeSettings.secretSavedHint") : ""}
                  toggleAriaLabel={toggleAriaLabel}
                />
                {!razorpayRuntimeSupported ? (
                  <RuntimeNote tone="warning">
                    {t("storeSettings.runtimeNotes.runtimeUnavailable")}
                  </RuntimeNote>
                ) : null}
              </Panel>
            </div>
          </div>
        </Panel>
      ) : null}

      {showSocial ? (
        <Panel
          title={t("storeSettings.socialSection.title")}
          subtitle={t("storeSettings.socialSection.subtitle")}
        >
          {!googleRuntimeSupported && !githubRuntimeSupported && !facebookRuntimeSupported ? (
            <div className="store-settings-section-banner">
              <Info size={16} aria-hidden="true" />
              <span>{t("storeSettings.runtimeNotes.socialDisabledPublic")}</span>
            </div>
          ) : null}
          <div className="store-settings-social-grid">
            <Panel title={t("storeSettings.socialSection.google.title")} badge={googleStatus}>
              <Toggle
                value={form.googleLogin}
                yesLabel={yesLabel}
                noLabel={noLabel}
                onChange={(value) => setField("googleLogin", value)}
              />
              <TextField
                label={t("storeSettings.socialSection.google.clientIdLabel")}
                value={form.googleClientId}
                placeholder={t("storeSettings.socialSection.google.clientIdPlaceholder")}
                disabled={!form.googleLogin}
                onChange={(value) => setField("googleClientId", value)}
              />
              <SecretField
                label={t("storeSettings.socialSection.google.secretLabel")}
                value={form.googleSecretKey}
                placeholder={
                  googleSecretConfigured
                    ? t("storeSettings.socialSection.savedPlaceholder")
                    : t("storeSettings.socialSection.google.secretPlaceholder")
                }
                disabled={!form.googleLogin}
                visible={visibleSecrets.google}
                onToggle={() => toggleSecret("google")}
                onChange={(value) => setField("googleSecretKey", value)}
                savedMask={googleSecretConfigured ? googleSecretMask : ""}
                savedMaskLabel={t("storeSettings.secretSavedMask", { mask: googleSecretMask })}
                hint={googleSecretConfigured ? t("storeSettings.secretSavedHint") : ""}
                toggleAriaLabel={toggleAriaLabel}
              />
            </Panel>

            <Panel title={t("storeSettings.socialSection.github.title")} badge={githubStatus}>
              <Toggle
                value={form.githubLogin}
                yesLabel={yesLabel}
                noLabel={noLabel}
                onChange={(value) => setField("githubLogin", value)}
              />
              <TextField
                label={t("storeSettings.socialSection.github.clientIdLabel")}
                value={form.githubClientId}
                placeholder={t("storeSettings.socialSection.github.clientIdPlaceholder")}
                disabled={!form.githubLogin}
                onChange={(value) => setField("githubClientId", value)}
              />
              <SecretField
                label={t("storeSettings.socialSection.github.secretLabel")}
                value={form.githubSecret}
                placeholder={
                  githubSecretConfigured
                    ? t("storeSettings.socialSection.savedPlaceholder")
                    : t("storeSettings.socialSection.github.secretPlaceholder")
                }
                disabled={!form.githubLogin}
                visible={visibleSecrets.github}
                onToggle={() => toggleSecret("github")}
                onChange={(value) => setField("githubSecret", value)}
                savedMask={githubSecretConfigured ? githubSecretMask : ""}
                savedMaskLabel={t("storeSettings.secretSavedMask", { mask: githubSecretMask })}
                hint={githubSecretConfigured ? t("storeSettings.secretSavedHint") : ""}
                toggleAriaLabel={toggleAriaLabel}
              />
            </Panel>

            <Panel title={t("storeSettings.socialSection.facebook.title")} badge={facebookStatus}>
              <Toggle
                value={form.facebookLogin}
                yesLabel={yesLabel}
                noLabel={noLabel}
                onChange={(value) => setField("facebookLogin", value)}
              />
              <TextField
                label={t("storeSettings.socialSection.facebook.appIdLabel")}
                value={form.facebookAppId}
                placeholder={t("storeSettings.socialSection.facebook.appIdPlaceholder")}
                disabled={!form.facebookLogin}
                onChange={(value) => setField("facebookAppId", value)}
              />
              <SecretField
                label={t("storeSettings.socialSection.facebook.secretLabel")}
                value={form.facebookSecret}
                placeholder={
                  facebookSecretConfigured
                    ? t("storeSettings.socialSection.savedPlaceholder")
                    : t("storeSettings.socialSection.facebook.secretPlaceholder")
                }
                disabled={!form.facebookLogin}
                visible={visibleSecrets.facebook}
                onToggle={() => toggleSecret("facebook")}
                onChange={(value) => setField("facebookSecret", value)}
                savedMask={facebookSecretConfigured ? facebookSecretMask : ""}
                savedMaskLabel={t("storeSettings.secretSavedMask", { mask: facebookSecretMask })}
                hint={facebookSecretConfigured ? t("storeSettings.secretSavedHint") : ""}
                toggleAriaLabel={toggleAriaLabel}
              />
            </Panel>
          </div>
        </Panel>
      ) : null}

      {showIntegrations ? (
        <Panel
          title={t("storeSettings.integrationsSection.title")}
          subtitle={t("storeSettings.integrationsSection.subtitle")}
        >
          <div className="store-settings-integrations-grid">
            <Panel title={t("storeSettings.integrationsSection.ga.title")} badge={analyticsStatus}>
              <Toggle
                value={form.googleAnalytics}
                yesLabel={yesLabel}
                noLabel={noLabel}
                onChange={(value) => setField("googleAnalytics", value)}
              />
              <TextField
                label={t("storeSettings.integrationsSection.ga.keyLabel")}
                value={form.googleAnalyticKey}
                placeholder={t("storeSettings.integrationsSection.ga.keyPlaceholder")}
                disabled={!form.googleAnalytics}
                onChange={(value) => setField("googleAnalyticKey", value)}
              />
              <RuntimeNote tone="success">{t("storeSettings.copyHelper.gaHint")}</RuntimeNote>
            </Panel>

            <Panel title={t("storeSettings.integrationsSection.tawk.title")} badge={tawkStatus}>
              <Toggle
                value={form.tawkChat}
                yesLabel={yesLabel}
                noLabel={noLabel}
                onChange={(value) => setField("tawkChat", value)}
              />
              <div className="store-settings-two-fields">
                <TextField
                  label={t("storeSettings.integrationsSection.tawk.propertyIdLabel")}
                  value={form.tawkPropertyId}
                  placeholder={t("storeSettings.integrationsSection.tawk.propertyIdPlaceholder")}
                  disabled={!form.tawkChat}
                  onChange={(value) => setField("tawkPropertyId", value)}
                />
                <TextField
                  label={t("storeSettings.integrationsSection.tawk.widgetIdLabel")}
                  value={form.tawkWidgetId}
                  placeholder={t("storeSettings.integrationsSection.tawk.widgetIdPlaceholder")}
                  disabled={!form.tawkChat}
                  onChange={(value) => setField("tawkWidgetId", value)}
                />
              </div>
              {tawkPreviewUrl ? (
                <div className="store-settings-copybox">
                  <span className="store-settings-copybox__label">
                    {t("storeSettings.copyHelper.tawkPreviewLabel")}
                  </span>
                  <div className="store-settings-copybox__row">
                    <code>{tawkPreviewUrl}</code>
                  </div>
                </div>
              ) : null}
              <RuntimeNote tone="success">{t("storeSettings.copyHelper.tawkHint")}</RuntimeNote>
            </Panel>
          </div>
        </Panel>
      ) : null}

      <div className={`store-settings-savebar ${isDirty ? "is-dirty" : ""}`}>
        <span>
          {isDirty ? t("storeSettings.savebar.hintDirty") : t("storeSettings.savebar.hintClean")}
        </span>
        <div>
          <button
            type="button"
            className="store-settings-secondary"
            disabled={!isDirty || mutation.isPending}
            onClick={resetForm}
          >
            <RotateCcw size={15} aria-hidden="true" />
            {t("storeSettings.buttons.reset")}
          </button>
          <button
            type="submit"
            className="store-settings-primary"
            disabled={mutation.isPending || (!isDirty && fatalIssues.length === 0)}
          >
            <Save size={15} aria-hidden="true" />
            {mutation.isPending
              ? t("storeSettings.buttons.updating")
              : t("storeSettings.buttons.update")}
          </button>
        </div>
      </div>
    </form>
  );
}
