import { createHash, randomUUID } from "node:crypto";
import {
  OrderPaymentAttempt,
  OrderPaymentAttemptEvent,
} from "../../models/index.js";
import type { OrderPaymentAttemptStatus } from "../../models/OrderPaymentAttempt.js";
import type {
  IpaymuDirectPaymentRequest,
  IpaymuRedirectPaymentRequest,
  NormalizedIpaymuDirectPaymentResponse,
  NormalizedIpaymuRedirectPaymentResponse,
} from "./ipaymuTypes.js";
import { buildIpaymuCompoundChannelCode } from "./ipaymuPaymentChannels.service.js";

export type PersistIpaymuCreatePaymentAttemptInput = {
  orderId: number;
  createdByUserId?: number | null;
  merchantOrderId: string;
  amount: number;
  expiryPeriodMinutes?: number;
  expiresAt?: Date | null;
  idempotencyKey: string;
  request: IpaymuRedirectPaymentRequest | IpaymuDirectPaymentRequest;
  response: NormalizedIpaymuRedirectPaymentResponse | NormalizedIpaymuDirectPaymentResponse;
  createdAtProvider?: Date | null;
  transaction?: any;
};

const stableStringify = (value: unknown): string => {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(",")}]`;
  if (value && typeof value === "object") {
    return `{${Object.entries(value as Record<string, unknown>)
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([key, entry]) => `${JSON.stringify(key)}:${stableStringify(entry)}`)
      .join(",")}}`;
  }
  return JSON.stringify(value);
};

export const sha256Hex = (value: unknown) =>
  createHash("sha256")
    .update(typeof value === "string" ? value : stableStringify(value))
    .digest("hex");

export const mapIpaymuCreatePaymentAttemptStatus = (
  response: NormalizedIpaymuRedirectPaymentResponse | NormalizedIpaymuDirectPaymentResponse
): OrderPaymentAttemptStatus => {
  const directRes = response as NormalizedIpaymuDirectPaymentResponse;
  const hasPayableArtifact = Boolean(
    response.paymentUrl ||
      directRes.paymentNo ||
      directRes.qrString ||
      directRes.qrImage
  );
  if (response.ok && hasPayableArtifact) return "PENDING";
  if (response.status >= 400 && response.status < 500) return "FAILED";
  return "UNKNOWN";
};

export const persistIpaymuCreatePaymentAttempt = async (
  input: PersistIpaymuCreatePaymentAttemptInput
) => {
  const idempotencyKeyHash = sha256Hex(input.idempotencyKey);
  const requestFingerprint = sha256Hex(input.request);
  const status = mapIpaymuCreatePaymentAttemptStatus(input.response);
  const transactionOption = input.transaction ? { transaction: input.transaction } : undefined;
  const expiryMinutes = Math.max(5, Number(input.expiryPeriodMinutes || 60));

  const existing = await OrderPaymentAttempt.findOne({
    where: {
      orderId: input.orderId,
      idempotencyKeyHash,
    },
    transaction: input.transaction,
  } as any);

  if (existing) {
    return {
      attempt: existing,
      replayed: true,
    };
  }

  const directRes = input.response as NormalizedIpaymuDirectPaymentResponse;
  const providerReference = directRes.transactionId || input.response.sessionId || null;

  const attempt = await OrderPaymentAttempt.create(
    {
      orderId: input.orderId,
      provider: "IPAYMU",
      status,
      requiresManualReview: status === "UNKNOWN",
      manualReviewReason: status === "UNKNOWN" ? "IPAYMU_CREATE_UNKNOWN" : null,
      manualReviewCreatedAt: status === "UNKNOWN" ? new Date() : null,
      merchantOrderId: input.merchantOrderId,
      providerReference,
      paymentUrl: input.response.paymentUrl || null,
      amount: Math.max(0, Math.round(Number(input.amount || 0))),
      currency: "IDR",
      expiryPeriodMinutes: expiryMinutes,
      expiresAt: input.expiresAt || new Date(Date.now() + expiryMinutes * 60 * 1000),
      createdAtProvider: input.createdAtProvider || new Date(),
      idempotencyKeyHash,
      requestFingerprint,
      providerLastCode: input.response.status ? String(input.response.status) : null,
      providerLastMessage: input.response.message ? String(input.response.message).slice(0, 255) : null,
      reconcileAttemptCount: 0,
      createdByUserId: input.createdByUserId ?? null,
    } as any,
    transactionOption
  );

  const paymentCode = buildIpaymuCompoundChannelCode(
    input.request.paymentMethod,
    input.request.paymentChannel
  );

  await OrderPaymentAttemptEvent.create(
    {
      paymentAttemptId: Number((attempt as any).id),
      eventType: "CREATE_INVOICE",
      occurrenceKey: randomUUID(),
      providerCallId: randomUUID(),
      merchantOrderId: input.merchantOrderId,
      providerReference,
      amountNormalized: Math.max(0, Math.round(Number(input.amount || 0))),
      providerStatusCode: input.response.status ? String(input.response.status) : null,
      paymentCode: paymentCode ? paymentCode.slice(0, 40) : null,
      signatureState: "NOT_APPLICABLE",
      processingResult: status === "PENDING" ? "APPLIED" : status === "FAILED" ? "IGNORED" : "QUARANTINED",
      eventHash: sha256Hex({
        provider: "IPAYMU",
        request: input.request,
        response: input.response.raw,
      }),
      duplicateCount: 0,
    } as any,
    transactionOption
  );

  return {
    attempt,
    replayed: false,
  };
};
