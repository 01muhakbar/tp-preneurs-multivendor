import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import {
  BookOpen,
  CheckCircle2,
  CircleAlert,
  ExternalLink,
  Eye,
  FileText,
  FolderTree,
  Image as ImageIcon,
  Loader2,
  MessageSquareHeart,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Star,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  X,
} from "lucide-react";
import {
  createAdminHelpArticle,
  createAdminHelpCategory,
  deleteAdminHelpArticle,
  deleteAdminHelpCategory,
  deleteAdminHelpFeedback,
  fetchAdminHelpArticles,
  fetchAdminHelpCategories,
  fetchAdminHelpFeedbacks,
  fetchAdminHelpSummary,
  seedAdminHelpDefaults,
  updateAdminHelpArticle,
  updateAdminHelpArticleStatus,
  updateAdminHelpCategory,
} from "../../api/helpCenter.ts";
import { uploadAdminImage } from "../../lib/adminApi.js";
import { resolveAssetUrl } from "../../lib/assetUrl.js";
import { prevData } from "../../lib/rq.ts";
import { HELP_ICON_OPTIONS, resolveHelpCategoryIcon } from "../../utils/helpCenterIcons.js";
import { sanitizeRichTextHtml } from "../../utils/sanitizeRichTextHtml.js";
import "./AdminHelpCenter.css";

const slugify = (value) =>
  String(value || "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 160);

const getApiErrorMessage = (err, fallback) =>
  err?.response?.data?.message || err?.message || fallback;

const EMPTY_CATEGORY_FORM = {
  slug: "",
  nameId: "",
  nameEn: "",
  descriptionId: "",
  descriptionEn: "",
  icon: "CircleHelp",
  sortOrder: 0,
  isActive: true,
};

const EMPTY_ARTICLE_FORM = {
  categoryId: "",
  slug: "",
  tagId: "",
  tagEn: "",
  titleId: "",
  titleEn: "",
  summaryId: "",
  summaryEn: "",
  contentHtmlId: "<p></p>",
  contentHtmlEn: "<p></p>",
  keywords: "",
  ctaLabelId: "",
  ctaLabelEn: "",
  ctaUrl: "",
  sortOrder: 0,
  isFeatured: false,
  status: "PUBLISHED",
};

const STATUS_BADGE = {
  PUBLISHED: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300",
  DRAFT: "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300",
  ARCHIVED: "bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
};

const HTML_SNIPPETS = [
  { labelId: "H3", labelEn: "H3", snippet: "\n<h3>Subjudul</h3>\n" },
  { labelId: "Paragraf", labelEn: "Paragraph", snippet: "\n<p>Tulis penjelasan di sini.</p>\n" },
  {
    labelId: "Langkah (OL)",
    labelEn: "Steps (OL)",
    snippet: "\n<ol>\n  <li>Langkah pertama</li>\n  <li>Langkah kedua</li>\n</ol>\n",
  },
  {
    labelId: "Daftar (UL)",
    labelEn: "List (UL)",
    snippet: "\n<ul>\n  <li><strong>Poin:</strong> penjelasan</li>\n</ul>\n",
  },
  {
    labelId: "Catatan",
    labelEn: "Note",
    snippet: "\n<blockquote><strong>Catatan Penting:</strong> Tulis informasi penting di sini.</blockquote>\n",
  },
  { labelId: "Tautan", labelEn: "Link", snippet: ' <a href="/auth/register">Teks Tautan</a> ' },
];

export default function AdminHelpCenterPage() {
  const { i18n } = useTranslation("admin");
  const queryClient = useQueryClient();
  const isId = !(i18n.resolvedLanguage || i18n.language || "id").toLowerCase().startsWith("en");

  const [activeTab, setActiveTab] = useState("articles");
  const [notice, setNotice] = useState({ type: "", text: "" });
  const [modalError, setModalError] = useState("");
  const [uploadingArticleImage, setUploadingArticleImage] = useState(false);
  const articleTextareaRef = useRef(null);
  const articleImageInputRef = useRef(null);

  // Articles filters
  const [articleSearchInput, setArticleSearchInput] = useState("");
  const [articleSearch, setArticleSearch] = useState("");
  const [articleCategoryFilter, setArticleCategoryFilter] = useState("ALL");
  const [articleStatusFilter, setArticleStatusFilter] = useState("ALL");
  const [articlePage, setArticlePage] = useState(1);

  // Feedbacks filters
  const [feedbackHelpfulFilter, setFeedbackHelpfulFilter] = useState("ALL");
  const [feedbackSearchInput, setFeedbackSearchInput] = useState("");
  const [feedbackSearch, setFeedbackSearch] = useState("");
  const [feedbackPage, setFeedbackPage] = useState(1);

  // Category modal state
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [editingCategoryId, setEditingCategoryId] = useState(null);
  const [categoryForm, setCategoryForm] = useState(EMPTY_CATEGORY_FORM);
  const [categorySlugTouched, setCategorySlugTouched] = useState(false);

  // Article modal state
  const [articleModalOpen, setArticleModalOpen] = useState(false);
  const [editingArticleId, setEditingArticleId] = useState(null);
  const [articleForm, setArticleForm] = useState(EMPTY_ARTICLE_FORM);
  const [articleSlugTouched, setArticleSlugTouched] = useState(false);
  const [editorLang, setEditorLang] = useState("id");
  const [previewHtml, setPreviewHtml] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setArticleSearch(articleSearchInput.trim());
      setArticlePage(1);
    }, 280);
    return () => clearTimeout(timer);
  }, [articleSearchInput]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setFeedbackSearch(feedbackSearchInput.trim());
      setFeedbackPage(1);
    }, 280);
    return () => clearTimeout(timer);
  }, [feedbackSearchInput]);

  useEffect(() => {
    if (!categoryModalOpen && !articleModalOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        setCategoryModalOpen(false);
        setArticleModalOpen(false);
        setModalError("");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [categoryModalOpen, articleModalOpen]);

  const flashNotice = (type, text) => {
    setNotice({ type, text });
    setTimeout(() => setNotice({ type: "", text: "" }), 5000);
  };

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ["admin-help-summary"] });
    queryClient.invalidateQueries({ queryKey: ["admin-help-categories"] });
    queryClient.invalidateQueries({ queryKey: ["admin-help-articles"] });
    queryClient.invalidateQueries({ queryKey: ["admin-help-feedbacks"] });
    queryClient.invalidateQueries({ queryKey: ["help-center"] });
  };

  // Queries
  const summaryQuery = useQuery({
    queryKey: ["admin-help-summary"],
    queryFn: fetchAdminHelpSummary,
  });

  const categoriesQuery = useQuery({
    queryKey: ["admin-help-categories"],
    queryFn: fetchAdminHelpCategories,
  });

  const articlesQuery = useQuery({
    queryKey: [
      "admin-help-articles",
      articlePage,
      articleSearch,
      articleCategoryFilter,
      articleStatusFilter,
    ],
    queryFn: () =>
      fetchAdminHelpArticles({
        page: articlePage,
        limit: 15,
        search: articleSearch || undefined,
        categoryId: articleCategoryFilter !== "ALL" ? articleCategoryFilter : undefined,
        status: articleStatusFilter !== "ALL" ? articleStatusFilter : undefined,
      }),
    placeholderData: prevData,
  });

  const feedbacksQuery = useQuery({
    queryKey: ["admin-help-feedbacks", feedbackPage, feedbackHelpfulFilter, feedbackSearch],
    queryFn: () =>
      fetchAdminHelpFeedbacks({
        page: feedbackPage,
        limit: 20,
        isHelpful: feedbackHelpfulFilter !== "ALL" ? feedbackHelpfulFilter : undefined,
        search: feedbackSearch || undefined,
      }),
    enabled: activeTab === "feedbacks",
    placeholderData: prevData,
  });

  // Mutations
  const seedMutation = useMutation({
    mutationFn: seedAdminHelpDefaults,
    onSuccess: (res) => {
      invalidateAll();
      flashNotice(
        "success",
        isId
          ? `Sinkronisasi konten default selesai (${res.categoriesCreated} kategori baru, ${res.articlesCreated} artikel baru).`
          : `Default content synced (${res.categoriesCreated} new categories, ${res.articlesCreated} new articles).`
      );
    },
    onError: (err) => flashNotice("error", getApiErrorMessage(err, "Failed to seed defaults.")),
  });

  const saveCategoryMutation = useMutation({
    mutationFn: ({ id, payload }) =>
      id ? updateAdminHelpCategory(id, payload) : createAdminHelpCategory(payload),
    onSuccess: () => {
      invalidateAll();
      setModalError("");
      setCategoryModalOpen(false);
      flashNotice(
        "success",
        isId ? "Kategori bantuan berhasil disimpan." : "Help category saved successfully."
      );
    },
    onError: (err) => setModalError(getApiErrorMessage(err, "Failed to save category.")),
  });

  const deleteCategoryMutation = useMutation({
    mutationFn: deleteAdminHelpCategory,
    onSuccess: () => {
      invalidateAll();
      flashNotice(
        "success",
        isId ? "Kategori bantuan berhasil dihapus." : "Help category deleted."
      );
    },
    onError: (err) => flashNotice("error", getApiErrorMessage(err, "Failed to delete category.")),
  });

  const saveArticleMutation = useMutation({
    mutationFn: ({ id, payload }) =>
      id ? updateAdminHelpArticle(id, payload) : createAdminHelpArticle(payload),
    onSuccess: () => {
      invalidateAll();
      setModalError("");
      setArticleModalOpen(false);
      flashNotice(
        "success",
        isId ? "Artikel bantuan berhasil disimpan." : "Help article saved successfully."
      );
    },
    onError: (err) => setModalError(getApiErrorMessage(err, "Failed to save article.")),
  });

  const statusArticleMutation = useMutation({
    mutationFn: ({ id, status }) => updateAdminHelpArticleStatus(id, status),
    onSuccess: () => {
      invalidateAll();
      flashNotice(
        "success",
        isId ? "Status artikel berhasil diperbarui." : "Article status updated."
      );
    },
    onError: (err) => flashNotice("error", getApiErrorMessage(err, "Failed to update status.")),
  });

  const deleteArticleMutation = useMutation({
    mutationFn: deleteAdminHelpArticle,
    onSuccess: () => {
      invalidateAll();
      flashNotice(
        "success",
        isId ? "Artikel bantuan berhasil dihapus." : "Help article deleted."
      );
    },
    onError: (err) => flashNotice("error", getApiErrorMessage(err, "Failed to delete article.")),
  });

  const deleteFeedbackMutation = useMutation({
    mutationFn: deleteAdminHelpFeedback,
    onSuccess: () => {
      invalidateAll();
      flashNotice("success", isId ? "Umpan balik dihapus." : "Feedback deleted.");
    },
    onError: (err) => flashNotice("error", getApiErrorMessage(err, "Failed to delete feedback.")),
  });

  const categories = categoriesQuery.data || [];
  const articles = articlesQuery.data?.items || [];
  const articlePagination = articlesQuery.data?.pagination || { page: 1, totalPages: 1, total: 0 };
  const feedbacks = feedbacksQuery.data?.items || [];
  const feedbackPagination = feedbacksQuery.data?.pagination || {
    page: 1,
    totalPages: 1,
    total: 0,
  };
  const summary = summaryQuery.data;

  // Handlers
  const openCreateCategory = () => {
    setModalError("");
    setEditingCategoryId(null);
    setCategoryForm({ ...EMPTY_CATEGORY_FORM, sortOrder: categories.length + 1 });
    setCategorySlugTouched(false);
    setCategoryModalOpen(true);
  };

  const openEditCategory = (cat) => {
    setModalError("");
    setEditingCategoryId(cat.id);
    setCategoryForm({
      slug: cat.slug || "",
      nameId: cat.nameId || "",
      nameEn: cat.nameEn || "",
      descriptionId: cat.descriptionId || "",
      descriptionEn: cat.descriptionEn || "",
      icon: cat.icon || "CircleHelp",
      sortOrder: Number(cat.sortOrder || 0),
      isActive: Boolean(cat.isActive),
    });
    setCategorySlugTouched(true);
    setCategoryModalOpen(true);
  };

  const handleSubmitCategory = (e) => {
    e.preventDefault();
    setModalError("");
    if (!categoryForm.nameId.trim()) {
      setModalError(
        isId ? "Nama kategori (ID) wajib diisi." : "Category name (ID) is required."
      );
      return;
    }
    saveCategoryMutation.mutate({
      id: editingCategoryId,
      payload: {
        ...categoryForm,
        slug: slugify(categoryForm.slug || categoryForm.nameId),
        nameEn: categoryForm.nameEn.trim() || categoryForm.nameId.trim(),
        sortOrder: Number(categoryForm.sortOrder || 0),
      },
    });
  };

  const openCreateArticle = () => {
    setModalError("");
    setEditingArticleId(null);
    setArticleForm({
      ...EMPTY_ARTICLE_FORM,
      categoryId: categories[0]?.id ? String(categories[0].id) : "",
    });
    setArticleSlugTouched(false);
    setEditorLang("id");
    setPreviewHtml(false);
    setArticleModalOpen(true);
  };

  const openEditArticle = (art) => {
    setModalError("");
    setEditingArticleId(art.id);
    setArticleForm({
      categoryId: String(art.categoryId || ""),
      slug: art.slug || "",
      tagId: art.tagId || "",
      tagEn: art.tagEn || "",
      titleId: art.titleId || "",
      titleEn: art.titleEn || "",
      summaryId: art.summaryId || "",
      summaryEn: art.summaryEn || "",
      contentHtmlId: art.contentHtmlId || "",
      contentHtmlEn: art.contentHtmlEn || "",
      keywords: art.keywords || "",
      ctaLabelId: art.ctaLabelId || "",
      ctaLabelEn: art.ctaLabelEn || "",
      ctaUrl: art.ctaUrl || "",
      sortOrder: Number(art.sortOrder || 0),
      isFeatured: Boolean(art.isFeatured),
      status: art.status || "PUBLISHED",
    });
    setArticleSlugTouched(true);
    setEditorLang("id");
    setPreviewHtml(false);
    setArticleModalOpen(true);
  };

  const handleSubmitArticle = (e) => {
    e.preventDefault();
    setModalError("");
    if (!articleForm.categoryId) {
      setModalError(
        isId ? "Pilih kategori artikel terlebih dahulu." : "Select an article category first."
      );
      return;
    }
    if (!articleForm.titleId.trim() || !articleForm.contentHtmlId.trim()) {
      setEditorLang("id");
      setPreviewHtml(false);
      setModalError(
        isId
          ? "Judul (ID) dan Konten HTML (ID) wajib diisi terlebih dahulu."
          : "Indonesian Title (ID) and HTML Content (ID) are required before saving."
      );
      return;
    }
    saveArticleMutation.mutate({
      id: editingArticleId,
      payload: {
        ...articleForm,
        categoryId: Number(articleForm.categoryId),
        slug: slugify(articleForm.slug || articleForm.titleId),
        titleEn: articleForm.titleEn.trim() || articleForm.titleId.trim(),
        contentHtmlEn: articleForm.contentHtmlEn.trim() || articleForm.contentHtmlId.trim(),
        sortOrder: Number(articleForm.sortOrder || 0),
      },
    });
  };

  const insertHtmlAtCursor = (snippet) => {
    const field = editorLang === "id" ? "contentHtmlId" : "contentHtmlEn";
    const textarea = articleTextareaRef.current;
    if (textarea && !previewHtml) {
      const start = textarea.selectionStart ?? (articleForm[field] || "").length;
      const end = textarea.selectionEnd ?? start;
      setArticleForm((prev) => {
        const current = prev[field] || "";
        return {
          ...prev,
          [field]: `${current.slice(0, start)}${snippet}${current.slice(end)}`,
        };
      });
      requestAnimationFrame(() => {
        textarea.focus();
        const nextPos = start + snippet.length;
        textarea.setSelectionRange(nextPos, nextPos);
      });
      return;
    }
    setArticleForm((prev) => ({
      ...prev,
      [field]: `${prev[field] || ""}${snippet}`,
    }));
  };

  const handleUploadArticleImage = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setModalError("");

    const allowed = ["image/jpeg", "image/png", "image/webp"];
    if (!allowed.includes(file.type)) {
      setModalError(
        isId
          ? "Format gambar harus JPG, PNG, atau WebP."
          : "Image format must be JPG, PNG, or WebP."
      );
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setModalError(
        isId ? "Ukuran gambar maksimal 5MB." : "Maximum image size is 5MB."
      );
      return;
    }

    setUploadingArticleImage(true);
    try {
      const uploaded = await uploadAdminImage(file);
      const imageUrl = String(uploaded?.url || "").trim();
      if (!imageUrl) {
        throw new Error(isId ? "Gagal mendapatkan URL gambar." : "Upload did not return image URL.");
      }
      const altText = file.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim() || "Panduan TP Preneurs";
      insertHtmlAtCursor(
        `\n<figure>\n  <img src="${imageUrl}" alt="${altText.replace(/"/g, "&quot;")}" />\n  <figcaption>${altText}</figcaption>\n</figure>\n`
      );
    } catch (err) {
      setModalError(
        getApiErrorMessage(
          err,
          isId ? "Gagal mengunggah gambar panduan." : "Failed to upload guide image."
        )
      );
    } finally {
      setUploadingArticleImage(false);
    }
  };

  const previewSanitizedHtml = useMemo(() => {
    const raw = editorLang === "id" ? articleForm.contentHtmlId : articleForm.contentHtmlEn;
    const safe = sanitizeRichTextHtml(raw || "");
    return safe.replace(/<img([^>]*?)src="(\/[^"]+)"([^>]*?)>/gi, (_m, before, src, after) => {
      return `<img${before}src="${resolveAssetUrl(src)}"${after}>`;
    });
  }, [editorLang, articleForm.contentHtmlId, articleForm.contentHtmlEn]);

  return (
    <div className="mx-auto w-full max-w-[1280px] space-y-6 pb-10">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-[#034c85]/10 px-3 py-1 text-xs font-bold text-[#034c85] dark:bg-sky-500/15 dark:text-sky-300">
            <BookOpen className="h-3.5 w-3.5" />
            <span>{isId ? "CMS Pusat Bantuan TP Preneurs" : "TP Preneurs Help Center CMS"}</span>
          </div>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            {isId ? "Pusat Bantuan (Help Center)" : "Help Center Management"}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {isId
              ? "Kelola kategori, artikel panduan bilingual (ID/EN), serta pantau umpan balik pengunjung portal /bantuan."
              : "Manage categories, bilingual help articles (ID/EN), and monitor reader feedback for the /bantuan portal."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href="/bantuan"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 shadow-xs transition hover:border-[#034c85] hover:text-[#034c85] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span>{isId ? "Lihat Portal /bantuan" : "Open /bantuan Portal"}</span>
          </a>
          <button
            type="button"
            onClick={() => {
              const confirmed = window.confirm(
                isId
                  ? "Sinkronkan konten default Pusat Bantuan? Ini hanya menambahkan kategori/artikel bawaan yang belum ada dan tidak akan menimpa artikel yang sudah Anda edit."
                  : "Sync default Help Center content? This only inserts missing default categories/articles and will not overwrite articles you already edited."
              );
              if (confirmed) seedMutation.mutate();
            }}
            disabled={seedMutation.isPending}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 shadow-xs transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${seedMutation.isPending ? "animate-spin" : ""}`} />
            <span>{isId ? "Sinkron Konten Default" : "Sync Default Content"}</span>
          </button>
          <button
            type="button"
            onClick={activeTab === "categories" ? openCreateCategory : openCreateArticle}
            className="hc-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white shadow-xs transition"
          >
            <Plus className="h-4 w-4" />
            <span>
              {activeTab === "categories"
                ? isId
                  ? "Tambah Kategori"
                  : "New Category"
                : isId
                ? "Tambah Artikel"
                : "New Article"}
            </span>
          </button>
        </div>
      </div>

      {/* Notice Banner */}
      {notice.text ? (
        <div
          className={`flex items-center justify-between gap-3 rounded-xl px-4 py-3 text-sm font-medium ${
            notice.type === "error" ? "hc-notice-error" : "hc-notice-success"
          }`}
        >
          <div className="flex items-center gap-2">
            {notice.type === "error" ? (
              <CircleAlert className="h-4 w-4 shrink-0" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            )}
            <span>{notice.text}</span>
          </div>
          <button type="button" onClick={() => setNotice({ type: "", text: "" })}>
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : null}

      {/* KPI Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span>{isId ? "Kategori Bantuan" : "Help Categories"}</span>
            <FolderTree className="h-4 w-4 text-[#034c85]" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900 dark:text-white">
            {summary?.totalCategories ?? "-"}
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {summary ? `${summary.activeCategories} ${isId ? "aktif di portal" : "active on portal"}` : "..."}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span>{isId ? "Artikel Panduan" : "Help Articles"}</span>
            <FileText className="h-4 w-4 text-[#fe6f05]" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900 dark:text-white">
            {summary?.totalArticles ?? "-"}
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {summary
              ? `${summary.publishedArticles} Published · ${summary.draftArticles} Draft`
              : "..."}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span>{isId ? "Total Pembacaan" : "Total Article Views"}</span>
            <Eye className="h-4 w-4 text-sky-600" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900 dark:text-white">
            {summary ? Number(summary.totalViews || 0).toLocaleString("id-ID") : "-"}
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {isId ? "Akumulasi kunjungan artikel" : "Cumulative article reads"}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span>{isId ? "Skor Membantu" : "Helpful Score"}</span>
            <MessageSquareHeart className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900 dark:text-white">
            {summary ? `${summary.helpfulRate}%` : "-"}
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {summary
              ? isId
                ? `${summary.helpfulFeedbacks} Ya · ${summary.notHelpfulFeedbacks} Tidak (${summary.totalFeedbacks} total)`
                : `${summary.helpfulFeedbacks} Yes · ${summary.notHelpfulFeedbacks} No (${summary.totalFeedbacks} total)`
              : "..."}
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-2 dark:border-slate-800">
        {[
          {
            key: "articles",
            label: isId ? "Artikel Bantuan" : "Articles",
            count: summary?.totalArticles,
            Icon: FileText,
          },
          {
            key: "categories",
            label: isId ? "Kategori Bantuan" : "Categories",
            count: summary?.totalCategories,
            Icon: FolderTree,
          },
          {
            key: "feedbacks",
            label: isId ? "Umpan Balik Pembaca" : "Reader Feedbacks",
            count: summary?.totalFeedbacks,
            Icon: MessageSquareHeart,
          },
        ].map((tab) => {
          const active = activeTab === tab.key;
          const Icon = tab.Icon;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
                active
                  ? "hc-tab-active shadow-xs"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{tab.label}</span>
              {tab.count !== undefined ? (
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] ${
                    active
                      ? "bg-white/20 text-white"
                      : "bg-white text-slate-700 dark:bg-slate-900 dark:text-slate-300"
                  }`}
                >
                  {tab.count}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {/* TAB 1: ARTICLES */}
      {activeTab === "articles" ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="relative min-w-[240px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={articleSearchInput}
                onChange={(e) => setArticleSearchInput(e.target.value)}
                placeholder={isId ? "Cari judul, tag, slug, atau kata kunci..." : "Search title, tag, slug, or keywords..."}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 outline-none focus:border-[#034c85] dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <select
              value={articleCategoryFilter}
              onChange={(e) => {
                setArticleCategoryFilter(e.target.value);
                setArticlePage(1);
              }}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#034c85] dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              <option value="ALL">{isId ? "Semua Kategori" : "All Categories"}</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {isId ? cat.nameId : cat.nameEn}
                </option>
              ))}
            </select>

            <select
              value={articleStatusFilter}
              onChange={(e) => {
                setArticleStatusFilter(e.target.value);
                setArticlePage(1);
              }}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#034c85] dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              <option value="ALL">{isId ? "Semua Status" : "All Statuses"}</option>
              <option value="PUBLISHED">PUBLISHED</option>
              <option value="DRAFT">DRAFT</option>
              <option value="ARCHIVED">ARCHIVED</option>
            </select>
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-3">{isId ? "Artikel" : "Article"}</th>
                    <th className="px-4 py-3">{isId ? "Kategori" : "Category"}</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-center">Views</th>
                    <th className="px-4 py-3 text-center">Feedback</th>
                    <th className="px-4 py-3 text-right">{isId ? "Aksi" : "Actions"}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {articlesQuery.isLoading ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                        {isId ? "Memuat artikel bantuan..." : "Loading help articles..."}
                      </td>
                    </tr>
                  ) : articles.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                        {isId ? "Belum ada artikel yang cocok dengan filter." : "No matching articles found."}
                      </td>
                    </tr>
                  ) : (
                    articles.map((art) => (
                      <tr key={art.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="px-4 py-3">
                          <div className="flex items-start gap-2">
                            {art.isFeatured ? (
                              <Star className="mt-0.5 h-4 w-4 shrink-0 fill-[#fe6f05] text-[#fe6f05]" />
                            ) : null}
                            <div>
                              <div className="font-bold text-slate-900 dark:text-white">
                                {(isId ? art.tagId : art.tagEn || art.tagId)
                                  ? `[${isId ? art.tagId : art.tagEn || art.tagId}] `
                                  : ""}
                                {isId ? art.titleId : art.titleEn || art.titleId}
                              </div>
                              <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                                /bantuan/artikel/{art.slug}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs font-semibold text-slate-700 dark:text-slate-300">
                          {art.category ? (isId ? art.category.nameId : art.category.nameEn) : "-"}
                        </td>
                        <td className="px-4 py-3">
                          <select
                            value={art.status}
                            onChange={(e) =>
                              statusArticleMutation.mutate({ id: art.id, status: e.target.value })
                            }
                            className={`rounded-lg px-2.5 py-1 text-xs font-bold outline-none ${
                              STATUS_BADGE[art.status] || STATUS_BADGE.DRAFT
                            }`}
                          >
                            <option value="PUBLISHED">PUBLISHED</option>
                            <option value="DRAFT">DRAFT</option>
                            <option value="ARCHIVED">ARCHIVED</option>
                          </select>
                        </td>
                        <td className="px-4 py-3 text-center text-xs font-semibold text-slate-700 dark:text-slate-300">
                          {Number(art.viewCount || 0).toLocaleString("id-ID")}
                        </td>
                        <td className="px-4 py-3 text-center text-xs">
                          <span className="inline-flex items-center gap-1 font-semibold text-emerald-600 dark:text-emerald-400">
                            <ThumbsUp className="h-3.5 w-3.5" />
                            {art.helpfulYesCount || 0}
                          </span>
                          <span className="mx-1.5 text-slate-300">/</span>
                          <span className="inline-flex items-center gap-1 font-semibold text-rose-600 dark:text-rose-400">
                            <ThumbsDown className="h-3.5 w-3.5" />
                            {art.helpfulNoCount || 0}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            {art.status === "PUBLISHED" ? (
                              <a
                                href={`/bantuan/artikel/${art.slug}`}
                                target="_blank"
                                rel="noreferrer"
                                title={isId ? "Buka di portal" : "View live"}
                                className="rounded-lg border border-slate-200 p-1.5 text-slate-600 transition hover:border-[#034c85] hover:text-[#034c85] dark:border-slate-700 dark:text-slate-300"
                              >
                                <ExternalLink className="h-3.5 w-3.5" />
                              </a>
                            ) : null}
                            <button
                              type="button"
                              onClick={() => openEditArticle(art)}
                              title={isId ? "Edit artikel" : "Edit article"}
                              className="rounded-lg border border-slate-200 p-1.5 text-slate-600 transition hover:border-[#034c85] hover:text-[#034c85] dark:border-slate-700 dark:text-slate-300"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (
                                  window.confirm(
                                    isId
                                      ? `Hapus artikel "${art.titleId}"?`
                                      : `Delete article "${art.titleEn}"?`
                                  )
                                ) {
                                  deleteArticleMutation.mutate(art.id);
                                }
                              }}
                              title={isId ? "Hapus artikel" : "Delete article"}
                              className="rounded-lg border border-rose-200 p-1.5 text-rose-600 transition hover:bg-rose-50 dark:border-rose-900/60 dark:text-rose-400 dark:hover:bg-rose-950/40"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {articlePagination.totalPages > 1 ? (
              <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
                <span>
                  {isId ? "Halaman" : "Page"} {articlePagination.page} / {articlePagination.totalPages} ({articlePagination.total} total)
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={articlePage <= 1}
                    onClick={() => setArticlePage((p) => Math.max(1, p - 1))}
                    className="rounded-lg border border-slate-200 px-3 py-1 font-semibold disabled:opacity-40 dark:border-slate-700"
                  >
                    Prev
                  </button>
                  <button
                    type="button"
                    disabled={articlePage >= articlePagination.totalPages}
                    onClick={() => setArticlePage((p) => p + 1)}
                    className="rounded-lg border border-slate-200 px-3 py-1 font-semibold disabled:opacity-40 dark:border-slate-700"
                  >
                    Next
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* TAB 2: CATEGORIES */}
      {activeTab === "categories" ? (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3">{isId ? "Urutan" : "Order"}</th>
                  <th className="px-4 py-3">{isId ? "Kategori" : "Category"}</th>
                  <th className="px-4 py-3">Slug</th>
                  <th className="px-4 py-3 text-center">{isId ? "Artikel" : "Articles"}</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">{isId ? "Aksi" : "Actions"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {categories.map((cat) => {
                  const Icon = resolveHelpCategoryIcon(cat.icon);
                  return (
                    <tr key={cat.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-3 font-bold text-slate-600 dark:text-slate-300">
                        #{cat.sortOrder}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#034c85]/10 text-[#034c85] dark:bg-sky-500/15 dark:text-sky-300">
                            <Icon className="h-4 w-4" />
                          </div>
                          <div>
                            <div className="font-bold text-slate-900 dark:text-white">{cat.nameId}</div>
                            <div className="text-xs text-slate-500 dark:text-slate-400">{cat.nameEn}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-600 dark:text-slate-300">
                        {cat.slug}
                      </td>
                      <td className="px-4 py-3 text-center text-xs font-semibold text-slate-700 dark:text-slate-300">
                        {cat.publishedCount ?? 0} / {cat.articleCount ?? 0}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold ${
                            cat.isActive
                              ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                              : "bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                          }`}
                        >
                          {cat.isActive ? (isId ? "Aktif" : "Active") : isId ? "Nonaktif" : "Inactive"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditCategory(cat)}
                            className="rounded-lg border border-slate-200 p-1.5 text-slate-600 transition hover:border-[#034c85] hover:text-[#034c85] dark:border-slate-700 dark:text-slate-300"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (
                                window.confirm(
                                  isId
                                    ? `Hapus kategori "${cat.nameId}"?`
                                    : `Delete category "${cat.nameEn}"?`
                                )
                              ) {
                                deleteCategoryMutation.mutate(cat.id);
                              }
                            }}
                            className="rounded-lg border border-rose-200 p-1.5 text-rose-600 transition hover:bg-rose-50 dark:border-rose-900/60 dark:text-rose-400 dark:hover:bg-rose-950/40"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      {/* TAB 3: FEEDBACKS */}
      {activeTab === "feedbacks" ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="relative min-w-[220px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={feedbackSearchInput}
                onChange={(e) => setFeedbackSearchInput(e.target.value)}
                placeholder={isId ? "Cari alasan atau komentar pembaca..." : "Search reader reason or comment..."}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 outline-none focus:border-[#034c85] dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <select
              value={feedbackHelpfulFilter}
              onChange={(e) => {
                setFeedbackHelpfulFilter(e.target.value);
                setFeedbackPage(1);
              }}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#034c85] dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              <option value="ALL">{isId ? "Semua Umpan Balik" : "All Feedbacks"}</option>
              <option value="true">{isId ? "Membantu (Ya)" : "Helpful (Yes)"}</option>
              <option value="false">{isId ? "Tidak Membantu (Tidak)" : "Not Helpful (No)"}</option>
            </select>
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-3">{isId ? "Artikel" : "Article"}</th>
                    <th className="px-4 py-3">{isId ? "Penilaian" : "Vote"}</th>
                    <th className="px-4 py-3">{isId ? "Alasan & Komentar" : "Reason & Comment"}</th>
                    <th className="px-4 py-3">{isId ? "Pengirim" : "User"}</th>
                    <th className="px-4 py-3">{isId ? "Waktu" : "Date"}</th>
                    <th className="px-4 py-3 text-right">{isId ? "Aksi" : "Action"}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {feedbacksQuery.isLoading ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                        {isId ? "Memuat umpan balik..." : "Loading feedbacks..."}
                      </td>
                    </tr>
                  ) : feedbacks.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                        {isId ? "Belum ada umpan balik pembaca." : "No reader feedback yet."}
                      </td>
                    </tr>
                  ) : (
                    feedbacks.map((fb) => (
                      <tr key={fb.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="px-4 py-3">
                          {fb.article ? (
                            <a
                              href={`/bantuan/artikel/${fb.article.slug}`}
                              target="_blank"
                              rel="noreferrer"
                              className="font-bold text-[#034c85] hover:underline dark:text-sky-400"
                            >
                              {isId
                                ? fb.article.titleId
                                : fb.article.titleEn || fb.article.titleId}
                            </a>
                          ) : (
                            <span className="text-slate-400">#{fb.articleId}</span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          {fb.isHelpful ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                              <ThumbsUp className="h-3 w-3" /> {isId ? "Ya" : "Yes"}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-bold text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                              <ThumbsDown className="h-3 w-3" /> {isId ? "Tidak" : "No"}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-700 dark:text-slate-300">
                          {fb.reason ? (
                            <div className="font-semibold text-slate-900 dark:text-white">{fb.reason}</div>
                          ) : null}
                          {fb.comment ? <p className="mt-0.5 text-slate-600 dark:text-slate-400">{fb.comment}</p> : null}
                          {!fb.reason && !fb.comment ? <span className="text-slate-400">—</span> : null}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                          {fb.user ? `${fb.user.name} (${fb.user.email})` : isId ? "Tamu" : "Guest"}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
                          {new Date(fb.createdAt).toLocaleString(isId ? "id-ID" : "en-US")}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              if (window.confirm(isId ? "Hapus umpan balik ini?" : "Delete this feedback?")) {
                                deleteFeedbackMutation.mutate(fb.id);
                              }
                            }}
                            className="rounded-lg border border-rose-200 p-1.5 text-rose-600 transition hover:bg-rose-50 dark:border-rose-900/60 dark:text-rose-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {feedbackPagination.totalPages > 1 ? (
              <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
                <span>
                  Page {feedbackPagination.page} / {feedbackPagination.totalPages}
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={feedbackPage <= 1}
                    onClick={() => setFeedbackPage((p) => Math.max(1, p - 1))}
                    className="rounded-lg border border-slate-200 px-3 py-1 font-semibold disabled:opacity-40 dark:border-slate-700"
                  >
                    Prev
                  </button>
                  <button
                    type="button"
                    disabled={feedbackPage >= feedbackPagination.totalPages}
                    onClick={() => setFeedbackPage((p) => p + 1)}
                    className="rounded-lg border border-slate-200 px-3 py-1 font-semibold disabled:opacity-40 dark:border-slate-700"
                  >
                    Next
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* MODAL: CATEGORY CREATE / EDIT */}
      {categoryModalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-800">
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                {editingCategoryId
                  ? isId
                    ? "Edit Kategori Bantuan"
                    : "Edit Help Category"
                  : isId
                  ? "Tambah Kategori Bantuan"
                  : "New Help Category"}
              </h2>
              <button type="button" onClick={() => setCategoryModalOpen(false)}>
                <X className="h-5 w-5 text-slate-500" />
              </button>
            </div>

            <form onSubmit={handleSubmitCategory} className="mt-4 space-y-4">
              {modalError ? (
                <div className="hc-notice-error flex items-center justify-between gap-2 rounded-lg px-3.5 py-2.5 text-xs font-semibold">
                  <div className="flex items-center gap-2">
                    <CircleAlert className="h-4 w-4 shrink-0" />
                    <span>{modalError}</span>
                  </div>
                  <button type="button" onClick={() => setModalError("")}>
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : null}

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                    {isId ? "Nama Kategori (ID) *" : "Category Name (ID) *"}
                  </label>
                  <input
                    type="text"
                    required
                    value={categoryForm.nameId}
                    onChange={(e) => {
                      const val = e.target.value;
                      setCategoryForm((prev) => ({
                        ...prev,
                        nameId: val,
                        slug: categorySlugTouched ? prev.slug : slugify(val),
                      }));
                    }}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                    {isId ? "Nama Kategori (EN)" : "Category Name (EN)"}
                  </label>
                  <input
                    type="text"
                    value={categoryForm.nameEn}
                    onChange={(e) => setCategoryForm((p) => ({ ...p, nameEn: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                    Slug URL *
                  </label>
                  <input
                    type="text"
                    required
                    value={categoryForm.slug}
                    onChange={(e) => {
                      setCategorySlugTouched(true);
                      setCategoryForm((p) => ({ ...p, slug: e.target.value }));
                    }}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                    {isId ? "Urutan (Sort Order)" : "Sort Order"}
                  </label>
                  <input
                    type="number"
                    value={categoryForm.sortOrder}
                    onChange={(e) => setCategoryForm((p) => ({ ...p, sortOrder: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                  {isId ? "Ikon Kategori" : "Category Icon"}
                </label>
                <div className="mt-1.5 flex flex-wrap gap-2">
                  {HELP_ICON_OPTIONS.map((iconName) => {
                    const Icon = resolveHelpCategoryIcon(iconName);
                    const selected = categoryForm.icon === iconName;
                    return (
                      <button
                        key={iconName}
                        type="button"
                        onClick={() => setCategoryForm((p) => ({ ...p, icon: iconName }))}
                        className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition ${
                          selected
                            ? "hc-icon-chip-active"
                            : "border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                        <span>{iconName}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                    {isId ? "Deskripsi (ID)" : "Description (ID)"}
                  </label>
                  <textarea
                    rows={3}
                    value={categoryForm.descriptionId}
                    onChange={(e) =>
                      setCategoryForm((p) => ({ ...p, descriptionId: e.target.value }))
                    }
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                    {isId ? "Deskripsi (EN)" : "Description (EN)"}
                  </label>
                  <textarea
                    rows={3}
                    value={categoryForm.descriptionEn}
                    onChange={(e) =>
                      setCategoryForm((p) => ({ ...p, descriptionEn: e.target.value }))
                    }
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-sm font-semibold text-slate-700 dark:text-slate-200">
                <input
                  type="checkbox"
                  checked={categoryForm.isActive}
                  onChange={(e) => setCategoryForm((p) => ({ ...p, isActive: e.target.checked }))}
                  className="h-4 w-4 rounded border-slate-300 text-[#034c85]"
                />
                <span>{isId ? "Tampilkan kategori di portal publik" : "Active on public portal"}</span>
              </label>

              <div className="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    setModalError("");
                    setCategoryModalOpen(false);
                  }}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 dark:border-slate-700 dark:text-slate-300"
                >
                  {isId ? "Batal" : "Cancel"}
                </button>
                <button
                  type="submit"
                  disabled={saveCategoryMutation.isPending}
                  className="hc-btn-primary rounded-xl px-5 py-2 text-xs font-bold text-white disabled:opacity-50"
                >
                  {saveCategoryMutation.isPending
                    ? isId
                      ? "Menyimpan..."
                      : "Saving..."
                    : isId
                    ? "Simpan Kategori"
                    : "Save Category"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* MODAL: ARTICLE CREATE / EDIT */}
      {articleModalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-800">
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                {editingArticleId
                  ? isId
                    ? "Edit Artikel Bantuan"
                    : "Edit Help Article"
                  : isId
                  ? "Tambah Artikel Bantuan Baru"
                  : "Create Help Article"}
              </h2>
              <button type="button" onClick={() => setArticleModalOpen(false)}>
                <X className="h-5 w-5 text-slate-500" />
              </button>
            </div>

            <form onSubmit={handleSubmitArticle} className="mt-4 space-y-5">
              {modalError ? (
                <div className="hc-notice-error flex items-center justify-between gap-2 rounded-lg px-3.5 py-2.5 text-xs font-semibold">
                  <div className="flex items-center gap-2">
                    <CircleAlert className="h-4 w-4 shrink-0" />
                    <span>{modalError}</span>
                  </div>
                  <button type="button" onClick={() => setModalError("")}>
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : null}

              {/* Meta row */}
              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                    {isId ? "Kategori *" : "Category *"}
                  </label>
                  <select
                    required
                    value={articleForm.categoryId}
                    onChange={(e) => setArticleForm((p) => ({ ...p, categoryId: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    <option value="">{isId ? "-- Pilih Kategori --" : "-- Select Category --"}</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {isId ? cat.nameId : cat.nameEn || cat.nameId}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                    Slug URL *
                  </label>
                  <input
                    type="text"
                    required
                    value={articleForm.slug}
                    onChange={(e) => {
                      setArticleSlugTouched(true);
                      setArticleForm((p) => ({ ...p, slug: e.target.value }));
                    }}
                    placeholder="cara-membuat-akun-tp-preneurs"
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                      Status
                    </label>
                    <select
                      value={articleForm.status}
                      onChange={(e) => setArticleForm((p) => ({ ...p, status: e.target.value }))}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-bold dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    >
                      <option value="PUBLISHED">PUBLISHED</option>
                      <option value="DRAFT">DRAFT</option>
                      <option value="ARCHIVED">ARCHIVED</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                      {isId ? "Urutan" : "Order"}
                    </label>
                    <input
                      type="number"
                      value={articleForm.sortOrder}
                      onChange={(e) => setArticleForm((p) => ({ ...p, sortOrder: e.target.value }))}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    />
                  </div>
                </div>
              </div>

              {/* Language Switcher for Bilingual Content */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-100 p-1.5 dark:bg-slate-800">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setEditorLang("id")}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                      editorLang === "id"
                        ? "hc-lang-pill-active shadow-xs"
                        : "text-slate-600 dark:text-slate-300"
                    }`}
                  >
                    Bahasa Indonesia (ID) *
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditorLang("en")}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                      editorLang === "en"
                        ? "hc-lang-pill-active shadow-xs"
                        : "text-slate-600 dark:text-slate-300"
                    }`}
                  >
                    English (EN)
                  </button>
                </div>

                <label className="mr-2 flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200">
                  <input
                    type="checkbox"
                    checked={articleForm.isFeatured}
                    onChange={(e) =>
                      setArticleForm((p) => ({ ...p, isFeatured: e.target.checked }))
                    }
                    className="h-4 w-4 rounded border-slate-300 text-[#fe6f05]"
                  />
                  <Sparkles className="h-3.5 w-3.5 text-[#fe6f05]" />
                  <span>{isId ? "Tampilkan di Artikel Populer" : "Feature on Help Home"}</span>
                </label>
              </div>

              {/* Tag & Title */}
              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                    {isId
                      ? editorLang === "id"
                        ? "Tag Prefix (ID)"
                        : "Tag Prefix (EN)"
                      : editorLang === "id"
                        ? "Tag Prefix (ID)"
                        : "Tag Prefix (EN)"}
                  </label>
                  <input
                    type="text"
                    value={editorLang === "id" ? articleForm.tagId : articleForm.tagEn}
                    onChange={(e) =>
                      setArticleForm((p) => ({
                        ...p,
                        [editorLang === "id" ? "tagId" : "tagEn"]: e.target.value,
                      }))
                    }
                    placeholder={editorLang === "id" ? "Akun Saya" : "My Account"}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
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
                    required={editorLang === "id"}
                    value={editorLang === "id" ? articleForm.titleId : articleForm.titleEn}
                    onChange={(e) => {
                      const val = e.target.value;
                      setArticleForm((p) => ({
                        ...p,
                        [editorLang === "id" ? "titleId" : "titleEn"]: val,
                        ...(editorLang === "id" && !articleSlugTouched
                          ? { slug: slugify(val) }
                          : {}),
                      }));
                    }}
                    placeholder={
                      editorLang === "id"
                        ? "Bagaimana cara membuat akun TP Preneurs?"
                        : "How do I create a TP Preneurs account?"
                    }
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
              </div>

              {/* Summary */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                  {isId
                    ? editorLang === "id"
                      ? "Ringkasan Singkat (ID)"
                      : "Ringkasan Singkat (EN)"
                    : editorLang === "id"
                      ? "Short Summary (ID)"
                      : "Short Summary (EN)"}
                </label>
                <textarea
                  rows={2}
                  value={editorLang === "id" ? articleForm.summaryId : articleForm.summaryEn}
                  onChange={(e) =>
                    setArticleForm((p) => ({
                      ...p,
                      [editorLang === "id" ? "summaryId" : "summaryEn"]: e.target.value,
                    }))
                  }
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              {/* HTML Body + Snippet Toolbar + DB Image Upload + Preview */}
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    {isId
                      ? editorLang === "id"
                        ? "Konten Artikel HTML (ID) *"
                        : "Konten Artikel HTML (EN)"
                      : editorLang === "id"
                        ? "Article HTML Content (ID) *"
                        : "Article HTML Content (EN)"}
                  </label>
                  <div className="flex flex-wrap items-center gap-1">
                    {HTML_SNIPPETS.map((item) => (
                      <button
                        key={item.labelEn}
                        type="button"
                        onClick={() => insertHtmlAtCursor(item.snippet)}
                        className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-600 hover:border-[#034c85] hover:text-[#034c85] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                      >
                        + {isId ? item.labelId : item.labelEn}
                      </button>
                    ))}
                    <input
                      ref={articleImageInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleUploadArticleImage}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={uploadingArticleImage}
                      onClick={() => articleImageInputRef.current?.click()}
                      title={
                        isId
                          ? "Unggah gambar panduan (PNG/JPG/WebP maks. 5MB, tersimpan di database)"
                          : "Upload guide image (PNG/JPG/WebP max 5MB, persisted to database)"
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-[#034c85]/40 bg-[#034c85]/10 px-2 py-1 text-[11px] font-bold text-[#034c85] hover:bg-[#034c85]/20 dark:border-sky-500/40 dark:bg-sky-950/50 dark:text-sky-300 disabled:opacity-60"
                    >
                      {uploadingArticleImage ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <ImageIcon className="h-3 w-3" />
                      )}
                      <span>
                        {uploadingArticleImage
                          ? isId
                            ? "Mengunggah..."
                            : "Uploading..."
                          : isId
                            ? "+ Gambar"
                            : "+ Image"}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewHtml((v) => !v)}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                        previewHtml
                          ? "bg-[#fe6f05] text-white"
                          : "bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200"
                      }`}
                    >
                      {previewHtml
                        ? isId
                          ? "Edit HTML"
                          : "Edit HTML"
                        : isId
                          ? "Pratinjau"
                          : "Preview"}
                    </button>
                  </div>
                </div>

                {previewHtml ? (
                  <div
                    className="hc-preview-html mt-2 min-h-[220px] rounded-xl border border-slate-200 bg-white p-4 text-sm leading-relaxed text-slate-800 prose prose-sm max-w-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    dangerouslySetInnerHTML={{ __html: previewSanitizedHtml }}
                  />
                ) : (
                  <textarea
                    ref={articleTextareaRef}
                    rows={10}
                    required={editorLang === "id"}
                    value={
                      editorLang === "id" ? articleForm.contentHtmlId : articleForm.contentHtmlEn
                    }
                    onChange={(e) =>
                      setArticleForm((p) => ({
                        ...p,
                        [editorLang === "id" ? "contentHtmlId" : "contentHtmlEn"]: e.target.value,
                      }))
                    }
                    className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-xs leading-relaxed dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                )}
              </div>

              {/* CTA & Keywords */}
              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                    {isId
                      ? editorLang === "id"
                        ? "Label Tombol CTA (ID)"
                        : "Label Tombol CTA (EN)"
                      : editorLang === "id"
                        ? "CTA Button Label (ID)"
                        : "CTA Button Label (EN)"}
                  </label>
                  <input
                    type="text"
                    value={editorLang === "id" ? articleForm.ctaLabelId : articleForm.ctaLabelEn}
                    onChange={(e) =>
                      setArticleForm((p) => ({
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
                    {isId ? "URL CTA (Opsional)" : "CTA URL (Optional)"}
                  </label>
                  <input
                    type="text"
                    value={articleForm.ctaUrl}
                    onChange={(e) => setArticleForm((p) => ({ ...p, ctaUrl: e.target.value }))}
                    placeholder="/auth/register"
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                    {isId ? "Kata Kunci Pencarian" : "Search Keywords"}
                  </label>
                  <input
                    type="text"
                    value={articleForm.keywords}
                    onChange={(e) => setArticleForm((p) => ({ ...p, keywords: e.target.value }))}
                    placeholder={isId ? "daftar, otp, akun baru" : "register, otp, new account"}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    setModalError("");
                    setArticleModalOpen(false);
                  }}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 dark:border-slate-700 dark:text-slate-300"
                >
                  {isId ? "Batal" : "Cancel"}
                </button>
                <button
                  type="submit"
                  disabled={saveArticleMutation.isPending || uploadingArticleImage}
                  className="hc-btn-primary rounded-xl px-5 py-2 text-xs font-bold text-white disabled:opacity-50"
                >
                  {saveArticleMutation.isPending
                    ? isId
                      ? "Menyimpan..."
                      : "Saving..."
                    : isId
                    ? "Simpan Artikel"
                    : "Save Article"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
