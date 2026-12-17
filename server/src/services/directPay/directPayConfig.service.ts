import type {
  DirectBridgeAuthMode,
  DirectChannelType,
  DirectPayChannelConfig,
  DirectPayConfig,
} from "./directPayTypes.js";

const trim = (value: unknown) => String(value ?? "").trim();

const toBool = (value: unknown, fallback = false) => {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value !== 0;
  const normalized = trim(value).toLowerCase();
  if (["1", "true", "yes", "on"].includes(normalized)) return true;
  if (["0", "false", "no", "off"].includes(normalized)) return false;
  return fallback;
};

const toInt = (value: unknown, fallback: number, min: number, max: number) => {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, Math.round(num)));
};

const TONE_HINTS: Record<string, { mark: string; tone: string }> = {
  qris: { mark: "QRIS", tone: "qris" },
  bca: { mark: "BCA", tone: "bca" },
  bni: { mark: "BNI", tone: "bni" },
  bri: { mark: "BRI", tone: "bri" },
  mandiri: { mark: "MDR", tone: "mandiri" },
  bsi: { mark: "BSI", tone: "bsi" },
  permata: { mark: "PRM", tone: "permata" },
  cimb: { mark: "CIMB", tone: "cimb" },
  seabank: { mark: "SEA", tone: "default" },
  dana: { mark: "DANA", tone: "dana" },
  ovo: { mark: "OVO", tone: "ovo" },
  gopay: { mark: "GPY", tone: "default" },
  shopeepay: { mark: "SPay", tone: "qris" },
};

export const normalizeDirectChannelType = (value: unknown): DirectChannelType => {
  const upper = trim(value).toUpperCase();
  if (upper === "BANK") return "BANK";
  if (upper === "EWALLET" || upper === "E_WALLET" || upper === "E-WALLET") return "EWALLET";
  return "QRIS";
};

export const normalizeDirectBridgeAuthMode = (value: unknown): DirectBridgeAuthMode => {
  const upper = trim(value).toUpperCase();
  if (upper === "KEY_AND_TOKEN") return "KEY_AND_TOKEN";
  return "HMAC_STRICT";
};

export const sanitizeDirectPayChannels = (rawChannels: unknown): DirectPayChannelConfig[] => {
  if (!Array.isArray(rawChannels)) return [];
  const seen = new Set<string>();
  const output: DirectPayChannelConfig[] = [];

  rawChannels.forEach((raw: any, index: number) => {
    if (!raw || typeof raw !== "object") return;
    const type = normalizeDirectChannelType(raw.type);
    const code =
      trim(raw.code)
        .toLowerCase()
        .replace(/[^a-z0-9_-]/g, "") || (type === "QRIS" ? "qris" : `ch_${index + 1}`);
    const id =
      trim(raw.id)
        .replace(/[^a-zA-Z0-9_-]/g, "")
        .slice(0, 64) || `${type.toLowerCase()}_${code}_${index + 1}`;
    if (seen.has(id)) return;
    seen.add(id);

    const hint = TONE_HINTS[code] || {
      mark: code.toUpperCase().slice(0, 4),
      tone: type === "QRIS" ? "qris" : "default",
    };

    const rawKeywords = Array.isArray(raw.matchKeywords)
      ? raw.matchKeywords
      : typeof raw.matchKeywords === "string"
        ? raw.matchKeywords.split(",")
        : [];
    const matchKeywords = rawKeywords
      .map((k: unknown) => trim(k))
      .filter(Boolean)
      .slice(0, 12);

    output.push({
      id,
      type,
      code,
      label: trim(raw.label) || (type === "QRIS" ? "QRIS Dinamis Platform" : `Transfer ${code.toUpperCase()}`),
      mark: trim(raw.mark).slice(0, 6) || hint.mark,
      tone: trim(raw.tone) || hint.tone,
      enabled: toBool(raw.enabled, true),
      accountNumber: trim(raw.accountNumber).slice(0, 80),
      accountName: trim(raw.accountName).slice(0, 120),
      merchantName: trim(raw.merchantName).slice(0, 120),
      qrisStaticPayload: trim(raw.qrisStaticPayload).slice(0, 2048),
      qrImageUrl: trim(raw.qrImageUrl).slice(0, 2048),
      instructionText: trim(raw.instructionText).slice(0, 1000),
      matchKeywords,
    });
  });

  return output;
};

export const isDirectChannelUsable = (ch: DirectPayChannelConfig): boolean => {
  if (!ch.enabled) return false;
  if (ch.type === "QRIS") {
    return Boolean(ch.qrisStaticPayload || ch.qrImageUrl);
  }
  return Boolean(ch.accountNumber && ch.accountName);
};

export const resolveDirectPayEnvFallback = (
  env: NodeJS.ProcessEnv = process.env
): {
  hasEnvConfig: boolean;
  enabled: boolean;
  uniqueCodeEnabled: boolean;
  uniqueCodeMin: number;
  uniqueCodeMax: number;
  expiryMinutes: number;
  allowManualProofFallback: boolean;
  bridgeEnabled: boolean;
  bridgeAuthMode: DirectBridgeAuthMode;
  bridgeApiKey: string;
  bridgeWebhookSecret: string;
  channels: DirectPayChannelConfig[];
} => {
  let envChannels: DirectPayChannelConfig[] = [];
  const rawChannelsJson = trim(env.DIRECT_PAY_CHANNELS_JSON);
  if (rawChannelsJson) {
    try {
      const parsed = JSON.parse(rawChannelsJson);
      envChannels = sanitizeDirectPayChannels(parsed);
    } catch {
      envChannels = [];
    }
  }

  const envQrisPayload = trim(env.DIRECT_PAY_QRIS_STATIC_PAYLOAD);
  if (envChannels.length === 0 && envQrisPayload) {
    envChannels = sanitizeDirectPayChannels([
      {
        id: "qris_env_primary",
        type: "QRIS",
        code: "qris",
        label: trim(env.DIRECT_PAY_QRIS_LABEL) || "QRIS Dinamis TP Preneurs",
        merchantName: trim(env.DIRECT_PAY_QRIS_MERCHANT_NAME) || "TP PRENEURS",
        qrisStaticPayload: envQrisPayload,
        enabled: true,
        matchKeywords: trim(env.DIRECT_PAY_QRIS_MATCH_KEYWORDS) || "QRIS, GOPAY, DANA, OVO",
      },
    ]);
  }

  const bridgeApiKey = trim(env.DIRECT_PAY_BRIDGE_API_KEY);
  const bridgeWebhookSecret = trim(env.DIRECT_PAY_BRIDGE_WEBHOOK_SECRET);
  const uniqueCodeMin = toInt(env.DIRECT_PAY_UNIQUE_CODE_MIN, 1, 1, 900);
  const uniqueCodeMax = toInt(env.DIRECT_PAY_UNIQUE_CODE_MAX, 999, Math.max(uniqueCodeMin, 10), 9999);
  const hasEnvConfig = Boolean(
    trim(env.DIRECT_PAY_ENABLED) ||
      envChannels.length > 0 ||
      bridgeApiKey ||
      bridgeWebhookSecret
  );

  return {
    hasEnvConfig,
    enabled: toBool(env.DIRECT_PAY_ENABLED, envChannels.length > 0),
    uniqueCodeEnabled: toBool(env.DIRECT_PAY_UNIQUE_CODE_ENABLED, true),
    uniqueCodeMin,
    uniqueCodeMax,
    expiryMinutes: toInt(env.DIRECT_PAY_EXPIRY_MINUTES, 60, 10, 1440),
    allowManualProofFallback: toBool(env.DIRECT_PAY_ALLOW_MANUAL_PROOF_FALLBACK, true),
    bridgeEnabled: toBool(env.DIRECT_PAY_BRIDGE_ENABLED, Boolean(bridgeWebhookSecret)),
    bridgeAuthMode: normalizeDirectBridgeAuthMode(env.DIRECT_PAY_BRIDGE_AUTH_MODE),
    bridgeApiKey,
    bridgeWebhookSecret,
    channels: envChannels,
  };
};

export const resolveDirectPayConfig = (
  env: NodeJS.ProcessEnv = process.env,
  dbSettings?: any,
  options?: { bypassRouting?: boolean }
): DirectPayConfig => {
  const dp = dbSettings?.payments?.platformDirect || {};
  const envFallback = resolveDirectPayEnvFallback(env);
  const routingMode = trim(
    dbSettings?.payments?.gatewayRoutingMode || env.PAYMENT_ROUTING_MODE || "SINGLE_PRIMARY"
  ).toUpperCase();
  const primaryGateway = trim(
    dbSettings?.payments?.primaryGateway || env.PAYMENT_PRIMARY_GATEWAY || "DUITKU"
  ).toUpperCase();

  const hasDbEnabled =
    dp.enabled !== undefined && dp.enabled !== null
      ? true
      : dbSettings?.payments?.platformDirectEnabled !== undefined &&
          dbSettings?.payments?.platformDirectEnabled !== null;
  const rawEnabled = hasDbEnabled
    ? toBool(dp.enabled ?? dbSettings?.payments?.platformDirectEnabled, false)
    : envFallback.enabled;

  const dbChannels = sanitizeDirectPayChannels(dp.channels);
  const channels = dbChannels.length > 0 ? dbChannels : envFallback.channels;
  const usableChannels = channels.filter(isDirectChannelUsable);

  const allowedByRouting =
    Boolean(options?.bypassRouting) ||
    routingMode !== "SINGLE_PRIMARY" ||
    primaryGateway === "PLATFORM_DIRECT";

  const bridgeApiKey = trim(dp.bridgeApiKey) || envFallback.bridgeApiKey;
  const bridgeWebhookSecret = trim(dp.bridgeWebhookSecret) || envFallback.bridgeWebhookSecret;
  const hasDbBridgeEnabled = dp.bridgeEnabled !== undefined && dp.bridgeEnabled !== null;
  const bridgeEnabled =
    (hasDbBridgeEnabled ? toBool(dp.bridgeEnabled, false) : envFallback.bridgeEnabled) &&
    Boolean(bridgeWebhookSecret);

  const uniqueCodeMin = toInt(dp.uniqueCodeMin, envFallback.uniqueCodeMin, 1, 900);
  const uniqueCodeMax = toInt(
    dp.uniqueCodeMax,
    envFallback.uniqueCodeMax,
    Math.max(uniqueCodeMin, 10),
    9999
  );

  return {
    enabled: rawEnabled && allowedByRouting && usableChannels.length > 0,
    webhookEnabled: Boolean(bridgeWebhookSecret),
    uniqueCodeEnabled: toBool(dp.uniqueCodeEnabled, envFallback.uniqueCodeEnabled),
    uniqueCodeMin,
    uniqueCodeMax,
    expiryMinutes: toInt(dp.expiryMinutes, envFallback.expiryMinutes, 10, 1440),
    allowManualProofFallback: toBool(
      dp.allowManualProofFallback,
      envFallback.allowManualProofFallback
    ),
    bridgeEnabled,
    bridgeAuthMode: normalizeDirectBridgeAuthMode(
      trim(dp.bridgeAuthMode) || envFallback.bridgeAuthMode
    ),
    bridgeApiKey,
    bridgeWebhookSecret,
    channels,
  };
};

export const toPublicDirectPayChannel = (ch: DirectPayChannelConfig) => ({
  id: ch.id,
  type: ch.type,
  code: ch.code,
  label: ch.label,
  mark: ch.mark,
  tone: ch.tone,
  category:
    ch.type === "QRIS"
      ? "QRIS Dinamis"
      : ch.type === "EWALLET"
        ? "E-Wallet Langsung"
        : "Transfer Bank Langsung",
  hasDynamicQris: ch.type === "QRIS" && Boolean(ch.qrisStaticPayload),
  accountName: ch.accountName || ch.merchantName || "",
});
