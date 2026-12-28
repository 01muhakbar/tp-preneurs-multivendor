import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import toast from "react-hot-toast";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronRight,
  Copy,
  ExternalLink,
  Globe,
  Link2,
  Loader2,
  RefreshCw,
  Save,
  Send,
  Sparkles,
  Tag,
  X,
} from "lucide-react";
import {
  createAdminHelpArticle,
  fetchAdminHelpArticleDetail,
  fetchAdminHelpCategories,
  updateAdminHelpArticle,
} from "../../api/helpCenter.ts";
import HelpArticleRichEditor, {
  stripHtmlToPlainText,
} from "../../components/admin/help-center/HelpArticleRichEditor.jsx";
import "./AdminHelpCenter.css";

const slugify = (value) =>
  String(value || "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 160);

const parseKeywordsToList = (raw) =>
  Array.from(
    new Set(
      String(raw || "")
        .split(",")
        .map((k) => k.trim())
        .filter(Boolean)
    )
  );

const CTA_ROUTE_PRESETS = [
  { path: "/auth/register", labelId: "Daftar Akun", labelEn: "Register" },
  { path: "/user/orders", labelId: "Pesanan Saya", labelEn: "My Orders" },
  { path: "/offers", labelId: "Flash Sale & Promo", labelEn: "Flash Sale" },
  { path: "/seller/store-application", labelId: "Buka Toko", labelEn: "Open Store" },
  { path: "/contact-us", labelId: "Hubungi Kami", labelEn: "Contact Us" },
  { path: "/help-center", labelId: "Pusat Bantuan", labelEn: "Help Center" },
];

const EMPTY_ARTICLE_FORM = {
  categoryId: "",
  slug: "",
  tagId: "",
  tagEn: "",
  titleId: "",
  titleEn: "",
  summaryId: "",
  summaryEn: "",
  contentHtmlId: "",
  contentHtmlEn: "",
  keywordsList: [],
  ctaLabelId: "",
  ctaLabelEn: "",
  ctaUrl: "",
  sortOrder: 1,
  isFeatured: false,
  status: "DRAFT",
};

export default function AdminHelpArticleEditorPage() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { i18n } = useTranslation("admin");

  const isId = !(i18n.resolvedLanguage || i18n.language || "id")
    .toLowerCase()
    .startsWith("en");
  const isEditMode = Boolean(id);
  const duplicateFromId = !isEditMode ? searchParams.get("duplicateFrom") : null;
  const sourceArticleId = isEditMode ? id : duplicateFromId;

  const [form, setForm] = useState(EMPTY_ARTICLE_FORM);
  const [slugTouched, setSlugTouched] = useState(false);
  const [orderTouched, setOrderTouched] = useState(false);
  const [editorLang, setEditorLang] = useState("id");
  const [keywordDraft, setKeywordDraft] = useState("");
  const [formError, setFormError] = useState("");
  const [isDirty, setIsDirty] = useState(false);

  const categoriesQuery = useQuery({
    queryKey: ["admin-help-categories"],
    queryFn: fetchAdminHelpCategories,
    staleTime: 30_000,
  });

  const articleQuery = useQuery({
    queryKey: ["admin-help-article-detail", sourceArticleId],
    queryFn: () => fetchAdminHelpArticleDetail(sourceArticleId),
    enabled: Boolean(sourceArticleId),
  });

  const categories = categoriesQuery.data || [];

  // Default category & auto-next sortOrder when creating a brand new article
  useEffect(() => {
    if (isEditMode || duplicateFromId) return;
    if (categories.length === 0) return;
    setForm((prev) => {
      if (prev.categoryId) return prev;
      const firstCat = categories[0];
      const nextOrder = Math.max(1, Number(firstCat.articleCount || 0) + 1);
      return {
        ...prev,
        categoryId: String(firstCat.id),
        sortOrder: nextOrder,
      };
    });
  }, [categories, isEditMode, duplicateFromId]);

  // Hydrate form when editing or duplicating an existing article
  useEffect(() => {
    const art = articleQuery.data;
    if (!art) return;
    const isDuplicate = Boolean(duplicateFromId && !isEditMode);
    const nextTitleId = isDuplicate ? `${art.titleId || ""} (Salinan)` : art.titleId || "";
    const nextTitleEn = isDuplicate
      ? art.titleEn
        ? `${art.titleEn} (Copy)`
        : ""
      : art.titleEn || "";
    const nextSlug = isDuplicate
      ? slugify(`${art.slug || art.titleId}-copy-${Date.now().toString().slice(-4)}`)
      : art.slug || "";

    setForm({
      categoryId: String(art.categoryId || ""),
      slug: nextSlug,
      tagId: art.tagId || "",
      tagEn: art.tagEn || "",
      titleId: nextTitleId,
      titleEn: nextTitleEn,
      summaryId: art.summaryId || "",
      summaryEn: art.summaryEn || "",
      contentHtmlId: art.contentHtmlId || "",
      contentHtmlEn: art.contentHtmlEn || "",
      keywordsList: parseKeywordsToList(art.keywords),
      ctaLabelId: art.ctaLabelId || "",
      ctaLabelEn: art.ctaLabelEn || "",
      ctaUrl: art.ctaUrl || "",
      sortOrder: Number(art.sortOrder || 0) + (isDuplicate ? 1 : 0),
      isFeatured: isDuplicate ? false : Boolean(art.isFeatured),
      status: isDuplicate ? "DRAFT" : art.status || "DRAFT",
    });
    setSlugTouched(!isDuplicate);
    setOrderTouched(!isDuplicate);
    setIsDirty(isDuplicate);
  }, [articleQuery.data, isEditMode, duplicateFromId]);

  // Browser tab unload guard when form has unsaved edits
  useEffect(() => {
    if (!isDirty) return undefined;
    const onBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [isDirty]);

  const updateForm = (updater) => {
    setForm((prev) => (typeof updater === "function" ? updater(prev) : updater));
    setIsDirty(true);
  };

  const handleCategoryChange = (nextCategoryId) => {
    const matched = categories.find((c) => String(c.id) === String(nextCategoryId));
    const suggestedOrder = matched ? Math.max(1, Number(matched.articleCount || 0) + 1) : 1;
    updateForm((prev) => ({
      ...prev,
      categoryId: nextCategoryId,
      sortOrder: !isEditMode && !orderTouched ? suggestedOrder : prev.sortOrder,
    }));
  };

  const addKeywordChips = (rawInput) => {
    const pieces = String(rawInput || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (pieces.length === 0) return;
    updateForm((prev) => ({
      ...prev,
      keywordsList: Array.from(new Set([...prev.keywordsList, ...pieces])).slice(0, 20),
    }));
    setKeywordDraft("");
  };

  const removeKeywordChip = (target) => {
    updateForm((prev) => ({
      ...prev,
      keywordsList: prev.keywordsList.filter((k) => k !== target),
    }));
  };

  const handleCopyIdToEn = () => {
    const hasEnContent =
      Boolean(form.titleEn.trim()) || stripHtmlToPlainText(form.contentHtmlEn).length > 0;
    if (hasEnContent) {
      const ok = window.confirm(
        isId
          ? "Timpa judul, ringkasan, dan konten English (EN) dengan struktur & gambar dari Bahasa Indonesia (ID)?"
          : "Overwrite English (EN) fields with the structure & images from Indonesian (ID)?"
      );
      if (!ok) return;
    }
    updateForm((prev) => ({
      ...prev,
      tagEn: prev.tagId,
      titleEn: prev.titleId,
      summaryEn: prev.summaryId,
      contentHtmlEn: prev.contentHtmlId,
      ctaLabelEn: prev.ctaLabelId,
    }));
    toast.success(
      isId
        ? "Struktur & gambar ID disalin ke EN. Silakan terjemahkan teksnya."
        : "ID structure & images copied to EN. You can now translate the text."
    );
  };

  const idReady = useMemo(
    () =>
      form.titleId.trim().length >= 3 &&
      stripHtmlToPlainText(form.contentHtmlId).length >= 10,
    [form.titleId, form.contentHtmlId]
  );

  const enReady = useMemo(
    () =>
      form.titleEn.trim().length >= 3 &&
      stripHtmlToPlainText(form.contentHtmlEn).length >= 10,
    [form.titleEn, form.contentHtmlEn]
  );

  const saveMutation = useMutation({
    mutationFn: async ({ overrideStatus }) => {
      const targetStatus = overrideStatus || form.status || "DRAFT";
      const finalKeywords = keywordDraft.trim()
        ? Array.from(new Set([...form.keywordsList, keywordDraft.trim()]))
        : form.keywordsList;

      const payload = {
        categoryId: Number(form.categoryId),
        slug: slugify(form.slug || form.titleId),
        tagId: form.tagId.trim(),
        tagEn: form.tagEn.trim() || form.tagId.trim(),
        titleId: form.titleId.trim(),
        titleEn: form.titleEn.trim() || form.titleId.trim(),
        summaryId: form.summaryId.trim(),
        summaryEn: form.summaryEn.trim() || form.summaryId.trim(),
        contentHtmlId: form.contentHtmlId.trim(),
        contentHtmlEn: form.contentHtmlEn.trim() || form.contentHtmlId.trim(),
        keywords: finalKeywords.join(", "),
        ctaLabelId: form.ctaLabelId.trim(),
        ctaLabelEn: form.ctaLabelEn.trim() || form.ctaLabelId.trim(),
        ctaUrl: form.ctaUrl.trim(),
        sortOrder: Number(form.sortOrder || 0),
        isFeatured: Boolean(form.isFeatured),
        status: targetStatus,
      };

      if (isEditMode) {
        return updateAdminHelpArticle(id, payload);
      }
      return createAdminHelpArticle(payload);
    },
    onSuccess: async (_saved, variables) => {
      setIsDirty(false);
      setFormError("");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin-help-summary"] }),
        queryClient.invalidateQueries({ queryKey: ["admin-help-categories"] }),
        queryClient.invalidateQueries({ queryKey: ["admin-help-articles"] }),
        queryClient.invalidateQueries({ queryKey: ["admin-help-article-detail"] }),
        queryClient.invalidateQueries({ queryKey: ["help-center"] }),
      ]);
      const published = (variables?.overrideStatus || form.status) === "PUBLISHED";
      toast.success(
        published
          ? isId
            ? "Artikel bantuan berhasil disimpan & diterbitkan ke /help-center!"
            : "Help article saved & published live to /help-center!"
          : isId
            ? "Artikel bantuan berhasil disimpan sebagai Draft."
            : "Help article saved as Draft."
      );
      navigate("/admin/help-center");
    },
    onError: (err) => {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        (isId ? "Gagal menyimpan artikel bantuan." : "Failed to save help article.");
      setFormError(msg);
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
  });

  const handleSave = (overrideStatus = null) => {
    setFormError("");
    if (!form.categoryId) {
      setFormError(
        isId ? "Pilih kategori artikel terlebih dahulu." : "Please select a category first."
      );
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    if (form.titleId.trim().length < 3) {
      setEditorLang("id");
      setFormError(
        isId
          ? "Judul Artikel (ID) wajib diisi minimal 3 karakter."
          : "Indonesian Article Title (ID) is required (min. 3 characters)."
      );
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    const plainId = stripHtmlToPlainText(form.contentHtmlId);
    if (plainId.length < 10) {
      setEditorLang("id");
      setFormError(
        isId
          ? "Konten Artikel (ID) tidak boleh kosong (minimal 10 karakter teks panduan)."
          : "Indonesian Article Content (ID) cannot be empty (minimum 10 characters of text)."
      );
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    const resolvedSlug = slugify(form.slug || form.titleId);
    if (!resolvedSlug) {
      setFormError(
        isId ? "Slug URL tidak valid. Mohon periksa judul atau slug." : "Invalid Slug URL."
      );
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    saveMutation.mutate({ overrideStatus });
  };

  const handleBack = () => {
    if (isDirty) {
      const ok = window.confirm(
        isId
          ? "Ada perubahan yang belum disimpan. Yakin ingin kembali ke daftar Pusat Bantuan?"
          : "You have unsaved changes. Are you sure you want to leave this editor?"
      );
      if (!ok) return;
    }
    navigate("/admin/help-center");
  };

  const previewSlug = slugify(form.slug || form.titleId) || "slug-artikel-anda";
  const activeTagPreview =
    editorLang === "id" ? form.tagId : form.tagEn || form.tagId;
  const activeTitlePreview =
    editorLang === "id"
      ? form.titleId || (isId ? "Judul Artikel Panduan" : "Guide Article Title")
      : form.titleEn || form.titleId || "Guide Article Title";
  const activeSummaryPreview =
    editorLang === "id"
      ? form.summaryId
      : form.summaryEn || form.summaryId;

  if (sourceArticleId && articleQuery.isLoading) {
    return (
      <div className="mx-auto flex h-72 max-w-[1280px] items-center justify-center">
        <div className="flex items-center gap-3 text-sm font-semibold text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin text-[#034c85]" />
          <span>{isId ? "Memuat editor artikel..." : "Loading article editor..."}</span>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[1280px] space-y-6 pb-12">
      {/* Sticky Top Action Bar */}
      <div className="sticky top-0 z-20 -mx-2 rounded-2xl border border-slate-200 bg-white/95 px-4 py-3.5 shadow-sm backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/95 sm:px-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <nav className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
              <button
                type="button"
                onClick={handleBack}
                className="inline-flex items-center gap-1 hover:text-[#034c85] dark:hover:text-sky-400"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>{isId ? "Pusat Bantuan" : "Help Center"}</span>
              </button>
              <ChevronRight className="h-3.5 w-3.5" />
              <span className="font-bold text-[#fe6f05]">
                {isEditMode
                  ? isId
                    ? "Edit Artikel"
                    : "Edit Article"
                  : duplicateFromId
                    ? isId
                      ? "Duplikat Artikel"
                      : "Duplicate Article"
                    : isId
                      ? "Buat Artikel Baru"
                      : "Create Help Article"}
              </span>
            </nav>
            <div className="mt-1 flex flex-wrap items-center gap-2.5">
              <h1 className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-xl">
                {isEditMode
                  ? isId
                    ? "Edit Artikel Bantuan"
                    : "Edit Help Article"
                  : isId
                    ? "Buat Artikel Bantuan Baru"
                    : "Create New Help Article"}
              </h1>
              {isDirty ? (
                <span className="hc-unsaved-pill inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold">
                  <AlertCircle className="h-3 w-3 text-[#fe6f05]" />
                  <span>{isId ? "Belum Disimpan" : "Unsaved Changes"}</span>
                </span>
              ) : null}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isEditMode && form.status === "PUBLISHED" ? (
              <a
                href={`/help-center/article/${previewSlug}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 hover:border-[#034c85] hover:text-[#034c85] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>{isId ? "Lihat Live" : "View Live"}</span>
              </a>
            ) : null}

            <button
              type="button"
              onClick={handleBack}
              className="inline-flex h-9 items-center rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-bold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
            >
              {isId ? "Batal" : "Cancel"}
            </button>

            <button
              type="button"
              disabled={saveMutation.isPending}
              onClick={() => handleSave("DRAFT")}
              className="hc-btn-navy inline-flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-xs font-bold text-white disabled:opacity-50"
            >
              {saveMutation.isPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              <span>{isId ? "Simpan Draft" : "Save as Draft"}</span>
            </button>

            <button
              type="button"
              disabled={saveMutation.isPending}
              onClick={() => handleSave("PUBLISHED")}
              className="hc-btn-primary inline-flex h-9 items-center gap-1.5 rounded-lg px-4 text-xs font-bold text-white disabled:opacity-50"
            >
              {saveMutation.isPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Send className="h-3.5 w-3.5" />
              )}
              <span>{isId ? "Simpan & Terbitkan" : "Save & Publish"}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Prominent Error Banner */}
      {formError ? (
        <div className="hc-notice-error flex items-center justify-between gap-3 rounded-xl px-4 py-3 text-sm font-semibold">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{formError}</span>
          </div>
          <button type="button" onClick={() => setFormError("")}>
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : null}

      {/* Main 2-Column Workspace */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* LEFT COLUMN (8 cols): Writing Canvas */}
        <div className="space-y-5 lg:col-span-8">
          {/* Bilingual Switcher Card */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setEditorLang("id")}
                className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
                  editorLang === "id"
                    ? "hc-lang-pill-active shadow-xs"
                    : "bg-slate-100 text-slate-600 hover:text-slate-900 dark:bg-slate-800 dark:text-slate-300"
                }`}
              >
                <Globe className="h-3.5 w-3.5" />
                <span>Bahasa Indonesia (ID) *</span>
                <span
                  className={`inline-flex h-4 w-4 items-center justify-center rounded-full text-[10px] ${
                    idReady
                      ? "bg-emerald-500 text-white"
                      : "bg-amber-400/90 text-slate-950"
                  }`}
                  title={
                    idReady
                      ? isId
                        ? "Konten ID lengkap"
                        : "ID content complete"
                      : isId
                        ? "Konten ID belum lengkap"
                        : "ID content incomplete"
                  }
                >
                  {idReady ? <Check className="h-2.5 w-2.5" /> : "!"}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setEditorLang("en")}
                className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
                  editorLang === "en"
                    ? "hc-lang-pill-active shadow-xs"
                    : "bg-slate-100 text-slate-600 hover:text-slate-900 dark:bg-slate-800 dark:text-slate-300"
                }`}
              >
                <Globe className="h-3.5 w-3.5" />
                <span>English (EN)</span>
                <span
                  className={`inline-flex h-4 w-4 items-center justify-center rounded-full text-[10px] ${
                    enReady
                      ? "bg-emerald-500 text-white"
                      : "bg-slate-400/60 text-white"
                  }`}
                  title={
                    enReady
                      ? isId
                        ? "Konten EN lengkap"
                        : "EN content complete"
                      : isId
                        ? "Opsional — akan fallback ke ID jika kosong"
                        : "Optional — falls back to ID if empty"
                  }
                >
                  {enReady ? <Check className="h-2.5 w-2.5" /> : "–"}
                </span>
              </button>
            </div>

            {editorLang === "en" ? (
              <button
                type="button"
                onClick={handleCopyIdToEn}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#034c85]/35 bg-[#034c85]/10 px-3 py-1.5 text-xs font-bold text-[#034c85] transition hover:bg-[#034c85]/20 dark:border-sky-500/40 dark:bg-sky-950/50 dark:text-sky-300"
              >
                <Copy className="h-3.5 w-3.5" />
                <span>
                  {isId ? "Salin Struktur & Gambar ID → EN" : "Copy Structure & Images ID → EN"}
                </span>
              </button>
            ) : (
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {isId
                  ? "Versi ID wajib diisi; versi EN opsional (fallback ke ID jika kosong)."
                  : "ID version is required; EN is optional (falls back to ID if blank)."}
              </span>
            )}
          </div>

          {/* Title, Tag Prefix & Summary Card */}
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  {editorLang === "id" ? "Tag Prefix (ID)" : "Tag Prefix (EN)"}
                </label>
                <input
                  type="text"
                  value={editorLang === "id" ? form.tagId : form.tagEn}
                  onChange={(e) =>
                    updateForm((p) => ({
                      ...p,
                      [editorLang === "id" ? "tagId" : "tagEn"]: e.target.value,
                    }))
                  }
                  placeholder={editorLang === "id" ? "Akun Saya" : "My Account"}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  {isId
                    ? editorLang === "id"
                      ? "Judul Artikel (ID) *"
                      : "Judul Artikel (EN)"
                    : editorLang === "id"
                      ? "Article Title (ID) *"
                      : "Article Title (EN)"}
                </label>
                <input
                  type="text"
                  value={editorLang === "id" ? form.titleId : form.titleEn}
                  onChange={(e) => {
                    const val = e.target.value;
                    updateForm((p) => ({
                      ...p,
                      [editorLang === "id" ? "titleId" : "titleEn"]: val,
                      ...(editorLang === "id" && !slugTouched ? { slug: slugify(val) } : {}),
                    }));
                  }}
                  placeholder={
                    editorLang === "id"
                      ? "Bagaimana cara membuat akun TP Preneurs?"
                      : "How do I create a TP Preneurs account?"
                  }
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  {isId
                    ? editorLang === "id"
                      ? "Ringkasan Singkat (ID)"
                      : "Ringkasan Singkat (EN)"
                    : editorLang === "id"
                      ? "Short Summary (ID)"
                      : "Short Summary (EN)"}
                </label>
                <span className="text-[11px] text-slate-400">
                  {(editorLang === "id" ? form.summaryId : form.summaryEn).length}/240
                </span>
              </div>
              <textarea
                rows={2}
                maxLength={240}
                value={editorLang === "id" ? form.summaryId : form.summaryEn}
                onChange={(e) =>
                  updateForm((p) => ({
                    ...p,
                    [editorLang === "id" ? "summaryId" : "summaryEn"]: e.target.value,
                  }))
                }
                placeholder={
                  editorLang === "id"
                    ? "Ringkasan 1–2 kalimat yang tampil pada hasil pencarian dan kartu panduan."
                    : "Brief 1–2 sentence summary displayed in search results and guide cards."
                }
                className="mt-1.5 w-full resize-none rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            {/* Dual-Mode Visual WYSIWYG + HTML + Preview Editor */}
            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                {isId
                  ? editorLang === "id"
                    ? "Isi Panduan Artikel (ID) *"
                    : "Isi Panduan Artikel (EN)"
                  : editorLang === "id"
                    ? "Article Guide Content (ID) *"
                    : "Article Guide Content (EN)"}
              </label>
              <HelpArticleRichEditor
                value={editorLang === "id" ? form.contentHtmlId : form.contentHtmlEn}
                onChange={(nextHtml) =>
                  updateForm((p) => ({
                    ...p,
                    [editorLang === "id" ? "contentHtmlId" : "contentHtmlEn"]: nextHtml,
                  }))
                }
                editorLang={editorLang}
                uiIsId={isId}
                onUploadError={(msg) => setFormError(msg)}
              />
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN (4 cols): Publishing, URL, CTA, Keywords & Live Card Preview */}
        <div className="space-y-5 lg:col-span-4">
          {/* Publishing Settings */}
          <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <h2 className="border-b border-slate-100 pb-2.5 text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:border-slate-800 dark:text-slate-200">
              {isId ? "Pengaturan Publikasi" : "Publishing Settings"}
            </h2>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                {isId ? "Kategori *" : "Category *"}
              </label>
              <select
                value={form.categoryId}
                onChange={(e) => handleCategoryChange(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <option value="">{isId ? "-- Pilih Kategori --" : "-- Select Category --"}</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {isId ? cat.nameId : cat.nameEn || cat.nameId}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                  Status
                </label>
                <select
                  value={form.status}
                  onChange={(e) => updateForm((p) => ({ ...p, status: e.target.value }))}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-bold dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  <option value="DRAFT">DRAFT</option>
                  <option value="PUBLISHED">PUBLISHED</option>
                  <option value="ARCHIVED">ARCHIVED</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                  {isId ? "Urutan Tampil" : "Sort Order"}
                </label>
                <input
                  type="number"
                  min={0}
                  value={form.sortOrder}
                  onChange={(e) => {
                    setOrderTouched(true);
                    updateForm((p) => ({ ...p, sortOrder: Number(e.target.value) || 0 }));
                  }}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
            </div>
            <p className="-mt-2 text-[11px] text-slate-400">
              {isId
                ? "Angka urutan lebih kecil tampil lebih atas dalam kategori."
                : "Smaller order numbers appear higher inside the category."}
            </p>

            <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 dark:border-slate-700 dark:bg-slate-800/50">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-200">
                <Sparkles className="h-4 w-4 text-[#fe6f05]" />
                <span>{isId ? "Tampilkan di Topik Populer" : "Feature on Help Home"}</span>
              </div>
              <input
                type="checkbox"
                checked={form.isFeatured}
                onChange={(e) => updateForm((p) => ({ ...p, isFeatured: e.target.checked }))}
                className="h-4 w-4 rounded border-slate-300 text-[#fe6f05]"
              />
            </label>
          </section>

          {/* Slug URL & Live Path */}
          <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <label className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                Slug URL *
              </label>
              <button
                type="button"
                onClick={() => {
                  setSlugTouched(false);
                  updateForm((p) => ({ ...p, slug: slugify(p.titleId) }));
                }}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-[#034c85] hover:text-[#fe6f05] dark:text-sky-400"
              >
                <RefreshCw className="h-3 w-3" />
                <span>{isId ? "Sync Judul" : "Sync Title"}</span>
              </button>
            </div>
            <input
              type="text"
              value={form.slug}
              onChange={(e) => {
                setSlugTouched(true);
                updateForm((p) => ({ ...p, slug: e.target.value }));
              }}
              placeholder="cara-membuat-akun-tp-preneurs"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            <div className="rounded-lg bg-slate-100 px-2.5 py-1.5 font-mono text-[11px] text-slate-600 break-all dark:bg-slate-800 dark:text-sky-300">
              tppreneurs.com/help-center/article/{previewSlug}
            </div>
          </section>

          {/* CTA Button Card with Quick Presets */}
          <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5 dark:border-slate-800">
              <Link2 className="h-4 w-4 text-[#fe6f05]" />
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                {isId ? "Tombol Aksi CTA (Opsional)" : "Action Button CTA (Optional)"}
              </h2>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                {editorLang === "id" ? "Label Tombol CTA (ID)" : "CTA Button Label (EN)"}
              </label>
              <input
                type="text"
                value={editorLang === "id" ? form.ctaLabelId : form.ctaLabelEn}
                onChange={(e) =>
                  updateForm((p) => ({
                    ...p,
                    [editorLang === "id" ? "ctaLabelId" : "ctaLabelEn"]: e.target.value,
                  }))
                }
                placeholder={editorLang === "id" ? "Daftar Sekarang" : "Register Now"}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                {isId ? "URL Tujuan CTA" : "CTA Target URL"}
              </label>
              <input
                type="text"
                value={form.ctaUrl}
                onChange={(e) => updateForm((p) => ({ ...p, ctaUrl: e.target.value }))}
                placeholder="/auth/register atau https://..."
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {CTA_ROUTE_PRESETS.map((preset) => (
                  <button
                    key={preset.path}
                    type="button"
                    onClick={() =>
                      updateForm((p) => ({
                        ...p,
                        ctaUrl: preset.path,
                        ctaLabelId: p.ctaLabelId || preset.labelId,
                        ctaLabelEn: p.ctaLabelEn || preset.labelEn,
                      }))
                    }
                    className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-semibold text-slate-600 transition hover:border-[#034c85] hover:text-[#034c85] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                  >
                    {isId ? preset.labelId : preset.labelEn}
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* Search Keywords Chips */}
          <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2">
              <Tag className="h-4 w-4 text-[#034c85] dark:text-sky-400" />
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                {isId ? "Kata Kunci Pencarian" : "Search Keywords"}
              </h2>
            </div>

            {form.keywordsList.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {form.keywordsList.map((kw) => (
                  <span
                    key={kw}
                    className="hc-keyword-chip inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold"
                  >
                    <span>{kw}</span>
                    <button
                      type="button"
                      onClick={() => removeKeywordChip(kw)}
                      aria-label={`Remove ${kw}`}
                      className="rounded-full p-0.5 hover:bg-black/10"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            ) : null}

            <input
              type="text"
              value={keywordDraft}
              onChange={(e) => setKeywordDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === ",") {
                  e.preventDefault();
                  addKeywordChips(keywordDraft);
                } else if (e.key === "Backspace" && !keywordDraft && form.keywordsList.length > 0) {
                  removeKeywordChip(form.keywordsList[form.keywordsList.length - 1]);
                }
              }}
              onBlur={() => {
                if (keywordDraft.trim()) addKeywordChips(keywordDraft);
              }}
              placeholder={
                isId
                  ? "Ketik kata kunci lalu tekan Enter..."
                  : "Type keyword and press Enter..."
              }
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </section>

          {/* Live Portal Card Preview */}
          <section className="space-y-2.5 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
              {isId ? "Pratinjau Kartu di /help-center" : "Live Card Preview on /help-center"}
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-950/60">
              {activeTagPreview ? (
                <span className="inline-block rounded-md bg-[#034c85]/15 px-2 py-0.5 text-[10px] font-extrabold text-[#034c85] dark:bg-sky-500/20 dark:text-sky-300">
                  {activeTagPreview}
                </span>
              ) : null}
              <h3 className="mt-1.5 text-sm font-bold leading-snug text-slate-900 dark:text-white">
                {activeTitlePreview}
              </h3>
              {activeSummaryPreview ? (
                <p className="mt-1 line-clamp-2 text-xs text-slate-500 dark:text-slate-400">
                  {activeSummaryPreview}
                </p>
              ) : null}
              <div className="mt-3 flex items-center justify-between text-[11px] font-semibold text-slate-500">
                <span>{editorLang === "id" ? "Baca panduan" : "Read guide"}</span>
                <ArrowRight className="h-3.5 w-3.5 text-[#fe6f05]" />
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
