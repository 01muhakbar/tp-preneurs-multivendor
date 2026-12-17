const DEFAULT_SANDBOX_BASE_URL = "https://sandbox.ipaymu.com";
const DEFAULT_PRODUCTION_BASE_URL = "https://my.ipaymu.com";
const DEFAULT_TIMEOUT_MS = 12000;
const trim = (value) => String(value ?? "").trim();
const isEnabled = (value) => ["1", "true", "yes", "on"].includes(trim(value).toLowerCase());
const parseEnabledFlag = (value) => {
    if (typeof value === "boolean")
        return value;
    if (typeof value === "number")
        return value !== 0;
    const normalized = trim(value).toLowerCase();
    if (["1", "true", "yes", "on"].includes(normalized))
        return true;
    if (["0", "false", "no", "off"].includes(normalized))
        return false;
    return null;
};
const normalizeOrigin = (value) => {
    const candidate = trim(value).replace(/\/+$/, "");
    if (!candidate)
        return "";
    try {
        const url = new URL(candidate);
        return `${url.protocol}//${url.host}`;
    }
    catch {
        return "";
    }
};
const resolvePublicOrigin = (env = process.env) => normalizeOrigin(env.PUBLIC_BASE_URL ||
    env.CLIENT_PUBLIC_BASE_URL ||
    env.STORE_PUBLIC_BASE_URL ||
    env.CLIENT_URL ||
    env.CORS_ORIGIN ||
    env.RENDER_EXTERNAL_URL) ||
    (trim(env.RENDER_EXTERNAL_HOSTNAME)
        ? normalizeOrigin(`https://${trim(env.RENDER_EXTERNAL_HOSTNAME).replace(/^https?:\/\//i, "")}`)
        : "") ||
    (trim(env.KOYEB_PUBLIC_DOMAIN)
        ? normalizeOrigin(`https://${trim(env.KOYEB_PUBLIC_DOMAIN).replace(/^https?:\/\//i, "")}`)
        : "");
const buildPublicUrl = (env, pathname) => {
    const origin = resolvePublicOrigin(env);
    if (!origin)
        return "";
    return new URL(pathname, origin).toString();
};
const parseEnvironment = (value) => {
    const normalized = trim(value).toLowerCase();
    return normalized === "production" ? "production" : "sandbox";
};
const parseCheckoutMode = (value) => {
    const normalized = trim(value).toLowerCase();
    return normalized === "hosted_redirect" ? "hosted_redirect" : "channel_select";
};
const normalizeBaseUrl = (value, environment) => {
    const fallback = environment === "production" ? DEFAULT_PRODUCTION_BASE_URL : DEFAULT_SANDBOX_BASE_URL;
    return (trim(value) || fallback).replace(/\/+$/, "");
};
const parseTimeoutMs = (value) => {
    const parsed = Number(trim(value) || DEFAULT_TIMEOUT_MS);
    if (!Number.isInteger(parsed) || parsed < 1000 || parsed > 60000) {
        return DEFAULT_TIMEOUT_MS;
    }
    return parsed;
};
export const resolveIpaymuConfig = (env = process.env, dbSettings, overrides) => {
    const dbPayments = dbSettings?.payments || {};
    const dbEnabled = dbSettings?.payments ? parseEnabledFlag(dbPayments.ipaymuEnabled) : null;
    const rawEnabled = dbEnabled ?? isEnabled(env.IPAYMU_ENABLED);
    const routingMode = trim(dbPayments.gatewayRoutingMode || env.PAYMENT_ROUTING_MODE || "SINGLE_PRIMARY").toUpperCase();
    const primaryGateway = trim(dbPayments.primaryGateway || env.PAYMENT_PRIMARY_GATEWAY || "DUITKU").toUpperCase();
    const parsedEnvEnvironment = parseEnvironment(env.IPAYMU_ENV);
    const environment = overrides?.environment
        ? parseEnvironment(overrides.environment)
        : dbPayments.ipaymuEnvironment === "production" || dbPayments.ipaymuEnvironment === "sandbox"
            ? dbPayments.ipaymuEnvironment
            : parsedEnvEnvironment;
    const checkoutMode = parseCheckoutMode(dbPayments.ipaymuCheckoutMode || env.IPAYMU_CHECKOUT_MODE || "channel_select");
    const envVa = trim(env.IPAYMU_VA);
    const envApiKey = trim(env.IPAYMU_API_KEY);
    let va = "";
    let apiKey = "";
    if (environment === "sandbox") {
        va =
            trim(overrides?.va) ||
                trim(dbPayments.ipaymuSandboxVa) ||
                trim(env.IPAYMU_SANDBOX_VA) ||
                (parsedEnvEnvironment === "sandbox" ? envVa : "");
        apiKey =
            trim(overrides?.apiKey) ||
                trim(dbPayments.ipaymuSandboxApiKey) ||
                trim(env.IPAYMU_SANDBOX_API_KEY) ||
                (parsedEnvEnvironment === "sandbox" ? envApiKey : "");
    }
    else {
        va =
            trim(overrides?.va) ||
                trim(dbPayments.ipaymuProductionVa) ||
                trim(env.IPAYMU_PRODUCTION_VA) ||
                (parsedEnvEnvironment === "production" ? envVa : "");
        apiKey =
            trim(overrides?.apiKey) ||
                trim(dbPayments.ipaymuProductionApiKey) ||
                trim(env.IPAYMU_PRODUCTION_API_KEY) ||
                (parsedEnvEnvironment === "production" ? envApiKey : "");
    }
    const allowedByRouting = Boolean(overrides?.bypassRouting) ||
        routingMode !== "SINGLE_PRIMARY" ||
        primaryGateway === "IPAYMU";
    const enabled = rawEnabled && allowedByRouting && Boolean(va && apiKey);
    const webhookEnabled = Boolean(va && apiKey);
    return {
        enabled,
        webhookEnabled,
        environment,
        checkoutMode,
        baseUrl: normalizeBaseUrl(env.IPAYMU_BASE_URL, environment),
        va,
        apiKey,
        callbackUrl: trim(env.IPAYMU_CALLBACK_URL) ||
            buildPublicUrl(env, "/api/payments/ipaymu/callback"),
        returnUrl: trim(env.IPAYMU_RETURN_URL) ||
            buildPublicUrl(env, "/payments/return?provider=ipaymu"),
        cancelUrl: trim(env.IPAYMU_CANCEL_URL) ||
            buildPublicUrl(env, "/payments/cancel?provider=ipaymu"),
        timeoutMs: parseTimeoutMs(env.IPAYMU_TIMEOUT_MS),
    };
};
export const buildIpaymuEndpointUrl = (config, path) => {
    const normalizedPath = path.startsWith("/") ? path : `/${path}`;
    return `${config.baseUrl}${normalizedPath}`;
};
