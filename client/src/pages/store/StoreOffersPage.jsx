import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import {
  AlertCircle,
  Calendar,
  Check,
  Clock,
  Copy,
  ExternalLink,
  Flame,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Tag,
  Ticket,
  Zap,
} from "lucide-react";
import { getStoreCustomization } from "../../api/public/storeCustomizationPublic.ts";
import { fetchStoreCoupons } from "../../api/storeCoupons.ts";
import { useCart } from "../../hooks/useCart.ts";
import { useProducts } from "../../storefront.jsx";
import { resolveAssetUrl } from "../../lib/assetUrl.js";
import { formatCurrency } from "../../utils/format.js";
import { productHasVariantSelections } from "../../utils/publicProductVariations.js";
import { useStorefrontWishlist } from "../../utils/storefrontWishlist.js";
import ShopProductCard2026 from "./shop2026/ShopProductCard2026.jsx";
import ShopQuickViewModal2026 from "./shop2026/ShopQuickViewModal2026.jsx";
import {
  buildShopCartSnapshot,
  mapProductToShopCard,
} from "./shop2026/shopProductAdapter.js";
import "./store-offers-2026.css";
import "./shop2026/shop-2026-redesign.css";

const toText = (value, fallback = "") => {
  const normalized = String(value ?? "").trim();
  return normalized || fallback;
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

const toPlainObject = (value) =>
  value && typeof value === "object" && !Array.isArray(value) ? value : {};

const DEFAULT_OFFERS_FALLBACK = {
  id: {
    eyebrow: "FLASH SALE & PROMO SPESIAL",
    pageTitle: "Flash Sale",
    description:
      "Nikmati penawaran terbatas untuk produk kreatif dan karya inovasi mahasiswa.",
    dealsTitle: "Produk Flash Sale Pilihan",
    dealsDescription:
      "Karya inovasi dan produk edupreneur dengan diskon spesial terbatas.",
  },
  en: {
    eyebrow: "FLASH SALE & SPECIAL OFFERS",
    pageTitle: "Flash Sale",
    description:
      "Enjoy limited-time deals on creative products and student innovation works.",
    dealsTitle: "Featured Flash Sale Deals",
    dealsDescription:
      "Student innovation works and edupreneur products with exclusive limited-time discounts.",
  },
};

const normalizeOffers = (raw, isIndo) => {
  const source = toPlainObject(raw);
  const pageHeader = toPlainObject(source.pageHeader);
  const superDiscount = toPlainObject(source.superDiscount);
  const dealsSection = toPlainObject(source.dealsSection);
  const flashSale = toPlainObject(source.flashSale);
  const defaults = isIndo ? DEFAULT_OFFERS_FALLBACK.id : DEFAULT_OFFERS_FALLBACK.en;

  const rawBg = toText(
    pageHeader.backgroundImageDataUrl ||
      pageHeader.backgroundImage ||
      pageHeader.imageDataUrl ||
      pageHeader.image,
    ""
  );

  const rawMax = Number(flashSale.maxProducts);
  const maxProducts =
    Number.isFinite(rawMax) && rawMax >= 4 ? Math.min(48, Math.round(rawMax)) : 12;

  return {
    pageHeader: {
      enabled: toBool(pageHeader.enabled, true),
      eyebrow: toText(pageHeader.eyebrow, defaults.eyebrow),
      pageTitle: toText(pageHeader.pageTitle, defaults.pageTitle),
      description: toText(pageHeader.description, defaults.description),
      backgroundImageUrl: rawBg ? resolveAssetUrl(rawBg) : "",
    },
    superDiscount: {
      enabled: toBool(superDiscount.enabled, true),
      activeCouponCode: toText(
        superDiscount.activeCouponCode ?? superDiscount.couponCode,
        "ALL"
      ).toUpperCase(),
      selectionStatus: toText(superDiscount.selectionStatus, "all"),
      couponSnapshot:
        superDiscount.couponSnapshot && typeof superDiscount.couponSnapshot === "object"
          ? superDiscount.couponSnapshot
          : null,
    },
    dealsSection: {
      enabled: toBool(dealsSection.enabled, true),
      title: toText(dealsSection.title, defaults.dealsTitle),
      description: toText(dealsSection.description, defaults.dealsDescription),
    },
    flashSale: {
      enabled: toBool(flashSale.enabled, true),
      startsAt: toText(flashSale.startsAt, "") || null,
      endsAt: toText(flashSale.endsAt, "") || null,
      showCountdown: toBool(flashSale.showCountdown, true),
      selectionMode:
        toText(flashSale.selectionMode).toLowerCase() === "curated"
          ? "curated"
          : "auto_discounted",
      productIds: Array.isArray(flashSale.productIds) ? flashSale.productIds : [],
      maxProducts,
      scheduleStatus: toText(flashSale.scheduleStatus, "always_on"),
      serverNow: toText(flashSale.serverNow, "") || null,
      curatedProducts: Array.isArray(flashSale.curatedProducts)
        ? flashSale.curatedProducts
        : [],
    },
  };
};

const pad2 = (value) => String(Math.max(0, Math.floor(value))).padStart(2, "0");

const splitRemainingMs = (ms) => {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  return { days, hours, minutes, seconds };
};

const formatDateShort = (iso, isIndo) => {
  if (!iso) return "";
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return "";
  try {
    return new Intl.DateTimeFormat(isIndo ? "id-ID" : "en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }).format(parsed);
  } catch {
    return parsed.toISOString().slice(0, 10);
  }
};

const formatDateTimeFull = (iso, isIndo) => {
  if (!iso) return "";
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return "";
  try {
    return new Intl.DateTimeFormat(isIndo ? "id-ID" : "en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(parsed);
  } catch {
    return parsed.toISOString();
  }
};

function OffersSkeleton() {
  return (
    <div className="tp-offers-container space-y-8">
      <div className="tp-offers-skeleton-hero" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="h-36 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
        ))}
      </div>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-64 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
        ))}
      </div>
    </div>
  );
}

export default function StoreOffersPage() {
  const { i18n } = useTranslation();
  const navigate = useNavigate();
  const cart = useCart();
  const wishlist = useStorefrontWishlist();

  const [copiedCode, setCopiedCode] = useState("");
  const [quickViewCard, setQuickViewCard] = useState(null);
  const [, setLangSyncCounter] = useState(0);
  const [extraVisibleCount, setExtraVisibleCount] = useState(0);
  const [nowTick, setNowTick] = useState(() => Date.now());

  // Reactive language detection that listens to header language changes
  const isIndo =
    i18n.language === "id" ||
    i18n.language === "id-ID" ||
    i18n.language?.startsWith("id") ||
    (typeof window !== "undefined" &&
      (localStorage.getItem("store_language") === "Indonesia" ||
        localStorage.getItem("store_language") === "Bahasa Indonesia"));
  const lang = isIndo ? "id" : "en";

  useEffect(() => {
    const handleSync = () => setLangSyncCounter((c) => c + 1);
    i18n.on("languageChanged", handleSync);
    window.addEventListener("storage", handleSync);
    window.addEventListener("store_language_changed", handleSync);
    return () => {
      i18n.off("languageChanged", handleSync);
      window.removeEventListener("storage", handleSync);
      window.removeEventListener("store_language_changed", handleSync);
    };
  }, [i18n]);

  // Fetch offers / flash sale customization
  const offersQuery = useQuery({
    queryKey: ["store-customization", "offers-page", lang],
    queryFn: () => getStoreCustomization({ lang, include: "offers" }),
    staleTime: 15_000,
    refetchOnWindowFocus: true,
  });

  // Fetch public coupons
  const couponsQuery = useQuery({
    queryKey: ["store-coupons-all"],
    queryFn: () => fetchStoreCoupons(),
    staleTime: 15_000,
    refetchOnWindowFocus: true,
  });

  const offersRaw = offersQuery.data?.customization?.offers;
  const offers = useMemo(() => normalizeOffers(offersRaw, isIndo), [offersRaw, isIndo]);

  const baseLimit = offers.flashSale.maxProducts || 12;
  const effectiveAutoLimit = Math.min(48, baseLimit + extraVisibleCount);
  const isCuratedMode =
    offers.flashSale.selectionMode === "curated" &&
    offers.flashSale.curatedProducts.length > 0;

  // Fetch discounted products when in auto_discounted mode (or fallback if curated list is empty)
  const productsQuery = useProducts({
    discounted: true,
    limit: effectiveAutoLimit,
  });

  // Live 1-second timer tick only when countdown has a start or end date
  const hasScheduleWindow = Boolean(offers.flashSale.startsAt || offers.flashSale.endsAt);
  useEffect(() => {
    if (!offers.flashSale.enabled || !offers.flashSale.showCountdown || !hasScheduleWindow) {
      return undefined;
    }
    setNowTick(Date.now());
    const timer = window.setInterval(() => {
      setNowTick(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [offers.flashSale.enabled, offers.flashSale.showCountdown, hasScheduleWindow]);

  // Compute live countdown state
  const liveSchedule = useMemo(() => {
    const fs = offers.flashSale;
    if (!fs.enabled) {
      return { status: "disabled", remainingMs: 0, targetIso: null };
    }
    const startMs = fs.startsAt ? Date.parse(fs.startsAt) : null;
    const endMs = fs.endsAt ? Date.parse(fs.endsAt) : null;

    if (startMs && !Number.isNaN(startMs) && nowTick < startMs) {
      return { status: "scheduled", remainingMs: startMs - nowTick, targetIso: fs.startsAt };
    }
    if (endMs && !Number.isNaN(endMs) && nowTick > endMs) {
      return { status: "ended", remainingMs: 0, targetIso: fs.endsAt };
    }
    if (endMs && !Number.isNaN(endMs)) {
      return { status: "live", remainingMs: Math.max(0, endMs - nowTick), targetIso: fs.endsAt };
    }
    if (startMs && !Number.isNaN(startMs)) {
      return { status: "live", remainingMs: 0, targetIso: null };
    }
    return { status: "always_on", remainingMs: 0, targetIso: null };
  }, [offers.flashSale, nowTick]);

  // Public coupons list
  const publicCoupons = useMemo(() => {
    const raw = couponsQuery.data?.data ?? couponsQuery.data ?? [];
    if (!Array.isArray(raw)) return [];
    return raw.filter((c) => c && c.code);
  }, [couponsQuery.data]);

  // Featured coupon strictly honoring backend selectionStatus & couponSnapshot
  const featuredCoupon = useMemo(() => {
    const { activeCouponCode, selectionStatus, couponSnapshot } = offers.superDiscount;
    if (selectionStatus === "valid" && couponSnapshot && couponSnapshot.code) {
      const matchedLive = publicCoupons.find(
        (c) => String(c.code || "").toUpperCase() === String(couponSnapshot.code).toUpperCase()
      );
      return matchedLive || couponSnapshot;
    }
    if (!activeCouponCode || activeCouponCode === "ALL") {
      return publicCoupons[0] || null;
    }
    return (
      publicCoupons.find(
        (c) => String(c.code || "").toUpperCase() === activeCouponCode.toUpperCase()
      ) ||
      publicCoupons[0] ||
      null
    );
  }, [offers.superDiscount, publicCoupons]);

  // Normalized product cards (curated order vs auto discounted)
  const { productCards, totalAutoDiscounted } = useMemo(() => {
    if (isCuratedMode) {
      return {
        productCards: offers.flashSale.curatedProducts.map((p) => mapProductToShopCard(p)),
        totalAutoDiscounted: offers.flashSale.curatedProducts.length,
      };
    }
    const items = productsQuery.data?.items ?? productsQuery.data?.data?.items ?? [];
    const total = Number(
      productsQuery.data?.total ??
        productsQuery.data?.meta?.total ??
        productsQuery.data?.data?.total ??
        (Array.isArray(items) ? items.length : 0)
    );
    if (!Array.isArray(items)) return { productCards: [], totalAutoDiscounted: 0 };
    return {
      productCards: items.map((p) => mapProductToShopCard(p)),
      totalAutoDiscounted: total,
    };
  }, [isCuratedMode, offers.flashSale.curatedProducts, productsQuery.data]);

  const canLoadMoreAuto =
    !isCuratedMode &&
    effectiveAutoLimit < 48 &&
    (totalAutoDiscounted > productCards.length || productCards.length >= effectiveAutoLimit);

  // Handle coupon copy
  const handleCopyCoupon = (code) => {
    if (!code || !navigator?.clipboard?.writeText) return;
    navigator.clipboard
      .writeText(code)
      .then(() => {
        setCopiedCode(code);
        toast.success(
          isIndo
            ? `Kode voucher "${code}" berhasil disalin!`
            : `Coupon code "${code}" copied!`
        );
        setTimeout(() => setCopiedCode(""), 2200);
      })
      .catch(() => {
        toast.error(isIndo ? "Gagal menyalin kode." : "Failed to copy code.");
      });
  };

  // Cart actions
  const addCardToCart = async (card) => {
    if (productHasVariantSelections(card.raw?.variations)) {
      toast(
        isIndo
          ? "Pilih opsi produk sebelum menambahkannya ke keranjang."
          : "Choose product options before adding it to your cart."
      );
      navigate(card.href);
      return false;
    }

    const added = await cart.add(card.id, 1, buildShopCartSnapshot(card));
    if (added) {
      toast.success(
        isIndo ? `${card.name} ditambahkan ke keranjang.` : `${card.name} added to cart.`
      );
    } else if (!productHasVariantSelections(card.raw?.variations)) {
      toast.error(
        isIndo
          ? "Gagal menambahkan produk. Silakan coba lagi."
          : "Failed to add product. Please try again."
      );
    }
    return added;
  };

  const buyCardNow = async (card) => {
    const added = await addCardToCart(card);
    if (added) navigate("/cart");
  };

  if (offersQuery.isLoading) return <OffersSkeleton />;

  if (offersQuery.isError && !offersRaw) {
    return (
      <div className="tp-offers-container">
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-8 text-center dark:border-rose-500/30 dark:bg-rose-950/20">
          <AlertCircle className="mx-auto h-9 w-9 text-rose-500" />
          <h2 className="mt-3 text-base font-bold text-slate-900 dark:text-white">
            {isIndo ? "Gagal memuat halaman Flash Sale" : "Failed to load Flash Sale page"}
          </h2>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
            {isIndo
              ? "Terjadi gangguan jaringan saat mengambil data promo terbaru."
              : "A network error occurred while fetching the latest promotional data."}
          </p>
          <button
            type="button"
            onClick={() => {
              offersQuery.refetch();
              couponsQuery.refetch();
            }}
            className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#034c85] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#02335a]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>{isIndo ? "Coba Lagi" : "Retry"}</span>
          </button>
        </div>
      </div>
    );
  }

  const isHeaderEnabled = offers.pageHeader.enabled;
  const hasHeaderBackground = Boolean(offers.pageHeader.backgroundImageUrl);
  const shouldRenderSuperDiscount = offers.superDiscount.enabled;
  const shouldRenderDeals = offers.dealsSection.enabled;
  const countdownParts = splitRemainingMs(liveSchedule.remainingMs);

  return (
    <div className="tp-offers-container">
      {/* 1. HERO BANNER WITH 2-COLUMN BALANCED LAYOUT */}
      {isHeaderEnabled ? (
        <header
          className={`tp-offers-hero ${hasHeaderBackground ? "has-custom-bg" : ""}`}
          style={
            hasHeaderBackground
              ? {
                  backgroundImage: `linear-gradient(rgba(3, 76, 133, 0.86), rgba(2, 43, 77, 0.94)), url("${offers.pageHeader.backgroundImageUrl}")`,
                }
              : undefined
          }
        >
          <div className="tp-offers-hero__grid">
            {/* Left Content Column */}
            <div className="tp-offers-hero__left">
              <div className="tp-offers-hero__eyebrow">
                <span className="tp-offers-hero__dot" />
                <span>{offers.pageHeader.eyebrow}</span>
              </div>

              <h1 className="tp-offers-hero__title">{offers.pageHeader.pageTitle}</h1>
              <p className="tp-offers-hero__desc">{offers.pageHeader.description}</p>

              {/* Flash Sale Live Countdown Bar */}
              {offers.flashSale.enabled && offers.flashSale.showCountdown ? (
                liveSchedule.status === "live" && liveSchedule.remainingMs > 0 ? (
                  <div className="tp-flash-countdown-bar" role="timer" aria-live="polite">
                    <span className="tp-flash-countdown-label">
                      <Zap className="h-3.5 w-3.5 text-[#fe6f05]" />
                      <span>{isIndo ? "Berakhir dalam" : "Ends in"}</span>
                    </span>
                    <div className="tp-flash-countdown-digits">
                      {countdownParts.days > 0 ? (
                        <>
                          <div className="tp-flash-countdown-unit">
                            <strong>{pad2(countdownParts.days)}</strong>
                            <span>{isIndo ? "Hr" : "Day"}</span>
                          </div>
                          <span className="tp-flash-countdown-sep">:</span>
                        </>
                      ) : null}
                      <div className="tp-flash-countdown-unit">
                        <strong>{pad2(countdownParts.hours)}</strong>
                        <span>{isIndo ? "Jam" : "Hr"}</span>
                      </div>
                      <span className="tp-flash-countdown-sep">:</span>
                      <div className="tp-flash-countdown-unit">
                        <strong>{pad2(countdownParts.minutes)}</strong>
                        <span>{isIndo ? "Mnt" : "Min"}</span>
                      </div>
                      <span className="tp-flash-countdown-sep">:</span>
                      <div className="tp-flash-countdown-unit">
                        <strong>{pad2(countdownParts.seconds)}</strong>
                        <span>{isIndo ? "Dtk" : "Sec"}</span>
                      </div>
                    </div>
                  </div>
                ) : liveSchedule.status === "scheduled" && liveSchedule.remainingMs > 0 ? (
                  <div className="tp-flash-countdown-bar is-scheduled" role="timer" aria-live="polite">
                    <span className="tp-flash-countdown-label">
                      <Clock className="h-3.5 w-3.5 text-sky-300" />
                      <span>{isIndo ? "Dimulai dalam" : "Starts in"}</span>
                    </span>
                    <div className="tp-flash-countdown-digits">
                      {countdownParts.days > 0 ? (
                        <>
                          <div className="tp-flash-countdown-unit">
                            <strong>{pad2(countdownParts.days)}</strong>
                            <span>{isIndo ? "Hr" : "Day"}</span>
                          </div>
                          <span className="tp-flash-countdown-sep">:</span>
                        </>
                      ) : null}
                      <div className="tp-flash-countdown-unit">
                        <strong>{pad2(countdownParts.hours)}</strong>
                        <span>{isIndo ? "Jam" : "Hr"}</span>
                      </div>
                      <span className="tp-flash-countdown-sep">:</span>
                      <div className="tp-flash-countdown-unit">
                        <strong>{pad2(countdownParts.minutes)}</strong>
                        <span>{isIndo ? "Mnt" : "Min"}</span>
                      </div>
                      <span className="tp-flash-countdown-sep">:</span>
                      <div className="tp-flash-countdown-unit">
                        <strong>{pad2(countdownParts.seconds)}</strong>
                        <span>{isIndo ? "Dtk" : "Sec"}</span>
                      </div>
                    </div>
                  </div>
                ) : liveSchedule.status === "ended" ? (
                  <div className="tp-flash-countdown-bar is-ended">
                    <span className="tp-flash-countdown-label text-slate-300">
                      <Clock className="h-3.5 w-3.5 text-slate-300" />
                      <span>
                        {isIndo
                          ? `Sesi Flash Sale telah berakhir${offers.flashSale.endsAt ? ` (${formatDateTimeFull(offers.flashSale.endsAt, true)})` : ""}`
                          : `Flash Sale session has ended${offers.flashSale.endsAt ? ` (${formatDateTimeFull(offers.flashSale.endsAt, false)})` : ""}`}
                      </span>
                    </span>
                  </div>
                ) : null
              ) : null}

              <div className="tp-offers-hero__badges">
                <div className="tp-offers-hero__pill">
                  <Flame />
                  <span>
                    {liveSchedule.status === "live"
                      ? isIndo
                        ? "Sedang Berlangsung"
                        : "Live Now"
                      : liveSchedule.status === "scheduled"
                        ? isIndo
                          ? "Segera Hadir"
                          : "Coming Soon"
                        : isIndo
                          ? "Penawaran Terbatas"
                          : "Limited Time"}
                  </span>
                </div>
                <div className="tp-offers-hero__pill">
                  <ShieldCheck />
                  <span>{isIndo ? "Voucher Terverifikasi" : "Verified Coupons"}</span>
                </div>
                <div className="tp-offers-hero__pill">
                  <ShoppingBag />
                  <span>{isIndo ? "Diskon Otomatis" : "Instant Savings"}</span>
                </div>
              </div>
            </div>

            {/* Right Column: Visual Ticket Showcase Card */}
            {shouldRenderSuperDiscount && featuredCoupon ? (
              <div className="tp-offers-hero__right">
                <div className="tp-hero-showcase-ticket">
                  <div className="tp-hero-showcase-ticket__header">
                    <span className="tp-hero-showcase-ticket__badge">
                      <Sparkles className="h-3 w-3" />
                      {isIndo ? "Kupon Unggulan" : "Featured Voucher"}
                    </span>
                    <span className="tp-hero-showcase-ticket__discount">
                      {featuredCoupon.discountType === "percent"
                        ? `${featuredCoupon.amount}% OFF`
                        : `${formatCurrency(featuredCoupon.amount)} OFF`}
                    </span>
                  </div>

                  <div className="tp-hero-showcase-ticket__divider">
                    <span className="tp-hero-showcase-ticket__notch-left" />
                    <span className="tp-hero-showcase-ticket__notch-right" />
                  </div>

                  <div className="tp-hero-showcase-ticket__body">
                    <div>
                      <h4 className="text-sm font-bold text-white">
                        {featuredCoupon.campaignName ||
                          (isIndo ? "Voucher Diskon Spesial" : "Special Discount Coupon")}
                      </h4>
                      <p className="mt-0.5 text-xs text-slate-300">
                        {featuredCoupon.minSpend > 0
                          ? isIndo
                            ? `Min. belanja ${formatCurrency(featuredCoupon.minSpend)}`
                            : `Min. spend ${formatCurrency(featuredCoupon.minSpend)}`
                          : isIndo
                            ? "Tanpa minimum belanja"
                            : "No minimum spend required"}
                      </p>
                    </div>

                    <div className="tp-hero-showcase-ticket__code-box">
                      <span className="tp-hero-showcase-ticket__code">{featuredCoupon.code}</span>
                      <button
                        type="button"
                        onClick={() => handleCopyCoupon(featuredCoupon.code)}
                        className={`tp-hero-showcase-ticket__copy-btn ${
                          copiedCode === featuredCoupon.code ? "is-copied" : ""
                        }`}
                        aria-label={`Copy coupon ${featuredCoupon.code}`}
                      >
                        {copiedCode === featuredCoupon.code ? (
                          <>
                            <Check className="h-3.5 w-3.5" />
                            <span>{isIndo ? "Tersalin" : "Copied"}</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            <span>{isIndo ? "Salin Kode" : "Copy Code"}</span>
                          </>
                        )}
                      </button>
                    </div>

                    <div className="tp-hero-showcase-ticket__meta">
                      <span className="flex items-center gap-1">
                        <Tag className="h-3 w-3 text-[#fe6f05]" />
                        <span>
                          {featuredCoupon.expiresAt
                            ? isIndo
                              ? `Berlaku s/d ${formatDateShort(featuredCoupon.expiresAt, true)}`
                              : `Valid until ${formatDateShort(featuredCoupon.expiresAt, false)}`
                            : isIndo
                              ? "Potongan saat checkout"
                              : "Applied at checkout"}
                        </span>
                      </span>
                      <span className="rounded bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-slate-300">
                        {featuredCoupon.scopeType === "PLATFORM" ? "Platform" : "Store"}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="tp-offers-hero__right">
                <div className="tp-hero-showcase-ticket">
                  <div className="tp-hero-showcase-ticket__header">
                    <span className="tp-hero-showcase-ticket__badge">
                      <Sparkles className="h-3 w-3" />
                      {isIndo ? "Promo Spesial" : "Special Promo"}
                    </span>
                    <span className="tp-hero-showcase-ticket__discount">
                      {isIndo ? "Diskon Eksklusif" : "Exclusive Deals"}
                    </span>
                  </div>
                  <div className="tp-hero-showcase-ticket__body">
                    <p className="text-xs text-slate-200">
                      {isIndo
                        ? "Dapatkan potongan harga langsung untuk berbagai produk inovasi & karya kreatif mahasiswa."
                        : "Enjoy instant discounts on various student innovation products and creative works."}
                    </p>
                    <Link
                      to="/shop?discounted=1"
                      className="tp-hero-showcase-ticket__copy-btn justify-center text-center"
                    >
                      {isIndo ? "Jelajahi Produk Diskon" : "Explore Discounted Deals"}
                    </Link>
                  </div>
                </div>
              </div>
            )}
          </div>
        </header>
      ) : null}

      {/* 2. VOUCHERS / COUPONS SECTION */}
      {shouldRenderSuperDiscount ? (
        <section className="mt-8 sm:mt-12">
          <div className="tp-offers-section-header">
            <div>
              <div className="tp-offers-section-header__tag">
                {isIndo ? "Voucher Belanja" : "Shopping Vouchers"}
              </div>
              <h2 className="tp-offers-section-header__title">
                {isIndo ? "Klaim Voucher Diskon Spesial" : "Claim Special Discount Vouchers"}
              </h2>
              <p className="tp-offers-section-header__desc">
                {isIndo
                  ? "Salin kode voucher di bawah dan gunakan saat checkout."
                  : "Copy coupon codes below and apply them during checkout for instant savings."}
              </p>
            </div>
          </div>

          {publicCoupons.length > 0 ? (
            <div className="tp-offers-vouchers-grid">
              {publicCoupons.map((coupon) => {
                const isPercent = coupon.discountType === "percent";
                const discountDisplay = isPercent
                  ? `${coupon.amount}% OFF`
                  : `${formatCurrency(coupon.amount)} OFF`;
                const isCopied = copiedCode === coupon.code;
                const expiryLabel = formatDateShort(coupon.expiresAt, isIndo);

                return (
                  <article key={coupon.id || coupon.code} className="tp-voucher-card">
                    <div className="tp-voucher-card__top">
                      <div className="tp-voucher-card__discount">{discountDisplay}</div>
                      <span className="tp-voucher-card__badge">
                        {coupon.scopeType === "PLATFORM" ? "Platform" : "Store"}
                      </span>
                    </div>

                    <div className="tp-voucher-card__body">
                      <h3 className="tp-voucher-card__name">
                        {coupon.campaignName ||
                          (isIndo ? "Voucher Diskon Spesial" : "Special Discount Coupon")}
                      </h3>

                      <p className="tp-voucher-card__condition">
                        {coupon.minSpend > 0
                          ? isIndo
                            ? `Min. belanja ${formatCurrency(coupon.minSpend)}`
                            : `Min. spend ${formatCurrency(coupon.minSpend)}`
                          : isIndo
                            ? "Tanpa minimum belanja"
                            : "No minimum spend required"}
                      </p>

                      {expiryLabel ? (
                        <div className="tp-voucher-card__expiry">
                          <Calendar className="h-3.5 w-3.5 text-[#fe6f05]" />
                          <span>
                            {isIndo ? `Berlaku s/d ${expiryLabel}` : `Valid until ${expiryLabel}`}
                          </span>
                        </div>
                      ) : null}

                      <div className="tp-voucher-card__code-row">
                        <span className="tp-voucher-card__code">{coupon.code}</span>
                        <button
                          type="button"
                          onClick={() => handleCopyCoupon(coupon.code)}
                          className={`tp-voucher-card__copy-btn ${isCopied ? "is-copied" : ""}`}
                          aria-label={`Copy coupon ${coupon.code}`}
                        >
                          {isCopied ? (
                            <>
                              <Check className="h-3.5 w-3.5" />
                              <span>{isIndo ? "Tersalin" : "Copied"}</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" />
                              <span>{isIndo ? "Salin" : "Copy"}</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6 text-center dark:border-slate-800 dark:bg-slate-900">
              <Ticket className="mx-auto h-8 w-8 text-[#fe6f05]" />
              <p className="mt-2 text-sm font-semibold text-slate-700 dark:text-slate-300">
                {isIndo ? "Kupon voucher sedang disiapkan." : "Vouchers are being prepared."}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {isIndo
                  ? "Cek kembali secara berkala untuk promo menarik berikutnya."
                  : "Please check back soon for our next promotional deals."}
              </p>
            </div>
          )}
        </section>
      ) : null}

      {/* 3. FLASH SALE & DEALS CATALOG SECTION */}
      {shouldRenderDeals ? (
        <section className="mt-10 sm:mt-14">
          <div className="tp-offers-section-header">
            <div>
              <div className="tp-offers-section-header__tag">
                {isCuratedMode
                  ? isIndo
                    ? "Kurasi Flash Sale"
                    : "Curated Flash Sale"
                  : isIndo
                    ? "Katalog Promo"
                    : "Promo Catalog"}
              </div>
              <h2 className="tp-offers-section-header__title">{offers.dealsSection.title}</h2>
              <p className="tp-offers-section-header__desc">{offers.dealsSection.description}</p>
            </div>

            <Link
              to="/shop?discounted=1"
              className="mt-3 sm:mt-0 inline-flex items-center gap-1.5 text-xs font-bold text-[#034c85] transition hover:text-[#fe6f05] dark:text-sky-400"
            >
              <span>{isIndo ? "Lihat Semua Produk Diskon" : "View All Discounted Products"}</span>
              <ExternalLink className="h-3 w-3" />
            </Link>
          </div>

          {!isCuratedMode && productsQuery.isLoading ? (
            <div className="tp-offers-products-grid">
              {Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className="h-64 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800"
                />
              ))}
            </div>
          ) : productCards.length > 0 ? (
            <>
              <div className="tp-offers-products-grid">
                {productCards.map((card) => (
                  <ShopProductCard2026
                    key={card.id}
                    card={card}
                    isWishlisted={wishlist.has(card.id)}
                    onToggleWishlist={() => wishlist.toggle(card.id)}
                    onQuickView={() => setQuickViewCard(card)}
                    onAdd={addCardToCart}
                    onBuyNow={buyCardNow}
                  />
                ))}
              </div>

              {canLoadMoreAuto ? (
                <div className="tp-offers-load-more-wrap">
                  <button
                    type="button"
                    onClick={() => setExtraVisibleCount((prev) => prev + 12)}
                    disabled={productsQuery.isFetching}
                    className="tp-offers-load-more-btn"
                  >
                    <span>
                      {productsQuery.isFetching
                        ? isIndo
                          ? "Memuat produk..."
                          : "Loading products..."
                        : isIndo
                          ? "Muat Lebih Banyak Produk Diskon"
                          : "Load More Discounted Products"}
                    </span>
                  </button>
                </div>
              ) : null}
            </>
          ) : (
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-8 text-center dark:border-slate-800 dark:bg-slate-900">
              <ShoppingBag className="mx-auto h-8 w-8 text-[#034c85]" />
              <p className="mt-2 text-sm font-semibold text-slate-700 dark:text-slate-300">
                {isIndo
                  ? "Belum ada produk diskon aktif saat ini."
                  : "No discounted items active right now."}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {isIndo
                  ? "Kunjungi katalog utama untuk melihat semua produk inovasi edukasi kami."
                  : "Visit our shop catalog to browse all educational innovation products."}
              </p>
              <Link
                to="/shop"
                className="mt-4 inline-flex h-9 items-center justify-center rounded-lg bg-[#034c85] px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-[#02335a]"
              >
                {isIndo ? "Buka Katalog Belanja" : "Open Shop Catalog"}
              </Link>
            </div>
          )}
        </section>
      ) : null}

      {/* Quick View Modal */}
      <ShopQuickViewModal2026
        card={quickViewCard}
        onClose={() => setQuickViewCard(null)}
        onAdd={addCardToCart}
        onBuyNow={buyCardNow}
      />
    </div>
  );
}
