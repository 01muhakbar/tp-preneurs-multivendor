import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Eye,
  FileText,
  Headphones,
  Home,
  Mail,
  Menu,
  MessageCircle,
  Moon,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Store,
  Sun,
  ThumbsDown,
  ThumbsUp,
  X,
} from "lucide-react";
import {
  fetchHelpArticleBySlug,
  fetchHelpCategoryBySlug,
  fetchHelpCenterOverview,
  searchHelpCenterArticles,
  submitHelpArticleFeedback,
} from "../../api/helpCenter.ts";
import useStoreBranding from "../../hooks/useStoreBranding.js";
import { useTheme } from "../../theme/ThemeProvider.jsx";
import { CANONICAL_CLIENT_LOGO_URL, getClientLogoUrl } from "../../lib/branding.js";
import { resolveAssetUrl } from "../../lib/assetUrl.js";
import { resolveHelpCategoryIcon } from "../../utils/helpCenterIcons.js";
import { sanitizeRichTextHtml } from "../../utils/sanitizeRichTextHtml.js";
import { useStorePolicyLang } from "../../utils/storePolicyLang.js";
import "./store-help-center.css";

const FEEDBACK_REASONS = {
  id: [
    { value: "UNCLEAR", label: "Penjelasan kurang jelas" },
    { value: "MISSING_INFO", label: "Informasi yang dicari tidak lengkap" },
    { value: "OUTDATED", label: "Langkah sudah tidak sesuai tampilan terbaru" },
    { value: "UNSOLVED", label: "Kendala saya belum terselesaikan" },
  ],
  en: [
    { value: "UNCLEAR", label: "Explanation was unclear" },
    { value: "MISSING_INFO", label: "Missing the information I needed" },
    { value: "OUTDATED", label: "Steps appear outdated" },
    { value: "UNSOLVED", label: "My issue is still unresolved" },
  ],
};

function sanitizeInternalAndExternalLinks(html) {
  const safe = sanitizeRichTextHtml(html || "");
  // Keep internal app routes opening in same tab and resolve /uploads/... image paths
  return safe
    .replace(
      /<a([^>]*?)href="(\/[^"]*)"([^>]*?)>/gi,
      (_m, before, href, after) => {
        const cleaned = `${before} ${after}`
          .replace(/\starget\s*=\s*"[^"]*"/gi, "")
          .replace(/\srel\s*=\s*"[^"]*"/gi, "");
        return `<a${cleaned} href="${href}">`;
      }
    )
    .replace(/<img([^>]*?)src="(\/[^"]+)"([^>]*?)>/gi, (_m, before, src, after) => {
      return `<img${before}src="${resolveAssetUrl(src)}" loading="lazy"${after}>`;
    });
}

const isExternalCtaUrl = (url) => /^(https?:\/\/|mailto:|tel:)/i.test(String(url || "").trim());

export default function StoreHelpCenterPage({ mode = "home" }) {
  const { slug } = useParams();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { lang, isId, setStoreLang } = useStorePolicyLang();
  const { branding } = useStoreBranding();
  const { resolvedTheme, setTheme } = useTheme();
  const isDarkTheme = resolvedTheme === "dark";

  const urlQuery = searchParams.get("q") || "";
  const [searchInput, setSearchInput] = useState(urlQuery);
  const [debouncedQuery, setDebouncedQuery] = useState(urlQuery);
  const [searchFocused, setSearchFocused] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openCategories, setOpenCategories] = useState(() => new Set());
  const searchBoxRef = useRef(null);

  // Sync URL ?q= parameter into search state when clicking Home/Beranda or Back/Forward
  useEffect(() => {
    setSearchInput(urlQuery);
    setDebouncedQuery(urlQuery.trim());
  }, [urlQuery]);

  // Feedback widget state
  const [feedbackVote, setFeedbackVote] = useState(null); // null | true | false
  const [feedbackReason, setFeedbackReason] = useState("");
  const [feedbackComment, setFeedbackComment] = useState("");
  const [feedbackSubmitted, setFeedbackSubmitted] = useState(false);
  const [feedbackCounts, setFeedbackCounts] = useState(null);

  // Debounce live search
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchInput.trim());
    }, 240);
    return () => clearTimeout(timer);
  }, [searchInput]);

  // Reset feedback state when switching articles
  useEffect(() => {
    setFeedbackVote(null);
    setFeedbackReason("");
    setFeedbackComment("");
    setFeedbackSubmitted(false);
    setFeedbackCounts(null);
    setMobileMenuOpen(false);
  }, [mode, slug]);

  // Close autocomplete dropdown on outside click
  useEffect(() => {
    const onMouseDown = (event) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(event.target)) {
        setSearchFocused(false);
      }
    };
    document.addEventListener("mousedown", onMouseDown);
    return () => document.removeEventListener("mousedown", onMouseDown);
  }, []);

  // Queries
  const overviewQuery = useQuery({
    queryKey: ["help-center", "overview"],
    queryFn: fetchHelpCenterOverview,
    staleTime: 15 * 1000,
    refetchOnWindowFocus: true,
  });

  const categoryQuery = useQuery({
    queryKey: ["help-center", "category", slug],
    queryFn: () => fetchHelpCategoryBySlug(slug),
    enabled: mode === "category" && Boolean(slug),
    staleTime: 15 * 1000,
    refetchOnWindowFocus: true,
  });

  const articleQuery = useQuery({
    queryKey: ["help-center", "article", slug],
    queryFn: () => fetchHelpArticleBySlug(slug),
    enabled: mode === "article" && Boolean(slug),
    staleTime: 15 * 1000,
    refetchOnWindowFocus: true,
  });

  const searchQuery = useQuery({
    queryKey: ["help-center", "search", debouncedQuery],
    queryFn: () => searchHelpCenterArticles({ q: debouncedQuery, limit: 12 }),
    enabled: debouncedQuery.length >= 2,
  });

  const feedbackMutation = useMutation({
    mutationFn: ({ articleSlug, payload }) => submitHelpArticleFeedback(articleSlug, payload),
    onSuccess: (res) => {
      setFeedbackSubmitted(true);
      setFeedbackCounts({
        yes: res.helpfulYesCount,
        no: res.helpfulNoCount,
      });
    },
  });

  const categories = overviewQuery.data?.categories || [];
  const featuredArticles = overviewQuery.data?.featuredArticles || [];
  const popularTags =
    (isId ? overviewQuery.data?.popularTags?.id : overviewQuery.data?.popularTags?.en) || [];

  const activeArticle = articleQuery.data?.article || null;
  const relatedArticles = articleQuery.data?.relatedArticles || [];
  const activeCategorySlug =
    mode === "category"
      ? slug
      : mode === "article"
      ? activeArticle?.category?.slug || ""
      : "";

  // Auto-expand active category in left sidebar
  useEffect(() => {
    if (activeCategorySlug) {
      setOpenCategories((prev) => {
        if (prev.has(activeCategorySlug)) return prev;
        const next = new Set(prev);
        next.add(activeCategorySlug);
        return next;
      });
    } else if (categories.length > 0 && openCategories.size === 0) {
      setOpenCategories(new Set([categories[0].slug]));
    }
  }, [activeCategorySlug, categories]);

  // Document title for SEO & tab clarity
  useEffect(() => {
    if (mode === "article" && activeArticle) {
      const title = isId ? activeArticle.titleId : activeArticle.titleEn;
      document.title = `${title} | ${isId ? "Pusat Bantuan" : "Help Center"} TP Preneurs`;
    } else if (mode === "category" && categoryQuery.data) {
      const name = isId ? categoryQuery.data.nameId : categoryQuery.data.nameEn;
      document.title = `${name} | ${isId ? "Pusat Bantuan" : "Help Center"} TP Preneurs`;
    } else {
      document.title = `${isId ? "Pusat Bantuan" : "Help Center"} | TP Preneurs`;
    }
  }, [mode, activeArticle, categoryQuery.data, isId]);

  const toggleSidebarCategory = (catSlug) => {
    setOpenCategories((prev) => {
      const next = new Set(prev);
      if (next.has(catSlug)) next.delete(catSlug);
      else next.add(catSlug);
      return next;
    });
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const cleaned = searchInput.trim();
    if (!cleaned) {
      setSearchParams({});
      return;
    }
    setSearchFocused(false);
    if (mode !== "home") {
      navigate(`/help-center?q=${encodeURIComponent(cleaned)}`);
    } else {
      setSearchParams({ q: cleaned });
    }
  };

  const handleQuickTagClick = (tag) => {
    setSearchInput(tag);
    setDebouncedQuery(tag);
    setSearchFocused(false);
    if (mode !== "home") {
      navigate(`/help-center?q=${encodeURIComponent(tag)}`);
    } else {
      setSearchParams({ q: tag });
    }
  };

  const handleVoteClick = (isHelpful) => {
    if (!activeArticle || feedbackSubmitted) return;
    setFeedbackVote(isHelpful);
    if (isHelpful) {
      feedbackMutation.mutate({
        articleSlug: activeArticle.slug,
        payload: { isHelpful: true, lang },
      });
    }
  };

  const handleSubmitNegativeFeedback = (e) => {
    e.preventDefault();
    if (!activeArticle) return;
    feedbackMutation.mutate({
      articleSlug: activeArticle.slug,
      payload: {
        isHelpful: false,
        reason: feedbackReason || "UNSOLVED",
        comment: feedbackComment.trim() || undefined,
        lang,
      },
    });
  };

  const sanitizedArticleHtml = useMemo(() => {
    if (!activeArticle) return "";
    const raw = isId
      ? activeArticle.contentHtmlId || activeArticle.contentHtmlEn
      : activeArticle.contentHtmlEn || activeArticle.contentHtmlId;
    return sanitizeInternalAndExternalLinks(raw);
  }, [activeArticle, isId]);

  const primaryLogoUrl = getClientLogoUrl(branding?.clientLogoUrl);
  const canonicalLogoUrl = resolveAssetUrl(CANONICAL_CLIENT_LOGO_URL);
  const [logoStage, setLogoStage] = useState(0);

  useEffect(() => {
    setLogoStage(0);
  }, [primaryLogoUrl]);

  const activeLogoSrc =
    logoStage === 0
      ? primaryLogoUrl
      : logoStage === 1 && primaryLogoUrl !== canonicalLogoUrl
      ? canonicalLogoUrl
      : "";

  const handleLogoError = () => {
    setLogoStage((prev) => {
      if (prev === 0 && primaryLogoUrl !== canonicalLogoUrl) return 1;
      return 2;
    });
  };

  const isShowingSearchResults = mode === "home" && debouncedQuery.length >= 2;
  const searchItems = searchQuery.data?.items || [];

  const renderSidebarContent = () => (
    <nav aria-label={isId ? "Kategori Pusat Bantuan" : "Help Center Categories"} className="space-y-1">
      {overviewQuery.isLoading ? (
        <div className="space-y-2.5 p-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-9 animate-pulse rounded-xl bg-slate-200/80 dark:bg-slate-800" />
          ))}
        </div>
      ) : (
        categories.map((cat) => {
          const isOpen = openCategories.has(cat.slug);
          const isActiveCategory = activeCategorySlug === cat.slug;
          const catName = isId ? cat.nameId : cat.nameEn;
          const Icon = resolveHelpCategoryIcon(cat.icon);

          return (
            <div
              key={cat.id}
              className={`rounded-xl border transition ${
                isActiveCategory
                  ? "border-[#034c85]/25 bg-[#034c85]/[0.04] dark:border-sky-500/30 dark:bg-sky-950/25"
                  : "border-transparent"
              }`}
            >
              <button
                type="button"
                onClick={() => toggleSidebarCategory(cat.slug)}
                aria-expanded={isOpen}
                className="flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left transition hover:bg-slate-100/90 dark:hover:bg-slate-800/70"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isActiveCategory
                        ? "text-[#fe6f05]"
                        : "text-[#034c85] dark:text-sky-400"
                    }`}
                  />
                  <span
                    title={catName}
                    className={`line-clamp-2 text-sm font-bold leading-snug ${
                      isActiveCategory
                        ? "text-[#034c85] dark:text-sky-300"
                        : "text-slate-800 dark:text-slate-200"
                    }`}
                  >
                    {catName}
                  </span>
                </div>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200 ${
                    isOpen ? "rotate-180 text-[#fe6f05]" : ""
                  }`}
                />
              </button>

              {isOpen ? (
                <div className="space-y-0.5 pb-2 pl-9 pr-2">
                  {(cat.articles || []).map((art) => {
                    const isActiveArticle = mode === "article" && slug === art.slug;
                    const artTitle = isId ? art.titleId : art.titleEn;
                    return (
                      <Link
                        key={art.id}
                        to={`/help-center/article/${art.slug}`}
                        className={`block rounded-lg px-2.5 py-1.5 text-xs leading-snug transition ${
                          isActiveArticle
                            ? "bg-[#fe6f05] font-bold text-white shadow-xs"
                            : "font-medium text-slate-600 hover:bg-slate-100 hover:text-[#034c85] dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-sky-300"
                        }`}
                      >
                        {artTitle}
                      </Link>
                    );
                  })}
                  <Link
                    to={`/help-center/category/${cat.slug}`}
                    className="mt-1 inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold text-[#034c85] hover:text-[#fe6f05] dark:text-sky-400"
                  >
                    <span>{isId ? "Lihat semua di kategori ini" : "View all in category"}</span>
                    <ChevronRight className="h-3 w-3" />
                  </Link>
                </div>
              ) : null}
            </div>
          );
        })
      )}
    </nav>
  );

  return (
    <div className="tphc-portal flex flex-col">
      {/* 1. DEDICATED HELP PORTAL TOP HEADER */}
      <header className="sticky top-0 z-30 border-b border-slate-200/90 bg-white/95 backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/95">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label={isId ? "Buka menu kategori" : "Open categories menu"}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 lg:hidden dark:border-slate-700 dark:text-slate-200"
            >
              <Menu className="h-4 w-4" />
            </button>

            <Link to="/help-center" className="flex items-center gap-2.5 sm:gap-3">
              {activeLogoSrc ? (
                <img
                  src={activeLogoSrc}
                  alt={branding?.workspaceBrandName || "TP Preneurs"}
                  onError={handleLogoError}
                  className="h-9 w-auto max-w-[170px] object-contain object-left sm:h-10 sm:max-w-[205px]"
                />
              ) : (
                <span className="text-lg font-black tracking-tight text-[#034c85] dark:text-white">
                  TP <span className="text-[#fe6f05]">PRENEURS</span>
                </span>
              )}
              <span className="h-5 w-px shrink-0 bg-slate-300 dark:bg-slate-700" aria-hidden="true" />
              <span className="text-sm font-extrabold text-[#034c85] dark:text-sky-300 sm:text-base">
                {isId ? "Pusat Bantuan" : "Help Center"}
              </span>
            </Link>
          </div>

          <div className="flex items-center gap-2 sm:gap-4">
            <Link
              to="/"
              className="hidden items-center gap-1.5 text-xs font-bold text-slate-600 transition hover:text-[#034c85] md:inline-flex dark:text-slate-300 dark:hover:text-sky-300"
            >
              <Home className="h-3.5 w-3.5" />
              <span>{isId ? "Kembali ke Toko" : "Back to Store"}</span>
            </Link>
            <Link
              to={`/terms-and-conditions?lang=${lang}`}
              className="hidden text-xs font-bold text-slate-600 transition hover:text-[#034c85] sm:inline-block dark:text-slate-300 dark:hover:text-sky-300"
            >
              {isId ? "Kebijakan" : "Policies"}
            </Link>
            <Link
              to="/seller/login"
              className="hidden items-center gap-1 text-xs font-bold text-slate-600 transition hover:text-[#fe6f05] md:inline-flex dark:text-slate-300"
            >
              <Store className="h-3.5 w-3.5" />
              <span>{isId ? "Portal Penjual" : "Seller Portal"}</span>
            </Link>

            {/* Theme Toggle */}
            <button
              type="button"
              onClick={() => setTheme(isDarkTheme ? "light" : "dark")}
              aria-label={isId ? "Ubah tema terang/gelap" : "Toggle light/dark theme"}
              title={isId ? "Ubah tema terang/gelap" : "Toggle light/dark theme"}
              className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-slate-100 text-slate-600 transition hover:border-[#034c85] hover:text-[#034c85] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:text-amber-300"
            >
              {isDarkTheme ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            </button>

            {/* Bilingual Toggle */}
            <div className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-100 p-0.5 text-[11px] font-extrabold dark:border-slate-700 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setStoreLang("id")}
                className={`rounded-lg px-2.5 py-1 transition ${
                  isId
                    ? "bg-[#034c85] text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-300"
                }`}
              >
                ID
              </button>
              <button
                type="button"
                onClick={() => setStoreLang("en")}
                className={`rounded-lg px-2.5 py-1 transition ${
                  !isId
                    ? "bg-[#034c85] text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-300"
                }`}
              >
                EN
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* 2. HERO SEARCH BANNER */}
      <section className="tphc-hero relative px-4 py-10 text-white sm:px-6 sm:py-12">
        <div className="mx-auto max-w-3xl text-center">
          <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-4xl">
            {isId ? "Hai, ada yang bisa kami bantu?" : "Hi, how can we help you today?"}
          </h1>
          <p className="mt-2 text-xs text-sky-100/90 sm:text-sm">
            {isId
              ? "Cari panduan akun, belanja, pembayaran (VA, QRIS, transfer), produk digital, retur, hingga buka toko Edupreneur."
              : "Search guides for accounts, shopping, payments (VA, QRIS, transfer), digital downloads, returns, and Edupreneur selling."}
          </p>

          {/* Search Box with Live Autocomplete */}
          <div ref={searchBoxRef} className="relative mx-auto mt-6 max-w-2xl text-left">
            <form
              onSubmit={handleSearchSubmit}
              className="flex overflow-hidden rounded-2xl bg-white p-1.5 shadow-xl shadow-slate-950/20 ring-1 ring-white/25"
            >
              <div className="relative flex flex-1 items-center">
                <Search className="pointer-events-none absolute left-3.5 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={searchInput}
                  onFocus={() => setSearchFocused(true)}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder={
                    isId
                      ? "Cari topik... (mis. cara daftar akun, OTP, pembayaran, QRIS, refund)"
                      : "Search topics... (e.g. create account, OTP, payment, QRIS, refund)"
                  }
                  className="w-full bg-transparent py-2.5 pl-10 pr-8 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none"
                />
                {searchInput ? (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchInput("");
                      setDebouncedQuery("");
                      setSearchParams({});
                    }}
                    aria-label="Clear search"
                    className="absolute right-2 rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  >
                    <X className="h-4 w-4" />
                  </button>
                ) : null}
              </div>
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#fe6f05] px-5 py-2.5 text-sm font-extrabold text-white transition hover:bg-[#e05d00]"
              >
                <Search className="h-4 w-4" />
                <span className="hidden sm:inline">{isId ? "Cari" : "Search"}</span>
              </button>
            </form>

            {/* Live Dropdown Suggestions */}
            {searchFocused && debouncedQuery.length >= 2 ? (
              <div className="absolute left-0 right-0 top-full z-40 mt-2 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900">
                {searchQuery.isLoading ? (
                  <div className="px-4 py-4 text-xs font-medium text-slate-500">
                    {isId ? "Mencari artikel..." : "Searching articles..."}
                  </div>
                ) : searchItems.length === 0 ? (
                  <div className="px-4 py-4 text-xs text-slate-500">
                    {isId
                      ? `Tidak ditemukan artikel untuk "${debouncedQuery}".`
                      : `No articles found for "${debouncedQuery}".`}
                  </div>
                ) : (
                  <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                    {searchItems.slice(0, 6).map((item) => (
                      <li key={item.id}>
                        <Link
                          to={`/help-center/article/${item.slug}`}
                          onClick={() => setSearchFocused(false)}
                          className="flex items-start justify-between gap-3 px-4 py-3 transition hover:bg-slate-50 dark:hover:bg-slate-800/70"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-slate-900 dark:text-white">
                              {(isId ? item.tagId : item.tagEn) ? (
                                <span className="mr-1.5 text-[#fe6f05]">
                                  [{isId ? item.tagId : item.tagEn}]
                                </span>
                              ) : null}
                              {isId ? item.titleId : item.titleEn}
                            </div>
                            <p className="mt-0.5 line-clamp-1 text-[11px] text-slate-500 dark:text-slate-400">
                              {isId ? item.summaryId : item.summaryEn}
                            </p>
                          </div>
                          <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : null}
          </div>

          {/* Popular Quick Tags */}
          {popularTags.length > 0 ? (
            <div className="mt-4 flex flex-wrap items-center justify-center gap-1.5">
              <span className="mr-1 text-[11px] font-semibold text-sky-100/80">
                {isId ? "Populer:" : "Popular:"}
              </span>
              {popularTags.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => handleQuickTagClick(tag)}
                  className="rounded-full border border-white/25 bg-white/10 px-3 py-1 text-[11px] font-semibold text-white backdrop-blur-xs transition hover:bg-white hover:text-[#034c85]"
                >
                  {tag}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      </section>

      {/* 3. TWO-COLUMN MAIN PORTAL LAYOUT */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:py-10">
        <div className="grid gap-8 lg:grid-cols-[290px_minmax(0,1fr)]">
          {/* Sticky Desktop Sidebar */}
          <aside className="hidden lg:block">
            <div className="sticky top-24 rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-2 flex items-center justify-between px-2">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                  {isId ? "Kategori Bantuan" : "Help Categories"}
                </span>
                <Link
                  to="/help-center"
                  className="text-[11px] font-bold text-[#034c85] hover:text-[#fe6f05] dark:text-sky-400"
                >
                  {isId ? "Beranda" : "Home"}
                </Link>
              </div>
              {renderSidebarContent()}
            </div>
          </aside>

          {/* Right Main Content Area */}
          <div className="min-w-0 space-y-8">
            {/* VIEW A: SEARCH RESULTS ON HOME */}
            {isShowingSearchResults ? (
              <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4 dark:border-slate-800">
                  <div>
                    <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                      {isId
                        ? `Hasil pencarian untuk "${debouncedQuery}"`
                        : `Search results for "${debouncedQuery}"`}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {searchQuery.isLoading
                        ? isId
                          ? "Memuat..."
                          : "Loading..."
                        : isId
                        ? `Ditemukan ${searchItems.length} artikel panduan`
                        : `Found ${searchItems.length} help articles`}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchInput("");
                      setDebouncedQuery("");
                      setSearchParams({});
                    }}
                    className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-600 hover:border-[#034c85] hover:text-[#034c85] dark:border-slate-700 dark:text-slate-300"
                  >
                    {isId ? "Reset Pencarian" : "Clear Search"}
                  </button>
                </div>

                {searchItems.length === 0 && !searchQuery.isLoading ? (
                  <div className="py-10 text-center">
                    <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                      {isId
                        ? "Artikel tidak ditemukan. Coba kata kunci lain atau hubungi tim layanan TP Preneurs di bawah."
                        : "No matching articles found. Try another keyword or reach out to our support team below."}
                    </p>
                  </div>
                ) : (
                  <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
                    {searchItems.map((item) => (
                      <Link
                        key={item.id}
                        to={`/help-center/article/${item.slug}`}
                        className="group flex items-start justify-between gap-4 py-4 transition"
                      >
                        <div>
                          <div className="text-xs font-bold text-[#fe6f05]">
                            {item.category
                              ? isId
                                ? item.category.nameId
                                : item.category.nameEn
                              : ""}
                          </div>
                          <h3 className="mt-0.5 text-sm font-extrabold text-slate-900 group-hover:text-[#034c85] dark:text-white dark:group-hover:text-sky-300 sm:text-base">
                            {(isId ? item.tagId : item.tagEn)
                              ? `[${isId ? item.tagId : item.tagEn}] `
                              : ""}
                            {isId ? item.titleId : item.titleEn}
                          </h3>
                          {(isId ? item.summaryId : item.summaryEn) ? (
                            <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                              {isId ? item.summaryId : item.summaryEn}
                            </p>
                          ) : null}
                        </div>
                        <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-[#fe6f05]" />
                      </Link>
                    ))}
                  </div>
                )}
              </section>
            ) : null}

            {/* VIEW B: HELP CENTER HOME */}
            {mode === "home" && !isShowingSearchResults ? (
              overviewQuery.isError && !overviewQuery.data ? (
                <section className="rounded-2xl border border-rose-200 bg-rose-50 p-8 text-center dark:border-rose-500/30 dark:bg-rose-950/20">
                  <AlertCircle className="mx-auto h-8 w-8 text-rose-500" />
                  <h2 className="mt-3 text-base font-extrabold text-slate-900 dark:text-white">
                    {isId ? "Gagal memuat Pusat Bantuan" : "Failed to load Help Center"}
                  </h2>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                    {isId
                      ? "Terjadi kendala jaringan saat mengambil daftar panduan terbaru."
                      : "A network error occurred while fetching the latest help guides."}
                  </p>
                  <button
                    type="button"
                    onClick={() => overviewQuery.refetch()}
                    className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#034c85] px-4 py-2 text-xs font-bold text-white hover:bg-[#02365e]"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>{isId ? "Coba Lagi" : "Retry"}</span>
                  </button>
                </section>
              ) : (
              <>
                {/* Popular / Featured Articles */}
                <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <Sparkles className="h-5 w-5 text-[#fe6f05]" />
                      <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                        {isId ? "Topik Paling Sering Dicari" : "Popular Help Articles"}
                      </h2>
                    </div>
                    <Link
                      to={`/faq?lang=${lang}`}
                      className="text-xs font-bold text-[#034c85] hover:text-[#fe6f05] dark:text-sky-400"
                    >
                      {isId ? "Lihat Ringkasan FAQ →" : "Quick FAQ Summary →"}
                    </Link>
                  </div>

                  {overviewQuery.isLoading ? (
                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                      {Array.from({ length: 6 }).map((_, i) => (
                        <div
                          key={i}
                          className="h-20 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800"
                        />
                      ))}
                    </div>
                  ) : (
                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                      {featuredArticles.map((art) => (
                        <Link
                          key={art.id}
                          to={`/help-center/article/${art.slug}`}
                          className="group flex flex-col justify-between rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 transition hover:border-[#034c85]/40 hover:bg-white hover:shadow-sm dark:border-slate-800 dark:bg-slate-950/50 dark:hover:border-sky-500/40 dark:hover:bg-slate-900"
                        >
                          <div>
                            {(isId ? art.tagId : art.tagEn) ? (
                              <span className="inline-block rounded-md bg-[#034c85]/10 px-2 py-0.5 text-[10px] font-extrabold text-[#034c85] dark:bg-sky-500/15 dark:text-sky-300">
                                {isId ? art.tagId : art.tagEn}
                              </span>
                            ) : null}
                            <h3 className="mt-1.5 text-sm font-bold leading-snug text-slate-900 group-hover:text-[#034c85] dark:text-white dark:group-hover:text-sky-300">
                              {isId ? art.titleId : art.titleEn}
                            </h3>
                          </div>
                          <div className="mt-3 flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                            <span>{isId ? "Baca panduan" : "Read guide"}</span>
                            <ArrowRight className="h-3.5 w-3.5 text-[#fe6f05] transition group-hover:translate-x-0.5" />
                          </div>
                        </Link>
                      ))}
                    </div>
                  )}
                </section>

                {/* Browse All Categories Grid */}
                <section className="space-y-4">
                  <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                    {isId ? "Jelajahi Berdasarkan Kategori" : "Browse by Category"}
                  </h2>
                  <div className="grid gap-4 sm:grid-cols-2">
                    {categories.map((cat) => {
                      const Icon = resolveHelpCategoryIcon(cat.icon);
                      return (
                        <Link
                          key={cat.id}
                          to={`/help-center/category/${cat.slug}`}
                          className="group flex items-start gap-4 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs transition hover:border-[#034c85]/40 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-sky-500/40"
                        >
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#034c85]/10 text-[#034c85] transition group-hover:bg-[#fe6f05] group-hover:text-white dark:bg-sky-500/15 dark:text-sky-300">
                            <Icon className="h-5 w-5" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <h3 className="text-sm font-extrabold text-slate-900 group-hover:text-[#034c85] dark:text-white dark:group-hover:text-sky-300">
                                {isId ? cat.nameId : cat.nameEn}
                              </h3>
                              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                                {cat.articleCount}
                              </span>
                            </div>
                            <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                              {isId ? cat.descriptionId : cat.descriptionEn}
                            </p>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                </section>
              </>
              )
            ) : null}

            {/* VIEW C: CATEGORY DETAIL */}
            {mode === "category" ? (
              <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:p-8">
                {/* Breadcrumb */}
                <nav className="mb-4 flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
                  <Link to="/help-center" className="hover:text-[#034c85] dark:hover:text-sky-300">
                    {isId ? "Pusat Bantuan" : "Help Center"}
                  </Link>
                  <ChevronRight className="h-3.5 w-3.5" />
                  <span className="text-slate-900 dark:text-white">
                    {categoryQuery.data
                      ? isId
                        ? categoryQuery.data.nameId
                        : categoryQuery.data.nameEn
                      : "..."}
                  </span>
                </nav>

                {categoryQuery.isLoading ? (
                  <div className="space-y-3 py-6">
                    <div className="h-7 w-56 animate-pulse rounded-lg bg-slate-200 dark:bg-slate-800" />
                    <div className="h-16 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
                    <div className="h-16 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
                  </div>
                ) : categoryQuery.isError || !categoryQuery.data ? (
                  <div className="py-10 text-center">
                    <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
                      {isId ? "Kategori bantuan tidak ditemukan." : "Help category not found."}
                    </p>
                    <Link
                      to="/help-center"
                      className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#034c85] px-4 py-2 text-xs font-bold text-white"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      <span>{isId ? "Kembali ke Pusat Bantuan" : "Back to Help Center"}</span>
                    </Link>
                  </div>
                ) : (
                  <>
                    <div className="border-b border-slate-100 pb-5 dark:border-slate-800">
                      <h2 className="text-2xl font-extrabold text-slate-900 dark:text-white">
                        {isId ? categoryQuery.data.nameId : categoryQuery.data.nameEn}
                      </h2>
                      {(isId ? categoryQuery.data.descriptionId : categoryQuery.data.descriptionEn) ? (
                        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                          {isId
                            ? categoryQuery.data.descriptionId
                            : categoryQuery.data.descriptionEn}
                        </p>
                      ) : null}
                    </div>

                    <div className="mt-2 divide-y divide-slate-100 dark:divide-slate-800">
                      {(categoryQuery.data.articles || []).length === 0 ? (
                        <p className="py-8 text-sm text-slate-500">
                          {isId
                            ? "Belum ada artikel pada kategori ini."
                            : "No articles published in this category yet."}
                        </p>
                      ) : (
                        (categoryQuery.data.articles || []).map((art) => (
                          <Link
                            key={art.id}
                            to={`/help-center/article/${art.slug}`}
                            className="group flex items-start justify-between gap-4 py-4 transition"
                          >
                            <div>
                              <h3 className="text-sm font-extrabold text-slate-900 group-hover:text-[#034c85] dark:text-white dark:group-hover:text-sky-300 sm:text-base">
                                {(isId ? art.tagId : art.tagEn) ? (
                                  <span className="mr-1.5 text-[#fe6f05]">
                                    [{isId ? art.tagId : art.tagEn}]
                                  </span>
                                ) : null}
                                {isId ? art.titleId : art.titleEn}
                              </h3>
                              {(isId ? art.summaryId : art.summaryEn) ? (
                                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                                  {isId ? art.summaryId : art.summaryEn}
                                </p>
                              ) : null}
                            </div>
                            <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-[#fe6f05]" />
                          </Link>
                        ))
                      )}
                    </div>
                  </>
                )}
              </section>
            ) : null}

            {/* VIEW D: ARTICLE DETAIL (Shopee ATM Flagship Layout) */}
            {mode === "article" ? (
              <article className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:p-8">
                {articleQuery.isLoading ? (
                  <div className="space-y-4 py-4">
                    <div className="h-4 w-48 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
                    <div className="h-8 w-3/4 animate-pulse rounded-lg bg-slate-200 dark:bg-slate-800" />
                    <div className="h-48 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
                  </div>
                ) : articleQuery.isError || !activeArticle ? (
                  <div className="py-12 text-center">
                    <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
                      {isId ? "Artikel bantuan tidak ditemukan." : "Help article not found."}
                    </p>
                    <Link
                      to="/help-center"
                      className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#034c85] px-4 py-2 text-xs font-bold text-white"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      <span>{isId ? "Kembali ke Pusat Bantuan" : "Back to Help Center"}</span>
                    </Link>
                  </div>
                ) : (
                  <>
                    {/* Breadcrumb */}
                    <nav className="mb-4 flex flex-wrap items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
                      <Link to="/help-center" className="hover:text-[#034c85] dark:hover:text-sky-300">
                        {isId ? "Pusat Bantuan" : "Help Center"}
                      </Link>
                      {activeArticle.category ? (
                        <>
                          <ChevronRight className="h-3.5 w-3.5" />
                          <Link
                            to={`/help-center/category/${activeArticle.category.slug}`}
                            className="hover:text-[#034c85] dark:hover:text-sky-300"
                          >
                            {isId ? activeArticle.category.nameId : activeArticle.category.nameEn}
                          </Link>
                        </>
                      ) : null}
                    </nav>

                    {/* Title with [Tag] Prefix (ATM Shopee Style) */}
                    <header className="border-b border-slate-100 pb-5 dark:border-slate-800">
                      <h2 className="text-2xl font-extrabold leading-snug tracking-tight text-slate-900 dark:text-white sm:text-[28px]">
                        {(isId ? activeArticle.tagId : activeArticle.tagEn) ? (
                          <span className="mr-2 text-[#034c85] dark:text-sky-400">
                            [{isId ? activeArticle.tagId : activeArticle.tagEn}]
                          </span>
                        ) : null}
                        {isId ? activeArticle.titleId : activeArticle.titleEn}
                      </h2>
                      <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
                        <span className="inline-flex items-center gap-1.5">
                          <Clock className="h-3.5 w-3.5 text-[#fe6f05]" />
                          <span>
                            {isId ? "Diperbarui:" : "Updated:"}{" "}
                            {new Date(activeArticle.updatedAt).toLocaleDateString(
                              isId ? "id-ID" : "en-US",
                              { day: "numeric", month: "long", year: "numeric" }
                            )}
                          </span>
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <Eye className="h-3.5 w-3.5 text-[#034c85] dark:text-sky-400" />
                          <span>
                            {Number(activeArticle.viewCount || 0).toLocaleString("id-ID")}{" "}
                            {isId ? "kali dibaca" : "views"}
                          </span>
                        </span>
                      </div>
                    </header>

                    {/* Rich Sanitized HTML Content */}
                    <div
                      className="tphc-article-body mt-6"
                      dangerouslySetInnerHTML={{ __html: sanitizedArticleHtml }}
                    />

                    {/* Optional Direct Action CTA (supports both internal routes and external URLs) */}
                    {activeArticle.ctaUrl && (isId ? activeArticle.ctaLabelId : activeArticle.ctaLabelEn) ? (
                      <div className="mt-7 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#034c85]/20 bg-[#034c85]/[0.04] px-5 py-4 dark:border-sky-500/30 dark:bg-sky-950/30">
                        <div className="flex items-center gap-2.5 text-sm font-bold text-[#034c85] dark:text-sky-200">
                          <BookOpen className="h-4 w-4 text-[#fe6f05]" />
                          <span>{isId ? "Siap melanjutkan langkah di atas?" : "Ready to take the next step?"}</span>
                        </div>
                        {isExternalCtaUrl(activeArticle.ctaUrl) ? (
                          <a
                            href={activeArticle.ctaUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[#fe6f05] px-4 py-2 text-xs font-extrabold text-white shadow-xs transition hover:bg-[#e05d00]"
                          >
                            <span>{isId ? activeArticle.ctaLabelId : activeArticle.ctaLabelEn}</span>
                            <ArrowRight className="h-3.5 w-3.5" />
                          </a>
                        ) : (
                          <Link
                            to={activeArticle.ctaUrl}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[#fe6f05] px-4 py-2 text-xs font-extrabold text-white shadow-xs transition hover:bg-[#e05d00]"
                          >
                            <span>{isId ? activeArticle.ctaLabelId : activeArticle.ctaLabelEn}</span>
                            <ArrowRight className="h-3.5 w-3.5" />
                          </Link>
                        )}
                      </div>
                    ) : null}

                    {/* Interactive Feedback Widget ("Apakah artikel ini berguna?") */}
                    <div className="mt-8 rounded-2xl border border-slate-200 bg-slate-50/80 p-5 dark:border-slate-800 dark:bg-slate-950/50">
                      {feedbackSubmitted ? (
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-2.5 text-sm font-bold text-emerald-700 dark:text-emerald-400">
                            <CheckCircle2 className="h-5 w-5 shrink-0" />
                            <span>
                              {isId
                                ? "Terima kasih! Masukan Anda membantu kami meningkatkan Pusat Bantuan TP Preneurs."
                                : "Thank you! Your feedback helps us improve the TP Preneurs Help Center."}
                            </span>
                          </div>
                          {feedbackCounts ? (
                            <span className="text-xs font-semibold text-slate-500">
                              👍 {feedbackCounts.yes} · 👎 {feedbackCounts.no}
                            </span>
                          ) : null}
                        </div>
                      ) : (
                        <>
                          <div className="flex flex-wrap items-center justify-between gap-4">
                            <div>
                              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                                {isId ? "Apakah artikel ini berguna?" : "Was this article helpful?"}
                              </h3>
                              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                                {isId
                                  ? "Berikan penilaian agar kami dapat terus menyempurnakan panduan ini."
                                  : "Let us know so we can keep improving this guide."}
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                disabled={feedbackMutation.isPending}
                                onClick={() => handleVoteClick(true)}
                                className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-bold transition ${
                                  feedbackVote === true
                                    ? "border-emerald-600 bg-emerald-600 text-white"
                                    : "border-slate-200 bg-white text-slate-700 hover:border-emerald-500 hover:text-emerald-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                                }`}
                              >
                                <ThumbsUp className="h-3.5 w-3.5" />
                                <span>{isId ? "Ya" : "Yes"}</span>
                              </button>
                              <button
                                type="button"
                                disabled={feedbackMutation.isPending}
                                onClick={() => handleVoteClick(false)}
                                className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-bold transition ${
                                  feedbackVote === false
                                    ? "border-rose-600 bg-rose-600 text-white"
                                    : "border-slate-200 bg-white text-slate-700 hover:border-rose-500 hover:text-rose-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                                }`}
                              >
                                <ThumbsDown className="h-3.5 w-3.5" />
                                <span>{isId ? "Tidak" : "No"}</span>
                              </button>
                            </div>
                          </div>

                          {/* Optional follow-up form if user clicks "Tidak" */}
                          {feedbackVote === false ? (
                            <form
                              onSubmit={handleSubmitNegativeFeedback}
                              className="mt-4 space-y-3 border-t border-slate-200 pt-4 dark:border-slate-800"
                            >
                              <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                                {isId
                                  ? "Apa yang bisa kami perbaiki dari artikel ini?"
                                  : "How could we make this article more helpful?"}
                              </p>
                              <div className="flex flex-wrap gap-2">
                                {(isId ? FEEDBACK_REASONS.id : FEEDBACK_REASONS.en).map((opt) => (
                                  <button
                                    key={opt.value}
                                    type="button"
                                    onClick={() => setFeedbackReason(opt.value)}
                                    className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                                      feedbackReason === opt.value
                                        ? "border-[#034c85] bg-[#034c85] text-white"
                                        : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                                    }`}
                                  >
                                    {opt.label}
                                  </button>
                                ))}
                              </div>
                              <textarea
                                rows={2}
                                value={feedbackComment}
                                onChange={(e) => setFeedbackComment(e.target.value)}
                                placeholder={
                                  isId
                                    ? "Tulis masukan singkat Anda (opsional)..."
                                    : "Share brief details (optional)..."
                                }
                                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-[#034c85] dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                              />
                              <button
                                type="submit"
                                disabled={feedbackMutation.isPending}
                                className="inline-flex items-center gap-1.5 rounded-xl bg-[#034c85] px-4 py-2 text-xs font-bold text-white hover:bg-[#02365e] disabled:opacity-50"
                              >
                                <Send className="h-3.5 w-3.5" />
                                <span>{isId ? "Kirim Masukan" : "Submit Feedback"}</span>
                              </button>
                            </form>
                          ) : null}
                          {feedbackMutation.isError ? (
                            <p className="mt-3 text-xs font-semibold text-rose-600 dark:text-rose-400">
                              {isId
                                ? "Gagal mengirim masukan. Silakan coba lagi beberapa saat."
                                : "Failed to submit feedback. Please try again shortly."}
                            </p>
                          ) : null}
                        </>
                      )}
                    </div>

                    {/* Related Articles */}
                    {relatedArticles.length > 0 ? (
                      <div className="mt-8 border-t border-slate-100 pt-6 dark:border-slate-800">
                        <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          {isId ? "Artikel Terkait" : "Related Articles"}
                        </h3>
                        <ul className="mt-3 space-y-2">
                          {relatedArticles.map((rel) => (
                            <li key={rel.id}>
                              <Link
                                to={`/help-center/article/${rel.slug}`}
                                className="group flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 px-4 py-3 text-sm font-semibold text-slate-800 transition hover:border-[#034c85]/30 hover:bg-white hover:text-[#034c85] dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-200 dark:hover:text-sky-300"
                              >
                                <span className="flex items-center gap-2">
                                  <FileText className="h-4 w-4 shrink-0 text-[#fe6f05]" />
                                  <span>{isId ? rel.titleId : rel.titleEn}</span>
                                </span>
                                <ChevronRight className="h-4 w-4 shrink-0 text-slate-400 group-hover:text-[#fe6f05]" />
                              </Link>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null}
                  </>
                )}
              </article>
            ) : null}

            {/* 4. SUPPORT ESCALATION STRIP ("Apakah kamu masih butuh bantuan?") */}
            <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3.5">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#fe6f05]/10 text-[#fe6f05]">
                    <Headphones className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                      {isId ? "Apakah Anda masih butuh bantuan?" : "Still need help?"}
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                      {isId
                        ? "Tim layanan pelanggan resmi TP Preneurs siap membantu Senin–Jumat, 09.00–17.00 WITA."
                        : "Official TP Preneurs support is available Monday–Friday, 09:00–17:00 WITA."}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href="https://wa.me/628218866824"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#fe6f05] px-4 py-2.5 text-xs font-extrabold text-white shadow-xs transition hover:bg-[#e05d00]"
                  >
                    <MessageCircle className="h-4 w-4" />
                    <span>WhatsApp CS</span>
                  </a>
                  <a
                    href="mailto:tppreneurs@gmail.com"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 transition hover:border-[#034c85] hover:text-[#034c85] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    <Mail className="h-4 w-4 text-[#034c85] dark:text-sky-400" />
                    <span>Email</span>
                  </a>
                  <Link
                    to={`/contact-us?lang=${lang}`}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 transition hover:border-[#034c85] hover:text-[#034c85] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    <span>{isId ? "Formulir Kontak" : "Contact Form"}</span>
                  </Link>
                </div>
              </div>
            </section>
          </div>
        </div>
      </main>

      {/* 5. PORTAL FOOTER */}
      <footer className="border-t border-slate-200 bg-white py-6 dark:border-slate-800 dark:bg-slate-950">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 text-xs text-slate-500 sm:flex-row sm:px-6 dark:text-slate-400">
          <div className="flex items-center gap-2 font-semibold">
            <ShieldCheck className="h-4 w-4 text-[#034c85] dark:text-sky-400" />
            <span>© {new Date().getFullYear()} TP Preneurs · {isId ? "Pusat Bantuan Resmi" : "Official Help Center"}</span>
          </div>
          <div className="flex flex-wrap items-center gap-4 font-semibold">
            <Link to={`/faq?lang=${lang}`} className="hover:text-[#fe6f05]">
              FAQ
            </Link>
            <Link to={`/terms-and-conditions?lang=${lang}`} className="hover:text-[#fe6f05]">
              {isId ? "Syarat & Ketentuan" : "Terms & Conditions"}
            </Link>
            <Link to={`/privacy-policy?lang=${lang}`} className="hover:text-[#fe6f05]">
              {isId ? "Kebijakan Privasi" : "Privacy Policy"}
            </Link>
            <Link to={`/refund-policy?lang=${lang}`} className="hover:text-[#fe6f05]">
              {isId ? "Kebijakan Refund" : "Refund Policy"}
            </Link>
          </div>
        </div>
      </footer>

      {/* Mobile Sidebar Drawer */}
      {mobileMenuOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <button
            type="button"
            aria-label="Close overlay"
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
          />
          <div className="relative z-10 flex h-full w-80 max-w-[85vw] flex-col bg-white p-4 shadow-2xl dark:bg-slate-900">
            <div className="mb-3 flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-800">
              <span className="text-sm font-extrabold text-[#034c85] dark:text-sky-300">
                {isId ? "Kategori Pusat Bantuan" : "Help Center Categories"}
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">{renderSidebarContent()}</div>
            <div className="mt-3 border-t border-slate-200 pt-3 dark:border-slate-800">
              <Link
                to="/"
                className="flex items-center justify-center gap-2 rounded-xl bg-[#034c85] px-4 py-2 text-xs font-bold text-white"
              >
                <Home className="h-3.5 w-3.5" />
                <span>{isId ? "Kembali ke Toko TP Preneurs" : "Back to TP Preneurs Store"}</span>
              </Link>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
