export type IpaymuEnvironment = "sandbox" | "production";
export type IpaymuCheckoutMode = "channel_select" | "hosted_redirect";

export type IpaymuConfig = {
  enabled: boolean;
  webhookEnabled: boolean;
  environment: IpaymuEnvironment;
  checkoutMode: IpaymuCheckoutMode;
  baseUrl: string;
  va: string;
  apiKey: string;
  callbackUrl: string;
  returnUrl: string;
  cancelUrl: string;
  timeoutMs: number;
};

export type IpaymuRedirectPaymentInput = {
  referenceId: string;
  amount: number;
  product: string[];
  qty: string[];
  price: string[];
  description?: string[];
  buyerName?: string;
  buyerEmail?: string;
  buyerPhone?: string;
  paymentMethod?: string;
  paymentChannel?: string;
  returnUrl?: string;
  notifyUrl?: string;
  cancelUrl?: string;
  expired?: number;
  expiredType?: "seconds" | "minutes" | "hours" | "days";
  comments?: string;
};

export type IpaymuRedirectPaymentRequest = {
  product: string[];
  qty: string[];
  price: string[];
  description?: string[];
  returnUrl: string;
  notifyUrl: string;
  cancelUrl: string;
  referenceId: string;
  buyerName?: string;
  buyerEmail?: string;
  buyerPhone?: string;
  paymentMethod?: string;
  paymentChannel?: string;
  expired?: number;
  expiredType?: "seconds" | "minutes" | "hours" | "days";
  comments?: string;
};

export type IpaymuRedirectPaymentRawResponse = {
  Status?: number;
  Success?: boolean;
  Message?: string;
  Data?: {
    SessionID?: string;
    Url?: string;
  } | null;
  [key: string]: unknown;
};

export type NormalizedIpaymuRedirectPaymentResponse = {
  ok: boolean;
  status: number;
  message: string;
  sessionId: string | null;
  paymentUrl: string | null;
  raw: IpaymuRedirectPaymentRawResponse;
};

export type IpaymuChannelCategory =
  | "Virtual Account"
  | "QRIS"
  | "E-Wallet"
  | "Retail"
  | "Card"
  | "Paylater";

export type IpaymuChannelOption = {
  code: string; // compound key e.g. "va:bca", "qris:qris", "cstore:indomaret"
  paymentMethod: string; // iPaymu API paymentMethod e.g. "va", "qris", "cstore"
  paymentChannel: string; // iPaymu API paymentChannel e.g. "bca", "qris", "indomaret"
  label: string;
  mark: string;
  tone: string;
  category: IpaymuChannelCategory;
  logo?: string | null;
  fee?: number | null;
  feeType?: string | null;
  healthStatus?: string;
  sortOrder: number;
};

export type IpaymuCheckTransactionRawResponse = {
  Status?: number;
  Success?: boolean;
  Message?: string;
  Data?: {
    TransactionId?: number | string;
    SessionId?: string;
    ReferenceId?: string;
    Status?: number | string;
    StatusDesc?: string;
    Amount?: number | string;
    PaidStatus?: string;
    PaymentChannel?: string;
    PaymentMethod?: string;
    [key: string]: unknown;
  } | null;
  [key: string]: unknown;
};

export type NormalizedIpaymuTransactionStatus = {
  ok: boolean;
  transactionId: string | null;
  sessionId: string | null;
  referenceId: string | null;
  statusCode: number | null;
  statusDesc: string;
  paidStatus: string;
  amount: number | null;
  raw: IpaymuCheckTransactionRawResponse;
};
