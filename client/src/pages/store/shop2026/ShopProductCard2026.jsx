import {
  Eye,
  Heart,
  MapPin,
  Star,
  Store,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { formatCurrency } from "../../../utils/format.js";
import { resolveAssetUrl } from "../../../lib/assetUrl.js";
import ShoppingCartPlus from "../../../components/store/ShoppingCartPlus.jsx";

export { ShoppingCartPlus };

export default function ShopProductCard2026({
  card,
  isWishlisted,
  onToggleWishlist,
  onAdd,
  onQuickView,
}) {
  const { i18n } = useTranslation();

  // Reactive language detection
  const [activeLang, setActiveLang] = useState(() => {
    if (typeof window !== "undefined") {
      const stored = localStorage.getItem("store_language");
      if (stored === "Indonesia" || stored === "id") return "id";
      if (stored === "English" || stored === "en") return "en";
      const i18nLng = localStorage.getItem("i18nextLng");
      if (i18nLng?.startsWith("id")) return "id";
    }
    return i18n.language || "en";
  });

  useEffect(() => {
    const handleLanguageChanged = (lng) => setActiveLang(lng);
    const handleCustomLang = (e) => {
      if (e?.detail?.isoCode) setActiveLang(e.detail.isoCode);
      else if (e?.detail?.name === "Indonesia") setActiveLang("id");
      else if (e?.detail?.name === "English") setActiveLang("en");
    };
    const handleStorage = () => {
      const stored = localStorage.getItem("store_language");
      if (stored === "Indonesia" || stored === "id") setActiveLang("id");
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
    if (activeLang?.startsWith("id")) return true;
    if (typeof window !== "undefined") {
      const stored = localStorage.getItem("store_language");
      if (stored === "Indonesia" || stored === "id") return true;
      if (stored === "English" || stored === "en") return false;
      const i18nLng = localStorage.getItem("i18nextLng");
      if (i18nLng?.startsWith("id")) return true;
    }
    return false;
  }, [activeLang]);

  const [imageIndex, setImageIndex] = useState(0);
  const [imageFailed, setImageFailed] = useState(false);
  const [isAdding, setIsAdding] = useState(false);

  useEffect(() => {
    setImageIndex(0);
    setImageFailed(false);
  }, [card.id, card.image]);

  const imageCandidates = useMemo(() => {
    const list = [
      ...(Array.isArray(card.images) ? card.images : []),
      card.image,
      card.raw?.imageUrl,
      card.raw?.promoImagePath,
      card.raw?.image,
    ]
      .filter(Boolean)
      .map((src) => resolveAssetUrl(src));
    const unique = Array.from(new Set(list));
    if (unique.length > 0) {
      return [...unique, "/demo/placeholder-product.svg"];
    }
    return ["/demo/placeholder-product.svg"];
  }, [card.images, card.image, card.raw]);

  const activeImage = imageCandidates[imageIndex] || "/demo/placeholder-product.svg";

  const handleImageError = () => {
    if (imageIndex + 1 < imageCandidates.length) {
      setImageIndex((prev) => prev + 1);
    } else {
      setImageFailed(true);
    }
  };

  const handleQuickAdd = async (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (!card.id || !card.isPurchasable || isAdding) return;
    setIsAdding(true);
    try {
      await onAdd(card);
    } finally {
      setIsAdding(false);
    }
  };

  const handleWishlistClick = (event) => {
    event.preventDefault();
    event.stopPropagation();
    onToggleWishlist(card);
  };

  // Format sold count nicely
  const soldText = useMemo(() => {
    const count = Number(card.soldCount || 0);
    if (count >= 1000) {
      const formatted = (count / 1000).toFixed(1).replace(/\.0$/, "");
      return isIndo ? `${formatted}RB+ terjual` : `${formatted}k+ sold`;
    }
    if (count > 0) {
      return isIndo ? `${count} terjual` : `${count} sold`;
    }
    if (card.reviewCount > 0) {
      return isIndo ? `${card.reviewCount} ulasan` : `${card.reviewCount} reviews`;
    }
    return isIndo ? "Baru" : "New";
  }, [card.soldCount, card.reviewCount, isIndo]);

  const ratingValue = Number(card.rating || 0).toFixed(1);
  const storeName =
    card.storeName && card.storeName !== "Local store" ? card.storeName : "TP Preneurs";
  const statusTag = !card.isPurchasable
    ? (isIndo ? "Tidak Tersedia" : card.purchaseLabel || "Unavailable")
    : card.isDigital
      ? (isIndo ? "Produk Digital" : "Digital")
      : card.isService
        ? (isIndo ? "Layanan / Jasa" : "Service")
        : card.preOrder
          ? (card.preorderDays ? `Pre-Order ${card.preorderDays}h` : "Pre-Order")
          : null;

  return (
    <article className="tp-shopee-card">
      <Link to={card.href} className="tp-shopee-card__link" aria-label={`Detail ${card.name}`}>
        {/* Media Frame (1:1 aspect ratio) */}
        <div className="tp-shopee-card__media">
          {activeImage && !imageFailed ? (
            <img
              src={activeImage}
              alt={card.name}
              onError={handleImageError}
              loading="lazy"
              className="tp-shopee-card__img"
            />
          ) : (
            <div className="tp-shopee-card__fallback">
              <img
                src="/demo/placeholder-product.svg"
                alt={card.name}
                className="w-12 h-12 opacity-40"
              />
            </div>
          )}

          {/* Discount Tag (Promo only, top-right) */}
          {card.discount > 0 && (
            <span className="tp-shopee-badge-discount">
              -{card.discount}%
            </span>
          )}

          {/* Wishlist Floating Button */}
          <button
            type="button"
            className={`tp-shopee-card__wishlist ${isWishlisted ? "is-active" : ""}`}
            onClick={handleWishlistClick}
            aria-label={`${isWishlisted ? "Remove" : "Add"} wishlist`}
          >
            <Heart
              className={`w-3.5 h-3.5 ${
                isWishlisted ? "fill-red-500 text-red-500" : "tp-shopee-heart-idle"
              }`}
            />
          </button>
        </div>

        {/* Content Body */}
        <div className="tp-shopee-card__body">
          {/* Merchant Identity Row + Product Type / Status Pill */}
          <div className="tp-shopee-card__store-row">
            <div className="tp-shopee-card__store" title={storeName}>
              <Store className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>{storeName}</span>
            </div>
            {statusTag ? (
              <span
                className={`tp-shopee-badge-inline ${
                  !card.isPurchasable
                    ? "is-muted"
                    : card.isDigital
                      ? "is-digital"
                      : "is-preorder"
                }`}
              >
                {statusTag}
              </span>
            ) : null}
          </div>

          {/* Product Title */}
          <h3 className="tp-shopee-card__title">{card.name}</h3>

          {/* Price row */}
          <div className="tp-shopee-card__price-row">
            <span className="tp-shopee-card__price">
              {formatCurrency(card.price)}
            </span>
            {card.originalPrice > card.price && card.price > 0 && (
              <del className="tp-shopee-card__original-price">
                {formatCurrency(card.originalPrice)}
              </del>
            )}
          </div>

          {/* Social Proof (Rating & Sold) */}
          <div className="tp-shopee-card__social-row">
            <div className="tp-shopee-card__rating">
              <Star className="w-3 h-3 text-[#fe6f05] fill-[#fe6f05]" />
              <span>{ratingValue}</span>
            </div>
            <span className="tp-shopee-card__dot">•</span>
            <span className="tp-shopee-card__sold">{soldText}</span>
          </div>

          {/* Location & Quick Cart Action */}
          <div className="tp-shopee-card__footer">
            <div className="tp-shopee-card__meta">
              <span className="tp-shopee-card__city">
                <MapPin className="w-3 h-3 shrink-0" />
                <small>{card.storeCity || "Indonesia"}</small>
              </span>
            </div>

            {/* Quick View & Quick Add to Cart Buttons */}
            <div className="flex items-center gap-1.5">
              {typeof onQuickView === "function" ? (
                <button
                  type="button"
                  className="tp-shopee-card__quick-cart"
                  onClick={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    onQuickView(card);
                  }}
                  title={isIndo ? "Lihat Cepat" : "Quick View"}
                  aria-label={isIndo ? "Lihat Cepat" : "Quick View"}
                >
                  <Eye className="w-3.5 h-3.5" />
                </button>
              ) : null}
              {card.isPurchasable ? (
                <button
                  type="button"
                  className="tp-shopee-card__quick-cart"
                  onClick={handleQuickAdd}
                  title={
                    card.hasVariants
                      ? isIndo
                        ? "Pilih Varian Produk"
                        : "Select Product Options"
                      : isIndo
                        ? "Tambah ke Keranjang"
                        : "Add to Cart"
                  }
                  aria-label={
                    card.hasVariants
                      ? isIndo
                        ? "Pilih Varian Produk"
                        : "Select Product Options"
                      : isIndo
                        ? "Tambah ke Keranjang"
                        : "Add to Cart"
                  }
                >
                  {isAdding ? (
                    <span className="w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <ShoppingCartPlus className="w-3.5 h-3.5" />
                  )}
                </button>
              ) : (
                <span className="tp-shopee-card__unavailable">
                  {isIndo ? "Habis" : "Sold Out"}
                </span>
              )}
            </div>
          </div>
        </div>
      </Link>
    </article>
  );
}
