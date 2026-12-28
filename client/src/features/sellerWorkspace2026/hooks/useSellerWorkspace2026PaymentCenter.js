import { useState, useEffect, useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { fetchSellerWorkspace2026PaymentCenter } from "../adapters/sellerWorkspace2026PaymentCenterAdapter.js";
import { getPaymentCenterFallback } from "../utils/sellerWorkspace2026Fallbacks.js";
import { listSellerWithdrawals, requestWithdrawal as apiRequestWithdrawal } from "../../../api/sellerWithdrawals.ts";

export function useSellerWorkspace2026PaymentCenter(storeSlug) {
  const queryClient = useQueryClient();
  const [data, setData] = useState(getPaymentCenterFallback());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedPaymentId, setSelectedPaymentId] = useState(null);
  const [withdrawals, setWithdrawals] = useState([]);
  const [withdrawalMeta, setWithdrawalMeta] = useState(null);
  const [withdrawalPage, setWithdrawalPage] = useState(1);

  const [actionState, setActionState] = useState({
    isUpdating: false,
    error: null,
    successMessage: null
  });

  const fetchData = useCallback(async (targetPage = withdrawalPage) => {
    if (!storeSlug) {
      const fallback = getPaymentCenterFallback();
      fallback.paymentReviews = [];
      fallback.meta.usingLiveData = false;
      fallback.meta.message = "Payment data is not available for this store yet.";
      setData(fallback);
      setLoading(false);
      setError(null);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const result = await fetchSellerWorkspace2026PaymentCenter(storeSlug);
      setData(result || getPaymentCenterFallback());
      if (result?.store?.id) {
        const history = await listSellerWithdrawals(result.store.id, {
          page: targetPage,
          limit: 20,
        }).catch(() => ({ data: [], meta: null }));
        setWithdrawals(history?.data || []);
        setWithdrawalMeta(history?.meta || null);
      } else {
        setWithdrawals([]);
        setWithdrawalMeta(null);
      }
    } catch (err) {
      console.error("Payment Center Hook Error:", err);
      setError(err);
      const fallback = getPaymentCenterFallback();
      fallback.meta.usingLiveData = false;
      fallback.meta.message = err?.message || "Unable to load payment center data.";
      setData(fallback);
    } finally {
      setLoading(false);
    }
  }, [storeSlug, withdrawalPage]);

  useEffect(() => {
    fetchData(withdrawalPage);
  }, [fetchData, withdrawalPage]);

  const requestWithdrawal = useCallback(async (amount) => {
    if (!data.store?.id) return { success: false };
    setActionState({ isUpdating: true, error: null, successMessage: null });
    try {
      await apiRequestWithdrawal(data.store.id, amount);
      setActionState({
        isUpdating: false,
        error: null,
        successMessage: "Pengajuan penarikan dana berhasil dikirim dan menunggu verifikasi Admin.",
      });
      setWithdrawalPage(1);
      await fetchData(1);
      queryClient.invalidateQueries({ queryKey: ["seller2026", "dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["seller2026", "notifications"] });
      return { success: true };
    } catch (err) {
      setActionState({
        isUpdating: false,
        error: err.response?.data?.message || err?.message || "Gagal mengajukan penarikan dana.",
        successMessage: null,
      });
      return { success: false };
    }
  }, [data, fetchData, queryClient]);

  useEffect(() => {
    if (!actionState.error && !actionState.successMessage) return;
    const timer = setTimeout(() => {
      setActionState(prev => ({ ...prev, error: null, successMessage: null }));
    }, 6000);
    return () => clearTimeout(timer);
  }, [actionState.error, actionState.successMessage]);

  return {
    data,
    loading,
    error,
    usingFallback: !data.meta.usingLiveData,
    selectedPaymentId,
    setSelectedPaymentId,
    withdrawals,
    withdrawalMeta,
    withdrawalPage,
    setWithdrawalPage,
    refetch: () => fetchData(withdrawalPage),
    actions: {
      requestWithdrawal,
    },
    actionState
  };
}
