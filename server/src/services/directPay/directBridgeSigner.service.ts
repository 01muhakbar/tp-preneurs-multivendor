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

export const verifyDirectBridgeToken = (input: {
  providedSecret?: string | null;
  secret: string;
}): { valid: boolean; reason?: string } => {
  const secret = String(input.secret || "").trim();
  if (!secret) return { valid: false, reason: "BRIDGE_SECRET_NOT_CONFIGURED" };
  const provided = String(input.providedSecret || "").trim();
  if (!provided) return { valid: false, reason: "BRIDGE_TOKEN_MISSING" };

  const a = Buffer.from(provided, "utf8");
  const b = Buffer.from(secret, "utf8");
  if (a.length !== b.length) return { valid: false, reason: "INVALID_BRIDGE_TOKEN" };
  return timingSafeEqual(a, b) ? { valid: true } : { valid: false, reason: "INVALID_BRIDGE_TOKEN" };
};

export type BridgeNotificationClassification = {
  decision: "CREDIT" | "IGNORE_DEBIT" | "IGNORE_NON_PAYMENT";
  reason: string;
  matchedRule?: string;
};

const NON_PAYMENT_PATTERNS: Array<{ rule: string; regex: RegExp }> = [
  { rule: "OTP_OR_VERIFICATION", regex: /\b(otp|kode\s*verifikasi|verification\s*code|kode\s*rahasia|jangan\s*berikan\s*kode)\b/i },
  { rule: "PROMO_OR_CASHBACK", regex: /\b(promo|diskon|voucher|cashback\s*hingga|cashback\s*s\/?d|gratis\s*ongkir|kupon|hadiah|menangkan|undian|klaim\s*sekarang|hemat\s*hingga)\b/i },
  { rule: "BILL_OR_REMINDER", regex: /\b(tagihan\s*anda|jatuh\s*tempo|bayar\s*sekarang|yuk\s*bayar|pengingat\s*pembayaran|cicilan)\b/i },
];

const OUTGOING_DEBIT_PATTERNS: Array<{ rule: string; regex: RegExp }> = [
  { rule: "DEBIT_TRANSFER_OUT", regex: /\b(transfer\s*(?:berhasil\s*)?(?:ke|dikirim)|kirim\s*(?:uang|dana|saldo)|berhasil\s*dikirim|terkirim\s*ke)\b/i },
  { rule: "DEBIT_PAYMENT_OUT", regex: /\b(anda\s*(?:telah\s*)?(?:membayar|melakukan\s*pembayaran)|pembayaran\s*(?:anda\s*)?(?:ke|di|berhasil\s*ke)|bayar\s*(?:ke|di|tagihan)|transaksi\s*keluar|dana\s*keluar|uang\s*keluar)\b/i },
  { rule: "DEBIT_WITHDRAW_OR_PURCHASE", regex: /\b(penarikan\s*(?:dana|saldo|tunai)|tarik\s*(?:dana|saldo|tunai)|pembelian\s*(?:berhasil|pulsa|paket|token)|debit\s*(?:sebesar|rp|idr)|saldo\s*berkurang|potongan\s*biaya)\b/i },
];

const INCOMING_CREDIT_PATTERNS: Array<{ rule: string; regex: RegExp }> = [
  { rule: "CREDIT_QRIS_RECEIVED", regex: /\b(pembayaran\s*qris|qris\s*(?:masuk|diterima|berhasil)|pembayaran\s*(?:berhasil\s*)?diterima|telah\s*menerima\s*pembayaran|menerima\s*(?:pembayaran|dana|uang|transfer))\b/i },
  { rule: "CREDIT_INCOMING_FUNDS", regex: /\b(dana\s*masuk|uang\s*masuk|transfer\s*masuk|saldo\s*masuk|pemasukan|transaksi\s*masuk|mutasi\s*kredit|kredit\s*(?:sebesar|rp|idr)|cr\s*(?:rp|idr))\b/i },
  { rule: "CREDIT_GENERIC_RECEIVED", regex: /\b(berhasil\s*diterima|diterima\s*(?:dari|sebesar|rp|idr)|received\s*(?:payment|transfer|rp|idr)|incoming\s*transfer|payment\s*received|credited)\b/i },
  { rule: "CREDIT_MERCHANT_SETTLE", regex: /\b(transaksi\s*merchant|pembayaran\s*pelanggan|pesanan\s*dibayar|dana\s*bisnis|gobiz|qris\s*akbar)\b/i },
];

/**
 * Classifies incoming Android / Gmail bridge notifications to ensure ONLY verified
 * incoming credit transactions can trigger automatic order settlement.
 * Rejects outgoing transfers, debits, OTP codes, promos, and bill reminders.
 */
export const classifyIncomingPaymentNotification = (input: {
  appPackage?: string | null;
  title?: string | null;
  text?: string | null;
}): BridgeNotificationClassification => {
  const combined = `${String(input.title || "")} ${String(input.text || "")}`.trim();
  if (!combined) {
    return {
      decision: "IGNORE_NON_PAYMENT",
      reason: "EMPTY_NOTIFICATION_TEXT",
    };
  }

  for (const item of NON_PAYMENT_PATTERNS) {
    if (item.regex.test(combined)) {
      return {
        decision: "IGNORE_NON_PAYMENT",
        reason: `NON_PAYMENT_${item.rule}`,
        matchedRule: item.rule,
      };
    }
  }

  for (const item of OUTGOING_DEBIT_PATTERNS) {
    if (item.regex.test(combined)) {
      return {
        decision: "IGNORE_DEBIT",
        reason: `OUTGOING_${item.rule}`,
        matchedRule: item.rule,
      };
    }
  }

  for (const item of INCOMING_CREDIT_PATTERNS) {
    if (item.regex.test(combined)) {
      return {
        decision: "CREDIT",
        reason: "INCOMING_CREDIT_CONFIRMED",
        matchedRule: item.rule,
      };
    }
  }

  return {
    decision: "IGNORE_NON_PAYMENT",
    reason: "NO_INCOMING_CREDIT_SIGNAL",
  };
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
