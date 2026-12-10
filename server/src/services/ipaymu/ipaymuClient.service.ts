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
  IpaymuRedirectPaymentInput,
  IpaymuRedirectPaymentRawResponse,
  IpaymuRedirectPaymentRequest,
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
