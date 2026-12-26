import {
  buildIpaymuEndpointUrl,
  type IpaymuConfig,
} from "./ipaymuConfig.service.js";
import { buildIpaymuRequestHeaders } from "./ipaymuSigner.service.js";
import {
  FALLBACK_IPAYMU_CHANNEL_OPTIONS,
  getCachedIpaymuChannels,
  normalizeDynamicIpaymuChannels,
  setCachedIpaymuChannels,
} from "./ipaymuPaymentChannels.service.js";
import type {
  IpaymuChannelOption,
  IpaymuCheckTransactionRawResponse,
  IpaymuDirectPaymentInput,
  IpaymuDirectPaymentRawResponse,
  IpaymuDirectPaymentRequest,
  IpaymuRedirectPaymentInput,
  IpaymuRedirectPaymentRawResponse,
  IpaymuRedirectPaymentRequest,
  NormalizedIpaymuDirectPaymentResponse,
  NormalizedIpaymuRedirectPaymentResponse,
  NormalizedIpaymuTransactionStatus,
} from "./ipaymuTypes.js";

export type IpaymuFetch = typeof fetch;

const trim = (value: unknown) => String(value ?? "").trim();

const optionalClean = (value: unknown, maxLength: number) => {
  const normalized = trim(value);
  if (!normalized) return undefined;
  return normalized.slice(0, maxLength);
};

export const buildIpaymuRedirectPaymentRequest = (
  input: IpaymuRedirectPaymentInput,
  config: Pick<IpaymuConfig, "callbackUrl" | "returnUrl" | "cancelUrl">
): IpaymuRedirectPaymentRequest => {
  const referenceId = optionalClean(input.referenceId, 64);
  const returnUrl = optionalClean(input.returnUrl || config.returnUrl, 255);
  const notifyUrl = optionalClean(input.notifyUrl || config.callbackUrl, 255);
  const cancelUrl = optionalClean(input.cancelUrl || config.cancelUrl, 255);

  if (!referenceId) throw new Error("iPaymu referenceId is required.");
  if (!returnUrl || !/^https?:\/\//i.test(returnUrl)) {
    throw new Error("iPaymu returnUrl must be an absolute URL.");
  }
  if (!notifyUrl || !/^https?:\/\//i.test(notifyUrl)) {
    throw new Error("iPaymu notifyUrl must be an absolute URL.");
  }
  if (!cancelUrl || !/^https?:\/\//i.test(cancelUrl)) {
    throw new Error("iPaymu cancelUrl must be an absolute URL.");
  }

  const product = Array.isArray(input.product) && input.product.length > 0
    ? input.product.map((p) => trim(p).slice(0, 120) || "Produk")
    : [`Pesanan ${referenceId}`];
  const qty = Array.isArray(input.qty) && input.qty.length === product.length
    ? input.qty.map((q) => String(Math.max(1, Math.round(Number(q) || 1))))
    : product.map(() => "1");
  const price = Array.isArray(input.price) && input.price.length === product.length
    ? input.price.map((pr) => String(Math.max(1, Math.round(Number(pr) || 0))))
    : [String(Math.max(1, Math.round(Number(input.amount) || 0)))];

  // Clean object with NO null/undefined values (per iPaymu signature doc)
  const payload: IpaymuRedirectPaymentRequest = {
    product,
    qty,
    price,
    returnUrl,
    notifyUrl,
    cancelUrl,
    referenceId,
  };

  if (Array.isArray(input.description) && input.description.length === product.length) {
    payload.description = input.description.map((d) => trim(d).slice(0, 180) || "Item");
  }
  const buyerName = optionalClean(input.buyerName, 80);
  const buyerEmail = optionalClean(input.buyerEmail, 120);
  const buyerPhone = optionalClean(input.buyerPhone, 32);
  const paymentMethod = optionalClean(input.paymentMethod, 32);
  const paymentChannel = optionalClean(input.paymentChannel, 32);
  const comments = optionalClean(input.comments, 180);

  if (buyerName) payload.buyerName = buyerName;
  if (buyerEmail) payload.buyerEmail = buyerEmail;
  if (buyerPhone) payload.buyerPhone = buyerPhone;
  if (paymentMethod) payload.paymentMethod = paymentMethod;
  if (paymentChannel) payload.paymentChannel = paymentChannel;
  if (comments) payload.comments = comments;
  if (Number.isInteger(input.expired) && Number(input.expired) > 0) {
    payload.expired = Number(input.expired);
    payload.expiredType = input.expiredType || "minutes";
  }

  return payload;
};

export const normalizeIpaymuRedirectPaymentResponse = (
  raw: IpaymuRedirectPaymentRawResponse
): NormalizedIpaymuRedirectPaymentResponse => {
  const status = Number(raw?.Status ?? 0);
  const success = raw?.Success === true || status === 200;
  const sessionId = trim(raw?.Data?.SessionID) || null;
  const paymentUrl = trim(raw?.Data?.Url) || null;
  return {
    ok: Boolean(success && paymentUrl),
    status: Number.isFinite(status) ? status : 0,
    message: trim(raw?.Message) || (success ? "Success" : "Payment request rejected"),
    sessionId,
    paymentUrl,
    raw,
  };
};

export const buildIpaymuDirectPaymentRequest = (
  input: IpaymuDirectPaymentInput,
  config: Pick<IpaymuConfig, "callbackUrl" | "returnUrl" | "cancelUrl">
): IpaymuDirectPaymentRequest => {
  const referenceId = optionalClean(input.referenceId, 64);
  const notifyUrl = optionalClean(input.notifyUrl || config.callbackUrl, 255);
  const name = optionalClean(input.name, 80) || "Customer";
  const phone = optionalClean(input.phone, 32) || "08000000000";
  const email = optionalClean(input.email, 120) || "noreply@tppreneurs.com";
  const paymentMethod = optionalClean(input.paymentMethod, 32)?.toLowerCase();
  const paymentChannel = optionalClean(input.paymentChannel, 32)?.toLowerCase();
  const amount = Math.max(1, Math.round(Number(input.amount) || 0));

  if (!referenceId) throw new Error("iPaymu referenceId is required.");
  if (!notifyUrl || !/^https?:\/\//i.test(notifyUrl)) {
    throw new Error("iPaymu notifyUrl must be an absolute URL.");
  }
  if (!paymentMethod || !paymentChannel) {
    throw new Error("iPaymu Direct Payment requires both paymentMethod and paymentChannel.");
  }

  const payload: IpaymuDirectPaymentRequest = {
    name,
    phone,
    email,
    amount,
    notifyUrl,
    referenceId,
    paymentMethod,
    paymentChannel,
  };

  if (Array.isArray(input.product) && input.product.length > 0) {
    payload.product = input.product.map((p) => trim(p).slice(0, 120) || "Produk");
    payload.qty =
      Array.isArray(input.qty) && input.qty.length === payload.product.length
        ? input.qty.map((q) => String(Math.max(1, Math.round(Number(q) || 1))))
        : payload.product.map(() => "1");
    payload.price =
      Array.isArray(input.price) && input.price.length === payload.product.length
        ? input.price.map((pr) => String(Math.max(1, Math.round(Number(pr) || 0))))
        : [String(amount)];
  }

  const comments = optionalClean(input.comments, 180);
  if (comments) payload.comments = comments;
  if (input.feeDirection === "MERCHANT" || input.feeDirection === "BUYER") {
    payload.feeDirection = input.feeDirection;
  }

  const returnUrl = optionalClean(input.returnUrl || config.returnUrl, 255);
  const cancelUrl = optionalClean(input.cancelUrl || config.cancelUrl, 255);
  if (returnUrl && /^https?:\/\//i.test(returnUrl)) payload.returnUrl = returnUrl;
  if (cancelUrl && /^https?:\/\//i.test(cancelUrl)) payload.cancelUrl = cancelUrl;

  if (Number.isInteger(input.expired) && Number(input.expired) > 0) {
    if (paymentMethod === "qris") {
      // QRIS channels on iPaymu enforce short expiration caps; cap safely at 60 minutes.
      const expType = input.expiredType || "minutes";
      const totalMinutes =
        expType === "hours"
          ? Number(input.expired) * 60
          : expType === "days"
            ? Number(input.expired) * 1440
            : expType === "seconds"
              ? Math.max(5, Math.round(Number(input.expired) / 60))
              : Number(input.expired);
      payload.expired = Math.max(5, Math.min(60, totalMinutes));
      payload.expiredType = "minutes";
    } else {
      const expType = input.expiredType || "hours";
      const totalHours =
        expType === "minutes"
          ? Math.max(1, Math.min(24, Math.round(Number(input.expired) / 60)))
          : expType === "days"
            ? Math.max(1, Math.min(24, Number(input.expired) * 24))
            : expType === "seconds"
              ? Math.max(1, Math.min(24, Math.round(Number(input.expired) / 3600)))
              : Math.max(1, Math.min(24, Number(input.expired)));
      payload.expired = totalHours;
      payload.expiredType = "hours";
    }
  }

  return payload;
};

export const normalizeIpaymuDirectPaymentResponse = (
  raw: IpaymuDirectPaymentRawResponse
): NormalizedIpaymuDirectPaymentResponse => {
  const status = Number(raw?.Status ?? 0);
  const success = raw?.Success === true || status === 200;
  const data = raw?.Data || null;
  const sessionId = trim(data?.SessionId ?? data?.SessionID) || null;
  const transactionId = data?.TransactionId != null && trim(data.TransactionId) ? trim(data.TransactionId) : null;
  const referenceId = trim(data?.ReferenceId) || null;
  const via = trim(data?.Via).toLowerCase() || null;
  const channel = trim(data?.Channel).toLowerCase() || null;
  const paymentNo = trim(data?.PaymentNo) || null;
  const paymentName = trim(data?.PaymentName) || null;
  const qrString = trim(data?.QrString) || null;
  const qrImage = trim(data?.QrImage) || null;
  const qrTemplate = trim(data?.QrTemplate) || null;
  const paymentUrl = trim(data?.Url) || null;
  const totalNum = data?.Total !== undefined && data?.Total !== null && data?.Total !== "" ? Number(data.Total) : null;
  const subTotalNum =
    data?.SubTotal !== undefined && data?.SubTotal !== null && data?.SubTotal !== ""
      ? Number(data.SubTotal)
      : null;
  const feeNum = data?.Fee !== undefined && data?.Fee !== null && data?.Fee !== "" ? Number(data.Fee) : null;
  const expired = trim(data?.Expired) || null;
  const note = trim(data?.Note) || null;

  const hasInstruction = Boolean(paymentNo || qrString || qrImage || paymentUrl);

  return {
    ok: Boolean(success && hasInstruction),
    status: Number.isFinite(status) ? status : 0,
    message: trim(raw?.Message) || (success ? "Success" : "Direct payment request rejected"),
    sessionId,
    transactionId,
    referenceId,
    via,
    channel,
    paymentNo,
    paymentName,
    qrString,
    qrImage,
    qrTemplate,
    paymentUrl,
    total: totalNum !== null && Number.isFinite(totalNum) ? totalNum : null,
    subTotal: subTotalNum !== null && Number.isFinite(subTotalNum) ? subTotalNum : null,
    fee: feeNum !== null && Number.isFinite(feeNum) ? feeNum : null,
    expired,
    note,
    raw,
  };
};

export const normalizeIpaymuCheckTransactionResponse = (
  raw: IpaymuCheckTransactionRawResponse
): NormalizedIpaymuTransactionStatus => {
  const data = raw?.Data || null;
  const statusNum =
    data?.Status !== undefined && data?.Status !== null && data?.Status !== ""
      ? Number(data.Status)
      : null;
  const amountNum =
    data?.Amount !== undefined && data?.Amount !== null && data?.Amount !== ""
      ? Number(data.Amount)
      : null;

  return {
    ok: Boolean(raw?.Success === true || Number(raw?.Status) === 200) && Boolean(data),
    transactionId: data?.TransactionId != null ? trim(data.TransactionId) : null,
    sessionId: data?.SessionId ? trim(data.SessionId) : null,
    referenceId: data?.ReferenceId ? trim(data.ReferenceId) : null,
    statusCode: statusNum !== null && Number.isFinite(statusNum) ? statusNum : null,
    statusDesc: trim(data?.StatusDesc || raw?.Message),
    paidStatus: trim(data?.PaidStatus).toLowerCase(),
    amount: amountNum !== null && Number.isFinite(amountNum) ? amountNum : null,
    raw,
  };
};

export class IpaymuClient {
  private readonly config: IpaymuConfig;
  private readonly fetchImpl: IpaymuFetch;
  private readonly now: () => Date;

  constructor(input: {
    config: IpaymuConfig;
    fetchImpl?: IpaymuFetch;
    now?: () => Date;
  }) {
    this.config = input.config;
    this.fetchImpl = input.fetchImpl || fetch;
    this.now = input.now || (() => new Date());
  }

  private async requestJson<T>(method: "GET" | "POST", path: string, body?: unknown): Promise<{
    httpStatus: number;
    ok: boolean;
    json: T;
  }> {
    const url = buildIpaymuEndpointUrl(this.config, path);
    const bodyJson = method === "GET" ? undefined : JSON.stringify(body ?? {});
    const headers = buildIpaymuRequestHeaders({
      method,
      va: this.config.va,
      apiKey: this.config.apiKey,
      body: method === "GET" ? "{}" : bodyJson,
      now: this.now(),
    });

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.config.timeoutMs);
    try {
      const response = await this.fetchImpl(url, {
        method,
        headers,
        ...(method === "POST" ? { body: bodyJson } : {}),
        signal: controller.signal,
      });

      const bodyText = await response.text();
      let parsed: any;
      try {
        parsed = bodyText ? JSON.parse(bodyText) : {};
      } catch {
        const snippet = bodyText.slice(0, 150).replace(/\n/g, " ");
        throw new Error(`iPaymu API returned non-JSON response (${response.status}). URL: ${url} | ${snippet}`);
      }

      return {
        httpStatus: response.status,
        ok: response.ok,
        json: parsed as T,
      };
    } catch (error: any) {
      if (error?.name === "AbortError") {
        throw new Error(`iPaymu API request timed out (${path}).`);
      }
      throw error;
    } finally {
      clearTimeout(timeout);
    }
  }

  async createRedirectPayment(
    input: IpaymuRedirectPaymentInput
  ): Promise<{
    request: IpaymuRedirectPaymentRequest;
    response: NormalizedIpaymuRedirectPaymentResponse;
  }> {
    if (!this.config.va || !this.config.apiKey) {
      throw new Error("iPaymu credentials are not configured.");
    }
    const request = buildIpaymuRedirectPaymentRequest(input, this.config);
    const { ok, httpStatus, json } = await this.requestJson<IpaymuRedirectPaymentRawResponse>(
      "POST",
      "/api/v2/payment",
      request
    );
    const normalized = normalizeIpaymuRedirectPaymentResponse(json);
    if (!ok && !normalized.ok) {
      const err = new Error(`iPaymu Create Payment failed (${httpStatus}): ${normalized.message}`);
      (err as any).statusCode = httpStatus >= 400 && httpStatus < 500 ? 400 : 502;
      throw err;
    }
    return { request, response: normalized };
  }

  async createDirectPayment(
    input: IpaymuDirectPaymentInput
  ): Promise<{
    request: IpaymuDirectPaymentRequest;
    response: NormalizedIpaymuDirectPaymentResponse;
  }> {
    if (!this.config.va || !this.config.apiKey) {
      throw new Error("iPaymu credentials are not configured.");
    }
    const request = buildIpaymuDirectPaymentRequest(input, this.config);
    const { ok, httpStatus, json } = await this.requestJson<IpaymuDirectPaymentRawResponse>(
      "POST",
      "/api/v2/payment/direct",
      request
    );
    const normalized = normalizeIpaymuDirectPaymentResponse(json);
    if (!ok && !normalized.ok) {
      const err = new Error(`iPaymu Direct Payment failed (${httpStatus}): ${normalized.message}`);
      (err as any).statusCode = httpStatus >= 400 && httpStatus < 500 ? 400 : 502;
      throw err;
    }
    return { request, response: normalized };
  }

  async fetchPaymentChannels(options?: {
    bypassCache?: boolean;
    allowFallback?: boolean;
  }): Promise<{
    channels: IpaymuChannelOption[];
    source: "live" | "fallback";
  }> {
    const cacheKey = `${this.config.environment}:${this.config.va}`;
    if (!options?.bypassCache) {
      const cached = getCachedIpaymuChannels(cacheKey);
      if (cached) {
        return { channels: cached.channels, source: cached.source };
      }
    }

    if (!this.config.va || !this.config.apiKey) {
      if (options?.allowFallback !== false) {
        return { channels: FALLBACK_IPAYMU_CHANNEL_OPTIONS, source: "fallback" };
      }
      throw new Error("iPaymu credentials are not configured.");
    }

    try {
      const { ok, json } = await this.requestJson<any>("GET", "/api/v2/payment-channels");
      if (!ok || (json?.Success !== true && Number(json?.Status) !== 200)) {
        throw new Error(trim(json?.Message) || "Failed to fetch iPaymu payment channels.");
      }
      const normalized = normalizeDynamicIpaymuChannels(json?.Data);
      if (normalized.length > 0) {
        setCachedIpaymuChannels(cacheKey, normalized, "live");
        return { channels: normalized, source: "live" };
      }
      if (options?.allowFallback !== false) {
        setCachedIpaymuChannels(cacheKey, FALLBACK_IPAYMU_CHANNEL_OPTIONS, "fallback");
        return { channels: FALLBACK_IPAYMU_CHANNEL_OPTIONS, source: "fallback" };
      }
      return { channels: [], source: "live" };
    } catch (error) {
      if (options?.allowFallback !== false) {
        return { channels: FALLBACK_IPAYMU_CHANNEL_OPTIONS, source: "fallback" };
      }
      throw error;
    }
  }

  async checkTransaction(transactionId: string): Promise<NormalizedIpaymuTransactionStatus> {
    if (!this.config.va || !this.config.apiKey) {
      throw new Error("iPaymu credentials are not configured.");
    }
    const numericId = Number(transactionId);
    const payload = {
      transactionId: Number.isFinite(numericId) && numericId > 0 ? numericId : transactionId,
    };
    const { json } = await this.requestJson<IpaymuCheckTransactionRawResponse>(
      "POST",
      "/api/v2/transaction",
      payload
    );
    return normalizeIpaymuCheckTransactionResponse(json);
  }
}
