/**
 * StoreCustomizationSeoSettings2026.jsx
 * Modern 2026 UI/UX Redesign for Admin Store Customization: SEO Settings Tab
 * Palette: #034c85 (Deep Navy) & #fe6f05 (Vibrant Orange)
 */

import React, { useState, useRef, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-hot-toast";
import {
  Search,
  Globe,
  Smartphone,
  Monitor,
  Image as ImageIcon,
  Sparkles,
  RotateCcw,
  Save,
  Rocket,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  ExternalLink,
  Upload,
  X,
  FileCode,
  Tag,
  HelpCircle,
  RefreshCw,
  CopyCheck,
  Gauge,
} from "lucide-react";
import {
  fetchAdminSeoDiagnostics,
  publishAdminStoreCustomizationDraft,
} from "../../../lib/adminApi.js";
import StoreCustomizationTabNav2026 from "./StoreCustomizationTabNav2026.jsx";
import "./StoreCustomizationSeoSettings2026.css";

const TP_SEO_PRESETS = {
  id: {
    metaTitle: "TP PRENEURS | Marketplace Edupreneur & Karya Inovasi Kampus",
    metaDescription:
      "Pusat marketplace edupreneur terlengkap di Indonesia. Temukan produk inovasi, media belajar digital, buku berkualitas, dan karya kreatif mahasiswa terpercaya di TP Preneurs.",
    metaUrl: "https://tppreneurs.com/",
    metaKeywords:
      "tp preneurs, marketplace mahasiswa, edupreneur, inovasi kampus, media belajar, produk kreatif",
  },
  en: {
    metaTitle: "TP PRENEURS | Campus Edupreneur & Student Innovation Marketplace",
    metaDescription:
      "The premier student-led innovation marketplace. Discover digital learning tools, published books, and creative works crafted by university edupreneurs at TP Preneurs.",
    metaUrl: "https://tppreneurs.com/",
    metaKeywords:
      "tp preneurs, student marketplace, campus edupreneur, university innovation, digital learning media",
  },
};

export default function StoreCustomizationSeoSettings2026({
  activeTab = "seoSettings",
  onTabChange,
  seoSettings = {},
  onChangeSeoField,
  onSeoImageInputChange,
  onDropSeoImage,
  onRemoveSeoImage,
  onSeoDragStateChange,
  seoDropActive = {},
  seoImageErrors = {},
  seoFaviconPreviewSrc = "/favicon.png",
  seoMetaImagePreviewSrc = "/og-image.png",
  language = "id",
  onSave,
  onPublish,
  onReset,
  isSaving = false,
  isPublishing = false,
  isLoading = false,
  meta = {},
}) {
  const { i18n } = useTranslation();
  const queryClient = useQueryClient();
  const isIndo = Boolean(i18n.language?.toLowerCase().startsWith("id"));

  const [previewDevice, setPreviewDevice] = useState("desktop");
  const [activePreviewTab, setActivePreviewTab] = useState("google");
  const [isSyncingOppositeLang, setIsSyncingOppositeLang] = useState(false);

  const faviconInputRef = useRef(null);
  const metaImageInputRef = useRef(null);

  const activeContentLang = String(language || "id").toLowerCase().startsWith("en")
    ? "en"
    : "id";
  const oppositeLang = activeContentLang === "id" ? "en" : "id";

  const diagnosticsQuery = useQuery({
    queryKey: ["admin", "seo", "diagnostics"],
    queryFn: fetchAdminSeoDiagnostics,
    staleTime: 30_000,
    refetchOnWindowFocus: false,
  });

  const rawTitle = String(seoSettings.metaTitle || "").trim();
  const rawDescription = String(seoSettings.metaDescription || "").trim();
  const rawUrl = String(seoSettings.metaUrl || "").trim();
  const keywords = String(seoSettings.metaKeywords || "").trim();

  const title =
    rawTitle ||
    (isIndo
      ? "TP PRENEURS | Marketplace Edupreneur & Karya Inovasi Kampus"
      : "TP PRENEURS | Multivendor Marketplace");
  const description =
    rawDescription ||
    (isIndo
      ? "Pusat marketplace edupreneur terlengkap di Indonesia. Temukan produk inovasi, media belajar digital, dan karya kreatif terpercaya di TP Preneurs."
      : "Buy and Sell Products on TP Preneurs. Discover campus innovations and top educational media.");
  const canonicalUrl = rawUrl || "https://tppreneurs.com/";

  const keywordTags = useMemo(() => {
    if (!keywords) return [];
    return keywords
      .split(",")
      .map((k) => k.trim())
      .filter(Boolean);
  }, [keywords]);

  const titleLen = rawTitle.length;
  const descLen = rawDescription.length;

  const getTitleStatus = () => {
    if (titleLen === 0) return { label: isIndo ? "Kosong" : "Empty", cls: "is-danger" };
    if (titleLen < 40) return { label: isIndo ? "Terlalu Pendek (<40)" : "Short (<40)", cls: "is-warning" };
    if (titleLen <= 60) return { label: isIndo ? "Optimal (40-60)" : "Optimal (40-60)", cls: "is-optimal" };
    if (titleLen <= 70) return { label: isIndo ? "Mendekati Batas (61-70)" : "Borderline (61-70)", cls: "is-warning" };
    return { label: isIndo ? "Terlalu Panjang (>70)" : "Too Long (>70)", cls: "is-danger" };
  };

  const getDescStatus = () => {
    if (descLen === 0) return { label: isIndo ? "Kosong" : "Empty", cls: "is-danger" };
    if (descLen < 100) return { label: isIndo ? "Terlalu Pendek (<100)" : "Short (<100)", cls: "is-warning" };
    if (descLen <= 160) return { label: isIndo ? "Optimal (100-160)" : "Optimal (100-160)", cls: "is-optimal" };
    return { label: isIndo ? "Terlalu Panjang (>160)" : "Too Long (>160)", cls: "is-danger" };
  };

  const titleStatus = getTitleStatus();
  const descStatus = getDescStatus();

  // Compute live SEO Health Score (0-100) from actual form inputs
  const seoScoreSummary = useMemo(() => {
    let score = 0;
    const hints = [];

    if (titleLen >= 40 && titleLen <= 65) {
      score += 30;
    } else if (titleLen > 0) {
      score += 15;
      hints.push(
        titleLen < 40
          ? "Judul masih pendek (<40 karakter). Google bisa menggantinya otomatis."
          : "Judul terlalu panjang (>65 karakter) dan berisiko terpotong."
      );
    } else {
      hints.push("Meta Title belum diisi.");
    }

    if (descLen >= 100 && descLen <= 165) {
      score += 30;
    } else if (descLen > 0) {
      score += 12;
      hints.push(
        descLen < 100
          ? "Meta Description terlalu pendek (<100 karakter), sering diabaikan Google."
          : "Meta Description >165 karakter akan terpotong di hasil pencarian."
      );
    } else {
      hints.push("Meta Description belum diisi.");
    }

    if (/^https?:\/\//i.test(rawUrl)) {
      score += 15;
    } else {
      hints.push("Alamat Utama (Canonical URL) sebaiknya diawali https://tppreneurs.com/");
    }

    if (seoSettings.faviconDataUrl) {
      score += 15;
    } else {
      score += 8;
      hints.push("Masih memakai favicon bawaan. Unggah ikon khusus (min. 48x48 px) jika ingin ikon baru di Google.");
    }

    if (seoSettings.metaImageDataUrl) {
      score += 10;
    } else {
      score += 4;
      hints.push("Unggah Banner Media Sosial (1200x630 px) agar tautan tampil rapi saat dibagikan ke WhatsApp.");
    }

    return { score, hints };
  }, [descLen, rawUrl, seoSettings.faviconDataUrl, seoSettings.metaImageDataUrl, titleLen]);

  const handleApplyPreset = () => {
    const preset = TP_SEO_PRESETS[activeContentLang] || TP_SEO_PRESETS.id;
    const confirmMsg = isIndo
      ? "Terapkan preset SEO rekomendasi resmi TP Preneurs ke formulir?"
      : "Apply official TP Preneurs recommended SEO preset?";
    if (window.confirm(confirmMsg)) {
      onChangeSeoField("metaTitle", preset.metaTitle);
      onChangeSeoField("metaDescription", preset.metaDescription);
      onChangeSeoField("metaUrl", preset.metaUrl);
      onChangeSeoField("metaKeywords", preset.metaKeywords);
    }
  };

  const handleSyncToOppositeLanguage = async () => {
    try {
      setIsSyncingOppositeLang(true);
      await publishAdminStoreCustomizationDraft(oppositeLang, {
        seoSettings: {
          faviconDataUrl: seoSettings.faviconDataUrl || "",
          metaTitle: seoSettings.metaTitle || "",
          metaDescription: seoSettings.metaDescription || "",
          metaUrl: seoSettings.metaUrl || "",
          metaKeywords: seoSettings.metaKeywords || "",
          metaImageDataUrl: seoSettings.metaImageDataUrl || "",
        },
      });
      await queryClient.invalidateQueries({ queryKey: ["admin", "seo", "diagnostics"] });
      await queryClient.invalidateQueries({ queryKey: ["store-customization"] });
      toast.success(
        `Pengaturan SEO berhasil disalin & diterbitkan ke bahasa ${oppositeLang.toUpperCase()}.`
      );
    } catch (error) {
      toast.error(
        error?.response?.data?.message || "Gagal menyinkronkan SEO ke bahasa lain."
      );
    } finally {
      setIsSyncingOppositeLang(false);
    }
  };

  const diagnostics = diagnosticsQuery.data || null;
  const liveChecks = Array.isArray(diagnostics?.checks) ? diagnostics.checks : [];

  return (
    <div className="se26-wrap">
      {/* Header & Tab Navigation */}
      <div className="se26-header-bar">
        <div className="se26-header-top">
          <div className="se26-title-group">
            <div className="se26-title-icon">
              <Search className="h-6 w-6" />
            </div>
            <div>
              <h1 className="se26-title">
                {isIndo ? "Pengaturan SEO & Metadata" : "SEO & Metadata Settings"}
              </h1>
              <p className="se26-subtitle">
                {isIndo
                  ? `Atur tampilan judul, deskripsi Google, favicon, dan kartu share untuk tppreneurs.com (Bahasa aktif: ${activeContentLang.toUpperCase()}).`
                  : `Manage search engine metadata, browser favicon, and social share previews (Active language: ${activeContentLang.toUpperCase()}).`}
              </p>
            </div>
          </div>

          <div className="se26-header-actions">
            <button
              type="button"
              onClick={handleSyncToOppositeLanguage}
              disabled={isSyncingOppositeLang || isLoading}
              className="se26-btn-preset"
              title="Samakan SEO antara versi Bahasa Indonesia & Inggris"
            >
              <CopyCheck className="h-3.5 w-3.5" />
              <span>
                {isSyncingOppositeLang
                  ? "Menyalin..."
                  : `Samakan ke ${oppositeLang.toUpperCase()}`}
              </span>
            </button>

            <button
              type="button"
              onClick={handleApplyPreset}
              className="se26-btn-preset"
              title={isIndo ? "Muat metadata rekomendasi resmi" : "Load recommended metadata"}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>{isIndo ? "Muat Preset TP Preneurs" : "Load TP Preset"}</span>
            </button>
          </div>
        </div>

        <StoreCustomizationTabNav2026
          activeTab={activeTab}
          onTabChange={onTabChange}
        />
      </div>

      {/* SEO Health Score & Draft Publish Reminder */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className={`flex h-11 w-11 items-center justify-center rounded-xl font-extrabold text-sm ${
                seoScoreSummary.score >= 85
                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800"
                  : seoScoreSummary.score >= 60
                    ? "bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800"
                    : "bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800"
              }`}
            >
              {seoScoreSummary.score}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <Gauge className="h-4 w-4 text-[#034c85] dark:text-sky-400" />
                <span className="text-sm font-extrabold text-slate-900 dark:text-white">
                  Skor Kesiapan SEO Beranda: {seoScoreSummary.score}/100
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {seoScoreSummary.hints[0] ||
                  "Metadata beranda sudah optimal dan siap untuk Google Search."}
              </p>
            </div>
          </div>

          {meta?.hasUnpublishedChanges ? (
            <button
              type="button"
              onClick={onPublish}
              disabled={isPublishing || isSaving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#fe6f05] px-3.5 py-2 text-xs font-extrabold text-white shadow-xs hover:bg-[#e05e00] disabled:opacity-50"
            >
              <Rocket className="h-3.5 w-3.5" />
              <span>Draf Belum Terbit • Publikasikan Sekarang</span>
            </button>
          ) : null}
        </div>
      </div>

      {/* Main 2-Column Grid */}
      <div className="se26-grid">
        {/* Left Column: SEO Meta Inputs & Brand Identity Assets */}
        <div className="space-y-6">
          {/* Section 1: Search Engine Snippet Form */}
          <div className="se26-card">
            <div className="se26-card-header">
              <div className="se26-card-title-group">
                <div className="se26-card-icon">
                  <FileCode className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="se26-card-title">
                    {isIndo ? "Informasi Metadata Halaman Utama" : "Homepage Metadata Fields"}
                  </h2>
                </div>
              </div>
            </div>

            {/* Meta Title */}
            <div className="se26-form-group">
              <div className="se26-label-row">
                <label htmlFor="se26-meta-title" className="se26-label">
                  Meta Title (Judul di Google & Tab Browser)
                </label>
                <span className={`se26-counter ${titleStatus.cls}`}>
                  {titleLen}/60 &bull; {titleStatus.label}
                </span>
              </div>
              <input
                id="se26-meta-title"
                type="text"
                value={seoSettings.metaTitle || ""}
                onChange={(e) => onChangeSeoField("metaTitle", e.target.value)}
                placeholder="TP PRENEURS | Marketplace Edupreneur & Karya Inovasi Kampus"
                className="se26-input"
              />
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                Disarankan <strong>40–60 karakter</strong>. Jika terlalu singkat (misal hanya nama merek), Google dapat menggantinya dengan judul otomatis.
              </p>
            </div>

            {/* Meta Description */}
            <div className="se26-form-group">
              <div className="se26-label-row">
                <label htmlFor="se26-meta-desc" className="se26-label">
                  Meta Description (Ringkasan di Bawah Judul Google)
                </label>
                <span className={`se26-counter ${descStatus.cls}`}>
                  {descLen}/160 &bull; {descStatus.label}
                </span>
              </div>
              <textarea
                id="se26-meta-desc"
                value={seoSettings.metaDescription || ""}
                onChange={(e) => onChangeSeoField("metaDescription", e.target.value)}
                placeholder={
                  isIndo
                    ? "Pusat marketplace edupreneur terlengkap di Indonesia. Temukan produk inovasi, media belajar, dan karya kreatif..."
                    : "Page summary snippet displayed on Google search results (120-160 characters)..."
                }
                className="se26-textarea"
                rows={3}
              />
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                Tulis kalimat ajakan lengkap <strong>100–160 karakter</strong>. Halaman produk & toko penjual dibuat otomatis dari deskripsi masing-masing.
              </p>
            </div>

            {/* Canonical Meta URL */}
            <div className="se26-form-group">
              <div className="se26-label-row">
                <label htmlFor="se26-meta-url" className="se26-label">
                  {isIndo ? "Alamat Utama Beranda (Canonical URL)" : "Homepage Canonical URL"}
                </label>
                <button
                  type="button"
                  onClick={() => onChangeSeoField("metaUrl", "https://tppreneurs.com/")}
                  className="text-[11px] font-semibold text-[#034c85] hover:underline dark:text-sky-400"
                >
                  Pakai https://tppreneurs.com/
                </button>
              </div>
              <div className="relative">
                <input
                  id="se26-meta-url"
                  type="url"
                  value={seoSettings.metaUrl || ""}
                  onChange={(e) => onChangeSeoField("metaUrl", e.target.value)}
                  placeholder="https://tppreneurs.com/"
                  className="se26-input pr-8"
                />
                <Globe className="absolute right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
              </div>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                Berlaku khusus untuk beranda (<code>/</code>). Halaman <code>/shop</code>, <code>/store/:slug</code>, dan <code>/product/:slug</code> otomatis memakai alamat masing-masing.
              </p>
            </div>

            {/* Meta Keywords */}
            <div className="se26-form-group">
              <div className="se26-label-row">
                <label htmlFor="se26-meta-keywords" className="se26-label">
                  Meta Keywords (Pendukung)
                </label>
                <span className="text-[11px] text-slate-400">
                  {isIndo ? "Pisahkan dengan koma" : "Separate with commas"}
                </span>
              </div>
              <textarea
                id="se26-meta-keywords"
                value={seoSettings.metaKeywords || ""}
                onChange={(e) => onChangeSeoField("metaKeywords", e.target.value)}
                placeholder="tp preneurs, marketplace mahasiswa, edupreneur kampus"
                className="se26-textarea"
                rows={2}
              />
              {keywordTags.length > 0 ? (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {keywordTags.map((tag, idx) => (
                    <span
                      key={`${tag}-${idx}`}
                      className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                    >
                      <Tag className="h-2.5 w-2.5 text-slate-400" />
                      {tag}
                    </span>
                  ))}
                </div>
              ) : null}
            </div>
          </div>

          {/* Section 2: Identity Assets (Favicon & Meta Image Banner) */}
          <div className="se26-card">
            <div className="se26-card-header">
              <div className="se26-card-title-group">
                <div className="se26-card-icon">
                  <ImageIcon className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="se26-card-title">
                    {isIndo ? "Aset Visual & Favicon" : "Visual Assets & Favicon"}
                  </h2>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Favicon Asset */}
              <div className="flex flex-col gap-2">
                <div className="se26-label-row">
                  <span className="se26-label">Favicon (Ikon Tab & Google)</span>
                  <span className="text-[11px] text-slate-400">.ico, .png, .webp</span>
                </div>

                <input
                  ref={faviconInputRef}
                  id="se26-favicon-file"
                  type="file"
                  accept=".ico,.png,.jpg,.jpeg,.webp"
                  onChange={(e) => onSeoImageInputChange("faviconDataUrl", e)}
                  className="hidden"
                />

                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    onSeoDragStateChange?.("faviconDataUrl", true);
                  }}
                  onDragLeave={() => {
                    onSeoDragStateChange?.("faviconDataUrl", false);
                  }}
                  onDrop={(e) => onDropSeoImage("faviconDataUrl", e)}
                  onClick={() => faviconInputRef.current?.click()}
                  className={`se26-dropzone ${
                    seoDropActive.faviconDataUrl ? "is-active" : ""
                  }`}
                >
                  <Upload className="se26-dropzone-icon" />
                  <span className="se26-dropzone-title">
                    {isIndo ? "Klik atau seret favicon ke sini" : "Click or drag favicon here"}
                  </span>
                  <span className="se26-dropzone-spec">
                    Minimal 48x48 px (disarankan 192x192) &bull; Maks 1MB
                  </span>
                </div>

                {seoImageErrors.faviconDataUrl ? (
                  <p className="text-xs text-rose-600 font-medium">
                    {seoImageErrors.faviconDataUrl}
                  </p>
                ) : null}

                {/* Favicon Active Preview Pill */}
                <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex items-center gap-2.5">
                    <div className="h-10 w-10 rounded-lg bg-white p-1 border border-slate-200 flex items-center justify-center dark:bg-slate-800 dark:border-slate-700">
                      <img
                        src={seoFaviconPreviewSrc}
                        alt="Favicon preview"
                        className="h-7 w-7 object-contain"
                        onError={(e) => {
                          e.currentTarget.onerror = null;
                          e.currentTarget.src = "/favicon.png";
                        }}
                      />
                    </div>
                    <div>
                      <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 block">
                        {seoSettings.faviconDataUrl ? "Favicon Kustom Aktif" : "Favicon Bawaan"}
                      </span>
                      <span className="text-[10px] text-emerald-600 font-medium flex items-center gap-1">
                        <CheckCircle2 className="h-3 w-3" />
                        Disajikan di /favicon.ico
                      </span>
                    </div>
                  </div>

                  {seoSettings.faviconDataUrl ? (
                    <button
                      type="button"
                      onClick={() => onRemoveSeoImage("faviconDataUrl")}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-400 hover:text-rose-500 hover:border-rose-200 transition dark:bg-slate-800 dark:border-slate-700"
                      title={isIndo ? "Hapus favicon khusus" : "Remove custom favicon"}
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  ) : null}
                </div>
              </div>

              {/* Meta Image Banner (1200x630) */}
              <div className="flex flex-col gap-2">
                <div className="se26-label-row">
                  <span className="se26-label">
                    {isIndo ? "Banner Media Sosial (OpenGraph)" : "Social Share Image"}
                  </span>
                  <span className="text-[11px] text-slate-400">1200 x 630 px</span>
                </div>

                <input
                  ref={metaImageInputRef}
                  id="se26-meta-image-file"
                  type="file"
                  accept=".png,.jpg,.jpeg,.webp"
                  onChange={(e) => onSeoImageInputChange("metaImageDataUrl", e)}
                  className="hidden"
                />

                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    onSeoDragStateChange?.("metaImageDataUrl", true);
                  }}
                  onDragLeave={() => {
                    onSeoDragStateChange?.("metaImageDataUrl", false);
                  }}
                  onDrop={(e) => onDropSeoImage("metaImageDataUrl", e)}
                  onClick={() => metaImageInputRef.current?.click()}
                  className={`se26-dropzone ${
                    seoDropActive.metaImageDataUrl ? "is-active" : ""
                  }`}
                >
                  <Upload className="se26-dropzone-icon" />
                  <span className="se26-dropzone-title">
                    {isIndo ? "Klik atau seret banner ke sini" : "Click or drag banner here"}
                  </span>
                  <span className="se26-dropzone-spec">
                    PNG / JPG / WEBP &bull; 1200x630 px &bull; Maks 2MB
                  </span>
                </div>

                {seoImageErrors.metaImageDataUrl ? (
                  <p className="text-xs text-rose-600 font-medium">
                    {seoImageErrors.metaImageDataUrl}
                  </p>
                ) : null}

                {/* Meta Image Active Preview Pill */}
                <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex items-center gap-2.5 overflow-hidden">
                    <div className="h-10 w-16 rounded-lg bg-white overflow-hidden border border-slate-200 flex items-center justify-center dark:bg-slate-800 dark:border-slate-700 flex-shrink-0">
                      <img
                        src={seoMetaImagePreviewSrc}
                        alt="Meta banner preview"
                        className="h-full w-full object-cover"
                        onError={(e) => {
                          e.currentTarget.onerror = null;
                          e.currentTarget.src = "/og-image.png";
                        }}
                      />
                    </div>
                    <div className="truncate">
                      <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 block truncate">
                        {seoSettings.metaImageDataUrl ? "Banner Kustom Aktif" : "Banner Bawaan"}
                      </span>
                      <span className="text-[10px] text-slate-500">
                        {isIndo ? "Untuk WA, FB, X, Telegram" : "For WA, FB, X"}
                      </span>
                    </div>
                  </div>

                  {seoSettings.metaImageDataUrl ? (
                    <button
                      type="button"
                      onClick={() => onRemoveSeoImage("metaImageDataUrl")}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-400 hover:text-rose-500 hover:border-rose-200 transition dark:bg-slate-800 dark:border-slate-700"
                      title={isIndo ? "Hapus banner" : "Remove banner"}
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  ) : null}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Live Previews & Real Live SEO Diagnostics */}
        <div className="space-y-6">
          {/* Section 3: Live Preview Simulation Card */}
          <div className="se26-card">
            <div className="se26-card-header">
              <div className="se26-card-title-group">
                <div className="se26-card-icon">
                  <Globe className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="se26-card-title">
                    {isIndo ? "Simulasi Live Pratinjau" : "Live Preview Simulation"}
                  </h2>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <div className="se26-device-group">
                  <button
                    type="button"
                    onClick={() => setActivePreviewTab("google")}
                    className={`se26-device-btn ${
                      activePreviewTab === "google" ? "is-active" : ""
                    }`}
                  >
                    Google
                  </button>
                  <button
                    type="button"
                    onClick={() => setActivePreviewTab("social")}
                    className={`se26-device-btn ${
                      activePreviewTab === "social" ? "is-active" : ""
                    }`}
                  >
                    Social Card
                  </button>
                </div>
              </div>
            </div>

            {activePreviewTab === "google" ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span className="font-semibold uppercase tracking-wider text-[11px] text-slate-400">
                    Google Search Result (SERP)
                  </span>
                  <div className="se26-device-group">
                    <button
                      type="button"
                      onClick={() => setPreviewDevice("desktop")}
                      className={`se26-device-btn ${
                        previewDevice === "desktop" ? "is-active" : ""
                      }`}
                    >
                      <Monitor className="h-3 w-3" />
                      <span>Desktop</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewDevice("mobile")}
                      className={`se26-device-btn ${
                        previewDevice === "mobile" ? "is-active" : ""
                      }`}
                    >
                      <Smartphone className="h-3 w-3" />
                      <span>Mobile</span>
                    </button>
                  </div>
                </div>

                <div className={`se26-serp-box ${previewDevice === "mobile" ? "is-mobile" : ""}`}>
                  <div className="se26-serp-top-row">
                    <div className="se26-serp-favicon-wrap">
                      <img
                        src={seoFaviconPreviewSrc}
                        alt="Google snippet favicon"
                        className="se26-serp-favicon"
                        onError={(e) => {
                          e.currentTarget.onerror = null;
                          e.currentTarget.src = "/favicon.png";
                        }}
                      />
                    </div>
                    <div className="se26-serp-site-meta">
                      <span className="se26-serp-sitename">TP Preneurs</span>
                      <span className="se26-serp-url">{canonicalUrl}</span>
                    </div>
                  </div>

                  <a
                    href={canonicalUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="se26-serp-title"
                  >
                    {title}
                  </a>

                  <p className="se26-serp-snippet">{description}</p>
                </div>

                <div className="pt-2">
                  <span className="font-semibold uppercase tracking-wider text-[11px] text-slate-400 block mb-2">
                    {isIndo ? "Simulasi Tab Browser Google Chrome" : "Browser Tab Simulation"}
                  </span>
                  <div>
                    <div className="se26-browser-tab-bar">
                      <div className="se26-browser-tab">
                        <img
                          src={seoFaviconPreviewSrc}
                          alt="Tab favicon"
                          className="se26-browser-tab-icon"
                          onError={(e) => {
                            e.currentTarget.onerror = null;
                            e.currentTarget.src = "/favicon.png";
                          }}
                        />
                        <span className="se26-browser-tab-title">{title}</span>
                        <X className="h-3 w-3 text-slate-400 hover:text-slate-600 cursor-pointer flex-shrink-0 ml-1" />
                      </div>
                    </div>
                    <div className="se26-browser-viewport">
                      <div className="se26-browser-urlbar">
                        <Globe className="h-3 w-3 text-slate-400" />
                        <span className="truncate">{canonicalUrl}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <span className="font-semibold uppercase tracking-wider text-[11px] text-slate-400 block">
                  {isIndo
                    ? "Pratinjau Berbagi Tautan (WhatsApp, Telegram, Facebook, X)"
                    : "Social Share Preview (WhatsApp, Facebook, Telegram, X)"}
                </span>

                <div className="se26-social-card">
                  <img
                    src={seoMetaImagePreviewSrc}
                    alt="Social Card Banner"
                    className="se26-social-banner"
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = "/og-image.png";
                    }}
                  />
                  <div className="se26-social-content">
                    <span className="se26-social-domain">
                      {canonicalUrl.replace(/^https?:\/\//i, "").split("/")[0] || "TPPRENEURS.COM"}
                    </span>
                    <h3 className="se26-social-title">{title}</h3>
                    <p className="se26-social-desc">{description}</p>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Section 4: Real Live SEO Diagnostics */}
          <div className="se26-card">
            <div className="se26-card-header">
              <div className="se26-card-title-group">
                <div
                  className="se26-card-icon"
                  style={{ background: "rgba(254, 111, 5, 0.12)", color: "#fe6f05" }}
                >
                  <HelpCircle className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="se26-card-title">
                    {isIndo
                      ? "Diagnostik Live HTML Server & Google"
                      : "Live Server SEO Diagnostics"}
                  </h2>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => diagnosticsQuery.refetch()}
                  disabled={diagnosticsQuery.isFetching}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <RefreshCw
                    className={`h-3 w-3 ${diagnosticsQuery.isFetching ? "animate-spin" : ""}`}
                  />
                  <span>Cek Ulang Live</span>
                </button>
                <a
                  href="https://search.google.com/search-console"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--se26-navy)] hover:underline dark:text-sky-400"
                >
                  <span>Search Console</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>

            {diagnosticsQuery.isLoading ? (
              <p className="text-xs text-slate-500">Memeriksa metadata server...</p>
            ) : diagnosticsQuery.isError ? (
              <p className="text-xs text-rose-600">
                Gagal memuat diagnostik live. Klik &quot;Cek Ulang Live&quot; untuk mencoba lagi.
              </p>
            ) : (
              <div className="space-y-3">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-950/60">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2 dark:border-slate-800">
                    <span className="font-bold text-slate-800 dark:text-slate-100">
                      Yang Saat Ini Dikirim Server ke Googlebot (/)
                    </span>
                    <span className="rounded-full bg-[#034c85]/10 px-2 py-0.5 text-[10px] font-bold text-[#034c85] dark:bg-sky-900/40 dark:text-sky-300">
                      Sumber: {String(diagnostics?.effectiveSourceLang || "default").toUpperCase()}
                    </span>
                  </div>
                  <div className="mt-2 space-y-1 text-[11px] text-slate-600 dark:text-slate-300">
                    <p className="truncate">
                      <strong>Title:</strong> {diagnostics?.ssrHome?.metaTitle || "-"}
                    </p>
                    <p className="line-clamp-2">
                      <strong>Description:</strong> {diagnostics?.ssrHome?.metaDescription || "-"}
                    </p>
                    <p className="truncate">
                      <strong>Canonical:</strong> {diagnostics?.ssrHome?.canonicalUrl || "-"}
                    </p>
                    <div className="flex flex-wrap gap-3 pt-1">
                      <a
                        href="/sitemap.xml"
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-[#034c85] hover:underline dark:text-sky-400"
                      >
                        <span>Buka /sitemap.xml ({diagnostics?.sitemap?.totalUrls || 0} URL)</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                      <a
                        href="/favicon.ico"
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-[#034c85] hover:underline dark:text-sky-400"
                      >
                        <span>Cek /favicon.ico</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  </div>
                </div>

                <div className="se26-diag-box">
                  {liveChecks.map((item) => {
                    const StatusIcon =
                      item.status === "ok"
                        ? CheckCircle2
                        : item.status === "warning"
                          ? AlertTriangle
                          : XCircle;
                    const iconColor =
                      item.status === "ok"
                        ? "text-emerald-600"
                        : item.status === "warning"
                          ? "text-[#fe6f05]"
                          : "text-rose-600";
                    return (
                      <div key={item.id} className="se26-diag-item">
                        <StatusIcon className={`h-4 w-4 flex-shrink-0 mt-0.5 ${iconColor}`} />
                        <div>
                          <span className="font-semibold text-slate-800 dark:text-slate-100 block">
                            {item.title}
                          </span>
                          <p className="text-slate-500 dark:text-slate-400 mt-0.5">{item.detail}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Sticky Bottom Action Bar */}
      <div className="se26-bottom-bar">
        <div className="se26-bottom-inner">
          <div className="se26-bottom-status">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>
              {meta?.publishedAt
                ? isIndo
                  ? `Terakhir dipublikasikan: ${new Date(meta.publishedAt).toLocaleDateString(
                      "id-ID",
                      {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      }
                    )}`
                  : `Last published: ${new Date(meta.publishedAt).toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}`
                : isIndo
                  ? "Draf siap disimpan atau dipublikasikan"
                  : "Draft ready to save or publish"}
            </span>
          </div>

          <div className="se26-bottom-actions">
            {onReset ? (
              <button
                type="button"
                onClick={onReset}
                disabled={isLoading || isSaving || isPublishing}
                className="se26-btn-reset"
                title={isIndo ? "Kembalikan ke nilai awal" : "Reset to defaults"}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{isIndo ? "Atur Ulang" : "Reset"}</span>
              </button>
            ) : null}

            <button
              type="button"
              onClick={() => onSave?.({ publish: false })}
              disabled={isLoading || isSaving || isPublishing}
              className="se26-btn-save"
            >
              <Save className="h-3.5 w-3.5" />
              <span>
                {isSaving
                  ? isIndo
                    ? "Menyimpan..."
                    : "Saving..."
                  : isIndo
                    ? "Simpan Draf"
                    : "Save Draft"}
              </span>
            </button>

            <button
              type="button"
              onClick={onPublish}
              disabled={isLoading || isSaving || isPublishing}
              className="se26-btn-publish"
            >
              <Rocket className="h-3.5 w-3.5" />
              <span>
                {isPublishing
                  ? isIndo
                    ? "Menerbitkan..."
                    : "Publishing..."
                  : isIndo
                    ? "Publikasikan"
                    : "Publish Draft"}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
