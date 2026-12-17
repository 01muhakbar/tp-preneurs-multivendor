export type DuitkuEnvironment = "sandbox" | "production";

export type DuitkuConfig = {
  enabled: boolean;
  webhookEnabled: boolean;
  environment: DuitkuEnvironment;
  baseUrl: string;
  createInvoicePath: string;
  merchantCode: string;
  apiKey: string;
  callbackUrl: string;
  returnUrl: string;
  timeoutMs: number;
};

const DEFAULT_SANDBOX_BASE_URL = "https://api-sandbox.duitku.com";
const DEFAULT_PRODUCTION_BASE_URL = "https://api-prod.duitku.com";
const DEFAULT_CREATE_INVOICE_PATH = "/api/merchant/createInvoice";
const DEFAULT_TIMEOUT_MS = 10000;

const trim = (value: unknown) => String(value ?? "").trim();

const isEnabled = (value: unknown) =>
  ["1", "true", "yes", "on"].includes(trim(value).toLowerCase());

const parseEnabledFlag = (value: unknown) => {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value !== 0;
  const normalized = trim(value).toLowerCase();
  if (["1", "true", "yes", "on"].includes(normalized)) return true;
  if (["0", "false", "no", "off"].includes(normalized)) return false;
  return null;
};

const normalizeOrigin = (value: unknown) => {
  const candidate = trim(value).replace(/\/+$/, "");
  if (!candidate) return "";
  try {
    const url = new URL(candidate);
    return `${url.protocol}//${url.host}`;
  } catch {
    return "";
  }
};

const resolvePublicOrigin = (env: NodeJS.ProcessEnv = process.env) =>
  normalizeOrigin(
    env.PUBLIC_BASE_URL ||
      env.CLIENT_PUBLIC_BASE_URL ||
      env.STORE_PUBLIC_BASE_URL ||
      env.CLIENT_URL ||
      env.CORS_ORIGIN ||
      env.RENDER_EXTERNAL_URL
  ) ||
  (trim(env.RENDER_EXTERNAL_HOSTNAME)
    ? normalizeOrigin(`https://${trim(env.RENDER_EXTERNAL_HOSTNAME).replace(/^https?:\/\//i, "")}`)
    : "") ||
  (trim(env.KOYEB_PUBLIC_DOMAIN)
    ? normalizeOrigin(`https://${trim(env.KOYEB_PUBLIC_DOMAIN).replace(/^https?:\/\//i, "")}`)
    : "");

const buildPublicUrl = (env: NodeJS.ProcessEnv, pathname: string) => {
  const origin = resolvePublicOrigin(env);
  if (!origin) return "";
  return new URL(pathname, origin).toString();
};

const normalizePath = (value: unknown) => {
  const normalized = trim(value) || DEFAULT_CREATE_INVOICE_PATH;
  return normalized.startsWith("/") ? normalized : `/${normalized}`;
};

const normalizeBaseUrl = (value: unknown, environment: DuitkuEnvironment) => {
  const fallback =
    environment === "production" ? DEFAULT_PRODUCTION_BASE_URL : DEFAULT_SANDBOX_BASE_URL;
  return (trim(value) || fallback).replace(/\/+$/, "");
};

const parseEnvironment = (value: unknown): DuitkuEnvironment => {
  const normalized = trim(value).toLowerCase();
  if (!normalized || normalized === "sandbox") return "sandbox";
  if (normalized === "production") return "production";
  throw new Error("DUITKU_ENV must be sandbox or production.");
};

const parseTimeoutMs = (value: unknown) => {
  const parsed = Number(trim(value) || DEFAULT_TIMEOUT_MS);
  if (!Number.isInteger(parsed) || parsed < 1000 || parsed > 60000) {
    throw new Error("DUITKU_TIMEOUT_MS must be an integer between 1000 and 60000.");
  }
  return parsed;
};

export const resolveDuitkuConfig = (
  env: NodeJS.ProcessEnv = process.env,
  dbSettings?: any
): DuitkuConfig => {
  const dbEnabled = dbSettings?.payments
    ? parseEnabledFlag(dbSettings.payments.duitkuEnabled)
    : null;
  const routingMode = trim(
    dbSettings?.payments?.gatewayRoutingMode || env.PAYMENT_ROUTING_MODE || "SINGLE_PRIMARY"
  ).toUpperCase();
  const primaryGateway = trim(
    dbSettings?.payments?.primaryGateway || env.PAYMENT_PRIMARY_GATEWAY || "DUITKU"
  ).toUpperCase();
  const rawEnabled = dbEnabled ?? isEnabled(env.DUITKU_ENABLED);
  const envEnvironment = trim(env.DUITKU_ENV);
  const parsedEnvEnvironment = parseEnvironment(envEnvironment);
  let environment = parsedEnvEnvironment;
  const envMerchantCode = trim(env.DUITKU_MERCHANT_CODE);
  const envApiKey = trim(env.DUITKU_API_KEY);
  let merchantCode = "";
  let apiKey = "";

  if (dbSettings && dbSettings.payments) {
    if (dbSettings.payments.duitkuEnvironment === "sandbox" || dbSettings.payments.duitkuEnvironment === "production") {
      environment = dbSettings.payments.duitkuEnvironment;
    }
    if (environment === "sandbox") {
      merchantCode =
        trim(dbSettings.payments.duitkuSandboxMerchantCode) ||
        trim(env.DUITKU_SANDBOX_MERCHANT_CODE) ||
        (parsedEnvEnvironment === "sandbox" ? envMerchantCode : "");
      apiKey =
        trim(dbSettings.payments.duitkuSandboxApiKey) ||
        trim(env.DUITKU_SANDBOX_API_KEY) ||
        (parsedEnvEnvironment === "sandbox" ? envApiKey : "");
    } else {
      merchantCode =
        trim(dbSettings.payments.duitkuProductionMerchantCode) ||
        trim(env.DUITKU_PRODUCTION_MERCHANT_CODE) ||
        (parsedEnvEnvironment === "production" ? envMerchantCode : "");
      apiKey =
        trim(dbSettings.payments.duitkuProductionApiKey) ||
        trim(env.DUITKU_PRODUCTION_API_KEY) ||
        (parsedEnvEnvironment === "production" ? envApiKey : "");
    }
  } else {
    merchantCode = envMerchantCode;
    apiKey = envApiKey;
  }

  // Allow new checkout creation only if enabled AND permitted by gatewayRoutingMode
  const allowedByRouting =
    routingMode !== "SINGLE_PRIMARY" || primaryGateway === "DUITKU";
  const enabled = rawEnabled && allowedByRouting;
  // Webhook remains active for in-flight orders whenever credentials exist (even if in STANDBY)
  const webhookEnabled = Boolean(merchantCode && apiKey);

  const config: DuitkuConfig = {
    enabled,
    webhookEnabled,
    environment,
    baseUrl: normalizeBaseUrl(env.DUITKU_BASE_URL, environment),
    createInvoicePath: normalizePath(env.DUITKU_CREATE_INVOICE_PATH),
    merchantCode,
    apiKey,
    callbackUrl:
      trim(env.DUITKU_CALLBACK_URL) ||
      buildPublicUrl(env, "/api/payments/duitku/callback"),
    returnUrl: trim(env.DUITKU_RETURN_URL) || buildPublicUrl(env, "/payments/return"),
    timeoutMs: parseTimeoutMs(env.DUITKU_TIMEOUT_MS),
  };

  const throwWith400 = (msg: string) => {
    const err = new Error(msg);
    (err as any).statusCode = 400;
    throw err;
  };

  if (!enabled) return config;
  if (!/^https:\/\//i.test(config.baseUrl)) {
    throwWith400("DUITKU_BASE_URL must be an https URL when enabled.");
  }
  if (!config.merchantCode) throwWith400("DUITKU_MERCHANT_CODE is required when enabled.");
  if (!config.apiKey) throwWith400("DUITKU_API_KEY is required when enabled.");
  if (!/^https?:\/\//i.test(config.callbackUrl)) {
    throwWith400("DUITKU_CALLBACK_URL must be an absolute URL when enabled.");
  }
  if (!/^https?:\/\//i.test(config.returnUrl)) {
    throwWith400("DUITKU_RETURN_URL must be an absolute URL when enabled.");
  }
  return config;
};

export const buildDuitkuCreateInvoiceUrl = (config: DuitkuConfig) =>
  `${config.baseUrl}${config.createInvoicePath}`;
