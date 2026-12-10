import { Op } from "sequelize";
import {
  IpaymuCallbackInbox,
  OrderPaymentAttempt,
  OrderPaymentSecurityEvent,
} from "../../models/index.js";
import type { IpaymuCallbackSignatureState } from "../../models/IpaymuCallbackInbox.js";
import type { IpaymuCallbackFields, ParsedIpaymuCallback } from "./ipaymuCallbackParser.service.js";
import { sha256LowerHex } from "./ipaymuSigner.service.js";

type CallbackRequestContext = {
  sourceIp?: string;
  userAgent?: string;
};

const truncate = (value: unknown, length: number) => {
  const text = String(value ?? "").trim();
  return text ? text.slice(0, length) : null;
};

const hashOptional = (value: unknown) => {
  const text = String(value ?? "").trim();
  return text ? sha256LowerHex(text) : null;
};

export const storeValidIpaymuCallback = async (
  parsed: ParsedIpaymuCallback,
  signatureState: IpaymuCallbackSignatureState,
  _context: CallbackRequestContext = {}
) => {
  const existing = await IpaymuCallbackInbox.findOne({
    where: { occurrenceKey: parsed.occurrenceKey },
  });
  if (existing) {
    await existing.update({
      duplicateCount: Number((existing as any).duplicateCount ?? 0) + 1,
      lastReceivedAt: new Date(),
    } as any);
    return {
      inbox: existing,
      duplicate: true,
      bindingState: existing.bindingState,
      processingResult: existing.processingResult,
    };
  }

  // Bind by merchantOrderId (= reference_id) first, then fallback to providerReference (= sid)
  const orConditions: any[] = [];
  if (parsed.fields.reference_id) {
    orConditions.push({ merchantOrderId: parsed.fields.reference_id });
  }
  if (parsed.fields.sid) {
    orConditions.push({ providerReference: parsed.fields.sid });
  }

  const attempts =
    orConditions.length > 0
      ? await OrderPaymentAttempt.findAll({
          where: {
            provider: "IPAYMU",
            [Op.or]: orConditions,
          },
          limit: 2,
        })
      : [];

  const paymentAttempt = attempts.length === 1 ? attempts[0] : null;
  const bindingState =
    attempts.length === 1 ? "BOUND" : attempts.length > 1 ? "AMBIGUOUS" : "UNBOUND";

  const now = new Date();
  const inbox = await IpaymuCallbackInbox.create({
    paymentAttemptId: paymentAttempt ? Number(paymentAttempt.id) : null,
    trxIdRaw: truncate(parsed.fields.trx_id, 128),
    sidRaw: truncate(parsed.fields.sid, 192),
    referenceIdRaw: truncate(parsed.fields.reference_id, 128) || "UNKNOWN",
    statusRaw: truncate(parsed.fields.status, 64) || "unknown",
    statusCodeRaw: truncate(parsed.fields.status_code, 40) || "unknown",
    viaRaw: truncate(parsed.fields.via, 40),
    channelRaw: truncate(parsed.fields.channel, 64),
    totalRaw: truncate(parsed.fields.total, 64),
    feeRaw: truncate(parsed.fields.fee, 64),
    paidOffRaw: truncate(parsed.fields.paid_off, 64),
    signatureState,
    bindingState,
    processingResult: "QUARANTINED",
    quarantineReason:
      bindingState === "BOUND"
        ? "PENDING_FINANCIAL_MUTATION"
        : bindingState === "AMBIGUOUS"
          ? "AMBIGUOUS_REFERENCE_ID"
          : "UNKNOWN_REFERENCE_ID",
    occurrenceKey: parsed.occurrenceKey,
    eventHash: parsed.eventHash,
    rawBodyDigest: parsed.rawBodyDigest,
    fieldValuesDigest: parsed.fieldValuesDigest,
    duplicateCount: 0,
    firstReceivedAt: now,
    lastReceivedAt: now,
  });

  return {
    inbox,
    duplicate: false,
    bindingState,
    processingResult: "QUARANTINED" as const,
  };
};

export const storeIpaymuCallbackSecurityEvent = async (input: {
  eventType: "CALLBACK_INVALID_SIGNATURE" | "CALLBACK_MALFORMED" | "CALLBACK_OVERSIZED";
  fields?: Partial<IpaymuCallbackFields>;
  signatureState?: "INVALID" | "NOT_CHECKED";
  rawBodyDigest?: string | null;
  fieldValuesDigest?: string | null;
  context?: CallbackRequestContext;
}) => {
  const fields = input.fields || {};
  return OrderPaymentSecurityEvent.create({
    eventType: input.eventType,
    merchantCodePrefix: truncate(fields.merchant || "IPAYMU", 64),
    merchantOrderIdPrefix: truncate(fields.reference_id, 128),
    providerReferencePrefix: truncate(fields.trx_id || fields.sid, 192),
    amountPrefix: truncate(fields.total, 64),
    resultCodePrefix: truncate(fields.status_code, 40),
    signatureState: input.signatureState || "NOT_CHECKED",
    rawBodyDigest: input.rawBodyDigest || null,
    fieldValuesDigest: input.fieldValuesDigest || null,
    sourceIpHash: hashOptional(input.context?.sourceIp),
    userAgentHash: hashOptional(input.context?.userAgent),
    receivedAt: new Date(),
  });
};
