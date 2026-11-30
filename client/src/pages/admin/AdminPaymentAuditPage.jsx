import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { toast } from "react-hot-toast";
import {
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Eye,
  Flag,
  RefreshCw,
  Search,
  ShieldCheck,
  Store,
} from "lucide-react";
import { fetchAdminPaymentAudit } from "../../api/adminPaymentAudit.ts";
import { formatCurrency } from "../../utils/format.js";
import "./AdminPaymentAuditPage.css";

const COPY = {
  id: {
    eyebrow: "Toko Online",
    title: "Audit Pembayaran",
    subtitle: "Pantau status pembayaran pesanan, verifikasi bukti transfer, dan selisih gateway antar toko.",
    ordersSuffix: "pesanan",
    attentionStatus: "{{count}} perlu perhatian",
    healthyStatus: "Semua pembayaran sinkron",
    lastSynced: "Diperbarui:",
    exportCsv: "Ekspor CSV",
    refresh: "Muat Ulang",
    kpiFlagged: "Perlu Perhatian",
    kpiFlaggedHelp: "Menunggu bayar, cek bukti, atau selisih",
    kpiPaid: "Sudah Lunas",
    kpiPaidHelp: "Pembayaran terkonfirmasi",
    kpiProofReview: "Verifikasi Bukti",
    kpiProofReviewHelp: "Menunggu konfirmasi bukti manual",
    kpiMismatch: "Selisih Data",
    kpiMismatchHelp: "Perbedaan status gateway & toko",
    queueTitle: "Antrean Prioritas",
    tabAll: "Semua",
    tabUrgent: "Menunggu Bayar",
    tabProofReview: "Cek Bukti",
    tabMismatch: "Selisih Data",
    tabBlocked: "Ditolak / Gagal",
    tabClear: "Selesai / Bersih",
    searchLabel: "Cari Pesanan / Pembeli / Toko",
    searchPlaceholder: "Cari TP-..., nama pembeli, toko, atau ref...",
    paymentFilterLabel: "Status Pembayaran",
    reviewFilterLabel: "Status Verifikasi",
    storeFilterLabel: "Toko",
    allOption: "Semua",
    allStoresOption: "Semua Toko",
    reset: "Reset",
    colOrderBuyer: "Pesanan & Pembeli",
    colStoreMode: "Toko & Mode",
    colPaymentChannel: "Tagihan & Kanal",
    colStatusAudit: "Status & Verifikasi",
    colAction: "Aksi",
    singleStore: "Toko Tunggal",
    multiStore: "Multi-Toko",
    btnAudit: "Audit",
    btnOpenOrderTitle: "Buka Detail Pesanan",
    copyOrder: "Salin No. Pesanan",
    copiedOrder: "Nomor pesanan berhasil disalin!",
    emptyTitle: "Tidak ada data audit pembayaran",
    emptySubtitle: "Coba ubah filter atau kata kunci pencarian.",
    resetFilters: "Reset Filter",
    errorTitle: "Gagal memuat data audit pembayaran",
    retry: "Coba Lagi",
    showingRange: "Menampilkan {{start}} - {{end}} dari {{total}} pesanan",
    perPageSuffix: "/ halaman",
    prevPage: "Halaman sebelumnya",
    nextPage: "Halaman berikutnya",
    railGateway: "Duitku (Payment Gateway)",
    railManual: "QRIS / Transfer Toko",
    callbackBound: "Callback Terikat",
    statusLabels: {
      PAID: "Lunas",
      UNPAID: "Menunggu Bayar",
      PENDING: "Menunggu Verifikasi",
      PARTIALLY_PAID: "Sebagian Lunas",
      EXPIRED: "Kadaluarsa",
      CANCELLED: "Dibatalkan",
      REJECTED: "Ditolak",
      FAILED: "Gagal",
      MISMATCH: "Selisih Data",
      APPROVED: "Disetujui",
      UNDER_REVIEW: "Perlu Cek Bukti",
      NO_PROOF: "Belum Ada Bukti",
      GATEWAY_VERIFIED: "Terverifikasi Gateway",
      GATEWAY_CLOSED: "Ditutup Sistem",
      AWAITING_GATEWAY: "Menunggu Pembayaran Gateway",
      UNKNOWN: "Tidak Diketahui",
    },
  },
  en: {
    eyebrow: "Online Store",
    title: "Payment Audit",
    subtitle: "Monitor order payments, review manual transfer proofs, and resolve gateway splits.",
    ordersSuffix: "orders",
    attentionStatus: "{{count}} need attention",
    healthyStatus: "All payments synced",
    lastSynced: "Updated:",
    exportCsv: "Export CSV",
    refresh: "Refresh",
    kpiFlagged: "Needs Attention",
    kpiFlaggedHelp: "Unpaid active, proof review, or mismatch",
    kpiPaid: "Paid Orders",
    kpiPaidHelp: "Confirmed as paid",
    kpiProofReview: "Proof Review",
    kpiProofReviewHelp: "Awaiting manual proof check",
    kpiMismatch: "Data Mismatch",
    kpiMismatchHelp: "Gateway vs store split drift",
    queueTitle: "Priority Queue",
    tabAll: "All",
    tabUrgent: "Awaiting Payment",
    tabProofReview: "Proof Review",
    tabMismatch: "Mismatch",
    tabBlocked: "Rejected / Failed",
    tabClear: "Closed / Clear",
    searchLabel: "Search Order / Buyer / Store",
    searchPlaceholder: "Search TP-..., buyer name, store, or ref...",
    paymentFilterLabel: "Payment Status",
    reviewFilterLabel: "Verification Status",
    storeFilterLabel: "Store",
    allOption: "All",
    allStoresOption: "All Stores",
    reset: "Reset",
    colOrderBuyer: "Order & Buyer",
    colStoreMode: "Store & Mode",
    colPaymentChannel: "Amount & Channel",
    colStatusAudit: "Status & Verification",
    colAction: "Actions",
    singleStore: "Single Store",
    multiStore: "Multi-Store",
    btnAudit: "Audit",
    btnOpenOrderTitle: "Open Order Detail",
    copyOrder: "Copy Order ID",
    copiedOrder: "Order ID copied to clipboard!",
    emptyTitle: "No payment audit rows found",
    emptySubtitle: "Try adjusting your filters or search keyword.",
    resetFilters: "Reset Filters",
    errorTitle: "Failed to load payment audit",
    retry: "Retry",
    showingRange: "Showing {{start}} - {{end}} of {{total}} orders",
    perPageSuffix: "/ page",
    prevPage: "Previous page",
    nextPage: "Next page",
    railGateway: "Duitku (Payment Gateway)",
    railManual: "Store QRIS / Transfer",
    callbackBound: "Callback Bound",
    statusLabels: {
      PAID: "Paid",
      UNPAID: "Awaiting Payment",
      PENDING: "Pending Verification",
      PARTIALLY_PAID: "Partially Paid",
      EXPIRED: "Expired",
      CANCELLED: "Cancelled",
      REJECTED: "Rejected",
      FAILED: "Failed",
      MISMATCH: "Data Mismatch",
      APPROVED: "Approved",
      UNDER_REVIEW: "Under Proof Review",
      NO_PROOF: "No Proof Uploaded",
      GATEWAY_VERIFIED: "Gateway Verified",
      GATEWAY_CLOSED: "Closed by System",
      AWAITING_GATEWAY: "Awaiting Gateway Payment",
      UNKNOWN: "Unknown",
    },
  },
};

const PAID_LIKE = new Set(["PAID", "APPROVED", "SETTLED", "SUCCESS", "COMPLETED", "GATEWAY_VERIFIED"]);
const REVIEW_LIKE = new Set(["PENDING", "UNDER_REVIEW", "NEEDS_REVIEW", "SUBMITTED", "AWAITING_GATEWAY"]);
const BLOCKED_LIKE = new Set(["BLOCKED", "FAILED", "REJECTED"]);
const CLOSED_LIKE = new Set(["EXPIRED", "CANCELLED", "EXPIRED_CLOSED", "GATEWAY_CLOSED"]);

function text(value, fallback = "-") {
  const normalized = String(value ?? "").trim();
  return normalized || fallback;
}

function normalizeStatus(value, fallback = "UNKNOWN") {
  return text(value, fallback).toUpperCase();
}

function isPaidLike(value) {
  return PAID_LIKE.has(normalizeStatus(value));
}

function isReviewLike(value) {
  return REVIEW_LIKE.has(normalizeStatus(value));
}

function isBlockedLike(value) {
  return BLOCKED_LIKE.has(normalizeStatus(value));
}

function getStatusTone(status) {
  const value = normalizeStatus(status, "UNKNOWN");
  if (PAID_LIKE.has(value)) return "success";
  if (REVIEW_LIKE.has(value)) return "warning";
  if (["MISMATCH", "REVIEW"].includes(value)) return "info";
  if (BLOCKED_LIKE.has(value)) return "danger";
  if (CLOSED_LIKE.has(value) || ["NONE", "NO_PROOF", "UNKNOWN", "UNPAID"].includes(value)) return "neutral";
  return "neutral";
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

function formatShortTime(value, isId) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat(isId ? "id-ID" : "en-US", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function initials(value) {
  return text(value, "NA")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

function getStatusLabel(status, dict) {
  const code = normalizeStatus(status, "UNKNOWN");
  if (dict.statusLabels[code]) return dict.statusLabels[code];
  return code
    .toLowerCase()
    .split(/[_\s-]+/)
    .filter(Boolean)
    .map((part) => part[0].toUpperCase() + part.slice(1))
    .join(" ");
}

function getOrderNumber(entry) {
  return text(
    entry?.compactOrderNo ||
      entry?.invoiceNo ||
      entry?.orderNumber ||
      entry?.id
  );
}

function getOrderId(entry) {
  return entry?.orderId || entry?.id || getOrderNumber(entry);
}

function getBuyer(entry) {
  const source = entry?.customer || entry?.buyer || entry?.user || {};
  return {
    name: text(entry?.buyerName || source.name || entry?.customerName, "Guest"),
    email: entry?.buyerEmail || source.email || null,
    phone: entry?.buyerPhone || source.phoneNumber || null,
  };
}

function getParentPayment(entry) {
  const payment = entry?.parentPayment || entry?.payment || {};
  const status = normalizeStatus(
    payment.status || entry?.paymentStatus,
    "UNKNOWN"
  );
  return {
    reference: text(
      entry?.collection?.internalReference ||
        entry?.collection?.externalReference ||
        payment.internalReference ||
        `PP-${getOrderId(entry)}`
    ),
    amount: Number(payment.amount || entry?.grandTotal || 0),
    status,
  };
}

function getCollection(entry) {
  const collection = entry?.collection || {};
  return {
    rail: text(entry?.collectionRail || collection.collectionRail, "LEGACY_QRIS"),
    claimState: text(entry?.claimState || collection.claimState, "-"),
    attemptStatus: text(entry?.attemptStatus || collection.attemptStatus, "-"),
    callbackState: text(entry?.callbackState || collection.callbackState, "NONE"),
  };
}

function isGatewayRail(entry) {
  const rail = normalizeStatus(entry?.collectionRail || entry?.collection?.collectionRail, "");
  return rail.includes("DUITKU") || rail.includes("STRIPE") || rail.includes("MIDTRANS");
}

function getSplitStatus(entry) {
  if (entry?.splitStatus) return normalizeStatus(entry.splitStatus);
  return normalizeStatus(entry?.paymentStatus, "UNKNOWN");
}

function getProofReviewStatus(entry) {
  if (entry?.proofReviewStatus) return normalizeStatus(entry.proofReviewStatus);
  return isGatewayRail(entry) ? "AWAITING_GATEWAY" : "NO_PROOF";
}

function Badge({ children, tone = "neutral" }) {
  return <span className={`paa-badge paa-badge--${tone}`}>{children}</span>;
}

function KpiCard({ icon: Icon, label, value, helper, tone, active, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`paa-kpi paa-kpi--${tone} is-clickable ${active ? "is-active" : ""}`}
    >
      <span className="paa-kpi__icon" aria-hidden="true">
        <Icon size={26} />
      </span>
      <div>
        <p>{label}</p>
        <strong>{value}</strong>
        <small>{helper}</small>
      </div>
    </button>
  );
}

function SkeletonRows() {
  return (
    <div className="paa-table-wrap">
      <table className="paa-table">
        <tbody>
          {Array.from({ length: 6 }).map((_, index) => (
            <tr key={index}>
              {Array.from({ length: 5 }).map((__, cellIndex) => (
                <td key={cellIndex}>
                  <span className="paa-skeleton" />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function AdminPaymentAuditPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { i18n } = useTranslation("admin");
  const [langTick, setLangTick] = useState(0);
  const [searchInput, setSearchInput] = useState(searchParams.get("search") || "");
  const [copiedOrder, setCopiedOrder] = useState(null);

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
      // ignore JSON parse error and fallback to i18n
    }
    return String(i18n.language || "en").toLowerCase().startsWith("id");
  }, [i18n.language, langTick]);

  const dict = isId ? COPY.id : COPY.en;

  const params = useMemo(() => {
    const page = Math.max(1, Number(searchParams.get("page") || 1));
    const pageSize = Math.max(1, Number(searchParams.get("pageSize") || 10));
    return {
      page,
      pageSize,
      search: searchParams.get("search") || "",
      paymentStatus: searchParams.get("paymentStatus") || "",
      reviewStatus: searchParams.get("reviewStatus") || "",
      storeId: searchParams.get("storeId") || "",
      risk: searchParams.get("risk") || "all",
    };
  }, [searchParams]);

  const auditQuery = useQuery({
    queryKey: ["admin", "payment-audit", params],
    queryFn: () => fetchAdminPaymentAudit(params),
  });

  const updateParams = (patch) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(patch).forEach(([key, value]) => {
      const normalized = String(value ?? "").trim();
      if (!normalized || (key === "risk" && normalized === "all")) {
        next.delete(key);
      } else {
        next.set(key, normalized);
      }
    });
    if (!Object.prototype.hasOwnProperty.call(patch, "page")) {
      next.set("page", "1");
    }
    setSearchParams(next);
  };

  useEffect(() => {
    if (searchInput === params.search) return;
    const timer = window.setTimeout(() => {
      updateParams({ search: searchInput });
    }, 350);
    return () => window.clearTimeout(timer);
  }, [searchInput, params.search]);

  const resetFilters = () => {
    setSearchInput("");
    setSearchParams(
      new URLSearchParams({
        page: "1",
        pageSize: String(params.pageSize || 10),
      })
    );
  };

  const handleCopyOrder = (orderNum) => {
    if (!orderNum) return;
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(orderNum);
    } else {
      const el = document.createElement("textarea");
      el.value = orderNum;
      document.body.appendChild(el);
      el.select();
      document.execCommand("copy");
      document.body.removeChild(el);
    }
    setCopiedOrder(orderNum);
    toast.success(dict.copiedOrder);
    setTimeout(() => setCopiedOrder(null), 2000);
  };

  const items = Array.isArray(auditQuery.data?.items) ? auditQuery.data.items : [];
  const storeOptions = Array.isArray(auditQuery.data?.storeOptions)
    ? auditQuery.data.storeOptions
    : [];
  const meta = auditQuery.data || { total: 0, page: 1, pageSize: 10, totalPages: 1 };
  const serverSummary = auditQuery.data?.summary || {};
  const globalTotal = Number(serverSummary.totalOrders ?? meta.total ?? items.length);

  const summary = {
    flagged: Number(serverSummary.flagged ?? 0),
    paid: Number(serverSummary.paid ?? 0),
    proofReview: Number(serverSummary.proofReview ?? 0),
    mismatch: Number(serverSummary.mismatch ?? 0),
    urgent: Number(serverSummary.urgent ?? 0),
    proof_review: Number(serverSummary.proof_review ?? 0),
    blocked: Number(serverSummary.blocked ?? 0),
    clear: Number(serverSummary.clear ?? 0),
  };

  const riskTabs = [
    { value: "all", label: dict.tabAll, count: globalTotal },
    { value: "urgent", label: dict.tabUrgent, count: summary.urgent },
    { value: "proof_review", label: dict.tabProofReview, count: summary.proof_review },
    { value: "mismatch", label: dict.tabMismatch, count: summary.mismatch },
    { value: "blocked", label: dict.tabBlocked, count: summary.blocked },
    { value: "clear", label: dict.tabClear, count: summary.clear },
  ];

  const start = meta.total ? (meta.page - 1) * meta.pageSize + 1 : 0;
  const end = Math.min(meta.total || items.length, (meta.page || 1) * (meta.pageSize || 10));
  const totalPages = Math.max(1, Number(meta.totalPages || 1));
  const attentionCount = summary.flagged;

  const handleExportCsv = () => {
    if (!items.length) return;
    const headers = isId
      ? [
          "Nomor Pesanan",
          "Referensi Invoice",
          "Waktu Dibuat",
          "Nama Pembeli",
          "Email Pembeli",
          "No HP Pembeli",
          "Toko",
          "Mode Checkout",
          "Referensi Induk",
          "Nominal",
          "Status Split",
          "Status Verifikasi",
          "Kanal Pembayaran",
        ]
      : [
          "Order Number",
          "Invoice Reference",
          "Created At",
          "Buyer Name",
          "Buyer Email",
          "Buyer Phone",
          "Stores",
          "Checkout Mode",
          "Parent Reference",
          "Amount",
          "Split Status",
          "Proof Review",
          "Channel",
        ];
    const rows = items.map((entry) => {
      const buyer = getBuyer(entry);
      const parent = getParentPayment(entry);
      const stores = Array.isArray(entry?.stores) ? entry.stores : [];
      return [
        getOrderNumber(entry),
        entry?.invoiceNo || "",
        formatDateTime(entry?.createdAt, isId),
        buyer.name,
        buyer.email || "",
        buyer.phone || "",
        stores.map((s) => s.name).join("; "),
        entry?.checkoutMode === "MULTI_STORE" ? dict.multiStore : dict.singleStore,
        parent.reference,
        parent.amount,
        getStatusLabel(getSplitStatus(entry), dict),
        getStatusLabel(getProofReviewStatus(entry), dict),
        isGatewayRail(entry) ? dict.railGateway : dict.railManual,
      ];
    });

    const csvContent = [
      headers.map((h) => `"${h}"`).join(","),
      ...rows.map((row) =>
        row.map((cell) => `"${String(cell ?? "").replace(/"/g, '""')}"`).join(",")
      ),
    ].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `payment_audit_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="admin-payment-audit-page">
      <section className="paa-hero">
        <div>
          <span className="paa-eyebrow">{dict.eyebrow}</span>
          <h1>{dict.title}</h1>
          <p>{dict.subtitle}</p>
          <div className="paa-hero__badges">
            <Badge tone={attentionCount > 0 ? "warning" : "success"}>
              {attentionCount > 0
                ? dict.attentionStatus.replace("{{count}}", String(attentionCount))
                : dict.healthyStatus}
            </Badge>
            {auditQuery.data?.lastSyncedAt ? (
              <Badge tone="neutral">
                <Clock size={12} style={{ marginRight: 5 }} aria-hidden="true" />
                {dict.lastSynced} {formatShortTime(auditQuery.data.lastSyncedAt, isId)}
              </Badge>
            ) : null}
          </div>
        </div>
        <div className="paa-hero__actions">
          <span className="paa-total">
            {globalTotal} {dict.ordersSuffix}
          </span>
          <button
            type="button"
            className="paa-reset-button"
            style={{ height: 42 }}
            onClick={handleExportCsv}
            disabled={items.length === 0}
            title={dict.exportCsv}
          >
            <Download size={16} aria-hidden="true" />
            {dict.exportCsv}
          </button>
          <button
            type="button"
            className="paa-refresh"
            onClick={() => auditQuery.refetch()}
            disabled={auditQuery.isFetching}
          >
            <RefreshCw
              size={16}
              className={auditQuery.isFetching ? "animate-spin" : ""}
              aria-hidden="true"
            />
            {dict.refresh}
          </button>
        </div>
      </section>

      <section className="paa-kpis">
        <KpiCard
          icon={Flag}
          label={dict.kpiFlagged}
          value={summary.flagged}
          helper={dict.kpiFlaggedHelp}
          tone="red"
          active={params.risk === "urgent"}
          onClick={() =>
            updateParams({
              risk: params.risk === "urgent" ? "all" : "urgent",
              paymentStatus: "",
              reviewStatus: "",
            })
          }
        />
        <KpiCard
          icon={CheckCircle2}
          label={dict.kpiPaid}
          value={summary.paid}
          helper={dict.kpiPaidHelp}
          tone="green"
          active={params.paymentStatus === "PAID"}
          onClick={() =>
            updateParams({
              paymentStatus: params.paymentStatus === "PAID" ? "" : "PAID",
              risk: "all",
              reviewStatus: "",
            })
          }
        />
        <KpiCard
          icon={Eye}
          label={dict.kpiProofReview}
          value={summary.proofReview}
          helper={dict.kpiProofReviewHelp}
          tone="amber"
          active={params.risk === "proof_review"}
          onClick={() =>
            updateParams({
              risk: params.risk === "proof_review" ? "all" : "proof_review",
              paymentStatus: "",
            })
          }
        />
        <KpiCard
          icon={ShieldCheck}
          label={dict.kpiMismatch}
          value={summary.mismatch}
          helper={dict.kpiMismatchHelp}
          tone="blue"
          active={params.risk === "mismatch"}
          onClick={() =>
            updateParams({
              risk: params.risk === "mismatch" ? "all" : "mismatch",
              paymentStatus: "",
              reviewStatus: "",
            })
          }
        />
      </section>

      <section className="paa-risk">
        <div className="paa-risk__tabs">
          <h2>
            <ShieldCheck size={17} aria-hidden="true" />
            {dict.queueTitle}
          </h2>
          <div>
            {riskTabs.map((tab) => (
              <button
                key={tab.value}
                type="button"
                className={params.risk === tab.value ? "is-active" : ""}
                onClick={() => updateParams({ risk: tab.value })}
              >
                {tab.label}
                {tab.count > 0 ? (
                  <span className={params.risk === tab.value ? "is-active-badge" : ""}>
                    {tab.count}
                  </span>
                ) : null}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="paa-filters">
        <label>
          <span>{dict.searchLabel}</span>
          <div className="paa-search-field">
            <Search size={17} aria-hidden="true" />
            <input
              value={searchInput}
              onChange={(event) => {
                const nextVal = event.target.value;
                setSearchInput(nextVal);
                if (!nextVal.trim() && params.search) {
                  updateParams({ search: "" });
                }
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  updateParams({ search: searchInput });
                }
              }}
              placeholder={dict.searchPlaceholder}
            />
          </div>
        </label>
        <label>
          <span>{dict.paymentFilterLabel}</span>
          <select
            value={params.paymentStatus}
            onChange={(event) => updateParams({ paymentStatus: event.target.value })}
          >
            <option value="">{dict.allOption}</option>
            <option value="UNPAID">{dict.statusLabels.UNPAID}</option>
            <option value="PENDING">{dict.statusLabels.PENDING}</option>
            <option value="PAID">{dict.statusLabels.PAID}</option>
            <option value="PARTIALLY_PAID">{dict.statusLabels.PARTIALLY_PAID}</option>
            <option value="EXPIRED">{dict.statusLabels.EXPIRED}</option>
            <option value="CANCELLED">{dict.statusLabels.CANCELLED}</option>
            <option value="REJECTED">{dict.statusLabels.REJECTED}</option>
          </select>
        </label>
        <label>
          <span>{dict.reviewFilterLabel}</span>
          <select
            value={params.reviewStatus}
            onChange={(event) => updateParams({ reviewStatus: event.target.value })}
          >
            <option value="">{dict.allOption}</option>
            <option value="UNDER_REVIEW">{dict.statusLabels.UNDER_REVIEW}</option>
            <option value="AWAITING_GATEWAY">{dict.statusLabels.AWAITING_GATEWAY}</option>
            <option value="GATEWAY_VERIFIED">{dict.statusLabels.GATEWAY_VERIFIED}</option>
            <option value="APPROVED">{dict.statusLabels.APPROVED}</option>
            <option value="REJECTED">{dict.statusLabels.REJECTED}</option>
            <option value="GATEWAY_CLOSED">{dict.statusLabels.GATEWAY_CLOSED}</option>
            <option value="NO_PROOF">{dict.statusLabels.NO_PROOF}</option>
          </select>
        </label>
        <label>
          <span>{dict.storeFilterLabel}</span>
          <select
            value={params.storeId}
            onChange={(event) => updateParams({ storeId: event.target.value })}
          >
            <option value="">{dict.allStoresOption}</option>
            {storeOptions.map((store) => (
              <option key={store.id} value={String(store.id)}>
                {store.name}
              </option>
            ))}
          </select>
        </label>
        <button type="button" className="paa-reset-button" onClick={resetFilters}>
          {dict.reset}
        </button>
      </section>

      {/* Desktop & Mobile Table Card */}
      <section className="paa-table-card">
        {auditQuery.isLoading ? <SkeletonRows /> : null}
        {auditQuery.isError ? (
          <div className="paa-error">
            <Flag size={30} aria-hidden="true" />
            <strong>{dict.errorTitle}</strong>
            <span>
              {auditQuery.error?.response?.data?.message ||
                auditQuery.error?.message ||
                dict.retry}
            </span>
            <button type="button" onClick={() => auditQuery.refetch()}>
              <RefreshCw size={16} aria-hidden="true" />
              {dict.retry}
            </button>
          </div>
        ) : null}
        {!auditQuery.isLoading && !auditQuery.isError && items.length === 0 ? (
          <div className="paa-empty">
            <ShieldCheck size={30} aria-hidden="true" />
            <strong>{dict.emptyTitle}</strong>
            <span>{dict.emptySubtitle}</span>
            <button type="button" onClick={resetFilters}>
              {dict.resetFilters}
            </button>
          </div>
        ) : null}
        {!auditQuery.isLoading && !auditQuery.isError && items.length > 0 ? (
          <>
            {/* Desktop Table View (100% Fit Full-Width, No Horizontal Scroll) */}
            <div className="paa-table-wrap">
              <table className="paa-table">
                <thead>
                  <tr>
                    <th className="paa-col-order">{dict.colOrderBuyer}</th>
                    <th className="paa-col-store">{dict.colStoreMode}</th>
                    <th className="paa-col-channel">{dict.colPaymentChannel}</th>
                    <th className="paa-col-status">{dict.colStatusAudit}</th>
                    <th className="paa-col-action">{dict.colAction}</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((entry) => {
                    const orderNumber = getOrderNumber(entry);
                    const orderId = getOrderId(entry);
                    const buyer = getBuyer(entry);
                    const parent = getParentPayment(entry);
                    const collection = getCollection(entry);
                    const split = getSplitStatus(entry);
                    const proof = getProofReviewStatus(entry);
                    const stores = Array.isArray(entry?.stores) ? entry.stores : [];
                    const visibleStores = stores.slice(0, 2);
                    const isMultiStore = entry?.checkoutMode === "MULTI_STORE";
                    const gatewayRail = isGatewayRail(entry);

                    return (
                      <tr key={orderId}>
                        {/* Column 1: Order & Buyer */}
                        <td className="paa-col-order">
                          <div className="paa-cell-stack">
                            <div className="paa-order-number-row">
                              <strong
                                className="paa-cell-title"
                                title={entry?.invoiceNo || orderNumber}
                              >
                                {orderNumber}
                              </strong>
                              <button
                                type="button"
                                className="paa-copy-btn"
                                onClick={() => handleCopyOrder(orderNumber)}
                                title={dict.copyOrder}
                              >
                                {copiedOrder === orderNumber ? (
                                  <Check size={11} />
                                ) : (
                                  <Copy size={11} />
                                )}
                              </button>
                              <span className="paa-cell-sub">
                                • {formatShortTime(entry?.createdAt, isId)}
                              </span>
                            </div>
                            <div className="paa-buyer">
                              <span>{initials(buyer.name)}</span>
                              <div>
                                <strong title={buyer.name}>{buyer.name}</strong>
                                <small title={buyer.email || buyer.phone || "-"}>
                                  {buyer.email || buyer.phone || "-"}
                                </small>
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* Column 2: Store & Mode */}
                        <td className="paa-col-store">
                          <div className="paa-cell-stack">
                            <div className="paa-store-list">
                              {visibleStores.length > 0 ? (
                                visibleStores.map((store) => (
                                  <span
                                    key={`${orderId}-${store.id}`}
                                    className="paa-store-pill"
                                    title={store.name}
                                  >
                                    <Store size={13} aria-hidden="true" />
                                    <span>{store.name}</span>
                                  </span>
                                ))
                              ) : (
                                <span className="paa-cell-sub">-</span>
                              )}
                              {stores.length > 2 ? (
                                <span className="paa-store-pill">+{stores.length - 2}</span>
                              ) : null}
                            </div>
                            <span className="paa-cell-sub">
                              {isMultiStore ? dict.multiStore : dict.singleStore}
                            </span>
                          </div>
                        </td>

                        {/* Column 3: Amount & Channel */}
                        <td className="paa-col-channel">
                          <div className="paa-cell-stack">
                            <strong className="paa-cell-title" style={{ color: "var(--paa-text)" }}>
                              {formatCurrency(parent.amount)}
                            </strong>
                            <span className="paa-cell-sub">
                              {gatewayRail ? dict.railGateway : dict.railManual}
                            </span>
                            <span className="paa-cell-mono" title={parent.reference}>
                              {parent.reference}
                              {collection.callbackState === "BOUND" ? ` • ${dict.callbackBound}` : ""}
                            </span>
                          </div>
                        </td>

                        {/* Column 4: Status & Verification */}
                        <td className="paa-col-status">
                          <div className="paa-status-stack">
                            <Badge tone={getStatusTone(split)}>
                              {getStatusLabel(split, dict)}
                            </Badge>
                            <Badge tone={getStatusTone(proof)}>
                              {getStatusLabel(proof, dict)}
                            </Badge>
                          </div>
                        </td>

                        {/* Column 5: Action */}
                        <td className="paa-col-action">
                          <div className="paa-action-group">
                            <Link
                              className="paa-action-btn"
                              to={`/admin/online-store/payment-audit/${encodeURIComponent(orderNumber)}`}
                            >
                              <Eye size={13} aria-hidden="true" />
                              {dict.btnAudit}
                            </Link>
                            <Link
                              className="paa-action"
                              to={`/admin/orders/${encodeURIComponent(orderNumber)}`}
                              title={dict.btnOpenOrderTitle}
                              aria-label={`${dict.btnOpenOrderTitle} ${orderNumber}`}
                            >
                              <ExternalLink size={14} aria-hidden="true" />
                            </Link>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Adaptive Cards View (Shown on screens < 768px) */}
            <div className="paa-cards-mobile-view">
              {items.map((entry) => {
                const orderNumber = getOrderNumber(entry);
                const orderId = getOrderId(entry);
                const buyer = getBuyer(entry);
                const parent = getParentPayment(entry);
                const split = getSplitStatus(entry);
                const proof = getProofReviewStatus(entry);
                const stores = Array.isArray(entry?.stores) ? entry.stores : [];
                const isMultiStore = entry?.checkoutMode === "MULTI_STORE";
                const gatewayRail = isGatewayRail(entry);

                return (
                  <div key={orderId} className="paa-mobile-card">
                    <div className="paa-mobile-card-head">
                      <div className="paa-order-number-row">
                        <strong>{orderNumber}</strong>
                        <button
                          type="button"
                          className="paa-copy-btn"
                          onClick={() => handleCopyOrder(orderNumber)}
                          title={dict.copyOrder}
                        >
                          {copiedOrder === orderNumber ? <Check size={11} /> : <Copy size={11} />}
                        </button>
                        <span className="paa-cell-sub">
                          • {formatShortTime(entry?.createdAt, isId)}
                        </span>
                      </div>
                      <Badge tone={getStatusTone(split)}>
                        {getStatusLabel(split, dict)}
                      </Badge>
                    </div>

                    <div className="paa-mobile-card-body">
                      <div className="paa-mobile-row">
                        <span className="paa-mobile-lbl">{dict.colOrderBuyer}:</span>
                        <div className="text-right">
                          <strong className="block text-sm">{buyer.name}</strong>
                          <small className="paa-cell-sub block">{buyer.email || buyer.phone || "-"}</small>
                        </div>
                      </div>

                      <div className="paa-mobile-row">
                        <span className="paa-mobile-lbl">{dict.colStoreMode}:</span>
                        <div className="flex flex-wrap justify-end gap-1">
                          {stores.slice(0, 2).map((s) => (
                            <span key={s.id} className="paa-store-pill" style={{ padding: "2px 8px", fontSize: "0.75rem" }}>
                              {s.name}
                            </span>
                          ))}
                          <span className="paa-cell-sub block text-right">
                            {isMultiStore ? dict.multiStore : dict.singleStore}
                          </span>
                        </div>
                      </div>

                      <div className="paa-mobile-row">
                        <span className="paa-mobile-lbl">{dict.colPaymentChannel}:</span>
                        <div className="text-right">
                          <strong className="block" style={{ color: "var(--paa-orange, #fe6f05)" }}>
                            {formatCurrency(parent.amount)}
                          </strong>
                          <span className="paa-cell-sub block">
                            {gatewayRail ? dict.railGateway : dict.railManual}
                          </span>
                        </div>
                      </div>

                      <div className="paa-mobile-row">
                        <span className="paa-mobile-lbl">{dict.colStatusAudit}:</span>
                        <Badge tone={getStatusTone(proof)}>
                          {getStatusLabel(proof, dict)}
                        </Badge>
                      </div>
                    </div>

                    <div className="paa-mobile-card-actions">
                      <Link
                        className="paa-action-btn flex-1 justify-center"
                        to={`/admin/online-store/payment-audit/${encodeURIComponent(orderNumber)}`}
                      >
                        <Eye size={14} aria-hidden="true" />
                        {dict.btnAudit}
                      </Link>
                      <Link
                        className="paa-action"
                        to={`/admin/orders/${encodeURIComponent(orderNumber)}`}
                        title={dict.btnOpenOrderTitle}
                      >
                        <ExternalLink size={15} aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        ) : null}
      </section>

      <section className="paa-pagination">
        <p>
          {dict.showingRange
            .replace("{{start}}", String(start))
            .replace("{{end}}", String(end))
            .replace("{{total}}", String(meta.total || 0))}
        </p>
        <div>
          <select
            value={String(meta.pageSize || params.pageSize || 10)}
            onChange={(event) => updateParams({ pageSize: event.target.value, page: 1 })}
          >
            <option value="10">10 {dict.perPageSuffix}</option>
            <option value="25">25 {dict.perPageSuffix}</option>
            <option value="50">50 {dict.perPageSuffix}</option>
          </select>
          <button
            type="button"
            disabled={(meta.page || 1) <= 1}
            onClick={() => updateParams({ page: Math.max(1, (meta.page || 1) - 1) })}
            aria-label={dict.prevPage}
          >
            <ChevronLeft size={18} aria-hidden="true" />
          </button>
          <span>{meta.page || 1}</span>
          <button
            type="button"
            disabled={(meta.page || 1) >= totalPages}
            onClick={() => updateParams({ page: Math.min(totalPages, (meta.page || 1) + 1) })}
            aria-label={dict.nextPage}
          >
            <ChevronRight size={18} aria-hidden="true" />
          </button>
        </div>
      </section>
    </div>
  );
}
