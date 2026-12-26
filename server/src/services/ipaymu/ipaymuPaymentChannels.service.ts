import type { IpaymuChannelCategory, IpaymuChannelOption } from "./ipaymuTypes.js";

/**
 * Curated fallback payment channels matching iPaymu API v2 documentation
 * (used if live GET /api/v2/payment-channels is temporarily unreachable or unconfigured).
 */
export const FALLBACK_IPAYMU_CHANNEL_OPTIONS: IpaymuChannelOption[] = [
  { code: "qris:mpm", paymentMethod: "qris", paymentChannel: "mpm", label: "QRIS (Semua E-Wallet & M-Banking)", mark: "QRIS", tone: "qris", category: "QRIS", sortOrder: 5 },
  { code: "va:bca", paymentMethod: "va", paymentChannel: "bca", label: "BCA VA", mark: "BCA", tone: "bca", category: "Virtual Account", sortOrder: 10 },
  { code: "va:bni", paymentMethod: "va", paymentChannel: "bni", label: "BNI VA", mark: "BNI", tone: "bni", category: "Virtual Account", sortOrder: 20 },
  { code: "va:bri", paymentMethod: "va", paymentChannel: "bri", label: "BRI VA", mark: "BRI", tone: "bri", category: "Virtual Account", sortOrder: 30 },
  { code: "va:mandiri", paymentMethod: "va", paymentChannel: "mandiri", label: "Mandiri VA", mark: "MDR", tone: "mandiri", category: "Virtual Account", sortOrder: 40 },
  { code: "va:bsi", paymentMethod: "va", paymentChannel: "bsi", label: "BSI VA", mark: "BSI", tone: "bsi", category: "Virtual Account", sortOrder: 50 },
  { code: "va:permata", paymentMethod: "va", paymentChannel: "permata", label: "Permata VA", mark: "PRM", tone: "permata", category: "Virtual Account", sortOrder: 60 },
  { code: "va:cimb", paymentMethod: "va", paymentChannel: "cimb", label: "CIMB Niaga VA", mark: "CIMB", tone: "cimb", category: "Virtual Account", sortOrder: 70 },
  { code: "va:danamon", paymentMethod: "va", paymentChannel: "danamon", label: "Danamon VA", mark: "BDMN", tone: "default", category: "Virtual Account", sortOrder: 75 },
  { code: "va:bmi", paymentMethod: "va", paymentChannel: "bmi", label: "Muamalat VA", mark: "BMI", tone: "default", category: "Virtual Account", sortOrder: 80 },
  { code: "va:btn", paymentMethod: "va", paymentChannel: "btn", label: "BTN VA", mark: "BTN", tone: "default", category: "Virtual Account", sortOrder: 85 },
  { code: "va:bag", paymentMethod: "va", paymentChannel: "bag", label: "BAG VA", mark: "BAG", tone: "default", category: "Virtual Account", sortOrder: 90 },
  { code: "cstore:indomaret", paymentMethod: "cstore", paymentChannel: "indomaret", label: "Indomaret", mark: "IDM", tone: "indomaret", category: "Retail", sortOrder: 210 },
  { code: "cstore:alfamart", paymentMethod: "cstore", paymentChannel: "alfamart", label: "Alfamart", mark: "ALFA", tone: "retail", category: "Retail", sortOrder: 220 },
];

const DIRECT_PAYMENT_SUPPORTED_METHODS = new Set(["va", "banktransfer", "qris", "cstore"]);

/**
 * Determines whether a selected iPaymu paymentMethod supports Direct Payment API
 * (`POST /api/v2/payment/direct`) to immediately issue VA numbers, QRIS codes, or retail codes
 * without forcing the buyer to re-select their bank on iPaymu's hosted page.
 */
export const supportsIpaymuDirectPayment = (
  paymentMethod?: string | null,
  paymentChannel?: string | null
): boolean => {
  const m = normalizeIpaymuMethod(paymentMethod);
  const c = normalizeIpaymuChannel(paymentChannel);
  if (!m || !c) return false;
  return DIRECT_PAYMENT_SUPPORTED_METHODS.has(m);
};

/**
 * Normalizes paymentChannel for iPaymu Direct Payment API v2.
 * In iPaymu Direct API v2, QRIS uses paymentMethod="qris" and paymentChannel="mpm" (or live channel code).
 */
export const normalizeIpaymuDirectChannelForApi = (
  paymentMethod?: string | null,
  paymentChannel?: string | null
): { paymentMethod: string | null; paymentChannel: string | null } => {
  const m = normalizeIpaymuMethod(paymentMethod);
  let c = normalizeIpaymuChannel(paymentChannel);
  if (m === "qris" && (c === "qris" || c === "nobu" || !c)) {
    c = "mpm";
  }
  return { paymentMethod: m, paymentChannel: c };
};

export const serializeIpaymuDirectInstruction = (
  payload: import("./ipaymuTypes.js").IpaymuDirectInstructionPayload
): string => JSON.stringify(payload);

export const parseIpaymuDirectInstruction = (
  raw: unknown
): import("./ipaymuTypes.js").IpaymuDirectInstructionPayload | null => {
  if (!raw) return null;
  let parsed: any = raw;
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed.startsWith("{")) return null;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      return null;
    }
  }
  if (!parsed || typeof parsed !== "object" || parsed.type !== "IPAYMU_DIRECT") {
    return null;
  }
  return {
    type: "IPAYMU_DIRECT",
    transactionId: parsed.transactionId ? String(parsed.transactionId) : null,
    sessionId: parsed.sessionId ? String(parsed.sessionId) : null,
    referenceId: parsed.referenceId ? String(parsed.referenceId) : null,
    via: String(parsed.via || "").trim().toLowerCase(),
    channel: String(parsed.channel || "").trim().toLowerCase(),
    channelLabel: String(parsed.channelLabel || "iPaymu").trim(),
    paymentNo: parsed.paymentNo ? String(parsed.paymentNo).trim() : null,
    paymentName: parsed.paymentName ? String(parsed.paymentName).trim() : null,
    qrString: parsed.qrString ? String(parsed.qrString).trim() : null,
    qrImage: parsed.qrImage ? String(parsed.qrImage).trim() : null,
    qrTemplate: parsed.qrTemplate ? String(parsed.qrTemplate).trim() : null,
    total: Number(parsed.total || 0),
    subTotal: Number(parsed.subTotal || 0),
    fee: Number(parsed.fee || 0),
    expired: parsed.expired ? String(parsed.expired).trim() : null,
    note: parsed.note ? String(parsed.note).trim() : null,
  };
};

const CHANNEL_BRAND_HINTS: Record<string, { mark: string; tone: string }> = {
  bca: { mark: "BCA", tone: "bca" },
  bni: { mark: "BNI", tone: "bni" },
  bri: { mark: "BRI", tone: "bri" },
  mandiri: { mark: "MDR", tone: "mandiri" },
  bsi: { mark: "BSI", tone: "bsi" },
  permata: { mark: "PRM", tone: "permata" },
  cimb: { mark: "CIMB", tone: "cimb" },
  danamon: { mark: "BDMN", tone: "default" },
  bmi: { mark: "BMI", tone: "default" },
  bag: { mark: "BAG", tone: "default" },
  btn: { mark: "BTN", tone: "default" },
  bpd_bali: { mark: "BPD", tone: "default" },
  qris: { mark: "QRIS", tone: "qris" },
  mpm: { mark: "QRIS", tone: "qris" },
  indomaret: { mark: "IDM", tone: "indomaret" },
  alfamart: { mark: "ALFA", tone: "retail" },
  dana: { mark: "DANA", tone: "dana" },
  ovo: { mark: "OVO", tone: "ovo" },
  shopeepay: { mark: "SPay", tone: "qris" },
  linkaja: { mark: "LINK", tone: "default" },
  cc: { mark: "CARD", tone: "default" },
  akulaku: { mark: "AKU", tone: "default" },
};

const METHOD_CATEGORY_MAP: Record<string, IpaymuChannelCategory> = {
  va: "Virtual Account",
  banktransfer: "Virtual Account",
  qris: "QRIS",
  cstore: "Retail",
  ewallet: "E-Wallet",
  cc: "Card",
  creditcard: "Card",
  paylater: "Paylater",
  akulaku: "Paylater",
};

const METHOD_SORT_BASE: Record<string, number> = {
  va: 10,
  qris: 100,
  ewallet: 150,
  cstore: 200,
  cc: 300,
  paylater: 350,
};

export const normalizeIpaymuMethod = (value: unknown): string | null => {
  const normalized = String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "");
  return normalized || null;
};

export const normalizeIpaymuChannel = (value: unknown): string | null => {
  const normalized = String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "");
  return normalized || null;
};

export const buildIpaymuCompoundChannelCode = (
  paymentMethod: unknown,
  paymentChannel: unknown
): string | null => {
  const m = normalizeIpaymuMethod(paymentMethod);
  const c = normalizeIpaymuChannel(paymentChannel);
  if (m && c) return `${m}:${c}`;
  return c || m || null;
};

export const parseIpaymuCompoundChannelCode = (
  raw: unknown
): { paymentMethod: string | null; paymentChannel: string | null } => {
  const text = String(raw ?? "").trim().toLowerCase();
  if (!text) return { paymentMethod: null, paymentChannel: null };
  if (text.includes(":")) {
    const [methodPart, channelPart] = text.split(":", 2);
    return {
      paymentMethod: normalizeIpaymuMethod(methodPart),
      paymentChannel: normalizeIpaymuChannel(channelPart),
    };
  }
  const matched = FALLBACK_IPAYMU_CHANNEL_OPTIONS.find(
    (opt) => opt.paymentChannel === text || opt.code === text
  );
  if (matched) {
    return {
      paymentMethod: matched.paymentMethod,
      paymentChannel: matched.paymentChannel,
    };
  }
  return { paymentMethod: null, paymentChannel: normalizeIpaymuChannel(text) };
};

export const normalizeDynamicIpaymuChannels = (rawData: unknown): IpaymuChannelOption[] => {
  if (!Array.isArray(rawData)) return [];
  const results: IpaymuChannelOption[] = [];
  const seen = new Set<string>();

  for (const group of rawData as any[]) {
    const methodCode = normalizeIpaymuMethod(group?.Code ?? group?.code);
    if (!methodCode) continue;
    // Skip COD or unsupported internal methods
    if (methodCode === "cod" || methodCode === "escrow") continue;

    const category: IpaymuChannelCategory =
      METHOD_CATEGORY_MAP[methodCode] || "Virtual Account";
    const baseOrder = METHOD_SORT_BASE[methodCode] ?? 400;
    const channels = Array.isArray(group?.Channels ?? group?.channels)
      ? group.Channels ?? group.channels
      : [];

    channels.forEach((ch: any, idx: number) => {
      const channelCode = normalizeIpaymuChannel(ch?.Code ?? ch?.code);
      if (!channelCode) return;
      const featureStatus = String(ch?.FeatureStatus ?? ch?.featureStatus ?? "active")
        .trim()
        .toLowerCase();
      const healthStatus = String(ch?.HealthStatus ?? ch?.healthStatus ?? "online")
        .trim()
        .toLowerCase();
      if (featureStatus !== "active" && featureStatus !== "enabled") return;
      if (healthStatus === "offline" || healthStatus === "maintenance") return;

      const compound = `${methodCode}:${channelCode}`;
      if (seen.has(compound)) return;
      seen.add(compound);

      const hint = CHANNEL_BRAND_HINTS[channelCode] || {
        mark: channelCode.toUpperCase().slice(0, 4),
        tone: methodCode === "qris" ? "qris" : "default",
      };
      const rawName = String(ch?.Description || ch?.Name || channelCode.toUpperCase()).trim();
      const label =
        methodCode === "va" && !/va|virtual account/i.test(rawName)
          ? `${rawName} VA`
          : rawName;
      const feeObj = ch?.TransactionFee ?? ch?.transactionFee ?? null;
      const actualFee = Number(feeObj?.ActualFee ?? feeObj?.actualFee);

      results.push({
        code: compound,
        paymentMethod: methodCode,
        paymentChannel: channelCode,
        label,
        mark: hint.mark,
        tone: hint.tone,
        category,
        logo: ch?.Logo ? String(ch.Logo) : null,
        fee: Number.isFinite(actualFee) ? actualFee : null,
        feeType: feeObj?.ActualFeeType ? String(feeObj.ActualFeeType) : null,
        healthStatus,
        sortOrder: baseOrder + idx,
      });
    });
  }

  return results.sort((a, b) => a.sortOrder - b.sortOrder);
};

export const resolveIpaymuPaymentMethodDisplay = (input: {
  paymentCode?: string | null;
  via?: string | null;
  channel?: string | null;
  fallback?: string;
}): string => {
  const compound =
    buildIpaymuCompoundChannelCode(input.via, input.channel) ||
    String(input.paymentCode || "").trim().toLowerCase();

  if (compound) {
    const normalizedChannel = String(input.channel || "").trim().toLowerCase();
    const normalizedVia = String(input.via || "").trim().toLowerCase();
    const matched = FALLBACK_IPAYMU_CHANNEL_OPTIONS.find(
      (opt) =>
        opt.code === compound ||
        opt.paymentChannel === compound ||
        (normalizedChannel && opt.paymentChannel === normalizedChannel) ||
        (normalizedVia === "qris" && opt.paymentMethod === "qris")
    );
    if (matched) {
      return `iPaymu - ${matched.label}`;
    }
    const clean = compound.replace(/^[^:]+:/, "").toUpperCase();
    return `iPaymu (${clean})`;
  }

  return input.fallback || "iPaymu";
};

// Simple 15-minute TTL cache keyed by `${environment}:${va}`
type ChannelCacheEntry = {
  expiresAt: number;
  channels: IpaymuChannelOption[];
  source: "live" | "fallback";
};

const CHANNEL_CACHE_TTL_MS = 15 * 60 * 1000;
const channelCache = new Map<string, ChannelCacheEntry>();

export const getCachedIpaymuChannels = (cacheKey: string) => {
  const entry = channelCache.get(cacheKey);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    channelCache.delete(cacheKey);
    return null;
  }
  return entry;
};

export const setCachedIpaymuChannels = (
  cacheKey: string,
  channels: IpaymuChannelOption[],
  source: "live" | "fallback"
) => {
  channelCache.set(cacheKey, {
    expiresAt: Date.now() + CHANNEL_CACHE_TTL_MS,
    channels,
    source,
  });
};

export const clearIpaymuChannelCache = () => {
  channelCache.clear();
};
