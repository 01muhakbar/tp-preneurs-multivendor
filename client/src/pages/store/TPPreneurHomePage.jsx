import React, { useEffect, useMemo, useRef, useState, Fragment } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import {
  ArrowRight,
  BadgeCheck,
  BadgePercent,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  Globe2,
  Grid3X3,
  Handshake,
  Heart,
  Lightbulb,
  Loader2,
  Mail,
  Rocket,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Star,
  Ticket,
  UserRound,
} from "lucide-react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import { useCart } from "../../hooks/useCart.ts";
import { resolveAssetUrl } from "../../lib/assetUrl.js";
import VariantQuickAddModal from "../../components/store/VariantQuickAddModal.jsx";
import DiscoverDigitalProductsHero from "../../components/store/DiscoverDigitalProductsHero.jsx";
import PromoDeliveryBanner from "../../components/kachabazar-demo/PromoDeliveryBanner.jsx";
import { getStoreCustomization } from "../../api/public/storeCustomizationPublic.ts";
import { fetchStoreCoupons } from "../../api/public/storeCoupons.ts";
import { useCategories, useProducts, fetchStoreProductsCount, subscribeNewsletter } from "../../storefront.jsx";
import { formatCurrency } from "../../utils/format.js";
import { resolveProductImageUrl } from "../../utils/productImage.js";
import { productHasVariantSelections } from "../../utils/publicProductVariations.js";
import { useStorefrontWishlist } from "../../utils/storefrontWishlist.js";
import ShoppingCartPlus from "../../components/store/ShoppingCartPlus.jsx";

const PRIMARY = "var(--tp-primary)";
const ACCENT = "var(--tp-accent)";
const PLACEHOLDER_IMAGE = "/demo/placeholder-product.svg";
const MAIN_SLIDER_LENGTH = 5;

export const extractList = (payload) => {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.items)) return payload.items;
  if (Array.isArray(payload?.products)) return payload.products;
  if (Array.isArray(payload?.categories)) return payload.categories;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.data?.items)) return payload.data.items;
  if (Array.isArray(payload?.data?.products)) return payload.data.products;
  if (Array.isArray(payload?.data?.categories)) return payload.data.categories;
  if (Array.isArray(payload?.data?.data?.items)) return payload.data.data.items;
  if (Array.isArray(payload?.data?.data?.products)) return payload.data.data.products;
  if (Array.isArray(payload?.data?.data?.categories)) return payload.data.data.categories;
  return [];
};

const fallbackCategories = [
  { id: "fallback-vegetables", name: "Fresh Vegetables", slug: "fresh-vegetables", emoji: "🥦" },
  { id: "fallback-fruits", name: "Fresh Fruits", slug: "fresh-fruits", emoji: "🍊" },
  { id: "fallback-bakery", name: "Bread & Bakery", slug: "bread-bakery", emoji: "🥖" },
  { id: "fallback-dairy", name: "Milk & Dairy", slug: "milk-dairy", emoji: "🥛" },
  { id: "fallback-meat", name: "Meat & Fish", slug: "meat-fish", emoji: "🥩" },
  { id: "fallback-beverages", name: "Beverages", slug: "beverages", emoji: "🧃" },
  { id: "fallback-snacks", name: "Snacks", slug: "snacks", emoji: "🥜" },
  { id: "fallback-pantry", name: "Pantry", slug: "pantry", emoji: "🍯" },
];

const fallbackProducts = [
  { id: 90001, name: "Organic Banana", slug: "organic-banana", price: 18000, originalPrice: 22000, ratingAvg: 4.6, reviewCount: 5, stock: 18, emoji: "🍌", isFallback: true },
  { id: 90002, name: "Milk 1L", slug: "milk-1l", price: 19900, originalPrice: 24000, ratingAvg: 4.4, reviewCount: 5, stock: 20, emoji: "🥛", isFallback: true },
  { id: 90003, name: "Salmon Fillet", slug: "salmon-fillet", price: 89900, originalPrice: 98000, ratingAvg: 4.8, reviewCount: 4, stock: 10, emoji: "🐟", isFallback: true },
  { id: 90004, name: "Chicken Breast Fillet", slug: "chicken-breast-fillet", price: 46500, originalPrice: 52000, ratingAvg: 4.5, reviewCount: 5, stock: 12, emoji: "🍗", isFallback: true },
  { id: 90005, name: "Greek Yogurt Plain", slug: "greek-yogurt-plain", price: 27900, originalPrice: 32000, ratingAvg: 4.5, reviewCount: 5, stock: 14, emoji: "🥣", isFallback: true },
];

const fallbackDiscountedProducts = [];

const POPULAR_SORT_OPTIONS = [
  { value: "featured", label: "Featured" },
  { value: "newest", label: "Newest" },
  { value: "highest_rated", label: "Highest Rated" },
  { value: "price_asc", label: "Price: Low to High" },
  { value: "price_desc", label: "Price: High to Low" },
];

const benefitItems = [
  {
    title: "Collaborative Creation Space",
    text: "Turning creative student ideas into tangible educational products.",
    Icon: Handshake,
  },
  {
    title: "Educational Quality First",
    text: "Prioritizing learning effectiveness with targeted educational technology.",
    Icon: Lightbulb,
  },
  {
    title: "Edupreneurial Spirit",
    text: "Helping students package, manage, and market creations professionally.",
    Icon: Rocket,
  },
  {
    title: "Accessible Learning Solutions",
    text: "Accessible interactive media answering contemporary education challenges.",
    Icon: BookOpen,
  },
];

const toNumber = (value, fallback = 0) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const toLimit = (value, fallback, maximum) => {
  const parsed = Number.parseInt(String(value ?? ""), 10);
  return Number.isInteger(parsed) && parsed > 0
    ? Math.min(parsed, maximum)
    : fallback;
};

const splitHeadingAccent = (value, fallback) => {
  const words = toText(value, fallback).split(/\s+/).filter(Boolean);
  if (words.length < 2) return { title: words.join(" "), accent: "" };
  return {
    title: words.slice(0, -1).join(" "),
    accent: words.at(-1),
  };
};

const toText = (value, fallback = "") => {
  const normalized = String(value ?? "").trim();
  return normalized || fallback;
};

const hasOwnValue = (source, key) =>
  source && Object.prototype.hasOwnProperty.call(source, key);

const toSliderText = (value, fallback = "", preserveEmpty = false) => {
  if (preserveEmpty && value != null) return String(value).trim();
  return toText(value, fallback);
};

const toBool = (value, fallback = false) => {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value !== 0;
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    if (["true", "1", "yes", "on"].includes(normalized)) return true;
    if (["false", "0", "no", "off"].includes(normalized)) return false;
  }
  return fallback;
};

const normalizeMainSliderImageFocus = (value, fallback = "right") => {
  const normalized = toText(value, fallback).toLowerCase();
  if (normalized === "left" || normalized === "center" || normalized === "right") {
    return normalized;
  }
  return fallback;
};

const normalizeMainSliderAutoplayDelaySeconds = (value, fallback = 5) => {
  const parsed = Number.parseInt(String(value ?? ""), 10);
  if ([3, 5, 8, 10, 15].includes(parsed)) {
    return parsed;
  }
  return [3, 5, 8, 10, 15].includes(fallback) ? fallback : 5;
};

const normalizeLink = (value, fallback = "/shop") => {
  const normalized = toText(value);
  if (!normalized) return fallback;
  if (normalized.startsWith("/")) return normalized;
  if (/^https?:\/\//i.test(normalized)) return normalized;
  return fallback;
};

const normalizePopularProductsSort = (source, sortBy) => {
  const normalizedSort = toText(sortBy).toLowerCase();
  if (normalizedSort.includes("newest")) return "newest";
  if (normalizedSort.includes("highest")) return "highest_rated";
  if (normalizedSort.includes("price") && normalizedSort.includes("low")) return "price_asc";
  if (normalizedSort.includes("price") && normalizedSort.includes("high")) return "price_desc";

  const normalizedSource = toText(source).toLowerCase();
  if (normalizedSource.includes("newest")) return "newest";
  return "featured";
};

const normalizeFeaturedCategoriesSort = (source) => {
  const normalizedSource = toText(source).toLowerCase();
  if (normalizedSource.includes("popular")) return "popular";
  if (normalizedSource.includes("alphabet") || normalizedSource.includes("name")) return "name";
  return "newest";
};

const isDiscountedPopularFilter = (value) =>
  toText(value).toLowerCase().includes("discount");

const isExternalLink = (value) => /^https?:\/\//i.test(toText(value));

const getSliderImageFocusClass = (value) => {
  const normalized = normalizeMainSliderImageFocus(value);
  if (normalized === "left") return "object-left";
  if (normalized === "center") return "object-center";
  return "object-right";
};

const defaultSliderSlides = [
  {
    imageDataUrl: "",
    title: "Ekosistem Edupreneur & Inovasi Kampus",
    description: "Temukan produk digital, media edukasi, dan karya teknologi mahasiswa terbaik.",
    buttonName: "Mulai Belanja",
    buttonLink: "/shop",
    imageFocus: "right",
  },
  ...Array.from({ length: MAIN_SLIDER_LENGTH - 1 }, () => ({
    imageDataUrl: "",
    title: "",
    description: "",
    buttonName: "",
    buttonLink: "",
    imageFocus: "right",
  })),
];

const defaultMainSliderOptions = {
  showArrows: false,
  showDots: true,
  showBoth: false,
  autoplayEnabled: false,
  autoplayDelaySeconds: 5,
};

const normalizeMainSlider = (homeConfig) => {
  const source = homeConfig?.mainSlider && typeof homeConfig.mainSlider === "object"
    ? homeConfig.mainSlider
    : {};
  const sourceSlides = Array.isArray(source.sliders) ? source.sliders : [];
  const sliders = Array.from({ length: MAIN_SLIDER_LENGTH }, (_, index) => {
    const order = index + 1;
    const nested = sourceSlides[index] && typeof sourceSlides[index] === "object"
      ? sourceSlides[index]
      : {};
    const legacyNested = source[`slider${order}`] && typeof source[`slider${order}`] === "object"
      ? source[`slider${order}`]
      : {};
    const fallback = defaultSliderSlides[index];
    const hasExplicitSlide =
      Object.keys(nested).length > 0 ||
      Object.keys(legacyNested).length > 0 ||
      hasOwnValue(source, `slider${order}ImageDataUrl`) ||
      hasOwnValue(source, `slider${order}Image`) ||
      hasOwnValue(source, `slider${order}Title`) ||
      hasOwnValue(source, `slider${order}Description`) ||
      hasOwnValue(source, `slider${order}ButtonName`) ||
      hasOwnValue(source, `slider${order}ButtonLink`);
    const textFallback = hasExplicitSlide ? "" : fallback.title;
    const descriptionFallback = hasExplicitSlide ? "" : fallback.description;
    const buttonFallback = hasExplicitSlide ? "" : fallback.buttonName;

    return {
      imageDataUrl: toText(
        nested.imageDataUrl ??
          nested.image ??
          legacyNested.imageDataUrl ??
          legacyNested.image ??
          source[`slider${order}ImageDataUrl`] ??
          source[`slider${order}Image`],
        fallback.imageDataUrl
      ),
      title: toSliderText(
        nested.title ?? legacyNested.title ?? source[`slider${order}Title`],
        textFallback,
        hasExplicitSlide
      ),
      description: toSliderText(
        nested.description ??
          nested.subtitle ??
          legacyNested.description ??
          legacyNested.subtitle ??
          source[`slider${order}Description`],
        descriptionFallback,
        hasExplicitSlide
      ),
      buttonName: toSliderText(
        nested.buttonName ??
          nested.cta ??
          legacyNested.buttonName ??
          legacyNested.cta ??
          source[`slider${order}ButtonName`],
        buttonFallback,
        hasExplicitSlide
      ),
      buttonLink: normalizeLink(
        nested.buttonLink ??
          legacyNested.buttonLink ??
          source[`slider${order}ButtonLink`],
        fallback.buttonLink
      ),
      imageFocus: normalizeMainSliderImageFocus(
        nested.imageFocus ?? legacyNested.imageFocus ?? source[`slider${order}ImageFocus`],
        fallback.imageFocus
      ),
    };
  });

  const optionsSource = source.options && typeof source.options === "object" ? source.options : {};
  const showArrows = toBool(
    optionsSource.showArrows ?? source.showArrows ?? source.leftAndRightArrows,
    defaultMainSliderOptions.showArrows
  );
  const showDots = toBool(
    optionsSource.showDots ?? source.showDots ?? source.bottomDots,
    defaultMainSliderOptions.showDots
  );
  const showBoth = toBool(
    optionsSource.showBoth ?? source.showBoth ?? source.both,
    showArrows && showDots
  );

  return {
    sliders,
    options: showBoth
      ? {
          showArrows: true,
          showDots: true,
          showBoth: true,
          autoplayEnabled: toBool(
            optionsSource.autoplayEnabled ?? optionsSource.autoPlay ?? source.autoplayEnabled ?? source.autoPlay,
            defaultMainSliderOptions.autoplayEnabled
          ),
          autoplayDelaySeconds: normalizeMainSliderAutoplayDelaySeconds(
            optionsSource.autoplayDelaySeconds ??
              optionsSource.autoPlayDelaySeconds ??
              source.autoplayDelaySeconds ??
              source.autoPlayDelaySeconds ??
              source.slideDurationSeconds,
            defaultMainSliderOptions.autoplayDelaySeconds
          ),
        }
      : {
          showArrows,
          showDots,
          showBoth: false,
          autoplayEnabled: toBool(
            optionsSource.autoplayEnabled ?? optionsSource.autoPlay ?? source.autoplayEnabled ?? source.autoPlay,
            defaultMainSliderOptions.autoplayEnabled
          ),
          autoplayDelaySeconds: normalizeMainSliderAutoplayDelaySeconds(
            optionsSource.autoplayDelaySeconds ??
              optionsSource.autoPlayDelaySeconds ??
              source.autoplayDelaySeconds ??
              source.autoPlayDelaySeconds ??
              source.slideDurationSeconds,
            defaultMainSliderOptions.autoplayDelaySeconds
          ),
        },
  };
};

const normalizeDiscountCouponBox = (homeConfig) => {
  const source =
    homeConfig?.discountCouponBox && typeof homeConfig.discountCouponBox === "object"
      ? homeConfig.discountCouponBox
      : {};
  const activeCouponCodes = Array.isArray(source.activeCouponCodes)
    ? source.activeCouponCodes.map((code) => toText(code).toUpperCase()).filter(Boolean)
    : [];

  return {
    enabled: toBool(source.enabled, true),
    title: toText(source.title, "Latest Super Discount Active Coupon Code"),
    activeCouponCodes: [...new Set(activeCouponCodes)],
  };
};

const formatCouponDate = (value, isIndo = false) => {
  if (!value || !Number.isFinite(Date.parse(value))) return "";
  return new Intl.DateTimeFormat(isIndo ? "id-ID" : "en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(value));
};

const normalizeCouponForPanel = (coupon, isIndo = false) => {
  const amount = Number(coupon?.amount || 0);
  const discountLabel =
    coupon?.discountType === "percent"
      ? isIndo
        ? `Diskon ${Math.round(amount)}%`
        : `${Math.round(amount)}% off`
      : isIndo
        ? `Potongan ${formatCurrency(amount)}`
        : `${formatCurrency(amount)} off`;
  const status = coupon?.status || {};

  return {
    ...coupon,
    code: toText(coupon?.code).toUpperCase(),
    discountLabel,
    statusLabel: status.label || (isIndo ? "Aktif" : "Active"),
    statusTone: status.tone || "emerald",
    minimumOrderLabel:
      Number(coupon?.minSpend || 0) > 0
        ? formatCurrency(Number(coupon.minSpend))
        : isIndo
          ? "Tanpa min. belanja"
          : "No minimum order",
    validityLabel: coupon?.expiresAt
      ? isIndo
        ? `s/d ${formatCouponDate(coupon.expiresAt, true)}`
        : `Until ${formatCouponDate(coupon.expiresAt, false)}`
      : isIndo
        ? "Tanpa batas waktu"
        : "No expiry limit",
    scopeLabel: coupon?.scopeLabel || (coupon?.scopeType === "STORE" ? (isIndo ? "Toko" : "Store") : "Platform"),
    storeName: coupon?.store?.name || "",
    storeSlug: coupon?.store?.slug || "",
  };
};

const normalizeCategory = (category, index) => ({
  id: category?.id ?? category?._id ?? category?.slug ?? `category-${index}`,
  name: toText(category?.name ?? category?.title, fallbackCategories[index % fallbackCategories.length].name),
  slug: toText(category?.slug ?? category?.id, fallbackCategories[index % fallbackCategories.length].slug),
  imageUrl: resolveAssetUrl(category?.imageUrl ?? category?.image ?? category?.iconUrl ?? ""),
  emoji: category?.emoji ?? fallbackCategories[index % fallbackCategories.length].emoji,
});

const normalizeProduct = (product, index) => {
  const name = toText(product?.name ?? product?.title, fallbackProducts[index % fallbackProducts.length].name);
  const basePrice = toNumber(product?.price ?? product?.sellingPrice ?? product?.salePrice, 0);
  const salePrice = toNumber(product?.salePrice, basePrice);
  const displayPrice =
    salePrice > 0 && (basePrice <= 0 || salePrice < basePrice) ? salePrice : basePrice;
  const originalPrice = toNumber(
    product?.originalPrice ?? product?.compareAtPrice ?? product?.regularPrice,
    salePrice > 0 && basePrice > salePrice ? basePrice : displayPrice
  );
  const productImage = resolveAssetUrl(resolveProductImageUrl(product));
  const stock = Number.isFinite(Number(product?.stock ?? product?.availableStock))
    ? Number(product?.stock ?? product?.availableStock)
    : null;

  return {
    ...product,
    id: product?.id ?? product?._id ?? fallbackProducts[index % fallbackProducts.length].id,
    name,
    title: name,
    slug: toText(product?.slug ?? product?.id, fallbackProducts[index % fallbackProducts.length].slug),
    routeSlug: toText(product?.routeSlug ?? product?.slug ?? product?.id, fallbackProducts[index % fallbackProducts.length].slug),
    price: displayPrice,
    originalPrice,
    ratingAvg: toNumber(product?.ratingAvg ?? product?.averageRating ?? product?.rating, 4.5),
    reviewCount: toNumber(product?.reviewCount ?? product?.reviewsCount, 5),
    discountPercent: toNumber(product?.discountPercent, 0),
    imageUrl: productImage,
    stock,
    emoji: product?.emoji ?? fallbackProducts[index % fallbackProducts.length].emoji,
    isFallback: Boolean(product?.isFallback),
    purchaseState: product?.purchaseState ?? null,
    variations: product?.variations ?? null,
  };
};

const calcDiscount = (product) => {
  const explicit = toNumber(product?.discountPercent, 0);
  if (explicit > 0) return Math.round(explicit);
  const price = toNumber(product?.price, 0);
  const original = toNumber(product?.originalPrice, 0);
  if (original > price && price > 0) {
    return Math.round(((original - price) / original) * 100);
  }
  return 0;
};

function SectionHeading({ eyebrow, title, accent, description, action }) {
  return (
    <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div>
        {eyebrow ? (
          <p className="text-xs font-black uppercase tracking-[0.22em] text-[var(--tp-accent)]">
            {eyebrow}
          </p>
        ) : null}
        <h2 className="mt-2 text-3xl font-black tracking-tight text-[var(--tp-primary)] dark:text-white sm:text-4xl">
          {title} {accent ? <span className="text-[var(--tp-accent)]">{accent}</span> : null}
        </h2>
        {description ? (
          <p className="mt-3 max-w-xl text-sm font-medium leading-6 text-[#557099] dark:text-slate-300">
            {description}
          </p>
        ) : null}
      </div>
      {action}
    </div>
  );
}

function HeroVisual({ products }) {
  const visualProducts = products.filter((product) => product.imageUrl).slice(0, 4);

  return (
    <div className="relative min-h-[300px] overflow-hidden rounded-[32px] md:min-h-[360px] 2xl:min-h-[390px]">
      <div className="absolute inset-x-[12%] bottom-7 h-24 rounded-full bg-[var(--tp-primary)]/10 blur-3xl" />
      <div className="absolute bottom-8 left-[8%] right-[10%] top-7 rounded-[34px] bg-gradient-to-br from-white/85 to-[#e8f3ff] shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] dark:from-slate-800 dark:to-slate-900" />
      <div className="absolute bottom-10 left-[24%] h-44 w-52 rounded-b-[32px] rounded-t-[14px] bg-[#9b6336] shadow-[0_25px_45px_rgba(68,36,14,0.25)] sm:h-56 sm:w-[17rem] 2xl:h-60 2xl:w-72">
        <div className="absolute left-7 top-6 h-16 w-9 rounded-full border-4 border-[#d49358] 2xl:h-20 2xl:w-10" />
        <div className="absolute right-7 top-6 h-16 w-9 rounded-full border-4 border-[#d49358] 2xl:h-20 2xl:w-10" />
        <div className="absolute inset-x-0 top-0 h-1/2 rounded-t-[14px] bg-[#c98b4e]" />
      </div>
      <div className="absolute left-[12%] top-16 text-7xl drop-shadow-lg sm:text-8xl">🥬</div>
      <div className="absolute left-[42%] top-10 text-6xl drop-shadow-lg sm:text-7xl">🌶️</div>
      <div className="absolute right-[18%] top-20 text-6xl drop-shadow-lg sm:text-7xl">🥦</div>
      <div className="absolute bottom-12 left-[13%] text-6xl drop-shadow-lg sm:text-7xl">🍎</div>
      <div className="absolute bottom-16 left-[42%] text-7xl drop-shadow-lg sm:text-8xl">🧀</div>
      <div className="absolute bottom-10 right-[12%] text-7xl drop-shadow-lg sm:text-8xl">🥚</div>
      {visualProducts.map((product, index) => (
        <img
          key={product.id}
          src={product.imageUrl}
          alt={product.name}
          loading="lazy"
          className={`absolute hidden rounded-[24px] bg-white/70 object-contain p-3 shadow-[0_16px_36px_rgba(3,76,133,0.14)] lg:block ${
            index === 0
              ? "left-[5%] top-[12%] h-24 w-24"
              : index === 1
                ? "right-[10%] top-[8%] h-28 w-28"
                : index === 2
                  ? "bottom-[9%] left-[2%] h-24 w-24"
                  : "bottom-[12%] right-[3%] h-24 w-24"
          }`}
        />
      ))}
    </div>
  );
}

function CompactHeroCouponCard({
  discountCouponBox,
  couponList,
  isLoading,
  couponError,
  copiedCode,
  onCopy,
}) {
  const { i18n } = useTranslation();
  if (!discountCouponBox?.enabled) return null;

  const safeCoupons = Array.isArray(couponList) ? couponList.filter((coupon) => toText(coupon?.code)) : [];
  const primaryCoupon = safeCoupons[0] || null;
  const isIndo = i18n.language === 'id' || i18n.language === 'id-ID';
  const title = toText(discountCouponBox.title, "Latest Super Discount Active Coupon Code");
  const displayTitle = isIndo && title === "Latest Super Discount Active Coupon Code" ? "Kode Kupon Diskon Super Terbaru" : title;

  return (
    <aside className="relative mx-auto flex min-h-0 w-full max-w-none flex-col overflow-hidden rounded-[22px] border border-[#cdebdc] bg-white p-3 text-[#071a3f] shadow-[0_18px_34px_rgba(3,76,133,0.13)] dark:border-slate-700 dark:bg-slate-950 dark:text-white sm:min-h-[300px] sm:max-w-[360px] sm:rounded-[26px] sm:p-4 lg:mx-0 lg:min-h-[338px] lg:max-w-[252px] 2xl:max-w-[260px]">
      <div className="absolute inset-x-0 top-0 h-1 bg-[var(--tp-accent)]" />
      <div className="text-left">
        <p className="text-[9px] font-black uppercase tracking-[0.2em] text-[var(--tp-accent)]">
          {isIndo ? "Kotak Kupon" : "Coupon Box"}
        </p>
        <h3 className="mt-1.5 text-[14px] font-black leading-5 text-[#071a3f] dark:text-white sm:mt-2 sm:text-[17px]">
          {displayTitle}
        </h3>
      </div>

      <div className="mt-3 flex flex-1 flex-col justify-between gap-3 sm:mt-4">
        {isLoading ? (
          <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-[#cdebdc] bg-[#f7fbff] px-4 text-center dark:border-slate-700 dark:bg-slate-900">
            <div className="h-9 w-9 animate-pulse rounded-full bg-[#dbe6f3]" />
            <p className="mt-3 text-xs font-bold text-[#557099] dark:text-slate-300">
              {isIndo ? "Memuat kupon..." : "Loading coupons..."}
            </p>
          </div>
        ) : primaryCoupon ? (
          <>
            <button
              type="button"
              onClick={() => onCopy?.(primaryCoupon.code)}
              className="rounded-[18px] border-2 border-dashed border-[#00b876]/45 bg-[#f2fff8] px-3 py-2.5 text-center transition hover:border-[#00b876] hover:bg-[#ecfff5] dark:bg-slate-900 sm:rounded-[20px] sm:py-4"
              aria-label={`Copy coupon code ${primaryCoupon.code}`}
              title={`Copy ${primaryCoupon.code}`}
            >
              <span className="text-[9px] font-black uppercase tracking-[0.24em] text-[#00a46c]">
                {copiedCode === primaryCoupon.code ? (isIndo ? "Tersalin!" : "Copied!") : (isIndo ? "Kode Kupon" : "Coupon Code")}
              </span>
              <span className="mt-2 block break-all text-[18px] font-black leading-none tracking-[0.14em] text-[var(--tp-primary)] dark:text-sky-300 sm:text-[22px]">
                {primaryCoupon.code}
              </span>
            </button>

            <div className="hidden rounded-2xl bg-[#f7fbff] p-3 text-left dark:bg-slate-900 sm:block">
              <p className="text-[13px] font-black text-[var(--tp-accent)]">
                {primaryCoupon.discountLabel || (isIndo ? "Diskon aktif" : "Active discount")}
              </p>
              <p className="mt-1.5 text-[11px] font-semibold leading-5 text-[#557099] dark:text-slate-300">
                {isIndo ? "Min Order:" : "Min Order:"} {primaryCoupon.minimumOrderLabel || (isIndo ? "Lihat checkout" : "See checkout")}
              </p>
              <p className="text-[11px] font-semibold leading-5 text-[#557099] dark:text-slate-300">
                {isIndo ? "Masa Berlaku:" : "Validity:"} {primaryCoupon.validityLabel || (isIndo ? "Tanpa batas kedaluwarsa" : "No expiry limit")}
              </p>
            </div>

            {safeCoupons.length > 1 ? (
              <div className="hidden flex-wrap gap-2 sm:flex">
                {safeCoupons.slice(1, 5).map((coupon) => (
                  <button
                    key={coupon.code}
                    type="button"
                    onClick={() => onCopy?.(coupon.code)}
                    className={`h-7 rounded-full border px-3 text-[10px] font-black tracking-[0.12em] transition ${
                      copiedCode === coupon.code
                        ? "border-[var(--tp-accent)] bg-[var(--tp-accent)] text-white"
                        : "border-[#cdebdc] bg-white text-[#00a46c] hover:border-[#00a46c] dark:bg-slate-950"
                    }`}
                  >
                    {coupon.code}
                  </button>
                ))}
              </div>
            ) : null}

            <Link
              to="/offers"
              className="hidden sm:inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#034c85]/20 bg-[#f7fbff] px-3 py-2 text-[11px] font-extrabold text-[var(--tp-primary)] transition hover:border-[var(--tp-accent)] hover:text-[var(--tp-accent)] dark:border-slate-700 dark:bg-slate-900 dark:text-sky-300 dark:hover:border-[var(--tp-accent)] dark:hover:text-[var(--tp-accent)]"
            >
              <span>{isIndo ? "Lihat Semua Promo" : "View All Offers"}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-[#cdebdc] bg-[#f7fbff] px-4 text-center dark:border-slate-700 dark:bg-slate-900">
            <p className="text-sm font-black text-[#071a3f] dark:text-white">
              {isIndo ? "Belum ada kupon aktif" : "No active coupon yet"}
            </p>
            <p className="mt-2 text-xs leading-5 text-[#557099] dark:text-slate-300">
              {couponError || (isIndo ? "Kunjungi halaman Promo untuk penawaran terbaru." : "Check our Offers page for the latest deals.")}
            </p>
            <Link
              to="/offers"
              className="mt-3 inline-flex items-center gap-1 text-xs font-extrabold text-[var(--tp-accent)] hover:underline"
            >
              <span>{isIndo ? "Lihat Promo" : "View Offers"}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        )}
      </div>
    </aside>
  );
}

function MainSliderSection({
  mainSlider,
  products,
  discountCouponBox,
  couponList,
  couponsLoading,
  couponError,
  copiedCode,
  onCopyCoupon,
  isIndo = false,
}) {
  const [activeSlide, setActiveSlide] = useState(0);
  const slides = useMemo(() => {
    const normalized = Array.isArray(mainSlider?.sliders) ? mainSlider.sliders : defaultSliderSlides;
    const active = normalized.filter(
      (slide) =>
        toText(slide?.imageDataUrl) ||
        toText(slide?.title) ||
        toText(slide?.description) ||
        toText(slide?.buttonName)
    );
    return active.length > 0 ? active : [defaultSliderSlides[0]];
  }, [mainSlider?.sliders]);
  const options = mainSlider?.options || defaultMainSliderOptions;
  const slideIndex = Math.max(0, Math.min(activeSlide, slides.length - 1));
  const slide = slides[slideIndex] || slides[0] || defaultSliderSlides[0];
  const imageSrc = resolveAssetUrl(slide.imageDataUrl);
  const titleText = toText(slide.title);
  const ctaLabel = toText(slide.buttonName);
  const ctaLink = normalizeLink(slide.buttonLink, "/shop");
  const ctaIsExternal = isExternalLink(ctaLink);
  const showArrows = Boolean(options.showArrows || options.showBoth) && slides.length > 1;
  const showDots = Boolean(options.showDots || options.showBoth) && slides.length > 1;
  const showCouponBox = Boolean(discountCouponBox?.enabled);

  useEffect(() => {
    if (!options.autoplayEnabled || slides.length <= 1) return undefined;
    const interval = window.setInterval(() => {
      setActiveSlide((current) => (current + 1) % slides.length);
    }, normalizeMainSliderAutoplayDelaySeconds(options.autoplayDelaySeconds, 5) * 1000);

    return () => window.clearInterval(interval);
  }, [options.autoplayDelaySeconds, options.autoplayEnabled, slides.length]);

  useEffect(() => {
    setActiveSlide((current) => Math.min(current, Math.max(0, slides.length - 1)));
  }, [slides.length]);

  const goToPrevSlide = () => {
    if (slides.length <= 1) return;
    setActiveSlide((current) => (current - 1 + slides.length) % slides.length);
  };

  const goToNextSlide = () => {
    if (slides.length <= 1) return;
    setActiveSlide((current) => (current + 1) % slides.length);
  };

  return (
    <section className="relative overflow-hidden rounded-[24px] bg-[#eef6ff] p-3 shadow-[0_18px_42px_rgba(3,76,133,0.08)] dark:bg-slate-900 sm:rounded-[34px] sm:p-6 2xl:p-8">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_58%_45%,rgba(3,76,133,0.12),transparent_35%)]" />

      {showArrows ? (
        <>
          <button
            type="button"
            onClick={goToPrevSlide}
            aria-label="Previous slider"
            className="absolute left-4 top-1/2 z-20 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full border border-white/80 bg-white/90 text-[var(--tp-primary)] shadow-[0_12px_28px_rgba(3,76,133,0.13)] transition hover:bg-white"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={goToNextSlide}
            aria-label="Next slider"
            className="absolute right-4 top-1/2 z-20 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full border border-white/80 bg-white/90 text-[var(--tp-primary)] shadow-[0_12px_28px_rgba(3,76,133,0.13)] transition hover:bg-white"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </>
      ) : null}

      <div
        className={`relative grid gap-4 sm:gap-6 2xl:gap-8 ${
          imageSrc
            ? showCouponBox
              ? "items-stretch lg:min-h-[340px] lg:grid-cols-[minmax(0,1fr)_252px] 2xl:min-h-[360px] 2xl:grid-cols-[minmax(0,1fr)_260px]"
              : "items-stretch lg:min-h-[340px] 2xl:min-h-[360px]"
            : showCouponBox
              ? "lg:grid-cols-[minmax(320px,0.95fr)_minmax(340px,1fr)_252px] 2xl:grid-cols-[0.9fr_1.08fr_260px] lg:items-center"
              : "lg:grid-cols-[minmax(320px,0.95fr)_minmax(340px,1fr)] lg:items-center"
        }`}
      >
        <div className={`relative flex flex-col justify-center overflow-hidden rounded-[18px] sm:rounded-[24px] ${imageSrc ? "aspect-[2/1] min-h-[150px] w-full sm:min-h-[260px] lg:aspect-auto lg:h-full lg:min-h-0" : "max-w-xl"} space-y-5 2xl:space-y-7`}>
          {imageSrc ? (
            <img
              src={imageSrc}
              alt={toText(slide.title, "Store promotion")}
              className={`absolute inset-0 h-full w-full object-contain ${getSliderImageFocusClass(slide.imageFocus)}`}
            />
          ) : null}
          <div className={`relative z-10 ${imageSrc ? "p-4 sm:p-8" : ""} flex flex-col h-full justify-center space-y-5 2xl:space-y-7`}>
            <div className="space-y-4 2xl:space-y-5">
              {titleText ? (
                <h1 className="max-w-2xl text-5xl font-black leading-[1.05] tracking-tight text-[#071a3f] dark:text-white 2xl:text-6xl">
                  {titleText}
                </h1>
              ) : null}
              {toText(slide.description) ? (
                <p className="max-w-lg text-base font-medium leading-7 text-[#4e6387] dark:text-slate-300 2xl:text-lg 2xl:leading-8">
                  {slide.description}
                </p>
              ) : null}
            </div>
          {ctaLabel ? (
            <div className="flex flex-col gap-3 sm:flex-row">
              {ctaIsExternal ? (
                <a
                  href={ctaLink}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-14 items-center justify-center gap-3 whitespace-nowrap rounded-full bg-[var(--tp-primary)] px-8 text-base font-black text-white shadow-[0_16px_30px_rgba(3,76,133,0.2)] transition hover:-translate-y-0.5 hover:bg-[#023f70]"
                >
                  {ctaLabel}
                  <ArrowRight className="h-5 w-5" />
                </a>
              ) : (
                <Link
                  to={ctaLink}
                  className="inline-flex h-14 items-center justify-center gap-3 whitespace-nowrap rounded-full bg-[var(--tp-primary)] px-8 text-base font-black text-white shadow-[0_16px_30px_rgba(3,76,133,0.2)] transition hover:-translate-y-0.5 hover:bg-[#023f70]"
                >
                  {ctaLabel}
                  <ArrowRight className="h-5 w-5" />
                </Link>
              )}
              {!imageSrc ? (
                <Link
                  to="/categories"
                  className="inline-flex h-14 items-center justify-center gap-3 whitespace-nowrap rounded-full border-2 border-[var(--tp-primary)] bg-white/60 px-8 text-base font-black text-[var(--tp-primary)] transition hover:-translate-y-0.5 hover:bg-white dark:bg-slate-950/60 dark:text-sky-300"
                >
                  <Grid3X3 className="h-5 w-5" />
                  {isIndo ? "Jelajahi Kategori" : "Explore Categories"}
                </Link>
              ) : null}
            </div>
          ) : null}
          {showDots ? (
            <div className="absolute bottom-2 left-1/2 -translate-x-1/2 sm:bottom-8 sm:left-8 sm:translate-x-0 z-20 flex gap-1.5 sm:gap-2">
              {slides.map((_, index) => (
                <button
                  key={`main-slider-dot-${index}`}
                  type="button"
                  onClick={() => setActiveSlide(index)}
                  aria-label={`Show slider ${index + 1}`}
                  className={`h-2 sm:h-3 rounded-full transition-all ${
                    index === slideIndex ? "w-6 sm:w-8 bg-[var(--tp-accent)]" : "w-2 sm:w-3 bg-slate-300 sm:bg-[#adc6df]"
                  }`}
                />
              ))}
            </div>
          ) : null}
          </div>
        </div>

        {!imageSrc ? (
          <HeroVisual products={products} />
        ) : null}
        {showCouponBox ? (
          <div className="hidden lg:block h-full">
            <CompactHeroCouponCard
              discountCouponBox={discountCouponBox}
              couponList={couponList}
              isLoading={couponsLoading}
              couponError={couponError}
              copiedCode={copiedCode}
              onCopy={onCopyCoupon}
            />
          </div>
        ) : null}
      </div>
    </section>
  );
}

const normalizeComparisonText = (str) =>
  String(str || "")
    .toLowerCase()
    .replace(/[.,:;!?()[\]{}"'`]/g, "")
    .replace(/\s+/g, " ")
    .trim();

const FEATURE_PROMO_BILINGUAL_MAP = {
  eyebrow: {
    id: "KOMITMEN VISI MISI",
    en: "VISION-MISSION COMMITMENTS",
    aliases: [
      "komitmen visi misi",
      "vision-mission commitments",
      "vision mission commitments",
      "komitmen visi & misi",
      "visi & misi",
      "vision & mission",
      "visi misi",
      "vision mission",
    ],
  },
  title: {
    id: "Pusat Inovasi & Edupreneurship Media Belajar Digital",
    en: "Center for Digital Learning & Edupreneurship Innovation",
    aliases: [
      "built for meaningful digital learning impact",
      "dibangun untuk dampak pembelajaran digital",
      "pusat inovasi & edupreneurship media belajar digital",
      "center for digital learning & edupreneurship innovation",
      "pusat inovasi dan edupreneurship media belajar digital",
      "pusat inovasi & edupreneurship",
      "center for digital learning",
    ],
  },
  description: {
    id: "Solusi media pembelajaran interaktif yang berkualitas tinggi, aplikatif, dan berdaya saing.",
    en: "High-quality, practical, and competitive digital learning solutions.",
    aliases: [
      "a practical snapshot of tp preneurs' vision and mission: create, improve, grow, and make learning easier to access",
      "a practical snapshot of tp preneurs' vision and mission",
      "a practical snapshot of tp preneurs",
      "ringkasan praktis visi dan misi: berkreasi, meningkatkan kualitas, bertumbuh, dan mempermudah akses belajar",
      "ringkasan praktis visi dan misi",
      "solusi media pembelajaran interaktif yang berkualitas tinggi, aplikatif, dan berdaya saing",
      "solusi media pembelajaran interaktif yang berkualitas, aplikatif, dan berdaya saing",
      "high-quality, practical, and competitive digital learning solutions",
    ],
  },
  item1Title: {
    id: "Ruang Kolaborasi Cipta Karya",
    en: "Collaborative Creation Space",
    aliases: [
      "ruang kolaborasi cipta karya",
      "collaborative creation space",
      "collaborative creation",
      "kolaborasi cipta karya",
      "learning media innovation",
      "inovasi media pembelajaran",
      "free shipping from €500.00",
      "campus verified works",
    ],
  },
  item1Text: {
    id: "Wadah mahasiswa mewujudkan ide kreatif menjadi produk edukasi nyata.",
    en: "Turning creative student ideas into tangible educational products.",
    aliases: [
      "wadah mahasiswa mewujudkan ide kreatif menjadi produk edukasi nyata",
      "turning creative student ideas into tangible educational products",
      "digital learning solutions shaped for quality, usefulness, and real classroom impact",
      "solusi media pembelajaran interaktif untuk kualitas pembelajaran nyata",
      "providing a platform for students to develop creative ideas into tangible educational products",
      "menyediakan wadah bagi mahasiswa untuk mengembangkan ide kreatif menjadi produk pembelajaran yang nyata dan aplikatif",
      "free shipping from €500.00",
      "free shipping",
    ],
  },
  item2Title: {
    id: "Mengutamakan Kualitas Edukasi",
    en: "Educational Quality First",
    aliases: [
      "mengutamakan kualitas edukasi",
      "educational quality first",
      "kualitas edukasi",
      "educational quality",
      "support 24/7 at anytime",
      "direct whatsapp support",
    ],
  },
  item2Text: {
    id: "Menjamin efektivitas belajar dengan pemanfaatan teknologi tepat sasaran.",
    en: "Prioritizing learning effectiveness with targeted educational technology.",
    aliases: [
      "menjamin efektivitas belajar dengan pemanfaatan teknologi tepat sasaran",
      "prioritizing learning effectiveness with targeted educational technology",
      "a student-powered space for turning creative ideas into practical education products",
      "wadah mahasiswa mengubah ide kreatif menjadi produk pendidikan praktis",
      "ensuring every product prioritizes learning effectiveness and targeted technology use",
      "memastikan setiap produk dirancang dengan mengutamakan efektivitas belajar dan pemanfaatan teknologi tepat sasaran",
      "support 24/7 at anytime",
      "support 24/7",
    ],
  },
  item3Title: {
    id: "Membangun Jiwa Edupreneurship",
    en: "Edupreneurial Spirit",
    aliases: [
      "membangun jiwa edupreneurship",
      "edupreneurial spirit",
      "edupreneur growth",
      "pertumbuhan edupreneur",
      "jiwa edupreneurship",
      "secure payment totally safe",
      "secure payment",
    ],
  },
  item3Text: {
    id: "Membimbing mahasiswa mengelola dan memasarkan karya secara profesional.",
    en: "Helping students package, manage, and market creations professionally.",
    aliases: [
      "membimbing mahasiswa mengelola dan memasarkan karya secara profesional",
      "helping students package, manage, and market creations professionally",
      "helping students package, manage, and market their work professionally",
      "helping students manage, package, and market their work professionally",
      "menumbuhkan pola pikir wirausaha agar mahasiswa mampu mengelola, mengemas, dan memasarkan karya secara profesional",
      "membantu mahasiswa mengemas, mengelola, dan memasarkan karya secara profesional",
      "secure payment totally safe",
      "secure payment",
    ],
  },
  item4Title: {
    id: "Menghadirkan Solusi Belajar",
    en: "Accessible Learning Solutions",
    aliases: [
      "menghadirkan solusi belajar",
      "accessible learning solutions",
      "learning solutions",
      "solusi belajar aksesibel",
      "solusi belajar",
      "latest offer upto 20% off",
      "exclusive student deals",
    ],
  },
  item4Text: {
    id: "Media belajar interaktif menjawab tantangan pendidikan masa kini.",
    en: "Accessible interactive media answering contemporary education challenges.",
    aliases: [
      "media belajar interaktif menjawab tantangan pendidikan masa kini",
      "akses media belajar interaktif menjawab tantangan pendidikan masa kini",
      "accessible interactive media answering contemporary education challenges",
      "interactive media designed to answer today's education challenges",
      "media interaktif dirancang untuk menjawab tantangan pendidikan masa kini",
      "providing accessible interactive media that answers contemporary education challenges",
      "memberikan akses mudah terhadap media belajar interaktif yang mampu menjawab tantangan pendidikan masa kini",
      "latest offer upto 20% off",
    ],
  },
};

const resolveBilingualFeaturePromo = (field, rawValue, isIndoParam) => {
  const targetLang = isIndoParam ? "id" : "en";
  const oppositeLang = isIndoParam ? "en" : "id";
  const mapping = FEATURE_PROMO_BILINGUAL_MAP[field];

  if (!mapping) return rawValue || "";

  const text = (rawValue || "").toString().trim();
  if (!text) return mapping[targetLang];

  const currentNorm = normalizeComparisonText(text);
  const targetNorm = normalizeComparisonText(mapping[targetLang]);
  const oppositeNorm = normalizeComparisonText(mapping[oppositeLang]);

  if (
    currentNorm === targetNorm ||
    currentNorm === oppositeNorm ||
    mapping.aliases?.some((alias) => {
      const aliasNorm = normalizeComparisonText(alias);
      return (
        currentNorm === aliasNorm ||
        currentNorm.includes(aliasNorm) ||
        aliasNorm.includes(currentNorm)
      );
    })
  ) {
    return mapping[targetLang];
  }

  return text;
};

function BenefitStrip({ isIndo, config }) {
  if (config && config.enabled === false) {
    return null;
  }

  const eyebrowText = resolveBilingualFeaturePromo("eyebrow", config?.eyebrow, isIndo);
  const visionTitle = resolveBilingualFeaturePromo("title", config?.title, isIndo);
  const visionDesc = resolveBilingualFeaturePromo("description", config?.description, isIndo);

  const item1Title = resolveBilingualFeaturePromo(
    "item1Title",
    config?.item1Title || config?.freeShippingText,
    isIndo
  );
  const item1Text = resolveBilingualFeaturePromo("item1Text", config?.item1Text, isIndo);

  const item2Title = resolveBilingualFeaturePromo(
    "item2Title",
    config?.item2Title || config?.supportText,
    isIndo
  );
  const item2Text = resolveBilingualFeaturePromo("item2Text", config?.item2Text, isIndo);

  const item3Title = resolveBilingualFeaturePromo(
    "item3Title",
    config?.item3Title || config?.securePaymentText,
    isIndo
  );
  const item3Text = resolveBilingualFeaturePromo("item3Text", config?.item3Text, isIndo);

  const item4Title = resolveBilingualFeaturePromo(
    "item4Title",
    config?.item4Title || config?.latestOfferText,
    isIndo
  );
  const item4Text = resolveBilingualFeaturePromo("item4Text", config?.item4Text, isIndo);

  const items = [
    { title: item1Title, text: item1Text, Icon: Handshake },
    { title: item2Title, text: item2Text, Icon: Lightbulb },
    { title: item3Title, text: item3Text, Icon: Rocket },
    { title: item4Title, text: item4Text, Icon: BookOpen },
  ];

  return (
    <section className="rounded-[28px] border border-[#dbe6f3] bg-white p-5 shadow-[0_16px_36px_rgba(3,76,133,0.06)] dark:border-slate-800 dark:bg-slate-900 sm:p-7">
      <div className="grid gap-6 lg:grid-cols-[1fr_1.35fr] lg:items-stretch">
        <div className="flex flex-col justify-between rounded-[22px] border border-[#034c85]/10 bg-gradient-to-br from-[#034c85]/[0.04] to-[#fe6f05]/[0.03] p-6 dark:border-slate-800 dark:from-slate-950 dark:to-slate-900 sm:p-7">
          <div>
            <div className="inline-flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-[#fe6f05]" />
              <p className="text-xs font-black uppercase tracking-[0.25em] text-[#fe6f05]">
                {eyebrowText}
              </p>
            </div>
            <h2 className="mt-3 text-2xl font-black leading-tight text-[#034c85] dark:text-white sm:text-3xl">
              {visionTitle}
            </h2>
            <p className="mt-3 text-sm font-medium leading-relaxed text-[#557099] dark:text-slate-300">
              {visionDesc}
            </p>
          </div>

          {config?.imageDataUrl ? (
            <div className="mt-5 overflow-hidden rounded-2xl border border-[#034c85]/15 shadow-md">
              <img
                src={resolveAssetUrl(config.imageDataUrl)}
                alt={visionTitle}
                className="h-44 w-full object-cover transition-transform duration-500 hover:scale-105 sm:h-52"
              />
            </div>
          ) : (
            <div className="mt-5 flex items-center gap-3.5 rounded-2xl border border-[#034c85]/10 bg-white/80 p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/60">
              <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-[#034c85] text-white shadow-[0_4px_12px_rgba(3,76,133,0.25)]">
                <Sparkles className="h-6 w-6 text-[#fe6f05]" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-[#034c85] dark:text-sky-300">
                  {isIndo ? "Pusat Inovasi Edukasi" : "Education Innovation Hub"}
                </p>
                <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                  {isIndo ? "Teknologi Pendidikan & Edupreneur" : "EdTech & Edupreneurial Network"}
                </p>
              </div>
            </div>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {items.map(({ title, text, Icon }, index) => (
            <article
              key={index}
              className="group relative flex flex-col justify-between rounded-[20px] border border-[#dbe6f3] bg-white p-5 transition duration-300 hover:-translate-y-1 hover:border-[#fe6f05] hover:shadow-[0_14px_30px_rgba(3,76,133,0.1)] dark:border-slate-800 dark:bg-slate-950 dark:hover:border-[#fe6f05]"
            >
              <div>
                <div className="flex items-center justify-between">
                  <div className="grid h-11 w-11 place-items-center rounded-xl bg-[#edf6ff] text-[#034c85] transition duration-300 group-hover:bg-[#034c85] group-hover:text-white dark:bg-slate-800 dark:text-sky-300">
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="text-xs font-black text-slate-400 transition duration-300 group-hover:text-[#fe6f05]">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                </div>
                <h3 className="mt-4 text-base font-black leading-snug text-[#071a3f] dark:text-white">
                  {title}
                </h3>
                <p className="mt-2 text-xs font-medium leading-relaxed text-[#557099] dark:text-slate-300">
                  {text}
                </p>
              </div>
              <div className="mt-4 pt-1">
                <span className="block h-1 w-7 rounded-full bg-[#fe6f05] transition-all duration-300 group-hover:w-14" />
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function SectionStatus({ icon: Icon, title, description, actionLabel, onAction }) {
  return (
    <div className="flex min-h-44 flex-col items-center justify-center rounded-[22px] border border-dashed border-[#cbdced] bg-white/70 px-6 py-8 text-center dark:border-slate-700 dark:bg-slate-900/70">
      <span className="grid h-12 w-12 place-items-center rounded-full bg-[#edf6ff] text-[var(--tp-primary)] dark:bg-slate-800 dark:text-sky-300">
        <Icon className="h-6 w-6" />
      </span>
      <h3 className="mt-4 text-base font-black text-[#071a3f] dark:text-white">{title}</h3>
      <p className="mt-2 max-w-lg text-sm font-medium leading-6 text-[#557099] dark:text-slate-300">
        {description}
      </p>
      {actionLabel && onAction ? (
        <button
          type="button"
          onClick={onAction}
          className="mt-4 rounded-full border border-[var(--tp-primary)] px-4 py-2 text-xs font-black text-[var(--tp-primary)] transition hover:bg-[var(--tp-primary)] hover:text-white dark:text-sky-300"
        >
          {actionLabel}
        </button>
      ) : null}
    </div>
  );
}

function CategoryCard({ category }) {
  return (
    <Link
      to={`/search?category=${encodeURIComponent(category.slug)}&page=1`}
      className="group min-h-[176px] rounded-[22px] border border-[#dbe6f3] bg-white p-4 text-center shadow-[0_12px_28px_rgba(3,76,133,0.07)] transition hover:-translate-y-1 hover:border-[var(--tp-primary)] dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="mx-auto grid h-24 w-full place-items-center rounded-[18px] bg-[#f7fbff] dark:bg-slate-800">
        {category.imageUrl ? (
          <img src={category.imageUrl} alt={category.name} loading="lazy" className="h-full w-full object-contain p-3" />
        ) : (
          <span className="text-6xl">{category.emoji}</span>
        )}
      </div>
      <h3 className="mt-4 line-clamp-2 text-sm font-black text-[var(--tp-primary)] dark:text-white">
        {category.name}
      </h3>
      <span className="mx-auto mt-3 grid h-9 w-9 place-items-center rounded-full border border-[var(--tp-accent)] text-sm text-[var(--tp-accent)] transition group-hover:border-[var(--tp-accent)] group-hover:bg-[var(--tp-accent)] group-hover:text-white">
        <ArrowRight className="h-4 w-4" />
      </span>
    </Link>
  );
}

function StarRating({ value }) {
  const rating = Math.max(0, Math.min(5, toNumber(value, 0)));
  return (
    <div className="flex items-center gap-0.5 text-[#ffad0d]">
      {Array.from({ length: 5 }).map((_, index) => (
        <Star
          key={index}
          className={`h-3.5 w-3.5 ${index < Math.round(rating) ? "fill-current" : "text-slate-300"}`}
        />
      ))}
    </div>
  );
}

function ProductCard({ product, compact = false, showDiscount = false }) {
  const { add, isLoading } = useCart();
  const { t, i18n } = useTranslation();
  const isIndo = i18n.language === 'id' || i18n.language === 'id-ID';
  const wishlist = useStorefrontWishlist();
  const [isAdding, setIsAdding] = useState(false);
  const [variantOpen, setVariantOpen] = useState(false);
  const timerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);
  const imageSrc = useMemo(() => {
    const raw = resolveProductImageUrl(product) || product?.imageUrl || product?.imagePaths?.[0] || "";
    return raw ? resolveAssetUrl(raw) : "";
  }, [product]);
  const discount = calcDiscount(product);
  const hasVariants = productHasVariantSelections(product?.variations);
  const stockValue = Number(product?.stock);
  const isOutOfStock = Number.isFinite(stockValue) && stockValue <= 0;
  const purchaseState = product?.purchaseState || null;
  const isPurchasable =
    typeof purchaseState?.isPurchasable === "boolean"
      ? purchaseState.isPurchasable
      : !isOutOfStock;

  const handleAdd = (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (hasVariants) {
      setVariantOpen(true);
      return;
    }
    if (isLoading || isAdding || !isPurchasable) return;
    setIsAdding(true);
    add(product.id, 1, {
      productId: product.id,
      name: product.name,
      price: product.price,
      imageUrl: imageSrc || null,
      stock: product.stock ?? null,
    });
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setIsAdding(false), 700);
  };

  return (
    <article className="group relative flex h-full flex-col rounded-[18px] border border-[#dbe6f3] bg-white p-2.5 shadow-[0_12px_28px_rgba(3,76,133,0.07)] transition hover:-translate-y-1 hover:border-[var(--tp-primary)] dark:border-slate-800 dark:bg-slate-900 sm:p-3">
      {showDiscount && discount > 0 ? (
        <span className="absolute left-4 top-4 z-10 rounded-full bg-[var(--tp-accent)] px-3 py-1 text-xs font-black text-white">
          -{discount}%
        </span>
      ) : null}
      <button
        type="button"
        onClick={(e) => { e.preventDefault(); e.stopPropagation(); wishlist.toggle(product); }}
        aria-label={`Save ${product.name}`}
        className={`absolute right-4 top-4 z-10 grid h-10 w-10 place-items-center rounded-full shadow-[0_8px_20px_rgba(3,76,133,0.12)] transition ${
          wishlist.isWishlisted(product.id || product.slug)
            ? "bg-[var(--tp-accent)] text-white hover:bg-[#d95700]"
            : "bg-white text-[#557099] hover:text-[var(--tp-accent)] dark:bg-slate-950 dark:text-slate-300"
        }`}
      >
        <Heart className={`h-5 w-5 ${wishlist.isWishlisted(product.id || product.slug) ? "fill-current" : ""}`} />
      </button>
      <div className="relative flex h-44 w-full overflow-hidden rounded-[16px] bg-[#f7fbff] p-2 dark:bg-slate-800 sm:h-48 sm:p-3">
        <Link to={`/product/${product.routeSlug || product.slug || product.id}`} className="flex h-full w-full items-center justify-center">
          {imageSrc ? (
            <img
              src={imageSrc}
              alt={product.name}
              loading="lazy"
              onError={(event) => {
                event.currentTarget.src = PLACEHOLDER_IMAGE;
              }}
              className="block h-full w-full object-contain object-center transition duration-300 group-hover:opacity-95 text-[10px] text-slate-400 overflow-hidden break-words text-center leading-tight"
              style={{ objectFit: "contain", objectPosition: "center" }}
            />
          ) : (
            <span className="text-7xl drop-shadow-sm">{product.emoji || "🛒"}</span>
          )}
        </Link>
        {!compact ? (
          <>
            <Link
              to={`/product/${product.routeSlug || product.slug || product.id}`}
              aria-label={`View ${product.name}`}
              className="absolute bottom-3 left-3 z-10 grid h-11 w-11 place-items-center rounded-full border border-white/80 bg-white text-[var(--tp-primary)] shadow-[0_10px_20px_rgba(3,76,133,0.12)] transition hover:bg-[var(--tp-accent)] hover:text-white dark:border-sky-400/60 dark:bg-slate-950/90 dark:!text-sky-100 dark:shadow-[0_10px_24px_rgba(14,165,233,0.18)] dark:hover:border-[var(--tp-accent)] dark:hover:bg-[var(--tp-accent)] dark:hover:!text-white"
            >
              <Eye className="h-5 w-5" />
            </Link>
            <button
              type="button"
              onClick={handleAdd}
              disabled={isLoading || isAdding || !isPurchasable}
              aria-label={`Add ${product.name} to cart`}
              className="absolute bottom-3 right-3 z-10 grid h-11 w-11 place-items-center rounded-full bg-[var(--tp-primary)] text-white shadow-[0_10px_20px_rgba(3,76,133,0.2)] transition hover:bg-[var(--tp-accent)] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isAdding ? <BadgeCheck className="h-5 w-5" /> : <ShoppingCartPlus size={20} className="h-5 w-5 text-white" />}
            </button>
          </>
        ) : null}
      </div>
      <div className="mt-2.5 flex flex-1 flex-col justify-between space-y-2">
        <div className="space-y-2">
          <div className="flex items-start justify-between gap-3">
          <Link to={`/product/${product.routeSlug || product.slug || product.id}`} className="min-w-0">
            <h3 className="line-clamp-2 text-sm font-black leading-6 text-[#071a3f] transition group-hover:text-[var(--tp-primary)] dark:text-white">
              {product.name}
            </h3>
          </Link>
          {compact ? (
            <Link
              to={`/product/${product.routeSlug || product.slug || product.id}`}
              aria-label={`View ${product.name}`}
              className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-[#dbe6f3] bg-white text-[var(--tp-primary)] transition hover:border-[var(--tp-accent)] hover:bg-[var(--tp-accent)] hover:text-white dark:border-sky-400/60 dark:bg-slate-950/90 dark:!text-sky-100 dark:hover:border-[var(--tp-accent)] dark:hover:bg-[var(--tp-accent)] dark:hover:!text-white"
            >
              <Eye className="h-4 w-4" />
            </Link>
          ) : null}
        </div>
        {!compact && toNumber(product.reviewCount, 0) > 0 ? (
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#557099] dark:text-slate-300">
            <StarRating value={product.ratingAvg} />
            <span>{toNumber(product.ratingAvg, 0).toFixed(1)}</span>
            <span>({toNumber(product.reviewCount, 0)} {isIndo ? "ulasan" : "reviews"})</span>
          </div>
        ) : null}
        </div>
        <div className="flex flex-wrap items-baseline gap-3 pt-1">
          <span className="text-lg font-black text-[var(--tp-primary)] dark:text-sky-300">
            {formatCurrency(product.price)}
          </span>
          {product.originalPrice > product.price ? (
            <span className="text-sm font-semibold text-slate-400 line-through">
              {formatCurrency(product.originalPrice)}
            </span>
          ) : null}
        </div>
      </div>
      <VariantQuickAddModal
        open={variantOpen}
        onClose={() => setVariantOpen(false)}
        product={product}
        fallbackImageSrc={imageSrc}
      />
    </article>
  );
}

const NEWSLETTER_BILINGUAL_MAP = {
  productStatTitle: {
    id: "Karya Inovatif Mahasiswa & Edupreneur",
    en: "Innovative Student & Edupreneur Creations",
    aliases: [
      "karya inovatif mahasiswa & edupreneur",
      "innovative student & edupreneur creations",
      "trusted by thousands of happy customers",
      "dipercaya oleh ribuan pelanggan yang puas",
      "karya inovatif mahasiswa",
      "innovative student creations"
    ]
  },
  productStatSubtitle: {
    id: "Katalog Produk Asli & Terverifikasi",
    en: "Authentic & Verified Product Catalog",
    aliases: [
      "katalog produk asli & terverifikasi",
      "authentic & verified product catalog",
      "katalog produk terverifikasi",
      "verified product catalog",
      "120k+ reviews",
      "120rb+ ulasan"
    ]
  },
  title: {
    id: "Berlangganan Newsletter & Info Inovasi",
    en: "Subscribe to Newsletter & Innovation Updates",
    aliases: [
      "berlangganan newsletter & info inovasi",
      "subscribe to newsletter & innovation updates",
      "berlangganan newsletter kami",
      "subscribe to our newsletter",
      "berlangganan newsletter",
      "subscribe to newsletter"
    ]
  },
  subtitle: {
    id: "Dapatkan update katalog karya inovatif mahasiswa dan penawaran spesial.",
    en: "Get updates on student innovative creations catalog and special offers.",
    aliases: [
      "dapatkan update katalog karya inovatif mahasiswa dan penawaran spesial.",
      "get updates on student innovative creations catalog and special offers.",
      "dapatkan update katalog inovasi terbaru langsung ke email anda.",
      "get the latest innovation catalog updates delivered to your inbox.",
      "dapatkan update katalog inovasi terbaru.",
      "get the latest innovation catalog updates.",
      "dapatkan update katalog produk kreatif mahasiswa dan penawaran spesial.",
      "dapatkan penawaran, tips & pembaruan terbaru.",
      "get the latest offers, tips & updates."
    ]
  },
  buttonText: {
    id: "Berlangganan",
    en: "Subscribe",
    aliases: [
      "berlangganan",
      "subscribe",
      "berlangganan newsletter",
      "subscribe now"
    ]
  }
};

const resolveBilingualNewsletter = (field, rawValue, isIndoParam) => {
  const targetLang = isIndoParam ? "id" : "en";
  const oppositeLang = isIndoParam ? "en" : "id";
  const mapping = NEWSLETTER_BILINGUAL_MAP[field];

  if (!mapping) return rawValue || "";

  const text = (rawValue || "").toString().trim();
  if (!text) return mapping[targetLang];

  const current = text.toLowerCase();
  const canonicalTarget = mapping[targetLang].toLowerCase();
  const canonicalOpposite = mapping[oppositeLang].toLowerCase();

  if (
    current === canonicalTarget ||
    current === canonicalOpposite ||
    mapping.aliases?.some((alias) => current.includes(alias.toLowerCase()))
  ) {
    return mapping[targetLang];
  }

  return text || mapping[targetLang];
};

function PromoStrip({ isIndo, config }) {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [subscribed, setSubscribed] = useState(false);

  const { data: countData } = useQuery({
    queryKey: ["storefront", "products-total-count"],
    queryFn: () => fetchStoreProductsCount(),
    staleTime: 60_000,
    retry: 1,
  });

  const totalProducts =
    typeof countData === "number"
      ? countData
      : (countData?.count ?? countData?.meta?.total ?? 0);

  if (config?.enabled === false) {
    return null;
  }

  const handleSubscribe = async (e) => {
    e.preventDefault();
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      toast.error(isIndo ? "Silakan masukkan alamat email." : "Please enter an email address.");
      return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(cleanEmail)) {
      toast.error(isIndo ? "Format alamat email tidak valid." : "Invalid email address format.");
      return;
    }

    try {
      setSubmitting(true);
      const res = await subscribeNewsletter({
        email: cleanEmail,
        lang: isIndo ? "id" : "en",
        source: "storefront_footer",
      });
      if (res?.success) {
        toast.success(res.message || (isIndo ? "Berhasil berlangganan newsletter!" : "Successfully subscribed to newsletter!"));
        setSubscribed(true);
        setEmail("");
      } else {
        toast.error(res?.message || (isIndo ? "Gagal berlangganan. Silakan coba lagi." : "Failed to subscribe. Please try again."));
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || (isIndo ? "Terjadi kesalahan saat memproses langganan." : "An error occurred while subscribing."));
    } finally {
      setSubmitting(false);
    }
  };

  const productStatTitle = resolveBilingualNewsletter(
    "productStatTitle",
    config?.productStatTitle,
    isIndo
  );

  const productStatSubtitle = resolveBilingualNewsletter(
    "productStatSubtitle",
    config?.productStatSubtitle,
    isIndo
  );

  const newsletterTitle = resolveBilingualNewsletter(
    "title",
    config?.title,
    isIndo
  );

  const newsletterSubtitle = resolveBilingualNewsletter(
    "subtitle",
    config?.subtitle,
    isIndo
  );

  const buttonText = resolveBilingualNewsletter(
    "buttonText",
    config?.buttonText,
    isIndo
  );

  return (
    <section className="relative overflow-hidden rounded-[24px] border border-[#034c85]/15 bg-gradient-to-br from-white via-[#f0f6fc] to-[#e6f0fa] p-5 shadow-[0_12px_32px_rgba(3,76,133,0.08)] dark:border-[#034c85]/40 dark:from-slate-900 dark:via-slate-900/95 dark:to-slate-950 sm:rounded-[28px] sm:p-7 lg:p-8">
      {/* Subtle decorative glow */}
      <div className="pointer-events-none absolute -right-20 -top-20 h-48 w-48 rounded-full bg-[#fe6f05]/10 blur-3xl dark:bg-[#fe6f05]/5" />
      <div className="pointer-events-none absolute -bottom-20 -left-20 h-48 w-48 rounded-full bg-[#034c85]/10 blur-3xl dark:bg-[#034c85]/20" />

      <div className="relative grid grid-cols-1 items-center gap-6 lg:grid-cols-12 lg:gap-8">
        {/* Left Side: Real Product Count & Authentic TP Preneurs Showcase */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-5 lg:col-span-6 xl:col-span-7 lg:border-r lg:border-[#034c85]/15 lg:pr-8 dark:lg:border-slate-800">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-[#034c85] text-[#fe6f05] shadow-lg shadow-[#034c85]/25">
            <ShoppingBag className="h-8 w-8" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#fe6f05]/15 px-3 py-1 text-xs font-black uppercase tracking-wider text-[#fe6f05]">
                <Sparkles className="h-3 w-3" />
                {totalProducts > 0
                  ? `${totalProducts} ${isIndo ? "Produk Aktif" : "Active Products"}`
                  : isIndo
                    ? "Katalog TP Preneurs"
                    : "TP Preneurs Catalog"}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#034c85]/10 px-2.5 py-1 text-xs font-bold text-[#034c85] dark:bg-white/10 dark:text-blue-200">
                <CheckCircle2 className="h-3 w-3 text-emerald-500" />
                {isIndo ? "Terverifikasi" : "Verified"}
              </span>
            </div>
            <h3 className="mt-2 text-lg font-black tracking-tight text-[#034c85] dark:text-white sm:text-xl">
              {productStatTitle}
            </h3>
            <p className="mt-1 text-xs font-semibold text-slate-600 dark:text-slate-300 sm:text-sm">
              {productStatSubtitle}
            </p>
          </div>
        </div>

        {/* Right Side: Functional Newsletter Form */}
        <div className="lg:col-span-6 xl:col-span-5">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Mail className="h-5 w-5 text-[#fe6f05]" />
              <h3 className="text-lg font-black text-[#034c85] dark:text-white sm:text-xl">
                {newsletterTitle}
              </h3>
            </div>
            <p className="mt-1 text-xs font-medium text-slate-600 dark:text-slate-300 sm:text-sm">
              {newsletterSubtitle}
            </p>

            <form onSubmit={handleSubscribe} className="mt-3.5 flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="relative min-w-0 flex-1">
                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400">
                  <Mail className="h-4 w-4" />
                </div>
                <input
                  type="email"
                  value={email}
                  disabled={submitting}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={isIndo ? "Masukkan alamat email Anda" : "Enter your email address"}
                  className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-4 text-xs font-semibold text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#034c85] focus:ring-2 focus:ring-[#034c85]/20 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:border-[#fe6f05] sm:text-sm"
                  required
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#fe6f05] px-5 text-xs font-extrabold text-white shadow-md shadow-[#fe6f05]/30 transition hover:bg-[#e06002] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-70 sm:text-sm"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>{isIndo ? "Memproses..." : "Subscribing..."}</span>
                  </>
                ) : (
                  <>
                    <span>{buttonText}</span>
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>

            {subscribed && (
              <p className="mt-2 flex items-center gap-1.5 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                {isIndo
                  ? "Terima kasih telah bergabung dengan newsletter kami!"
                  : "Thank you for subscribing to our newsletter!"}
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

export default function TPPreneurHomePage() {
  const { t, i18n } = useTranslation();
  const isIndo = i18n.language === 'id' || i18n.language === 'id-ID' || i18n.language?.startsWith("id") || (typeof window !== "undefined" && localStorage.getItem("store_language") === "Indonesia");
  const currentLang = isIndo ? "id" : "en";
  const [copiedCode, setCopiedCode] = useState("");
  const [popularCategory, setPopularCategory] = useState("all");
  const [popularSort, setPopularSort] = useState("");
  const popularCarouselRef = useRef(null);
  const [canScrollPopularLeft, setCanScrollPopularLeft] = useState(false);
  const [canScrollPopularRight, setCanScrollPopularRight] = useState(true);

  const checkPopularScroll = () => {
    const el = popularCarouselRef.current;
    if (!el) return;
    setCanScrollPopularLeft(el.scrollLeft > 10);
    setCanScrollPopularRight(el.scrollLeft < el.scrollWidth - el.clientWidth - 10);
  };

  const scrollPopularLeft = () => {
    if (!popularCarouselRef.current) return;
    const scrollAmount = popularCarouselRef.current.clientWidth;
    popularCarouselRef.current.scrollBy({
      left: -scrollAmount,
      behavior: "smooth",
    });
  };

  const scrollPopularRight = () => {
    if (!popularCarouselRef.current) return;
    const scrollAmount = popularCarouselRef.current.clientWidth;
    popularCarouselRef.current.scrollBy({
      left: scrollAmount,
      behavior: "smooth",
    });
  };

  const discountedSliderRef = useRef(null);
  const [canScrollDiscountedLeft, setCanScrollDiscountedLeft] = useState(false);
  const [canScrollDiscountedRight, setCanScrollDiscountedRight] = useState(true);

  const checkDiscountedScroll = () => {
    const el = discountedSliderRef.current;
    if (!el) return;
    setCanScrollDiscountedLeft(el.scrollLeft > 10);
    setCanScrollDiscountedRight(el.scrollLeft < el.scrollWidth - el.clientWidth - 10);
  };

  const scrollDiscountedLeft = () => {
    if (!discountedSliderRef.current) return;
    const scrollAmount = discountedSliderRef.current.clientWidth;
    discountedSliderRef.current.scrollBy({
      left: -scrollAmount,
      behavior: "smooth",
    });
  };

  const scrollDiscountedRight = () => {
    if (!discountedSliderRef.current) return;
    const scrollAmount = discountedSliderRef.current.clientWidth;
    discountedSliderRef.current.scrollBy({
      left: scrollAmount,
      behavior: "smooth",
    });
  };
  const { data: homeCustomizationData } = useQuery({
    queryKey: ["store-customization", "home-page", currentLang],
    queryFn: () => getStoreCustomization({ lang: currentLang, include: "home" }),
    staleTime: 15_000,
    retry: 1,
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
    placeholderData: () => {
      if (typeof window === "undefined") return undefined;
      try {
        const raw = window.localStorage.getItem(`tp_home_customization_home_page_${currentLang}`);
        return raw ? JSON.parse(raw) : undefined;
      } catch {
        return undefined;
      }
    },
  });

  useEffect(() => {
    if (homeCustomizationData && typeof window !== "undefined") {
      try {
        window.localStorage.setItem(
          `tp_home_customization_home_page_${currentLang}`,
          JSON.stringify(homeCustomizationData)
        );
      } catch {}
    }
  }, [homeCustomizationData, currentLang]);

  const homeConfig =
    homeCustomizationData?.customization?.home ||
    homeCustomizationData?.data?.customization?.home ||
    {};
  const featuredCategoriesConfig = useMemo(() => {
    const source = homeConfig?.featuredCategories || {};
    const rawButtonLink = toText(source.buttonLink);
    return {
      enabled: toBool(source.enabled, true),
      title: toText(source.title, "Shop by Category"),
      description: toText(
        source.description,
        "Explore the categories currently available in our marketplace."
      ),
      limit: toLimit(source.productsLimit, 8, 12),
      buttonName: toText(source.buttonName, "View all categories"),
      buttonLink: normalizeLink(
        rawButtonLink === "/shop" || !rawButtonLink ? "/categories" : rawButtonLink,
        "/categories"
      ),
      sort: normalizeFeaturedCategoriesSort(source.source),
    };
  }, [homeConfig]);
  const {
    data: categoriesData,
    isLoading: categoriesLoading,
    error: categoriesError,
    refetch: refetchCategories,
  } = useCategories({ parentsOnly: true, sort: featuredCategoriesConfig.sort });
  const popularProductsConfig = useMemo(() => {
    const source = homeConfig?.popularProducts || {};
    const filterBy = toText(source.filterBy, "All Categories");
    const sort = normalizePopularProductsSort(source.source, source.sortBy);
    return {
      enabled: toBool(source.enabled, true),
      title: toText(source.title, "Popular Products").replace(" for Daily Shopping", ""),
      description: toText(
        source.description,
        "Discover products customers are exploring across the marketplace."
      ),
      limit: toLimit(source.productsLimit, 10, 20),
      buttonName: toText(source.buttonName, "View all"),
      buttonLink: normalizeLink(source.buttonLink, "/shop"),
      sort,
      discounted: isDiscountedPopularFilter(filterBy),
    };
  }, [homeConfig]);
  const latestDiscountedProductsConfig = useMemo(() => {
    const source =
      homeConfig?.latestDiscountedProducts && typeof homeConfig.latestDiscountedProducts === "object"
        ? homeConfig.latestDiscountedProducts
        : {};
    return {
      enabled: toBool(source.enabled, true),
      title: toText(source.title, "Latest Discounted Products"),
      description: toText(
        source.description,
        "See our latest discounted products below. Choose your daily needs from here and get a special discount."
      ),
      limit: toLimit(source.productsLimit, 10, 20),
    };
  }, [homeConfig]);
  const effectivePopularSort = popularSort || popularProductsConfig.sort;
  const {
    data: popularData,
    isLoading: popularLoading,
    isFetching: popularFetching,
    error: popularError,
    refetch: refetchPopular,
  } = useProducts({
    page: 1,
    limit: popularProductsConfig.limit,
    category: popularCategory === "all" ? undefined : popularCategory,
    sort: effectivePopularSort,
    discounted: popularProductsConfig.discounted,
  });
  const { data: discountedData, isLoading: discountedLoading } = useProducts({
    page: 1,
    limit: latestDiscountedProductsConfig.limit || 10,
    discounted: true,
    sort: "featured",
  });
  const {
    data: couponData,
    isLoading: couponsLoading,
    error: couponError,
  } = useQuery({
    queryKey: ["storefront", "home-page-coupons"],
    queryFn: () => fetchStoreCoupons(),
    staleTime: 15_000,
    refetchOnWindowFocus: true,
    retry: 1,
  });

  const mainSlider = useMemo(() => normalizeMainSlider(homeConfig), [homeConfig]);
  const discountCouponBox = useMemo(
    () => normalizeDiscountCouponBox(homeConfig),
    [homeConfig]
  );
  const promotionBannerConfig = useMemo(() => {
    const source =
      homeConfig?.promotionBanner && typeof homeConfig.promotionBanner === "object"
        ? homeConfig.promotionBanner
        : {};
    return {
      enabled: toBool(source.enabled, true),
      title: toText(
        source.title,
        isIndo
          ? "Karya Inovatif Mahasiswa & Edupreneur"
          : "Innovative Student & Edupreneur Creations"
      ),
      subTitle: toText(
        source.subtitle || source.subTitle,
        isIndo ? "Koleksi Eksklusif TP Preneurs" : "TP Preneurs Exclusive Collection"
      ),
      description: toText(
        source.description,
        isIndo
          ? "Dukung karya technopreneur muda dengan produk kreatif dan solusi terbaik."
          : "Empower young technopreneurs with curated creative and learning products."
      ),
      buttonName: toText(
        source.buttonName,
        isIndo ? "Jelajahi Produk" : "Explore Products"
      ),
      buttonLink: normalizeLink(source.buttonLink, "/shop"),
      imageDataUrl: toText(source.imageDataUrl),
      displayOn: toText(source.displayOn, "Desktop & Mobile"),
    };
  }, [homeConfig, isIndo]);

  const QUICK_DELIVERY_BILINGUAL_MAP = {
    subTitle: {
      id: "PRODUK DIGITAL & INOVASI",
      en: "DIGITAL & INNOVATION PRODUCTS",
      aliases: [
        "produk digital & inovasi",
        "digital & innovation products",
        "karya digital & inovasi",
        "organic products and food",
        "fast and reliable delivery to your doorstep."
      ]
    },
    title: {
      id: "Belanja Online dengan Mudah",
      en: "Shop Online with Ease",
      aliases: [
        "belanja online dengan mudah",
        "shop online with ease",
        "belanja produk inovasi tp preneurs",
        "quick delivery to your home",
        "quick delivery",
        "100% natural quality organic product"
      ]
    },
    description: {
      id: "Akses langsung produk digital, media belajar interaktif, dan karya riset mahasiswa.",
      en: "Instant access to curated student digital creations, learning media, and research tools.",
      aliases: [
        "akses langsung produk digital, media belajar interaktif, dan karya riset mahasiswa.",
        "instant access to curated student digital creations, learning media, and research tools.",
        "instant access to curated student digital creations, interactive media, and research tools.",
        "same-day delivery in select cities with real-time tracking.",
        "choose your daily necessary product from our kachabazar shop and get some special offers. see our latest discounted products from here and get a special discount."
      ]
    },
    buttonName: {
      id: "Mulai Belanja",
      en: "Start Shopping",
      aliases: [
        "mulai belanja",
        "start shopping",
        "download app",
        "buy now",
        "learn more",
        "jelajahi produk"
      ]
    },
  };

  const resolveBilingualQuickDelivery = (field, rawValue, isIndoParam) => {
    const text = toText(rawValue);
    const targetLang = isIndoParam ? "id" : "en";
    const oppositeLang = isIndoParam ? "en" : "id";
    const mapping = QUICK_DELIVERY_BILINGUAL_MAP[field];

    if (!text) {
      return mapping ? mapping[targetLang] : text;
    }

    const current = text.trim().toLowerCase();

    if (
      current.includes("quick delivery to your home") ||
      current.includes("organic products and food") ||
      current.includes("choose your daily necessary product") ||
      current.includes("download app") ||
      current.includes("fast and reliable delivery")
    ) {
      return mapping ? mapping[targetLang] : text;
    }

    if (field === "description") {
      if (
        current.includes("instant access") ||
        current.includes("student digital creations") ||
        current.includes("curated student") ||
        current.includes("learning media") ||
        current.includes("interactive media") ||
        current.includes("akses langsung") ||
        current.includes("media belajar") ||
        current.includes("karya riset")
      ) {
        return mapping ? mapping[targetLang] : text;
      }
    }

    if (field === "title") {
      if (
        current.includes("shop online") ||
        current.includes("belanja online") ||
        current.includes("belanja produk inovasi") ||
        current.includes("quick delivery")
      ) {
        return mapping ? mapping[targetLang] : text;
      }
    }

    if (field === "subTitle") {
      if (
        current.includes("digital & innovation") ||
        current.includes("produk digital") ||
        current.includes("karya digital") ||
        current.includes("organic products")
      ) {
        return mapping ? mapping[targetLang] : text;
      }
    }

    if (field === "buttonName") {
      if (
        current.includes("start shopping") ||
        current.includes("mulai belanja") ||
        current.includes("download app") ||
        current.includes("buy now") ||
        current.includes("learn more") ||
        current.includes("jelajahi produk") ||
        current.includes("shop now")
      ) {
        return mapping ? mapping[targetLang] : text;
      }
    }

    if (mapping) {
      const canonicalOpposite = mapping[oppositeLang].toLowerCase();
      const canonicalTarget = mapping[targetLang].toLowerCase();
      const isAlias = Array.isArray(mapping.aliases) && mapping.aliases.some((alias) => alias.toLowerCase() === current);

      if (current === canonicalOpposite || current === canonicalTarget || isAlias) {
        return mapping[targetLang];
      }
    }

    return text;
  };

  const quickDeliveryConfig = useMemo(() => {
    const source =
      homeConfig?.quickDelivery && typeof homeConfig.quickDelivery === "object"
        ? homeConfig.quickDelivery
        : {};
    return {
      enabled: toBool(source.enabled, true),
      title: resolveBilingualQuickDelivery(
        "title",
        source.title,
        isIndo
      ),
      subTitle: resolveBilingualQuickDelivery(
        "subTitle",
        source.subTitle || source.subtitle,
        isIndo
      ),
      description: resolveBilingualQuickDelivery(
        "description",
        source.description,
        isIndo
      ),
      buttonName: resolveBilingualQuickDelivery(
        "buttonName",
        source.buttonName,
        isIndo
      ),
      buttonLink: normalizeLink(source.buttonLink, "/shop"),
      imageDataUrl: toText(source.imageDataUrl),
      displayOn: toText(source.displayOn, "Desktop & Mobile"),
      status: toText(source.status, "ready"),
    };
  }, [homeConfig, isIndo]);

  const featurePromoConfig = useMemo(() => {
    const source =
      homeConfig?.featurePromoSection && typeof homeConfig.featurePromoSection === "object"
        ? homeConfig.featurePromoSection
        : {};
    return {
      enabled: toBool(source.enabled, true),
      eyebrow: toText(source.eyebrow),
      title: toText(source.title),
      description: toText(source.description),
      imageDataUrl: toText(source.imageDataUrl),
      item1Title: toText(source.item1Title || source.freeShippingText),
      item1Text: toText(source.item1Text),
      item2Title: toText(source.item2Title || source.supportText),
      item2Text: toText(source.item2Text),
      item3Title: toText(source.item3Title || source.securePaymentText),
      item3Text: toText(source.item3Text),
      item4Title: toText(source.item4Title || source.latestOfferText),
      item4Text: toText(source.item4Text),
    };
  }, [homeConfig]);

  const categories = useMemo(() => {
    const source = extractList(categoriesData);
    return source
      .slice(0, featuredCategoriesConfig.limit)
      .map((category, index) => normalizeCategory(category, index));
  }, [categoriesData, featuredCategoriesConfig.limit]);

  const popularProductsLimit = popularProductsConfig.limit || 10;
  const popularProducts = useMemo(() => {
    const source = extractList(popularData);
    return source
      .slice(0, popularProductsLimit)
      .map((product, index) => normalizeProduct(product, index));
  }, [popularData, popularProductsLimit]);

  useEffect(() => {
    checkPopularScroll();
  }, [popularProducts]);

  useEffect(() => {
    if (popularCategory === "all" || categoriesLoading || categories.length === 0) return;
    if (!categories.some((category) => category.slug === popularCategory)) {
      setPopularCategory("all");
    }
  }, [categories, popularCategory, categoriesLoading]);

  const displayFeaturedTitle = isIndo && featuredCategoriesConfig.title === "Featured Categories" ? "Kategori Unggulan" : (isIndo && featuredCategoriesConfig.title === "Shop by Category" ? "Belanja berdasarkan Kategori" : featuredCategoriesConfig.title);
  const rawFeaturedDescNorm = featuredCategoriesConfig.description.trim().toLowerCase();
  const isDefaultFeaturedDesc =
    !rawFeaturedDescNorm ||
    rawFeaturedDescNorm === "choose your necessary products from this feature categories." ||
    rawFeaturedDescNorm === "choose your favorite products from these featured categories." ||
    rawFeaturedDescNorm === "explore the categories currently available in our marketplace.";
  const displayFeaturedDesc = isDefaultFeaturedDesc
    ? isIndo
      ? "Pilih produk kebutuhan Anda dari kategori unggulan ini."
      : "Choose your favorite products from these featured categories."
    : featuredCategoriesConfig.description;
  const displayFeaturedBtn = isIndo && featuredCategoriesConfig.buttonName === "View all categories" ? "Lihat semua kategori" : featuredCategoriesConfig.buttonName;
  
  const displayPopularTitle = isIndo && popularProductsConfig.title === "Popular Products" ? "Produk Populer" : popularProductsConfig.title;
  const displayPopularBtn = isIndo && popularProductsConfig.buttonName === "View all" ? "Lihat semua" : popularProductsConfig.buttonName;

  const legacyPopularDescTemplates = [
    "See all our popular products in this week. You can choose your daily needs products from this list and get some special offer with free shipping.",
    "See all our popular products in this week.",
    "Discover products customers are exploring across the marketplace."
  ];
  const isDefaultPopularDesc = !popularProductsConfig.description ||
    legacyPopularDescTemplates.includes(popularProductsConfig.description.trim());

  const displayPopularDesc = isDefaultPopularDesc
    ? (isIndo ? "Koleksi produk terpopuler pilihan edupreneur kampus." : "Discover top products from campus edupreneurs.")
    : popularProductsConfig.description;

  const featuredHeading = useMemo(
    () => splitHeadingAccent(displayFeaturedTitle, isIndo ? "Kategori Unggulan" : "Shop by Category"),
    [displayFeaturedTitle, isIndo]
  );
  const popularViewAllHref = useMemo(() => {
    const configuredLink = popularProductsConfig.buttonLink;
    if (configuredLink !== "/shop") return configuredLink;
    const params = new URLSearchParams();
    if (popularCategory !== "all") params.set("category", popularCategory);
    if (effectivePopularSort !== "featured") params.set("sort", effectivePopularSort);
    if (popularProductsConfig.discounted) params.set("discounted", "true");
    const query = params.toString();
    return query ? `/shop?${query}` : "/shop";
  }, [effectivePopularSort, popularCategory, popularProductsConfig.buttonLink, popularProductsConfig.discounted]);

  const discountedProductsLimit = latestDiscountedProductsConfig.limit || 10;
  const discountedProducts = useMemo(() => {
    const source = extractList(discountedData);
    return source
      .map((product, index) => normalizeProduct(product, index))
      .filter((product) => calcDiscount(product) > 0)
      .slice(0, discountedProductsLimit);
  }, [discountedData, discountedProductsLimit]);

  useEffect(() => {
    checkDiscountedScroll();
  }, [discountedProducts]);

  const displayDiscountedTitle = isIndo
    ? (latestDiscountedProductsConfig.title === "Latest Discounted Products"
        ? "Produk Diskon Terbaru"
        : latestDiscountedProductsConfig.title)
    : latestDiscountedProductsConfig.title;

  const legacyDiscountedDescTemplates = [
    "See all our latest discounted products in this week. You can choose your daily needs products from this list and get some special offer with free shipping.",
    "See Our latest discounted products below. Choose your daily needs from here and get a special discount with free shipping.",
    "See our latest discounted products from here and get a special discount.",
    "See our latest discounted products in this week."
  ];
  const isDefaultDiscountedDesc = !latestDiscountedProductsConfig.description ||
    legacyDiscountedDescTemplates.includes(latestDiscountedProductsConfig.description.trim());

  const displayDiscountedDesc = isDefaultDiscountedDesc
    ? (isIndo ? "Pilihan produk diskon dan penawaran terbaik dari edupreneur kampus." : "Top discounted products and best offers from campus edupreneurs.")
    : latestDiscountedProductsConfig.description;

  const couponList = useMemo(() => {
    const apiCoupons = extractList(couponData).map((coupon) =>
      normalizeCouponForPanel(coupon, isIndo)
    );
    if (apiCoupons.length === 0) return [];

    const selectedCodes = discountCouponBox.activeCouponCodes || [];
    if (!selectedCodes.length) {
      return apiCoupons.slice(0, 5);
    }

    const couponByCode = new Map(apiCoupons.map((coupon) => [coupon.code, coupon]));
    const matchedConfigured = selectedCodes
      .map((code) => couponByCode.get(toText(code).toUpperCase()))
      .filter(Boolean);

    // Never display dead/fake placeholder codes (e.g. legacy SUMMER26/WINTER25) when real active DB coupons exist.
    return matchedConfigured.length > 0
      ? matchedConfigured
      : apiCoupons.slice(0, 5);
  }, [couponData, discountCouponBox.activeCouponCodes, isIndo]);

  const copyCouponCode = async (code) => {
    const normalizedCode = toText(code).toUpperCase();
    if (!normalizedCode) return;
    try {
      await navigator.clipboard?.writeText(normalizedCode);
    } catch {
      // Clipboard permission can be unavailable; the visual feedback still confirms the click.
    }
    setCopiedCode(normalizedCode);
    toast.success(
      isIndo
        ? `Kode kupon ${normalizedCode} disalin! Gunakan di halaman Checkout.`
        : `Coupon ${normalizedCode} copied! Apply it at Checkout.`
    );
    setTimeout(() => setCopiedCode(""), 3000);
  };

  return (
    <div className="w-full space-y-5 bg-[#f7fbff] pb-8 text-[#071a3f] dark:bg-slate-950 sm:space-y-6 sm:pb-0">
      {/* MOBILE QUICK ACCESS MENU */}
      <div className="relative lg:hidden mx-4 mb-2">
        <div className="flex overflow-x-auto no-scrollbar gap-2 snap-x pb-2 pr-6">
          <Link to="/categories" className="shrink-0 w-[76px] snap-start flex flex-col items-center justify-center gap-2 rounded-[20px] bg-white p-2.5 shadow-[0_4px_16px_rgba(3,76,133,0.06)] border border-[#e8f0f8] dark:border-slate-800 dark:bg-slate-900 transition hover:shadow-md">
            <div className="h-10 w-10 rounded-full bg-[var(--tp-accent)] flex items-center justify-center shadow-inner">
              <Globe2 className="h-5 w-5 text-white" />
            </div>
            <span className="text-[10px] sm:text-[11px] font-bold text-[#071a3f] dark:text-slate-200">{isIndo ? "Kategori" : "Categories"}</span>
          </Link>
          <Link to="/offers" className="shrink-0 w-[76px] snap-start flex flex-col items-center justify-center gap-2 rounded-[20px] bg-white p-2.5 shadow-[0_4px_16px_rgba(3,76,133,0.06)] border border-[#e8f0f8] dark:border-slate-800 dark:bg-slate-900 transition hover:shadow-md">
            <div className="h-10 w-10 rounded-full bg-[var(--tp-accent)] flex items-center justify-center shadow-inner">
              <Ticket className="h-5 w-5 text-white" />
            </div>
            <span className="text-[10px] sm:text-[11px] font-bold text-[#071a3f] dark:text-slate-200">{isIndo ? "Kupon" : "Coupons"}</span>
          </Link>
          <Link to="/shop" className="shrink-0 w-[76px] snap-start flex flex-col items-center justify-center gap-2 rounded-[20px] bg-white p-2.5 shadow-[0_4px_16px_rgba(3,76,133,0.06)] border border-[#e8f0f8] dark:border-slate-800 dark:bg-slate-900 transition hover:shadow-md">
            <div className="h-10 w-10 rounded-full bg-[var(--tp-accent)] flex items-center justify-center shadow-inner">
              <ShoppingCart className="h-5 w-5 text-white" />
            </div>
            <span className="text-[10px] sm:text-[11px] font-bold text-[#071a3f] dark:text-slate-200">{isIndo ? "Belanja" : "Shop"}</span>
          </Link>
          <Link to="/offers" className="shrink-0 w-[76px] snap-start flex flex-col items-center justify-center gap-2 rounded-[20px] bg-white p-2.5 shadow-[0_4px_16px_rgba(3,76,133,0.06)] border border-[#e8f0f8] dark:border-slate-800 dark:bg-slate-900 transition hover:shadow-md">
            <div className="h-10 w-10 rounded-full bg-[var(--tp-accent)] flex items-center justify-center shadow-inner">
              <BadgePercent className="h-5 w-5 text-white" />
            </div>
            <span className="text-[10px] sm:text-[11px] font-bold text-[#071a3f] dark:text-slate-200">{isIndo ? "Promo" : "Offers"}</span>
          </Link>
        </div>
        {/* Scroll Indicator */}
        <div className="absolute right-0 top-0 bottom-2 w-8 bg-gradient-to-l from-[#f7fbff] to-transparent dark:from-slate-950 flex items-center justify-end pointer-events-none">
          <ChevronRight className="h-4 w-4 text-slate-400" />
        </div>
      </div>

      <MainSliderSection
        mainSlider={mainSlider}
        products={popularProducts}
        discountCouponBox={discountCouponBox}
        couponList={couponList}
        couponsLoading={couponsLoading}
        couponError={couponError?.message}
        copiedCode={copiedCode}
        onCopyCoupon={copyCouponCode}
        isIndo={isIndo}
      />

      {/* MOBILE MAIN CONTENT GRID (lg:hidden) */}
      {popularProductsConfig.enabled ? (
        <div className="lg:hidden mx-4">
          <div className="grid grid-cols-2 gap-2 sm:gap-3 items-start">
            {/* LEFT COLUMN: Featured Offer + Odd Trending Products */}
            <div className="flex flex-col gap-3">
              <h3 className="mb-1 text-[10px] sm:text-xs font-black text-[#071a3f] dark:text-white uppercase tracking-wider break-words leading-tight">{isIndo ? "Penawaran Khusus" : "Featured Offer"}</h3>
              <CompactHeroCouponCard
                discountCouponBox={discountCouponBox}
                couponList={couponList}
                isLoading={couponsLoading}
                couponError={couponError?.message}
                copiedCode={copiedCode}
                onCopy={copyCouponCode}
              />
              {popularProducts[1] && <ProductCard product={popularProducts[1]} showDiscount />}
              {popularProducts[3] && <ProductCard product={popularProducts[3]} showDiscount />}
            </div>
            {/* RIGHT COLUMN: Even Trending Products */}
            <div className="flex flex-col gap-3">
              <h3 className="mb-1 text-[10px] sm:text-xs font-black text-[#071a3f] dark:text-white uppercase tracking-wider break-words leading-tight">{isIndo ? "Produk Tren" : "Trending Products"}</h3>
              {popularProducts[0] && <ProductCard product={popularProducts[0]} showDiscount />}
              {popularProducts[2] && <ProductCard product={popularProducts[2]} showDiscount />}
            </div>
          </div>
        </div>
      ) : null}

      {popularProductsConfig.enabled ? (
        <section className="hidden lg:block space-y-5 rounded-[28px] bg-white p-5 shadow-[0_14px_34px_rgba(3,76,133,0.08)] dark:bg-slate-900 sm:p-7" aria-busy={popularFetching}>
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div className="min-w-0 max-w-2xl">
              <h2 className="flex items-center gap-3 text-2xl font-black text-[#071a3f] dark:text-white">
                {displayPopularTitle}
                <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#fe6f05]" />
              </h2>
              {displayPopularDesc ? (
                <p className="mt-2 max-w-xl text-sm font-medium leading-relaxed text-[#557099] dark:text-slate-300">
                  {displayPopularDesc}
                </p>
              ) : null}
            </div>
            <div className="flex shrink-0 items-center gap-3">
              <label className="relative">
                <span className="sr-only">Sort popular products</span>
                <select
                  value={effectivePopularSort}
                  onChange={(event) => setPopularSort(event.target.value)}
                  className="h-11 min-w-48 appearance-none rounded-full border border-[#dbe6f3] bg-white py-0 pl-4 pr-10 text-xs font-bold text-[#31486e] outline-none transition focus:border-[#034c85] focus:ring-2 focus:ring-[#034c85]/15 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                >
                  {POPULAR_SORT_OPTIONS.map((option) => {
                    let label = option.label;
                    if (isIndo) {
                      if (option.value === "featured") label = "Unggulan";
                      else if (option.value === "newest") label = "Terbaru";
                      else if (option.value === "highest_rated") label = "Rating Tertinggi";
                      else if (option.value === "price_asc") label = "Harga: Rendah ke Tinggi";
                      else if (option.value === "price_desc") label = "Harga: Tinggi ke Rendah";
                    }
                    return <option key={option.value} value={option.value}>{label}</option>;
                  })}
                </select>
                <ChevronRight className="pointer-events-none absolute right-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 rotate-90 text-[#557099] dark:!text-sky-300" />
              </label>

              <Link
                to={popularViewAllHref}
                className="inline-flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-full border border-[#034c85] bg-white px-5 text-xs font-black text-[#034c85] transition hover:border-[#fe6f05] hover:bg-[#fe6f05] hover:text-white dark:!border-sky-400 dark:!bg-slate-900 dark:!text-white dark:hover:!border-[#fe6f05] dark:hover:!bg-[#fe6f05] dark:hover:!text-white"
              >
                {displayPopularBtn}
                <ArrowRight className="h-4 w-4" />
              </Link>

              <div className="flex items-center gap-1.5 ml-1">
                <button
                  type="button"
                  onClick={scrollPopularLeft}
                  disabled={!canScrollPopularLeft}
                  aria-label={isIndo ? "Produk sebelumnya" : "Previous products"}
                  className={`grid h-11 w-11 place-items-center rounded-full border transition ${
                    canScrollPopularLeft
                      ? "border-[#034c85]/20 bg-white text-[#034c85] hover:border-[#fe6f05] hover:bg-[#fe6f05] hover:text-white shadow-sm dark:!border-slate-700 dark:!bg-slate-900 dark:!text-white dark:hover:!border-[#fe6f05] dark:hover:!bg-[#fe6f05] dark:hover:!text-white cursor-pointer"
                      : "border-slate-200 bg-slate-100/60 text-slate-300 cursor-not-allowed dark:!border-slate-800 dark:!bg-slate-800/40 dark:!text-slate-600"
                  }`}
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={scrollPopularRight}
                  disabled={!canScrollPopularRight}
                  aria-label={isIndo ? "Produk berikutnya" : "Next products"}
                  className={`grid h-11 w-11 place-items-center rounded-full border transition ${
                    canScrollPopularRight
                      ? "border-[#034c85]/20 bg-white text-[#034c85] hover:border-[#fe6f05] hover:bg-[#fe6f05] hover:text-white shadow-sm dark:!border-slate-700 dark:!bg-slate-900 dark:!text-white dark:hover:!border-[#fe6f05] dark:hover:!bg-[#fe6f05] dark:hover:!text-white cursor-pointer"
                      : "border-slate-200 bg-slate-100/60 text-slate-300 cursor-not-allowed dark:!border-slate-800 dark:!bg-slate-800/40 dark:!text-slate-600"
                  }`}
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 border-t border-[#e8f0f8] pt-4 dark:border-slate-800">
            {[{ id: "all", slug: "all", name: isIndo ? "Semua" : "All" }, ...categories].map((category) => {
              const active = popularCategory === category.slug;
              return (
                <button
                  key={category.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setPopularCategory(category.slug)}
                  className={`inline-flex h-9 items-center rounded-full border px-4 text-xs font-bold transition ${
                    active
                      ? "border-[#034c85] bg-[#034c85] text-white shadow-sm"
                      : "border-[#dbe6f3] bg-white text-[#31486e] hover:border-[#fe6f05] hover:text-[#fe6f05] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-[#fe6f05] dark:hover:text-[#fe6f05]"
                  }`}
                >
                  {category.name}
                </button>
              );
            })}
            {popularFetching && popularProducts.length > 0 ? (
              <span className="ml-auto text-xs font-bold text-[#7185a4] dark:text-slate-400">{isIndo ? "Memperbarui produk..." : "Updating products..."}</span>
            ) : null}
          </div>

          {popularLoading && popularProducts.length === 0 ? (
            <div className="flex gap-4 overflow-hidden pt-1" aria-label="Loading products">
              {Array.from({ length: 5 }).map((_, index) => (
                <div key={index} className="w-[calc((100%-4*1rem)/5)] shrink-0 h-72 animate-pulse rounded-[18px] bg-[#f0f6fd] dark:bg-slate-800" />
              ))}
            </div>
          ) : popularError && popularProducts.length === 0 ? (
            <SectionStatus
              icon={ShoppingCart}
              title={isIndo ? "Produk sedang tidak tersedia" : "Products are unavailable"}
              description={popularError?.response?.data?.message || popularError?.message || (isIndo ? "Gagal memuat daftar produk populer." : "We could not load popular products.")}
              actionLabel={isIndo ? "Coba lagi" : "Try again"}
              onAction={() => refetchPopular()}
            />
          ) : popularProducts.length === 0 ? (
            <SectionStatus
              icon={ShoppingCart}
              title={
                popularCategory === "all"
                  ? isIndo
                    ? "Belum ada produk"
                    : "No products yet"
                  : isIndo
                    ? "Belum ada produk di kategori ini"
                    : "No products in this category"
              }
              description={
                popularCategory === "all"
                  ? isIndo
                    ? "Produk yang diterbitkan akan otomatis tampil di sini."
                    : "Published products will appear here as soon as they are available."
                  : isIndo
                    ? "Pilih kategori lain atau tampilkan semua produk yang tersedia."
                    : "Choose another category or view all available products."
              }
              actionLabel={popularCategory === "all" ? undefined : isIndo ? "Tampilkan semua produk" : "Show all products"}
              onAction={popularCategory === "all" ? undefined : () => setPopularCategory("all")}
            />
          ) : (
            <>
              {popularError ? (
                <div className="flex items-center justify-between gap-4 rounded-xl bg-amber-50 px-4 py-3 text-xs font-bold text-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                  <span>{isIndo ? "Gagal memuat ulang produk terbaru." : "Could not refresh the latest products."}</span>
                  <button type="button" onClick={() => refetchPopular()} className="underline">{isIndo ? "Coba lagi" : "Try again"}</button>
                </div>
              ) : null}
              <div
                ref={popularCarouselRef}
                onScroll={checkPopularScroll}
                className="flex gap-4 overflow-x-auto scroll-smooth pb-2 pt-1 snap-x snap-mandatory [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
              >
                {popularProducts.map((product) => (
                  <div
                    key={product.id}
                    className="w-[calc((100%-4*1rem)/5)] shrink-0 snap-start flex flex-col"
                  >
                    <ProductCard product={product} showDiscount />
                  </div>
                ))}
              </div>
            </>
          )}
        </section>
      ) : null}

      {/* MOBILE COMBINED: FEATURED CATEGORIES & DISCOUNTED PRODUCTS (lg:hidden) */}
      {(featuredCategoriesConfig.enabled || discountedProducts.length > 0) ? (
        <div className="lg:hidden mx-4 mt-6">
          <div className="grid grid-cols-2 gap-2 sm:gap-3 items-start">
            {/* LEFT COLUMN: Categories 0, 2 & Products 1, 3 */}
            <div className="flex flex-col gap-3">
              <h3 className="mb-1 text-[10px] sm:text-xs font-black text-[#071a3f] dark:text-white uppercase tracking-wider break-words leading-tight">{isIndo ? "Kategori Unggulan" : "Featured Categories"}</h3>
              {categories[0] && <CategoryCard category={categories[0]} />}
              {discountedProducts[1] && <ProductCard product={discountedProducts[1]} showDiscount />}
              {categories[2] && <CategoryCard category={categories[2]} />}
              {discountedProducts[3] && <ProductCard product={discountedProducts[3]} showDiscount />}
            </div>
            {/* RIGHT COLUMN: Products 0, 2 & Categories 1, 3 */}
            <div className="flex flex-col gap-3">
              <h3 className="mb-1 text-[10px] sm:text-xs font-black text-[#071a3f] dark:text-white uppercase tracking-wider break-words leading-tight">{isIndo ? "Diskon Terbaru" : "Latest Discounted"}</h3>
              {discountedProducts[0] && <ProductCard product={discountedProducts[0]} showDiscount />}
              {categories[1] && <CategoryCard category={categories[1]} />}
              {discountedProducts[2] && <ProductCard product={discountedProducts[2]} showDiscount />}
              {categories[3] && <CategoryCard category={categories[3]} />}
            </div>
          </div>
        </div>
      ) : null}

      {featuredCategoriesConfig.enabled ? (
        <section className="hidden lg:block space-y-6">
          <SectionHeading
            eyebrow={isIndo ? "KATEGORI UNGGULAN" : "Featured Categories"}
            title={featuredHeading.title}
            accent={featuredHeading.accent}
            description={displayFeaturedDesc}
            action={
              <Link
                to={featuredCategoriesConfig.buttonLink}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-[var(--tp-primary)] bg-white/70 px-5 text-sm font-black text-[var(--tp-primary)] transition hover:bg-[var(--tp-primary)] hover:text-white dark:border-sky-400/70 dark:bg-slate-950/70 dark:!text-sky-100 dark:hover:border-sky-300 dark:hover:bg-[var(--tp-primary)] dark:hover:!text-white"
              >
                {displayFeaturedBtn}
                <ArrowRight className="h-4 w-4" />
              </Link>
            }
          />
          {categoriesLoading && categories.length === 0 ? (
            <div className="grid grid-cols-2 gap-4 md:grid-cols-4 xl:grid-cols-8" aria-label="Loading categories">
              {Array.from({ length: Math.min(featuredCategoriesConfig.limit, 8) }).map((_, index) => (
                <div key={index} className="h-52 animate-pulse rounded-[22px] bg-white dark:bg-slate-800" />
              ))}
            </div>
          ) : categoriesError && categories.length === 0 ? (
            <SectionStatus
              icon={Grid3X3}
              title={isIndo ? "Kategori sedang tidak tersedia" : "Categories are unavailable"}
              description={categoriesError?.response?.data?.message || categoriesError?.message || (isIndo ? "Gagal memuat daftar kategori." : "We could not load the category list.")}
              actionLabel={isIndo ? "Coba lagi" : "Try again"}
              onAction={() => refetchCategories()}
            />
          ) : categories.length === 0 ? (
            <SectionStatus
              icon={Grid3X3}
              title={isIndo ? "Belum ada kategori" : "No categories yet"}
              description={isIndo ? "Kategori yang aktif akan otomatis tampil di sini." : "Published categories will appear here as soon as they are available."}
            />
          ) : (
            <div className="grid grid-cols-2 gap-4 md:grid-cols-4 xl:grid-cols-8">
              {categories.map((category) => (
                <CategoryCard key={category.id} category={category} />
              ))}
            </div>
          )}
        </section>
      ) : null}

      {latestDiscountedProductsConfig.enabled && discountedProducts.length > 0 ? (
        <section className="hidden lg:block space-y-5 rounded-[28px] bg-white p-5 shadow-[0_14px_34px_rgba(3,76,133,0.08)] dark:bg-slate-900 sm:p-7">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0 max-w-2xl">
              <h2 className="flex items-center gap-3 text-2xl font-black text-[#071a3f] dark:text-white">
                {displayDiscountedTitle}
                <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#fe6f05]" />
              </h2>
              {displayDiscountedDesc ? (
                <p className="mt-2 max-w-xl text-sm font-medium leading-relaxed text-[#557099] dark:text-slate-300">
                  {displayDiscountedDesc}
                </p>
              ) : null}
            </div>

            <div className="flex shrink-0 items-center gap-3">
              <Link
                to="/shop?discounted=true"
                className="inline-flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-full border border-[#034c85] bg-white px-5 text-xs font-black text-[#034c85] transition hover:border-[#fe6f05] hover:bg-[#fe6f05] hover:text-white dark:!border-sky-400 dark:!bg-slate-900 dark:!text-white dark:hover:!border-[#fe6f05] dark:hover:!bg-[#fe6f05] dark:hover:!text-white"
              >
                {isIndo ? "Lihat semua" : "View all"}
                <ArrowRight className="h-4 w-4" />
              </Link>

              <div className="flex items-center gap-1.5 ml-1">
                <button
                  type="button"
                  onClick={scrollDiscountedLeft}
                  disabled={!canScrollDiscountedLeft}
                  aria-label={isIndo ? "Produk diskon sebelumnya" : "Previous discounted products"}
                  className={`grid h-11 w-11 place-items-center rounded-full border transition ${
                    canScrollDiscountedLeft
                      ? "border-[#034c85]/20 bg-white text-[#034c85] hover:border-[#fe6f05] hover:bg-[#fe6f05] hover:text-white shadow-sm dark:!border-slate-700 dark:!bg-slate-900 dark:!text-white dark:hover:!border-[#fe6f05] dark:hover:!bg-[#fe6f05] dark:hover:!text-white cursor-pointer"
                      : "border-slate-200 bg-slate-100/60 text-slate-300 cursor-not-allowed dark:!border-slate-800 dark:!bg-slate-800/40 dark:!text-slate-600"
                  }`}
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={scrollDiscountedRight}
                  disabled={!canScrollDiscountedRight}
                  aria-label={isIndo ? "Produk diskon berikutnya" : "Next discounted products"}
                  className={`grid h-11 w-11 place-items-center rounded-full border transition ${
                    canScrollDiscountedRight
                      ? "border-[#034c85]/20 bg-white text-[#034c85] hover:border-[#fe6f05] hover:bg-[#fe6f05] hover:text-white shadow-sm dark:!border-slate-700 dark:!bg-slate-900 dark:!text-white dark:hover:!border-[#fe6f05] dark:hover:!bg-[#fe6f05] dark:hover:!text-white cursor-pointer"
                      : "border-slate-200 bg-slate-100/60 text-slate-300 cursor-not-allowed dark:!border-slate-800 dark:!bg-slate-800/40 dark:!text-slate-600"
                  }`}
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              </div>
            </div>
          </div>

          {discountedLoading && extractList(discountedData).length === 0 ? (
            <div className="flex gap-4 overflow-hidden pt-1" aria-label="Loading discounted products">
              {Array.from({ length: 5 }).map((_, index) => (
                <div key={index} className="w-[calc((100%-4*1rem)/5)] shrink-0 h-72 animate-pulse rounded-[18px] bg-[#f0f6fd] dark:bg-slate-800" />
              ))}
            </div>
          ) : (
            <div
              ref={discountedSliderRef}
              onScroll={checkDiscountedScroll}
              className="flex gap-4 overflow-x-auto scroll-smooth pb-2 pt-1 snap-x snap-mandatory [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
            >
              {discountedProducts.map((product) => (
                <div
                  key={product.id}
                  className="w-[calc((100%-4*1rem)/5)] shrink-0 snap-start flex flex-col"
                >
                  <ProductCard product={product} showDiscount />
                </div>
              ))}
            </div>
          )}
        </section>
      ) : null}

      <BenefitStrip isIndo={isIndo} config={featurePromoConfig} />

      {promotionBannerConfig.enabled ? (
        <div
          className={
            promotionBannerConfig.displayOn === "Desktop Only"
              ? "hidden lg:block"
              : promotionBannerConfig.displayOn === "Mobile Only"
                ? "lg:hidden"
                : ""
          }
        >
          <PromoDeliveryBanner
            subTitle={promotionBannerConfig.subTitle}
            title={promotionBannerConfig.title}
            description={promotionBannerConfig.description}
            buttonName={promotionBannerConfig.buttonName}
            buttonLink={promotionBannerConfig.buttonLink}
            imageDataUrl={promotionBannerConfig.imageDataUrl}
            isIndo={isIndo}
          />
        </div>
      ) : null}


      {quickDeliveryConfig.enabled ? (
        <div
          className={
            quickDeliveryConfig.displayOn === "Desktop Only"
              ? "hidden lg:block"
              : quickDeliveryConfig.displayOn === "Mobile Only"
                ? "lg:hidden"
                : ""
          }
        >
          <DiscoverDigitalProductsHero
            title={quickDeliveryConfig.title}
            subTitle={quickDeliveryConfig.subTitle}
            description={quickDeliveryConfig.description}
            buttonName={quickDeliveryConfig.buttonName}
            buttonLink={quickDeliveryConfig.buttonLink}
            imageDataUrl={quickDeliveryConfig.imageDataUrl}
            isIndo={isIndo}
          />
        </div>
      ) : null}

      <PromoStrip
        isIndo={isIndo}
        config={homeConfig.footer?.newsletter || homeConfig.newsletter}
      />
    </div>
  );
}
