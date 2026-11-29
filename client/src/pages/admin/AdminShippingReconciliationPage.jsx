import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import {
  AlertCircle,
  BarChart3,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Copy,
  Download,
  ExternalLink,
  FileSearch,
  Info,
  Link2,
  Loader2,
  MessageCircle,
  Package,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Truck,
  X,
} from "lucide-react";
import { Toaster as SonnerToaster, toast } from "sonner";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  correctAdminShipmentException,
  fetchAdminShippingReconciliationReport,
} from "../../lib/adminApi.js";
import "./AdminShippingReconciliationPage.css";

const EMPTY_TEXT = "—";

const CATEGORY_COLORS = {
  compatibilityMismatch: "#8b5cf6",
  mixedShipmentOutcome: "#fe6f05",
  activeShippingException: "#fe6f05",
  finalShippingException: "#64748b",
  trackingDataIncomplete: "#034c85",
  adminCorrectedRecent: "#059669",
};

const CHART_KEYS = [
  { key: "urgent", labelId: "Perlu Tindakan", labelEn: "Urgent", color: "#fe6f05" },
  { key: "tracking", labelId: "Resi Kurang", labelEn: "Tracking Gap", color: "#034c85" },
  { key: "final", labelId: "Retur / Tutup", labelEn: "Closed", color: "#64748b" },
  { key: "corrected", labelId: "Direkonsiliasi", labelEn: "Corrected", color: "#059669" },
];

const normalizeText = (value, fallback = "") => {
  const text = String(value ?? "").trim();
  return text || fallback;
};

const normalizeCode = (value, fallback = "") =>
  normalizeText(value, fallback).replace(/\s+/g, "_").toUpperCase();

const toNumber = (value, fallback = 0) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const formatNumber = (value) => new Intl.NumberFormat("id-ID").format(toNumber(value, 0));

const formatMoneyRp = (value) => `Rp ${toNumber(value, 0).toLocaleString("id-ID")}`;

const parseDate = (value) => {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

const formatDate = (value, isIndo = false) => {
  const date = parseDate(value);
  if (!date) return "-";
  return new Intl.DateTimeFormat(isIndo ? "id-ID" : "en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
};

const formatShortDate = (value, isIndo = false) => {
  const date = parseDate(value);
  if (!date) return null;
  return new Intl.DateTimeFormat(isIndo ? "id-ID" : "en-US", {
    month: "short",
    day: "numeric",
  }).format(date);
};

const buildWhatsAppHref = (phoneRaw, message) => {
  const digits = String(phoneRaw || "").replace(/\D/g, "");
  if (!digits) return null;
  let clean = digits;
  if (clean.startsWith("0")) clean = "62" + clean.slice(1);
  if (!clean.startsWith("62")) clean = "62" + clean;
  return `https://wa.me/${clean}?text=${encodeURIComponent(message)}`;
};

const getNested = (source, paths) => {
  for (const path of paths) {
    const value = path.split(".").reduce((acc, key) => acc?.[key], source);
    if (value !== undefined && value !== null && value !== "") return value;
  }
  return undefined;
};

const unwrapArray = (response) => {
  const candidates = [
    response?.items,
    response?.rows,
    response?.exceptions,
    response?.shipments,
    response?.data?.items,
    response?.data?.rows,
    response?.data?.exceptions,
    response?.data?.shipments,
    response?.data?.data?.items,
    response?.data?.data?.rows,
    response?.data?.data?.exceptions,
    response?.data?.data?.shipments,
    response?.data?.data,
    response?.data,
    response,
  ];
  return candidates.find(Array.isArray) || [];
};

const normalizeCategory = (category, isIndo = false) => {
  const labels = {
    compatibilityMismatch: isIndo ? "Selisih Status" : "Status Mismatch",
    mixedShipmentOutcome: isIndo ? "Status Toko Berbeda" : "Mixed Outcome",
    activeShippingException: isIndo ? "Kurir Gagal Antar" : "Delivery Failed",
    finalShippingException: isIndo ? "Retur / Ditutup" : "Returned / Closed",
    trackingDataIncomplete: isIndo ? "Data Resi Kurang" : "Tracking Gap",
    adminCorrectedRecent: isIndo ? "Sudah Direkonsiliasi" : "Admin Corrected",
  };
  const code = typeof category === "string"
    ? category
    : normalizeText(category?.code || category?.key || category?.value);
  return {
    code,
    label: labels[code] || normalizeText(category?.label, code || "Issue"),
    detail: typeof category === "string" ? null : normalizeText(category?.detail || category?.description, ""),
  };
};

const inferCategories = (item, isIndo = false) => {
  const categories = Array.isArray(item?.categories)
    ? item.categories.map((c) => normalizeCategory(c, isIndo)).filter((entry) => entry.code)
    : [];
  if (categories.length > 0) return categories;

  const primaryCode = normalizeText(item?.primaryCategory?.code || item?.category || item?.issueCode);
  if (primaryCode) return [normalizeCategory(primaryCode, isIndo)];

  const status = normalizeCode(item?.canonicalShipmentStatus || item?.shipmentStatus || item?.status);
  if (status === "FAILED_DELIVERY") return [normalizeCategory("activeShippingException", isIndo)];
  if (status === "RETURNED" || status === "CANCELLED") return [normalizeCategory("finalShippingException", isIndo)];
  return [normalizeCategory("trackingDataIncomplete", isIndo)];
};

const getStatusLabelLocalized = (status, isIndo, fallbackLabel) => {
  const map = {
    INFO_RECEIVED: isIndo ? "Resi Diterima" : "Info Received",
    READY_TO_FULFILL: isIndo ? "Siap Dikemas" : "Ready to Fulfill",
    PACKED: isIndo ? "Dikemas" : "Packed",
    SHIPPED: isIndo ? "Sedang Dikirim" : "In Transit",
    IN_TRANSIT: isIndo ? "Dalam Perjalanan" : "In Transit",
    OUT_FOR_DELIVERY: isIndo ? "Menuju Alamat" : "Out for Delivery",
    DELIVERED: isIndo ? "Terkirim" : "Delivered",
    FAILED_DELIVERY: isIndo ? "Gagal Antar" : "Failed Delivery",
    RETURNED: isIndo ? "Paket Retur" : "Returned",
    CANCELLED: isIndo ? "Dibatalkan" : "Cancelled",
    WAITING_PAYMENT: isIndo ? "Menunggu Bayar" : "Awaiting Payment",
  };
  return map[status] || fallbackLabel || status;
};

const normalizeRow = (item, index, isIndo = false) => {
  const categories = inferCategories(item, isIndo);
  const primaryCategory = normalizeCategory(item?.primaryCategory || categories[0], isIndo);
  const status = normalizeCode(
    getNested(item, [
      "canonicalShipmentStatus",
      "shipmentStatus",
      "shippingStatus",
      "tracking.status",
      "status",
    ]),
    "PENDING"
  );
  const invoiceNo = normalizeText(
    getNested(item, ["invoiceNo", "invoice", "order.invoiceNo", "orderNumber"]),
    EMPTY_TEXT
  );
  const compactOrderNo = normalizeText(item?.compactOrderNo, "") || invoiceNo;
  const storeName = normalizeText(
    getNested(item, ["store.name", "storeName", "sellerStore.name", "merchantName"]),
    isIndo ? "Toko" : "Unknown Store"
  );
  const trackingNumber = normalizeText(
    getNested(item, [
      "tracking.trackingNumber",
      "tracking.number",
      "trackingNo",
      "trackingNumber",
      "shipment.trackingNumber",
    ]),
    EMPTY_TEXT
  );
  const updatedAt = getNested(item, [
    "orderUpdatedAt",
    "updatedAt",
    "suborderUpdatedAt",
    "tracking.lastTransitionAt",
    "createdAt",
  ]);

  return {
    ...item,
    _key: `${invoiceNo}-${item?.orderId || item?.id || index}-${item?.suborderId || "suborder"}`,
    orderId: toNumber(item?.orderId || item?.order?.id || item?.id, 0) || null,
    suborderId: toNumber(item?.suborderId || item?.suborder?.id, 0) || null,
    invoiceNo,
    compactOrderNo,
    buyerName: normalizeText(item?.buyerName, ""),
    buyerPhone: normalizeText(item?.buyerPhone, ""),
    totalAmount: toNumber(item?.totalAmount, 0),
    orderPaymentStatus: normalizeCode(item?.suborderPaymentStatus || item?.orderPaymentStatus, "UNPAID"),
    storeName,
    storeId: toNumber(item?.store?.id || item?.storeId || item?.suborder?.storeId, 0) || null,
    storePhone: normalizeText(item?.store?.whatsapp || item?.store?.phone, ""),
    courier: normalizeText(
      getNested(item, [
        "tracking.courier",
        "tracking.courierName",
        "courier",
        "courierCode",
        "shipment.courierCode",
      ]),
      EMPTY_TEXT
    ),
    courierService: normalizeText(item?.courierService || item?.tracking?.courierService, ""),
    trackingNumber,
    status,
    statusLabel: getStatusLabelLocalized(
      status,
      isIndo,
      item?.canonicalShipmentStatusMeta?.label || item?.shipmentStatusMeta?.label
    ),
    categories,
    primaryCategory: primaryCategory.code ? primaryCategory : categories[0],
    issue: primaryCategory.label || categories[0]?.label || "Issue",
    etaDrift: normalizeText(getNested(item, ["etaDrift", "eta.drift", "tracking.etaDrift"]), ""),
    updatedAt,
    suborderNumber: normalizeText(item?.compactSuborderNo || item?.suborderNumber || item?.suborder?.suborderNumber, ""),
    orderDetailHref:
      normalizeText(item?.orderDetailHref, "") ||
      (compactOrderNo && compactOrderNo !== EMPTY_TEXT
        ? `/admin/orders/${encodeURIComponent(compactOrderNo)}`
        : ""),
    tracking: item?.tracking && typeof item.tracking === "object" ? item.tracking : {},
    hasAdminCorrection: Boolean(item?.tracking?.hasAdminCorrection || item?.hasAdminCorrection),
  };
};

const extractReport = (response, isIndo = false) => {
  const items = unwrapArray(response).map((item, idx) => normalizeRow(item, idx, isIndo));
  const meta =
    response?.meta ||
    response?.data?.meta ||
    response?.data?.data?.meta ||
    response?.pagination ||
    response?.data?.pagination ||
    {};

  return {
    items,
    meta: {
      page: toNumber(meta.page, 1),
      pageSize: toNumber(meta.pageSize || meta.limit, items.length || 20),
      total: toNumber(meta.total ?? meta.count, items.length),
      totalPages: toNumber(meta.totalPages, 1),
      scannedOrders: toNumber(meta.scannedOrders ?? meta.scanned ?? meta.totalScanned, items.length),
      maxScanLimit: toNumber(meta.maxScanLimit, 500),
      categoryCounts: meta.categoryCounts && typeof meta.categoryCounts === "object" ? meta.categoryCounts : {},
    },
  };
};

const hasCategory = (row, code) => row.categories.some((category) => category.code === code);

const getPriority = (row) => {
  if (hasCategory(row, "activeShippingException") || row.status === "FAILED_DELIVERY") {
    return { label: "Urgent", rank: 4 };
  }
  if (hasCategory(row, "compatibilityMismatch") || hasCategory(row, "mixedShipmentOutcome")) {
    return { label: "Mismatch", rank: 3 };
  }
  if (hasCategory(row, "trackingDataIncomplete")) {
    return { label: "Gap", rank: 2 };
  }
  if (hasCategory(row, "adminCorrectedRecent") || row.hasAdminCorrection) {
    return { label: "Corrected", rank: 1 };
  }
  return { label: "Final", rank: 0 };
};

const matchesQuickFilter = (row, filter) => {
  if (filter === "all") return true;
  if (filter === "urgent") return getPriority(row).label === "Urgent";
  if (filter === "mismatch") {
    return hasCategory(row, "compatibilityMismatch") || hasCategory(row, "mixedShipmentOutcome");
  }
  if (filter === "tracking") return hasCategory(row, "trackingDataIncomplete");
  if (filter === "final") return hasCategory(row, "finalShippingException");
  if (filter === "corrected") return hasCategory(row, "adminCorrectedRecent") || row.hasAdminCorrection;
  return true;
};

const getEtaDriftLabel = (row, isIndo) => {
  if (row.status === "CANCELLED" || row.status === "DELIVERED") return EMPTY_TEXT;
  const explicit = normalizeText(row.etaDrift);
  if (explicit) return explicit;
  const updated = parseDate(row.updatedAt);
  if (!updated) return EMPTY_TEXT;
  const hours = Math.round((Date.now() - updated.getTime()) / 3600000);
  if (hours <= 0) return EMPTY_TEXT;
  if (hours < 24) return isIndo ? `${hours} jam` : `${hours}h`;
  const days = Math.max(1, Math.round(hours / 24));
  return isIndo ? `${days} hari` : `${days}d`;
};

const buildCounts = (rows) =>
  rows.reduce(
    (acc, row) => {
      acc.total += 1;
      if (getPriority(row).label === "Urgent") acc.urgent += 1;
      if (hasCategory(row, "trackingDataIncomplete")) acc.tracking += 1;
      if (hasCategory(row, "adminCorrectedRecent") || row.hasAdminCorrection) acc.corrected += 1;
      if (hasCategory(row, "finalShippingException")) acc.final += 1;
      if (hasCategory(row, "compatibilityMismatch") || hasCategory(row, "mixedShipmentOutcome")) {
        acc.mismatch += 1;
      }
      return acc;
    },
    { total: 0, urgent: 0, tracking: 0, corrected: 0, final: 0, mismatch: 0 }
  );

const buildChartData = (rows, isIndo) => {
  const buckets = new Map();
  rows.forEach((row) => {
    const label = formatShortDate(row.updatedAt, isIndo) || "N/A";
    if (!buckets.has(label)) {
      buckets.set(label, { name: label, urgent: 0, tracking: 0, final: 0, corrected: 0 });
    }
    const bucket = buckets.get(label);
    if (getPriority(row).label === "Urgent") bucket.urgent += 1;
    if (hasCategory(row, "trackingDataIncomplete")) bucket.tracking += 1;
    if (hasCategory(row, "finalShippingException")) bucket.final += 1;
    if (hasCategory(row, "adminCorrectedRecent") || row.hasAdminCorrection) bucket.corrected += 1;
  });
  return Array.from(buckets.values()).slice(-7);
};

const buildCategoryRows = (rows, isIndo) => {
  const counts = new Map();
  rows.forEach((row) => {
    const code = row.primaryCategory?.code;
    if (code) counts.set(code, (counts.get(code) || 0) + 1);
  });
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([code, count]) => ({
      code,
      count,
      label: normalizeCategory(code, isIndo).label,
      color: CATEGORY_COLORS[code] || "#64748b",
    }));
};

const csvEscape = (value) => `"${String(value ?? "").replace(/"/g, '""')}"`;

export default function AdminShippingReconciliationPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { i18n } = useTranslation("admin");
  const [, setLangTick] = useState(0);

  useEffect(() => {
    const sync = () => setLangTick((c) => c + 1);
    i18n.on("languageChanged", sync);
    window.addEventListener("storage", sync);
    window.addEventListener("adminLanguageChange", sync);
    return () => {
      i18n.off("languageChanged", sync);
      window.removeEventListener("storage", sync);
      window.removeEventListener("adminLanguageChange", sync);
    };
  }, [i18n]);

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
      } catch {
        // ignore
      }
    }
    return false;
  })();

  const [quickFilter, setQuickFilter] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [storeFilter, setStoreFilter] = useState("");
  const [selectedKey, setSelectedKey] = useState("");
  const [showOverview, setShowOverview] = useState(false);

  const reportQuery = useQuery({
    queryKey: ["admin", "shipping-reconciliation", "report"],
    queryFn: () => fetchAdminShippingReconciliationReport({ pageSize: 50 }),
  });

  const report = useMemo(() => extractReport(reportQuery.data, isIndo), [reportQuery.data, isIndo]);
  const rows = report.items;

  const stores = useMemo(() => {
    const seen = new Map();
    rows.forEach((row) => {
      const key = row.storeId ? String(row.storeId) : row.storeName;
      if (key && !seen.has(key)) seen.set(key, { value: key, label: row.storeName });
    });
    return Array.from(seen.values()).sort((a, b) => a.label.localeCompare(b.label));
  }, [rows]);

  const visibleRows = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    const store = storeFilter.trim().toLowerCase();

    return rows
      .filter((row) => matchesQuickFilter(row, quickFilter))
      .filter((row) => {
        if (!term) return true;
        return (
          row.compactOrderNo.toLowerCase().includes(term) ||
          row.invoiceNo.toLowerCase().includes(term) ||
          row.buyerName.toLowerCase().includes(term) ||
          row.storeName.toLowerCase().includes(term) ||
          row.trackingNumber.toLowerCase().includes(term)
        );
      })
      .filter((row) => {
        if (!store) return true;
        return String(row.storeId || "").toLowerCase() === store || row.storeName.toLowerCase() === store;
      })
      .sort((a, b) => getPriority(b).rank - getPriority(a).rank);
  }, [quickFilter, rows, searchTerm, storeFilter]);

  const selectedRow = useMemo(
    () => visibleRows.find((row) => row._key === selectedKey) || null,
    [selectedKey, visibleRows]
  );

  const allCounts = useMemo(() => buildCounts(rows), [rows]);
  const chartData = useMemo(() => buildChartData(visibleRows, isIndo), [visibleRows, isIndo]);
  const topCategories = useMemo(() => buildCategoryRows(rows, isIndo), [rows, isIndo]);

  const lastSync = useMemo(() => {
    const dates = rows.map((row) => parseDate(row.updatedAt)).filter(Boolean).sort((a, b) => b - a);
    return dates[0] ? formatDate(dates[0], isIndo) : "Live";
  }, [rows, isIndo]);

  const correctionMutation = useMutation({
    mutationFn: ({ row, targetStatus }) =>
      correctAdminShipmentException(row.orderId, row.suborderId, {
        targetStatus,
        reason: `Rekonsiliasi Admin (${targetStatus}) untuk ${row.compactOrderNo || row.invoiceNo}`,
      }),
    meta: { suppressGlobalToast: true },
    onSuccess: (payload) => {
      toast.success(
        payload?.message ||
          (isIndo ? "Rekonsiliasi pengiriman berhasil diterapkan." : "Reconciliation applied successfully.")
      );
      queryClient.invalidateQueries({ queryKey: ["admin", "shipping-reconciliation"] });
      queryClient.invalidateQueries({ queryKey: ["admin-orders"], exact: false });
      queryClient.invalidateQueries({ queryKey: ["admin-order"], exact: false });
    },
    onError: (error) => {
      toast.error(
        error?.response?.data?.message ||
          error?.message ||
          (isIndo ? "Gagal menerapkan rekonsiliasi." : "Failed to apply reconciliation.")
      );
    },
  });

  const resetFilters = () => {
    setSearchTerm("");
    setStoreFilter("");
    setQuickFilter("all");
  };

  const handleRefresh = async () => {
    await reportQuery.refetch();
    toast.success(isIndo ? "Data rekonsiliasi diperbarui." : "Reconciliation refreshed.");
  };

  const handleExport = () => {
    const headers = [
      "Order No",
      "Invoice Ref",
      "Buyer",
      "Store",
      "Courier",
      "Tracking",
      "Issue",
      "Delay",
      "Status",
      "Updated",
    ];
    const lines = visibleRows.map((row) => [
      row.compactOrderNo,
      row.invoiceNo,
      row.buyerName || "-",
      row.storeName,
      row.courier,
      row.trackingNumber,
      row.issue,
      getEtaDriftLabel(row, isIndo),
      row.statusLabel,
      formatDate(row.updatedAt, isIndo),
    ]);
    const csv = [headers, ...lines].map((line) => line.map(csvEscape).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `shipping-reconciliation-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    toast.success(isIndo ? "Laporan CSV berhasil diunduh." : "CSV export downloaded.");
  };

  const handleCopy = async (textVal, label = "Item") => {
    if (!textVal || textVal === EMPTY_TEXT) return;
    await navigator.clipboard.writeText(textVal);
    toast.success(isIndo ? `${label} berhasil disalin.` : `${label} copied.`);
  };

  const handleCorrect = (row, targetStatus) => {
    if (!row.orderId || !row.suborderId) {
      toast.error(isIndo ? "ID Pesanan atau Suborder tidak ditemukan." : "Missing order or suborder ID.");
      return;
    }
    correctionMutation.mutate({ row, targetStatus });
  };

  const toggleKpiFilter = (filterKey) => {
    setQuickFilter((prev) => (prev === filterKey ? "all" : filterKey));
  };

  if (reportQuery.isLoading) {
    return (
      <div className="asr2026">
        <SonnerToaster richColors position="top-right" />
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div className="asr2026-skeleton" style={{ height: 56 }} />
          <div className="asr2026-metrics-grid">
            <div className="asr2026-skeleton" style={{ height: 88 }} />
            <div className="asr2026-skeleton" style={{ height: 88 }} />
            <div className="asr2026-skeleton" style={{ height: 88 }} />
            <div className="asr2026-skeleton" style={{ height: 88 }} />
          </div>
          <div className="asr2026-skeleton" style={{ height: 260 }} />
        </div>
      </div>
    );
  }

  if (reportQuery.isError) {
    return (
      <div className="asr2026">
        <SonnerToaster richColors position="top-right" />
        <div className="asr2026-error-card">
          <div className="asr2026-error-info">
            <AlertCircle size={22} color="var(--asr-orange)" />
            <div>
              <h3 className="asr2026-error-title">
                {isIndo ? "Gagal memuat antrean rekonsiliasi" : "Failed to load reconciliation"}
              </h3>
              <p className="asr2026-error-desc">
                {reportQuery.error?.response?.data?.message ||
                  reportQuery.error?.message ||
                  (isIndo ? "Tidak dapat terhubung ke layanan pengiriman." : "Unable to connect to shipping service.")}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => reportQuery.refetch()}
            className="asr2026-btn asr2026-btn--primary asr2026-btn--sm"
          >
            <RefreshCw size={13} />
            {isIndo ? "Coba Lagi" : "Retry"}
          </button>
        </div>
      </div>
    );
  }

  const totalExceptions = report.meta.total || rows.length;
  const quickFilterOptions = [
    { value: "all", label: isIndo ? "Semua" : "All", count: rows.length },
    { value: "urgent", label: isIndo ? "Perlu Tindakan" : "Urgent", count: allCounts.urgent },
    { value: "mismatch", label: isIndo ? "Selisih Status" : "Mismatch", count: allCounts.mismatch },
    { value: "tracking", label: isIndo ? "Resi Kurang" : "Tracking Gaps", count: allCounts.tracking },
    { value: "final", label: isIndo ? "Retur / Tutup" : "Returned / Closed", count: allCounts.final },
    { value: "corrected", label: isIndo ? "Direkonsiliasi" : "Corrected", count: allCounts.corrected },
  ];

  return (
    <div className="asr2026">
      <SonnerToaster richColors position="top-right" />

      {/* COMPACT HEADER */}
      <header className="asr2026-header">
        <div className="asr2026-header-left">
          <div className="asr2026-title-row">
            <h1 className="asr2026-title">
              {isIndo ? "Rekonsiliasi Pengiriman" : "Shipping Reconciliation"}
            </h1>
            <span className="asr2026-title-badge">
              {isIndo
                ? `Dipindai: ${formatNumber(report.meta.scannedOrders || rows.length)} pesanan`
                : `Scanned: ${formatNumber(report.meta.scannedOrders || rows.length)} orders`}
            </span>
          </div>
          <p className="asr2026-subtitle">
            {isIndo
              ? "Pantau kendala kurir (gagal antar, paket retur, resi tidak lengkap) dan sinkronkan status ke Penjual & Pembeli."
              : "Monitor courier delivery exceptions and synchronize resolutions across Seller & Buyer."}
          </p>
        </div>

        <div className="asr2026-header-actions">
          <span className="asr2026-sync-info">
            <CheckCircle2 size={13} style={{ color: "var(--asr-blue)" }} />
            {lastSync}
          </span>
          <button
            type="button"
            onClick={() => setShowOverview((v) => !v)}
            className="asr2026-btn"
            title={isIndo ? "Tampilkan/sembunyikan grafik tren" : "Toggle exceptions chart"}
          >
            <BarChart3 size={14} />
            {showOverview
              ? (isIndo ? "Tutup Grafik" : "Hide Chart")
              : (isIndo ? "Grafik Tren" : "Show Chart")}
          </button>
          <button
            type="button"
            onClick={handleRefresh}
            disabled={reportQuery.isFetching}
            className="asr2026-btn"
          >
            <RefreshCw size={14} className={reportQuery.isFetching ? "animate-spin" : ""} />
            {isIndo ? "Segarkan" : "Refresh"}
          </button>
          <button
            type="button"
            onClick={handleExport}
            className="asr2026-btn asr2026-btn--primary"
          >
            <Download size={14} />
            Export CSV
          </button>
        </div>
      </header>

      {/* CLICKABLE KPI CARDS */}
      <section className="asr2026-metrics-grid">
        <div
          role="button"
          tabIndex={0}
          onClick={() => toggleKpiFilter("urgent")}
          onKeyDown={(e) => e.key === "Enter" && toggleKpiFilter("urgent")}
          className={`asr2026-metric-card is-orange is-clickable ${quickFilter === "urgent" ? "is-active" : ""}`}
        >
          <div className="asr2026-metric-top">
            <span className="asr2026-metric-title">
              {isIndo ? "Perlu Tindakan" : "Urgent Exceptions"}
            </span>
            <div className="asr2026-metric-icon-wrap">
              <AlertCircle size={17} />
            </div>
          </div>
          <div className="asr2026-metric-value-row">
            <span className="asr2026-metric-value">{allCounts.urgent}</span>
            {allCounts.urgent > 0 ? (
              <span className="asr2026-metric-pill has-alert">
                {isIndo ? "Gagal antar" : "Action needed"}
              </span>
            ) : (
              <span className="asr2026-metric-sub">{isIndo ? "Aman" : "Clear"}</span>
            )}
          </div>
        </div>

        <div
          role="button"
          tabIndex={0}
          onClick={() => toggleKpiFilter("tracking")}
          onKeyDown={(e) => e.key === "Enter" && toggleKpiFilter("tracking")}
          className={`asr2026-metric-card is-blue is-clickable ${quickFilter === "tracking" ? "is-active" : ""}`}
        >
          <div className="asr2026-metric-top">
            <span className="asr2026-metric-title">
              {isIndo ? "Resi / Data Kurang" : "Tracking Gaps"}
            </span>
            <div className="asr2026-metric-icon-wrap">
              <Link2 size={17} />
            </div>
          </div>
          <div className="asr2026-metric-value-row">
            <span className="asr2026-metric-value">{allCounts.tracking}</span>
            <span className="asr2026-metric-sub">
              {isIndo ? "butuh resi/timeline" : "missing data"}
            </span>
          </div>
        </div>

        <div
          role="button"
          tabIndex={0}
          onClick={() => toggleKpiFilter("mismatch")}
          onKeyDown={(e) => e.key === "Enter" && toggleKpiFilter("mismatch")}
          className={`asr2026-metric-card is-blue is-clickable ${quickFilter === "mismatch" ? "is-active" : ""}`}
        >
          <div className="asr2026-metric-top">
            <span className="asr2026-metric-title">
              {isIndo ? "Selisih Status" : "Status Mismatch"}
            </span>
            <div className="asr2026-metric-icon-wrap">
              <ClipboardCheck size={17} />
            </div>
          </div>
          <div className="asr2026-metric-value-row">
            <span className="asr2026-metric-value">{allCounts.mismatch}</span>
            <span className="asr2026-metric-sub">
              {isIndo ? "perlu sinkron" : "out of sync"}
            </span>
          </div>
        </div>

        <div
          role="button"
          tabIndex={0}
          onClick={() => toggleKpiFilter("corrected")}
          onKeyDown={(e) => e.key === "Enter" && toggleKpiFilter("corrected")}
          className={`asr2026-metric-card is-clickable ${quickFilter === "corrected" ? "is-active" : ""}`}
        >
          <div className="asr2026-metric-top">
            <span className="asr2026-metric-title">
              {isIndo ? "Selesai Direkonsiliasi" : "Resolved"}
            </span>
            <div className="asr2026-metric-icon-wrap">
              <CheckCircle2 size={17} />
            </div>
          </div>
          <div className="asr2026-metric-value-row">
            <span className="asr2026-metric-value">{allCounts.corrected}</span>
            <span className="asr2026-metric-sub">
              {isIndo ? "telah dikoreksi" : "corrected"}
            </span>
          </div>
        </div>
      </section>

      {/* COLLAPSED ANALYTICS CHART (ONLY VISIBLE WHEN EXPANDED) */}
      {showOverview && (
        <section className="asr2026-overview-card">
          <div className="asr2026-overview-header">
            <h2 className="asr2026-overview-heading">
              {isIndo ? "Ringkasan Tren Kendala Pengiriman" : "Exceptions Trend Overview"}
              <span style={{ fontSize: "0.78rem", fontWeight: 500, color: "var(--asr-text-muted)" }}>
                ({totalExceptions} total)
              </span>
            </h2>
            <button
              type="button"
              onClick={() => setShowOverview(false)}
              className="asr2026-btn asr2026-btn--sm"
            >
              <ChevronUp size={14} />
              {isIndo ? "Sembunyikan" : "Compact"}
            </button>
          </div>

          <div className="asr2026-overview-grid">
            <div className="asr2026-chart-container">
              {chartData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--asr-border-subtle)" />
                    <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "var(--asr-text-muted)" }} />
                    <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "var(--asr-text-muted)" }} />
                    <Tooltip
                      cursor={{ fill: "rgba(3, 76, 133, 0.06)" }}
                      contentStyle={{
                        borderRadius: 8,
                        background: "var(--asr-surface)",
                        border: "1px solid var(--asr-border)",
                        fontSize: 12,
                        color: "var(--asr-text-title)",
                      }}
                    />
                    {CHART_KEYS.map((item) => (
                      <Bar
                        key={item.key}
                        name={isIndo ? item.labelId : item.labelEn}
                        dataKey={item.key}
                        stackId="exceptions"
                        fill={item.color}
                        radius={[3, 3, 0, 0]}
                      />
                    ))}
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div style={{ display: "grid", height: "100%", placeItems: "center", fontSize: "0.8rem", color: "var(--asr-text-muted)" }}>
                  {isIndo ? "Belum ada data kendala pengiriman." : "No exceptions recorded."}
                </div>
              )}
            </div>

            <div className="asr2026-category-list">
              {topCategories.map((category) => {
                const percent = totalExceptions ? Math.round((category.count / totalExceptions) * 100) : 0;
                return (
                  <div key={category.code} className="asr2026-category-item">
                    <div className="asr2026-cat-info">
                      <span className="asr2026-cat-dot" style={{ backgroundColor: category.color }} />
                      <span className="asr2026-cat-label" title={category.label}>
                        {category.label}
                      </span>
                    </div>
                    <div className="asr2026-cat-meta">
                      <span className="asr2026-cat-count">{category.count}</span>
                      <div className="asr2026-cat-bar-wrap">
                        <div
                          className="asr2026-cat-bar-fill"
                          style={{ width: `${percent}%`, backgroundColor: category.color }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* CLEAN SINGLE TOOLBAR */}
      <section className="asr2026-toolbar-card">
        <div className="asr2026-quick-filters">
          {quickFilterOptions.map((f) => (
            <button
              key={f.value}
              type="button"
              onClick={() => setQuickFilter(f.value)}
              className={`asr2026-quick-btn ${quickFilter === f.value ? "is-active" : ""}`}
            >
              {f.label}
              <span className="asr2026-quick-count">{f.count}</span>
            </button>
          ))}
        </div>

        <div className="asr2026-filter-inputs">
          <div className="asr2026-input-box">
            <Search size={14} style={{ color: "var(--asr-text-dim)" }} />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={
                isIndo
                  ? "Cari No. Pesanan (TP-...), Nama Pembeli, Toko, atau Resi..."
                  : "Search TP order #, buyer, store, or tracking..."
              }
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm("")}
                style={{ background: "none", border: "none", cursor: "pointer", color: "var(--asr-text-dim)" }}
              >
                <X size={13} />
              </button>
            )}
          </div>

          <select
            value={storeFilter}
            onChange={(e) => setStoreFilter(e.target.value)}
            className="asr2026-select"
          >
            <option value="">{isIndo ? "Semua Toko" : "All Stores"}</option>
            {stores.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={resetFilters}
            className="asr2026-btn"
            title={isIndo ? "Reset filter" : "Reset filters"}
          >
            <RotateCcw size={13} />
            Reset
          </button>
        </div>
      </section>

      {/* WORKSPACE: 5-COLUMN CONCISE TABLE + DECISION DRAWER */}
      <section className={`asr2026-workspace ${selectedRow ? "has-drawer" : ""}`}>
        <div className="asr2026-table-card">
          {visibleRows.length === 0 ? (
            <div className="asr2026-empty">
              <div className="asr2026-empty-icon">
                <CheckCircle2 size={24} style={{ color: "#059669" }} />
              </div>
              <h3 className="asr2026-empty-title">
                {isIndo ? "Tidak ada kendala pengiriman aktif" : "No shipping exceptions found"}
              </h3>
              <p className="asr2026-empty-desc">
                {quickFilter !== "all" || searchTerm || storeFilter
                  ? (isIndo
                      ? "Filter saat ini tidak menemukan data yang cocok."
                      : "Current filter combination does not match any records.")
                  : (isIndo
                      ? "Semua pesanan berbayar berjalan lancar tanpa kendala pengantaran kurir atau selisih resi."
                      : "All paid shipments are operating cleanly with no delivery failures or tracking gaps.")}
              </p>
              {(quickFilter !== "all" || searchTerm || storeFilter) && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="asr2026-btn asr2026-btn--sm"
                  style={{ marginTop: 8 }}
                >
                  {isIndo ? "Tampilkan Semua" : "Reset Filters"}
                </button>
              )}
            </div>
          ) : (
            <>
              {/* DESKTOP TABLE (5 CLEAR COLUMNS) */}
              <div className="asr2026-table-wrapper">
                <table className="asr2026-table">
                  <thead>
                    <tr>
                      <th>{isIndo ? "Pesanan & Pembeli" : "Order & Buyer"}</th>
                      <th>{isIndo ? "Toko & Kurir" : "Store & Courier"}</th>
                      <th>{isIndo ? "Status & Kendala" : "Status & Issue"}</th>
                      <th>{isIndo ? "Durasi" : "Delay / Age"}</th>
                      <th>{isIndo ? "Aksi" : "Action"}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleRows.map((row) => {
                      const isSelected = selectedRow?._key === row._key;
                      const isUrgentRow = row.status === "FAILED_DELIVERY" || row.status === "RETURNED";
                      const isCorrected = row.hasAdminCorrection && row.status === "DELIVERED";
                      const issueMetaColor = CATEGORY_COLORS[row.primaryCategory?.code] || "#64748b";
                      const IssueIcon = row.primaryCategory?.code === "activeShippingException"
                        ? AlertCircle
                        : row.primaryCategory?.code === "trackingDataIncomplete"
                          ? Link2
                          : row.primaryCategory?.code === "adminCorrectedRecent"
                            ? CheckCircle2
                            : Info;

                      return (
                        <tr
                          key={row._key}
                          className={isSelected ? "is-selected" : ""}
                          onClick={() => setSelectedKey(isSelected ? "" : row._key)}
                        >
                          <td>
                            <Link
                              to={row.orderDetailHref}
                              onClick={(e) => e.stopPropagation()}
                              className="asr2026-invoice-link"
                              title={row.invoiceNo}
                            >
                              <strong>{row.compactOrderNo}</strong>
                            </Link>
                            {row.buyerName && (
                              <span className="asr2026-cell-sub">
                                {row.buyerName} • {row.orderPaymentStatus === "PAID" ? (isIndo ? "Lunas" : "Paid") : (isIndo ? "Belum Bayar" : "Unpaid")}
                              </span>
                            )}
                            {row.invoiceNo && row.invoiceNo !== row.compactOrderNo && (
                              <span className="asr2026-cell-mono">{row.invoiceNo}</span>
                            )}
                          </td>

                          <td>
                            <div className="asr2026-store-name" title={row.storeName}>
                              {row.storeName}
                            </div>
                            <div className="asr2026-tracking-cell" style={{ marginTop: 3 }}>
                              <span className="asr2026-cell-sub" style={{ marginTop: 0 }}>
                                {row.courier !== EMPTY_TEXT ? `${row.courier} • ` : ""}
                                {row.trackingNumber !== EMPTY_TEXT
                                  ? row.trackingNumber
                                  : (isIndo ? "Belum ada resi" : "No tracking")}
                              </span>
                              {row.trackingNumber !== EMPTY_TEXT && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleCopy(row.trackingNumber, isIndo ? "Nomor resi" : "Tracking number");
                                  }}
                                  className="asr2026-copy-btn"
                                  title={isIndo ? "Salin resi" : "Copy tracking"}
                                >
                                  <Copy size={12} />
                                </button>
                              )}
                            </div>
                          </td>

                          <td>
                            <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                              <span
                                className={`asr2026-badge ${
                                  isUrgentRow
                                    ? "asr2026-badge--urgent"
                                    : isCorrected
                                      ? "asr2026-badge--success"
                                      : "asr2026-badge--neutral"
                                }`}
                              >
                                {row.statusLabel}
                              </span>
                              <span
                                className="asr2026-badge asr2026-badge--neutral"
                                style={{ borderColor: issueMetaColor, color: issueMetaColor }}
                              >
                                <IssueIcon size={12} />
                                {row.issue}
                              </span>
                            </div>
                          </td>

                          <td>
                            {getEtaDriftLabel(row, isIndo) !== EMPTY_TEXT ? (
                              <span className="asr2026-drift-tag">{getEtaDriftLabel(row, isIndo)}</span>
                            ) : (
                              <span style={{ color: "var(--asr-text-dim)" }}>—</span>
                            )}
                          </td>

                          <td>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedKey(isSelected ? "" : row._key);
                              }}
                              className={`asr2026-btn asr2026-btn--sm ${
                                isUrgentRow ? "asr2026-btn--accent" : ""
                              }`}
                            >
                              {isUrgentRow
                                ? (isIndo ? "Proses" : "Resolve")
                                : (isIndo ? "Detail" : "Review")}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* MOBILE CARD FEED */}
              <div className="asr2026-mobile-feed">
                {visibleRows.map((row) => {
                  const isSelected = selectedRow?._key === row._key;
                  const isUrgentRow = row.status === "FAILED_DELIVERY" || row.status === "RETURNED";

                  return (
                    <div
                      key={row._key}
                      className={`asr2026-mobile-card ${isSelected ? "is-selected" : ""}`}
                      onClick={() => setSelectedKey(isSelected ? "" : row._key)}
                    >
                      <div className="asr2026-mobile-card-top">
                        <span className="asr2026-mobile-invoice">{row.compactOrderNo}</span>
                        <span className={`asr2026-badge ${isUrgentRow ? "asr2026-badge--urgent" : "asr2026-badge--neutral"}`}>
                          {row.statusLabel}
                        </span>
                      </div>

                      <div className="asr2026-mobile-store-row">
                        <span>{row.storeName}{row.buyerName ? ` • ${row.buyerName}` : ""}</span>
                        {getEtaDriftLabel(row, isIndo) !== EMPTY_TEXT && (
                          <span className="asr2026-drift-tag">{getEtaDriftLabel(row, isIndo)}</span>
                        )}
                      </div>

                      <div className="asr2026-mobile-badges">
                        <span className="asr2026-badge asr2026-badge--neutral">{row.issue}</span>
                        {row.courier !== EMPTY_TEXT && (
                          <span className="asr2026-badge asr2026-badge--neutral">{row.courier}</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>

        {/* DECISION DRAWER */}
        {selectedRow && (
          <aside className="asr2026-drawer">
            <div className="asr2026-drawer-header">
              <h3 className="asr2026-drawer-title">
                {isIndo ? "Panel Keputusan Rekonsiliasi" : "Reconciliation Decision Panel"}
              </h3>
              <button
                type="button"
                onClick={() => setSelectedKey("")}
                className="asr2026-drawer-close"
                title={isIndo ? "Tutup" : "Close"}
              >
                <X size={16} />
              </button>
            </div>

            <div className="asr2026-drawer-target">
              <div className="asr2026-drawer-icon">
                <Truck size={18} />
              </div>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div className="asr2026-drawer-inv">{selectedRow.compactOrderNo}</div>
                <div className="asr2026-drawer-store">
                  {selectedRow.storeName}
                  {selectedRow.totalAmount > 0 ? ` • ${formatMoneyRp(selectedRow.totalAmount)}` : ""}
                </div>
              </div>
            </div>

            <div className="asr2026-spec-grid">
              <span className="asr2026-spec-label">{isIndo ? "Pembeli" : "Buyer"}</span>
              <span className="asr2026-spec-val">{selectedRow.buyerName || "-"}</span>

              <span className="asr2026-spec-label">Status</span>
              <span className="asr2026-spec-val">
                <span className={`asr2026-badge ${selectedRow.status === "FAILED_DELIVERY" || selectedRow.status === "RETURNED" ? "asr2026-badge--urgent" : "asr2026-badge--neutral"}`}>
                  {selectedRow.statusLabel}
                </span>
              </span>

              <span className="asr2026-spec-label">{isIndo ? "Kendala" : "Issue"}</span>
              <span className="asr2026-spec-val">{selectedRow.issue}</span>

              <span className="asr2026-spec-label">{isIndo ? "Kurir / Resi" : "Courier"}</span>
              <span className="asr2026-spec-val">
                {selectedRow.courier !== EMPTY_TEXT ? `${selectedRow.courier} ` : ""}
                {selectedRow.trackingNumber}
                {selectedRow.trackingNumber !== EMPTY_TEXT && (
                  <button
                    type="button"
                    onClick={() => handleCopy(selectedRow.trackingNumber, isIndo ? "Resi" : "Tracking")}
                    className="asr2026-copy-btn"
                    style={{ marginLeft: 4 }}
                  >
                    <Copy size={12} />
                  </button>
                )}
              </span>

              <span className="asr2026-spec-label">{isIndo ? "Diperbarui" : "Updated"}</span>
              <span className="asr2026-spec-val">{formatDate(selectedRow.updatedAt, isIndo)}</span>

              {selectedRow.tracking?.latestEvent?.label && (
                <>
                  <span className="asr2026-spec-label">{isIndo ? "Kejadian Terakhir" : "Last Event"}</span>
                  <span className="asr2026-spec-val">{selectedRow.tracking.latestEvent.label}</span>
                </>
              )}
            </div>

            {/* ESCROW PROTECTION NOTE */}
            {["FAILED_DELIVERY", "RETURNED"].includes(selectedRow.status) && (
              <div
                style={{
                  margin: "12px 0",
                  padding: "9px 11px",
                  borderRadius: "8px",
                  backgroundColor: "var(--asr-blue-soft)",
                  border: "1px solid var(--asr-blue-soft-border)",
                  fontSize: "0.76rem",
                  lineHeight: 1.45,
                  color: "var(--asr-text-body)",
                  display: "flex",
                  gap: 8,
                  alignItems: "flex-start",
                }}
              >
                <ShieldCheck size={15} style={{ color: "var(--asr-orange)", flexShrink: 0, marginTop: 1 }} />
                <span>
                  {isIndo
                    ? "Saldo Escrow toko ditahan otomatis sampai kendala ini direkonsiliasi."
                    : "Store Escrow balance is automatically held until reconciled."}
                </span>
              </div>
            )}

            {/* QUICK WHATSAPP COORDINATION */}
            {(selectedRow.buyerPhone || selectedRow.storePhone) && (
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 10 }}>
                {selectedRow.buyerPhone && (
                  <a
                    href={buildWhatsAppHref(
                      selectedRow.buyerPhone,
                      `Halo ${selectedRow.buyerName || "Pembeli"}, kami dari Admin TP Preneurs terkait pengiriman pesanan ${selectedRow.compactOrderNo}.`
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="asr2026-btn asr2026-btn--sm"
                    style={{ borderColor: "#16a34a", color: "#16a34a" }}
                  >
                    <MessageCircle size={13} />
                    {isIndo ? "WA Pembeli" : "WA Buyer"}
                  </a>
                )}
                {selectedRow.storePhone && (
                  <a
                    href={buildWhatsAppHref(
                      selectedRow.storePhone,
                      `Halo ${selectedRow.storeName}, mohon bantu koordinasi pengiriman pesanan ${selectedRow.compactOrderNo}.`
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="asr2026-btn asr2026-btn--sm"
                    style={{ borderColor: "var(--asr-blue)", color: "var(--asr-blue)" }}
                  >
                    <MessageCircle size={13} />
                    {isIndo ? "WA Penjual" : "WA Seller"}
                  </a>
                )}
              </div>
            )}

            <div className="asr2026-drawer-actions">
              {selectedRow.status === "FAILED_DELIVERY" ? (
                <>
                  <button
                    type="button"
                    onClick={() => handleCorrect(selectedRow, "DELIVERED")}
                    disabled={correctionMutation.isPending}
                    className="asr2026-btn asr2026-btn--primary"
                  >
                    {correctionMutation.isPending ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
                    {isIndo ? "Sahkan Terkirim (Lepas Dana)" : "Reconcile Delivered"}
                  </button>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                    <button
                      type="button"
                      onClick={() => handleCorrect(selectedRow, "SHIPPED")}
                      disabled={correctionMutation.isPending}
                      className="asr2026-btn asr2026-btn--sm"
                    >
                      <RotateCcw size={13} />
                      {isIndo ? "Kirim Ulang" : "Re-dispatch"}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCorrect(selectedRow, "RETURNED")}
                      disabled={correctionMutation.isPending}
                      className="asr2026-btn asr2026-btn--sm"
                    >
                      <Package size={13} />
                      {isIndo ? "Paket Retur" : "Returned"}
                    </button>
                  </div>
                </>
              ) : ["SHIPPED", "IN_TRANSIT", "OUT_FOR_DELIVERY"].includes(selectedRow.status) ? (
                <>
                  <button
                    type="button"
                    onClick={() => handleCorrect(selectedRow, "DELIVERED")}
                    disabled={correctionMutation.isPending}
                    className="asr2026-btn asr2026-btn--primary"
                  >
                    {correctionMutation.isPending ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
                    {isIndo ? "Sahkan Terkirim" : "Reconcile Delivered"}
                  </button>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                    <button
                      type="button"
                      onClick={() => handleCorrect(selectedRow, "FAILED_DELIVERY")}
                      disabled={correctionMutation.isPending}
                      className="asr2026-btn asr2026-btn--sm"
                    >
                      {isIndo ? "Tandai Gagal Antar" : "Flag Failed"}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCorrect(selectedRow, "RETURNED")}
                      disabled={correctionMutation.isPending}
                      className="asr2026-btn asr2026-btn--sm"
                    >
                      {isIndo ? "Paket Retur" : "Returned"}
                    </button>
                  </div>
                </>
              ) : selectedRow.status === "RETURNED" ? (
                <>
                  <button
                    type="button"
                    onClick={() => handleCorrect(selectedRow, "CANCELLED")}
                    disabled={correctionMutation.isPending}
                    className="asr2026-btn asr2026-btn--accent"
                  >
                    {correctionMutation.isPending ? <Loader2 size={14} className="animate-spin" /> : <X size={14} />}
                    {isIndo ? "Tutup & Refund Pembeli" : "Reconcile Cancelled"}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCorrect(selectedRow, "SHIPPED")}
                    disabled={correctionMutation.isPending}
                    className="asr2026-btn asr2026-btn--sm"
                  >
                    {isIndo ? "Kirim Ulang (In Transit)" : "Re-dispatch (In Transit)"}
                  </button>
                </>
              ) : null}

              <button
                type="button"
                onClick={() => navigate(selectedRow.orderDetailHref)}
                className="asr2026-btn"
              >
                <ExternalLink size={14} />
                {isIndo ? `Buka Pesanan ${selectedRow.compactOrderNo}` : `Open Order ${selectedRow.compactOrderNo}`}
              </button>
            </div>
          </aside>
        )}
      </section>
    </div>
  );
}
