import React, { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import {
  fetchAdminOrderByInvoice,
  fetchAdminOrderShippingLabel,
  updateAdminOrderStatus,
} from "../../lib/adminApi.js";
import QueryState from "../../components/primitives/ui/QueryState.jsx";
import AdminOrderDetail2026View from "../../components/admin/orders/AdminOrderDetail2026View.jsx";
import AccountOrderInvoicePrint, {
  AccountOrderInvoiceModal,
} from "../account/invoice/AccountOrderInvoicePrint.jsx";
import { buildAccountOrderInvoiceModel } from "../account/invoice/accountOrderInvoiceAdapter.js";
import AdminOrderAuditReportModal from "../../components/admin/orders/AdminOrderAuditReportModal.jsx";
import { buildAdminOrderAuditReportModel } from "../../components/admin/orders/adminOrderAuditReportPdf.js";
import { SellerShippingLabelModal } from "../../features/sellerWorkspace2026/orders/print/SellerShippingLabelPrint.jsx";
import useStoreBranding from "../../hooks/useStoreBranding.js";
import { getCachedClientLogoUrl, getClientLogoUrl } from "../../lib/branding.js";
import { useAdminAuth } from "../../auth/authDomainHooks.js";

const formatCompactOrderNumber = (invoiceNo, orderId, createdAt) => {
  const raw = String(invoiceNo || "").trim();
  if (!raw && !orderId) return "-";
  if (/^TP-\d{6}-\w+/i.test(raw)) return raw;

  const d = createdAt ? new Date(createdAt) : null;
  const dateStr =
    d && !Number.isNaN(d.getTime())
      ? `${String(d.getFullYear()).slice(-2)}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`
      : "261104";

  const numPart = orderId
    ? String(orderId).padStart(4, "0")
    : raw.replace(/[^A-Za-z0-9]/g, "").slice(-4) || "0001";

  return `TP-${dateStr}-${numPart}`;
};

export default function OrderDetail() {
  const { invoiceNo } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { i18n } = useTranslation("admin");

  const shouldOpenInvoice = searchParams.get("print") === "1";
  const [notice, setNotice] = useState(null);
  const [isInvoiceModalOpen, setIsInvoiceModalOpen] = useState(false);
  const [isAuditReportOpen, setIsAuditReportOpen] = useState(false);
  const [shippingLabel, setShippingLabel] = useState(null);
  const [isShippingLabelOpen, setIsShippingLabelOpen] = useState(false);
  const [isLoadingLabel, setIsLoadingLabel] = useState(false);
  const noticeTimerRef = useRef(null);
  const autoOpenInvoiceDoneRef = useRef(false);
  const [, setLangSyncCounter] = useState(0);

  // Sync language with navbar and local storage
  useEffect(() => {
    const handleSync = () => setLangSyncCounter((c) => c + 1);
    i18n.on("languageChanged", handleSync);
    window.addEventListener("storage", handleSync);
    window.addEventListener("adminLanguageChange", handleSync);
    return () => {
      i18n.off("languageChanged", handleSync);
      window.removeEventListener("storage", handleSync);
      window.removeEventListener("adminLanguageChange", handleSync);
    };
  }, [i18n]);

  const isIndo = (() => {
    const lang = (i18n.language || "").toLowerCase();
    if (lang.startsWith("id")) return true;
    if (typeof window !== "undefined") {
      try {
        const stored = JSON.parse(
          window.localStorage.getItem("adminLanguage") || "null"
        );
        if (
          stored?.isoCode?.toLowerCase()?.startsWith("id") ||
          stored?.name?.toLowerCase()?.includes("indonesia")
        ) {
          return true;
        }
      } catch {
        // ignore
      }
    }
    return false;
  })();

  const orderQuery = useQuery({
    queryKey: ["admin-order", invoiceNo],
    queryFn: () => fetchAdminOrderByInvoice(invoiceNo),
    enabled: Boolean(invoiceNo),
  });

  const order =
    orderQuery.data?.data ??
    orderQuery.data?.data?.data ??
    orderQuery.data?.data?.order ??
    null;

  // Always load branding once order is ready so Ctrl+P direct print also includes the dynamic logo
  const { branding } = useStoreBranding({ enabled: Boolean(order) });
  const { user: adminUser } = useAdminAuth();

  const resolvedGeneratedBy = useMemo(() => {
    const name = String(adminUser?.name || "").trim();
    const email = String(adminUser?.email || "").trim();
    const id = adminUser?.id;
    if (name && id) return `${name} (Admin #${id})`;
    if (name && email) return `${name} (${email})`;
    if (name) return name;
    if (email) return email;
    return isIndo ? "Admin TP PRENEURS" : "TP PRENEURS Admin";
  }, [adminUser, isIndo]);

  const resolvedBrandLogoUrl = useMemo(
    () => getClientLogoUrl(branding?.clientLogoUrl || getCachedClientLogoUrl()),
    [branding?.clientLogoUrl]
  );

  const adminInvoiceData = useMemo(() => {
    if (!order) return null;
    return buildAccountOrderInvoiceModel({
      order,
      isIndo,
      brandLogoUrl: resolvedBrandLogoUrl,
      generatedContext: "admin",
    });
  }, [order, resolvedBrandLogoUrl, isIndo]);

  const adminAuditReportData = useMemo(() => {
    if (!order) return null;
    return buildAdminOrderAuditReportModel({
      order,
      isIndo,
      brandLogoUrl: resolvedBrandLogoUrl,
      generatedBy: resolvedGeneratedBy,
    });
  }, [order, resolvedBrandLogoUrl, resolvedGeneratedBy, isIndo]);

  const showTransientNotice = (type, text, durationMs = 4000) => {
    if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    setNotice({ type, text });
    noticeTimerRef.current = setTimeout(() => {
      setNotice(null);
      noticeTimerRef.current = null;
    }, durationMs);
  };

  const updateMutation = useMutation({
    mutationFn: ({ orderId, payload }) => updateAdminOrderStatus(orderId, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-order", invoiceNo] });
      qc.invalidateQueries({ queryKey: ["admin-orders"], exact: false });
      orderQuery.refetch();
      showTransientNotice(
        "success",
        isIndo ? "Status pesanan berhasil diperbarui." : "Order status updated successfully.",
        3500
      );
    },
    onError: (err) => {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        (isIndo ? "Gagal memperbarui status pesanan." : "Failed to update order status.");
      showTransientNotice("error", msg, 5000);
    },
  });

  // URL normalization: if accessed with raw ID/invoice (e.g. STORE-IDEMP-...), normalize to TP-YYMMDD-XXXX
  useEffect(() => {
    if (!order) return;
    const orderId = order.id || order.orderId;
    const rawInvoice = order.invoiceNo || order.invoice || invoiceNo;
    const createdAt = order.createdAt || order.orderTime || null;
    const compactNo = formatCompactOrderNumber(rawInvoice, orderId, createdAt);
    if (compactNo && compactNo !== "-" && invoiceNo !== compactNo && !shouldOpenInvoice) {
      navigate(`/admin/orders/${compactNo}`, { replace: true });
    }
  }, [order, invoiceNo, shouldOpenInvoice, navigate]);

  // Open clean Invoice Modal if accessed with ?print=1
  useEffect(() => {
    if (!shouldOpenInvoice || autoOpenInvoiceDoneRef.current) return;
    if (orderQuery.isLoading || orderQuery.isError || !order) return;
    autoOpenInvoiceDoneRef.current = true;
    setIsInvoiceModalOpen(true);
  }, [shouldOpenInvoice, orderQuery.isLoading, orderQuery.isError, order]);

  const handleUpdateStatus = (newStatus) => {
    const orderId = order?.id || order?.orderId;
    if (!orderId || !newStatus) return;
    updateMutation.mutate({ orderId, payload: { status: newStatus } });
  };

  const handleOpenInvoice = () => {
    setIsAuditReportOpen(false);
    setIsShippingLabelOpen(false);
    setIsInvoiceModalOpen(true);
  };

  const handleOpenAuditReport = () => {
    setIsInvoiceModalOpen(false);
    setIsShippingLabelOpen(false);
    setIsAuditReportOpen(true);
  };

  const handleOpenShippingLabel = async (suborderId = null) => {
    const orderId = order?.id || order?.orderId;
    if (!orderId || isLoadingLabel) return;
    try {
      setIsLoadingLabel(true);
      const label = await fetchAdminOrderShippingLabel(orderId, suborderId);
      if (!label?.canPrint) {
        showTransientNotice(
          "error",
          label?.reason ||
            (isIndo
              ? "Label pengiriman tidak tersedia untuk pesanan ini."
              : "Shipping label is not available for this order."),
          5000
        );
        return;
      }
      setIsInvoiceModalOpen(false);
      setIsAuditReportOpen(false);
      setShippingLabel(label);
      setIsShippingLabelOpen(true);
    } catch (err) {
      showTransientNotice(
        "error",
        err?.response?.data?.message ||
          err?.message ||
          (isIndo ? "Gagal memuat label pengiriman." : "Failed to load shipping label."),
        5000
      );
    } finally {
      setIsLoadingLabel(false);
    }
  };

  const isEmpty = !orderQuery.isLoading && !orderQuery.isError && !order;

  return (
    <QueryState
      isLoading={orderQuery.isLoading}
      isError={orderQuery.isError}
      error={orderQuery.error}
      isEmpty={isEmpty}
      emptyTitle={isIndo ? "Pesanan tidak ditemukan" : "Order not found"}
      emptyHint={isIndo ? "Periksa kembali nomor referensi atau invoice pesanan." : "Please verify order reference or invoice number."}
      onRetry={() => orderQuery.refetch()}
    >
      {order && (
        <>
          <AdminOrderDetail2026View
            order={order}
            isIndo={isIndo}
            onUpdateStatus={handleUpdateStatus}
            isUpdating={updateMutation.isPending}
            onPrint={handleOpenInvoice}
            onOpenAuditReport={handleOpenAuditReport}
            onPrintShippingLabel={handleOpenShippingLabel}
            isLoadingShippingLabel={isLoadingLabel}
            onRefreshOrder={() => {
              qc.invalidateQueries({ queryKey: ["admin", "shipping-reconciliation"] });
              orderQuery.refetch();
            }}
            noticeMessage={notice}
          />

          {/* Always-mounted clean A4 Invoice portal protects direct Ctrl+P from leaking Admin UI */}
          {adminInvoiceData && !isAuditReportOpen && !isShippingLabelOpen ? (
            <AccountOrderInvoicePrint invoiceData={adminInvoiceData} />
          ) : null}

          {isInvoiceModalOpen && adminInvoiceData ? (
            <AccountOrderInvoiceModal
              isOpen={isInvoiceModalOpen}
              onClose={() => setIsInvoiceModalOpen(false)}
              invoiceData={adminInvoiceData}
            />
          ) : null}

          {isAuditReportOpen && adminAuditReportData ? (
            <AdminOrderAuditReportModal
              isOpen={isAuditReportOpen}
              onClose={() => setIsAuditReportOpen(false)}
              report={adminAuditReportData}
            />
          ) : null}

          <SellerShippingLabelModal
            isOpen={isShippingLabelOpen}
            onClose={() => {
              setIsShippingLabelOpen(false);
              setShippingLabel(null);
            }}
            label={shippingLabel}
            isIndo={isIndo}
          />
        </>
      )}
    </QueryState>
  );
}
