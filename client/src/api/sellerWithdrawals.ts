import { api } from "./axios";

export const listSellerWithdrawals = async (
  storeId: number,
  options: { page?: number; limit?: number } = {}
) => {
  const params = new URLSearchParams();
  if (options.page) params.set("page", String(options.page));
  params.set("limit", String(options.limit || 20));
  const query = params.toString();
  const response = await api.get(
    `/seller/stores/${storeId}/withdrawals${query ? `?${query}` : ""}`
  );
  return response.data;
};

export const requestWithdrawal = async (storeId: number, amount: number) => {
  const response = await api.post(`/seller/stores/${storeId}/withdrawals`, { amount });
  return response.data;
};
