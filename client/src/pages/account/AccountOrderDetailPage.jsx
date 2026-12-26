import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "react-hot-toast";
import { Link, useLocation, useNavigate, useParams, useOutletContext, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { api } from "../../api/axios.ts";
import { fetchOrderCheckoutPayment } from "../../api/orderPayments.ts";
import { fetchIpaymuPaymentChannels } from "../../api/public/storeCheckout.ts";
import { isOrderContractFinal } from "../../utils/orderContract.ts";
import { isSplitOperationallyFinal } from "../../utils/splitOperationalTruth.ts";
import AccountOrderDetail2026View from "./AccountOrderDetail2026View.jsx";
import { isIndonesianLanguage, normalizeOrderDetailFor2026 } from "./accountOrderDetail2026Adapter.js";
import { useAuth } from "../../auth/useAuth.js";

const fetchOrder = async (orderId) => {
  const { data } = await api.get(`/store/orders/my/${orderId}`);
  return data;
};

const shouldPollGroupedOrder = (groupedOrder) => {
  if (!groupedOrder || typeof groupedOrder !== "object") return false;
  if (!isOrderContractFinal(groupedOrder.contract)) return true;
  const groups = Array.isArray(groupedOrder.groups) ? groupedOrder.groups : [];
  return groups.some((group) => !isSplitOperationallyFinal(group));
};

const shouldPollOrderDetail = (order) => {
  if (!order || typeof order !== "object") return false;
  const status = String(order.status || "").toUpperCase();
  const paymentStatus = String(order.paymentStatus || "").toUpperCase();
  if (["DELIVERED", "COMPLETED", "CANCELLED", "FAILED", "EXPIRED"].includes(status)) {
    return false;
  }
  // While order is awaiting payment (UNPAID, PENDING, AWAITING_PAYMENT),
  // poll every 6 seconds so that payment and tracking status updates sync in real-time!
  if (
    ["UNPAID", "PENDING", "AWAITING_PAYMENT"].includes(paymentStatus) ||
    ["UNPAID", "PENDING", "AWAITING_PAYMENT"].includes(status)
  ) {
    return 6000;
  }
  // While in fulfillment (PROCESSING, READY_TO_FULFILL, SHIPPED, IN_TRANSIT, OUT_FOR_DELIVERY), poll every 8 seconds
  return 8000;
};

export default function AccountOrderDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const auth = useAuth();
  const user = auth?.user || null;
  const { dashboardSettingCopy } = useOutletContext() || {};
  const { i18n } = useTranslation();
  const [, setLangSync] = useState(0);

  const isIndo = isIndonesianLanguage(i18n);

  const VALID_TABS = ["all", "unpaid", "to_pack", "shipping", "completed", "returns", "cancelled"];
  const rawFromTab =
    location.state?.fromTab ||
    location.state?.tab ||
    searchParams.get("fromTab");
  let storedSessionTab = null;
  try {
    storedSessionTab = sessionStorage.getItem("tp_my_orders_last_tab");
  } catch (_) {}
  const fromTab = VALID_TABS.includes(rawFromTab)
    ? rawFromTab
    : VALID_TABS.includes(storedSessionTab)
      ? storedSessionTab
      : "all";

  const duitkuReturn = searchParams.get("duitkuReturn") === "1";
  const ipaymuReturn = searchParams.get("ipaymuReturn") === "1";
  const paymentReturn = searchParams.get("paymentReturn") === "1" || duitkuReturn || ipaymuReturn;
  const paymentCancelled = searchParams.get("paymentCancelled") === "1";
  const resultCode = searchParams.get("resultCode") || searchParams.get("responseCode");
  const returnStatus = String(searchParams.get("status") || "").trim().toLowerCase();
  const returnReference =
    searchParams.get("reference") ||
    searchParams.get("referenceId") ||
    searchParams.get("merchantOrderId") ||
    searchParams.get("trx_id") ||
    "";
  const isPaymentSuccessReturn =
    (duitkuReturn && (resultCode === "00" || resultCode === "0")) ||
    (ipaymuReturn &&
      !paymentCancelled &&
      (returnStatus === "berhasil" ||
        returnStatus === "success" ||
        searchParams.get("statusCode") === "1"));

  const [isSuccessModalDismissed, setIsSuccessModalDismissed] = useState(false);

  useEffect(() => {
    const handleSync = () => setLangSync((c) => c + 1);
    i18n?.on?.("languageChanged", handleSync);
    window.addEventListener("storage", handleSync);
    window.addEventListener("store_language_changed", handleSync);
    return () => {
      i18n?.off?.("languageChanged", handleSync);
      window.removeEventListener("storage", handleSync);
      window.removeEventListener("store_language_changed", handleSync);
    };
  }, [i18n]);

  const orderQuery = useQuery({
    queryKey: ["account", "orders", id],
    queryFn: () => fetchOrder(id),
    enabled: Boolean(id),
    refetchOnWindowFocus: true,
    refetchIntervalInBackground: false,
    refetchInterval: (query) => {
      const order = query.state.data?.data ?? query.state.data?.data?.data ?? null;
      return shouldPollOrderDetail(order);
    },
  });
  const groupedQuery = useQuery({
    queryKey: ["account", "orders", "grouped", id],
    queryFn: () => fetchOrderCheckoutPayment(id),
    enabled: Boolean(id),
    refetchOnWindowFocus: true,
    refetchIntervalInBackground: false,
    refetchInterval: (query) => {
      const groupedOrder = query.state.data?.data ?? null;
      return shouldPollGroupedOrder(groupedOrder) ? 8000 : false;
    },
  });

  // Fast-polling when returning from payment gateway with success (and active iPaymu sync if returning from iPaymu)
  useEffect(() => {
    if (!isPaymentSuccessReturn && !ipaymuReturn) return;
    if (ipaymuReturn && !paymentCancelled && id) {
      api.post(`/store/orders/my/${encodeURIComponent(String(id))}/ipaymu-sync`).catch(() => {});
    }
    let pollCount = 0;
    const interval = setInterval(() => {
      pollCount += 1;
      orderQuery.refetch();
      groupedQuery.refetch();
      if (pollCount >= 6) {
        clearInterval(interval);
      }
    }, 2500);
    return () => clearInterval(interval);
  }, [isPaymentSuccessReturn, ipaymuReturn, paymentCancelled, id]);

  // Unsuccessful or cancelled return notification
  useEffect(() => {
    const duitkuFailed = duitkuReturn && resultCode && resultCode !== "00" && resultCode !== "0";
    const ipaymuFailed =
      ipaymuReturn &&
      (returnStatus === "expired" || returnStatus === "failed" || returnStatus === "cancel");
    if (duitkuFailed || ipaymuFailed || paymentCancelled) {
      toast.error(
        isIndo
          ? "Pembayaran belum terselesaikan. Anda dapat mencoba kembali melalui tombol Bayar Sekarang."
          : "Payment was not completed. You can try again using the Pay Now button."
      );
      const clean = new URLSearchParams(searchParams);
      clean.delete("duitkuReturn");
      clean.delete("ipaymuReturn");
      clean.delete("paymentReturn");
      clean.delete("paymentCancelled");
      clean.delete("provider");
      clean.delete("status");
      clean.delete("resultCode");
      clean.delete("responseCode");
      setSearchParams(clean, { replace: true });
    }
  }, [duitkuReturn, ipaymuReturn, paymentCancelled, returnStatus, resultCode, isIndo, searchParams, setSearchParams]);

  const handleCloseSuccessModal = () => {
    setIsSuccessModalDismissed(true);
    const clean = new URLSearchParams(searchParams);
    clean.delete("duitkuReturn");
    clean.delete("ipaymuReturn");
    clean.delete("paymentReturn");
    clean.delete("paymentCancelled");
    clean.delete("provider");
    clean.delete("status");
    clean.delete("resultCode");
    clean.delete("responseCode");
    clean.delete("reference");
    clean.delete("referenceId");
    clean.delete("merchantOrderId");
    clean.delete("sid");
    clean.delete("trx_id");
    clean.delete("statusCode");
    setSearchParams(clean, { replace: true });
  };

  const handleTrackFromSuccessModal = () => {
    handleCloseSuccessModal();
    setTimeout(() => {
      scrollToTimeline();
    }, 150);
  };

  const orderDetail = orderQuery.data?.data ?? orderQuery.data?.data?.data ?? null;
  const paymentReadModel = groupedQuery.data?.data ?? null;

  const isIpaymuOrder = Boolean(
    String(
      paymentReadModel?.collection?.collectionRail ||
        paymentReadModel?.collection?.provider ||
        paymentReadModel?.paymentMethod ||
        orderDetail?.paymentMethod ||
        ""
    )
      .toUpperCase()
      .includes("IPAYMU")
  );
  const isOrderUnpaid =
    String(orderDetail?.paymentStatus || paymentReadModel?.paymentStatus || "UNPAID").toUpperCase() !==
      "PAID" && String(orderDetail?.status || "").toLowerCase() !== "cancelled";

  const ipaymuChannelsQuery = useQuery({
    queryKey: ["ipaymu-payment-channels"],
    queryFn: fetchIpaymuPaymentChannels,
    enabled: Boolean(isIpaymuOrder && isOrderUnpaid),
    staleTime: 10 * 60 * 1000,
    retry: 1,
  });
  const ipaymuChannels = Array.isArray(ipaymuChannelsQuery.data?.channels)
    ? ipaymuChannelsQuery.data.channels
    : [];

  const isActuallyPaidFromServer =
    String(orderDetail?.paymentStatus || paymentReadModel?.paymentStatus || "").toUpperCase() ===
    "PAID";
  const showPaymentSuccessModal =
    (isPaymentSuccessReturn || (ipaymuReturn && !paymentCancelled && isActuallyPaidFromServer)) &&
    !isSuccessModalDismissed;
  let orderDetail2026 = null;
  let adapterError = null;

  if (orderDetail) {
    try {
      orderDetail2026 = normalizeOrderDetailFor2026({
        order: orderDetail,
        payment: paymentReadModel,
        isIndo,
        isPaymentSuccessReturn,
      });
    } catch (err) {
      console.error("[AccountOrderDetailPage] adapter error", err);
      adapterError = err;
    }
  }

  // URL normalization: if accessed with numeric ID (e.g. 147), normalize to compactOrderNo (e.g. TP-261111-0147)
  useEffect(() => {
    if (!orderDetail2026?.orderMeta?.orderNo) return;
    const targetRef = orderDetail2026.orderMeta.orderNo;
    if (targetRef && targetRef !== "-" && id !== targetRef) {
      navigate(`/user/my-orders/${targetRef}`, { replace: true });
    }
  }, [orderDetail2026?.orderMeta?.orderNo, id, navigate]);

  const scrollToTimeline = () => {
    document
      .getElementById("aod-order-timeline")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handlePrint = () => {
    window.print();
    toast.success("Print dialog opened.");
  };

  const openUrl = (url) => {
    if (!url) return false;
    if (/^https?:\/\//i.test(url)) {
      window.open(url, "_blank", "noopener,noreferrer");
      return true;
    }
    navigate(url);
    return true;
  };

  const handleInvoice = (action) => {
    if (action?.url && openUrl(action.url)) {
      toast.success("Invoice opened.");
      return;
    }
    window.print();
    toast.success("Invoice print fallback opened.");
  };

  const handleTrack = (action) => {
    if (action?.url && openUrl(action.url)) {
      toast.success("Tracking opened.");
      return;
    }
    if (action?.path && openUrl(action.path)) {
      return;
    }
    scrollToTimeline();
  };

  const handleCopy = async (value, message = "Copied.") => {
    const normalized = String(value || "").trim();
    if (!normalized) return;
    try {
      await navigator.clipboard.writeText(normalized);
      toast.success(message);
    } catch {
      toast.error("Copy failed.");
    }
  };

  const handleRetry = () => {
    orderQuery.refetch();
    groupedQuery.refetch();
  };
  const handleContactSupport = () => {
    const target =
      orderDetail2026?.actionability?.contactSupport?.path ||
      `/contact-us?topic=order&ref=${encodeURIComponent(orderDetail2026?.order?.code || id || "")}`;
    navigate(target);
  };

  const [isCancelling, setIsCancelling] = useState(false);
  const [isPaying, setIsPaying] = useState(false);
  const [isConfirmingReceipt, setIsConfirmingReceipt] = useState(false);

  const handleConfirmReceipt = async () => {
    if (!id || isConfirmingReceipt) return;
    setIsConfirmingReceipt(true);
    try {
      await api.post(`/store/orders/my/${id}/confirm-receipt`);
      toast.success(
        isIndo
          ? "Pesanan berhasil dikonfirmasi diterima. Terima kasih!"
          : "Order receipt successfully confirmed. Thank you!"
      );
      await Promise.all([orderQuery.refetch(), groupedQuery.refetch()]);
    } catch (err) {
      console.error("[AccountOrderDetailPage] confirm receipt error", err);
      const msg =
        err?.response?.data?.message ||
        (isIndo ? "Gagal mengonfirmasi penerimaan pesanan." : "Failed to confirm order receipt.");
      toast.error(msg);
    } finally {
      setIsConfirmingReceipt(false);
    }
  };

  const handleCancelOrder = async () => {
    if (!id || isCancelling) return;
    setIsCancelling(true);
    try {
      await api.post(`/store/orders/my/${id}/cancel`);
      toast.success(isIndo ? "Pesanan berhasil dibatalkan." : "Order successfully cancelled.");
      await Promise.all([orderQuery.refetch(), groupedQuery.refetch()]);
    } catch (err) {
      console.error("[AccountOrderDetailPage] cancel error", err);
      const msg = err?.response?.data?.message || (isIndo ? "Gagal membatalkan pesanan." : "Failed to cancel order.");
      toast.error(msg);
    } finally {
      setIsCancelling(false);
    }
  };

  const handlePayNow = async (newMethodCode = null) => {
    if (!id || isPaying) return;

    const resolvedOrderIdForPath = orderDetail?.id || paymentReadModel?.orderId || id;
    const hasIpaymuDirect = Boolean(
      paymentReadModel?.ipaymuDirectInstruction ||
        paymentReadModel?.collection?.ipaymuDirectInstruction
    );

    // If no new method is specified:
    // - For iPaymu Direct Payment (VA / QRIS / Minimarket), open our native payment page directly.
    // - Otherwise open active hosted paymentUrl if available.
    if (!newMethodCode) {
      if (hasIpaymuDirect) {
        navigate(`/user/my-orders/${encodeURIComponent(String(resolvedOrderIdForPath))}/payment`);
        return;
      }
      const directUrl =
        orderDetail2026?.actionability?.payment?.url ||
        orderDetail?.paymentUrl ||
        paymentReadModel?.paymentUrl;
      if (directUrl && /^https?:\/\//i.test(directUrl)) {
        window.location.href = directUrl;
        return;
      }
    }

    setIsPaying(true);
    try {
      const isIpaymuChannelCode =
        Boolean(newMethodCode) &&
        (String(newMethodCode).includes(":") || isIpaymuOrder);
      const payload = newMethodCode
        ? isIpaymuChannelCode
          ? { gateway: "IPAYMU", ipaymuPaymentChannel: newMethodCode, forceNew: true }
          : { paymentMethod: newMethodCode, forceNew: true }
        : {};
      const { data } = await api.post(`/store/orders/my/${id}/pay`, payload);
      if (data?.redirectToPaymentPage && data?.paymentPagePath) {
        await Promise.all([orderQuery.refetch(), groupedQuery.refetch()]);
        navigate(data.paymentPagePath);
      } else if (data?.paymentUrl && /^https?:\/\//i.test(data.paymentUrl)) {
        window.location.href = data.paymentUrl;
      } else {
        toast.error(isIndo ? "Sesi pembayaran tidak valid." : "Invalid payment session.");
      }
    } catch (err) {
      console.error("[AccountOrderDetailPage] pay error", err);
      const msg = err?.response?.data?.message || (isIndo ? "Gagal mengarahkan ke halaman pembayaran." : "Failed to initiate payment.");
      toast.error(msg);
    } finally {
      setIsPaying(false);
    }
  };

  const invalidIdError = !id ? new Error("Invalid order id.") : null;
  const missingOrderError =
    !orderQuery.isLoading && !orderQuery.isError && id && !orderDetail
      ? new Error("Order not found.")
      : null;

  return (
    <AccountOrderDetail2026View
      orderDetail={orderDetail2026}
      isLoading={orderQuery.isLoading}
      error={invalidIdError || (orderQuery.isError ? orderQuery.error : null) || missingOrderError || adapterError}
      LinkComponent={Link}
      fromTab={fromTab}
      onPrint={handlePrint}
      onInvoice={handleInvoice}
      onTrack={handleTrack}
      onTimeline={scrollToTimeline}
      onContactSupport={handleContactSupport}
      onCancelOrder={handleCancelOrder}
      isCancelling={isCancelling}
      onConfirmReceipt={handleConfirmReceipt}
      isConfirmingReceipt={isConfirmingReceipt}
      onPayNow={handlePayNow}
      isPaying={isPaying}
      onCopy={handleCopy}
      onRetry={handleRetry}
      rawOrder={orderDetail}
      groupedOrder={paymentReadModel}
      user={user}
      dashboardSettingCopy={dashboardSettingCopy}
      isIndo={isIndo}
      showPaymentSuccessModal={showPaymentSuccessModal}
      onCloseSuccessModal={handleCloseSuccessModal}
      onTrackFromSuccessModal={handleTrackFromSuccessModal}
      returnReference={returnReference}
      isPaymentSuccessReturn={isPaymentSuccessReturn}
      isIpaymuOrder={isIpaymuOrder}
      ipaymuChannels={ipaymuChannels}
    />
  );
}
