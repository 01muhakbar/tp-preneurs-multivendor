import React, { useState, useEffect, useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import {
  Scale,
  RefreshCw,
  Search,
  AlertTriangle,
  Clock,
  CheckCircle2,
  Truck,
  RotateCcw,
  HelpCircle,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  MessageCircle,
  Check,
  X,
  FileText,
  Eye,
} from "lucide-react";
import { fetchAdminDisputesQueue, decideAdminReturnDispute } from "../../api/adminOrders.ts";
import {
  SlaCountdownBadge,
  ReturnActionModalShell,
  ReturnEvidenceGallery,
} from "../../components/Orders/ReturnDisputeSection.jsx";
import { formatCurrency } from "../../utils/format.js";
import "./AdminPaymentAuditPage.css";
import "../../components/Orders/return-dispute-2026.css";

const TAB_CONFIG = [
  { key: "all", labelId: "Semua", labelEn: "All" },
  { key: "dispute", labelId: "Sengketa Aktif", labelEn: "Active Disputes" },
  { key: "requested", labelId: "Menunggu Toko", labelEn: "Awaiting Seller" },
  { key: "shipping", labelId: "Pengiriman Balik", labelEn: "Return Shipping" },
  { key: "need_info", labelId: "Butuh Bukti Tambahan", labelEn: "Need More Info" },
  { key: "completed", labelId: "Selesai / Ditutup", labelEn: "Resolved / Closed" },
];

export default function AdminDisputeCenterPage() {
  const { i18n } = useTranslation("admin");
  const qc = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const currentTab = searchParams.get("tab") || "all";
  const searchKeyword = searchParams.get("q") || "";
  const pageParam = Math.max(1, Number(searchParams.get("page")) || 1);

  const [searchInput, setSearchInput] = useState(searchKeyword);

  // Quick Arbitration Modal state
  const [activeModalItem, setActiveModalItem] = useState(null);
  const [decisionType, setDecisionType] = useState("REFUND_BUYER");
  const [decisionNotes, setDecisionNotes] = useState("");
  const [approvedRefundAmount, setApprovedRefundAmount] = useState("");
  const [infoTarget, setInfoTarget] = useState("BUYER");
  const [infoNote, setInfoNote] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [actionError, setActionError] = useState("");
  const [actionSuccess, setActionSuccess] = useState("");
  const [previewEvidence, setPreviewEvidence] = useState(null);

  const isIndo = (() => {
    const lang = (i18n.language || "").toLowerCase();
    if (lang.startsWith("id")) return true;
    if (typeof window !== "undefined") {
      try {
        const stored = JSON.parse(window.localStorage.getItem("adminLanguage") || "null");
        if (
          stored?.isoCode?.toLowerCase()?.startsWith("id") ||
          stored?.name?.toLowerCase()?.includes("indonesia")
        ) {
          return true;
        }
      } catch {}
    }
    return false;
  })();

  const { data, isLoading, isError, refetch, isFetching } = useQuery({
    queryKey: ["admin-disputes-queue", currentTab, searchKeyword, pageParam],
    queryFn: () =>
      fetchAdminDisputesQueue({
        tab: currentTab,
        search: searchKeyword,
        page: pageParam,
        limit: 15,
      }),
    keepPreviousData: true,
  });

  const queueData = data?.data || {};
  const items = queueData.items || [];
  const pagination = queueData.pagination || { total: 0, page: 1, limit: 15, pages: 1 };
  const counts = queueData.counts || {
    dispute: 0,
    requested: 0,
    shipping: 0,
    completed: 0,
    total: 0,
  };

  const handleTabChange = (tabKey) => {
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set("tab", tabKey);
    nextParams.set("page", "1");
    setSearchParams(nextParams);
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const nextParams = new URLSearchParams(searchParams);
    if (searchInput.trim()) {
      nextParams.set("q", searchInput.trim());
    } else {
      nextParams.delete("q");
    }
    nextParams.set("page", "1");
    setSearchParams(nextParams);
  };

  const handleResetSearch = () => {
    setSearchInput("");
    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete("q");
    nextParams.set("page", "1");
    setSearchParams(nextParams);
  };

  const handlePageChange = (newPage) => {
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set("page", String(newPage));
    setSearchParams(nextParams);
  };

  const handleOpenArbitration = (item, type = "REFUND_BUYER") => {
    setActiveModalItem(item);
    setDecisionType(type);
    setDecisionNotes("");
    setApprovedRefundAmount(
      type === "PARTIAL_REFUND" && item?.returnRequestedAmount
        ? String(item.returnRequestedAmount)
        : ""
    );
    setInfoTarget("BUYER");
    setInfoNote("");
    setActionError("");
    setActionSuccess("");
  };

  const handleSubmitArbitration = async () => {
    if (!activeModalItem) return;

    if (decisionType === "PARTIAL_REFUND") {
      const parsed = Number(approvedRefundAmount);
      const maxTotal = Number(activeModalItem.totalAmount || 0);
      if (!Number.isFinite(parsed) || parsed <= 0 || parsed > maxTotal) {
        setActionError(
          isIndo
            ? `Nominal refund parsial harus valid (antara Rp 1 hingga Rp ${maxTotal.toLocaleString("id-ID")}).`
            : "Please enter a valid partial refund amount."
        );
        return;
      }
    }

    const noteToValidate =
      decisionType === "NEED_MORE_INFO"
        ? infoNote.trim() || decisionNotes.trim()
        : decisionNotes.trim();

    if (noteToValidate.length < 5) {
      setActionError(
        isIndo
          ? "Catatan pertimbangan / instruksi mediasi wajib diisi minimal 5 karakter."
          : "Arbitration reasoning must be at least 5 characters."
      );
      return;
    }

    try {
      setIsSubmitting(true);
      setActionError("");
      await decideAdminReturnDispute(activeModalItem.orderId, activeModalItem.suborderId, {
        decision: decisionType,
        adminNotes: decisionNotes.trim() || infoNote.trim(),
        approvedRefundAmount:
          decisionType === "PARTIAL_REFUND" ? Number(approvedRefundAmount) : undefined,
        infoTarget: decisionType === "NEED_MORE_INFO" ? infoTarget : undefined,
        infoNote:
          decisionType === "NEED_MORE_INFO" ? infoNote.trim() || decisionNotes.trim() : undefined,
      });

      setActionSuccess(isIndo ? "Putusan sengketa berhasil dieksekusi!" : "Dispute decision executed successfully!");
      qc.invalidateQueries(["admin-disputes-queue"]);
      setTimeout(() => {
        setActiveModalItem(null);
        refetch();
      }, 1000);
    } catch (err) {
      setActionError(
        err?.response?.data?.message || err?.message || (isIndo ? "Gagal memproses putusan admin." : "Failed to execute decision.")
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="tp-payment-audit-page">
      {/* Page Header */}
      <div className="tp-payment-audit-header">
        <div className="tp-payment-audit-header__titles">
          <div className="tp-payment-audit-eyebrow">
            <span>{isIndo ? "TOKO ONLINE" : "ONLINE STORE"}</span>
          </div>
          <div className="tp-payment-audit-title-row">
            <h1>{isIndo ? "Pusat Sengketa Retur" : "Return Dispute Center"}</h1>
            <span className="tp-payment-audit-count-badge">
              {pagination.total} {isIndo ? "kasus" : "cases"}
            </span>
          </div>
          <p className="tp-payment-audit-subtitle">
            {isIndo
              ? "Kelola mediasi komplain dan sengketa retur ala Shopee. Pantau SLA timer otomatis, komparasi bukti kedua pihak, dan eksekusi pelepasan dana penengah platform."
              : "Arbitrate return disputes, monitor automated SLA timers, compare buyer & seller unboxing proofs, and execute escrow split resolutions."}
          </p>
        </div>

        <div className="tp-payment-audit-header__actions">
          <button
            type="button"
            className="tp-dispute-btn tp-dispute-btn--navy-outline"
            onClick={() => refetch()}
            disabled={isFetching}
          >
            <RefreshCw size={15} className={isFetching ? "tp-spin" : ""} />
            <span>{isIndo ? "Muat Ulang" : "Refresh"}</span>
          </button>
        </div>
      </div>

      {/* KPI Cards Row */}
      <div className="tp-payment-audit-kpis">
        <div className="tp-payment-audit-kpi-card is-flagged">
          <div className="tp-payment-audit-kpi-icon">
            <AlertTriangle size={20} />
          </div>
          <div className="tp-payment-audit-kpi-data">
            <span className="tp-payment-audit-kpi-val">{counts.dispute || 0}</span>
            <span className="tp-payment-audit-kpi-label">
              {isIndo ? "Perlu Mediasi Admin" : "Active Disputes"}
            </span>
            <span className="tp-payment-audit-kpi-sub">
              {isIndo ? "Menunggu putusan penengah platform" : "Escalated for admin resolution"}
            </span>
          </div>
        </div>

        <div className="tp-payment-audit-kpi-card is-proof">
          <div className="tp-payment-audit-kpi-icon">
            <Clock size={20} />
          </div>
          <div className="tp-payment-audit-kpi-data">
            <span className="tp-payment-audit-kpi-val">{counts.requested || 0}</span>
            <span className="tp-payment-audit-kpi-label">
              {isIndo ? "Menunggu Toko (SLA 2x24 Jam)" : "Awaiting Seller Response"}
            </span>
            <span className="tp-payment-audit-kpi-sub">
              {isIndo ? "Pengajuan baru atau tawaran refund" : "New requests under response SLA"}
            </span>
          </div>
        </div>

        <div className="tp-payment-audit-kpi-card is-paid">
          <div className="tp-payment-audit-kpi-icon">
            <Truck size={20} />
          </div>
          <div className="tp-payment-audit-kpi-data">
            <span className="tp-payment-audit-kpi-val">{counts.shipping || 0}</span>
            <span className="tp-payment-audit-kpi-label">
              {isIndo ? "Pengiriman & Cek Fisik" : "Return Shipping & Inspection"}
            </span>
            <span className="tp-payment-audit-kpi-sub">
              {isIndo ? "Dalam resi retur / pemeriksaan toko" : "In transit or under physical check"}
            </span>
          </div>
        </div>

        <div className="tp-payment-audit-kpi-card is-mismatch">
          <div className="tp-payment-audit-kpi-icon">
            <CheckCircle2 size={20} />
          </div>
          <div className="tp-payment-audit-kpi-data">
            <span className="tp-payment-audit-kpi-val">{counts.completed || 0}</span>
            <span className="tp-payment-audit-kpi-label">
              {isIndo ? "Selesai / Diputus" : "Resolved / Closed"}
            </span>
            <span className="tp-payment-audit-kpi-sub">
              {isIndo ? "Dana telah dieksekusi tuntas" : "Escrow funds executed to parties"}
            </span>
          </div>
        </div>
      </div>

      {/* Priority Queue Tabs */}
      <div className="tp-payment-audit-queue-section">
        <div className="tp-payment-audit-queue-header">
          <div className="tp-payment-audit-tabs">
            {TAB_CONFIG.map((t) => (
              <button
                key={t.key}
                type="button"
                className={`tp-payment-audit-tab ${currentTab === t.key ? "is-active" : ""}`}
                onClick={() => handleTabChange(t.key)}
              >
                <span>{isIndo ? t.labelId : t.labelEn}</span>
              </button>
            ))}
          </div>

          <form onSubmit={handleSearchSubmit} className="tp-payment-audit-search-form">
            <div className="tp-payment-audit-search-input-wrap">
              <Search size={16} className="tp-payment-audit-search-icon" />
              <input
                type="text"
                className="tp-payment-audit-search-input"
                placeholder={isIndo ? "Cari TP-..., nama toko, atau pembeli..." : "Search TP-..., store or buyer..."}
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
              />
              {searchInput && (
                <button
                  type="button"
                  className="tp-payment-audit-search-clear"
                  onClick={handleResetSearch}
                >
                  <X size={14} />
                </button>
              )}
            </div>
            <button type="submit" className="tp-dispute-btn tp-dispute-btn--navy">
              {isIndo ? "Cari" : "Search"}
            </button>
          </form>
        </div>

        {/* Disputes Queue Table */}
        <div className="tp-payment-audit-table-wrap">
          {isLoading ? (
            <div style={{ padding: "40px", textAlign: "center", color: "#64748b" }}>
              <RefreshCw size={24} className="tp-spin" style={{ margin: "0 auto 8px" }} />
              <p>{isIndo ? "Memuat antrean sengketa retur..." : "Loading dispute queue..."}</p>
            </div>
          ) : isError ? (
            <div style={{ padding: "40px", textAlign: "center", color: "#ef4444" }}>
              <AlertTriangle size={24} style={{ margin: "0 auto 8px" }} />
              <p>{isIndo ? "Gagal memuat antrean sengketa." : "Failed to load disputes queue."}</p>
              <button
                type="button"
                className="tp-dispute-btn tp-dispute-btn--navy-outline"
                style={{ marginTop: "12px" }}
                onClick={() => refetch()}
              >
                {isIndo ? "Coba Lagi" : "Retry"}
              </button>
            </div>
          ) : items.length === 0 ? (
            <div style={{ padding: "50px", textAlign: "center", color: "#64748b" }}>
              <Scale size={32} style={{ margin: "0 auto 12px", opacity: 0.5 }} />
              <h3 style={{ fontSize: "1.05rem", fontWeight: 600, color: "inherit", marginBottom: "4px" }}>
                {isIndo ? "Tidak ada sengketa retur pada tab ini" : "No dispute cases found in this tab"}
              </h3>
              <p style={{ fontSize: "0.85rem" }}>
                {isIndo
                  ? "Semua pesanan retur berjalan lancar atau belum ada komplain yang memenuhi kriteria filter."
                  : "All return workflows are on schedule or no cases match current filter."}
              </p>
            </div>
          ) : (
            <table className="tp-payment-audit-table">
              <thead>
                <tr>
                  <th>{isIndo ? "Pesanan & Pembeli" : "Order & Buyer"}</th>
                  <th>{isIndo ? "Toko / Vendor" : "Store"}</th>
                  <th>{isIndo ? "Klaim & Nominal" : "Claim & Amount"}</th>
                  <th>{isIndo ? "Status Retur & SLA" : "Status & SLA"}</th>
                  <th>{isIndo ? "Bukti" : "Evidence"}</th>
                  <th style={{ textAlign: "right" }}>{isIndo ? "Aksi Mediasi" : "Action"}</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => {
                  const statusUpper = String(item.returnStatus || "").toUpperCase();
                  const canArbitrate = [
                    "RETURN_DISPUTED",
                    "RETURN_REQUESTED",
                    "SELLER_OFFERED_PARTIAL",
                    "WAITING_RETURN_SHIPPING",
                    "RETURN_IN_TRANSIT",
                    "NEED_MORE_INFO",
                  ].includes(statusUpper);

                  const buyerEv = Array.isArray(item.returnBuyerEvidence) ? item.returnBuyerEvidence : [];
                  const sellerEv = Array.isArray(item.returnSellerEvidence) ? item.returnSellerEvidence : [];

                  return (
                    <tr key={item.suborderId}>
                      {/* Order & Buyer */}
                      <td>
                        <div style={{ display: "flex", flexDirection: "column", gap: "3px" }}>
                          <Link
                            to={`/admin/orders/${item.invoiceNo}`}
                            style={{
                              fontWeight: 700,
                              color: "#034c85",
                              textDecoration: "none",
                              fontSize: "0.92rem",
                            }}
                          >
                            {item.invoiceNo}
                          </Link>
                          <span style={{ fontSize: "0.82rem", fontWeight: 600 }}>
                            {item.customerName}
                          </span>
                          {item.customerPhone && (
                            <span style={{ fontSize: "0.75rem", color: "#64748b" }}>
                              {item.customerPhone}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Store */}
                      <td>
                        <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                          <span style={{ fontWeight: 600, fontSize: "0.88rem" }}>
                            {item.storeName || "Toko"}
                          </span>
                          <span style={{ fontSize: "0.75rem", color: "#64748b" }}>
                            {item.suborderNumber}
                          </span>
                        </div>
                      </td>

                      {/* Claim & Amount */}
                      <td>
                        <div style={{ display: "flex", flexDirection: "column", gap: "3px" }}>
                          <span
                            style={{
                              fontSize: "0.75rem",
                              fontWeight: 700,
                              color: item.returnSolutionType === "REFUND_ONLY" ? "#0284c7" : "#fe6f05",
                            }}
                          >
                            {item.returnSolutionType === "REFUND_ONLY"
                              ? isIndo
                                ? "Pengembalian Dana Saja"
                                : "Refund Only"
                              : isIndo
                              ? "Kembalikan Barang & Dana"
                              : "Return & Refund"}
                          </span>
                          <span style={{ fontWeight: 700, fontSize: "0.9rem", color: "#034c85" }}>
                            {formatCurrency(item.returnRequestedAmount || item.totalAmount || 0)}
                          </span>
                          <span style={{ fontSize: "0.75rem", color: "#64748b" }}>
                            {isIndo ? "Total:" : "Total:"} {formatCurrency(item.totalAmount || 0)}
                          </span>
                        </div>
                      </td>

                      {/* Status & SLA Badge */}
                      <td>
                        <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                          <span
                            className={`tp-dispute-badge ${
                              statusUpper === "RETURN_DISPUTED"
                                ? "tp-dispute-badge--red"
                                : statusUpper === "RETURN_REQUESTED" || statusUpper === "SELLER_OFFERED_PARTIAL"
                                ? "tp-dispute-badge--yellow"
                                : statusUpper === "NEED_MORE_INFO"
                                ? "tp-dispute-badge--blue"
                                : statusUpper === "REFUNDED" || statusUpper === "PARTIAL_REFUNDED"
                                ? "tp-dispute-badge--green"
                                : "tp-dispute-badge--slate"
                            }`}
                          >
                            {statusUpper}
                          </span>

                          {item.returnSlaDeadline && canArbitrate && (
                            <SlaCountdownBadge
                              deadline={item.returnSlaDeadline}
                              stage={item.returnSlaStage}
                              isIndo={isIndo}
                            />
                          )}
                        </div>
                      </td>

                      {/* Evidence Thumbnails */}
                      <td>
                        <div style={{ display: "flex", gap: "4px", alignItems: "center" }}>
                          {buyerEv.length > 0 && (
                            <button
                              type="button"
                              onClick={() =>
                                setPreviewEvidence({
                                  type: "BUYER",
                                  urls: buyerEv,
                                  title: isIndo ? "Bukti Unboxing Pembeli" : "Buyer Proof",
                                })
                              }
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "4px",
                                padding: "4px 8px",
                                borderRadius: "6px",
                                border: "1px solid #cbd5e1",
                                background: "#f8fafc",
                                fontSize: "0.75rem",
                                fontWeight: 600,
                                cursor: "pointer",
                              }}
                              title={isIndo ? "Lihat bukti pembeli" : "View buyer proof"}
                            >
                              <Eye size={12} />
                              <span>{buyerEv.length} {isIndo ? "Foto" : "Img"}</span>
                            </button>
                          )}

                          {sellerEv.length > 0 && (
                            <button
                              type="button"
                              onClick={() =>
                                setPreviewEvidence({
                                  type: "SELLER",
                                  urls: sellerEv,
                                  title: isIndo ? "Bukti Sanggahan Toko" : "Seller Proof",
                                })
                              }
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "4px",
                                padding: "4px 8px",
                                borderRadius: "6px",
                                border: "1px solid #fed7aa",
                                background: "#fff7ed",
                                color: "#c2410c",
                                fontSize: "0.75rem",
                                fontWeight: 600,
                                cursor: "pointer",
                              }}
                              title={isIndo ? "Lihat bukti toko" : "View seller proof"}
                            >
                              <Eye size={12} />
                              <span>{sellerEv.length} {isIndo ? "Toko" : "Store"}</span>
                            </button>
                          )}

                          {buyerEv.length === 0 && sellerEv.length === 0 && (
                            <span style={{ fontSize: "0.75rem", color: "#94a3b8" }}>
                              {isIndo ? "Tidak ada" : "None"}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Action buttons */}
                      <td style={{ textAlign: "right" }}>
                        <div
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "6px",
                            justifyContent: "flex-end",
                          }}
                        >
                          <Link
                            to={`/admin/orders/${item.invoiceNo}`}
                            className="tp-dispute-btn tp-dispute-btn--navy-outline"
                            style={{ padding: "4px 10px", fontSize: "0.78rem" }}
                            title={isIndo ? "Buka Halaman Rincian Pesanan" : "Open Order Details"}
                          >
                            <ExternalLink size={13} />
                            <span>{isIndo ? "Detail" : "Detail"}</span>
                          </Link>

                          {canArbitrate && (
                            <button
                              type="button"
                              className="tp-dispute-btn tp-dispute-btn--orange"
                              style={{ padding: "4px 10px", fontSize: "0.78rem" }}
                              onClick={() => handleOpenArbitration(item, "REFUND_BUYER")}
                              title={isIndo ? "Buka Putusan Mediasi Admin" : "Arbitrate Dispute"}
                            >
                              <Scale size={13} />
                              <span>{isIndo ? "Mediasi" : "Mediate"}</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Pagination Bar */}
        {pagination.pages > 1 && (
          <div className="tp-payment-audit-pagination">
            <span className="tp-payment-audit-pagination-info">
              {isIndo
                ? `Halaman ${pagination.page} dari ${pagination.pages} (${pagination.total} kasus)`
                : `Page ${pagination.page} of ${pagination.pages} (${pagination.total} cases)`}
            </span>
            <div className="tp-payment-audit-pagination-btns">
              <button
                type="button"
                className="tp-dispute-btn tp-dispute-btn--navy-outline"
                disabled={pagination.page <= 1}
                onClick={() => handlePageChange(pagination.page - 1)}
              >
                <ChevronLeft size={16} />
              </button>
              <button
                type="button"
                className="tp-dispute-btn tp-dispute-btn--navy-outline"
                disabled={pagination.page >= pagination.pages}
                onClick={() => handlePageChange(pagination.page + 1)}
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Quick Arbitration Modal */}
      {activeModalItem && (
        <ReturnActionModalShell
          open={Boolean(activeModalItem)}
          onClose={() => setActiveModalItem(null)}
          closeLabel={isIndo ? "Tutup modal" : "Close modal"}
          icon={<Scale size={20} style={{ color: "#034c85", flexShrink: 0 }} />}
          title={
            isIndo
              ? `Mediasi Putusan Admin: ${activeModalItem.invoiceNo}`
              : `Admin Arbitration: ${activeModalItem.invoiceNo}`
          }
          footer={
            <>
              <button
                type="button"
                className="tp-dispute-btn tp-dispute-btn--navy-outline"
                onClick={() => setActiveModalItem(null)}
                disabled={isSubmitting}
              >
                {isIndo ? "Batal" : "Cancel"}
              </button>
              <button
                type="button"
                className={`tp-dispute-btn ${
                  decisionType === "REFUND_BUYER"
                    ? "tp-dispute-btn--green"
                    : decisionType === "PARTIAL_REFUND"
                    ? "tp-dispute-btn--orange"
                    : decisionType === "NEED_MORE_INFO"
                    ? "tp-dispute-btn--navy"
                    : "tp-dispute-btn--danger"
                }`}
                onClick={handleSubmitArbitration}
                disabled={
                  isSubmitting ||
                  (decisionType !== "NEED_MORE_INFO" && decisionNotes.trim().length < 5) ||
                  (decisionType === "NEED_MORE_INFO" &&
                    (infoNote.trim() || decisionNotes.trim()).length < 5) ||
                  (decisionType === "PARTIAL_REFUND" &&
                    (!Number(approvedRefundAmount) || Number(approvedRefundAmount) <= 0))
                }
              >
                {isSubmitting
                  ? isIndo
                    ? "Menyimpan Putusan..."
                    : "Executing..."
                  : isIndo
                  ? "Eksekusi Putusan"
                  : "Execute Decision"}
              </button>
            </>
          }
        >
          {/* Dispute Context Summary */}
          <div className="tp-dispute-summary is-navy">
            <div>
              <strong>{isIndo ? "Toko:" : "Store:"}</strong> {activeModalItem.storeName} ({activeModalItem.suborderNumber})
            </div>
            <div>
              <strong>{isIndo ? "Pembeli:" : "Buyer:"}</strong> {activeModalItem.customerName} |{" "}
              <strong>{isIndo ? "Total Order:" : "Total:"}</strong> {formatCurrency(activeModalItem.totalAmount || 0)} |{" "}
              <strong>{isIndo ? "Diminta:" : "Requested:"}</strong> {formatCurrency(activeModalItem.returnRequestedAmount || activeModalItem.totalAmount || 0)}
            </div>
          </div>

          {actionSuccess && <div className="tp-dispute-summary is-green">{actionSuccess}</div>}
          {actionError && <div className="tp-dispute-summary is-red">{actionError}</div>}

          {/* Decision Type Selector (Tabs) */}
          <div style={{ marginBottom: "1rem" }}>
            <label className="tp-dispute-modal__label">
              {isIndo ? "Pilih Bentuk Putusan Mediasi *" : "Select Arbitration Decision *"}
            </label>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
              <button
                type="button"
                className={`tp-dispute-btn ${
                  decisionType === "REFUND_BUYER"
                    ? "tp-dispute-btn--green"
                    : "tp-dispute-btn--navy-outline"
                }`}
                style={{ fontSize: "0.8rem", padding: "8px" }}
                onClick={() => setDecisionType("REFUND_BUYER")}
              >
                <Check size={14} />
                <span>{isIndo ? "Setujui Refund Penuh" : "Full Refund"}</span>
              </button>

              <button
                type="button"
                className={`tp-dispute-btn ${
                  decisionType === "PARTIAL_REFUND"
                    ? "tp-dispute-btn--orange"
                    : "tp-dispute-btn--navy-outline"
                }`}
                style={{ fontSize: "0.8rem", padding: "8px" }}
                onClick={() => setDecisionType("PARTIAL_REFUND")}
              >
                <RotateCcw size={14} />
                <span>{isIndo ? "Refund Sebagian (Split)" : "Partial Split"}</span>
              </button>

              <button
                type="button"
                className={`tp-dispute-btn ${
                  decisionType === "RELEASE_TO_SELLER"
                    ? "tp-dispute-btn--danger"
                    : "tp-dispute-btn--navy-outline"
                }`}
                style={{ fontSize: "0.8rem", padding: "8px" }}
                onClick={() => setDecisionType("RELEASE_TO_SELLER")}
              >
                <X size={14} />
                <span>{isIndo ? "Tolak & Lepas ke Toko" : "Release to Seller"}</span>
              </button>

              <button
                type="button"
                className={`tp-dispute-btn ${
                  decisionType === "NEED_MORE_INFO"
                    ? "tp-dispute-btn--navy"
                    : "tp-dispute-btn--navy-outline"
                }`}
                style={{ fontSize: "0.8rem", padding: "8px" }}
                onClick={() => setDecisionType("NEED_MORE_INFO")}
              >
                <HelpCircle size={14} />
                <span>{isIndo ? "Minta Bukti Tambahan" : "Need More Info"}</span>
              </button>
            </div>
          </div>

          {/* Partial Refund Amount Input */}
          {decisionType === "PARTIAL_REFUND" && (
            <div style={{ marginBottom: "1rem" }}>
              <label className="tp-dispute-modal__label" htmlFor="tp-quick-split-amount">
                {isIndo ? "Nominal Refund ke Pembeli (Rp) *" : "Refund Amount to Buyer (Rp) *"}
              </label>
              <input
                id="tp-quick-split-amount"
                type="number"
                min="1"
                max={activeModalItem.totalAmount || undefined}
                className="tp-dispute-input"
                value={approvedRefundAmount}
                onChange={(e) => setApprovedRefundAmount(e.target.value)}
                placeholder="Contoh: 15000"
              />
              <div style={{ display: "flex", justifyContent: "space-between", marginTop: "4px", fontSize: "0.78rem" }}>
                <span style={{ color: "#64748b" }}>
                  {isIndo ? "Maksimal:" : "Max:"} {formatCurrency(activeModalItem.totalAmount || 0)}
                </span>
                {Number(approvedRefundAmount) > 0 && (
                  <span style={{ color: "#16a34a", fontWeight: 600 }}>
                    {isIndo ? "Sisa ke Toko:" : "Store Balance:"}{" "}
                    {formatCurrency(Math.max(0, (activeModalItem.totalAmount || 0) - Number(approvedRefundAmount)))}
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Need More Info Target Selector */}
          {decisionType === "NEED_MORE_INFO" && (
            <div style={{ marginBottom: "1rem" }}>
              <label className="tp-dispute-modal__label" htmlFor="tp-quick-info-target">
                {isIndo ? "Target Permintaan Bukti *" : "Request Target *"}
              </label>
              <select
                id="tp-quick-info-target"
                className="tp-dispute-select"
                value={infoTarget}
                onChange={(e) => setInfoTarget(e.target.value)}
              >
                <option value="BUYER">{isIndo ? "Pembeli (Client)" : "Buyer"}</option>
                <option value="SELLER">{isIndo ? "Penjual (Seller)" : "Seller"}</option>
                <option value="BOTH">{isIndo ? "Kedua Pihak (Pembeli & Penjual)" : "Both"}</option>
              </select>
            </div>
          )}

          {/* Notes / Reason Textarea */}
          <div>
            <label className="tp-dispute-modal__label" htmlFor="tp-quick-decision-notes">
              {decisionType === "NEED_MORE_INFO"
                ? isIndo
                  ? "Instruksi Bukti / Klarifikasi yang Dibutuhkan (min. 5 karakter) *"
                  : "Required Clarification Instructions (min 5 chars) *"
                : isIndo
                ? "Catatan Putusan Resmi Admin (min. 5 karakter) *"
                : "Official Admin Arbitration Note (min 5 chars) *"}
            </label>
            <textarea
              id="tp-quick-decision-notes"
              className="tp-dispute-modal__textarea"
              value={decisionType === "NEED_MORE_INFO" ? infoNote || decisionNotes : decisionNotes}
              onChange={(e) => {
                if (decisionType === "NEED_MORE_INFO") {
                  setInfoNote(e.target.value);
                  setDecisionNotes(e.target.value);
                } else {
                  setDecisionNotes(e.target.value);
                }
              }}
              rows={4}
              placeholder={
                decisionType === "NEED_MORE_INFO"
                  ? isIndo
                    ? "Tuliskan rincian foto/video unboxing atau nota yang diminta..."
                    : "Specify required unboxing video or documents..."
                  : isIndo
                  ? "Tuliskan dasar pertimbangan bukti kedua pihak..."
                  : "Summarize mediation considerations..."
              }
            />
          </div>
        </ReturnActionModalShell>
      )}

      {/* Evidence Preview Modal */}
      {previewEvidence && (
        <ReturnActionModalShell
          open={Boolean(previewEvidence)}
          onClose={() => setPreviewEvidence(null)}
          closeLabel={isIndo ? "Tutup" : "Close"}
          title={previewEvidence.title}
          footer={
            <button
              type="button"
              className="tp-dispute-btn tp-dispute-btn--navy-outline"
              onClick={() => setPreviewEvidence(null)}
            >
              {isIndo ? "Tutup" : "Close"}
            </button>
          }
        >
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(120px, 1fr))", gap: "10px" }}>
            {previewEvidence.urls.map((url, i) => (
              <a
                key={i}
                href={url}
                target="_blank"
                rel="noreferrer"
                style={{
                  display: "block",
                  borderRadius: "8px",
                  overflow: "hidden",
                  border: "1px solid #cbd5e1",
                  position: "relative",
                  aspectRatio: "1",
                }}
              >
                <img src={url} alt="bukti" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
              </a>
            ))}
          </div>
        </ReturnActionModalShell>
      )}
    </div>
  );
}
