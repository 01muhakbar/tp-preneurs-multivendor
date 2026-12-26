import { sha256LowerHex, verifyIpaymuCallbackSignature } from "./ipaymuSigner.service.js";

export const IPAYMU_CALLBACK_BODY_LIMIT_BYTES = 64 * 1024;
const MAX_FIELD_COUNT = 64;
const MAX_FIELD_VALUE_LENGTH = 2048;

export type IpaymuCallbackFields = {
  trx_id?: string;
  sid?: string;
  reference_id: string;
  status: string;
  status_code: string;
  via?: string;
  channel?: string;
  total?: string;
  fee?: string;
  paid_off?: string;
  merchant?: string;
  paid_at?: string;
  [key: string]: string | undefined;
};

export type ParsedIpaymuCallback = {
  fields: IpaymuCallbackFields;
  rawBody: Buffer;
  rawBodyDigest: string;
  fieldValuesDigest: string;
  occurrenceKey: string;
  eventHash: string;
  signatureProvided: boolean;
  signatureValid: boolean;
  merchantMatchesConfig: boolean;
};

export class IpaymuCallbackParseError extends Error {
  statusCode: number;
  reason: string;
  fields?: Partial<IpaymuCallbackFields>;
  rawBodyDigest?: string;
  fieldValuesDigest?: string;

  constructor(
    reason: string,
    options: {
      statusCode?: number;
      fields?: Partial<IpaymuCallbackFields>;
      rawBodyDigest?: string;
      fieldValuesDigest?: string;
    } = {}
  ) {
    super(reason);
    this.name = "IpaymuCallbackParseError";
    this.reason = reason;
    this.statusCode = options.statusCode ?? 400;
    this.fields = options.fields;
    this.rawBodyDigest = options.rawBodyDigest;
    this.fieldValuesDigest = options.fieldValuesDigest;
  }
}

const normalizeContentType = (contentType: string | undefined) =>
  String(contentType || "")
    .split(";")[0]
    .trim()
    .toLowerCase();

const decodeFormComponent = (value: string) => {
  try {
    return decodeURIComponent(value.replace(/\+/g, " "));
  } catch {
    throw new IpaymuCallbackParseError("callback contains invalid percent encoding");
  }
};

const isDangerousKey = (key: string) =>
  key === "__proto__" || key === "constructor" || key === "prototype";

const digestFields = (fields: Record<string, string>) =>
  sha256LowerHex(
    Object.keys(fields)
      .sort()
      .map((key) => `${key}=${fields[key]}`)
      .join("\n")
  );

const parseUrlEncoded = (rawBody: Buffer): Record<string, string> => {
  const decoded = rawBody.toString("utf8");
  const fields: Record<string, string> = {};
  const segments = decoded.length > 0 ? decoded.split("&") : [];
  if (segments.length > MAX_FIELD_COUNT) {
    throw new IpaymuCallbackParseError("callback contains too many fields");
  }
  for (const seg of segments) {
    if (!seg) continue;
    const eq = seg.indexOf("=");
    const key = decodeFormComponent(eq >= 0 ? seg.slice(0, eq) : seg).trim();
    const val = decodeFormComponent(eq >= 0 ? seg.slice(eq + 1) : "").trim();
    if (!key || isDangerousKey(key)) continue;
    if (val.length > MAX_FIELD_VALUE_LENGTH) {
      throw new IpaymuCallbackParseError("callback contains oversized field value");
    }
    fields[key] = val;
  }
  return fields;
};

const parseJsonBody = (rawBody: Buffer): Record<string, string> => {
  let parsed: any;
  try {
    parsed = JSON.parse(rawBody.toString("utf8"));
  } catch {
    throw new IpaymuCallbackParseError("callback JSON body is malformed");
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new IpaymuCallbackParseError("callback JSON body must be an object");
  }
  const entries = Object.entries(parsed);
  if (entries.length > MAX_FIELD_COUNT) {
    throw new IpaymuCallbackParseError("callback contains too many fields");
  }
  const fields: Record<string, string> = {};
  for (const [key, val] of entries) {
    if (!key || isDangerousKey(key)) continue;
    const strVal =
      val === null || val === undefined
        ? ""
        : typeof val === "object"
          ? JSON.stringify(val)
          : String(val);
    if (strVal.length > MAX_FIELD_VALUE_LENGTH) {
      throw new IpaymuCallbackParseError("callback contains oversized field value");
    }
    fields[key] = strVal.trim();
  }
  return fields;
};

export const parseAndVerifyIpaymuCallback = (input: {
  rawBody: Buffer | string | undefined;
  contentType?: string;
  headerSignature?: string | null;
  va: string;
  apiKey: string;
}): ParsedIpaymuCallback => {
  const ct = normalizeContentType(input.contentType);
  if (ct && ct !== "application/x-www-form-urlencoded" && ct !== "application/json") {
    throw new IpaymuCallbackParseError(
      "callback content-type must be application/x-www-form-urlencoded or application/json",
      { statusCode: 415 }
    );
  }

  const rawBody = Buffer.isBuffer(input.rawBody)
    ? input.rawBody
    : Buffer.from(String(input.rawBody ?? ""), "utf8");
  if (rawBody.byteLength > IPAYMU_CALLBACK_BODY_LIMIT_BYTES) {
    throw new IpaymuCallbackParseError("callback body exceeds 64 KiB", { statusCode: 413 });
  }
  if (rawBody.byteLength === 0) {
    throw new IpaymuCallbackParseError("callback body is empty", { statusCode: 400 });
  }

  const rawBodyDigest = sha256LowerHex(rawBody);
  const rawTextTrim = rawBody.toString("utf8").trim();
  const useJson = ct === "application/json" || (!ct && rawTextTrim.startsWith("{"));

  let rawFields: Record<string, string>;
  try {
    rawFields = useJson ? parseJsonBody(rawBody) : parseUrlEncoded(rawBody);
  } catch (error) {
    if (error instanceof IpaymuCallbackParseError) {
      error.rawBodyDigest = rawBodyDigest;
    }
    throw error;
  }

  const fieldValuesDigest = digestFields(rawFields);

  // Normalize key casing aliases iPaymu may send
  const referenceId =
    rawFields.reference_id || rawFields.referenceId || rawFields.sid || "";
  const status = (rawFields.status || rawFields.status_desc || "").trim().toLowerCase();
  const statusCode =
    rawFields.status_code !== undefined && rawFields.status_code !== ""
      ? String(rawFields.status_code).trim()
      : status === "berhasil" || status === "success"
        ? "1"
        : status === "expired"
          ? "-2"
          : status === "pending"
            ? "0"
            : "";

  if (!referenceId || statusCode === "") {
    throw new IpaymuCallbackParseError(
      "callback missing required fields (reference_id/sid or status_code)",
      {
        fields: rawFields as Partial<IpaymuCallbackFields>,
        rawBodyDigest,
        fieldValuesDigest,
      }
    );
  }

  const normalizedFields: IpaymuCallbackFields = {
    ...rawFields,
    trx_id: rawFields.trx_id || rawFields.transaction_id || undefined,
    sid: rawFields.sid || rawFields.session_id || undefined,
    reference_id: referenceId,
    status: status || (statusCode === "1" ? "berhasil" : statusCode === "-2" ? "expired" : "pending"),
    status_code: statusCode,
    via: rawFields.via || rawFields.payment_method || undefined,
    channel: rawFields.channel || rawFields.payment_channel || undefined,
    total: rawFields.total || rawFields.amount || rawFields.sub_total || undefined,
    fee: rawFields.fee || undefined,
    paid_off: rawFields.paid_off || undefined,
    merchant: rawFields.merchant || undefined,
  };

  const merchantMatchesConfig =
    !normalizedFields.merchant || normalizedFields.merchant === input.va;

  const sigCheck = verifyIpaymuCallbackSignature({
    rawBody,
    parsedFields: rawFields,
    headerSignature: input.headerSignature,
    va: input.va,
    apiKey: input.apiKey,
  });

  const occurrenceKey = sha256LowerHex(
    `ipaymu-callback-occurrence-v1\n${normalizedFields.reference_id}\n${normalizedFields.trx_id || ""}\n${normalizedFields.status_code}\n${fieldValuesDigest}`
  );
  const eventHash = sha256LowerHex(
    `ipaymu-callback-event-v1\n${rawBodyDigest}\n${fieldValuesDigest}`
  );

  return {
    fields: normalizedFields,
    rawBody,
    rawBodyDigest,
    fieldValuesDigest,
    occurrenceKey,
    eventHash,
    signatureProvided: sigCheck.provided,
    signatureValid: merchantMatchesConfig && sigCheck.valid,
    merchantMatchesConfig,
  };
};
