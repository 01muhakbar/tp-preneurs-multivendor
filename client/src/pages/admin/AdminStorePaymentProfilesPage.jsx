import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { toast } from "react-hot-toast";
import {
  AlertTriangle,
  Building2,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Copy,
  CreditCard,
  Edit3,
  ExternalLink,
  Eye,
  FileText,
  LayoutGrid,
  List,
  Mail,
  QrCode,
  RefreshCw,
  Search,
  ShieldCheck,
  Store,
  UserCheck,
  Wrench,
  X,
} from "lucide-react";
import {
  fetchAdminStorePaymentProfiles,
  reviewAdminStorePaymentProfile,
  updateAdminStoreIdentity,
} from "../../api/storePaymentProfiles.ts";
import "./AdminStorePaymentProfilesPage.css";

// -----------------------------------------------------------------------------
// Bilingual Translation Dictionary (ID / EN)
// -----------------------------------------------------------------------------
const DICTIONARY = {
  id: {
    managementEyebrow: "Manajemen Pembayaran Toko",
    pageTitle: "Verifikasi Pembayaran & Payout Toko",
    pageSubtitle:
      "Validasi rekening bank pencairan dana (payout) dan instrumen QRIS toko penjual untuk memastikan kelayakan transaksi penarikan saldo dan penerimaan pesanan.",
    registeredStores: "Toko Terdaftar",
    refresh: "Segarkan",
    kpiActive: "Aktif / Siap Payout",
    kpiActiveHelper: "Rekening terverifikasi aktif",
    kpiPending: "Menunggu Verifikasi",
    kpiPendingHelper: "Pengajuan butuh tindakan admin",
    kpiRevision: "Perlu Revisi",
    kpiRevisionHelper: "Menunggu respons penjual",
    kpiIncomplete: "Belum Lengkap",
    kpiIncompleteHelper: "Profil belum diisi penjual",
    tabQueue: "Antrean Verifikasi",
    tabDirectory: "Direktori Semua Toko",
    emptyQueueTitle: "Antrean Bersih: Tidak Ada Pengajuan Tertunda",
    emptyQueueDesc:
      "Seluruh pengajuan nomor rekening bank dan QRIS toko telah diverifikasi. Pengajuan baru atau pembaruan rekening dari penjual akan otomatis muncul di sini untuk ditinjau.",
    openDirectory: "Buka Direktori Toko",
    searchPlaceholder: "Cari nama toko, pemilik, email, bank, nomor rekening...",
    allStatuses: "Semua Status",
    perPage: "per hal",
    colStore: "Toko & Pemilik",
    colPayout: "Rekening Bank Payout",
    colQris: "QRIS",
    colReadiness: "Kesiapan",
    colStatus: "Status Verifikasi",
    colActions: "Aksi",
    noStoresTitle: "Tidak Ada Toko yang Cocok",
    noStoresDesc: "Coba sesuaikan kata kunci pencarian atau reset filter status.",
    statusActive: "Aktif / Siap Payout",
    statusPending: "Menunggu Review",
    statusRevision: "Perlu Revisi",
    statusIncomplete: "Belum Lengkap",
    storeActive: "AKTIF",
    storeInactive: "NONAKTIF",
    notConfigured: "Belum diatur",
    ready: "Siap",
    reviewBtn: "Review",
    editStoreBtn: "Edit Identitas Toko",
    showingPagination: (start, end, total) => `Menampilkan ${start} - ${end} dari ${total} toko`,
    prev: "Sebelumnya",
    next: "Selanjutnya",
    pageOf: (current, total) => `Hal ${current} / ${total}`,
    // Detail modal
    detailTitle: "Detail Verifikasi Pembayaran & Payout",
    ownerLabel: "Pemilik",
    visitStore: "Kunjungi Etalase Toko (Sisi Pembeli)",
    activeAccountSection: "Rekening Payout Terverifikasi (Aktif)",
    pendingAccountSection: "Pengajuan Perubahan Rekening Baru",
    bankName: "Nama Bank",
    accountNumber: "Nomor Rekening",
    accountHolder: "Nama Pemilik Rekening",
    snapshotStatus: "Status Snapshot",
    sellerNote: "Catatan Penjual",
    adminReviewNote: "Catatan Review Sebelumnya",
    noActiveAccount: "Toko ini belum memiliki rekening payout yang aktif atau terverifikasi.",
    qrisSection: "Instrumen Pembayaran QRIS Toko",
    qrisAttached: "QRIS Terlampir",
    qrisClickToEnlarge: "Klik untuk melihat resolusi penuh",
    noQrisAttached: "Penjual belum mengunggah barcode QRIS untuk toko ini.",
    openQrisImage: "Buka Gambar QRIS",
    readinessSection: "Indikator Kesiapan Toko Penjual",
    close: "Tutup",
    cancel: "Batal",
    approveAccount: "Setujui Rekening",
    requestRevision: "Minta Revisi",
    rejectSubmission: "Tolak Pengajuan",
    deactivateAccount: "Nonaktifkan Rekening",
    activateAccount: "Aktifkan Rekening",
    writeNoteFor: (action) =>
      `Berikan Catatan ${action === "REVISION" ? "Permintaan Revisi" : "Penolakan"}`,
    notePlaceholder:
      "Tuliskan alasan dan instruksi perbaikan yang jelas untuk penjual (akan tampil di dashboard penjual)...",
    confirmReject: "Konfirmasi Tolak",
    sendRevisionRequest: "Kirim Permintaan Revisi",
    sending: "Mengirim...",
    approving: "Menyetujui...",
    copiedToClipboard: "Nomor rekening berhasil disalin!",
    copyAccount: "Salin Nomor Rekening",
    // Edit modal
    editModalTitle: "Edit Identitas Toko",
    storeIdLabel: "ID Toko",
    storeNameLabel: "Nama Toko",
    storeNamePlaceholder: "Masukkan nama toko",
    storeStatusLabel: "Status Operasional Toko",
    statusActiveDesc: "ACTIVE (Toko Buka / Beroperasi)",
    statusInactiveDesc: "INACTIVE (Toko Tutup / Nonaktif)",
    saveChanges: "Simpan Perubahan",
    saving: "Menyimpan...",
    // View Switcher
    viewCard: "Tampilan Kartu",
    viewTable: "Tampilan Tabel",
    loadingTitle: "Memuat Data Profil Pembayaran Toko...",
    loadingSubtitle: "Mengambil data rekening payout dan QRIS toko dari server.",
    errorTitle: "Gagal Memuat Profil Pembayaran",
    retry: "Coba Lagi",
    pillarStore: "Toko",
    pillarShipping: "Pengiriman",
    pillarPayment: "Pembayaran",
    pillarProduct: "Produk",
    viewDetailTooltip: "Lihat detail dan lakukan verifikasi",
  },
  en: {
    managementEyebrow: "Store Payment Management",
    pageTitle: "Store Payment & Payout Verification",
    pageSubtitle:
      "Validate seller store payout bank accounts and QRIS instruments to ensure withdrawal readiness and order reception.",
    registeredStores: "Registered Stores",
    refresh: "Refresh",
    kpiActive: "Active / Payout Ready",
    kpiActiveHelper: "Active verified account",
    kpiPending: "Pending Verification",
    kpiPendingHelper: "Requests require admin action",
    kpiRevision: "Needs Revision",
    kpiRevisionHelper: "Waiting for seller response",
    kpiIncomplete: "Incomplete",
    kpiIncompleteHelper: "Profile not yet filled by seller",
    tabQueue: "Verification Queue",
    tabDirectory: "All Stores Directory",
    emptyQueueTitle: "Clean Queue: No Pending Submissions",
    emptyQueueDesc:
      "All seller bank account and QRIS submissions have been verified. New submissions or account updates from sellers will automatically appear here for review.",
    openDirectory: "Open Store Directory",
    searchPlaceholder: "Search store name, owner, email, bank, account number...",
    allStatuses: "All Statuses",
    perPage: "per page",
    colStore: "Store & Owner",
    colPayout: "Payout Bank Account",
    colQris: "QRIS",
    colReadiness: "Readiness",
    colStatus: "Verification Status",
    colActions: "Actions",
    noStoresTitle: "No Matching Stores Found",
    noStoresDesc: "Try adjusting your search keywords or resetting the status filter.",
    statusActive: "Active / Payout Ready",
    statusPending: "Pending Review",
    statusRevision: "Needs Revision",
    statusIncomplete: "Incomplete",
    storeActive: "ACTIVE",
    storeInactive: "INACTIVE",
    notConfigured: "Not configured",
    ready: "Ready",
    reviewBtn: "Review",
    editStoreBtn: "Edit Store Identity",
    showingPagination: (start, end, total) => `Showing ${start} - ${end} of ${total} stores`,
    prev: "Previous",
    next: "Next",
    pageOf: (current, total) => `Page ${current} of ${total}`,
    // Detail modal
    detailTitle: "Payment & Payout Verification Details",
    ownerLabel: "Owner",
    visitStore: "Visit Storefront (Buyer View)",
    activeAccountSection: "Verified Payout Account (Active)",
    pendingAccountSection: "New Account Change Request",
    bankName: "Bank Name",
    accountNumber: "Account Number",
    accountHolder: "Account Holder Name",
    snapshotStatus: "Snapshot Status",
    sellerNote: "Seller Note",
    adminReviewNote: "Previous Review Note",
    noActiveAccount: "This store does not have an active or verified payout account yet.",
    qrisSection: "Store QRIS Payment Instrument",
    qrisAttached: "QRIS Attached",
    qrisClickToEnlarge: "Click to view full resolution",
    noQrisAttached: "Seller has not uploaded a QRIS barcode for this store.",
    openQrisImage: "Open QRIS Image",
    readinessSection: "Seller Store Readiness Indicator",
    close: "Close",
    cancel: "Cancel",
    approveAccount: "Approve Account",
    requestRevision: "Request Revision",
    rejectSubmission: "Reject Request",
    deactivateAccount: "Deactivate Account",
    activateAccount: "Activate Account",
    writeNoteFor: (action) =>
      `Provide ${action === "REVISION" ? "Revision Request" : "Rejection"} Note`,
    notePlaceholder:
      "Write clear instructions and reasons for the seller (will appear on seller dashboard)...",
    confirmReject: "Confirm Rejection",
    sendRevisionRequest: "Send Revision Request",
    sending: "Sending...",
    approving: "Approving...",
    copiedToClipboard: "Account number copied to clipboard!",
    copyAccount: "Copy Account Number",
    // Edit modal
    editModalTitle: "Edit Store Identity",
    storeIdLabel: "Store ID",
    storeNameLabel: "Store Name",
    storeNamePlaceholder: "Enter store name",
    storeStatusLabel: "Store Operational Status",
    statusActiveDesc: "ACTIVE (Store Open / Operating)",
    statusInactiveDesc: "INACTIVE (Store Closed / Suspended)",
    saveChanges: "Save Changes",
    saving: "Saving...",
    // View Switcher
    viewCard: "Cards View",
    viewTable: "Table View",
    loadingTitle: "Loading Store Payment Profiles...",
    loadingSubtitle: "Fetching payout bank accounts and QRIS records from server.",
    errorTitle: "Failed to Load Payment Profiles",
    retry: "Try Again",
    pillarStore: "Store",
    pillarShipping: "Shipping",
    pillarPayment: "Payment",
    pillarProduct: "Product",
    viewDetailTooltip: "View details and perform verification",
  },
};

const text = (value, fallback = "-") => {
  const normalized = String(value ?? "").trim();
  return normalized || fallback;
};

const percent = (value) => Math.max(0, Math.min(100, Number(value || 0)));

const getRequestStatus = (entry) =>
  String(entry?.pendingRequest?.requestStatus || entry?.workflow?.requestState?.code || "")
    .trim()
    .toUpperCase();

const hasProfileQris = (profile) => Boolean(profile?.qrisImageUrl);

const isCheckoutReady = (entry) => {
  const profile = entry?.paymentProfile;
  return Boolean(profile?.isActive && (profile?.readiness?.isReady || hasProfileQris(profile)));
};

const getLane = (entry, d) => {
  const requestStatus = getRequestStatus(entry);
  const profile = entry?.paymentProfile;
  const governance = entry?.workflow?.governance || {};
  const hasSubmittedRequest = requestStatus === "SUBMITTED";

  if (hasSubmittedRequest || governance.canApprovePromotion) {
    return { key: "pending", label: d.statusPending, tone: "pending", action: true };
  }
  if (requestStatus === "NEEDS_REVISION") {
    return { key: "revision", label: d.statusRevision, tone: "revision", action: false };
  }
  if (isCheckoutReady(entry)) {
    return { key: "active", label: d.statusActive, tone: "active", action: false };
  }
  return { key: "incomplete", label: d.statusIncomplete, tone: "incomplete", action: false };
};

const getReadinessItems = (entry, d, currentLang) => {
  const checklist = Array.isArray(entry?.workspaceReadiness?.checklist)
    ? entry.workspaceReadiness.checklist
    : [];
  const byText = (needle) =>
    checklist.find((item) => String(item.label || item.key || "").toLowerCase().includes(needle));

  const store = byText("store");
  const shipping = byText("shipping");
  const payment = byText("payment");
  const product = byText("product");

  return [
    {
      label: d.pillarStore,
      value: store?.status?.label || entry?.store?.status || (currentLang === "en" ? "Active" : "Aktif"),
      tone: store?.status?.tone || "neutral",
    },
    {
      label: d.pillarShipping,
      value: shipping?.status?.label || (currentLang === "en" ? "Needs Update" : "Perlu Update"),
      tone: shipping?.status?.tone || "warning",
    },
    {
      label: d.pillarPayment,
      value: payment?.status?.label || (isCheckoutReady(entry) ? d.ready : d.notConfigured),
      tone: isCheckoutReady(entry) ? "success" : "danger",
    },
    {
      label: d.pillarProduct,
      value: product?.status?.label || (currentLang === "en" ? "None Yet" : "Belum Ada"),
      tone: product?.status?.tone || "warning",
    },
  ];
};

export default function AdminStorePaymentProfilesPage() {
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const { i18n } = useTranslation("admin");

  // Automatic Language Detection & Synchronization
  const [currentLang, setCurrentLang] = useState(() => {
    if (typeof window === "undefined") return "id";
    try {
      const stored = window.localStorage.getItem("adminLanguage");
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed?.isoCode) return parsed.isoCode.toLowerCase().startsWith("en") ? "en" : "id";
      }
    } catch {}
    const i18nLang = i18n?.language || "";
    return i18nLang.toLowerCase().startsWith("en") ? "en" : "id";
  });

  useEffect(() => {
    const handleLangChange = (e) => {
      const iso = e?.detail?.isoCode || "";
      if (iso) {
        setCurrentLang(iso.toLowerCase().startsWith("en") ? "en" : "id");
      } else {
        const i18nLang = i18n?.language || "";
        setCurrentLang(i18nLang.toLowerCase().startsWith("en") ? "en" : "id");
      }
    };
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

  useEffect(() => {
    if (i18n?.language) {
      const iso = i18n.language.toLowerCase();
      setCurrentLang(iso.startsWith("en") ? "en" : "id");
    }
  }, [i18n?.language]);

  const d = DICTIONARY[currentLang] || DICTIONARY.id;

  const [activeTab, setActiveTab] = useState("directory"); // "queue" | "directory"
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [copiedAccount, setCopiedAccount] = useState(null);

  // Modals state
  const [selectedStoreForReview, setSelectedStoreForReview] = useState(null);
  const [selectedStoreForIdentity, setSelectedStoreForIdentity] = useState(null);
  const [lightboxImageUrl, setLightboxImageUrl] = useState(null);
  const [reviewDraft, setReviewDraft] = useState({ action: null, note: "" });

  const profilesQuery = useQuery({
    queryKey: ["admin-store-payment-profiles"],
    queryFn: fetchAdminStorePaymentProfiles,
  });

  const reviewMutation = useMutation({
    mutationFn: ({ storeId, payload }) => reviewAdminStorePaymentProfile(storeId, payload),
    onSuccess: async () => {
      toast.success(
        currentLang === "en"
          ? "Store payment status updated successfully"
          : "Status pembayaran toko berhasil diperbarui"
      );
      setSelectedStoreForReview(null);
      setReviewDraft({ action: null, note: "" });
      await queryClient.invalidateQueries({ queryKey: ["admin-store-payment-profiles"] });
      profilesQuery.refetch();
    },
    onError: (error) => {
      toast.error(
        error?.response?.data?.message ||
          error?.message ||
          (currentLang === "en" ? "Failed to update payment status." : "Gagal memperbarui status pembayaran.")
      );
    },
  });

  const identityMutation = useMutation({
    mutationFn: ({ storeId, payload }) => updateAdminStoreIdentity(storeId, payload),
    onSuccess: async () => {
      toast.success(
        currentLang === "en"
          ? "Store identity updated successfully"
          : "Identitas toko berhasil diperbarui"
      );
      setSelectedStoreForIdentity(null);
      await queryClient.invalidateQueries({ queryKey: ["admin-store-payment-profiles"] });
      profilesQuery.refetch();
    },
    onError: (error) => {
      toast.error(
        error?.response?.data?.message ||
          error?.message ||
          (currentLang === "en" ? "Failed to update store identity." : "Gagal memperbarui identitas toko.")
      );
    },
  });

  const rawItems = useMemo(
    () => (Array.isArray(profilesQuery.data) ? profilesQuery.data.filter((item) => item?.store?.id) : []),
    [profilesQuery.data]
  );

  const summary = useMemo(() => {
    const active = rawItems.filter((entry) => getLane(entry, d).key === "active").length;
    const pending = rawItems.filter((entry) => getLane(entry, d).key === "pending").length;
    const followUp = rawItems.filter((entry) => getLane(entry, d).key === "revision").length;
    const setup = rawItems.filter((entry) => getLane(entry, d).key === "incomplete").length;
    return { active, pending, followUp, setup, total: rawItems.length };
  }, [rawItems, d]);

  // Stores in queue
  const queueItems = useMemo(() => {
    return rawItems.filter((entry) => getLane(entry, d).key === "pending");
  }, [rawItems, d]);

  // Filtered and searched stores for directory
  const filteredDirectoryItems = useMemo(() => {
    let result = rawItems;

    if (filterStatus !== "all") {
      result = result.filter((entry) => getLane(entry, d).key === filterStatus);
    }

    if (search.trim()) {
      const q = search.trim().toLowerCase();
      result = result.filter((entry) => {
        const storeName = String(entry.store?.name || "").toLowerCase();
        const storeSlug = String(entry.store?.slug || "").toLowerCase();
        const ownerName = String(entry.owner?.name || "").toLowerCase();
        const ownerEmail = String(entry.owner?.email || "").toLowerCase();
        const bankName = String(
          entry.paymentProfile?.bankName || entry.pendingRequest?.bankName || ""
        ).toLowerCase();
        const accountNum = String(
          entry.paymentProfile?.accountNumber || entry.pendingRequest?.accountNumber || ""
        ).toLowerCase();
        const accountHolder = String(
          entry.paymentProfile?.accountHolderName || entry.pendingRequest?.accountHolderName || ""
        ).toLowerCase();
        return (
          storeName.includes(q) ||
          storeSlug.includes(q) ||
          ownerName.includes(q) ||
          ownerEmail.includes(q) ||
          bankName.includes(q) ||
          accountNum.includes(q) ||
          accountHolder.includes(q)
        );
      });
    }

    return result;
  }, [rawItems, filterStatus, search, d]);

  // Pagination slice
  const paginatedItems = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredDirectoryItems.slice(start, start + pageSize);
  }, [filteredDirectoryItems, page, pageSize]);

  const totalPages = Math.max(1, Math.ceil(filteredDirectoryItems.length / pageSize));

  const handleReviewAction = (storeId, action, note = "") => {
    reviewMutation.mutate({
      storeId,
      payload: {
        action,
        decision: action,
        status: action,
        note: note || null,
        adminNote: note || null,
        reviewNote: note || null,
      },
    });
  };

  const handleCopyAccount = (accountNum) => {
    if (!accountNum) return;
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(accountNum);
    } else {
      const el = document.createElement("textarea");
      el.value = accountNum;
      document.body.appendChild(el);
      el.select();
      document.execCommand("copy");
      document.body.removeChild(el);
    }
    setCopiedAccount(accountNum);
    toast.success(d.copiedToClipboard);
    setTimeout(() => {
      setCopiedAccount(null);
    }, 2000);
  };

  if (profilesQuery.isLoading) {
    return (
      <div className="admin-store-payment-profiles-page">
        <div className="aspp-empty-queue">
          <RefreshCw size={32} className="aspp-spinner mb-3" />
          <h3>{d.loadingTitle}</h3>
          <p>{d.loadingSubtitle}</p>
        </div>
      </div>
    );
  }

  if (profilesQuery.isError) {
    return (
      <div className="admin-store-payment-profiles-page">
        <div className="aspp-empty-queue aspp-empty-queue--error">
          <AlertTriangle size={36} className="text-red-500 mb-2" />
          <h3>{d.errorTitle}</h3>
          <p>{profilesQuery.error?.message || "Terjadi kesalahan pada sambungan server."}</p>
          <button
            type="button"
            className="aspp-btn aspp-btn--primary"
            style={{ marginTop: 16 }}
            onClick={() => profilesQuery.refetch()}
          >
            <RefreshCw size={14} /> {d.retry}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="admin-store-payment-profiles-page">
      {/* Header & KPI Card */}
      <section className="aspp-header-card">
        <div className="aspp-header-top">
          <div>
            <span className="aspp-eyebrow">
              <Building2 size={13} />
              {d.managementEyebrow}
            </span>
            <h1 className="aspp-title">{d.pageTitle}</h1>
          </div>

          <div className="aspp-header-actions">
            <span className="aspp-badge-count">
              <Store size={14} />
              {summary.total} {d.registeredStores}
            </span>
            <button
              type="button"
              className="aspp-btn-refresh"
              onClick={() => {
                profilesQuery.refetch();
                toast.success(currentLang === "en" ? "Data refreshed" : "Data diperbarui");
              }}
            >
              <RefreshCw size={14} />
              {d.refresh}
            </button>
          </div>
        </div>

        {/* KPIs */}
        <div className="aspp-kpis-grid">
          <div className="aspp-kpi-card aspp-kpi-card--green">
            <div className="aspp-kpi-icon">
              <CheckCircle2 size={22} />
            </div>
            <div className="aspp-kpi-content">
              <span className="aspp-kpi-val">{summary.active}</span>
              <span className="aspp-kpi-lbl">{d.kpiActive}</span>
            </div>
          </div>

          <div
            className={`aspp-kpi-card aspp-kpi-card--amber ${
              summary.pending > 0 ? "aspp-kpi-highlight" : ""
            }`}
          >
            <div className="aspp-kpi-icon">
              <Clock3 size={22} />
            </div>
            <div className="aspp-kpi-content">
              <span className="aspp-kpi-val">{summary.pending}</span>
              <span className="aspp-kpi-lbl">{d.kpiPending}</span>
            </div>
          </div>

          <div className="aspp-kpi-card aspp-kpi-card--blue">
            <div className="aspp-kpi-icon">
              <FileText size={22} />
            </div>
            <div className="aspp-kpi-content">
              <span className="aspp-kpi-val">{summary.followUp}</span>
              <span className="aspp-kpi-lbl">{d.kpiRevision}</span>
            </div>
          </div>

          <div className="aspp-kpi-card aspp-kpi-card--purple">
            <div className="aspp-kpi-icon">
              <Wrench size={22} />
            </div>
            <div className="aspp-kpi-content">
              <span className="aspp-kpi-val">{summary.setup}</span>
              <span className="aspp-kpi-lbl">{d.kpiIncomplete}</span>
            </div>
          </div>
        </div>
      </section>

      {/* Tabs Bar */}
      <div className="aspp-tabs-bar" role="tablist">
        <button
          type="button"
          className={`aspp-tab-btn ${activeTab === "queue" ? "is-active" : ""}`}
          onClick={() => setActiveTab("queue")}
        >
          <Clock3 size={16} />
          {d.tabQueue}
          <span
            className={`aspp-tab-badge ${
              summary.pending > 0 ? "aspp-tab-badge--highlight" : ""
            }`}
          >
            {summary.pending}
          </span>
        </button>

        <button
          type="button"
          className={`aspp-tab-btn ${activeTab === "directory" ? "is-active" : ""}`}
          onClick={() => setActiveTab("directory")}
        >
          <Store size={16} />
          {d.tabDirectory}
          <span className="aspp-tab-badge">{summary.total}</span>
        </button>
      </div>

      {/* TAB 1: PENDING QUEUE */}
      {activeTab === "queue" && (
        <div className="aspp-queue-container">
          {queueItems.length === 0 ? (
            <div className="aspp-empty-queue">
              <div className="aspp-empty-queue-icon">
                <ShieldCheck size={28} />
              </div>
              <h3>{d.emptyQueueTitle}</h3>
              <p>{d.emptyQueueDesc}</p>
              <button
                type="button"
                className="aspp-btn aspp-btn--secondary"
                style={{ marginTop: 16 }}
                onClick={() => setActiveTab("directory")}
              >
                {d.openDirectory}
              </button>
            </div>
          ) : (
            queueItems.map((entry) => {
              const req = entry.pendingRequest;
              const storeId = entry.store?.id;
              const isBusy =
                reviewMutation.isPending && Number(reviewMutation.variables?.storeId) === Number(storeId);

              return (
                <article key={storeId} className="aspp-queue-card">
                  <div className="aspp-queue-card-head">
                    <div className="aspp-queue-store-info">
                      <div className="aspp-store-avatar">
                        {String(entry.store?.name || "T")[0].toUpperCase()}
                      </div>
                      <div className="aspp-queue-store-title">
                        <h4>{text(entry.store?.name, "Toko")}</h4>
                        <p>
                          {d.ownerLabel}: {text(entry.owner?.name || entry.owner?.email)}
                        </p>
                      </div>
                    </div>

                    <div className="aspp-actions-group">
                      <span className="aspp-badge aspp-badge--pending">
                        <Clock3 size={12} /> {d.statusPending}
                      </span>
                    </div>
                  </div>

                  {/* Submission Details Grid */}
                  <div className="aspp-queue-grid">
                    <div className="aspp-queue-col">
                      <span className="aspp-queue-col-title">{d.pendingAccountSection}</span>
                      <div className="aspp-queue-detail-row">
                        <span>{d.bankName}:</span>
                        <strong>{text(req?.bankName)}</strong>
                      </div>
                      <div className="aspp-queue-detail-row">
                        <span>{d.accountNumber}:</span>
                        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                          <strong className="aspp-account-num">{text(req?.accountNumber)}</strong>
                          {req?.accountNumber && (
                            <button
                              type="button"
                              className="aspp-copy-btn"
                              onClick={() => handleCopyAccount(req.accountNumber)}
                              title={d.copyAccount}
                            >
                              {copiedAccount === req.accountNumber ? <Check size={11} /> : <Copy size={11} />}
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="aspp-queue-detail-row">
                        <span>{d.accountHolder}:</span>
                        <strong>{text(req?.accountHolderName)}</strong>
                      </div>
                    </div>

                    <div className="aspp-queue-col">
                      <span className="aspp-queue-col-title">{d.qrisSection}</span>
                      {req?.qrisImageUrl ? (
                        <div
                          className="aspp-queue-qris-box"
                          onClick={() => setLightboxImageUrl(req.qrisImageUrl)}
                          title={d.qrisClickToEnlarge}
                        >
                          <img
                            src={req.qrisImageUrl}
                            alt="QRIS Diajukan"
                            className="aspp-queue-qris-thumb"
                          />
                          <div>
                            <strong style={{ display: "block", fontSize: 13 }}>{d.qrisAttached}</strong>
                            <span style={{ fontSize: 11, color: "var(--aspp-primary)" }}>
                              {d.qrisClickToEnlarge}
                            </span>
                          </div>
                        </div>
                      ) : (
                        <span style={{ fontSize: 13, color: "var(--aspp-muted)" }}>
                          {d.noQrisAttached}
                        </span>
                      )}
                    </div>

                    {req?.sellerNote && (
                      <div className="aspp-queue-col" style={{ gridColumn: "1 / -1" }}>
                        <span className="aspp-queue-col-title">{d.sellerNote}:</span>
                        <div className="aspp-note-box aspp-note-box--info">{req.sellerNote}</div>
                      </div>
                    )}
                  </div>

                  {/* Action Buttons */}
                  <div className="aspp-queue-actions">
                    <button
                      type="button"
                      className="aspp-btn aspp-btn--secondary"
                      onClick={() => setSelectedStoreForReview(entry)}
                    >
                      <Eye size={14} /> {d.reviewBtn}
                    </button>

                    <button
                      type="button"
                      className="aspp-btn aspp-btn--danger-outline"
                      disabled={isBusy}
                      onClick={() => {
                        setSelectedStoreForReview(entry);
                        setReviewDraft({ action: "REJECTED", note: "" });
                      }}
                    >
                      {d.rejectSubmission}
                    </button>

                    <button
                      type="button"
                      className="aspp-btn aspp-btn--secondary"
                      disabled={isBusy}
                      onClick={() => {
                        setSelectedStoreForReview(entry);
                        setReviewDraft({ action: "REVISION", note: "" });
                      }}
                    >
                      {d.requestRevision}
                    </button>

                    <button
                      type="button"
                      className="aspp-btn aspp-btn--success"
                      disabled={isBusy}
                      onClick={() => handleReviewAction(storeId, "APPROVE")}
                    >
                      <CheckCircle2 size={14} />
                      {isBusy ? d.approving : d.approveAccount}
                    </button>
                  </div>
                </article>
              );
            })
          )}
        </div>
      )}

      {/* TAB 2: ALL STORES DIRECTORY */}
      {activeTab === "directory" && (
        <div className="aspp-directory-container">
          {/* Filter Toolbar */}
          <div className="aspp-filter-toolbar">
            <div className="aspp-search-box">
              <Search size={16} className="aspp-search-icon" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder={d.searchPlaceholder}
                className="aspp-search-input"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setPage(1);
                  }}
                  className="aspp-search-clear"
                  aria-label="Clear search"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            <div className="aspp-filters-right">
              <select
                value={filterStatus}
                onChange={(e) => {
                  setFilterStatus(e.target.value);
                  setPage(1);
                }}
                className="aspp-select"
                aria-label="Filter status"
              >
                <option value="all">
                  {d.allStatuses} ({summary.total})
                </option>
                <option value="active">
                  {d.statusActive} ({summary.active})
                </option>
                <option value="pending">
                  {d.statusPending} ({summary.pending})
                </option>
                <option value="revision">
                  {d.statusRevision} ({summary.followUp})
                </option>
                <option value="incomplete">
                  {d.statusIncomplete} ({summary.setup})
                </option>
              </select>

              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPage(1);
                }}
                className="aspp-select aspp-select--compact"
                aria-label="Page size"
              >
                <option value={10}>10 {d.perPage}</option>
                <option value={25}>25 {d.perPage}</option>
                <option value={50}>50 {d.perPage}</option>
              </select>
            </div>
          </div>

          {/* Table Card (100% Full-Width Fit, No Horizontal Scroll on Desktop) */}
          <div className="aspp-table-card">
            <div className="aspp-table-responsive">
              <table className="aspp-table">
                <thead>
                  <tr>
                    <th className="aspp-col-store">{d.colStore}</th>
                    <th className="aspp-col-payout">{d.colPayout}</th>
                    <th className="aspp-col-qris">{d.colQris}</th>
                    <th className="aspp-col-readiness">{d.colReadiness}</th>
                    <th className="aspp-col-status">{d.colStatus}</th>
                    <th className="aspp-col-actions">{d.colActions}</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedItems.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="aspp-empty-td">
                        <Store size={36} className="aspp-empty-icon" />
                        <h4>{d.noStoresTitle}</h4>
                        <p>{d.noStoresDesc}</p>
                      </td>
                    </tr>
                  ) : (
                    paginatedItems.map((entry) => {
                      const profile = entry.paymentProfile;
                      const pending = entry.pendingRequest;
                      const lane = getLane(entry, d);
                      const readinessPct = percent(entry.workspaceReadiness?.completionPercent);
                      const qrisUrl = profile?.qrisImageUrl || pending?.qrisImageUrl;
                      const bankName = profile?.bankName || pending?.bankName;
                      const accNum = profile?.accountNumber || pending?.accountNumber;
                      const accHolder = profile?.accountHolderName || pending?.accountHolderName;
                      const isStoreActive =
                        String(entry.store?.status || "").toUpperCase() === "ACTIVE";

                      return (
                        <tr key={entry.store?.id}>
                          {/* Column 1: Store & Owner */}
                          <td className="aspp-col-store">
                            <div className="aspp-store-cell">
                              <div className="aspp-store-avatar">
                                {String(entry.store?.name || "T")[0].toUpperCase()}
                              </div>
                              <div className="aspp-owner-cell">
                                <div className="aspp-store-name-line">
                                  {entry.store?.slug ? (
                                    <a
                                      href={`/store/${encodeURIComponent(entry.store.slug)}`}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="aspp-store-title-link"
                                      title={d.visitStore}
                                    >
                                      <span className="aspp-store-name">{text(entry.store?.name, "Toko")}</span>
                                      <ExternalLink size={10} className="aspp-store-title-icon" />
                                    </a>
                                  ) : (
                                    <span className="aspp-store-name" title={text(entry.store?.name)}>
                                      {text(entry.store?.name, "Toko")}
                                    </span>
                                  )}
                                  <span
                                    className={`aspp-badge aspp-badge--store-${
                                      isStoreActive ? "active" : "inactive"
                                    }`}
                                  >
                                    {isStoreActive ? d.storeActive : d.storeInactive}
                                  </span>
                                </div>
                                <span
                                  className="aspp-owner-email"
                                  title={`${text(entry.owner?.name)} • ${text(entry.owner?.email)}`}
                                >
                                  {text(entry.owner?.name)} • {text(entry.owner?.email)}
                                </span>
                              </div>
                            </div>
                          </td>

                          {/* Column 2: Bank Payout & Account (Unified) */}
                          <td className="aspp-col-payout">
                            {accNum ? (
                              <div className="aspp-payout-cell">
                                <div className="aspp-payout-row">
                                  {bankName && (
                                    <span className="aspp-bank-badge" title={bankName}>
                                      <Building2 size={11} /> {bankName}
                                    </span>
                                  )}
                                  <span className="aspp-account-num" title={accNum}>
                                    {accNum}
                                  </span>
                                  <button
                                    type="button"
                                    className="aspp-copy-btn"
                                    onClick={() => handleCopyAccount(accNum)}
                                    title={d.copyAccount}
                                  >
                                    {copiedAccount === accNum ? <Check size={11} /> : <Copy size={11} />}
                                  </button>
                                </div>
                                <span
                                  className="aspp-holder-name"
                                  title={`a.n. ${text(accHolder)}`}
                                >
                                  a.n. {text(accHolder)}
                                </span>
                              </div>
                            ) : (
                              <span className="aspp-not-configured">{d.notConfigured}</span>
                            )}
                          </td>

                          {/* Column 3: QRIS */}
                          <td className="aspp-col-qris">
                            {qrisUrl ? (
                              <img
                                src={qrisUrl}
                                alt="QRIS Toko"
                                className="aspp-qris-thumb-mini"
                                onClick={() => setLightboxImageUrl(qrisUrl)}
                                title={d.qrisClickToEnlarge}
                              />
                            ) : (
                              <span className="aspp-qris-empty">—</span>
                            )}
                          </td>

                          {/* Column 4: Readiness */}
                          <td className="aspp-col-readiness">
                            <div className="aspp-readiness-box" title={`Kesiapan: ${readinessPct}%`}>
                              <div className="aspp-readiness-label">
                                <span>{d.ready}</span>
                                <strong>{readinessPct}%</strong>
                              </div>
                              <div className="aspp-progress-bar">
                                <div
                                  className="aspp-progress-fill"
                                  style={{
                                    width: `${readinessPct}%`,
                                    background:
                                      readinessPct === 100
                                        ? "var(--aspp-success)"
                                        : readinessPct >= 50
                                        ? "var(--aspp-orange)"
                                        : "var(--aspp-primary)",
                                  }}
                                />
                              </div>
                            </div>
                          </td>

                          {/* Column 5: Status */}
                          <td className="aspp-col-status">
                            <span className={`aspp-badge aspp-badge--${lane.tone}`}>
                              {lane.key === "active" && <CheckCircle2 size={12} />}
                              {lane.key === "pending" && <Clock3 size={12} />}
                              {lane.key === "revision" && <FileText size={12} />}
                              {lane.key === "incomplete" && <Wrench size={12} />}
                              {lane.label}
                            </span>
                          </td>

                          {/* Column 6: Actions */}
                          <td className="aspp-col-actions">
                            <div className="aspp-actions-group">
                              <button
                                type="button"
                                className="aspp-btn-review"
                                onClick={() => {
                                  setSelectedStoreForReview(entry);
                                  setReviewDraft({ action: null, note: "" });
                                }}
                                title={d.viewDetailTooltip}
                              >
                                <Eye size={12} />
                                {d.reviewBtn}
                              </button>

                              <button
                                type="button"
                                className="aspp-btn-icon"
                                onClick={() => setSelectedStoreForIdentity(entry)}
                                title={d.editStoreBtn}
                              >
                                <Edit3 size={13} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Mobile / Tablet Responsive Cards View (Shown on screens < 768px) */}
            <div className="aspp-cards-mobile-view">
              {paginatedItems.map((entry) => {
                const profile = entry.paymentProfile;
                const pending = entry.pendingRequest;
                const lane = getLane(entry, d);
                const readinessPct = percent(entry.workspaceReadiness?.completionPercent);
                const qrisUrl = profile?.qrisImageUrl || pending?.qrisImageUrl;
                const bankName = profile?.bankName || pending?.bankName;
                const accNum = profile?.accountNumber || pending?.accountNumber;
                const accHolder = profile?.accountHolderName || pending?.accountHolderName;
                const isStoreActive = String(entry.store?.status || "").toUpperCase() === "ACTIVE";

                return (
                  <div key={entry.store?.id} className="aspp-mobile-card">
                    <div className="aspp-mobile-card-top">
                      <div className="aspp-store-cell">
                        <div className="aspp-store-avatar">
                          {String(entry.store?.name || "T")[0].toUpperCase()}
                        </div>
                        <div className="aspp-owner-cell">
                          <div className="aspp-store-name-line">
                            <span className="aspp-store-name">{text(entry.store?.name, "Toko")}</span>
                            <span
                              className={`aspp-badge aspp-badge--store-${
                                isStoreActive ? "active" : "inactive"
                              }`}
                            >
                              {isStoreActive ? d.storeActive : d.storeInactive}
                            </span>
                          </div>
                          <span className="aspp-owner-email">
                            {text(entry.owner?.name)} • {text(entry.owner?.email)}
                          </span>
                        </div>
                      </div>

                      <span className={`aspp-badge aspp-badge--${lane.tone}`}>{lane.label}</span>
                    </div>

                    <div className="aspp-mobile-card-body">
                      <div className="aspp-mobile-card-row">
                        <span className="aspp-mobile-row-label">{d.colPayout}:</span>
                        {accNum ? (
                          <div className="aspp-payout-cell">
                            <div className="aspp-payout-row">
                              {bankName && (
                                <span className="aspp-bank-badge">
                                  <Building2 size={11} /> {bankName}
                                </span>
                              )}
                              <span className="aspp-account-num">{accNum}</span>
                              <button
                                type="button"
                                className="aspp-copy-btn"
                                onClick={() => handleCopyAccount(accNum)}
                                title={d.copyAccount}
                              >
                                {copiedAccount === accNum ? <Check size={11} /> : <Copy size={11} />}
                              </button>
                            </div>
                            <span className="aspp-holder-name">a.n. {text(accHolder)}</span>
                          </div>
                        ) : (
                          <span className="aspp-not-configured">{d.notConfigured}</span>
                        )}
                      </div>

                      {qrisUrl && (
                        <div className="aspp-mobile-card-row">
                          <span className="aspp-mobile-row-label">QRIS:</span>
                          <img
                            src={qrisUrl}
                            alt="QRIS"
                            className="aspp-qris-thumb-mini"
                            onClick={() => setLightboxImageUrl(qrisUrl)}
                          />
                        </div>
                      )}

                      <div className="aspp-mobile-card-row">
                        <span className="aspp-mobile-row-label">{d.colReadiness}:</span>
                        <div className="aspp-readiness-box" style={{ width: 110 }}>
                          <div className="aspp-readiness-label">
                            <span>{d.ready}</span>
                            <strong>{readinessPct}%</strong>
                          </div>
                          <div className="aspp-progress-bar">
                            <div
                              className="aspp-progress-fill"
                              style={{
                                width: `${readinessPct}%`,
                                background:
                                  readinessPct === 100
                                    ? "var(--aspp-success)"
                                    : readinessPct >= 50
                                    ? "var(--aspp-orange)"
                                    : "var(--aspp-primary)",
                              }}
                            />
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="aspp-mobile-card-footer">
                      <button
                        type="button"
                        className="aspp-btn aspp-btn--secondary aspp-btn--sm"
                        onClick={() => setSelectedStoreForIdentity(entry)}
                      >
                        <Edit3 size={13} /> {d.editStoreBtn}
                      </button>

                      <button
                        type="button"
                        className="aspp-btn aspp-btn--primary aspp-btn--sm"
                        onClick={() => {
                          setSelectedStoreForReview(entry);
                          setReviewDraft({ action: null, note: "" });
                        }}
                      >
                        <Eye size={13} /> {d.reviewBtn}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Pagination */}
            {filteredDirectoryItems.length > 0 && (
              <div className="aspp-pagination">
                <span className="aspp-pagination-info">
                  {d.showingPagination(
                    (page - 1) * pageSize + 1,
                    Math.min(page * pageSize, filteredDirectoryItems.length),
                    filteredDirectoryItems.length
                  )}
                </span>

                <div className="aspp-pagination-btns">
                  <button
                    type="button"
                    className="aspp-page-btn"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    <ChevronLeft size={14} /> {d.prev}
                  </button>

                  <span className="aspp-page-current">
                    {d.pageOf(page, totalPages)}
                  </span>

                  <button
                    type="button"
                    className="aspp-page-btn"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  >
                    {d.next} <ChevronRight size={14} />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* DETAIL & REVIEW MODAL (Professional Layout, Side-by-Side Comparison & Public Store Link) */}
      {selectedStoreForReview && (
        <div className="aspp-modal-overlay" onClick={() => setSelectedStoreForReview(null)}>
          <div className="aspp-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="aspp-modal-head">
              <div className="aspp-modal-title">
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <div className="aspp-store-avatar">
                    {String(selectedStoreForReview.store?.name || "T")[0].toUpperCase()}
                  </div>
                  <div>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <h3>{text(selectedStoreForReview.store?.name, "Detail Toko")}</h3>
                      <span
                        className={`aspp-badge aspp-badge--store-${
                          String(selectedStoreForReview.store?.status || "").toUpperCase() === "ACTIVE"
                            ? "active"
                            : "inactive"
                        }`}
                      >
                        {String(selectedStoreForReview.store?.status || "").toUpperCase() === "ACTIVE"
                          ? d.storeActive
                          : d.storeInactive}
                      </span>
                    </div>
                    <div className="aspp-modal-subline">
                      <span>
                        {d.ownerLabel}: {text(selectedStoreForReview.owner?.name)}
                      </span>
                      {selectedStoreForReview.owner?.email && (
                        <a
                          href={`mailto:${selectedStoreForReview.owner.email}`}
                          className="aspp-owner-link"
                          title="Kirim email ke pemilik toko"
                        >
                          <Mail size={12} /> {selectedStoreForReview.owner.email}
                        </a>
                      )}
                    </div>
                  </div>
                </div>

                {/* Direct Link to Buyer Storefront (Client-Seller-Admin Bridge) */}
                {selectedStoreForReview.store?.slug && (
                  <a
                    href={`/store/${selectedStoreForReview.store.slug}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="aspp-client-store-btn"
                    title={d.visitStore}
                  >
                    <ExternalLink size={13} />
                    {d.visitStore}
                  </a>
                )}
              </div>
              <button
                type="button"
                className="aspp-modal-close"
                onClick={() => setSelectedStoreForReview(null)}
                aria-label={d.close}
              >
                <X size={20} />
              </button>
            </div>

            <div className="aspp-modal-body">
              {/* Section 1: Active Verified Account */}
              <div className="aspp-section-card">
                <div className="aspp-section-header">
                  <span className="aspp-section-title">
                    <CreditCard size={15} /> {d.activeAccountSection}
                  </span>
                  {selectedStoreForReview.paymentProfile?.isActive && (
                    <span className="aspp-badge aspp-badge--active">
                      <CheckCircle2 size={12} /> {d.storeActive}
                    </span>
                  )}
                </div>

                {selectedStoreForReview.paymentProfile ? (
                  <div className="aspp-kv-grid">
                    <div className="aspp-kv-item">
                      <span>{d.bankName}:</span>
                      <strong>{text(selectedStoreForReview.paymentProfile.bankName)}</strong>
                    </div>
                    <div className="aspp-kv-item">
                      <span>{d.accountNumber}:</span>
                      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                        <strong className="aspp-account-num">
                          {text(selectedStoreForReview.paymentProfile.accountNumber)}
                        </strong>
                        {selectedStoreForReview.paymentProfile.accountNumber && (
                          <button
                            type="button"
                            className="aspp-copy-btn"
                            onClick={() =>
                              handleCopyAccount(selectedStoreForReview.paymentProfile.accountNumber)
                            }
                            title={d.copyAccount}
                          >
                            {copiedAccount === selectedStoreForReview.paymentProfile.accountNumber ? (
                              <Check size={11} />
                            ) : (
                              <Copy size={11} />
                            )}
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="aspp-kv-item">
                      <span>{d.accountHolder}:</span>
                      <strong>{text(selectedStoreForReview.paymentProfile.accountHolderName)}</strong>
                    </div>
                    <div className="aspp-kv-item">
                      <span>{d.snapshotStatus}:</span>
                      <strong
                        style={{
                          color: selectedStoreForReview.paymentProfile.isActive
                            ? "var(--aspp-success)"
                            : "var(--aspp-danger)",
                        }}
                      >
                        {selectedStoreForReview.paymentProfile.isActive ? d.storeActive : d.storeInactive}
                      </strong>
                    </div>
                  </div>
                ) : (
                  <div className="aspp-note-box aspp-note-box--warning">{d.noActiveAccount}</div>
                )}
              </div>

              {/* Section 2: Proposed New Account Submission if any */}
              {selectedStoreForReview.pendingRequest && (
                <div className="aspp-section-card aspp-section-card--pending">
                  <div className="aspp-section-header">
                    <span className="aspp-section-title" style={{ color: "var(--aspp-orange)" }}>
                      <Clock3 size={15} /> {d.pendingAccountSection}
                    </span>
                    <span className="aspp-badge aspp-badge--pending">
                      <Clock3 size={12} /> {getRequestStatus(selectedStoreForReview)}
                    </span>
                  </div>

                  <div className="aspp-kv-grid">
                    <div className="aspp-kv-item">
                      <span>{d.bankName}:</span>
                      <strong>{text(selectedStoreForReview.pendingRequest.bankName)}</strong>
                    </div>
                    <div className="aspp-kv-item">
                      <span>{d.accountNumber}:</span>
                      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                        <strong className="aspp-account-num">
                          {text(selectedStoreForReview.pendingRequest.accountNumber)}
                        </strong>
                        {selectedStoreForReview.pendingRequest.accountNumber && (
                          <button
                            type="button"
                            className="aspp-copy-btn"
                            onClick={() =>
                              handleCopyAccount(selectedStoreForReview.pendingRequest.accountNumber)
                            }
                            title={d.copyAccount}
                          >
                            {copiedAccount === selectedStoreForReview.pendingRequest.accountNumber ? (
                              <Check size={11} />
                            ) : (
                              <Copy size={11} />
                            )}
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="aspp-kv-item">
                      <span>{d.accountHolder}:</span>
                      <strong>{text(selectedStoreForReview.pendingRequest.accountHolderName)}</strong>
                    </div>
                    <div className="aspp-kv-item">
                      <span>Status Pengajuan:</span>
                      <strong style={{ color: "var(--aspp-orange)" }}>
                        {getRequestStatus(selectedStoreForReview)}
                      </strong>
                    </div>
                  </div>

                  {selectedStoreForReview.pendingRequest.sellerNote && (
                    <div style={{ marginTop: 8 }}>
                      <span className="aspp-field-sublabel">{d.sellerNote}:</span>
                      <div className="aspp-note-box aspp-note-box--info" style={{ marginTop: 4 }}>
                        {selectedStoreForReview.pendingRequest.sellerNote}
                      </div>
                    </div>
                  )}

                  {selectedStoreForReview.pendingRequest.adminReviewNote && (
                    <div style={{ marginTop: 8 }}>
                      <span className="aspp-field-sublabel">{d.adminReviewNote}:</span>
                      <div className="aspp-note-box aspp-note-box--warning" style={{ marginTop: 4 }}>
                        {selectedStoreForReview.pendingRequest.adminReviewNote}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Section 3: QRIS Preview */}
              <div className="aspp-section-card">
                <span className="aspp-section-title">
                  <QrCode size={15} /> {d.qrisSection}
                </span>

                {selectedStoreForReview.paymentProfile?.qrisImageUrl ||
                selectedStoreForReview.pendingRequest?.qrisImageUrl ? (
                  <div className="aspp-modal-qris-container">
                    <img
                      src={
                        selectedStoreForReview.pendingRequest?.qrisImageUrl ||
                        selectedStoreForReview.paymentProfile?.qrisImageUrl
                      }
                      alt="QRIS Toko"
                      className="aspp-modal-qris-img"
                      onClick={() =>
                        setLightboxImageUrl(
                          selectedStoreForReview.pendingRequest?.qrisImageUrl ||
                            selectedStoreForReview.paymentProfile?.qrisImageUrl
                        )
                      }
                    />
                    <div>
                      <strong style={{ display: "block", fontSize: 14 }}>{d.qrisAttached}</strong>
                      <p style={{ margin: "4px 0 10px 0", fontSize: 12, color: "var(--aspp-muted)" }}>
                        {d.qrisClickToEnlarge}
                      </p>
                      <button
                        type="button"
                        className="aspp-btn aspp-btn--secondary aspp-btn--sm"
                        onClick={() =>
                          setLightboxImageUrl(
                            selectedStoreForReview.pendingRequest?.qrisImageUrl ||
                              selectedStoreForReview.paymentProfile?.qrisImageUrl
                          )
                        }
                      >
                        <Eye size={12} /> {d.openQrisImage}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div style={{ color: "var(--aspp-muted)", fontSize: 13 }}>
                    {d.noQrisAttached}
                  </div>
                )}
              </div>

              {/* Section 4: Seller Readiness Breakdown */}
              <div className="aspp-section-card">
                <span className="aspp-section-title">
                  <UserCheck size={15} /> {d.readinessSection} (
                  {percent(selectedStoreForReview.workspaceReadiness?.completionPercent)}%)
                </span>

                <div className="aspp-kv-grid">
                  {getReadinessItems(selectedStoreForReview, d, currentLang).map((item) => (
                    <div key={item.label} className="aspp-kv-item">
                      <span>{item.label}:</span>
                      <strong>{item.value}</strong>
                    </div>
                  ))}
                </div>
              </div>

              {/* Section 5: Review Action Note Box if Triggered */}
              {reviewDraft.action && (
                <div className="aspp-section-card aspp-section-card--action-active">
                  <span className="aspp-section-title" style={{ color: "var(--aspp-primary)" }}>
                    <FileText size={15} /> {d.writeNoteFor(reviewDraft.action)}
                  </span>

                  <textarea
                    className="aspp-textarea"
                    placeholder={d.notePlaceholder}
                    value={reviewDraft.note}
                    onChange={(e) => setReviewDraft((prev) => ({ ...prev, note: e.target.value }))}
                  />

                  <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 8 }}>
                    <button
                      type="button"
                      className="aspp-btn aspp-btn--secondary"
                      onClick={() => setReviewDraft({ action: null, note: "" })}
                    >
                      {d.cancel}
                    </button>
                    <button
                      type="button"
                      className={`aspp-btn ${
                        reviewDraft.action === "REVISION" ? "aspp-btn--primary" : "aspp-btn--danger"
                      }`}
                      disabled={reviewMutation.isPending || !reviewDraft.note.trim()}
                      onClick={() =>
                        handleReviewAction(
                          selectedStoreForReview.store?.id,
                          reviewDraft.action,
                          reviewDraft.note
                        )
                      }
                    >
                      {reviewMutation.isPending
                        ? d.sending
                        : reviewDraft.action === "REVISION"
                        ? d.sendRevisionRequest
                        : d.confirmReject}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer Actions */}
            <div className="aspp-modal-footer">
              <button
                type="button"
                className="aspp-btn aspp-btn--secondary"
                onClick={() => setSelectedStoreForReview(null)}
              >
                {d.close}
              </button>

              {getRequestStatus(selectedStoreForReview) === "SUBMITTED" && !reviewDraft.action && (
                <>
                  <button
                    type="button"
                    className="aspp-btn aspp-btn--danger-outline"
                    onClick={() => setReviewDraft({ action: "REJECTED", note: "" })}
                  >
                    {d.rejectSubmission}
                  </button>
                  <button
                    type="button"
                    className="aspp-btn aspp-btn--secondary"
                    onClick={() => setReviewDraft({ action: "REVISION", note: "" })}
                  >
                    {d.requestRevision}
                  </button>
                  <button
                    type="button"
                    className="aspp-btn aspp-btn--success"
                    disabled={reviewMutation.isPending}
                    onClick={() =>
                      handleReviewAction(selectedStoreForReview.store?.id, "APPROVE")
                    }
                  >
                    <CheckCircle2 size={14} /> {d.approveAccount}
                  </button>
                </>
              )}

              {selectedStoreForReview.paymentProfile &&
                getRequestStatus(selectedStoreForReview) !== "SUBMITTED" &&
                !reviewDraft.action && (
                  <button
                    type="button"
                    className={`aspp-btn ${
                      selectedStoreForReview.paymentProfile.isActive
                        ? "aspp-btn--danger-outline"
                        : "aspp-btn--success"
                    }`}
                    disabled={reviewMutation.isPending}
                    onClick={() =>
                      handleReviewAction(
                        selectedStoreForReview.store?.id,
                        selectedStoreForReview.paymentProfile.isActive ? "INACTIVE" : "APPROVE"
                      )
                    }
                  >
                    {selectedStoreForReview.paymentProfile.isActive
                      ? d.deactivateAccount
                      : d.activateAccount}
                  </button>
                )}
            </div>
          </div>
        </div>
      )}

      {/* EDIT STORE IDENTITY MODAL */}
      {selectedStoreForIdentity && (
        <EditStoreIdentityModal
          entry={selectedStoreForIdentity}
          d={d}
          onClose={() => setSelectedStoreForIdentity(null)}
          onSave={(payload) =>
            identityMutation.mutate({
              storeId: selectedStoreForIdentity.store?.id,
              payload,
            })
          }
          isSaving={identityMutation.isPending}
        />
      )}

      {/* QRIS LIGHTBOX MODAL */}
      {lightboxImageUrl && (
        <div className="aspp-modal-overlay" onClick={() => setLightboxImageUrl(null)}>
          <div
            style={{ position: "relative", display: "flex", flexDirection: "column", alignItems: "center" }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="aspp-modal-close"
              style={{
                position: "absolute",
                top: -42,
                right: 0,
                background: "rgba(0,0,0,0.5)",
                color: "#ffffff",
                border: "1px solid rgba(255,255,255,0.3)",
              }}
              onClick={() => setLightboxImageUrl(null)}
            >
              <X size={24} />
            </button>
            <img src={lightboxImageUrl} alt="QRIS Resolusi Penuh" className="aspp-lightbox-img" />
          </div>
        </div>
      )}
    </div>
  );
}

function EditStoreIdentityModal({ entry, d, onClose, onSave, isSaving }) {
  const [name, setName] = useState(entry.store?.name || "");
  const [status, setStatus] = useState(
    String(entry.store?.status || "ACTIVE").toUpperCase() === "INACTIVE" ? "INACTIVE" : "ACTIVE"
  );

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error(d.nameRequired);
      return;
    }
    onSave({ name: name.trim(), status });
  };

  return (
    <div className="aspp-modal-overlay" onClick={onClose}>
      <div className="aspp-modal-card" style={{ maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
        <div className="aspp-modal-head">
          <div className="aspp-modal-title">
            <h3>{d.editModalTitle}</h3>
            <p>
              {d.storeIdLabel}: #{entry.store?.id}
            </p>
          </div>
          <button type="button" className="aspp-modal-close" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="aspp-modal-body">
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <label style={{ fontSize: 13, fontWeight: 700, color: "var(--aspp-text)" }}>
                {d.storeNameLabel} *
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={d.storeNamePlaceholder}
                className="aspp-search-input"
                style={{ padding: "9px 12px" }}
              />
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <label style={{ fontSize: 13, fontWeight: 700, color: "var(--aspp-text)" }}>
                {d.storeStatusLabel} *
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="aspp-select"
                style={{ width: "100%", padding: "9px 12px" }}
              >
                <option value="ACTIVE">{d.statusActiveDesc}</option>
                <option value="INACTIVE">{d.statusInactiveDesc}</option>
              </select>
            </div>
          </div>

          <div className="aspp-modal-footer">
            <button type="button" className="aspp-btn aspp-btn--secondary" onClick={onClose}>
              {d.cancel}
            </button>
            <button type="submit" className="aspp-btn aspp-btn--primary" disabled={isSaving}>
              {isSaving ? d.saving : d.saveChanges}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
