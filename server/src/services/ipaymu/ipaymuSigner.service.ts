import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const sha256LowerHex = (input: string | Buffer) =>
  createHash("sha256").update(input).digest("hex").toLowerCase();

export const hmacSha256LowerHex = (message: string | Buffer, secret: string) =>
  createHmac("sha256", secret).update(message).digest("hex").toLowerCase();

const pad2 = (n: number) => String(n).padStart(2, "0");

/**
 * Formats a Date into iPaymu API v2 14-digit timestamp format: YYYYMMDDHHmmss
 */
export const formatIpaymuTimestamp = (date: Date = new Date()): string => {
  const year = date.getFullYear();
  const month = pad2(date.getMonth() + 1);
  const day = pad2(date.getDate());
  const hours = pad2(date.getHours());
  const minutes = pad2(date.getMinutes());
  const seconds = pad2(date.getSeconds());
  return `${year}${month}${day}${hours}${minutes}${seconds}`;
};

/**
 * Generates iPaymu API v2 request signature:
 *   bodyHash = lowercase(sha256(bodyJson))   (use "{}" for GET requests)
 *   stringToSign = "${METHOD}:${VA}:${bodyHash}:${API_KEY}"
 *   signature = lowercase(hmac_sha256(stringToSign, API_KEY))
 */
export const buildIpaymuRequestSignature = (input: {
  method: "GET" | "POST" | string;
  va: string;
  apiKey: string;
  body?: unknown;
}) => {
  const method = String(input.method || "POST").trim().toUpperCase();
  const va = String(input.va || "").trim();
  const apiKey = String(input.apiKey || "").trim();
  if (!va) throw new Error("iPaymu VA is required for signature generation.");
  if (!apiKey) throw new Error("iPaymu API Key is required for signature generation.");

  const bodyJson =
    method === "GET"
      ? "{}"
      : typeof input.body === "string"
        ? input.body
        : JSON.stringify(input.body ?? {});

  const bodyHash = sha256LowerHex(bodyJson);
  const stringToSign = `${method}:${va}:${bodyHash}:${apiKey}`;
  return hmacSha256LowerHex(stringToSign, apiKey);
};

export const buildIpaymuRequestHeaders = (input: {
  method: "GET" | "POST" | string;
  va: string;
  apiKey: string;
  body?: unknown;
  now?: Date;
}) => {
  const va = String(input.va || "").trim();
  const signature = buildIpaymuRequestSignature({
    method: input.method,
    va,
    apiKey: input.apiKey,
    body: input.body,
  });
  const timestamp = formatIpaymuTimestamp(input.now ?? new Date());

  return {
    "Content-Type": "application/json",
    Accept: "application/json",
    va,
    signature,
    timestamp,
  };
};

const safeHexEqual = (left: string, right: string) => {
  const a = Buffer.from(String(left || "").trim().toLowerCase(), "utf8");
  const b = Buffer.from(String(right || "").trim().toLowerCase(), "utf8");
  if (a.length === 0 || a.length !== b.length) return false;
  return timingSafeEqual(a, b);
};

const buildSortedJsonString = (fields?: Record<string, string> | null): string | null => {
  if (!fields || typeof fields !== "object") return null;
  const keys = Object.keys(fields).sort();
  if (keys.length === 0) return null;
  const sortedObj: Record<string, string> = {};
  for (const key of keys) {
    sortedObj[key] = fields[key];
  }
  return JSON.stringify(sortedObj);
};

/**
 * Verifies iPaymu callback X-Signature header (HMAC-SHA256 using merchant VA as secret key,
 * per https://docs.ipaymu.com/id). Supports both raw body verification and canonical
 * alphabetically sorted JSON payload (`ksort` + `json_encode`) for form-urlencoded webhooks.
 */
export const verifyIpaymuCallbackSignature = (input: {
  rawBody: Buffer;
  parsedFields?: Record<string, string> | null;
  headerSignature?: string | null;
  va: string;
  apiKey?: string;
}): { valid: boolean; provided: boolean } => {
  const providedSig = String(input.headerSignature || "").trim().toLowerCase();
  if (!providedSig) {
    return { valid: false, provided: false };
  }

  const va = String(input.va || "").trim();
  const apiKey = String(input.apiKey || "").trim();
  const sortedJson = buildSortedJsonString(input.parsedFields);
  const candidates: string[] = [];

  if (va) {
    candidates.push(hmacSha256LowerHex(input.rawBody, va));
    if (sortedJson) {
      candidates.push(hmacSha256LowerHex(sortedJson, va));
    }
  }
  if (apiKey) {
    candidates.push(hmacSha256LowerHex(input.rawBody, apiKey));
    if (sortedJson) {
      candidates.push(hmacSha256LowerHex(sortedJson, apiKey));
    }
  }

  const valid = candidates.some((expected) => safeHexEqual(providedSig, expected));
  return { valid, provided: true };
};
