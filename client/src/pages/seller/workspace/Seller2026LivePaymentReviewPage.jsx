import { Link, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  CreditCard,
  Download,
  RefreshCw,
  RotateCcw,
  Search,
  Sparkles,
  Wallet,
} from "lucide-react";
import { useSeller2026PaymentReview } from "../../../hooks/seller2026/useSeller2026PaymentReview.ts";
import { downloadCsvFile } from "../../../utils/exportFiles.js";
import { useSellerWorkspaceRoute } from "../../../utils/sellerWorkspaceRoute.js";
import { getSeller2026PagePermissions } from "./seller2026PagePermissions.js";
import "./Seller2026LivePaymentReviewPage.css";

const readPageNumber = (value, fallback) => {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
};

const formatMoney = (value) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Number(value || 0));

const formatDateTime = (value, isId = false) => {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat(isId ? "id-ID" : "en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
};

const getPaymentStatusBadgeCopy = (status, isId, fallbackLabel) => {
  const code = String(status || "").toUpperCase();
  if (code === "PAID") return { className: "is-paid", label: isId ? "Lunas" : "Settled" };
  if (code === "PENDING_CONFIRMATION" || code === "UNPAID" || code === "CREATED") {
    return { className: "is-pending", label: isId ? "Menunggu Bayar" : "Pending" };
  }
  if (code === "CANCELLED") return { className: "is-rejected", label: isId ? "Dibatalkan" : "Cancelled" };
  if (code === "EXPIRED") return { className: "is-rejected", label: isId ? "Kedaluwarsa" : "Expired" };
  if (code === "FAILED") return { className: "is-rejected", label: isId ? "Gagal" : "Failed" };
  if (code === "REJECTED") return { className: "is-rejected", label: isId ? "Ditolak" : "Rejected" };
  return { className: "is-unpaid", label: fallbackLabel || code || "-" };
};

export default function Seller2026LivePaymentReviewPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    sellerContext,
    workspaceStoreId: storeId,
    workspaceStoreSlug,
    workspaceRoutes,
    isId: outletIsId,
    selectedLanguage,
  } = useSellerWorkspaceRoute();
  const { i18n } = useTranslation();

  const isId = Boolean(
    outletIsId !== undefined
      ? outletIsId
      : String(selectedLanguage?.isoCode || "").toLowerCase() === "id" ||
        String(i18n?.language || "").toLowerCase().startsWith("id") ||
        String(localStorage.getItem("seller_language") || "").toLowerCase().includes("id")
  );

  const { can } = getSeller2026PagePermissions(sellerContext);
  const canView = can("ORDER_READ") && can("PAYMENT_STATUS_VIEW");

  const query = {
    search: searchParams.get("q") || "",
    status: searchParams.get("status") || "all",
    paymentMethod: searchParams.get("paymentMethod") || "all",
    page: readPageNumber(searchParams.get("page"), 1),
    limit: readPageNumber(searchParams.get("limit"), 10),
  };

  const review = useSeller2026PaymentReview(storeId, query, {
    enabled: canView,
    canReview: false, // Read-only mode
  });

  const changeQuery = (patch) => {
    const next = new URLSearchParams(searchParams);
    const values = {
      ...patch,
      ...(Object.prototype.hasOwnProperty.call(patch, "page") ? {} : { page: 1 }),
    };
    Object.entries(values).forEach(([key, value]) => {
      const paramKey = key === "search" ? "q" : key;
      if (
        value === undefined ||
        value === null ||
        value === "" ||
        value === "all" ||
        (paramKey === "page" && Number(value) <= 1) ||
        (paramKey === "limit" && Number(value) === 10)
      ) {
        next.delete(paramKey);
      } else {
        next.set(paramKey, String(value));
      }
    });
    setSearchParams(next);
  };

  const resetFilters = () => {
    setSearchParams(new URLSearchParams());
  };

  const exportCsv = () => {
    const rowsToExport =
      Array.isArray(review.data.filteredRows) && review.data.filteredRows.length > 0
        ? review.data.filteredRows
        : review.data.rows;
    downloadCsvFile(
      [
        { key: "orderNumber", label: isId ? "No. Pesanan" : "Order Number" },
        { key: "suborderNumber", label: isId ? "No. Suborder" : "Suborder Number" },
        { key: "buyerName", label: isId ? "Pembeli" : "Buyer" },
        { key: "paymentMethod", label: isId ? "Metode Pembayaran" : "Payment Method" },
        { key: "amount", label: isId ? "Jumlah" : "Amount" },
        { key: "paymentStatus", label: isId ? "Status Pembayaran" : "Payment Status" },
        { key: "date", label: isId ? "Waktu Transaksi" : "Transaction Time" },
      ],
      rowsToExport.map((row) => ({
        orderNumber: row.orderNumber,
        suborderNumber: row.suborderNumber,
        buyerName: row.buyerName,
        paymentMethod: row.paymentMethod || "Payment Gateway",
        amount: row.expectedAmount,
        paymentStatus: getPaymentStatusBadgeCopy(
          row.paymentStatus,
          isId,
          row.paymentStatusLabel
        ).label,
        date: formatDateTime(row.submittedAt || row.createdAt, isId),
      })),
      `riwayat-pembayaran-${workspaceStoreSlug}-${new Date().toISOString().slice(0, 10)}.csv`
    );
  };

  const summary = review.data.summary;
  const counts = review.data.counts;
  const pagination = review.data.pagination || { page: 1, limit: 10, total: 0, totalPages: 1 };

  const currentTab = query.status;

  return (
    <div className="seller2026-payment-history-container">
      {/* Eyebrow Badge */}
      <div className="sph-eyebrow">
        <Sparkles size={13} />
        <span>{isId ? "Transaksi Gateway Terverifikasi" : "Verified Gateway Settlements"}</span>
      </div>

      {/* Breadcrumb */}
      <nav className="sph-breadcrumb" aria-label="Breadcrumb">
        <Link to={`/seller/stores/${workspaceStoreSlug}`}>{isId ? "Toko" : "Store"}</Link>
        <span>/</span>
        <Link to={`/seller/stores/${workspaceStoreSlug}/withdrawals`}>
          {isId ? "Keuangan" : "Finance"}
        </Link>
        <span>/</span>
        <span className="current">{isId ? "Riwayat Pembayaran" : "Payment History"}</span>
      </nav>

      {/* Header */}
      <header className="sph-header">
        <div>
          <h1>{isId ? "Riwayat Pembayaran Masuk" : "Incoming Payments History"}</h1>
          <p>
            {isId
              ? "Catatan transaksi pembayaran pesanan dari pembeli yang terverifikasi otomatis melalui Payment Gateway TP Preneurs (iPaymu, Duitku & Direct Pay)."
              : "Automated payment settlement records from customer orders processed via TP Preneurs Payment Gateways (iPaymu, Duitku & Direct Pay)."}
          </p>
        </div>

        <div className="sph-header-actions" style={{ display: "flex", gap: "8px", alignItems: "center" }}>
          <button
            type="button"
            className="sph-btn-reset"
            onClick={() => review.refetch()}
            disabled={review.isLoading}
            title={isId ? "Segarkan data" : "Refresh data"}
          >
            <RefreshCw size={14} className={review.isLoading ? "animate-spin" : ""} />
            <span>{isId ? "Segarkan" : "Refresh"}</span>
          </button>

          <button
            type="button"
            className="sph-btn-export"
            onClick={exportCsv}
            disabled={(review.data.filteredRows?.length ?? review.data.rows.length) === 0}
            title={isId ? "Unduh laporan CSV seluruh hasil filter" : "Export filtered CSV report"}
          >
            <Download size={15} />
            <span>{isId ? "Ekspor CSV" : "Export CSV"}</span>
          </button>
        </div>
      </header>

      {/* 4-Card Summary Grid */}
      <section className="sph-kpi-grid">
        <article className="sph-kpi-card">
          <div className="sph-kpi-icon-wrap is-blue">
            <Wallet size={22} />
          </div>
          <div className="sph-kpi-body">
            <span className="sph-kpi-label">
              {isId ? "Total Dana Terverifikasi" : "Total Settled Revenue"}
            </span>
            <strong className="sph-kpi-value">{formatMoney(summary.verifiedAmount)}</strong>
            <span className="sph-kpi-sub">
              {isId ? "Akumulasi pembayaran pesanan lunas" : "Gross paid order accumulation"}
            </span>
          </div>
        </article>

        <article className="sph-kpi-card">
          <div className="sph-kpi-icon-wrap is-green">
            <CheckCircle2 size={22} />
          </div>
          <div className="sph-kpi-body">
            <span className="sph-kpi-label">{isId ? "Transaksi Lunas" : "Settled Orders"}</span>
            <strong className="sph-kpi-value">
              {counts.approved} {isId ? "Pesanan" : "Orders"}
            </strong>
            <span className="sph-kpi-sub">
              {isId ? "Terverifikasi otomatis gateway" : "Automated gateway settlement"}
            </span>
          </div>
        </article>

        <article className="sph-kpi-card">
          <div className="sph-kpi-icon-wrap is-orange">
            <Clock3 size={22} />
          </div>
          <div className="sph-kpi-body">
            <span className="sph-kpi-label">
              {isId ? "Menunggu Pembayaran" : "Pending Settlement"}
            </span>
            <strong className="sph-kpi-value">
              {counts.awaiting} {isId ? "Pesanan" : "Orders"}
            </strong>
            <span className="sph-kpi-sub">
              {isId ? "Menunggu pelunasan pembeli" : "Awaiting customer payment"}
            </span>
          </div>
        </article>

        <article className="sph-kpi-card">
          <div className="sph-kpi-icon-wrap is-blue">
            <CreditCard size={22} />
          </div>
          <div className="sph-kpi-body">
            <span className="sph-kpi-label">{isId ? "Gateway Pembayaran" : "Payment Rail"}</span>
            <strong className="sph-kpi-value">{isId ? "Multi-Gateway" : "Multi-Gateway"}</strong>
            <span className="sph-kpi-sub">
              {isId ? "iPaymu, Duitku & Direct Pay" : "iPaymu, Duitku & Direct Pay"}
            </span>
          </div>
        </article>
      </section>

      {/* Main Table Card */}
      <section className="sph-table-card">
        {/* Status Tabs */}
        <div className="sph-tabs-bar">
          <button
            type="button"
            className={`sph-tab-btn ${currentTab === "all" ? "is-active" : ""}`}
            onClick={() => changeQuery({ status: "all" })}
          >
            <span>{isId ? "Semua Transaksi" : "All Payments"}</span>
            <span className="sph-tab-count">{counts.all}</span>
          </button>
          <button
            type="button"
            className={`sph-tab-btn ${currentTab === "approved" ? "is-active" : ""}`}
            onClick={() => changeQuery({ status: "approved" })}
          >
            <span>{isId ? "Lunas" : "Settled"}</span>
            <span className="sph-tab-count">{counts.approved}</span>
          </button>
          <button
            type="button"
            className={`sph-tab-btn ${currentTab === "awaiting" ? "is-active" : ""}`}
            onClick={() => changeQuery({ status: "awaiting" })}
          >
            <span>{isId ? "Menunggu" : "Pending"}</span>
            <span className="sph-tab-count">{counts.awaiting}</span>
          </button>
          <button
            type="button"
            className={`sph-tab-btn ${currentTab === "rejected" ? "is-active" : ""}`}
            onClick={() => changeQuery({ status: "rejected" })}
          >
            <span>{isId ? "Batal / Kadaluwarsa" : "Cancelled / Expired"}</span>
            <span className="sph-tab-count">{counts.rejected}</span>
          </button>
        </div>

        {/* Toolbar */}
        <div className="sph-toolbar">
          <div className="sph-search-box">
            <Search size={15} className="sph-search-icon" />
            <input
              type="text"
              className="sph-search-input"
              placeholder={isId ? "Cari nomor invoice, nama pembeli..." : "Search invoice, buyer name..."}
              value={query.search}
              onChange={(e) => changeQuery({ search: e.target.value })}
            />
          </div>

          <div>
            <button
              type="button"
              className="sph-btn-reset"
              onClick={resetFilters}
              title={isId ? "Atur ulang filter" : "Reset filters"}
            >
              <RotateCcw size={14} />
              <span>{isId ? "Atur Ulang" : "Reset"}</span>
            </button>
          </div>
        </div>

        {/* Table Content, Loading, Error, or Empty State */}
        {review.isLoading ? (
          <div className="sph-empty-state">
            <div className="sph-empty-icon">
              <RefreshCw size={24} className="animate-spin" />
            </div>
            <h2 className="sph-empty-title">
              {isId ? "Memuat Riwayat Pembayaran..." : "Loading Payment History..."}
            </h2>
            <p className="sph-empty-text">
              {isId
                ? "Sedang menyinkronkan data transaksi terbaru dari server."
                : "Synchronizing the latest payment transactions from the server."}
            </p>
          </div>
        ) : review.isError ? (
          <div className="sph-empty-state">
            <div className="sph-empty-icon" style={{ color: "#ef4444" }}>
              <AlertTriangle size={26} />
            </div>
            <h2 className="sph-empty-title">
              {isId ? "Gagal Memuat Riwayat Pembayaran" : "Failed to Load Payment History"}
            </h2>
            <p className="sph-empty-text">
              {review.error?.message ||
                (isId
                  ? "Terjadi gangguan saat mengambil data pembayaran. Silakan coba lagi."
                  : "Something went wrong while fetching payment records. Please try again.")}
            </p>
            <button
              type="button"
              className="sph-btn-reset"
              onClick={() => review.refetch()}
              style={{ padding: "8px 16px" }}
            >
              <RefreshCw size={14} />
              <span>{isId ? "Coba Lagi" : "Retry"}</span>
            </button>
          </div>
        ) : review.data.rows.length === 0 ? (
          <div className="sph-empty-state">
            <div className="sph-empty-icon">
              <CreditCard size={28} />
            </div>
            <h2 className="sph-empty-title">
              {isId ? "Belum Ada Riwayat Pembayaran Masuk" : "No Incoming Payments Found"}
            </h2>
            <p className="sph-empty-text">
              {isId
                ? "Transaksi pembayaran dari pembeli via gateway akan otomatis tercatat dan muncul di sini begitu pesanan dibuat atau dilunasi."
                : "Payment transactions from buyers will appear here automatically once orders are placed or settled."}
            </p>
            {(query.search || currentTab !== "all") && (
              <button
                type="button"
                className="sph-btn-reset"
                onClick={resetFilters}
                style={{ padding: "8px 16px" }}
              >
                <span>{isId ? "Hapus Filter Pencarian" : "Clear Filters"}</span>
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="sph-table-wrap">
              <table className="sph-table">
                <thead>
                  <tr>
                    <th style={{ width: "24%" }}>{isId ? "No. Pesanan" : "Order / Invoice"}</th>
                    <th style={{ width: "22%" }}>{isId ? "Pelanggan" : "Customer"}</th>
                    <th style={{ width: "22%" }}>{isId ? "Metode Pembayaran" : "Payment Method"}</th>
                    <th style={{ width: "16%" }}>{isId ? "Status Pembayaran" : "Payment Status"}</th>
                    <th style={{ width: "16%", textAlign: "right" }}>
                      {isId ? "Jumlah & Aksi" : "Amount & Action"}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {review.data.rows.map((row) => {
                    const statusBadge = getPaymentStatusBadgeCopy(
                      row.paymentStatus,
                      isId,
                      row.paymentStatusLabel
                    );

                    return (
                      <tr key={`suborder-${row.suborderId}`}>
                        {/* Order Identity */}
                        <td>
                          <Link
                            to={workspaceRoutes.orderDetail(row.suborderId)}
                            className="sph-order-link"
                            title={isId ? "Buka detail pesanan" : "View order details"}
                          >
                            {row.orderNumber || row.suborderNumber}
                          </Link>
                          <div className="sph-order-date">
                            {formatDateTime(row.submittedAt || row.createdAt, isId)}
                          </div>
                        </td>

                        {/* Customer */}
                        <td>
                          <div className="sph-buyer-name">{row.buyerName}</div>
                          <div className="sph-buyer-meta">
                            {row.buyer?.phone || row.buyerEmail || "-"}
                          </div>
                        </td>

                        {/* Payment Method */}
                        <td>
                          <span className="sph-method-badge">
                            <CreditCard size={13} style={{ color: "var(--sph-muted)" }} />
                            <span>{row.paymentMethod || "Payment Gateway"}</span>
                          </span>
                        </td>

                        {/* Status */}
                        <td>
                          <span className={`sph-status-badge ${statusBadge.className}`}>
                            <span className="sph-status-dot" />
                            <span>{statusBadge.label}</span>
                          </span>
                        </td>

                        {/* Amount & Action Button */}
                        <td style={{ textAlign: "right" }}>
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "flex-end",
                              gap: "10px",
                            }}
                          >
                            <strong style={{ fontSize: "14px", fontWeight: 700 }}>
                              {formatMoney(row.expectedAmount)}
                            </strong>
                            <Link
                              to={workspaceRoutes.orderDetail(row.suborderId)}
                              className="sph-btn-detail"
                              title={isId ? "Lihat Detail Pesanan" : "View Order Detail"}
                            >
                              <ArrowRight size={15} />
                            </Link>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {pagination.totalPages > 1 && (
              <div
                className="sph-pagination"
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "14px 18px",
                  borderTop: "1px solid var(--sph-border, rgba(255,255,255,0.08))",
                  gap: "12px",
                  flexWrap: "wrap",
                }}
              >
                <span style={{ fontSize: "13px", color: "var(--sph-muted, #94a3b8)" }}>
                  {isId
                    ? `Menampilkan halaman ${pagination.page} dari ${pagination.totalPages} (${pagination.total} transaksi)`
                    : `Showing page ${pagination.page} of ${pagination.totalPages} (${pagination.total} transactions)`}
                </span>
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <button
                    type="button"
                    className="sph-btn-reset"
                    disabled={pagination.page <= 1}
                    onClick={() => changeQuery({ page: pagination.page - 1 })}
                  >
                    <ChevronLeft size={14} />
                    <span>{isId ? "Sebelumnya" : "Previous"}</span>
                  </button>
                  <button
                    type="button"
                    className="sph-btn-reset"
                    disabled={pagination.page >= pagination.totalPages}
                    onClick={() => changeQuery({ page: pagination.page + 1 })}
                  >
                    <span>{isId ? "Berikutnya" : "Next"}</span>
                    <ChevronRight size={14} />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
