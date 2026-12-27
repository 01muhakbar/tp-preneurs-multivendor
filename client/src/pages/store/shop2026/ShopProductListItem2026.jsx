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
import { ShoppingCartPlus } from "./ShopProductCard2026.jsx";

export default function ShopProductListItem2026({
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
    if (unique.length > 0) return [...unique, "/demo/placeholder-product.svg"];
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
    <article className="tp-shopee-list-item">
      <Link to={card.href} className="tp-shopee-list-item__link" aria-label={`Detail ${card.name}`}>
        <div className="tp-shopee-list-item__media">
          {activeImage && !imageFailed ? (
            <img
              src={activeImage}
              alt={card.name}
              onError={handleImageError}
              loading="lazy"
              className="tp-shopee-list-item__img"
            />
          ) : (
            <div className="tp-shopee-card__fallback">
              <img
                src="/demo/placeholder-product.svg"
                alt={card.name}
                className="w-10 h-10 opacity-40"
              />
            </div>
          )}
          {card.discount > 0 && (
            <span className="tp-shopee-badge-discount">-{card.discount}%</span>
          )}
        </div>

        <div className="tp-shopee-list-item__content">
          <div className="tp-shopee-list-item__header">
            <div style={{ minWidth: 0 }}>
              <div className="flex flex-wrap items-center gap-2" style={{ marginBottom: 4 }}>
                <div className="tp-shopee-card__store">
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
              <h3 className="tp-shopee-list-item__title">{card.name}</h3>
            </div>
            <button
              type="button"
              className={`tp-shopee-list-item__wishlist ${isWishlisted ? "is-active" : ""}`}
              onClick={handleWishlistClick}
              aria-label={`${isWishlisted ? "Remove" : "Add"} wishlist`}
            >
              <Heart className={`w-4 h-4 ${isWishlisted ? "fill-red-500 text-red-500" : "tp-shopee-heart-idle"}`} />
            </button>
          </div>

          <div className="tp-shopee-list-item__price-row">
            <span className="tp-shopee-card__price">{formatCurrency(card.price)}</span>
            {card.originalPrice > card.price && card.price > 0 && (
              <del className="tp-shopee-card__original-price">{formatCurrency(card.originalPrice)}</del>
            )}
          </div>

          <div className="tp-shopee-list-item__meta-row">
            <div className="tp-shopee-card__rating">
              <Star className="w-3 h-3 text-[#fe6f05] fill-[#fe6f05]" />
              <span>{ratingValue}</span>
            </div>
            <span className="tp-shopee-card__dot">•</span>
            <span className="tp-shopee-card__sold">{soldText}</span>
            <span className="tp-shopee-card__dot">•</span>
            <span className="tp-shopee-card__city">
              <MapPin className="w-3 h-3 opacity-60" />
              <small>{card.storeCity || "Indonesia"}</small>
            </span>
          </div>
        </div>

        <div className="tp-shopee-list-item__actions flex items-center gap-2">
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
          {card.isPurchasable && (
            <button
              type="button"
              className="tp-shopee-btn-apply inline-flex items-center justify-center gap-1.5"
              onClick={handleQuickAdd}
            >
              {isAdding ? (
                "..."
              ) : (
                <>
                  <ShoppingCartPlus className="w-3.5 h-3.5" />
                  <span>
                    {card.hasVariants
                      ? isIndo
                        ? "Pilih Varian"
                        : "Options"
                      : isIndo
                        ? "Keranjang"
                        : "Cart"}
                  </span>
                </>
              )}
            </button>
          )}
        </div>
      </Link>
    </article>
  );
}
