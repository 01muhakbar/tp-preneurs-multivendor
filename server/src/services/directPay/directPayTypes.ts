export type DirectChannelType = "QRIS" | "BANK" | "EWALLET";
export type DirectBridgeAuthMode = "HMAC_STRICT" | "KEY_AND_TOKEN";

export type DirectPayChannelConfig = {
  id: string;
  type: DirectChannelType;
  code: string; // e.g. "qris", "bca", "bri", "mandiri", "dana"
  label: string; // e.g. "QRIS Dinamis TP Preneurs", "Transfer Bank BCA"
  mark: string; // e.g. "QRIS", "BCA", "BRI", "DANA"
  tone: string; // matches checkout tone classes: qris, bca, bri, bni, mandiri, bsi, permata, cimb, dana, ovo, default
  enabled: boolean;
  accountNumber: string; // bank account number or e-wallet phone
  accountName: string; // account holder name
  merchantName: string; // QRIS merchant name
  qrisStaticPayload: string; // raw EMVCo static QRIS string (for type === "QRIS")
  qrImageUrl: string; // optional fallback uploaded static QR image
  instructionText: string;
  matchKeywords: string[]; // optional keywords for bridge matching e.g. ["BCA", "QRIS"]
};

export type DirectPayConfig = {
  enabled: boolean;
  webhookEnabled: boolean;
  uniqueCodeEnabled: boolean;
  uniqueCodeMin: number;
  uniqueCodeMax: number;
  expiryMinutes: number;
  allowManualProofFallback: boolean;
  bridgeEnabled: boolean;
  bridgeAuthMode: DirectBridgeAuthMode;
  bridgeApiKey: string;
  bridgeWebhookSecret: string;
  channels: DirectPayChannelConfig[];
};
