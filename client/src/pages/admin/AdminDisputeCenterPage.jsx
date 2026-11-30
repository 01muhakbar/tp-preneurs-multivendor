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
  Check,
  X,
  Eye,
  Flag,
  ShieldCheck,
  MessageCircle,
} from "lucide-react";
import { fetchAdminDisputesQueue, decideAdminReturnDispute } from "../../api/adminOrders.ts";
import {
  ReturnActionModalShell,
} from "../../components/Orders/ReturnDisputeSection.jsx";
import { formatCurrency } from "../../utils/format.js";
import "./AdminDisputeCenterPage.css";
import "../../components/Orders/return-dispute-2026.css";

const RETURN_STATUS_CONFIG = {
  NEED_MORE_INFO: {
    labelId: "Butuh Bukti Tambahan",
    labelEn: "Need More Info",
    tone: "blue",
  },
  RETURN_DISPUTED: {
    labelId: "Dalam Mediasi Admin",
    labelEn: "In Admin Mediation",
    tone: "red",
  },
  RETURN_REQUESTED: {
    labelId: "Menunggu Respon Toko",
    labelEn: "Awaiting Seller",
    tone: "amber",
  },
  SELLER_OFFERED_PARTIAL: {
    labelId: "Tawaran Refund Parsial",
    labelEn: "Partial Refund Offered",
    tone: "amber",
  },
  WAITING_RETURN_SHIPPING: {
    labelId: "Menunggu Kirim Barang",
    labelEn: "Waiting Return Shipping",
    tone: "blue",
  },
  RETURN_IN_TRANSIT: {
    labelId: "Barang Dalam Pengiriman",
    labelEn: "Return In Transit",
    tone: "blue",
  },
  REFUNDED: {
    labelId: "Selesai (Dana Kembali)",
    labelEn: "Refunded to Buyer",
    tone: "green",
  },
  PARTIAL_REFUNDED: {
    labelId: "Selesai (Refund Sebagian)",
    labelEn: "Partial Refunded",
    tone: "green",
  },
  RETURN_APPROVED: {
    labelId: "Disetujui Toko",
    labelEn: "Approved by Store",
    tone: "green",
  },
  RETURN_REJECTED: {
    labelId: "Pengajuan Ditolak",
    labelEn: "Rejected & Closed",
    tone: "slate",
  },
};

function formatSuborderPill(suborderNo) {
  if (!suborderNo) return "-";
  if (suborderNo.length > 22 && suborderNo.includes("-")) {
    const parts = suborderNo.split("-");
    const prefix = parts[0] || "SUB";
    const suffix = parts[parts.length - 1] || "";
    const hash = parts.slice(1, -1).join("-");
    if (hash.length > 8) {
      return `${prefix}-${hash.slice(0, 6)}...-${suffix}`;
    }
  }
  return suborderNo;
}

function DisputeSlaChip({ deadline, stage, isIndo = true }) {
  const [timeLeft, setTimeLeft] = useState(null);

  useEffect(() => {
    if (!deadline) {
      setTimeLeft(null);
      return;
    }
    const calcTime = () => {
      const target = new Date(deadline).getTime();
      const now = Date.now();
      const diff = target - now;
      if (diff <= 0) {
        setTimeLeft({
          expired: true,
          text: isIndo ? "SLA Berakhir" : "SLA Expired",
        });
        return;
      }
      const days = Math.floor(diff / (1000 * 60 * 60 * 24));
      const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((diff % (1000 * 60)) / 1000);
      const parts = [];
      if (days > 0) parts.push(`${days}h`);
      parts.push(`${hours}j`);
      parts.push(`${minutes}m`);
      parts.push(`${seconds}d`);
      setTimeLeft({ expired: false, text: parts.join(" ") });
    };
    calcTime();
    const interval = setInterval(calcTime, 1000);
    return () => clearInterval(interval);
  }, [deadline, isIndo]);

  if (!deadline || !timeLeft) return null;

  const stageShort = {
    SELLER_RESPONSE: isIndo ? "SLA Respon Toko" : "Seller SLA",
    BUYER_SHIPPING: isIndo ? "SLA Kirim Balik" : "Shipping SLA",
    BUYER_OFFER_REVIEW: isIndo ? "SLA Review Tawaran" : "Offer SLA",
    SELLER_INSPECTION: isIndo ? "SLA Cek Fisik" : "Inspection SLA",
    ADMIN_DISPUTE: isIndo ? "SLA Mediasi Admin" : "Admin SLA",
    BUYER_MORE_INFO: isIndo ? "SLA Bukti Pembeli" : "Buyer Info",
    SELLER_MORE_INFO: isIndo ? "SLA Bukti Toko" : "Seller Info",
  };
  const label = stageShort[stage] || (isIndo ? "SLA Sistem" : "System SLA");

  return (
    <div className={`paa-sla-chip ${timeLeft.expired ? "is-overdue" : ""}`}>
      <div className="paa-sla-chip__header">
        <Clock size={11} aria-hidden="true" />
        <span>{label}</span>
      </div>
      <div className="paa-sla-chip__timer">
        <span>{timeLeft.text}</span>
      </div>
    </div>
  );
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
  const searchKeyword = searchParams.get("search") || searchParams.get("q") || "";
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
  const [langSyncCounter, setLangSyncCounter] = useState(0);

  useEffect(() => {
    const handleLangChange = () => setLangSyncCounter((c) => c + 1);
    if (i18n?.on) {
      i18n.on("languageChanged", handleLangChange);
    }
    window.addEventListener("storage", handleLangChange);
    window.addEventListener("adminLanguageChange", handleLangChange);
    return () => {
      if (i18n?.off) {
        i18n.off("languageChanged", handleLangChange);
      }
      window.removeEventListener("storage", handleLangChange);
      window.removeEventListener("adminLanguageChange", handleLangChange);
    };
  }, [i18n]);

  const isIndo = useMemo(() => {
    void langSyncCounter;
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
  }, [i18n.language, langSyncCounter]);

  const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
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

  const rawData = data?.data;
  const rawMeta = data?.meta;

  const items = useMemo(() => {
    if (Array.isArray(rawData)) return rawData;
    if (Array.isArray(rawData?.items)) return rawData.items;
    return [];
  }, [rawData]);

  const pagination = useMemo(() => {
    if (rawData?.pagination) return rawData.pagination;
    if (rawMeta) {
      return {
        total: rawMeta.total ?? 0,
        page: rawMeta.page ?? 1,
        limit: rawMeta.limit ?? 15,
        pages: rawMeta.totalPages ?? 1,
      };
    }
    return { total: 0, page: 1, limit: 15, pages: 1 };
  }, [rawData, rawMeta]);

  const counts = useMemo(() => {
    if (rawData?.counts) return rawData.counts;
    if (rawMeta?.summary) {
      const s = rawMeta.summary;
      return {
        dispute: (s.activeDisputes || 0) + (s.needMoreInfo || 0),
        requested: s.awaitingSeller || 0,
        shipping: s.waitingShipping || 0,
        completed: s.completed || 0,
        total: rawMeta.total || 0,
      };
    }
    return {
      dispute: 0,
      requested: 0,
      shipping: 0,
      completed: 0,
      total: 0,
    };
  }, [rawData, rawMeta]);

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
      nextParams.set("search", searchInput.trim());
    } else {
      nextParams.delete("search");
    }
    nextParams.set("page", "1");
    setSearchParams(nextParams);
  };

  const handleResetSearch = () => {
    setSearchInput("");
    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete("search");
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

      setActionSuccess(
        isIndo
          ? "Putusan sengketa berhasil dieksekusi!"
          : "Dispute decision executed successfully!"
      );
      qc.invalidateQueries(["admin-disputes-queue"]);
      setTimeout(() => {
        setActiveModalItem(null);
        refetch();
      }, 1000);
    } catch (err) {
      setActionError(
        err?.response?.data?.message ||
          err?.message ||
          (isIndo ? "Gagal memproses putusan admin." : "Failed to execute decision.")
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const start = pagination.total ? (pagination.page - 1) * pagination.limit + 1 : 0;
  const end = Math.min(pagination.total || items.length, pagination.page * pagination.limit);

  return (
    <div className="admin-dispute-center-page admin-payment-audit-page">
      {/* 1. Hero Header Banner */}
      <section className="paa-hero">
        <div className="paa-hero__main">
          <span className="paa-eyebrow">{isIndo ? "TOKO ONLINE" : "ONLINE STORE"}</span>
          <h1>{isIndo ? "Pusat Sengketa Retur" : "Return Dispute Center"}</h1>
        </div>

        <div className="paa-hero__actions">
          <span className="paa-total">
            {pagination.total} {isIndo ? "kasus" : "cases"}
          </span>
          <button
            type="button"
            className="paa-refresh"
            onClick={() => refetch()}
            disabled={isFetching}
          >
            <RefreshCw
              size={16}
              className={isFetching ? "animate-spin" : ""}
              aria-hidden="true"
            />
            {isIndo ? "Muat Ulang" : "Refresh"}
          </button>
        </div>
      </section>

      {/* 2. KPI Cards Row */}
      <section className="paa-kpis">
        <KpiCard
          icon={Flag}
          label={isIndo ? "Perlu Mediasi Admin" : "Active Disputes"}
          value={counts.dispute || 0}
          tone="red"
          active={currentTab === "dispute"}
          onClick={() => handleTabChange("dispute")}
        />
        <KpiCard
          icon={Clock}
          label={isIndo ? "Menunggu Toko (SLA 2x24)" : "Awaiting Seller"}
          value={counts.requested || 0}
          tone="amber"
          active={currentTab === "requested"}
          onClick={() => handleTabChange("requested")}
        />
        <KpiCard
          icon={Truck}
          label={isIndo ? "Pengiriman & Cek Fisik" : "Return Shipping"}
          value={counts.shipping || 0}
          tone="blue"
          active={currentTab === "shipping"}
          onClick={() => handleTabChange("shipping")}
        />
        <KpiCard
          icon={CheckCircle2}
          label={isIndo ? "Selesai / Diputus" : "Resolved / Closed"}
          value={counts.completed || 0}
          tone="green"
          active={currentTab === "completed"}
          onClick={() => handleTabChange("completed")}
        />
      </section>

      {/* 3. Priority Queue Tabs */}
      <section className="paa-risk">
        <div className="paa-risk__tabs">
          <h2>
            <Scale size={17} aria-hidden="true" />
            {isIndo ? "Antrean Prioritas & SLA" : "Dispute Queue & SLA"}
          </h2>
          <div>
            {TAB_CONFIG.map((tab) => (
              <button
                key={tab.key}
                type="button"
                className={currentTab === tab.key ? "is-active" : ""}
                onClick={() => handleTabChange(tab.key)}
              >
                {isIndo ? tab.labelId : tab.labelEn}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Filter & Search Bar */}
      <section className="paa-filters">
        <div className="paa-filter-search-group">
          <span>{isIndo ? "Cari Pesanan / Pembeli / Toko" : "Search Order / Buyer / Store"}</span>
          <div className="paa-search-field">
            <Search size={17} aria-hidden="true" />
            <input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleSearchSubmit(e);
              }}
              placeholder={
                isIndo
                  ? "Cari nomor TP-..., nama pembeli, toko, atau ref..."
                  : "Search TP-..., buyer, or store..."
              }
            />
          </div>
        </div>
        <div className="paa-filter-btn-group">
          <button
            type="button"
            className="paa-filter-apply-btn"
            onClick={handleSearchSubmit}
          >
            {isIndo ? "Terapkan Filter" : "Filter"}
          </button>
          <button
            type="button"
            className="paa-filter-reset-btn"
            onClick={handleResetSearch}
          >
            {isIndo ? "Reset" : "Reset"}
          </button>
        </div>
      </section>

      {/* 5. Data Table Card */}
      <section className="paa-table-card">
        {isLoading ? (
          <div style={{ padding: "48px", textAlign: "center", color: "var(--paa-muted)" }}>
            <RefreshCw
              size={24}
              className="animate-spin"
              style={{ margin: "0 auto 10px", display: "block" }}
            />
            <p>{isIndo ? "Memuat antrean sengketa retur..." : "Loading dispute queue..."}</p>
          </div>
        ) : isError ? (
          <div className="paa-error">
            <AlertTriangle size={30} aria-hidden="true" />
            <strong>{isIndo ? "Gagal memuat antrean sengketa" : "Failed to load disputes"}</strong>
            <span>{error?.response?.data?.message || error?.message}</span>
            <button type="button" onClick={() => refetch()}>
              <RefreshCw size={16} aria-hidden="true" />
              {isIndo ? "Coba Lagi" : "Retry"}
            </button>
          </div>
        ) : items.length === 0 ? (
          <div className="paa-empty">
            <ShieldCheck size={36} aria-hidden="true" />
            <strong>
              {isIndo ? "Tidak ada kasus sengketa pada tab ini" : "No dispute cases in this tab"}
            </strong>
            <span>
              {isIndo
                ? "Semua alur pengembalian berjalan normal dan belum ada komplain yang memenuhi filter."
                : "All return requests are proceeding smoothly or no cases match current filter."}
            </span>
            <button type="button" onClick={handleResetSearch}>
              {isIndo ? "Reset Pencarian" : "Reset Search"}
            </button>
          </div>
        ) : (
          <div className="paa-table-wrap">
            <table className="paa-table">
              <thead>
                <tr>
                  <th className="paa-col-order">{isIndo ? "Pesanan & Pembeli" : "Order & Buyer"}</th>
                  <th className="paa-col-store">{isIndo ? "Toko / Vendor" : "Store / Vendor"}</th>
                  <th className="paa-col-solution">{isIndo ? "Solusi & Nominal" : "Solution & Amount"}</th>
                  <th className="paa-col-status">{isIndo ? "Status Retur & SLA" : "Status & SLA"}</th>
                  <th className="paa-col-evidence">{isIndo ? "Bukti Terlampir" : "Evidence"}</th>
                  <th className="paa-col-actions" style={{ textAlign: "right" }}>{isIndo ? "Aksi" : "Action"}</th>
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

                  const buyerEv = Array.isArray(item.returnBuyerEvidence)
                    ? item.returnBuyerEvidence
                    : [];
                  const sellerEv = Array.isArray(item.returnSellerEvidence)
                    ? item.returnSellerEvidence
                    : [];

                  const statusConfig = RETURN_STATUS_CONFIG[statusUpper] || {
                    labelId: statusUpper || "Tidak Diketahui",
                    labelEn: statusUpper || "Unknown",
                    tone: "slate",
                  };
                  const displayStatus = isIndo ? statusConfig.labelId : statusConfig.labelEn;

                  return (
                    <tr key={item.suborderId}>
                      {/* Order & Buyer */}
                      <td className="paa-col-order">
                        <div className="paa-order-cell">
                          <Link
                            to={`/admin/orders/${item.invoiceNo}`}
                            className="paa-invoice-link"
                            title={isIndo ? `Buka rincian invoice ${item.invoiceNo}` : `View order ${item.invoiceNo}`}
                          >
                            {item.invoiceNo}
                          </Link>
                          <div className="paa-buyer">
                            <span className="paa-buyer-avatar" aria-hidden="true">
                              {String(item.customerName || "U")
                                .slice(0, 2)
                                .toUpperCase()}
                            </span>
                            <div className="paa-buyer-info">
                              <strong className="paa-buyer-name" title={item.customerName}>
                                {item.customerName || "-"}
                              </strong>
                              {item.customerPhone ? (
                                <a
                                  href={`https://wa.me/${String(item.customerPhone).replace(/\D/g, "").replace(/^0/, "62")}?text=${encodeURIComponent(
                                    isIndo
                                      ? `Halo ${item.customerName || "Pelanggan"}, terkait pengajuan retur pesanan ${item.invoiceNo}...`
                                      : `Hello ${item.customerName || "Customer"}, regarding return request for order ${item.invoiceNo}...`
                                  )}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="paa-buyer-contact paa-buyer-contact--wa"
                                  title={isIndo ? "Hubungi Pembeli via WhatsApp" : "Contact Buyer via WhatsApp"}
                                >
                                  {item.customerPhone}
                                </a>
                              ) : (
                                <span className="paa-buyer-contact" title={item.customerEmail || "-"}>
                                  {item.customerEmail || "-"}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Store */}
                      <td className="paa-col-store">
                        <div className="paa-store-cell">
                          {item.storeSlug ? (
                            <a
                              href={`/store/${encodeURIComponent(item.storeSlug)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="paa-store-link"
                              title={isIndo ? `Buka Etalase Toko: ${item.storeName}` : `Open Public Storefront: ${item.storeName}`}
                            >
                              <strong className="paa-store-name">{item.storeName || "Toko"}</strong>
                              <ExternalLink size={11} className="paa-store-link-icon" />
                            </a>
                          ) : (
                            <strong className="paa-store-name" title={item.storeName}>
                              {item.storeName || "Toko"}
                            </strong>
                          )}
                          <span className="paa-suborder-pill" title={item.suborderNumber}>
                            {formatSuborderPill(item.suborderNumber)}
                          </span>
                        </div>
                      </td>

                      {/* Solution & Amount */}
                      <td className="paa-col-solution">
                        <div className="paa-solution-cell">
                          <span
                            className={`paa-solution-pill ${
                              item.returnSolutionType === "REFUND_ONLY"
                                ? "paa-solution-pill--refund"
                                : "paa-solution-pill--return"
                            }`}
                          >
                            {item.returnSolutionType === "REFUND_ONLY"
                              ? isIndo
                                ? "Refund Saja"
                                : "Refund Only"
                              : isIndo
                              ? "Barang & Dana"
                              : "Return & Refund"}
                          </span>
                          <strong className="paa-amount-main">
                            {formatCurrency(item.returnRequestedAmount || item.totalAmount || 0)}
                          </strong>
                          <span className="paa-amount-sub">
                            {isIndo ? "Total: " : "Total: "}
                            {formatCurrency(item.totalAmount || 0)}
                          </span>
                        </div>
                      </td>

                      {/* Status & SLA Badge */}
                      <td className="paa-col-status">
                        <div className="paa-status-cell">
                          <span className={`paa-status-badge paa-status-badge--${statusConfig.tone}`}>
                            {displayStatus}
                          </span>

                          {item.returnSlaDeadline && canArbitrate && (
                            <DisputeSlaChip
                              deadline={item.returnSlaDeadline}
                              stage={item.returnSlaStage}
                              isIndo={isIndo}
                            />
                          )}
                        </div>
                      </td>

                      {/* Evidence Previews */}
                      <td className="paa-col-evidence">
                        <div className="paa-evidence-cell">
                          {buyerEv.length > 0 && (
                            <button
                              type="button"
                              className="paa-evidence-btn"
                              onClick={() =>
                                setPreviewEvidence({
                                  type: "BUYER",
                                  urls: buyerEv,
                                  title: isIndo
                                    ? `Bukti Unboxing Pembeli (${item.customerName})`
                                    : "Buyer Unboxing Proof",
                                })
                              }
                              title={isIndo ? "Lihat foto unboxing pembeli" : "View buyer proof"}
                            >
                              <Eye size={12} />
                              <span>{buyerEv.length} {isIndo ? "Unboxing" : "Proof"}</span>
                            </button>
                          )}

                          {sellerEv.length > 0 && (
                            <button
                              type="button"
                              className="paa-evidence-btn paa-evidence-btn--orange"
                              onClick={() =>
                                setPreviewEvidence({
                                  type: "SELLER",
                                  urls: sellerEv,
                                  title: isIndo
                                    ? `Bukti Sanggahan Toko (${item.storeName})`
                                    : "Store Packing Proof",
                                })
                              }
                              title={isIndo ? "Lihat bukti packing toko" : "View store proof"}
                            >
                              <Eye size={12} />
                              <span>{sellerEv.length} {isIndo ? "Toko" : "Store"}</span>
                            </button>
                          )}

                          {buyerEv.length === 0 && sellerEv.length === 0 && (
                            <span style={{ fontSize: "0.78rem", color: "var(--paa-muted)" }}>-</span>
                          )}
                        </div>
                      </td>

                      {/* Action buttons */}
                      <td className="paa-col-actions" style={{ textAlign: "right" }}>
                        <div className="paa-actions-cell">
                          <Link
                            to={`/admin/orders/${item.invoiceNo}`}
                            className="paa-btn-detail"
                            title={isIndo ? "Buka Halaman Rincian Pesanan" : "Open Order Details"}
                          >
                            <ExternalLink size={12} />
                            <span>{isIndo ? "Detail" : "Detail"}</span>
                          </Link>

                          {canArbitrate && (
                            <button
                              type="button"
                              className="paa-btn-mediate"
                              onClick={() => handleOpenArbitration(item, "REFUND_BUYER")}
                              title={isIndo ? "Buka Putusan Mediasi Admin" : "Arbitrate Dispute"}
                            >
                              <Scale size={12} />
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
          </div>
        )}
      </section>

      {/* 6. Pagination Section */}
      {pagination.pages > 1 && (
        <section className="paa-pagination">
          <div className="paa-pagination__info">
            {isIndo
              ? `Menampilkan ${start} - ${end} dari ${pagination.total} kasus`
              : `Showing ${start} - ${end} of ${pagination.total} cases`}
          </div>
          <div className="paa-pagination__buttons">
            <button
              type="button"
              disabled={pagination.page <= 1}
              onClick={() => handlePageChange(pagination.page - 1)}
            >
              <ChevronLeft size={16} />
            </button>
            <span>
              {pagination.page} / {pagination.pages}
            </span>
            <button
              type="button"
              disabled={pagination.page >= pagination.pages}
              onClick={() => handlePageChange(pagination.page + 1)}
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </section>
      )}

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
              <strong>{isIndo ? "Toko:" : "Store:"}</strong> {activeModalItem.storeName} (
              {activeModalItem.suborderNumber})
            </div>
            <div>
              <strong>{isIndo ? "Pembeli:" : "Buyer:"}</strong> {activeModalItem.customerName} |{" "}
              <strong>{isIndo ? "Total Order:" : "Total:"}</strong>{" "}
              {formatCurrency(activeModalItem.totalAmount || 0)} |{" "}
              <strong>{isIndo ? "Diminta:" : "Requested:"}</strong>{" "}
              {formatCurrency(
                activeModalItem.returnRequestedAmount || activeModalItem.totalAmount || 0
              )}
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
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  marginTop: "4px",
                  fontSize: "0.78rem",
                }}
              >
                <span style={{ color: "var(--paa-muted)" }}>
                  {isIndo ? "Maksimal:" : "Max:"}{" "}
                  {formatCurrency(activeModalItem.totalAmount || 0)}
                </span>
                {Number(approvedRefundAmount) > 0 && (
                  <span style={{ color: "#16a34a", fontWeight: 600 }}>
                    {isIndo ? "Sisa ke Toko:" : "Store Balance:"}{" "}
                    {formatCurrency(
                      Math.max(
                        0,
                        (activeModalItem.totalAmount || 0) - Number(approvedRefundAmount)
                      )
                    )}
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
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(130px, 1fr))",
              gap: "12px",
            }}
          >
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
                  border: "1px solid var(--paa-border)",
                  position: "relative",
                  aspectRatio: "1",
                }}
              >
                <img
                  src={url}
                  alt="bukti"
                  style={{ width: "100%", height: "100%", objectFit: "cover" }}
                />
              </a>
            ))}
          </div>
        </ReturnActionModalShell>
      )}
    </div>
  );
}
