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

export type IpaymuDirectPaymentInput = {
  referenceId: string;
  amount: number;
  name: string;
  phone: string;
  email: string;
  paymentMethod: string;
  paymentChannel: string;
  notifyUrl?: string;
  returnUrl?: string;
  cancelUrl?: string;
  product?: string[];
  qty?: string[];
  price?: string[];
  expired?: number;
  expiredType?: "seconds" | "minutes" | "hours" | "days";
  comments?: string;
  feeDirection?: "MERCHANT" | "BUYER";
};

export type IpaymuDirectPaymentRequest = {
  name: string;
  phone: string;
  email: string;
  amount: number;
  notifyUrl: string;
  referenceId: string;
  paymentMethod: string;
  paymentChannel: string;
  product?: string[];
  qty?: string[];
  price?: string[];
  expired?: number;
  expiredType?: "seconds" | "minutes" | "hours" | "days";
  comments?: string;
  feeDirection?: "MERCHANT" | "BUYER";
  returnUrl?: string;
  cancelUrl?: string;
};

export type IpaymuDirectPaymentRawResponse = {
  Status?: number;
  Success?: boolean;
  Message?: string;
  Data?: {
    SessionId?: string | number;
    SessionID?: string | number;
    TransactionId?: number | string;
    ReferenceId?: string;
    Via?: string;
    Channel?: string;
    PaymentNo?: string;
    PaymentName?: string;
    QrString?: string | null;
    QrImage?: string | null;
    QrTemplate?: string | null;
    Total?: number | string;
    SubTotal?: number | string;
    Fee?: number | string;
    Expired?: string | null;
    Note?: string | null;
    Url?: string | null;
    [key: string]: unknown;
  } | null;
  [key: string]: unknown;
};

export type NormalizedIpaymuDirectPaymentResponse = {
  ok: boolean;
  status: number;
  message: string;
  sessionId: string | null;
  transactionId: string | null;
  referenceId: string | null;
  via: string | null;
  channel: string | null;
  paymentNo: string | null;
  paymentName: string | null;
  qrString: string | null;
  qrImage: string | null;
  qrTemplate: string | null;
  paymentUrl: string | null;
  total: number | null;
  subTotal: number | null;
  fee: number | null;
  expired: string | null;
  note: string | null;
  raw: IpaymuDirectPaymentRawResponse;
};

export type IpaymuDirectInstructionPayload = {
  type: "IPAYMU_DIRECT";
  transactionId: string | null;
  sessionId: string | null;
  referenceId: string | null;
  via: string;
  channel: string;
  channelLabel: string;
  paymentNo: string | null;
  paymentName: string | null;
  qrString: string | null;
  qrImage: string | null;
  qrTemplate: string | null;
  total: number;
  subTotal: number;
  fee: number;
  expired: string | null;
  note: string | null;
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
