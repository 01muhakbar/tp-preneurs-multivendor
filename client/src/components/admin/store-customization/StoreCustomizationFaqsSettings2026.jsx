import { useState, useRef, useMemo } from "react";
import { useTranslation } from "react-i18next";
import {
  CircleHelp,
  HelpCircle,
  Upload,
  Trash2,
  ChevronDown,
  Sparkles,
  Monitor,
  Smartphone,
  Eye,
  Save,
  Rocket,
  RotateCcw,
  ExternalLink,
  Search,
  CheckCircle2,
  Plus,
  Minimize2,
  Maximize2,
  Image as ImageIcon,
  ArrowUp,
  ArrowDown,
} from "lucide-react";
import StoreCustomizationTabNav2026 from "./StoreCustomizationTabNav2026.jsx";
import "./StoreCustomizationFaqsSettings2026.css";

const toText = (value, fallback = "") => {
  const normalized = String(value ?? "").trim();
  return normalized || fallback;
};

const MAX_FAQ_ITEMS = 30;

// Official TP Preneurs Standard FAQ Templates (Bilingual ID & EN)
const TP_STANDARD_FAQS = {
  id: [
    {
      title: "Bagaimana cara berbelanja di TP Preneurs?",
      description:
        "Jelajahi produk fisik atau media pembelajaran digital di halaman Katalog (/shop), tambahkan ke keranjang belanja, lalu selesaikan checkout menggunakan metode pembayaran resmi yang tersedia.",
    },
    {
      title: "Metode pembayaran apa saja yang didukung?",
      description:
        "TP Preneurs mendukung Transfer Virtual Account (BCA, Mandiri, BNI, BRI, BSI, Permata, CIMB Niaga), QRIS (GoPay, OVO, DANA, ShopeePay), e-wallet, serta gerai retail (Indomaret & Alfamart) melalui Payment Gateway iPaymu.",
    },
    {
      title: "Bagaimana cara melacak pengiriman pesanan saya?",
      description:
        "Anda dapat memantau status pesanan dan nomor resi pengiriman kurir secara real-time melalui menu Pesanan Saya (/user/my-orders) di dasbor akun atau halaman Lacak Pesanan (/order/tracking).",
    },
    {
      title: "Apakah pesanan yang sudah dibayar bisa dibatalkan?",
      description:
        "Ya, pembatalan dapat diajukan sebelum penjual memproses atau mengirim paket. Pembatalan yang disetujui sebelum pengiriman berhak atas pengembalian dana penuh (100%) sesuai Kebijakan Refund (/refund-policy).",
    },
    {
      title: "Bagaimana cara mengajukan retur atau refund jika barang rusak atau tidak sesuai?",
      description:
        "Ajukan klaim maksimal 2×24 jam sejak paket diterima kurir dengan melampirkan video unboxing utuh tanpa jeda yang menampilkan label resi serta Nomor Invoice. Refund yang disetujui diproses dalam 3–7 hari kerja.",
    },
    {
      title: "Apakah produk digital (e-book, modul, aset belajar) dapat langsung diunduh?",
      description:
        "Ya. Setelah pembayaran terverifikasi otomatis oleh sistem, tautan unduhan e-book, modul pembelajaran, atau aset kreatif digital langsung aktif di halaman rincian pesanan Anda.",
    },
    {
      title: "Bagaimana cara mendaftar sebagai penjual (Edupreneur) di TP Preneurs?",
      description:
        "Daftar akun TP Preneurs lalu ajukan pembukaan toko melalui portal penjual (/seller/store-application) dengan melengkapi profil usaha, verifikasi identitas/kampus (KYC), dan rekening pencairan dana.",
    },
    {
      title: "Bagaimana cara menghubungi layanan bantuan TP Preneurs?",
      description:
        "Hubungi tim layanan resmi kami melalui WhatsApp +62 821-8866-824, email tppreneurs@gmail.com, atau formulir pesan di halaman Hubungi Kami (/contact-us) pada Senin–Jumat, 09.00–17.00 WITA.",
    },
  ],
  en: [
    {
      title: "How do I shop on TP Preneurs?",
      description:
        "Browse physical goods or digital learning media on our Shop page (/shop), add your chosen items to the cart, and complete checkout via our official payment channels.",
    },
    {
      title: "What payment methods are supported?",
      description:
        "TP Preneurs supports Virtual Accounts (BCA, Mandiri, BNI, BRI, BSI, Permata, CIMB Niaga), QRIS instant payments (GoPay, OVO, DANA, ShopeePay), e-wallets, and retail outlets (Indomaret & Alfamart) through iPaymu Payment Gateway.",
    },
    {
      title: "How can I track my shipment status?",
      description:
        "Monitor live order updates and courier tracking numbers directly from My Orders (/user/my-orders) in your account dashboard or via the Track Order page (/order/tracking).",
    },
    {
      title: "Can I cancel my order after payment?",
      description:
        "Yes, cancellations can be requested before the seller processes or ships the package. Approved pre-shipment cancellations receive a 100% refund in accordance with our Refund Policy (/refund-policy).",
    },
    {
      title: "How do I request a return or refund for damaged or wrong items?",
      description:
        "Submit a claim within 48 hours (2×24 hours) of courier delivery by providing an uninterrupted unboxing video showing the shipping label and your Invoice Number. Approved refunds are processed within 3–7 business days.",
    },
    {
      title: "Are digital learning products available for instant download?",
      description:
        "Yes. Once payment is verified by the system, download links and access to e-books, learning modules, or creative digital assets unlock automatically on your order detail page.",
    },
    {
      title: "How do I register as an Edupreneur seller on TP Preneurs?",
      description:
        "Create an account, submit a store onboarding application via the seller portal (/seller/store-application) with your identity/campus credentials and payout bank details, and our team will verify your store.",
    },
    {
      title: "How can I contact TP Preneurs customer support?",
      description:
        "Reach our official support desk via WhatsApp at +62 821-8866-824, email tppreneurs@gmail.com, or the Contact Us page (/contact-us) on Monday–Friday, 09:00–17:00 WITA.",
    },
  ],
};

function Switch({ checked, onChange, ariaLabel }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={Boolean(checked)}
      aria-label={ariaLabel}
      onClick={() => onChange?.(!checked)}
      className={`faq26-toggle-btn ${checked ? "is-active" : "is-inactive"}`}
    >
      <span className="faq26-toggle-knob" />
    </button>
  );
}

function ImageUploadDropzone({
  id,
  label,
  value,
  onChange,
  onRemove,
  isId,
  specNote = "1920x400 • Maks 5MB",
}) {
  const fileInputRef = useRef(null);

  const handleFile = (file) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      alert(
        isId
          ? "Format file harus berupa gambar (JPG, PNG, WEBP)."
          : "Please select an image file (JPG, PNG, WEBP)."
      );
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      alert(
        isId
          ? "Ukuran gambar maksimal 5MB."
          : "Image size must not exceed 5MB."
      );
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      if (typeof e.target?.result === "string") {
        onChange(e.target.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    const file = e.dataTransfer?.files?.[0];
    handleFile(file);
  };

  return (
    <div className="faq26-field">
      <div className="flex items-center justify-between">
        <label htmlFor={id} className="faq26-label">
          {label}
        </label>
        <span className="faq26-dropzone-badge">{specNote}</span>
      </div>

      {value ? (
        <div className="faq26-img-preview-box">
          <img src={value} alt="Preview" />
          <button
            type="button"
            onClick={onRemove}
            className="faq26-img-remove-btn"
            title={isId ? "Hapus gambar" : "Remove image"}
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className="faq26-dropzone"
        >
          <input
            ref={fileInputRef}
            id={id}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(e) => {
              handleFile(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#034c85]/10 text-[#034c85] dark:bg-[#034c85]/20 dark:text-blue-300">
            <Upload className="h-5 w-5" />
          </div>
          <div className="text-center">
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              {isId ? "Klik atau seret gambar ke sini" : "Click or drag image here"}
            </p>
            <p className="text-[11px] text-slate-400">
              {isId ? "JPG, PNG, WEBP (Maksimal 5MB)" : "JPG, PNG, WEBP (Max 5MB)"}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

export default function StoreCustomizationFaqsSettings2026({
  value,
  onChange,
  activeTab,
  onTabChange,
  onSave,
  onPublish,
  onReset,
  onPreview,
  isSaving = false,
  isPublishing = false,
  meta = {},
  language = "en",
  languages = [],
  onLanguageChange,
  isLoading = false,
}) {
  const { i18n } = useTranslation();
  const isId = String(i18n?.language || "").toLowerCase().startsWith("id");
  const contentLang = String(language || "en").toLowerCase().startsWith("id") ? "id" : "en";
  const isContentId = contentLang === "id";

  // State for Hide/Show accordion in FAQ list (set of open item indices)
  const [expandedIndexes, setExpandedIndexes] = useState(() => new Set([0]));

  // Search filter inside FAQ editor
  const [searchQuery, setSearchQuery] = useState("");

  // Device switcher for preview: "desktop" | "mobile"
  const [previewDevice, setPreviewDevice] = useState("desktop");

  // Interactive accordion state inside live preview mockup
  const [previewOpenIndex, setPreviewOpenIndex] = useState(0);

  const pageHeader = value?.pageHeader || {};
  const leftColumn = value?.leftColumn || {};
  const content = value?.content || {};
  const rawItems = Array.isArray(content?.items) ? content.items : [];

  // Dynamic FAQ items (up to MAX_FAQ_ITEMS, independent per language)
  const items = useMemo(() => {
    return rawItems.slice(0, MAX_FAQ_ITEMS).map((item) => ({
      title: String(item?.title ?? ""),
      description: String(item?.description ?? ""),
    }));
  }, [rawItems]);

  const toggleItem = (index) => {
    setExpandedIndexes((prev) => {
      const next = new Set(prev);
      if (next.has(index)) {
        next.delete(index);
      } else {
        next.add(index);
      }
      return next;
    });
  };

  const expandAll = () => {
    setExpandedIndexes(new Set(items.map((_, i) => i)));
  };

  const collapseAll = () => {
    setExpandedIndexes(new Set());
  };

  const handleUpdateItem = (index, field, val) => {
    const nextItems = [...items];
    if (index < 0 || index >= nextItems.length) return;
    nextItems[index] = {
      ...nextItems[index],
      [field]: val,
    };
    onChange((prev) => ({
      ...prev,
      content: {
        ...prev?.content,
        items: nextItems,
      },
    }));
  };

  const handleAddItem = () => {
    if (items.length >= MAX_FAQ_ITEMS) return;
    const nextIndex = items.length;
    const nextItems = [...items, { title: "", description: "" }];
    onChange((prev) => ({
      ...prev,
      content: {
        ...prev?.content,
        enabled: prev?.content?.enabled ?? true,
        items: nextItems,
      },
    }));
    setExpandedIndexes((prev) => {
      const next = new Set(prev);
      next.add(nextIndex);
      return next;
    });
  };

  const handleDeleteItem = (index) => {
    const nextItems = items.filter((_, i) => i !== index);
    onChange((prev) => ({
      ...prev,
      content: {
        ...prev?.content,
        items: nextItems,
      },
    }));
    setExpandedIndexes((prev) => {
      const next = new Set();
      prev.forEach((idx) => {
        if (idx < index) next.add(idx);
        else if (idx > index) next.add(idx - 1);
      });
      return next;
    });
    setPreviewOpenIndex((prevOpen) => {
      if (prevOpen === index) return 0;
      if (prevOpen > index) return prevOpen - 1;
      return prevOpen;
    });
  };

  const handleMoveItem = (index, direction) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= items.length) return;
    const nextItems = [...items];
    const [moved] = nextItems.splice(index, 1);
    nextItems.splice(targetIndex, 0, moved);
    onChange((prev) => ({
      ...prev,
      content: {
        ...prev?.content,
        items: nextItems,
      },
    }));
    setExpandedIndexes((prev) => {
      const next = new Set();
      prev.forEach((idx) => {
        if (idx === index) next.add(targetIndex);
        else if (idx === targetIndex) next.add(index);
        else next.add(idx);
      });
      return next;
    });
  };

  const handleApplyStandardTemplate = () => {
    const templateList = (isContentId ? TP_STANDARD_FAQS.id : TP_STANDARD_FAQS.en).map((item) => ({
      ...item,
    }));
    onChange((prev) => ({
      ...prev,
      pageHeader: {
        ...prev?.pageHeader,
        pageTitle: isContentId ? "Tanya Jawab (FAQ)" : "Frequently Asked Questions",
      },
      content: {
        ...prev?.content,
        enabled: true,
        items: templateList,
      },
    }));
    setExpandedIndexes(new Set([0]));
  };

  const statusLabel = isPublishing
    ? isId
      ? "Menerbitkan draf..."
      : "Publishing draft..."
    : isSaving
    ? isId
      ? "Menyimpan draf..."
      : "Saving draft..."
    : meta?.hasUnpublishedChanges
    ? isId
      ? "Draf Tersimpan (Belum Rilis)"
      : "Draft Saved (Unpublished)"
    : meta?.publishedAt
    ? isId
      ? "Telah Diterbitkan"
      : "Published"
    : isId
    ? "Siap"
    : "Ready";

  const filledCount = items.filter(
    (item) => item.title.trim().length > 0 || item.description.trim().length > 0
  ).length;

  return (
    <div className="faq26-wrap">
      {/* Top Header Bar & Global Tab Nav */}
      <div className="faq26-header-bar">
        <div className="faq26-header-top">
          <div className="faq26-title-group">
            <div className="faq26-title-icon">
              <CircleHelp className="h-6 w-6" />
            </div>
            <div>
              <h1 className="faq26-title">
                {isId ? "Kustomisasi Halaman FAQ" : "FAQs Customization"}
              </h1>
              <p className="faq26-subtitle">
                {isId
                  ? "Kelola pertanyaan umum pelanggan dan edupreneur yang tampil di https://tppreneurs.com/faq."
                  : "Manage customer and seller FAQs displayed on https://tppreneurs.com/faq."}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-slate-700 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => onLanguageChange?.("id")}
                className={`rounded-lg px-2.5 py-1 text-xs font-extrabold transition ${
                  contentLang === "id"
                    ? "bg-[#fe6f05] text-white shadow-sm"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-300"
                }`}
              >
                ID Indonesia
              </button>
              <button
                type="button"
                onClick={() => onLanguageChange?.("en")}
                className={`rounded-lg px-2.5 py-1 text-xs font-extrabold transition ${
                  contentLang === "en"
                    ? "bg-[#fe6f05] text-white shadow-sm"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-300"
                }`}
              >
                EN English
              </button>
            </div>

            <a
              href={`/faq?lang=${contentLang}`}
              target="_blank"
              rel="noreferrer"
              className="faq26-page-link-badge"
            >
              <span>{isId ? `Lihat /faq (${contentLang.toUpperCase()})` : `View /faq (${contentLang.toUpperCase()})`}</span>
              <ExternalLink className="h-3.5 w-3.5 text-[#fe6f05]" />
            </a>
          </div>
        </div>

        {/* Global Store Customization Tab Navigation */}
        <StoreCustomizationTabNav2026
          activeTab={activeTab}
          onTabChange={onTabChange}
        />
      </div>

      {/* Main Grid: Left Controls vs Right 1:1 Live Preview */}
      <div className="faq26-grid">
        {/* Left Form Controls */}
        <div className="flex flex-col gap-5">
          {/* Card 1: Page Header Configuration */}
          <div className="faq26-card">
            <div className="faq26-card-header">
              <div className="faq26-card-title-group">
                <div className="faq26-card-icon">
                  <ImageIcon className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="faq26-card-heading">
                    {isId ? "Header & Judul FAQ" : "FAQs Header & Banner"}
                  </h2>
                  <p className="faq26-card-subheading">
                    {isId
                      ? "Aktifkan banner atas dan tentukan judul hero halaman."
                      : "Enable top header banner and set hero page title."}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  {pageHeader?.enabled ? (isId ? "Aktif" : "Enabled") : (isId ? "Nonaktif" : "Disabled")}
                </span>
                <Switch
                  checked={Boolean(pageHeader?.enabled)}
                  onChange={(val) =>
                    onChange((prev) => ({
                      ...prev,
                      pageHeader: { ...prev?.pageHeader, enabled: val },
                    }))
                  }
                  ariaLabel="Toggle FAQ page header"
                />
              </div>
            </div>

            {/* Page Title Input */}
            <div className="faq26-field">
              <label htmlFor="faq-page-title" className="faq26-label">
                {isId ? "Judul Halaman (Page Title)" : "Page Title"}
              </label>
              <input
                id="faq-page-title"
                type="text"
                value={pageHeader?.pageTitle ?? ""}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    pageHeader: { ...prev?.pageHeader, pageTitle: e.target.value },
                  }))
                }
                placeholder={isId ? "Tanya Jawab (FAQ)" : "FAQs"}
                className="faq26-input"
              />
            </div>

            {/* Header Background Image */}
            <ImageUploadDropzone
              id="faq-header-bg-input"
              label={
                isId
                  ? "Gambar Latar Banner Header (Opsional)"
                  : "Header Banner Background Image (Optional)"
              }
              value={pageHeader?.backgroundImageDataUrl}
              onChange={(dataUrl) =>
                onChange((prev) => ({
                  ...prev,
                  pageHeader: {
                    ...prev?.pageHeader,
                    backgroundImageDataUrl: dataUrl,
                  },
                }))
              }
              onRemove={() =>
                onChange((prev) => ({
                  ...prev,
                  pageHeader: { ...prev?.pageHeader, backgroundImageDataUrl: "" },
                }))
              }
              isId={isId}
              specNote="1920x400 • Maks 5MB"
            />
          </div>

          {/* Card 2: Left Column Visual Graphic */}
          <div className="faq26-card">
            <div className="faq26-card-header">
              <div className="faq26-card-title-group">
                <div className="faq26-card-icon">
                  <HelpCircle className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="faq26-card-heading">
                    {isId ? "Kolom Visual Samping (Grafis)" : "Left Column Visual Graphic"}
                  </h2>
                  <p className="faq26-card-subheading">
                    {isId
                      ? "Ilustrasi atau foto di sisi kiri daftar pertanyaan."
                      : "Side illustration or photo alongside the FAQ questions list."}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  {leftColumn?.enabled ? (isId ? "Aktif" : "Enabled") : (isId ? "Nonaktif" : "Disabled")}
                </span>
                <Switch
                  checked={Boolean(leftColumn?.enabled)}
                  onChange={(val) =>
                    onChange((prev) => ({
                      ...prev,
                      leftColumn: { ...prev?.leftColumn, enabled: val },
                    }))
                  }
                  ariaLabel="Toggle left column visual"
                />
              </div>
            </div>

            <ImageUploadDropzone
              id="faq-left-graphic-input"
              label={
                isId
                  ? "Gambar Ilustrasi Kolom Kiri"
                  : "Left Column Graphic Illustration"
              }
              value={leftColumn?.leftImageDataUrl}
              onChange={(dataUrl) =>
                onChange((prev) => ({
                  ...prev,
                  leftColumn: {
                    ...prev?.leftColumn,
                    leftImageDataUrl: dataUrl,
                  },
                }))
              }
              onRemove={() =>
                onChange((prev) => ({
                  ...prev,
                  leftColumn: { ...prev?.leftColumn, leftImageDataUrl: "" },
                }))
              }
              isId={isId}
              specNote="800x800 • Maks 5MB"
            />
          </div>

          {/* Card 3: FAQ Questions & Hide/Show Accordion List */}
          <div className="faq26-card">
            <div className="faq26-card-header">
              <div className="faq26-card-title-group">
                <div className="faq26-card-icon">
                  <CircleHelp className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="faq26-card-heading">
                    {isId ? "Daftar Pertanyaan & Jawaban" : "FAQ Questions & Answers"}
                  </h2>
                  <p className="faq26-card-subheading">
                    {isId
                      ? "Gunakan fitur Hide/Show untuk melipat atau membuka setiap pertanyaan."
                      : "Use Hide/Show controls to collapse or expand individual questions."}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  {content?.enabled ? (isId ? "Aktif" : "Enabled") : (isId ? "Nonaktif" : "Disabled")}
                </span>
                <Switch
                  checked={Boolean(content?.enabled)}
                  onChange={(val) =>
                    onChange((prev) => ({
                      ...prev,
                      content: { ...prev?.content, enabled: val },
                    }))
                  }
                  ariaLabel="Toggle FAQ content block"
                />
              </div>
            </div>

            {/* List Toolbar: Counter, Hide/Show All, Add, Presets */}
            <div className="faq26-list-toolbar">
              <div className="faq26-toolbar-left">
                <span className="faq26-item-counter">
                  {filledCount}/{items.length} {isId ? "Terisi" : "Configured"}
                </span>
                <button
                  type="button"
                  onClick={expandAll}
                  className="faq26-action-link-btn"
                  title={isId ? "Buka Semua Pertanyaan" : "Expand All"}
                >
                  <Maximize2 className="h-3.5 w-3.5" />
                  <span>{isId ? "Buka Semua" : "Expand All"}</span>
                </button>
                <button
                  type="button"
                  onClick={collapseAll}
                  className="faq26-action-link-btn"
                  title={isId ? "Tutup Semua Pertanyaan" : "Collapse All"}
                >
                  <Minimize2 className="h-3.5 w-3.5" />
                  <span>{isId ? "Tutup Semua" : "Collapse All"}</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleAddItem}
                  disabled={items.length >= MAX_FAQ_ITEMS}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#034c85] px-3 py-1.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#023b68] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Plus className="h-3.5 w-3.5 text-[#fe6f05]" />
                  <span>{isId ? "Tambah Pertanyaan" : "Add Question"}</span>
                </button>
                <button
                  type="button"
                  onClick={handleApplyStandardTemplate}
                  className="faq26-preset-btn"
                  title={isId ? "Gunakan Template Standar TP Preneurs" : "Load TP Preneurs Standard Template"}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{isId ? `Template (${contentLang.toUpperCase()})` : `Template (${contentLang.toUpperCase()})`}</span>
                </button>
              </div>
            </div>

            {/* Search Input for Quick Finding */}
            <div className="relative">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={isId ? "Cari pertanyaan dalam daftar..." : "Search questions..."}
                className="faq26-input pl-9"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="absolute right-3 top-2.5 text-xs text-slate-400 hover:text-slate-600"
                >
                  ✕
                </button>
              )}
            </div>

            {/* Accordion Questions List */}
            <div className="faq26-accordion-list">
              {items.map((item, index) => {
                const isExpanded = expandedIndexes.has(index);
                const isFilled =
                  item.title.trim().length > 0 || item.description.trim().length > 0;

                // Match search query
                if (
                  searchQuery.trim() &&
                  !item.title.toLowerCase().includes(searchQuery.toLowerCase()) &&
                  !item.description.toLowerCase().includes(searchQuery.toLowerCase())
                ) {
                  return null;
                }

                return (
                  <div
                    key={`faq-edit-item-${index}`}
                    className={`faq26-item ${isExpanded ? "is-expanded" : ""}`}
                  >
                    {/* Collapsible Header (Click to Hide / Show) */}
                    <div
                      className="faq26-item-header"
                      onClick={() => toggleItem(index)}
                    >
                      <div className="faq26-item-title-wrap">
                        <span className="faq26-item-num">#{index + 1}</span>
                        <span className="faq26-item-summary">
                          {item.title ||
                            (isId
                              ? `Pertanyaan FAQ #${index + 1} (Klik untuk menulis)`
                              : `FAQ Question #${index + 1} (Click to edit)`)}
                        </span>
                      </div>

                      <div className="faq26-item-controls">
                        <span
                          className={`faq26-status-chip ${
                            isFilled ? "is-active" : ""
                          }`}
                        >
                          {isFilled
                            ? isId
                              ? "Tampil"
                              : "Visible"
                            : isId
                            ? "Kosong"
                            : "Empty"}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleMoveItem(index, -1);
                          }}
                          disabled={index === 0}
                          title={isId ? "Pindah ke atas" : "Move up"}
                          className="rounded-md p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 disabled:opacity-30 dark:hover:bg-slate-700"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleMoveItem(index, 1);
                          }}
                          disabled={index === items.length - 1}
                          title={isId ? "Pindah ke bawah" : "Move down"}
                          className="rounded-md p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 disabled:opacity-30 dark:hover:bg-slate-700"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteItem(index);
                          }}
                          title={isId ? "Hapus pertanyaan" : "Delete question"}
                          className="rounded-md p-1 text-rose-500 hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-950/50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                        <ChevronDown className="faq26-chevron" />
                      </div>
                    </div>

                    {/* Accordion Body (Form Controls) */}
                    {isExpanded && (
                      <div className="faq26-item-body">
                        <div className="faq26-field">
                          <label
                            htmlFor={`faq-title-input-${index}`}
                            className="faq26-label"
                          >
                            {isId
                              ? `Pertanyaan #${index + 1}`
                              : `Question #${index + 1}`}
                          </label>
                          <input
                            id={`faq-title-input-${index}`}
                            type="text"
                            value={item.title}
                            onChange={(e) =>
                              handleUpdateItem(index, "title", e.target.value)
                            }
                            placeholder={
                              isId
                                ? "Tuliskan pertanyaan di sini..."
                                : "Enter question headline..."
                            }
                            className="faq26-input"
                          />
                        </div>

                        <div className="faq26-field">
                          <label
                            htmlFor={`faq-desc-input-${index}`}
                            className="faq26-label"
                          >
                            {isId
                              ? `Jawaban / Penjelasan #${index + 1}`
                              : `Answer / Explanation #${index + 1}`}
                          </label>
                          <textarea
                            id={`faq-desc-input-${index}`}
                            value={item.description}
                            onChange={(e) =>
                              handleUpdateItem(index, "description", e.target.value)
                            }
                            placeholder={
                              isId
                                ? "Tuliskan jawaban yang ringkas dan jelas bagi pelanggan..."
                                : "Write a concise and helpful answer for customers..."
                            }
                            className="faq26-textarea"
                          />
                        </div>

                        <div className="flex items-center justify-between pt-1">
                          <span className="text-[11px] text-slate-400">
                            {isId
                              ? `Tersinkron dengan /faq?lang=${contentLang}`
                              : `Synced with /faq?lang=${contentLang}`}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleDeleteItem(index)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-rose-500 hover:text-rose-700"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>{isId ? "Hapus Pertanyaan" : "Delete Question"}</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Column: 1:1 Live Storefront Preview */}
        <div className="faq26-preview-shell">
          <div className="faq26-preview-controls">
            <div className="flex items-center gap-2">
              <Eye className="h-4 w-4 text-[#fe6f05]" />
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                {isId ? "Pratinjau Etalase Langsung" : "Live Storefront Preview"}
              </span>
            </div>

            {/* Desktop / Mobile Device Selector */}
            <div className="faq26-device-selector">
              <button
                type="button"
                onClick={() => setPreviewDevice("desktop")}
                className={`faq26-device-btn ${
                  previewDevice === "desktop" ? "is-active" : ""
                }`}
              >
                <Monitor className="h-3.5 w-3.5" />
                <span>Desktop</span>
              </button>
              <button
                type="button"
                onClick={() => setPreviewDevice("mobile")}
                className={`faq26-device-btn ${
                  previewDevice === "mobile" ? "is-active" : ""
                }`}
              >
                <Smartphone className="h-3.5 w-3.5" />
                <span>Mobile</span>
              </button>
            </div>
          </div>

          {/* Device Mockup Frame */}
          <div
            className={`faq26-preview-frame ${
              previewDevice === "mobile" ? "is-mobile" : ""
            }`}
          >
            {/* Header Mockup */}
            {pageHeader?.enabled ? (
              <header
                className={`faq26-storefront-header ${
                  pageHeader?.backgroundImageDataUrl ? "has-bg" : ""
                }`}
                style={
                  pageHeader?.backgroundImageDataUrl
                    ? {
                        backgroundImage: `linear-gradient(rgba(15, 23, 42, 0.65), rgba(15, 23, 42, 0.65)), url(${pageHeader.backgroundImageDataUrl})`,
                      }
                    : undefined
                }
              >
                <div className="faq26-storefront-header-content">
                  <span className="faq26-storefront-badge">
                    {isId ? "PUSAT BANTUAN" : "HELP CENTER"}
                  </span>
                  <h1 className="faq26-storefront-title">
                    {pageHeader?.pageTitle || (isId ? "Tanya Jawab (FAQ)" : "FAQs")}
                  </h1>
                </div>
              </header>
            ) : null}

            {/* Body Simulation */}
            <div className="faq26-storefront-body">
              <div
                className={`faq26-sim-grid ${
                  leftColumn?.enabled && leftColumn?.leftImageDataUrl
                    ? "has-graphic"
                    : ""
                }`}
              >
                {/* Left Column Graphic if enabled */}
                {leftColumn?.enabled ? (
                  <div className="faq26-sim-graphic-box">
                    {leftColumn?.leftImageDataUrl ? (
                      <img
                        src={leftColumn.leftImageDataUrl}
                        alt="FAQ Visual"
                      />
                    ) : (
                      <span className="p-4 text-center text-xs text-slate-400">
                        {isId
                          ? "Ilustrasi Kolom Kiri Belum Diunggah"
                          : "Left Graphic Not Uploaded"}
                      </span>
                    )}
                  </div>
                ) : null}

                {/* FAQ Questions List Simulation */}
                {content?.enabled ? (
                  <div className="space-y-2">
                    {items.map((item, index) => {
                      if (!item.title.trim() && !item.description.trim()) {
                        return null;
                      }
                      const isOpen = previewOpenIndex === index;
                      return (
                        <div
                          key={`faq-sim-${index}`}
                          className="faq26-sim-accordion-item"
                        >
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewOpenIndex((prev) =>
                                prev === index ? -1 : index
                              )
                            }
                            className="faq26-sim-question"
                          >
                            <span>{item.title}</span>
                            <ChevronDown
                              className={`h-4 w-4 shrink-0 transition-transform ${
                                isOpen ? "rotate-180 text-[#fe6f05]" : "text-slate-400"
                              }`}
                            />
                          </button>
                          {isOpen && (
                            <div className="faq26-sim-answer">
                              {item.description}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="p-6 text-center text-xs text-rose-500">
                    {isId
                      ? "Blok daftar FAQ saat ini dinonaktifkan."
                      : "FAQ content list is currently disabled."}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Sticky Bottom Action Bar */}
      <div className="faq26-sticky-bar">
        <div className="faq26-sticky-inner">
          <div className="faq26-status-pill">
            <span className="faq26-status-dot" />
            <span>{statusLabel}</span>
          </div>

          <div className="faq26-action-btns">
            <button
              type="button"
              onClick={onReset}
              disabled={isLoading || isSaving || isPublishing}
              className="faq26-btn-reset"
              title={isId ? "Atur ulang ke draf terakhir" : "Reset to last saved draft"}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{isId ? "Atur Ulang" : "Reset Draft"}</span>
            </button>

            <button
              type="button"
              onClick={() => onSave({ publish: false })}
              disabled={isLoading || isSaving || isPublishing}
              className="faq26-btn-save"
            >
              <Save className="h-3.5 w-3.5 text-[#fe6f05]" />
              <span>
                {isSaving && !isPublishing
                  ? isId
                    ? "Menyimpan..."
                    : "Saving..."
                  : isId
                  ? "Simpan Draf"
                  : "Save Draft"}
              </span>
            </button>

            <button
              type="button"
              onClick={onPublish}
              disabled={isLoading || isSaving || isPublishing}
              className="faq26-btn-publish"
            >
              <Rocket className="h-3.5 w-3.5" />
              <span>
                {isPublishing
                  ? isId
                    ? "Menerbitkan..."
                    : "Publishing..."
                  : isId
                  ? "Publikasikan Draf"
                  : "Publish Draft"}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

