import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const sha256LowerHex = (input: string | Buffer) =>
  createHash("sha256").update(input).digest("hex").toLowerCase();

export const hmacSha256LowerHex = (message: string | Buffer, secret: string) =>
  createHmac("sha256", secret).update(message).digest("hex").toLowerCase();

export const buildDirectBridgeSignature = (input: {
  timestamp: string;
  rawBody: string | Buffer;
  secret: string;
}): string => {
  const bodyStr = Buffer.isBuffer(input.rawBody)
    ? input.rawBody.toString("utf8")
    : String(input.rawBody || "");
  const message = `${String(input.timestamp || "").trim()}.${bodyStr}`;
  return hmacSha256LowerHex(message, input.secret);
};

const safeHexEqual = (left: string, right: string) => {
  const a = Buffer.from(String(left || "").trim().toLowerCase(), "utf8");
  const b = Buffer.from(String(right || "").trim().toLowerCase(), "utf8");
  if (a.length === 0 || a.length !== b.length) return false;
  return timingSafeEqual(a, b);
};

export const verifyDirectBridgeSignature = (input: {
  timestamp?: string | null;
  rawBody: Buffer | string;
  signature?: string | null;
  secret: string;
  maxSkewSeconds?: number;
  nowMs?: number;
}): { valid: boolean; reason?: string } => {
  const secret = String(input.secret || "").trim();
  if (!secret) return { valid: false, reason: "BRIDGE_SECRET_NOT_CONFIGURED" };

  const signature = String(input.signature || "").trim().toLowerCase();
  if (!signature) return { valid: false, reason: "SIGNATURE_MISSING" };

  const timestamp = String(input.timestamp || "").trim();
  const maxSkewSeconds = input.maxSkewSeconds ?? 300;
  const nowMs = input.nowMs ?? Date.now();

  if (timestamp) {
    const parsedMs = /^\d{10}$/.test(timestamp)
      ? Number(timestamp) * 1000
      : /^\d{13}$/.test(timestamp)
        ? Number(timestamp)
        : Date.parse(timestamp);
    if (!Number.isFinite(parsedMs)) {
      return { valid: false, reason: "INVALID_TIMESTAMP" };
    }
    const skewSec = Math.abs(nowMs - parsedMs) / 1000;
    if (skewSec > maxSkewSeconds) {
      return { valid: false, reason: "TIMESTAMP_EXPIRED" };
    }
  }

  const expectedWithTs = buildDirectBridgeSignature({
    timestamp,
    rawBody: input.rawBody,
    secret,
  });
  const expectedRawOnly = hmacSha256LowerHex(input.rawBody, secret);

  if (safeHexEqual(signature, expectedWithTs) || (!timestamp && safeHexEqual(signature, expectedRawOnly))) {
    return { valid: true };
  }

  return { valid: false, reason: "INVALID_SIGNATURE" };
};

/**
 * Extracts an integer IDR amount from Indonesian bank / QRIS / e-wallet notification text.
 * Supports formats such as:
 *   "Rp 28.147", "Rp28.147,00", "IDR 150,231.00", "Rp 1.250.345", "sebesar 28147"
 */
export const parseIndonesianRupiahAmount = (input: {
  explicitAmount?: unknown;
  text?: string | null;
  title?: string | null;
}): number | null => {
  if (input.explicitAmount !== undefined && input.explicitAmount !== null && input.explicitAmount !== "") {
    const cleaned = String(input.explicitAmount)
      .trim()
      .replace(/^rp\.?\s*/i, "")
      .replace(/^idr\s*/i, "")
      .replace(/,00$/, "")
      .replace(/\.00$/, "")
      .replace(/[.,\s]/g, "");
    const num = Number(cleaned);
    if (Number.isSafeInteger(num) && num > 0) return num;
  }

  const combined = `${String(input.title || "")} ${String(input.text || "")}`.trim();
  if (!combined) return null;

  // Priority 1: Explicit currency prefix ("Rp 28.147", "Rp28.147,00", "IDR 28,147.00")
  const currencyRegex = /(?:rp\.?|idr)\s*([0-9]{1,3}(?:[.,][0-9]{3})+|[0-9]{3,12})(?:[.,](\d{2}))?(?!\d)/gi;
  const currencyMatch = currencyRegex.exec(combined);
  if (currencyMatch && currencyMatch[1]) {
    const digits = currencyMatch[1].replace(/[.,]/g, "");
    const num = Number(digits);
    if (Number.isSafeInteger(num) && num > 0) return num;
  }

  // Priority 2: Formatted thousand-separated number ("28.147" or "1.250.345")
  const groupedRegex = /\b([0-9]{1,3}(?:\.[0-9]{3})+)(?:,00)?\b/g;
  const groupedMatch = groupedRegex.exec(combined);
  if (groupedMatch && groupedMatch[1]) {
    const digits = groupedMatch[1].replace(/\./g, "");
    const num = Number(digits);
    if (Number.isSafeInteger(num) && num >= 100) return num;
  }

  // Priority 3: Standalone 4-10 digit integer after payment keywords
  const keywordRegex = /(?:sebesar|nominal|jumlah|transfer|masuk|bayar|terima)\s*:?\s*([0-9]{3,10})\b/i;
  const kwMatch = keywordRegex.exec(combined);
  if (kwMatch && kwMatch[1]) {
    const num = Number(kwMatch[1]);
    if (Number.isSafeInteger(num) && num >= 100) return num;
  }

  return null;
};
