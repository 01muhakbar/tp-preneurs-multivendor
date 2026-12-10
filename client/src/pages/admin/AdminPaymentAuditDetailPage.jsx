import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { toast } from "react-hot-toast";
import {
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  ExternalLink,
  MessageCircle,
  Package,
  RefreshCw,
  ShieldCheck,
  Store,
  Truck,
} from "lucide-react";
import {
  confirmAdminDirectPaySession,
  fetchAdminPaymentAuditDetail,
  reconcileAdminPaymentAudit,
} from "../../api/adminPaymentAudit.ts";
import { formatCurrency } from "../../utils/format.js";
import {
  getSplitOperationalBridge,
  getSplitOperationalFinality,
  getSplitOperationalPayment,
  getSplitOperationalShipment,
} from "../../utils/splitOperationalTruth.ts";
import "./AdminPaymentAuditPage.css";

const DETAIL_COPY = {
  id: {
    backToList: "← Kembali ke Daftar Audit",
    syncBtn: "Sinkronkan Status",
    syncingBtn: "Menyinkronkan...",
    syncSuccess: "Audit & status pembayaran berhasil disinkronkan.",
    syncFail: "Gagal menyinkronkan status audit pembayaran.",
    openOrder: "Buka Order",
    pageEyebrow: "Detail Audit Pembayaran",
    buyerPrefix: "Pembeli:",
    singleStore: "Toko Tunggal",
    multiStore: "Multi-Toko",
    legacyMode: "Order Legacy",
    parentSummaryTitle: "Ringkasan Finansial Pesanan",
    buyerLabel: "Informasi Pembeli",
    totalsLabel: "Rincian Biaya",
    itemsCount: "Jumlah Item",
    subtotal: "Subtotal Produk",
    shipping: "Ongkos Kirim",
    serviceFee: "Biaya Layanan",
    grandTotal: "Total Pembayaran",
    paidSplits: "Split Lunas",
    underReview: "Cek Bukti",
    notConfirmed: "Belum Lunas",
    rejectedProofs: "Bukti Ditolak",
    auditContextTitle: "Konteks Gateway & Audit",
    invoiceRef: "Ref Invoice",
    paymentMethod: "Metode Bayar",
    channelLabel: "Kanal Pembayaran",
    sessionStatus: "Status Sesi Gateway",
    callbackState: "Webhook Callback",
    hostedUrl: "Halaman Gateway",
    openGateway: "Buka Halaman Duitku ↗",
    createdAt: "Waktu Dibuat",
    updatedAt: "Terakhir Diperbarui",
    legacyNotice: "Pesanan legacy sebelum split-payment aktif.",
    storeSplitTotal: "Total Tagihan Toko",
    chatBuyerWa: "Chat WA Pembeli",
    chatSellerWa: "Chat WA Penjual",
    itemsTitle: "Produk dalam Pesanan",
    paymentProfile: "Profil Rekening Toko",
    shipmentOverview: "Status Pengiriman Toko",
    escrowRailTitle: "Escrow Platform TP Preneurs (Duitku)",
    escrowRailDesc:
      "Verifikasi via gateway platform; penjual memproses pesanan setelah pembayaran lunas.",
    noPaymentProfile: "Tidak ada profil rekening manual.",
    noPaymentRecords: "Belum ada catatan pembayaran pada suborder ini.",
    noPaymentClosed: "Suborder berstatus tutup permanen tanpa pembayaran aktif.",
    escrowGateNote: "Pengiriman dikunci hingga pembayaran lunas.",
    escrowClearNote: "Pembayaran terkonfirmasi — hak pengiriman seller terbuka.",
    paymentCardTitle: "Tagihan Pembayaran",
    channelField: "Kanal",
    typeField: "Tipe",
    amountField: "Nominal",
    paidAtField: "Dibayar Pada",
    expiresField: "Kedaluwarsa",
    proofField: "Bukti Transfer",
    yesLabel: "Ada",
    noLabel: "Belum Ada",
    gatewayAutoTitle: "Verifikasi Otomatis Gateway",
    gatewayPaidBadge: "Webhook Terverifikasi (Lunas)",
    gatewayClosedBadge: "Sesi Berakhir / Dibatalkan",
    gatewayPendingBadge: "Menunggu Callback Gateway",
    gatewayAutoDesc: "Validasi berjalan otomatis via Webhook Gateway.",
    latestProof: "Bukti Transfer Manual",
    senderLabel: "Pengirim",
    walletLabel: "Bank / E-Wallet",
    transferAmtLabel: "Nominal Transfer",
    transferTimeLabel: "Waktu Transfer",
    buyerNoteLabel: "Catatan Pembeli",
    reviewNoteLabel: "Catatan Verifikator",
    reviewedByLabel: "Diverifikasi Oleh",
    openProofPdf: "Buka Dokumen Bukti (PDF) ↗",
    openProofImg: "Lihat Foto Bukti Penuh ↗",
    noProofManual: "Belum ada bukti transfer yang diunggah.",
    timelineTitle: "Riwayat Perubahan Status",
    eventsSuffix: "aktivitas",
    techDetailToggle: "Lihat detail audit teknis",
    noLogs: "Belum ada riwayat aktivitas.",
    railGateway: "Duitku (Payment Gateway)",
    railIpaymu: "iPaymu (Payment Gateway)",
    railDirect: "Pembayaran Langsung Platform (0% Biaya)",
    railManual: "QRIS / Transfer Toko",
    confirmDirectBtn: "Konfirmasi Lunas Direct Pay",
    confirmingDirectBtn: "Mengonfirmasi...",
    confirmDirectSuccess: "Pembayaran Direct Pay berhasil dikonfirmasi lunas!",
    confirmDirectFail: "Gagal mengonfirmasi pelunasan Direct Pay.",
    copyOrder: "Salin No. Pesanan",
    copiedOrder: "Nomor pesanan berhasil disalin!",
    visitStore: "Lihat Toko",
    providerLabel: "Provider",
    accountLabel: "Rekening",
    merchantLabel: "Merchant",
    statusMap: {
      PAID: "Lunas",
      UNPAID: "Belum Dibayar",
      PENDING: "Menunggu Verifikasi",
      PENDING_CONFIRMATION: "Perlu Cek Bukti",
      PARTIALLY_PAID: "Sebagian Lunas",
      EXPIRED: "Kedaluwarsa",
      CANCELLED: "Dibatalkan",
      REJECTED: "Ditolak",
      FAILED: "Gagal",
      DELIVERED: "Terkirim",
      COMPLETED: "Selesai",
      SHIPPED: "Dikirim",
      IN_TRANSIT: "Dalam Pengiriman",
      PACKED: "Dikemas",
      UNFULFILLED: "Belum Dikemas",
      CREATED: "Dibuat",
      BOUND: "Terikat (Valid)",
      NONE: "Belum Ada",
    },
  },
  en: {
    backToList: "← Back to Payment Audit",
    syncBtn: "Sync Status",
    syncingBtn: "Syncing...",
    syncSuccess: "Payment audit & statuses synchronized successfully.",
    syncFail: "Failed to synchronize payment audit status.",
    openOrder: "Open Order",
    pageEyebrow: "Payment Audit Detail",
    buyerPrefix: "Buyer:",
    singleStore: "Single Store",
    multiStore: "Multi-Store",
    legacyMode: "Legacy Order",
    parentSummaryTitle: "Order Financial Summary",
    buyerLabel: "Buyer Information",
    totalsLabel: "Amount Breakdown",
    itemsCount: "Item Count",
    subtotal: "Subtotal",
    shipping: "Shipping Fee",
    serviceFee: "Service Fee",
    grandTotal: "Grand Total",
    paidSplits: "Paid Splits",
    underReview: "Proof Review",
    notConfirmed: "Unpaid / Closed",
    rejectedProofs: "Rejected Proofs",
    auditContextTitle: "Gateway & Audit Context",
    invoiceRef: "Invoice Ref",
    paymentMethod: "Payment Method",
    channelLabel: "Payment Channel",
    sessionStatus: "Gateway Session",
    callbackState: "Webhook Callback",
    hostedUrl: "Gateway URL",
    openGateway: "Open Duitku Page ↗",
    createdAt: "Created At",
    updatedAt: "Last Updated",
    legacyNotice: "Legacy order predating split-payment flow.",
    storeSplitTotal: "Store Split Total",
    chatBuyerWa: "WhatsApp Buyer",
    chatSellerWa: "WhatsApp Seller",
    itemsTitle: "Items in Order",
    paymentProfile: "Store Bank Profile",
    shipmentOverview: "Store Fulfillment Status",
    escrowRailTitle: "TP Preneurs Platform Escrow (Duitku)",
    escrowRailDesc:
      "Verified via platform gateway; seller processes the order after payment reaches Paid.",
    noPaymentProfile: "No manual bank profile attached.",
    noPaymentRecords: "No payment records attached to this split.",
    noPaymentClosed: "Suborder is permanently closed without active payment.",
    escrowGateNote: "Fulfillment locked until payment is marked Paid.",
    escrowClearNote: "Payment confirmed — seller fulfillment gate unlocked.",
    paymentCardTitle: "Payment Record",
    channelField: "Channel",
    typeField: "Type",
    amountField: "Amount",
    paidAtField: "Paid At",
    expiresField: "Expires",
    proofField: "Transfer Proof",
    yesLabel: "Available",
    noLabel: "None",
    gatewayAutoTitle: "Automated Gateway Verification",
    gatewayPaidBadge: "Webhook Verified (Paid)",
    gatewayClosedBadge: "Session Expired / Cancelled",
    gatewayPendingBadge: "Awaiting Gateway Callback",
    gatewayAutoDesc: "Validated automatically via Gateway Webhook.",
    latestProof: "Manual Transfer Proof",
    senderLabel: "Sender",
    walletLabel: "Bank / Wallet",
    transferAmtLabel: "Transfer Amount",
    transferTimeLabel: "Transfer Time",
    buyerNoteLabel: "Buyer Note",
    reviewNoteLabel: "Reviewer Note",
    reviewedByLabel: "Reviewed By",
    openProofPdf: "Open Proof PDF ↗",
    openProofImg: "Open Full Image ↗",
    noProofManual: "No transfer proof uploaded yet.",
    timelineTitle: "Status Activity Timeline",
    eventsSuffix: "events",
    techDetailToggle: "View technical metadata",
    noLogs: "No activity logs recorded yet.",
    railGateway: "Duitku (Payment Gateway)",
    railIpaymu: "iPaymu (Payment Gateway)",
    railDirect: "Platform Direct Pay (0% Fee)",
    railManual: "Store QRIS / Transfer",
    confirmDirectBtn: "Confirm Direct Pay Settlement",
    confirmingDirectBtn: "Confirming...",
    confirmDirectSuccess: "Platform Direct Pay settled successfully!",
    confirmDirectFail: "Failed to settle Platform Direct Pay session.",
    copyOrder: "Copy Order ID",
    copiedOrder: "Order ID copied to clipboard!",
    visitStore: "Visit Store",
    providerLabel: "Provider",
    accountLabel: "Account",
    merchantLabel: "Merchant",
    statusMap: {
      PAID: "Paid",
      UNPAID: "Unpaid",
      PENDING: "Pending",
      PENDING_CONFIRMATION: "Under Review",
      PARTIALLY_PAID: "Partially Paid",
      EXPIRED: "Expired",
      CANCELLED: "Cancelled",
      REJECTED: "Rejected",
      FAILED: "Failed",
      DELIVERED: "Delivered",
      COMPLETED: "Completed",
      SHIPPED: "Shipped",
      IN_TRANSIT: "In Transit",
      PACKED: "Packed",
      UNFULFILLED: "Unfulfilled",
      CREATED: "Created",
      BOUND: "Bound (Valid)",
      NONE: "None",
    },
  },
};

function resolveIsIndonesian(i18nLanguage) {
  try {
    if (typeof window !== "undefined") {
      const raw = window.localStorage.getItem("adminLanguage");
      if (raw) {
        const parsed = JSON.parse(raw);
        const code = String(parsed?.isoCode || parsed?.code || parsed || "").toLowerCase();
        if (code.startsWith("id")) return true;
        if (code.startsWith("en")) return false;
      }
    }
  } catch {
    // ignore JSON error
  }
  return String(i18nLanguage || "en").toLowerCase().startsWith("id");
}

function normalizeWaHref(phoneRaw, messageText = "") {
  const digits = String(phoneRaw || "").replace(/\D/g, "");
  if (!digits) return null;
  const intl = digits.startsWith("0")
    ? `62${digits.slice(1)}`
    : digits.startsWith("62")
      ? digits
      : digits;
  const encoded = messageText ? `?text=${encodeURIComponent(messageText)}` : "";
  return `https://wa.me/${intl}${encoded}`;
}

function formatDateTime(value, isId) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat(isId ? "id-ID" : "en-US", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function mapStatusText(raw, dict) {
  const code = String(raw || "").trim().toUpperCase();
  if (!code) return "-";
  return dict.statusMap[code] || raw;
}

function toneToClass(tone) {
  const t = String(tone || "").toLowerCase();
  if (t === "emerald" || t === "success" || t === "green") return "is-success";
  if (t === "amber" || t === "warning" || t === "orange") return "is-warning";
  if (t === "rose" || t === "danger" || t === "red") return "is-danger";
  if (t === "sky" || t === "indigo" || t === "blue" || t === "info") return "is-info";
  return "";
}

function splitAuditNote(rawNote) {
  const text = String(rawNote || "").trim();
  if (!text) return { summary: "", technical: "" };
  const idx = text.indexOf("[audit ");
  if (idx === -1) return { summary: text, technical: "" };
  return {
    summary: text.slice(0, idx).trim(),
    technical: text.slice(idx).trim(),
  };
}

function readCollection(source) {
  const collection = source?.collection || {};
  return {
    rail: source?.collectionRail || collection.collectionRail || "LEGACY_QRIS",
    claimState: source?.claimState || collection.claimState || "-",
    attemptStatus: source?.attemptStatus || collection.attemptStatus || "-",
    paymentUrl: source?.paymentUrl || collection.paymentUrl || null,
    callbackState: source?.callbackState || collection.callbackState || "NONE",
    manualReviewReason: source?.manualReviewReason || collection.manualReviewReason || null,
  };
}

function summarizeOperationalCounts(suborders) {
  return (Array.isArray(suborders) ? suborders : []).reduce(
    (acc, suborder) => {
      const payment = getSplitOperationalPayment(suborder);
      if (payment.status === "PAID") acc.paidSuborders += 1;
      else if (payment.status === "PENDING_CONFIRMATION") acc.pendingSuborders += 1;
      else acc.unpaidSuborders += 1;
      return acc;
    },
    { paidSuborders: 0, pendingSuborders: 0, unpaidSuborders: 0 }
  );
}

export default function AdminPaymentAuditDetailPage() {
  const { orderId } = useParams();
  const queryClient = useQueryClient();
  const { i18n } = useTranslation("admin");
  const [langTick, setLangTick] = useState(0);
  const [reconcileNotice, setReconcileNotice] = useState(null);
  const [copiedOrderId, setCopiedOrderId] = useState(false);

  useEffect(() => {
    const sync = () => setLangTick((prev) => prev + 1);
    i18n.on("languageChanged", sync);
    window.addEventListener("adminLanguageChange", sync);
    window.addEventListener("storage", sync);
    return () => {
      i18n.off("languageChanged", sync);
      window.removeEventListener("adminLanguageChange", sync);
      window.removeEventListener("storage", sync);
    };
  }, [i18n]);

  const isId = useMemo(() => resolveIsIndonesian(i18n.language), [i18n.language, langTick]);
  const dict = isId ? DETAIL_COPY.id : DETAIL_COPY.en;

  const normalizedLookup = String(orderId || "").trim();
  const isValidLookup =
    Boolean(normalizedLookup) &&
    ((Number.isInteger(Number(normalizedLookup)) && Number(normalizedLookup) > 0) ||
      /^TP-\d{6}-\d+$/i.test(normalizedLookup) ||
      /^STORE-IDEMP-/i.test(normalizedLookup));

  const auditQuery = useQuery({
    queryKey: ["admin", "payment-audit", "detail", orderId],
    queryFn: () => fetchAdminPaymentAuditDetail(orderId),
    enabled: isValidLookup,
  });

  const reconcileMutation = useMutation({
    mutationFn: () => reconcileAdminPaymentAudit(orderId),
    onSuccess: (updatedData) => {
      queryClient.setQueryData(["admin", "payment-audit", "detail", orderId], updatedData);
      queryClient.invalidateQueries({ queryKey: ["admin", "payment-audit"], exact: false });
      queryClient.invalidateQueries({ queryKey: ["admin-order"], exact: false });
      queryClient.invalidateQueries({ queryKey: ["admin-orders"], exact: false });
      setReconcileNotice({ type: "success", message: dict.syncSuccess });
      toast.success(dict.syncSuccess);
    },
    onError: (err) => {
      const msg = err?.response?.data?.message || err?.message || dict.syncFail;
      setReconcileNotice({ type: "error", message: msg });
      toast.error(msg);
    },
  });

  const confirmDirectMutation = useMutation({
    mutationFn: (sessionId) =>
      confirmAdminDirectPaySession(sessionId, {
        note: "Konfirmasi manual 1-klik oleh Admin melalui Audit Pembayaran.",
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["admin", "payment-audit", "detail", orderId],
      });
      await queryClient.invalidateQueries({
        queryKey: ["admin", "payment-audit"],
        exact: false,
      });
      await queryClient.invalidateQueries({ queryKey: ["admin-order"], exact: false });
      await queryClient.invalidateQueries({ queryKey: ["admin-orders"], exact: false });
      setReconcileNotice({ type: "success", message: dict.confirmDirectSuccess });
      toast.success(dict.confirmDirectSuccess);
    },
    onError: (err) => {
      const msg = err?.response?.data?.message || err?.message || dict.confirmDirectFail;
      setReconcileNotice({ type: "error", message: msg });
      toast.error(msg);
    },
  });

  const handleCopyOrder = (textToCopy) => {
    if (!textToCopy) return;
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(textToCopy);
    } else {
      const el = document.createElement("textarea");
      el.value = textToCopy;
      document.body.appendChild(el);
      el.select();
      document.execCommand("copy");
      document.body.removeChild(el);
    }
    setCopiedOrderId(true);
    toast.success(dict.copiedOrder);
    setTimeout(() => setCopiedOrderId(false), 2000);
  };

  if (!isValidLookup) {
    return (
      <div className="pad2026-page">
        <div className="pad2026-card">
          <p className="font-semibold">
            {isId ? "Identifier order tidak valid: " : "Invalid order identifier: "} &quot;{orderId}&quot;
          </p>
          <div className="mt-4">
            <Link to="/admin/online-store/payment-audit" className="pad2026-btn-outline">
              {dict.backToList}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (auditQuery.isLoading) {
    return (
      <div className="pad2026-page">
        <div className="pad2026-card text-sm pad2026-muted flex items-center gap-2">
          <RefreshCw size={16} className="animate-spin text-[#034c85]" />
          <span>{isId ? "Memuat data audit pembayaran..." : "Loading payment audit data..."}</span>
        </div>
      </div>
    );
  }

  if (auditQuery.isError || !auditQuery.data) {
    return (
      <div className="pad2026-page">
        <div className="pad2026-card">
          <p className="font-semibold text-red-500">
            {auditQuery.error?.response?.data?.message ||
              auditQuery.error?.message ||
              (isId ? "Data audit tidak ditemukan." : "Payment audit data not found.")}
          </p>
          <div className="mt-4">
            <Link to="/admin/online-store/payment-audit" className="pad2026-btn-outline">
              {dict.backToList}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const detail = auditQuery.data;
  const parent = detail.parent;
  const parentCollection = readCollection(parent);
  const operationalCounts = summarizeOperationalCounts(detail.suborders);
  const displayOrderNo = parent.compactOrderNo || parent.orderNumber || `#${parent.orderId}`;
  const adminOrderHref = `/admin/orders/${encodeURIComponent(displayOrderNo)}`;
  const buyerPhone = parent.customerPhone || parent.buyer?.phone || null;
  const buyerWaMessage = isId
    ? `Halo ${parent.customerName || "Pelanggan"}, terkait status pembayaran pesanan ${displayOrderNo} di TP Preneurs:`
    : `Hello ${parent.customerName || "Customer"}, regarding your order payment status ${displayOrderNo} on TP Preneurs:`;
  const buyerWaHref = normalizeWaHref(buyerPhone, buyerWaMessage);
  const parentRailUpper = String(parentCollection.rail || "").toUpperCase();
  const isParentDirect = parentRailUpper.includes("PLATFORM_DIRECT");
  const isParentIpaymu = parentRailUpper.includes("IPAYMU");
  const isParentGateway = parentRailUpper.includes("DUITKU") || isParentIpaymu || isParentDirect;
  const parentRailDisplay = isParentDirect
    ? dict.railDirect
    : isParentIpaymu
      ? dict.railIpaymu
      : parentRailUpper.includes("DUITKU")
        ? dict.railGateway
        : dict.railManual;
  const directSession = detail.directSession || null;
  const canConfirmDirectSession = Boolean(
    directSession?.id &&
      String(parent.paymentStatus || "").toUpperCase() !== "PAID" &&
      String(directSession.status || "").toUpperCase() !== "PAID"
  );
  const modeLabel =
    parent.checkoutMode === "MULTI_STORE"
      ? dict.multiStore
      : parent.checkoutMode === "LEGACY"
        ? dict.legacyMode
        : dict.singleStore;

  return (
    <div className="pad2026-page">
      {/* Top Action Bar (TP Navy & TP Orange Buttons) */}
      <div className="pad2026-top-bar">
        <Link to="/admin/online-store/payment-audit" className="pad2026-btn-outline">
          {dict.backToList}
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setReconcileNotice(null);
              reconcileMutation.mutate();
            }}
            disabled={reconcileMutation.isPending}
            className="pad2026-btn-sync"
          >
            <RefreshCw
              size={14}
              className={reconcileMutation.isPending ? "animate-spin" : ""}
              aria-hidden="true"
            />
            <span>{reconcileMutation.isPending ? dict.syncingBtn : dict.syncBtn}</span>
          </button>
          <Link to={adminOrderHref} className="pad2026-btn-order">
            <span>
              {dict.openOrder} {displayOrderNo}
            </span>
            <ExternalLink size={14} aria-hidden="true" />
          </Link>
        </div>
      </div>

      {reconcileNotice ? (
        <div
          className={`pad2026-pill ${
            reconcileNotice.type === "error" ? "is-danger" : "is-success"
          }`}
          style={{ padding: "10px 14px", borderRadius: 12 }}
        >
          <CheckCircle2 size={15} aria-hidden="true" />
          <span>{reconcileNotice.message}</span>
        </div>
      ) : null}

      {/* Hero Header Card */}
      <section className="pad2026-card pad2026-hero-card">
        <div>
          <span className="pad2026-eyebrow">{dict.pageEyebrow}</span>
          <div className="pad2026-order-title-line">
            <h1 className="pad2026-title">{displayOrderNo}</h1>
            <button
              type="button"
              className="paa-copy-btn"
              onClick={() => handleCopyOrder(displayOrderNo)}
              title={dict.copyOrder}
            >
              {copiedOrderId ? <Check size={13} /> : <Copy size={13} />}
            </button>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className="pad2026-pill is-info">{modeLabel}</span>
            <span className="text-sm font-medium pad2026-muted">
              {dict.buyerPrefix} <strong style={{ color: "var(--pad-text)" }}>{parent.customerName}</strong>
            </span>
            {parent.invoiceNo && parent.invoiceNo !== displayOrderNo ? (
              <span className="pad2026-mono">• {parent.invoiceNo}</span>
            ) : null}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className={`pad2026-pill ${toneToClass(parent.paymentStatusMeta?.tone)}`}>
            <ShieldCheck size={14} aria-hidden="true" />
            {mapStatusText(parent.paymentStatus, dict)}
          </span>
          <span className={`pad2026-pill ${toneToClass(parent.orderStatusMeta?.tone)}`}>
            <Truck size={14} aria-hidden="true" />
            {mapStatusText(parent.orderStatus, dict)}
          </span>
        </div>
      </section>

      {/* Master 2-Column Balanced Grid */}
      <div className="grid gap-4 xl:grid-cols-2">
        {/* Left Column: Financial Breakdown & Payment Context */}
        <section className="pad2026-card flex flex-col justify-between gap-4">
          <div>
            <h2 className="pad2026-section-title">{dict.parentSummaryTitle}</h2>
            <div className="mt-3.5 space-y-2 text-sm">
              <div className="flex justify-between gap-2">
                <span className="pad2026-muted">{dict.itemsCount}</span>
                <strong>{parent.summary.totalItems}</strong>
              </div>
              <div className="flex justify-between gap-2">
                <span className="pad2026-muted">{dict.subtotal}</span>
                <span>{formatCurrency(parent.summary.subtotalAmount)}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="pad2026-muted">{dict.shipping}</span>
                <span>{formatCurrency(parent.summary.shippingAmount)}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="pad2026-muted">{dict.serviceFee}</span>
                <span>{formatCurrency(parent.summary.serviceFeeAmount)}</span>
              </div>
              <div
                className="flex justify-between gap-2 border-t pt-2 font-bold"
                style={{ borderColor: "var(--pad-border)" }}
              >
                <span>{dict.grandTotal}</span>
                <span style={{ color: "var(--pad-orange)", fontSize: "1.1rem", fontWeight: 900 }}>
                  {formatCurrency(parent.summary.grandTotal)}
                </span>
              </div>
            </div>
          </div>

          {/* Gateway & Audit Context (Integrated within Financial Card) */}
          <div className="border-t pt-3.5" style={{ borderColor: "var(--pad-border)" }}>
            <h3 className="pad2026-eyebrow mb-2">{dict.auditContextTitle}</h3>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div>
                <span className="pad2026-muted block">{dict.channelLabel}:</span>
                <strong className="block">{parentRailDisplay}</strong>
              </div>
              <div>
                <span className="pad2026-muted block">{dict.paymentMethod}:</span>
                <span className="font-semibold block">{parent.paymentMethod || "-"}</span>
              </div>
              <div>
                <span className="pad2026-muted block">{dict.sessionStatus}:</span>
                <span className="font-semibold block">{mapStatusText(parentCollection.claimState, dict)}</span>
              </div>
              <div>
                <span className="pad2026-muted block">{dict.callbackState}:</span>
                <span className="font-semibold block">{mapStatusText(parentCollection.callbackState, dict)}</span>
              </div>
              <div>
                <span className="pad2026-muted block">{dict.createdAt}:</span>
                <span>{formatDateTime(parent.createdAt, isId)}</span>
              </div>
              <div>
                <span className="pad2026-muted block">{dict.updatedAt}:</span>
                <span>{formatDateTime(parent.updatedAt, isId)}</span>
              </div>
            </div>
            {directSession ? (
              <div
                className="mt-3 pt-3 border-t flex flex-wrap items-center justify-between gap-3"
                style={{ borderColor: "var(--pad-border)" }}
              >
                <div className="text-xs space-y-0.5">
                  <strong className="block text-emerald-400">
                    Sesi Direct Pay: {directSession.channelLabel || directSession.bankOrProviderCode} ({directSession.status})
                  </strong>
                  <span className="pad2026-muted block">
                    Nominal Persis: <strong>{formatCurrency(directSession.payableAmount)}</strong>
                    {directSession.uniqueCode > 0
                      ? ` (Base ${formatCurrency(directSession.baseAmount)} + Unik ${directSession.uniqueCode})`
                      : ""}
                    {directSession.settledSource ? ` • Sumber: ${directSession.settledSource}` : ""}
                  </span>
                </div>
                {canConfirmDirectSession ? (
                  <button
                    type="button"
                    disabled={confirmDirectMutation.isPending}
                    onClick={() => {
                      if (
                        window.confirm(
                          isId
                            ? `Konfirmasi pelunasan Direct Pay sebesar ${formatCurrency(directSession.payableAmount)} untuk pesanan ${displayOrderNo}?`
                            : `Confirm Platform Direct Pay settlement of ${formatCurrency(directSession.payableAmount)} for ${displayOrderNo}?`
                        )
                      ) {
                        setReconcileNotice(null);
                        confirmDirectMutation.mutate(directSession.id);
                      }
                    }}
                    className="pad2026-btn-sync"
                    style={{
                      background: "linear-gradient(135deg, #059669, #10b981)",
                      borderColor: "#10b981",
                      color: "#ffffff",
                    }}
                  >
                    <CheckCircle2 size={14} aria-hidden="true" />
                    <span>
                      {confirmDirectMutation.isPending
                        ? dict.confirmingDirectBtn
                        : dict.confirmDirectBtn}
                    </span>
                  </button>
                ) : null}
              </div>
            ) : null}
            {parentCollection.paymentUrl ? (
              <div className="mt-2.5 pt-2 border-t" style={{ borderColor: "var(--pad-border)" }}>
                <a
                  href={parentCollection.paymentUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="font-bold underline text-xs inline-flex items-center gap-1"
                  style={{ color: "var(--pad-orange)" }}
                >
                  {dict.openGateway}
                </a>
              </div>
            ) : null}
          </div>
        </section>

        {/* Right Column: Buyer Info & Operational Counts */}
        <section className="pad2026-card flex flex-col justify-between gap-4">
          <div>
            <h2 className="pad2026-section-title">{dict.buyerLabel}</h2>
            <div className="mt-3 space-y-1.5 text-sm">
              <p className="font-bold text-base">{parent.customerName}</p>
              {parent.buyer?.email ? <p className="pad2026-muted">{parent.buyer.email}</p> : null}
              {buyerPhone ? <p className="pad2026-muted">{buyerPhone}</p> : null}
              {parent.customerAddress ? (
                <p className="text-xs leading-relaxed pad2026-muted pt-1">{parent.customerAddress}</p>
              ) : null}
              {buyerWaHref ? (
                <div className="pt-2">
                  <a href={buyerWaHref} target="_blank" rel="noreferrer" className="pad2026-wa-btn">
                    <MessageCircle size={14} aria-hidden="true" />
                    {dict.chatBuyerWa}
                  </a>
                </div>
              ) : null}
            </div>
          </div>

          {/* 4 Concise Operational Metric Cards */}
          <div>
            <p className="pad2026-eyebrow mb-2">Metrik Pemisahan Pesanan (Splits)</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <div className="pad2026-subcard text-center" style={{ padding: "8px 10px" }}>
                <p className="pad2026-eyebrow">{dict.paidSplits}</p>
                <p className="mt-0.5 text-base font-extrabold text-[#059669]">
                  {operationalCounts.paidSuborders}
                </p>
              </div>
              <div className="pad2026-subcard text-center" style={{ padding: "8px 10px" }}>
                <p className="pad2026-eyebrow">{dict.underReview}</p>
                <p className="mt-0.5 text-base font-extrabold text-[#d97706]">
                  {operationalCounts.pendingSuborders}
                </p>
              </div>
              <div className="pad2026-subcard text-center" style={{ padding: "8px 10px" }}>
                <p className="pad2026-eyebrow">{dict.notConfirmed}</p>
                <p className="mt-0.5 text-base font-extrabold">{operationalCounts.unpaidSuborders}</p>
              </div>
              <div className="pad2026-subcard text-center" style={{ padding: "8px 10px" }}>
                <p className="pad2026-eyebrow">{dict.rejectedProofs}</p>
                <p className="mt-0.5 text-base font-extrabold text-[#ef4444]">
                  {detail.counts.rejectedPayments}
                </p>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Store Split Suborders Section */}
      <div className="space-y-4">
        {detail.suborders.map((suborder) => {
          const payment = getSplitOperationalPayment(suborder);
          const shipment = getSplitOperationalShipment(suborder);
          const bridge = getSplitOperationalBridge(suborder);
          const finality = getSplitOperationalFinality(suborder);
          const suborderCollection = readCollection(suborder);
          const isSuborderGateway = String(suborderCollection.rail || "")
            .toUpperCase()
            .includes("DUITKU");
          const sellerPhone = suborder.store?.whatsapp || suborder.store?.phone || null;
          const suborderNo = suborder.compactSuborderNo || suborder.suborderNumber;
          const sellerWaMessage = isId
            ? `Halo ${suborder.store?.name || "Seller"}, terkait status pembayaran pesanan ${suborderNo} (${displayOrderNo}) di TP Preneurs:`
            : `Hello ${suborder.store?.name || "Seller"}, regarding suborder payment status ${suborderNo} (${displayOrderNo}) on TP Preneurs:`;
          const sellerWaHref = normalizeWaHref(sellerPhone, sellerWaMessage);
          const storeSlug = suborder.store?.slug;

          return (
            <section key={suborder.suborderId} className="pad2026-card space-y-4">
              {/* Suborder Header */}
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-extrabold">{suborderNo}</h2>
                    <span className={`pad2026-pill ${toneToClass(payment.statusMeta?.tone)}`}>
                      {mapStatusText(payment.status, dict)}
                    </span>
                    <span className={`pad2026-pill ${toneToClass(shipment.statusMeta?.tone)}`}>
                      {mapStatusText(shipment.status, dict)}
                    </span>
                    <span className="pad2026-pill is-info">
                      {isSuborderGateway ? dict.railGateway : dict.railManual}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 text-sm pad2026-muted">
                    <span className="inline-flex items-center gap-1.5 font-bold" style={{ color: "var(--pad-text)" }}>
                      <Store size={14} aria-hidden="true" />
                      {suborder.store.name}
                    </span>
                    {storeSlug ? (
                      <a
                        href={`/store/${storeSlug}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="pad2026-link-store"
                        title={dict.visitStore}
                      >
                        <ExternalLink size={12} /> {dict.visitStore}
                      </a>
                    ) : null}
                    <span>•</span>
                    <span>
                      {suborder.paidAt
                        ? `${dict.paidAtField}: ${formatDateTime(suborder.paidAt, isId)}`
                        : mapStatusText(payment.status, dict)}
                    </span>
                    {sellerWaHref ? (
                      <a href={sellerWaHref} target="_blank" rel="noreferrer" className="pad2026-wa-btn">
                        <MessageCircle size={12} aria-hidden="true" />
                        {dict.chatSellerWa}
                      </a>
                    ) : null}
                  </div>
                </div>

                <div className="pad2026-subcard text-right" style={{ padding: "8px 14px" }}>
                  <p className="pad2026-eyebrow">{dict.storeSplitTotal}</p>
                  <p className="mt-0.5 text-lg font-black" style={{ color: "var(--pad-orange)" }}>
                    {formatCurrency(suborder.totalAmount)}
                  </p>
                </div>
              </div>

              {/* Single Operational Banner */}
              {bridge.shipmentBlocked ? (
                <div className="pad2026-gate-alert">{dict.escrowGateNote}</div>
              ) : (
                <div className="pad2026-gate-alert pad2026-gate-alert--success">
                  {dict.escrowClearNote}
                </div>
              )}

              {/* 2-Column Content */}
              <div className="grid gap-4 lg:grid-cols-2">
                {/* Column A: Items & Store Payment Profile */}
                <div className="space-y-3.5">
                  <div className="pad2026-subcard">
                    <div className="flex items-center gap-2 mb-2">
                      <Package size={15} className="pad2026-muted" aria-hidden="true" />
                      <p className="pad2026-eyebrow">{dict.itemsTitle}</p>
                    </div>
                    <div className="space-y-2">
                      {suborder.items.map((item) => (
                        <div
                          key={`${suborder.suborderId}-${item.id || item.productId}`}
                          className="pad2026-inner-box flex items-center justify-between gap-3 text-sm"
                        >
                          <div className="min-w-0">
                            <p className="font-bold truncate">{item.productName}</p>
                            <p className="text-xs pad2026-muted">
                              {item.qty} × {formatCurrency(item.price)}
                              {item.sku ? ` • SKU ${item.sku}` : ""}
                            </p>
                          </div>
                          <div className="font-bold shrink-0">
                            {formatCurrency(item.totalPrice)}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="pad2026-subcard">
                    <div className="flex items-center gap-2 mb-2">
                      <CreditCard size={15} className="pad2026-muted" aria-hidden="true" />
                      <p className="pad2026-eyebrow">{dict.paymentProfile}</p>
                    </div>
                    {suborder.paymentProfile ? (
                      <div className="grid gap-1.5 text-sm">
                        <div className="flex justify-between gap-2">
                          <span className="pad2026-muted">{dict.providerLabel}</span>
                          <strong>{suborder.paymentProfile.providerCode}</strong>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="pad2026-muted">{dict.accountLabel}</span>
                          <span>{suborder.paymentProfile.accountName}</span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="pad2026-muted">{dict.merchantLabel}</span>
                          <span>{suborder.paymentProfile.merchantName}</span>
                        </div>
                      </div>
                    ) : isSuborderGateway ? (
                      <div className="space-y-1 text-sm">
                        <p className="font-bold">{dict.escrowRailTitle}</p>
                        <p className="text-xs leading-relaxed pad2026-muted">{dict.escrowRailDesc}</p>
                      </div>
                    ) : (
                      <p className="text-sm pad2026-muted">{dict.noPaymentProfile}</p>
                    )}
                  </div>
                </div>

                {/* Column B: Payment Records, Proofs / Gateway & Timeline */}
                <div className="space-y-3.5">
                  {suborder.payments.length === 0 ? (
                    <div className="pad2026-subcard text-sm pad2026-muted">
                      {finality.isFinalNegative ? dict.noPaymentClosed : dict.noPaymentRecords}
                    </div>
                  ) : null}

                  {suborder.payments.map((paymentRecord) => {
                    const isRecordGateway =
                      String(paymentRecord.paymentChannel || "").toUpperCase() === "DUITKU" ||
                      String(readCollection(paymentRecord).rail || "").toUpperCase().includes("DUITKU");
                    const logs = Array.isArray(paymentRecord.logs) ? paymentRecord.logs : [];

                    return (
                      <div key={paymentRecord.id} className="pad2026-subcard space-y-3">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <p className="pad2026-eyebrow">
                              {dict.paymentCardTitle} #{paymentRecord.id}
                            </p>
                            <p className="pad2026-mono mt-0.5">{paymentRecord.internalReference}</p>
                          </div>
                          <span className={`pad2026-pill ${toneToClass(paymentRecord.statusMeta?.tone)}`}>
                            {mapStatusText(paymentRecord.status, dict)}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
                          <div>
                            <span className="pad2026-muted">{dict.channelField}: </span>
                            <strong>{paymentRecord.paymentChannel}</strong>
                          </div>
                          <div>
                            <span className="pad2026-muted">{dict.amountField}: </span>
                            <strong style={{ color: "var(--pad-orange)" }}>
                              {formatCurrency(paymentRecord.amount)}
                            </strong>
                          </div>
                          <div>
                            <span className="pad2026-muted">{dict.paidAtField}: </span>
                            <span>{formatDateTime(paymentRecord.paidAt, isId)}</span>
                          </div>
                          <div>
                            <span className="pad2026-muted">{dict.expiresField}: </span>
                            <span>{formatDateTime(paymentRecord.expiresAt, isId)}</span>
                          </div>
                        </div>

                        {paymentRecord.proof ? (
                          <div className="pad2026-inner-box space-y-2 text-sm">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <p className="font-bold">{dict.latestProof}</p>
                              <span
                                className={`pad2026-pill ${toneToClass(
                                  paymentRecord.proof.reviewMeta?.tone
                                )}`}
                              >
                                {mapStatusText(paymentRecord.proof.reviewStatus, dict)}
                              </span>
                            </div>
                            <div className="grid gap-1 text-xs pad2026-muted">
                              <p>
                                {dict.senderLabel}:{" "}
                                <strong style={{ color: "var(--pad-text)" }}>
                                  {paymentRecord.proof.senderName}
                                </strong>{" "}
                                ({paymentRecord.proof.senderBankOrWallet})
                              </p>
                              <p>
                                {dict.transferAmtLabel}:{" "}
                                <strong style={{ color: "var(--pad-text)" }}>
                                  {formatCurrency(paymentRecord.proof.transferAmount)}
                                </strong>
                              </p>
                              <p>
                                {dict.transferTimeLabel}:{" "}
                                {formatDateTime(paymentRecord.proof.transferTime, isId)}
                              </p>
                              {paymentRecord.proof.note ? (
                                <p>
                                  {dict.buyerNoteLabel}: {paymentRecord.proof.note}
                                </p>
                              ) : null}
                              {paymentRecord.proof.reviewNote ? (
                                <p>
                                  {dict.reviewNoteLabel}: {paymentRecord.proof.reviewNote}
                                </p>
                              ) : null}
                            </div>
                            {paymentRecord.proof.proofImageUrl ? (() => {
                              const isPdf = /\.pdf($|\?)/i.test(
                                String(paymentRecord.proof.proofImageUrl)
                              );
                              return (
                                <div className="pt-1 space-y-2">
                                  <a
                                    href={paymentRecord.proof.proofImageUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="pad2026-btn-outline"
                                    style={{ height: 32, padding: "0 12px", fontSize: "0.75rem" }}
                                  >
                                    {isPdf ? dict.openProofPdf : dict.openProofImg}
                                  </a>
                                  {!isPdf ? (
                                    <a
                                      href={paymentRecord.proof.proofImageUrl}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="block max-w-[220px] overflow-hidden rounded-lg border"
                                      style={{ borderColor: "var(--pad-border)" }}
                                    >
                                      <img
                                        src={paymentRecord.proof.proofImageUrl}
                                        alt="Payment Proof"
                                        className="h-28 w-full object-cover"
                                      />
                                    </a>
                                  ) : null}
                                </div>
                              );
                            })() : null}
                          </div>
                        ) : isRecordGateway ? (
                          <div className="pad2026-gateway-box space-y-1">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <p className="text-xs font-bold">
                                {dict.gatewayAutoTitle} ({paymentRecord.paymentType || "DUITKU_POP"})
                              </p>
                              <span
                                className={`pad2026-pill ${
                                  paymentRecord.status === "PAID"
                                    ? "is-success"
                                    : ["EXPIRED", "CANCELLED", "FAILED"].includes(
                                          paymentRecord.status
                                        )
                                      ? ""
                                      : "is-warning"
                                }`}
                              >
                                {paymentRecord.status === "PAID"
                                  ? dict.gatewayPaidBadge
                                  : ["EXPIRED", "CANCELLED", "FAILED"].includes(
                                        paymentRecord.status
                                      )
                                    ? dict.gatewayClosedBadge
                                    : dict.gatewayPendingBadge}
                              </span>
                            </div>
                            <p className="text-xs pad2026-muted">{dict.gatewayAutoDesc}</p>
                          </div>
                        ) : (
                          <div className="pad2026-inner-box text-xs pad2026-muted">
                            {dict.noProofManual}
                          </div>
                        )}

                        {/* Compact Timeline */}
                        <div className="pad2026-inner-box space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-xs font-bold uppercase tracking-wide pad2026-muted">
                              {dict.timelineTitle}
                            </p>
                            <span className="text-[11px] pad2026-muted">
                              {logs.length} {dict.eventsSuffix}
                            </span>
                          </div>
                          {logs.length > 0 ? (
                            <div className="space-y-1.5">
                              {logs.map((log) => {
                                const oldTxt = log.oldStatus ? mapStatusText(log.oldStatus, dict) : null;
                                const newTxt = mapStatusText(log.newStatus, dict);
                                const transition = oldTxt ? `${oldTxt} → ${newTxt}` : newTxt;
                                const { summary, technical } = splitAuditNote(log.note);
                                return (
                                  <div
                                    key={`${paymentRecord.id}-log-${log.id}`}
                                    className="pad2026-subcard"
                                    style={{ padding: "8px 10px" }}
                                  >
                                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                      <p className="font-bold">{transition}</p>
                                      <span className="pad2026-muted">
                                        {formatDateTime(log.createdAt, isId)}
                                      </span>
                                    </div>
                                    <p className="mt-0.5 text-[10.5px] font-bold uppercase tracking-wide pad2026-muted">
                                      {log.actorType}
                                      {log.actorName ? ` • ${log.actorName}` : ""}
                                    </p>
                                    {summary ? (
                                      <p className="mt-0.5 text-xs pad2026-muted">{summary}</p>
                                    ) : null}
                                    {technical ? (
                                      <details className="pad2026-details-toggle">
                                        <summary>{dict.techDetailToggle}</summary>
                                        <pre>{technical}</pre>
                                      </details>
                                    ) : null}
                                  </div>
                                );
                              })}
                            </div>
                          ) : (
                            <p className="text-xs pad2026-muted">{dict.noLogs}</p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>
          );
        })}
      </div>

      {/* Footer Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <Link to="/admin/online-store/payment-audit" className="pad2026-btn-outline">
          {dict.backToList}
        </Link>
        <Link to={adminOrderHref} className="pad2026-btn-order">
          {dict.openOrder} {displayOrderNo} &rarr;
        </Link>
      </div>
    </div>
  );
}
