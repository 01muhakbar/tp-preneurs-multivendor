import {
  ArrowRight,
  BadgeCheck,
  BadgeDollarSign,
  BookOpen,
  BriefcaseBusiness,
  CheckCircle2,
  Flame,
  GraduationCap,
  Grid2X2,
  Layers3,
  Package,
  Percent,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Store,
  Tags,
  UtensilsCrossed,
  Zap,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { getStoreCustomization } from "../../api/public/storeCustomizationPublic.ts";
import { resolveAssetUrl } from "../../lib/assetUrl.js";
import { fetchStoreTopStores, useCategories } from "../../storefront.jsx";
import "./store-categories-2026.css";

const CATEGORY_ICON_HINTS = {
  "produk pembelajaran": {
    descId: "Media pembelajaran interaktif, modul ajar, dan inovasi edutech kampus.",
    descEn: "Interactive learning media, study modules, and campus edutech innovations.",
    icon: GraduationCap,
  },
  "makanan dan minuman": {
    descId: "Kuliner lezat, kudapan, dan aneka minuman karya edupreneur.",
    descEn: "Delicious culinary delights, snacks, and edupreneur beverages.",
    icon: UtensilsCrossed,
  },
  "makanan & minuman": {
    descId: "Kuliner lezat, kudapan, dan aneka minuman karya edupreneur.",
    descEn: "Delicious culinary delights, snacks, and edupreneur beverages.",
    icon: UtensilsCrossed,
  },
  "kerajinan dan kreatif": {
    descId: "Kriya eksklusif, cinderamata, dan karya seni mahasiswa.",
    descEn: "Exclusive handicrafts, souvenirs, and student creative works.",
    icon: Sparkles,
  },
  "kerajinan & kreatif": {
    descId: "Kriya eksklusif, cinderamata, dan karya seni mahasiswa.",
    descEn: "Exclusive handicrafts, souvenirs, and student creative works.",
    icon: Sparkles,
  },
  jasa: {
    descId: "Layanan profesional, jasa kreatif, dan keahlian kampus.",
    descEn: "Professional services, creative works, and campus expertise.",
    icon: BriefcaseBusiness,
  },
  buku: {
    descId: "Buku ajar, karya ilmiah, modul belajar, dan karya literasi.",
    descEn: "Textbooks, academic works, study modules, and literature.",
    icon: BookOpen,
  },
};

const QUICK_FILTERS = [
  { labelId: "Semua", labelEn: "All", icon: Grid2X2, to: "/shop" },
  { labelId: "Terlaris", labelEn: "Top Sales", icon: Flame, to: "/search?sort=top_sales&page=1" },
  { labelId: "Terbaru", labelEn: "New Arrivals", icon: Sparkles, to: "/search?sort=newest&page=1" },
  { labelId: "Diskon & Promo", labelEn: "On Sale", icon: Percent, to: "/search?discounted=true&page=1" },
  { labelId: "Harga Hemat", labelEn: "Budget Friendly", icon: BadgeDollarSign, to: "/search?maxPrice=100000&page=1" },
  { labelId: "Stok Tersedia", labelEn: "Ready Stock", icon: CheckCircle2, to: "/search?readyStock=true&page=1" },
  { labelId: "Rating Tertinggi", labelEn: "Top Rated", icon: Star, to: "/search?sort=highest_rated&page=1" },
];

const CATEGORIES_PAGE_I18N = {
  en: {
    eyebrow: "CURATED DISCOVERY",
    title: "Explore Categories",
    subtitle: "Browse curated campus innovations, edupreneur products, and creative solutions.",
    searchPlaceholder: "Search products, categories, or stores...",
    searchButton: "Search",
    chip1: "Verified Categories",
    chip2: "Trusted Sellers",
    chip3: "Fast Discovery",
    primaryButtonLabel: "Shop All Categories",
    secondaryButtonLabel: "Top Offers",
    showcaseTitle: "TP-Preneurs Catalog",
    showcasePillFallback: "Official Catalog",
    showcaseFooter: "Innovative Campus & Edupreneur Works",
    shopByCategoryTitle: "Shop by Category",
    shopByCategorySubtitle: "Curated products organized by campus innovation categories.",
    featuredCollectionsTitle: "Featured Collections",
    featuredCollectionsSubtitle: "Curated selections from our active marketplace categories.",
    topStoresTitle: "Top Verified Stores",
    topStoresSubtitle: "Trusted campus edupreneurs with verified profiles and active catalogs.",
  },
  id: {
    eyebrow: "JELAJAHI KATALOG",
    title: "Kategori Produk",
    subtitle: "Temukan ragam karya inovasi, produk edupreneur, dan solusi kreatif kampus.",
    searchPlaceholder: "Cari produk, kategori, atau toko...",
    searchButton: "Cari",
    chip1: "Kategori Terverifikasi",
    chip2: "Penjual Terpercaya",
    chip3: "Akses Cepat",
    primaryButtonLabel: "Semua Kategori",
    secondaryButtonLabel: "Penawaran Terbaik",
    showcaseTitle: "Katalog TP-Preneurs",
    showcasePillFallback: "Katalog Resmi",
    showcaseFooter: "Karya Inovatif & Edupreneur Kampus",
    shopByCategoryTitle: "Pilihan Berdasarkan Kategori",
    shopByCategorySubtitle: "Pilihan produk berdasarkan rumpun karya dan inovasi kampus.",
    featuredCollectionsTitle: "Koleksi Unggulan",
    featuredCollectionsSubtitle: "Pilihan kurasi kategori paling aktif untuk kebutuhan Anda.",
    topStoresTitle: "Toko & Penjual Terverifikasi",
    topStoresSubtitle: "Daftar toko edupreneur kampus dengan profil terverifikasi dan katalog aktif.",
  },
};

const resolveBilingualText = (customValue, key, isIndo) => {
  const trimmed = String(customValue ?? "").trim();
  const idDefault = CATEGORIES_PAGE_I18N.id[key] || "";
  const enDefault = CATEGORIES_PAGE_I18N.en[key] || "";

  if (!trimmed) {
    return isIndo ? idDefault : enDefault;
  }

  if (
    trimmed.toLowerCase() === idDefault.toLowerCase() ||
    trimmed.toLowerCase() === enDefault.toLowerCase()
  ) {
    return isIndo ? idDefault : enDefault;
  }

  return trimmed;
};

const toText = (value, fallback = "") => {
  const text = String(value ?? "").trim();
  return text || fallback;
};

const toSlug = (value) =>
  toText(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

const isImagePath = (value) => {
  const normalized = toText(value);
  return (
    normalized.startsWith("/") ||
    normalized.startsWith("http://") ||
    normalized.startsWith("https://") ||
    normalized.startsWith("data:image/") ||
    /\.(png|jpe?g|webp|svg|gif|avif|ico)(\?|$)/i.test(normalized)
  );
};

const extractList = (payload) => {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.items)) return payload.items;
  if (Array.isArray(payload?.categories)) return payload.categories;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.data?.items)) return payload.data.items;
  if (Array.isArray(payload?.data?.categories)) return payload.data.categories;
  return [];
};

const buildSearchPath = (params) => {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== null && value !== undefined && String(value).trim() !== "") {
      query.set(key, String(value));
    }
  });
  if (!query.has("page")) query.set("page", "1");
  return `/search?${query.toString()}`;
};

const formatProductCountLabel = (count, isIndo) => {
  const safeCount = Math.max(0, Number(count) || 0);
  if (isIndo) return `${safeCount} Produk`;
  return safeCount === 1 ? "1 Product" : `${safeCount} Products`;
};

const resolveCategoryFallbackIcon = (name) => {
  const lower = toText(name).toLowerCase();
  const exact = CATEGORY_ICON_HINTS[lower];
  if (exact) return exact.icon;
  if (lower.includes("belajar") || lower.includes("pembelajaran") || lower.includes("edukasi") || lower.includes("modul")) {
    return GraduationCap;
  }
  if (lower.includes("makan") || lower.includes("minum") || lower.includes("kuliner") || lower.includes("food")) {
    return UtensilsCrossed;
  }
  if (lower.includes("buku") || lower.includes("book") || lower.includes("literasi")) {
    return BookOpen;
  }
  if (lower.includes("jasa") || lower.includes("layanan") || lower.includes("service")) {
    return BriefcaseBusiness;
  }
  if (lower.includes("kerajinan") || lower.includes("kreatif") || lower.includes("craft")) {
    return Sparkles;
  }
  return Layers3;
};

const normalizeCategory = (category, isIndo) => {
  const displayName = toText(
    category?.name || category?.title || category?.label || category?.categoryName,
    isIndo ? "Kategori" : "Category"
  );
  const lowerKey = displayName.toLowerCase();
  const hint = CATEGORY_ICON_HINTS[lowerKey] || null;
  const slug = toText(category?.slug || category?.code || category?.id, toSlug(displayName));

  const storedDescription = toText(
    category?.description || category?.shortDescription || category?.summary,
    ""
  );
  const description =
    storedDescription ||
    (hint
      ? isIndo
        ? hint.descId
        : hint.descEn
      : isIndo
        ? `Jelajahi produk pilihan dalam kategori ${displayName}.`
        : `Explore curated products in ${displayName}.`);

  const rawVisual = toText(category?.image || category?.imageUrl || category?.iconUrl || category?.icon);
  const image = isImagePath(rawVisual) ? resolveAssetUrl(rawVisual) : "";
  const emoji = !image && rawVisual && rawVisual.length <= 3 ? rawVisual : "";
  const Icon = resolveCategoryFallbackIcon(displayName);
  const productCount = Math.max(
    0,
    Number(
      category?.productCount ??
        category?.productsCount ??
        category?.totalProducts ??
        category?.count ??
        0
    ) || 0
  );
  const children = Array.isArray(category?.children) ? category.children : [];
  const childrenCount = Math.max(children.length, Number(category?.childrenCount || 0) || 0);

  return {
    ...category,
    id: category?.id ?? category?._id ?? slug,
    name: displayName,
    slug,
    description,
    image,
    emoji,
    Icon,
    productCount,
    children,
    childrenCount,
  };
};

function CategoryVisual({ category, iconSize = 24, className = "", imgClassName = "" }) {
  const [failed, setFailed] = useState(false);
  const Icon = category.Icon || Layers3;

  useEffect(() => {
    setFailed(false);
  }, [category.image]);

  return (
    <span className={className} aria-hidden="true">
      {category.image && !failed ? (
        <img
          src={category.image}
          alt=""
          className={imgClassName}
          onError={() => setFailed(true)}
        />
      ) : category.emoji ? (
        <span style={{ fontSize: iconSize }}>{category.emoji}</span>
      ) : (
        <Icon size={iconSize} />
      )}
    </span>
  );
}

function StoreAvatar({ storeItem }) {
  const [failed, setFailed] = useState(false);
  const logoSrc = storeItem?.logoUrl ? resolveAssetUrl(storeItem.logoUrl) : "";

  useEffect(() => {
    setFailed(false);
  }, [logoSrc]);

  return (
    <span className="store-categories-2026__store-avatar">
      {logoSrc && !failed ? (
        <img src={logoSrc} alt={storeItem.name || ""} onError={() => setFailed(true)} />
      ) : (
        <Store size={22} />
      )}
    </span>
  );
}

function CategoryCard({ category, index, isIndo }) {
  const isFeature = index === 0;

  return (
    <Link
      to={buildSearchPath({ category: category.slug })}
      className={`store-categories-2026__category-card ${isFeature ? "is-featured" : ""}`}
    >
      <div className="store-categories-2026__category-card-top">
        <CategoryVisual
          category={category}
          iconSize={24}
          className="store-categories-2026__category-icon"
          imgClassName="store-categories-2026__category-icon-img"
        />
        <span className="store-categories-2026__category-count-badge">
          {category.productCount > 0
            ? formatProductCountLabel(category.productCount, isIndo)
            : isIndo
              ? "Lihat Produk"
              : "Browse Items"}
        </span>
      </div>

      <div className="store-categories-2026__category-copy">
        <strong className="store-categories-2026__category-name">{category.name}</strong>
        <p className="store-categories-2026__category-desc">{category.description}</p>
        {category.childrenCount > 0 ? (
          <div className="store-categories-2026__subcat-row">
            {category.children.slice(0, 2).map((child) => (
              <span key={child.id || child.slug} className="store-categories-2026__subcat-pill">
                {child.name}
              </span>
            ))}
            {category.childrenCount > 2 ? (
              <span className="store-categories-2026__subcat-pill">
                +{category.childrenCount - 2}
              </span>
            ) : null}
          </div>
        ) : null}
      </div>

      <div className="store-categories-2026__category-footer">
        <span className="store-categories-2026__explore-text">
          {isIndo ? "Jelajahi Produk" : "Explore Products"}
        </span>
        <span className="store-categories-2026__round-arrow" aria-hidden="true">
          <ArrowRight size={16} />
        </span>
      </div>
    </Link>
  );
}

export default function StoreCategoriesPage2026() {
  const { i18n } = useTranslation();
  const navigate = useNavigate();

  const [activeLang, setActiveLang] = useState(() => {
    if (typeof window !== "undefined") {
      const stored = localStorage.getItem("store_language");
      if (stored === "Indonesia" || stored === "Bahasa Indonesia" || stored === "id") return "id";
      if (stored === "English" || stored === "en") return "en";
      const i18nLng = localStorage.getItem("i18nextLng");
      if (i18nLng?.startsWith("id")) return "id";
    }
    return i18n.language || "en";
  });

  useEffect(() => {
    const handleLanguageChanged = (lng) => setActiveLang(lng);
    const handleCustomLang = (event) => {
      if (event?.detail?.isoCode) setActiveLang(event.detail.isoCode);
      else if (event?.detail?.name === "Indonesia" || event?.detail?.name === "Bahasa Indonesia") setActiveLang("id");
      else if (event?.detail?.name === "English") setActiveLang("en");
    };
    const handleStorage = () => {
      const stored = localStorage.getItem("store_language");
      if (stored === "Indonesia" || stored === "Bahasa Indonesia" || stored === "id") setActiveLang("id");
      else if (stored === "English" || stored === "en") setActiveLang("en");
      else setActiveLang(i18n.language || "en");
    };

    i18n.on("languageChanged", handleLanguageChanged);
    window.addEventListener("store_language_changed", handleCustomLang);
    window.addEventListener("storage", handleStorage);
    return () => {
      i18n.off("languageChanged", handleLanguageChanged);
      window.removeEventListener("store_language_changed", handleCustomLang);
      window.removeEventListener("storage", handleStorage);
    };
  }, [i18n]);

  const isIndo = useMemo(() => {
    if (String(activeLang || "").toLowerCase().startsWith("id")) return true;
    if (typeof window !== "undefined") {
      const stored = localStorage.getItem("store_language");
      if (stored === "Indonesia" || stored === "Bahasa Indonesia" || stored === "id") return true;
      if (stored === "English" || stored === "en") return false;
      const i18nLng = localStorage.getItem("i18nextLng");
      if (i18nLng?.startsWith("id")) return true;
    }
    return false;
  }, [activeLang]);

  const lang = isIndo ? "id" : "en";
  const [searchValue, setSearchValue] = useState("");

  const customizationQuery = useQuery({
    queryKey: ["store-customization", "categories", lang],
    queryFn: () => getStoreCustomization({ lang, include: "categories" }),
    staleTime: 15_000,
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
  });

  const categoriesConfig = customizationQuery.data?.customization?.categories;
  const categoriesQuery = useCategories({ parentsOnly: true });

  const topStoresQuery = useQuery({
    queryKey: ["storefront", "top-stores", 8],
    queryFn: () => fetchStoreTopStores({ limit: 8 }),
    staleTime: 15_000,
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
  });

  const rawCategories = useMemo(() => extractList(categoriesQuery.data), [categoriesQuery.data]);

  const categories = useMemo(() => {
    return rawCategories.map((cat) => normalizeCategory(cat, isIndo));
  }, [rawCategories, isIndo]);

  const featuredCollections = useMemo(() => {
    return [...categories]
      .sort((a, b) => (b.productCount || 0) - (a.productCount || 0))
      .slice(0, 3);
  }, [categories]);

  const topStores = useMemo(() => {
    const list = Array.isArray(topStoresQuery.data) ? topStoresQuery.data : [];
    return list.slice(0, 4);
  }, [topStoresQuery.data]);

  const submitSearch = (event) => {
    event.preventDefault();
    const keyword = searchValue.trim();
    if (!keyword) {
      navigate("/shop");
      return;
    }
    navigate(buildSearchPath({ q: keyword }));
  };

  const isInitialLoading = categoriesQuery.isLoading && !categoriesQuery.data;

  // Customization variables with localized fallbacks
  const heroEnabled = categoriesConfig?.hero?.enabled ?? true;
  const heroEyebrow = resolveBilingualText(categoriesConfig?.hero?.eyebrow, "eyebrow", isIndo);
  const heroTitle = resolveBilingualText(categoriesConfig?.hero?.title, "title", isIndo);
  const heroSubtitle = resolveBilingualText(categoriesConfig?.hero?.subtitle, "subtitle", isIndo);
  const searchPlaceholder = resolveBilingualText(
    categoriesConfig?.hero?.searchPlaceholder,
    "searchPlaceholder",
    isIndo
  );
  const searchButtonLabel = isIndo
    ? CATEGORIES_PAGE_I18N.id.searchButton
    : CATEGORIES_PAGE_I18N.en.searchButton;
  const chip1 = resolveBilingualText(categoriesConfig?.hero?.chip1, "chip1", isIndo);
  const chip2 = resolveBilingualText(categoriesConfig?.hero?.chip2, "chip2", isIndo);
  const chip3 = resolveBilingualText(categoriesConfig?.hero?.chip3, "chip3", isIndo);
  const primaryButtonLabel = resolveBilingualText(
    categoriesConfig?.hero?.primaryButtonLabel,
    "primaryButtonLabel",
    isIndo
  );
  const primaryButtonLink = categoriesConfig?.hero?.primaryButtonLink || "/shop";
  const secondaryButtonLabel = resolveBilingualText(
    categoriesConfig?.hero?.secondaryButtonLabel,
    "secondaryButtonLabel",
    isIndo
  );
  const secondaryButtonLink = categoriesConfig?.hero?.secondaryButtonLink || "/offers";
  const heroImageDataUrl = categoriesConfig?.hero?.heroImageDataUrl || "";

  const shopByCategoryTitle = resolveBilingualText(
    categoriesConfig?.sections?.shopByCategoryTitle,
    "shopByCategoryTitle",
    isIndo
  );
  const shopByCategorySubtitle = resolveBilingualText(
    categoriesConfig?.sections?.shopByCategorySubtitle,
    "shopByCategorySubtitle",
    isIndo
  );

  const featuredCollectionsTitle = resolveBilingualText(
    categoriesConfig?.sections?.featuredCollectionsTitle,
    "featuredCollectionsTitle",
    isIndo
  );
  const featuredCollectionsSubtitle = resolveBilingualText(
    categoriesConfig?.sections?.featuredCollectionsSubtitle,
    "featuredCollectionsSubtitle",
    isIndo
  );

  const topStoresTitle = resolveBilingualText(
    categoriesConfig?.sections?.topStoresTitle,
    "topStoresTitle",
    isIndo
  );
  const topStoresSubtitle = resolveBilingualText(
    categoriesConfig?.sections?.topStoresSubtitle,
    "topStoresSubtitle",
    isIndo
  );

  const showcaseCountLabel =
    categories.length > 0
      ? isIndo
        ? `${categories.length} Kategori`
        : `${categories.length} ${categories.length === 1 ? "Category" : "Categories"}`
      : isIndo
        ? CATEGORIES_PAGE_I18N.id.showcasePillFallback
        : CATEGORIES_PAGE_I18N.en.showcasePillFallback;

  return (
    <div className="store-categories-2026">
      {heroEnabled ? (
        <section className="store-categories-2026__hero">
          <div className="store-categories-2026__hero-copy">
            <p className="store-categories-2026__eyebrow">
              <Tags size={16} />
              {heroEyebrow}
            </p>
            <h1>{heroTitle}</h1>
            <p className="store-categories-2026__hero-subtitle">{heroSubtitle}</p>

            <form className="store-categories-2026__search" onSubmit={submitSearch}>
              <Search size={18} />
              <input
                value={searchValue}
                onChange={(event) => setSearchValue(event.target.value)}
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder}
              />
              <button type="submit">{searchButtonLabel}</button>
            </form>

            <div className="store-categories-2026__value-chips" aria-label="Marketplace highlights">
              <span>
                <Grid2X2 size={16} />
                {chip1}
              </span>
              <span>
                <ShieldCheck size={16} />
                {chip2}
              </span>
              <span>
                <Zap size={16} />
                {chip3}
              </span>
            </div>

            <div className="store-categories-2026__hero-actions">
              <Link className="store-categories-2026__btn store-categories-2026__btn--primary" to={primaryButtonLink}>
                {primaryButtonLabel} <ArrowRight size={17} />
              </Link>
              <Link className="store-categories-2026__btn store-categories-2026__btn--outline" to={secondaryButtonLink}>
                {secondaryButtonLabel} <Tags size={17} />
              </Link>
            </div>
          </div>

          <div className="store-categories-2026__hero-visual">
            {heroImageDataUrl ? (
              <img
                src={resolveAssetUrl(heroImageDataUrl)}
                alt={heroTitle}
                className="store-categories-2026__hero-custom-img"
              />
            ) : (
              <div className="store-categories-2026__showcase-card">
                <div className="store-categories-2026__showcase-header">
                  <div className="store-categories-2026__showcase-badge">
                    <BadgeCheck size={18} />
                    <span>{isIndo ? CATEGORIES_PAGE_I18N.id.showcaseTitle : CATEGORIES_PAGE_I18N.en.showcaseTitle}</span>
                  </div>
                  <span className="store-categories-2026__showcase-pill">{showcaseCountLabel}</span>
                </div>

                <div className="store-categories-2026__showcase-list">
                  {categories.slice(0, 4).map((cat, idx) => (
                    <Link
                      key={cat.id || cat.slug || idx}
                      to={buildSearchPath({ category: cat.slug })}
                      className="store-categories-2026__showcase-row"
                    >
                      <CategoryVisual
                        category={cat}
                        iconSize={16}
                        className="store-categories-2026__showcase-icon"
                        imgClassName="store-categories-2026__showcase-icon-img"
                      />
                      <div className="store-categories-2026__showcase-info">
                        <strong>{cat.name}</strong>
                        <small>
                          {cat.productCount > 0
                            ? `${formatProductCountLabel(cat.productCount, isIndo)} · ${cat.description}`
                            : cat.description}
                        </small>
                      </div>
                      <ArrowRight size={14} className="store-categories-2026__showcase-arrow" />
                    </Link>
                  ))}
                </div>

                <div className="store-categories-2026__showcase-footer">
                  <Package size={14} />
                  <span>{isIndo ? CATEGORIES_PAGE_I18N.id.showcaseFooter : CATEGORIES_PAGE_I18N.en.showcaseFooter}</span>
                </div>
              </div>
            )}
          </div>
        </section>
      ) : null}

      <section className="store-categories-2026__filters" aria-label={isIndo ? "Filter Cepat" : "Quick filters"}>
        <div className="store-categories-2026__filter-row">
          {QUICK_FILTERS.map(({ labelId, labelEn, icon: Icon, to }, index) => (
            <Link
              key={labelEn}
              to={to}
              className={`store-categories-2026__filter-chip ${index === 0 ? "is-active" : ""}`}
            >
              <Icon size={16} />
              {isIndo ? labelId : labelEn}
            </Link>
          ))}
          <Link className="store-categories-2026__view-link" to="/shop">
            {isIndo ? "Lihat Semua" : "View all"} <ArrowRight size={15} />
          </Link>
        </div>

        {categories.length > 0 ? (
          <div className="store-categories-2026__popular-row">
            <strong>{isIndo ? "Kategori Populer:" : "Popular Categories:"}</strong>
            {categories.slice(0, 6).map((cat) => (
              <Link key={cat.id || cat.slug} to={buildSearchPath({ category: cat.slug })}>
                {cat.name}
              </Link>
            ))}
          </div>
        ) : null}
      </section>

      <section className="store-categories-2026__section" aria-labelledby="category-grid-title">
        <div className="store-categories-2026__section-heading">
          <div>
            <h2 id="category-grid-title">{shopByCategoryTitle}</h2>
            <p>{shopByCategorySubtitle}</p>
          </div>
          <Link to="/shop">
            {isIndo ? "Lihat Semua" : "View all"} <ArrowRight size={15} />
          </Link>
        </div>

        {categoriesQuery.isError ? (
          <div className="store-categories-2026__notice store-categories-2026__notice--error">
            <div>
              <strong>{isIndo ? "Gagal memuat kategori" : "Categories could not be loaded"}</strong>
              <p>
                {categoriesQuery.error?.response?.data?.message ||
                  categoriesQuery.error?.message ||
                  (isIndo ? "Silakan coba beberapa saat lagi." : "Please try again in a moment.")}
              </p>
            </div>
            <button type="button" onClick={() => categoriesQuery.refetch()}>
              <RotateCcw size={15} />
              {isIndo ? "Coba Lagi" : "Retry"}
            </button>
          </div>
        ) : null}

        {isInitialLoading ? (
          <div className="store-categories-2026__grid">
            {Array.from({ length: 4 }, (_, idx) => (
              <div key={`cat-skel-${idx}`} className="store-categories-2026__skeleton-card" />
            ))}
          </div>
        ) : categories.length > 0 ? (
          <div className="store-categories-2026__grid">
            {categories.map((category, index) => (
              <CategoryCard
                key={category.id || category.slug || category.name}
                category={category}
                index={index}
                isIndo={isIndo}
              />
            ))}
          </div>
        ) : (
          <div className="store-categories-2026__notice">
            <strong>{isIndo ? "Belum ada kategori aktif" : "No active categories yet"}</strong>
            <p>
              {isIndo
                ? "Kategori produk akan tampil di sini setelah dipublikasikan oleh Admin."
                : "Product categories will appear here once published by Admin."}
            </p>
            <Link to="/shop" className="store-categories-2026__link-inline">
              {isIndo ? "Jelajahi Semua Produk" : "Browse All Products"} <ArrowRight size={15} />
            </Link>
          </div>
        )}
      </section>

      {featuredCollections.length > 0 ? (
        <section className="store-categories-2026__section" aria-labelledby="featured-collections-title">
          <div className="store-categories-2026__section-heading">
            <div>
              <h2 id="featured-collections-title">{featuredCollectionsTitle}</h2>
              <p>{featuredCollectionsSubtitle}</p>
            </div>
            <Link to="/shop">
              {isIndo ? "Lihat Semua Koleksi" : "View all collections"} <ArrowRight size={15} />
            </Link>
          </div>
          <div className="store-categories-2026__collection-grid">
            {featuredCollections.map((cat) => (
              <Link
                key={cat.id || cat.slug}
                to={buildSearchPath({ category: cat.slug })}
                className="store-categories-2026__collection-card"
              >
                <span className="store-categories-2026__collection-copy">
                  <strong>{cat.name}</strong>
                  <small>{cat.description}</small>
                  <em>
                    {cat.productCount > 0
                      ? `${isIndo ? "Buka Koleksi" : "Shop Collection"} (${formatProductCountLabel(cat.productCount, isIndo)})`
                      : isIndo
                        ? "Buka Koleksi"
                        : "Shop Collection"}{" "}
                    <ArrowRight size={14} />
                  </em>
                </span>
                <CategoryVisual
                  category={cat}
                  iconSize={28}
                  className="store-categories-2026__collection-icon"
                  imgClassName="store-categories-2026__category-icon-img"
                />
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      <section className="store-categories-2026__section" aria-labelledby="top-stores-title">
        <div className="store-categories-2026__section-heading">
          <div>
            <h2 id="top-stores-title">{topStoresTitle}</h2>
            <p>{topStoresSubtitle}</p>
          </div>
          <Link to="/shop">
            {isIndo ? "Lihat Semua Toko" : "View all stores"} <ArrowRight size={15} />
          </Link>
        </div>

        {topStoresQuery.isLoading && !topStoresQuery.data ? (
          <div className="store-categories-2026__store-grid">
            {Array.from({ length: 4 }, (_, index) => (
              <div className="store-categories-2026__store-card is-loading" key={`store-loading-${index}`} />
            ))}
          </div>
        ) : topStores.length ? (
          <div className="store-categories-2026__store-grid">
            {topStores.map((storeItem) => {
              const hasRating =
                typeof storeItem.ratingAverage === "number" &&
                Number.isFinite(storeItem.ratingAverage) &&
                storeItem.ratingAverage > 0 &&
                Number(storeItem.reviewCount || 0) > 0;

              const content = (
                <>
                  <StoreAvatar storeItem={storeItem} />
                  <div className="store-categories-2026__store-info">
                    <strong>{storeItem.name}</strong>
                    <small>
                      <BadgeCheck size={14} /> {isIndo ? "Terverifikasi" : "Verified"}
                    </small>
                    <em>
                      {hasRating ? (
                        <>
                          {storeItem.ratingAverage.toFixed(1)} <Star size={13} /> ·{" "}
                        </>
                      ) : null}
                      {formatProductCountLabel(storeItem.productCount, isIndo)}
                    </em>
                  </div>
                  <ArrowRight size={16} className="store-categories-2026__store-arrow" />
                </>
              );

              return storeItem.slug ? (
                <Link
                  key={storeItem.slug}
                  className="store-categories-2026__store-card"
                  to={`/store/${encodeURIComponent(storeItem.slug)}`}
                >
                  {content}
                </Link>
              ) : (
                <Link
                  key={storeItem.id || storeItem.name}
                  className="store-categories-2026__store-card"
                  to="/shop"
                >
                  {content}
                </Link>
              );
            })}
          </div>
        ) : (
          <div className="store-categories-2026__notice">
            <strong>{isIndo ? "Daftar toko edupreneur segera hadir" : "Top stores will appear here soon."}</strong>
            <p>
              {isIndo
                ? "Jelajahi berbagai produk pilihan di marketplace TP-Preneurs."
                : "Browse curated products across the TP-Preneurs marketplace."}
            </p>
            <Link to="/shop" className="store-categories-2026__link-inline">
              {isIndo ? "Mulai Belanja" : "Browse products"} <ArrowRight size={15} />
            </Link>
          </div>
        )}
      </section>
    </div>
  );
}
