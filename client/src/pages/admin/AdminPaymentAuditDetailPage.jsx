import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { MessageCircle } from "lucide-react";
import {
  fetchAdminPaymentAuditDetail,
  reconcileAdminPaymentAudit,
} from "../../api/adminPaymentAudit.ts";
import { formatCurrency } from "../../utils/format.js";
import {
  CheckoutModeBadge,
  PaymentStatusBadge,
  ProofReviewBadge,
} from "../../components/payments/PaymentReadModelBadges.jsx";
import {
  getSplitOperationalBridge,
  getSplitOperationalFinality,
  getSplitOperationalPayment,
  getSplitOperationalShipment,
  getSplitOperationalStatusSummary,
} from "../../utils/splitOperationalTruth.ts";

const DETAIL_COPY = {
  id: {
    backToList: "← Kembali ke Daftar Audit Pembayaran",
    syncBtn: "↻ Sinkronkan & Audit Status",
    syncingBtn: "Menyinkronkan...",
    syncSuccess: "Audit & status pembayaran berhasil disinkronkan.",
    syncFail: "Gagal menyinkronkan status audit pembayaran.",
    openOrder: "Buka Order",
    pageEyebrow: "Detail Audit Pembayaran",
    buyerPrefix: "Pembeli:",
    parentSummaryTitle: "Ringkasan Pesanan Induk",
    buyerLabel: "Informasi Pembeli",
    totalsLabel: "Rincian Nominal",
    itemsCount: "Jumlah Item",
    subtotal: "Subtotal Produk",
    shipping: "Ongkos Kirim",
    serviceFee: "Biaya Layanan",
    grandTotal: "Total Pembayaran",
    paidSplits: "Split Lunas",
    underReview: "Cek Bukti",
    notConfirmed: "Belum Lunas / Tutup",
    rejectedProofs: "Bukti Ditolak",
    notConfirmedHelper:
      "Kategori 'Belum Lunas / Tutup' mencakup split toko berstatus belum dibayar, kedaluwarsa, gagal, atau dibatalkan.",
    auditContextTitle: "Konteks Gateway & Audit",
    invoiceRef: "Ref Invoice",
    checkoutMode: "Mode Checkout",
    paymentMethod: "Metode Bayar",
    channelLabel: "Kanal Pembayaran",
    claimState: "Status Sesi Tagihan",
    attemptStatus: "Status Percobaan Gateway",
    callbackState: "Status Callback Webhook",
    hostedUrl: "Tautan Gateway",
    openGateway: "Buka Halaman Duitku ↗",
    createdAt: "Dibuat",
    updatedAt: "Diperbarui",
    parentTruthNote:
      "Status induk bersifat ringkasan agregat. Kartu suborder toko di bawah adalah status operasional sebenarnya bagi Pembeli dan Seller.",
    legacyNotice:
      "Pesanan ini dibuat sebelum sistem split-payment aktif. Audit hanya membaca data induk legacy.",
    storeSplitTotal: "Total Tagihan Toko",
    chatBuyerWa: "Chat WA Pembeli",
    chatSellerWa: "Chat WA Penjual",
    paymentProfile: "Profil Rekening / QRIS Toko",
    itemsTitle: "Daftar Produk Toko",
    noPaymentRecords: "Belum ada catatan pembayaran pada suborder toko ini.",
    noPaymentClosed:
      "Tidak ada pembayaran aktif tersisa. Suborder toko ini sudah berstatus tutup permanen.",
    escrowGateNote:
      "Gerbang Operasional Seller: Pengiriman dikunci sistem sampai pembayaran suborder berstatus Lunas (PAID).",
    gatewayAutoTitle: "Verifikasi Otomatis Gateway",
    gatewayPaidBadge: "Webhook Terverifikasi (Lunas)",
    gatewayClosedBadge: "Sesi Gateway Berakhir / Dibatalkan",
    gatewayPendingBadge: "Menunggu Callback Gateway",
    gatewayAutoDesc:
      "Transaksi divalidasi otomatis melalui Webhook Gateway sehingga Pembeli tidak perlu mengunggah bukti transfer manual.",
    latestProof: "Bukti Pembayaran Terbaru",
    noProofManual: "Belum ada bukti transfer yang diunggah Pembeli.",
    timelineTitle: "Riwayat Status Pembayaran",
    eventsSuffix: "aktivitas",
    noLogs: "Belum ada catatan perubahan status.",
    railGateway: "Duitku (Payment Gateway)",
    railManual: "QRIS / Transfer Manual Toko",
  },
  en: {
    backToList: "← Back to Payment Audit List",
    syncBtn: "↻ Sync & Reconcile Status",
    syncingBtn: "Syncing...",
    syncSuccess: "Payment audit & statuses synchronized successfully.",
    syncFail: "Failed to synchronize payment audit status.",
    openOrder: "Open Order",
    pageEyebrow: "Payment Audit Detail",
    buyerPrefix: "Buyer:",
    parentSummaryTitle: "Parent Order Summary",
    buyerLabel: "Buyer Information",
    totalsLabel: "Amount Breakdown",
    itemsCount: "Items",
    subtotal: "Subtotal",
    shipping: "Shipping",
    serviceFee: "Service Fee",
    grandTotal: "Grand Total",
    paidSplits: "Paid Splits",
    underReview: "Under Review",
    notConfirmed: "Not Confirmed",
    rejectedProofs: "Rejected Proofs",
    notConfirmedHelper:
      "Not confirmed groups unpaid, expired, failed, and cancelled store splits into one bucket.",
    auditContextTitle: "Gateway & Audit Context",
    invoiceRef: "Invoice Ref",
    checkoutMode: "Checkout Mode",
    paymentMethod: "Payment Method",
    channelLabel: "Payment Channel",
    claimState: "Collection Session State",
    attemptStatus: "Attempt Status",
    callbackState: "Webhook Callback State",
    hostedUrl: "Gateway URL",
    openGateway: "Open Duitku Page ↗",
    createdAt: "Created",
    updatedAt: "Updated",
    parentTruthNote:
      "Parent badges stay aggregate. Store split cards below are the operational truth for split payment and shipment.",
    legacyNotice:
      "This order predates split-payment flow. Audit is limited to legacy parent order data.",
    storeSplitTotal: "Store Split Total",
    chatBuyerWa: "WhatsApp Buyer",
    chatSellerWa: "WhatsApp Seller",
    paymentProfile: "Store Payment Profile",
    itemsTitle: "Store Items",
    noPaymentRecords: "No payment records are attached to this store split yet.",
    noPaymentClosed:
      "No payment records remain attached. This store split is closed in a final-negative state.",
    escrowGateNote:
      "Seller Operational Gate: Shipment processing stays locked until suborder payment reaches PAID.",
    gatewayAutoTitle: "Automated Gateway Verification",
    gatewayPaidBadge: "Webhook Verified (Paid)",
    gatewayClosedBadge: "Gateway Session Expired / Cancelled",
    gatewayPendingBadge: "Awaiting Gateway Callback",
    gatewayAutoDesc:
      "This transaction is validated automatically via Gateway Webhook; manual transfer proof upload is not required.",
    latestProof: "Latest Proof",
    noProofManual: "No payment proof found for this payment.",
    timelineTitle: "Payment Status Timeline",
    eventsSuffix: "events",
    noLogs: "No payment activity logs yet.",
    railGateway: "Duitku (Payment Gateway)",
    railManual: "Store QRIS / Manual Transfer",
  },
};

const normalizeWaHref = (phoneRaw, messageText = "") => {
  const digits = String(phoneRaw || "").replace(/\D/g, "");
  if (!digits) return null;
  const intl = digits.startsWith("0")
    ? `62${digits.slice(1)}`
    : digits.startsWith("62")
      ? digits
      : digits;
  const encoded = messageText ? `?text=${encodeURIComponent(messageText)}` : "";
  return `https://wa.me/${intl}${encoded}`;
};

const formatDateTime = (value) => {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleString();
};

const renderStatusTransition = (log) => {
  const oldLabel = log?.oldStatusMeta?.label || log?.oldStatus || null;
  const nextLabel = log?.newStatusMeta?.label || log?.newStatus || "-";
  if (!oldLabel) return nextLabel;
  return `${oldLabel} -> ${nextLabel}`;
};

const readCollection = (source) => {
  const collection = source?.collection || {};
  return {
    rail: source?.collectionRail || collection.collectionRail || "LEGACY_QRIS",
    claimState: source?.claimState || collection.claimState || "-",
    attemptStatus: source?.attemptStatus || collection.attemptStatus || "-",
    paymentUrl: source?.paymentUrl || collection.paymentUrl || null,
    callbackState: source?.callbackState || collection.callbackState || "NONE",
    manualReviewReason: source?.manualReviewReason || collection.manualReviewReason || null,
    allocations: Array.isArray(collection.allocations) ? collection.allocations : [],
  };
};

const getToneBadgeClass = (tone) => {
  const value = String(tone || "").trim().toLowerCase();
  if (value === "amber") return "bg-amber-100 text-amber-700";
  if (value === "sky") return "bg-sky-100 text-sky-700";
  if (value === "indigo") return "bg-indigo-100 text-indigo-700";
  if (value === "emerald") return "bg-[var(--admin-primary-soft)] text-[var(--admin-primary)]";
  if (value === "rose") return "bg-rose-100 text-rose-700";
  if (value === "orange") return "bg-orange-100 text-orange-700";
  return "bg-slate-100 text-slate-700";
};

function StatusMetaBadge({ label, tone, prefix = "" }) {
  const text = String(label || "-").trim() || "-";
  return (
    <span
      className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${getToneBadgeClass(tone)}`}
    >
      {prefix ? `${prefix} ${text}` : text}
    </span>
  );
}

const NOT_CONFIRMED_HELPER =
  "Not confirmed groups unpaid, expired, failed, and cancelled store splits into one compatibility bucket.";

const getSuborderPaymentSummary = (suborder) => {
  const payment = getSplitOperationalPayment(suborder);
  const shipment = getSplitOperationalShipment(suborder);
  const bridge = getSplitOperationalBridge(suborder);
  const summary = getSplitOperationalStatusSummary(suborder);

  if (payment.status === "PAID" && suborder?.paidAt) {
    return `Paid ${formatDateTime(suborder.paidAt)}`;
  }
  if (bridge.shipmentBlockedReason) return bridge.shipmentBlockedReason;
  if (summary?.description) return summary.description;
  if (shipment.statusMeta?.description) return shipment.statusMeta.description;
  return `Payment ${payment.statusMeta?.label || payment.status || "-"}`;
};

const getSuborderOperationalDescription = (suborder) => {
  const summary = getSplitOperationalStatusSummary(suborder);
  const payment = getSplitOperationalPayment(suborder);
  const shipment = getSplitOperationalShipment(suborder);
  const bridge = getSplitOperationalBridge(suborder);
  const finality = getSplitOperationalFinality(suborder);

  if (finality.isFinalNegative) {
    return (
      summary?.description ||
      shipment.blockedReason ||
      shipment.statusMeta?.description ||
      payment.statusMeta?.description ||
      "This store split is closed in a final-negative state."
    );
  }
  if (bridge.shipmentBlockedReason) return bridge.shipmentBlockedReason;
  return (
    summary?.description ||
    payment.statusMeta?.description ||
    shipment.statusMeta?.description ||
    "-"
  );
};

const summarizeOperationalCounts = (suborders) =>
  (Array.isArray(suborders) ? suborders : []).reduce(
    (acc, suborder) => {
      const payment = getSplitOperationalPayment(suborder);
      const summary = getSplitOperationalStatusSummary(suborder);
      const finality = getSplitOperationalFinality(suborder);

      if (payment.status === "PAID") acc.paidSuborders += 1;
      else if (payment.status === "PENDING_CONFIRMATION") acc.pendingSuborders += 1;
      else acc.unpaidSuborders += 1;

      if (summary?.lane === "SHIPMENT" && !finality.isFinalNegative) {
        acc.shipmentLaneSuborders += 1;
      }
      if (finality.isFinalNegative) {
        acc.finalNegativeSuborders += 1;
      }

      return acc;
    },
    {
      paidSuborders: 0,
      pendingSuborders: 0,
      unpaidSuborders: 0,
      shipmentLaneSuborders: 0,
      finalNegativeSuborders: 0,
    }
  );

export default function AdminPaymentAuditDetailPage() {
  const { orderId } = useParams();
  const queryClient = useQueryClient();
  const { i18n } = useTranslation("admin");
  const [langTick, setLangTick] = useState(0);
  const [reconcileNotice, setReconcileNotice] = useState(null);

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

  const isId = useMemo(() => {
    const stored =
      typeof window !== "undefined" ? window.localStorage.getItem("adminLanguage") : "";
    const active = (stored || i18n.language || "id").toLowerCase();
    return active.startsWith("id");
  }, [i18n.language, langTick]);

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
      setReconcileNotice({
        type: "success",
        message: dict.syncSuccess,
      });
    },
    onError: (err) => {
      setReconcileNotice({
        type: "error",
        message:
          err?.response?.data?.message ||
          err?.message ||
          dict.syncFail,
      });
    },
  });

  if (!isValidLookup) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">
        <p className="font-semibold">Invalid audit order identifier: &quot;{orderId}&quot;</p>
        <p className="mt-1 text-xs text-rose-600">Use numeric order ID, TP-YYMMDD-XXXX, or invoice reference.</p>
        <Link
          to="/admin/online-store/payment-audit"
          className="mt-4 inline-block rounded-lg border border-rose-200 bg-white px-4 py-2 text-xs font-semibold text-rose-700 shadow-sm"
        >
          {dict.backToList}
        </Link>
      </div>
    );
  }

  if (auditQuery.isLoading) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
        Loading audit detail...
      </div>
    );
  }

  if (auditQuery.isError) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">
        <p className="font-semibold">
          {auditQuery.error?.response?.data?.message ||
            auditQuery.error?.message ||
            "Failed to load payment audit detail."}
        </p>
        <Link
          to="/admin/online-store/payment-audit"
          className="mt-4 inline-block rounded-lg border border-rose-200 bg-white px-4 py-2 text-xs font-semibold text-rose-700 shadow-sm"
        >
          {dict.backToList}
        </Link>
      </div>
    );
  }

  const detail = auditQuery.data;
  if (!detail) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
        <p className="font-semibold text-slate-700">Audit detail not found for Order #{orderId}.</p>
        <Link
          to="/admin/online-store/payment-audit"
          className="mt-4 inline-block rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-sm"
        >
          {dict.backToList}
        </Link>
      </div>
    );
  }

  const parent = detail.parent;
  const parentCollection = readCollection(parent);
  const operationalCounts = summarizeOperationalCounts(detail.suborders);
  const displayOrderNo = parent.compactOrderNo || parent.orderNumber || `#${parent.orderId}`;
  const adminOrderHref = `/admin/orders/${encodeURIComponent(displayOrderNo)}`;
  const buyerPhone = parent.customerPhone || parent.buyer?.phone || null;
  const buyerWaHref = normalizeWaHref(
    buyerPhone,
    `Halo ${parent.customerName || "Pelanggan"}, terkait status pembayaran pesanan ${displayOrderNo} di TP Preneurs:`
  );
  const isParentGateway = String(parentCollection.rail || "").toUpperCase().includes("DUITKU");

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/admin/online-store/payment-audit"
          className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-slate-900"
        >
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
            className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-[#034c85] px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-[#023b68] disabled:opacity-60"
          >
            <span>{reconcileMutation.isPending ? dict.syncingBtn : dict.syncBtn}</span>
          </button>
          <Link
            to={adminOrderHref}
            className="inline-flex items-center gap-1.5 rounded-lg border border-orange-500/40 bg-[#fe6f05] px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-[#e56200]"
          >
            <span>{dict.openOrder} {displayOrderNo} ↗</span>
          </Link>
        </div>
      </div>

      {reconcileNotice && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm font-medium ${
            reconcileNotice.type === "error"
              ? "border-rose-300 bg-rose-50 text-rose-800"
              : "border-emerald-300 bg-emerald-50 text-emerald-800"
          }`}
        >
          {reconcileNotice.message}
        </div>
      )}

      <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-slate-200 bg-white px-5 py-4 shadow-[0_1px_2px_rgba(15,23,42,0.05)]">
        <div>
          <p className="text-sm text-slate-500">{dict.pageEyebrow}</p>
          <h1 className="text-[22px] font-semibold text-slate-800">{displayOrderNo}</h1>
          {parent.invoiceNo && parent.invoiceNo !== displayOrderNo ? (
            <p className="mt-0.5 font-mono text-xs text-slate-500">Ref: {parent.invoiceNo}</p>
          ) : null}
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <CheckoutModeBadge mode={parent.checkoutMode} />
            <span className="text-sm text-slate-500">
              {dict.buyerPrefix} {parent.customerName}
            </span>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <PaymentStatusBadge
            status={parent.paymentStatus}
            label={parent.paymentStatusMeta?.label}
            tone={parent.paymentStatusMeta?.tone}
            prefix="Parent"
          />
          <StatusMetaBadge
            label={parent.orderStatusMeta?.label || parent.orderStatus}
            tone={parent.orderStatusMeta?.tone}
            prefix="Order"
          />
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.1fr_0.9fr]">
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.05)]">
          <h2 className="text-base font-semibold text-slate-900">{dict.parentSummaryTitle}</h2>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                {dict.buyerLabel}
              </p>
              <div className="mt-2 space-y-1 text-sm text-slate-700">
                <p className="font-semibold text-slate-900">{parent.customerName}</p>
                {parent.buyer?.email ? <p>{parent.buyer.email}</p> : null}
                {buyerPhone ? <p>{buyerPhone}</p> : null}
                {parent.customerAddress ? <p>{parent.customerAddress}</p> : null}
                {buyerWaHref ? (
                  <a
                    href={buyerWaHref}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-emerald-600/30 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                  >
                    <MessageCircle size={14} aria-hidden="true" />
                    {dict.chatBuyerWa}
                  </a>
                ) : null}
              </div>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                {dict.totalsLabel}
              </p>
              <div className="mt-2 space-y-1 text-sm text-slate-700">
                <p>{dict.itemsCount}: {parent.summary.totalItems}</p>
                <p>{dict.subtotal}: {formatCurrency(parent.summary.subtotalAmount)}</p>
                <p>{dict.shipping}: {formatCurrency(parent.summary.shippingAmount)}</p>
                <p>{dict.serviceFee}: {formatCurrency(parent.summary.serviceFeeAmount)}</p>
                <p className="font-semibold text-slate-900">
                  {dict.grandTotal}: {formatCurrency(parent.summary.grandTotal)}
                </p>
              </div>
            </div>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                {dict.paidSplits}
              </p>
              <p className="mt-1 text-sm font-semibold text-slate-900">
                {operationalCounts.paidSuborders}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                {dict.underReview}
              </p>
              <p className="mt-1 text-sm font-semibold text-slate-900">
                {operationalCounts.pendingSuborders}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                {dict.notConfirmed}
              </p>
              <p className="mt-1 text-sm font-semibold text-slate-900">
                {operationalCounts.unpaidSuborders}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                {dict.rejectedProofs}
              </p>
              <p className="mt-1 text-sm font-semibold text-slate-900">
                {detail.counts.rejectedPayments}
              </p>
            </div>
          </div>
          <p className="mt-3 text-sm text-slate-500">{dict.notConfirmedHelper}</p>
          {operationalCounts.shipmentLaneSuborders > 0 ||
          operationalCounts.finalNegativeSuborders > 0 ? (
            <div className="mt-3 flex flex-wrap gap-2 text-xs text-slate-500">
              {operationalCounts.shipmentLaneSuborders > 0 ? (
                <span className="rounded-full bg-slate-100 px-3 py-1">
                  Shipment lane {operationalCounts.shipmentLaneSuborders}
                </span>
              ) : null}
              {operationalCounts.finalNegativeSuborders > 0 ? (
                <span className="rounded-full bg-rose-50 px-3 py-1 text-rose-700">
                  Final-negative {operationalCounts.finalNegativeSuborders}
                </span>
              ) : null}
            </div>
          ) : null}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.05)]">
          <h2 className="text-base font-semibold text-slate-900">{dict.auditContextTitle}</h2>
          <div className="mt-4 space-y-2 text-sm text-slate-700">
            <p>{dict.invoiceRef}: <span className="font-mono text-xs">{parent.invoiceNo || parent.orderNumber}</span></p>
            <p>{dict.checkoutMode}: {parent.checkoutMode}</p>
            <p>{dict.paymentMethod}: {parent.paymentMethod || "-"}</p>
            <p>{dict.channelLabel}: <strong>{isParentGateway ? dict.railGateway : dict.railManual}</strong></p>
            <p>{dict.claimState}: {parentCollection.claimState}</p>
            <p>{dict.attemptStatus}: {parentCollection.attemptStatus}</p>
            <p>{dict.callbackState}: {parentCollection.callbackState}</p>
            {parentCollection.paymentUrl ? (
              <p>
                {dict.hostedUrl}:{" "}
                <a href={parentCollection.paymentUrl} target="_blank" rel="noreferrer" className="font-semibold text-[var(--admin-primary)]">
                  {dict.openGateway}
                </a>
              </p>
            ) : null}
            {parentCollection.manualReviewReason ? (
              <p>Manual Review: {parentCollection.manualReviewReason}</p>
            ) : null}
            <p>{dict.createdAt}: {formatDateTime(parent.createdAt)}</p>
            <p>{dict.updatedAt}: {formatDateTime(parent.updatedAt)}</p>
          </div>
          <div className="mt-4 space-y-2 text-sm text-slate-600">
            <p>{parent.paymentStatusMeta?.description || "-"}</p>
            <p>{parent.orderStatusMeta?.description || "-"}</p>
            <p>{dict.parentTruthNote}</p>
          </div>
          {detail.split.checkoutMode === "LEGACY" ? (
            <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
              {dict.legacyNotice}
            </div>
          ) : null}
        </section>
      </div>

      <div className="space-y-4">
        {detail.suborders.map((suborder) => {
          const summary = getSplitOperationalStatusSummary(suborder);
          const payment = getSplitOperationalPayment(suborder);
          const shipment = getSplitOperationalShipment(suborder);
          const bridge = getSplitOperationalBridge(suborder);
          const finality = getSplitOperationalFinality(suborder);
          const suborderCollection = readCollection(suborder);
          const sellerPhone = suborder.store?.whatsapp || suborder.store?.phone || null;
          const sellerWaHref = normalizeWaHref(
            sellerPhone,
            `Halo ${suborder.store?.name || "Seller"}, terkait status pembayaran suborder ${suborder.compactSuborderNo || suborder.suborderNumber} (${displayOrderNo}) di TP Preneurs:`
          );

          return (
            <section
              key={suborder.suborderId}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.05)]"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-semibold text-slate-900">
                      {suborder.compactSuborderNo || suborder.suborderNumber}
                    </h2>
                    <StatusMetaBadge
                      label={summary?.label || summary?.code || "Operational status"}
                      tone={summary?.tone}
                      prefix={summary?.lane === "SHIPMENT" ? "Shipment Lane" : "Payment Lane"}
                    />
                    <PaymentStatusBadge
                      status={payment.status}
                      label={payment.statusMeta?.label}
                      tone={payment.statusMeta?.tone}
                      prefix="Split Payment"
                    />
                    <StatusMetaBadge
                      label={shipment.statusMeta?.label || shipment.status}
                      tone={shipment.statusMeta?.tone}
                      prefix="Shipment"
                    />
                  </div>
                  <p className="mt-1 text-sm text-slate-500">
                    <strong>{suborder.store.name}</strong> • Store ID {suborder.store.id || "-"} •{" "}
                    {getSuborderPaymentSummary(suborder)}
                  </p>
                  <p className="mt-2 text-sm text-slate-600">
                    {getSuborderOperationalDescription(suborder)}
                  </p>
                  {bridge.shipmentBlocked ? (
                    <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
                      {dict.escrowGateNote}
                    </p>
                  ) : null}
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    {bridge.currentLane ? (
                      <span className="rounded-full bg-slate-100 px-3 py-1">
                        Current lane {bridge.currentLane}
                      </span>
                    ) : null}
                    {finality.isFinalNegative ? (
                      <span className="rounded-full bg-rose-50 px-3 py-1 text-rose-700">
                        Final-negative split
                      </span>
                    ) : null}
                    <span className="rounded-full bg-slate-100 px-3 py-1">
                      {String(suborderCollection.rail || "").toUpperCase().includes("DUITKU")
                        ? dict.railGateway
                        : dict.railManual}
                    </span>
                    <span className="rounded-full bg-slate-100 px-3 py-1">
                      Callback {suborderCollection.callbackState}
                    </span>
                    {sellerWaHref ? (
                      <a
                        href={sellerWaHref}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-full border border-emerald-600/30 bg-emerald-50 px-3 py-1 font-semibold text-emerald-700 hover:bg-emerald-100"
                      >
                        <MessageCircle size={12} aria-hidden="true" />
                        {dict.chatSellerWa}
                      </a>
                    ) : null}
                  </div>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-right">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {dict.storeSplitTotal}
                  </p>
                  <p className="mt-1 text-lg font-semibold text-slate-900">
                    {formatCurrency(suborder.totalAmount)}
                  </p>
                </div>
              </div>

              <div className="mt-4 grid gap-4 xl:grid-cols-[1.05fr_0.95fr]">
                <div className="space-y-4">
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      {dict.paymentProfile}
                    </p>
                    {suborder.paymentProfile ? (
                      <div className="mt-3 space-y-2 text-sm text-slate-700">
                        <p>Provider: {suborder.paymentProfile.providerCode}</p>
                        <p>Type: {suborder.paymentProfile.paymentType}</p>
                        <p>Account: {suborder.paymentProfile.accountName}</p>
                        <p>Merchant: {suborder.paymentProfile.merchantName}</p>
                        <p>Merchant ID: {suborder.paymentProfile.merchantId || "-"}</p>
                        <p>Status: {suborder.paymentProfile.verificationStatus}</p>
                        <p>Active: {suborder.paymentProfile.isActive ? "Yes" : "No"}</p>
                        {suborder.paymentProfile.instructionText ? (
                          <p>Instruction: {suborder.paymentProfile.instructionText}</p>
                        ) : null}
                      </div>
                    ) : String(suborderCollection.rail || "").toUpperCase().includes("DUITKU") ? (
                      <div className="mt-3 space-y-1 text-sm text-slate-600">
                        <p className="font-semibold text-slate-800">
                          Platform Escrow Rail ({suborderCollection.rail})
                        </p>
                        <p className="text-xs text-slate-500">
                          Pembayaran ditangani otomatis melalui gateway platform TP Preneurs (Duitku), sehingga tidak menggunakan profil rekening toko manual.
                        </p>
                      </div>
                    ) : (
                      <p className="mt-3 text-sm text-slate-500">No payment profile snapshot found.</p>
                    )}
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Items
                    </p>
                    <div className="mt-3 space-y-3">
                      {suborder.items.map((item) => (
                        <div
                          key={`${suborder.suborderId}-${item.id || item.productId}`}
                          className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-3 py-3 text-sm"
                        >
                          <div>
                            <p className="font-semibold text-slate-900">{item.productName}</p>
                            <p className="text-xs text-slate-500">
                              {item.qty} × {formatCurrency(item.price)}
                              {item.sku ? ` • SKU ${item.sku}` : ""}
                            </p>
                          </div>
                          <div className="font-semibold text-slate-900">
                            {formatCurrency(item.totalPrice)}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  {suborder.payments.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-4 py-3 text-sm text-slate-500">
                      {finality.isFinalNegative
                        ? "No payment records remain attached. This store split is already closed in a final-negative state."
                        : bridge.shipmentBlockedReason ||
                          "No payment records are attached to this store split yet."}
                    </div>
                  ) : null}

                  {suborder.payments.map((paymentRecord) => (
                    <div
                      key={paymentRecord.id}
                      className="rounded-2xl border border-slate-200 bg-slate-50 p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                            Payment
                          </p>
                          <p className="mt-1 text-sm font-semibold text-slate-900">
                            {paymentRecord.internalReference}
                          </p>
                        </div>
                        <PaymentStatusBadge
                          status={paymentRecord.status}
                          label={paymentRecord.statusMeta?.label}
                          tone={paymentRecord.statusMeta?.tone}
                          prefix="Payment"
                        />
                      </div>
                      <div className="mt-3 grid gap-3 text-sm text-slate-700 md:grid-cols-2">
                        <p>Channel: {paymentRecord.paymentChannel}</p>
                        <p>Type: {paymentRecord.paymentType}</p>
                        <p>Amount: {formatCurrency(paymentRecord.amount)}</p>
                        <p>Paid At: {formatDateTime(paymentRecord.paidAt)}</p>
                        <p>Expires: {formatDateTime(paymentRecord.expiresAt)}</p>
                        <p>Proof Submitted: {paymentRecord.proofSubmitted ? "Yes" : "No"}</p>
                        <p>Collection Rail: {readCollection(paymentRecord).rail}</p>
                        <p>Callback State: {readCollection(paymentRecord).callbackState}</p>
                      </div>
                      <p className="mt-3 text-sm text-slate-600">
                        {paymentRecord.statusMeta?.description || "-"}
                      </p>

                      {paymentRecord.proof ? (
                        <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-4 text-sm text-slate-700">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="font-semibold text-slate-900">Latest Proof</p>
                            <ProofReviewBadge
                              status={paymentRecord.proof.reviewStatus}
                              label={paymentRecord.proof.reviewMeta?.label}
                              prefix="Proof"
                            />
                          </div>
                          <div className="mt-3 space-y-1.5">
                            <p>Sender: {paymentRecord.proof.senderName}</p>
                            <p>Wallet/Bank: {paymentRecord.proof.senderBankOrWallet}</p>
                            <p>
                              Transfer Amount: {formatCurrency(paymentRecord.proof.transferAmount)}
                            </p>
                            <p>Transfer Time: {formatDateTime(paymentRecord.proof.transferTime)}</p>
                            <p>Buyer Note: {paymentRecord.proof.note || "-"}</p>
                            <p>Review Note: {paymentRecord.proof.reviewNote || "-"}</p>
                            <p>
                              Review Status:{" "}
                              {paymentRecord.proof.reviewMeta?.label ||
                                paymentRecord.proof.reviewStatus}
                            </p>
                            <p>Uploaded By: {paymentRecord.proof.uploadedByName || "-"}</p>
                            <p>Reviewed By: {paymentRecord.proof.reviewedByName || "-"}</p>
                            <p>Reviewed At: {formatDateTime(paymentRecord.proof.reviewedAt)}</p>
                            {paymentRecord.proof.proofImageUrl ? (() => {
                              const isPdf = /\.pdf($|\?)/i.test(String(paymentRecord.proof.proofImageUrl));
                              return (
                                <div className="mt-3 space-y-2">
                                  <a
                                    href={paymentRecord.proof.proofImageUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 shadow-sm hover:bg-slate-50"
                                  >
                                    {isPdf ? "Open Proof PDF Document ↗" : "Open Full Proof Image ↗"}
                                  </a>
                                  {!isPdf ? (
                                    <a
                                      href={paymentRecord.proof.proofImageUrl}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="block max-w-xs overflow-hidden rounded-lg border border-slate-200"
                                    >
                                      <img
                                        src={paymentRecord.proof.proofImageUrl}
                                        alt="Payment Proof"
                                        className="h-32 w-full object-cover"
                                      />
                                    </a>
                                  ) : null}
                                </div>
                              );
                            })() : null}
                          </div>
                        </div>
                      ) : String(paymentRecord.paymentChannel || "").toUpperCase() === "DUITKU" ||
                        String(readCollection(paymentRecord).rail || "").toUpperCase().includes("DUITKU") ? (
                        <div className="mt-4 rounded-2xl border border-sky-200 bg-sky-50/70 px-4 py-3 text-sm text-slate-700">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="font-semibold text-slate-900">
                              {dict.gatewayAutoTitle} ({paymentRecord.paymentType || "DUITKU_POP"})
                            </p>
                            <span
                              className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                paymentRecord.status === "PAID"
                                  ? "bg-emerald-100 text-emerald-700"
                                  : ["EXPIRED", "CANCELLED", "FAILED"].includes(paymentRecord.status)
                                    ? "bg-slate-200 text-slate-700"
                                    : "bg-amber-100 text-amber-700"
                              }`}
                            >
                              {paymentRecord.status === "PAID"
                                ? dict.gatewayPaidBadge
                                : ["EXPIRED", "CANCELLED", "FAILED"].includes(paymentRecord.status)
                                  ? dict.gatewayClosedBadge
                                  : dict.gatewayPendingBadge}
                            </span>
                          </div>
                          <p className="mt-1.5 text-xs text-slate-600">
                            {dict.gatewayAutoDesc} (Callback State: <strong>{readCollection(paymentRecord).callbackState}</strong>)
                          </p>
                        </div>
                      ) : (
                        <div className="mt-4 rounded-2xl border border-dashed border-slate-300 bg-white px-4 py-3 text-sm text-slate-500">
                          {dict.noProofManual}
                        </div>
                      )}

                      <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-sm font-semibold text-slate-900">
                            {dict.timelineTitle}
                          </p>
                          <span className="text-xs font-medium text-slate-500">
                            {(paymentRecord.logs || []).length} {dict.eventsSuffix}
                          </span>
                        </div>
                        {Array.isArray(paymentRecord.logs) && paymentRecord.logs.length > 0 ? (
                          <div className="mt-4 space-y-3">
                            {paymentRecord.logs.map((log) => (
                              <div
                                key={`${paymentRecord.id}-log-${log.id}`}
                                className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <p className="font-semibold text-slate-900">
                                    {renderStatusTransition(log)}
                                  </p>
                                  <span className="text-xs text-slate-500">
                                    {formatDateTime(log.createdAt)}
                                  </span>
                                </div>
                                <p className="mt-1 text-xs uppercase tracking-wide text-slate-500">
                                  {log.actorType}
                                  {log.actorName ? ` • ${log.actorName}` : ""}
                                  {log.actorId ? ` • ID ${log.actorId}` : ""}
                                </p>
                                {log.newStatusMeta?.description ? (
                                  <p className="mt-2 text-sm text-slate-600">
                                    {log.newStatusMeta.description}
                                  </p>
                                ) : null}
                                {log.note ? (
                                  <p className="mt-2 text-sm text-slate-600">{log.note}</p>
                                ) : null}
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="mt-4 rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-4 py-3 text-sm text-slate-500">
                            {dict.noLogs}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          );
        })}
      </div>

      <div className="flex flex-wrap gap-3">
        <Link
          to="/admin/online-store/payment-audit"
          className="inline-flex h-11 items-center justify-center rounded-full border border-slate-200 px-5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
        >
          {dict.backToList}
        </Link>
        <Link
          to={adminOrderHref}
          className="inline-flex h-11 items-center justify-center rounded-full border border-slate-200 px-5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
        >
          {dict.openOrder} {displayOrderNo} &rarr;
        </Link>
      </div>
    </div>
  );
}
