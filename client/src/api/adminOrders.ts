import { api } from "@/api/axios";
export const fetchOrders = (p: number, l: number) =>
  api.get(`/admin/orders`, { params: { page: p, limit: l } }).then(r => r.data);

export const decideAdminReturnDispute = async (
  orderId: string | number,
  suborderId: string | number,
  payload: {
    decision: "REFUND_BUYER" | "PARTIAL_REFUND" | "RELEASE_TO_SELLER" | "NEED_MORE_INFO";
    adminNotes?: string;
    approvedRefundAmount?: number;
    infoTarget?: "BUYER" | "SELLER";
    refundProofUrl?: string;
  }
) => {
  const { data } = await api.post(`/admin/orders/${orderId}/suborders/${suborderId}/return-decision`, payload);
  return data;
};

export const fetchAdminDisputesQueue = async (params?: {
  tab?: string;
  search?: string;
  page?: number;
  limit?: number;
}) => {
  const { data } = await api.get(`/admin/orders/disputes/queue`, { params });
  return data;
};
