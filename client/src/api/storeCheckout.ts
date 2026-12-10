import { api } from "./axios";
import type { StoreCheckoutPreviewResponse, StoreShippingDetails } from "./store.types.ts";

export type {
  StoreCheckoutPreviewGroup,
  StoreCheckoutPreviewItem,
  StoreCheckoutPreviewResponse,
  StoreShippingDetails,
} from "./store.types.ts";

export const createMultiStoreCheckoutOrder = async (payload?: {
  cartId?: number;
  shippingAddressId?: number;
  checkoutRequestKey?: string | null;
  useDefaultShipping?: boolean;
  customer?: { name?: string; phone?: string; address?: string; notes?: string };
  shippingDetails?: StoreShippingDetails;
  couponCode?: string | null;
  groupCoupons?: Array<{
    storeId: number;
    couponCode: string;
  }> | null;
  paymentMethod?: "DUITKU" | "IPAYMU" | "PLATFORM_DIRECT" | "QRIS" | string | null;
  duitkuPaymentMethod?: string | null;
  ipaymuPaymentMethod?: string | null;
  ipaymuPaymentChannel?: string | null;
  directChannelId?: string | null;
}) => {
  const { data } = await api.post("/checkout/create-multi-store", payload ?? {}, {
    withCredentials: true,
  });
  return data;
};

export const previewCheckoutByStore = async (payload?: {
  cartId?: number;
  shippingAddressId?: number;
  city?: string;
  province?: string;
  district?: string;
  destination?: {
    city?: string;
    province?: string;
    district?: string;
  };
}) => {
  const response = await api.post<StoreCheckoutPreviewResponse>(
    "/checkout/preview",
    payload ?? {},
    { withCredentials: true }
  );
  return {
    ...response.data,
    __httpStatus: response.status,
  };
};

export const fetchIpaymuPaymentChannels = async () => {
  const { data } = await api.get("/payments/ipaymu/channels", {
    withCredentials: true,
  });
  return data?.data ?? data;
};

export const fetchDirectPayChannels = async () => {
  const { data } = await api.get("/payments/direct/channels", {
    withCredentials: true,
  });
  return data?.data ?? data;
};

export const fetchDirectPaySession = async (orderId: number | string) => {
  const { data } = await api.get(`/payments/direct/sessions/${encodeURIComponent(String(orderId))}`, {
    withCredentials: true,
  });
  return data?.data ?? data;
};
