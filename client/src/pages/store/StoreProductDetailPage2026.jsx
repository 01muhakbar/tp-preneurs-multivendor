import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  Award,
  BadgeCheck,
  Briefcase,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Download,
  Globe,
  Heart,
  Home,
  Leaf,
  Loader2,
  MapPin,
  MessageCircle,
  Minus,
  Package,
  PackageCheck,
  Plus,
  RotateCcw,
  SearchX,
  Share2,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Star,
  Store,
  Tag,
  Truck,
  Wallet,
  X,
  Zap,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import toast from "react-hot-toast";
import { useCart } from "../../hooks/useCart.ts";
import { resolveAssetUrl } from "../../lib/assetUrl.js";
import { useProduct, useProducts } from "../../storefront.jsx";
import { ensureProductImageUrl, resolveProductImageUrl } from "../../utils/productImage.js";
import { useStorefrontWishlist } from "../../utils/storefrontWishlist.js";
import { toPreferredWhatsAppLink } from "../../utils/storePublicIdentity.ts";
import { getStorePublicIdentityBySlug } from "../../api/storePublicIdentity.ts";
import { fetchStoreCoupons } from "../../api/storeCoupons.ts";
import { getStoreCustomization } from "../../api/public/storeCustomizationPublic.ts";
import {
  parseProductDescription,
  isDescriptionCollapsible,
} from "../../utils/productDescriptionParser.js";
import "./store-product-detail-2026.css";

const BENEFIT_ICON_MAP = {
  truck: Truck,
  clock: Clock,
  wallet: Wallet,
  returns: RotateCcw,
  shield: ShieldCheck,
  leaf: Leaf,
  pin: MapPin,
  sparkles: Sparkles,
  badge: BadgeCheck,
  award: Award,
  package: PackageCheck,
};

const DEFAULT_LIMIT = 12;

const text = (...values) => {
  for (const value of values) {
    const normalized = String(value ?? "").trim();
    if (normalized) return normalized;
  }
  return "";
};

const toNumber = (value, fallback = 0) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const toPositive = (value, fallback = 0) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

export const rupiah = (value) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(toNumber(value, 0));

export function CartPlusIcon({ className = "h-5 w-5", ...props }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      {...props}
    >
      <circle cx="8" cy="21" r="1" />
      <circle cx="19" cy="21" r="1" />
      <path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12" />
      <line x1="10.5" y1="11.5" x2="16.5" y2="11.5" />
      <line x1="13.5" y1="8.5" x2="13.5" y2="14.5" />
    </svg>
  );
}

export const normalizePayload = (payload) =>
  payload?.data?.data ?? payload?.data ?? payload?.product ?? payload ?? null;

export const normalizeArray = (payload, keys = []) => {
  if (Array.isArray(payload)) return payload;
  for (const key of keys) {
    if (Array.isArray(payload?.[key])) return payload[key];
    if (Array.isArray(payload?.data?.[key])) return payload.data[key];
  }
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.items)) return payload.items;
  return [];
};

export const getProductSlug = (product) =>
  text(product?.routeSlug, product?.slug, product?.seo?.slug, product?.id);

export const getProductName = (product) =>
  text(product?.name, product?.title, product?.productName, "Product");

export const getCategoryName = (product) =>
  text(product?.category?.name, product?.categoryName, product?.category?.title, "Umum");

export const getProductImages = (product) => {
  const candidates = [
    resolveProductImageUrl(product),
    product?.variantImage,
    product?.imageUrl,
    product?.image,
    product?.thumbnail,
    ...(Array.isArray(product?.images) ? product.images : []),
    ...(Array.isArray(product?.imagePaths) ? product.imagePaths : []),
    ...(Array.isArray(product?.imageUrls) ? product.imageUrls : []),
    ...(Array.isArray(product?.gallery)
      ? product.gallery.map((item) => item?.url ?? item?.imageUrl ?? item)
      : []),
  ];
  return Array.from(
    new Set(
      candidates
        .map((item) => ensureProductImageUrl(item))
        .filter(Boolean)
        .map((image) => resolveAssetUrl(image))
    )
  );
};

export const getBasePrice = (product) =>
  toPositive(product?.salePrice, 0) ||
  toPositive(product?.price, 0) ||
  toPositive(product?.finalPrice, 0);

export const getOriginalPrice = (product) =>
  toPositive(product?.originalPrice, 0) ||
  toPositive(product?.compareAtPrice, 0) ||
  toPositive(product?.regularPrice, 0) ||
  toPositive(product?.price, 0);

export const getDiscountPercent = (product) => {
  const explicit = toPositive(product?.discountPercent ?? product?.discount?.percent, 0);
  if (explicit) return Math.round(explicit);
  const price = getBasePrice(product);
  const original = getOriginalPrice(product);
  if (original > price && price > 0) return Math.round(((original - price) / original) * 100);
  return 0;
};

export const getRating = (product) =>
  Math.min(5, Math.max(0, toNumber(product?.ratingAvg ?? product?.averageRating ?? product?.rating, 0)));

export const getReviewCount = (product) =>
  Math.max(0, Math.round(toNumber(product?.reviewCount ?? product?.reviewsCount ?? product?.ratingCount, 0)));

export const getStock = (product, selectedVariant) => {
  if (selectedVariant && String(selectedVariant?.status || "").toLowerCase() === "inactive") {
    return 0;
  }
  const value =
    selectedVariant?.stock ??
    selectedVariant?.quantity ??
    selectedVariant?.availableStock ??
    product?.stock ??
    product?.availableStock;
  if (value === null || value === undefined || String(value).trim() === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.max(0, Math.round(parsed)) : null;
};

export const getUnit = (product) =>
  text(product?.unit, product?.weight ? `${product.weight} kg` : "", product?.tags?.unit, "1 pcs");

export const getProductDescription = (product) =>
  text(product?.description, product?.shortDescription, product?.details, "");

export const getReviews = (product) => {
  const raw = normalizeArray(product?.reviews, ["items", "reviews"]);
  return raw.map((review, index) => ({
    id: review?.id ?? `review-${index}`,
    name: text(review?.user?.name, review?.customer?.name, review?.name, review?.author, `Pelanggan ${index + 1}`),
    rating: Math.min(5, Math.max(1, toNumber(review?.rating, 5))),
    date: review?.createdAt
      ? new Date(review.createdAt).toLocaleDateString("id-ID", {
          day: "numeric",
          month: "short",
          year: "numeric",
        })
      : "",
    comment: text(review?.comment, review?.review),
    sellerReply: text(review?.sellerReply, review?.reply),
    images: (Array.isArray(review?.images) ? review.images : [])
      .map((image) => resolveAssetUrl(image))
      .filter(Boolean)
      .slice(0, 4),
  }));
};

const selectionKey = (attributeId, valueId, value) =>
  `${attributeId}:${String(valueId ?? value ?? "").trim().toLowerCase()}`;

export const normalizeVariationGroups = (product) => {
  const raw = product?.variations || product?.variationOptions || product?.options;
  const groups = [];

  if (raw && !Array.isArray(raw) && Array.isArray(raw.selectedAttributes)) {
    const valueGroups = Array.isArray(raw.selectedAttributeValues) ? raw.selectedAttributeValues : [];
    raw.selectedAttributes.forEach((attribute, index) => {
      const attributeId = Number(attribute?.id ?? attribute?.attributeId ?? index + 1);
      const valuesEntry = valueGroups.find((item) => Number(item?.attributeId) === attributeId);
      const options = (Array.isArray(valuesEntry?.values) ? valuesEntry.values : [])
        .map((option, optionIndex) => {
          const label = text(option?.label, option?.value);
          if (!label) return null;
          return {
            id: `${attributeId}-${optionIndex}`,
            value: label,
            valueId: option?.id ?? option?.valueId ?? null,
            selectionKey: selectionKey(attributeId, option?.id ?? option?.valueId, label),
          };
        })
        .filter(Boolean);
      if (options.length > 0) {
        groups.push({
          id: String(attributeId),
          attributeId,
          label: text(attribute?.name, attribute?.label, `Pilihan ${index + 1}`),
          options,
        });
      }
    });
    return groups;
  }

  return (Array.isArray(raw) ? raw : [])
    .map((group, index) => {
      const attributeId = Number(group?.attributeId ?? group?.id ?? index + 1);
      const options = normalizeArray(group?.options ?? group?.values, ["items", "options", "values"])
        .map((option, optionIndex) => {
          const label = text(option?.label, option?.value, option?.name, option);
          if (!label) return null;
          return {
            id: `${attributeId}-${optionIndex}`,
            value: label,
            valueId: option?.id ?? option?.valueId ?? null,
            selectionKey: selectionKey(attributeId, option?.id ?? option?.valueId, label),
          };
        })
        .filter(Boolean);
      if (options.length === 0) return null;
      return {
        id: String(attributeId),
        attributeId,
        label: text(group?.label, group?.name, group?.attributeName, `Pilihan ${index + 1}`),
        options,
      };
    })
    .filter(Boolean);
};

export const normalizeVariants = (product) => {
  const raw =
    product?.variants ||
    product?.variantOptions ||
    product?.variationItems ||
    product?.variations?.variants ||
    [];
  return (Array.isArray(raw) ? raw : []).map((variant, index) => {
    const selections = normalizeArray(variant?.selections, ["items", "selections"]).map((selection) => {
      const attributeId = Number(selection?.attributeId ?? selection?.id);
      const value = text(selection?.value, selection?.label, selection?.name);
      return {
        attributeId,
        attributeName: text(selection?.attributeName, selection?.name),
        valueId: selection?.valueId ?? null,
        value,
        selectionKey: selectionKey(attributeId, selection?.valueId, value),
      };
    });
    const combinationKey =
      text(variant?.combinationKey) || selections.map((selection) => selection.selectionKey).join("|");
    return {
      ...variant,
      id: variant?.id ?? `variant-${index}`,
      combinationKey,
      selections,
      variantKey: text(variant?.variantKey, combinationKey),
      variantLabel: text(variant?.combination, variant?.label, selections.map((item) => item.value).join(" / ")),
      sku: text(variant?.sku),
      barcode: text(variant?.barcode),
      price: variant?.price ?? variant?.regularPrice ?? null,
      salePrice: variant?.salePrice ?? variant?.sellingPrice ?? null,
      stock: variant?.stock ?? variant?.quantity ?? variant?.availableStock ?? null,
      image: ensureProductImageUrl(variant?.image ?? variant?.variantImage ?? ""),
    };
  });
};

export const resolveSelectedVariant = (product, selectedOptions) => {
  const variants = normalizeVariants(product);
  if (variants.length === 0) return null;
  const selectedValues = Object.values(selectedOptions || {}).map((item) => String(item).toLowerCase());
  if (selectedValues.length === 0) return null;
  return (
    variants.find((variant) =>
      variant.selections.length > 0
        ? variant.selections.every((selection) => selectedValues.includes(String(selection.selectionKey).toLowerCase()))
        : String(variant.combinationKey || "").toLowerCase() === selectedValues.join("|")
    ) || null
  );
};

export const getSelectedPrice = (product, selectedVariant) =>
  toPositive(selectedVariant?.salePrice, 0) ||
  toPositive(selectedVariant?.price, 0) ||
  getBasePrice(product);

export const getSelectedOriginalPrice = (product, selectedVariant) =>
  toPositive(selectedVariant?.price, 0) || getOriginalPrice(product);

export const isPurchasable = (product, selectedVariant, quantity) => {
  if (product?.purchaseState && product.purchaseState.isPurchasable === false) return false;
  const groups = normalizeVariationGroups(product);
  if (groups.length > 0 && !selectedVariant) return false;
  if (selectedVariant && String(selectedVariant?.status || "").toLowerCase() === "inactive") return false;
  const stock = getStock(product, selectedVariant);
  if (stock !== null && stock <= 0) return false;
  if (stock !== null && quantity > stock) return false;
  return true;
};

export const isOptionAvailable = (product, group, option, selectedOptions = {}) => {
  const allVariants = normalizeVariants(product);
  if (allVariants.length === 0) return true;

  const otherSelectedKeys = Object.entries(selectedOptions || {})
    .filter(([grpId]) => String(grpId) !== String(group.id))
    .map(([, selKey]) => String(selKey).toLowerCase())
    .filter(Boolean);

  const matchingVariants = allVariants.filter((variant) => {
    const variantKeys = (variant.selections || []).map((s) => String(s.selectionKey).toLowerCase());
    const matchesThisOption = variantKeys.includes(String(option.selectionKey).toLowerCase());
    if (!matchesThisOption) return false;

    return otherSelectedKeys.every((otherKey) => variantKeys.includes(otherKey));
  });

  if (matchingVariants.length === 0) {
    const anyMatching = allVariants.filter((v) =>
      (v.selections || []).some((s) => String(s.selectionKey).toLowerCase() === String(option.selectionKey).toLowerCase())
    );
    return anyMatching.some((v) => v.status !== "inactive" && (v.stock === null || v.stock > 0));
  }

  return matchingVariants.some((v) => v.status !== "inactive" && (v.stock === null || v.stock > 0));
};

/* Reusable Touch & Mouse Swipe Slider Hook for PDP Hero Gallery & Lightbox */
function useSwipeSlider({
  itemCount,
  activeIndex,
  onChangeIndex,
  disabled = false,
  minSwipeDistance = 40,
}) {
  const [dragOffset, setDragOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const startXRef = useRef(0);
  const startYRef = useRef(0);
  const currentDxRef = useRef(0);
  const directionRef = useRef(null); // 'horizontal' | 'vertical' | null
  const isPointerDownRef = useRef(false);
  const hasMovedRef = useRef(false);
  const wasDraggingRef = useRef(false);

  const resetState = () => {
    isPointerDownRef.current = false;
    directionRef.current = null;
    currentDxRef.current = 0;
    setDragOffset(0);
    setIsDragging(false);
  };

  const handleTouchStart = (e) => {
    if (disabled || itemCount <= 1 || e.touches.length !== 1) return;
    startXRef.current = e.touches[0].clientX;
    startYRef.current = e.touches[0].clientY;
    currentDxRef.current = 0;
    directionRef.current = null;
    hasMovedRef.current = false;
    isPointerDownRef.current = true;
    setIsDragging(false);
    setDragOffset(0);
  };

  const handleTouchMove = (e) => {
    if (!isPointerDownRef.current || disabled || itemCount <= 1) return;
    const currentX = e.touches[0].clientX;
    const currentY = e.touches[0].clientY;
    const dx = currentX - startXRef.current;
    const dy = currentY - startYRef.current;

    if (!directionRef.current) {
      if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) {
        directionRef.current = "horizontal";
        setIsDragging(true);
      } else if (Math.abs(dy) > 8 && Math.abs(dy) >= Math.abs(dx)) {
        directionRef.current = "vertical";
        isPointerDownRef.current = false;
        return;
      }
    }

    if (directionRef.current === "horizontal") {
      if (e.cancelable) e.preventDefault();
      hasMovedRef.current = true;
      currentDxRef.current = dx;

      // Elastic resistance at boundaries
      let effectiveDx = dx;
      if ((activeIndex === 0 && dx > 0) || (activeIndex === itemCount - 1 && dx < 0)) {
        effectiveDx = dx * 0.3;
      }
      setDragOffset(effectiveDx);
    }
  };

  const handleTouchEnd = () => {
    if (!isPointerDownRef.current && !directionRef.current) return;
    const dx = currentDxRef.current;

    if (directionRef.current === "horizontal") {
      if (hasMovedRef.current) {
        wasDraggingRef.current = true;
        setTimeout(() => {
          wasDraggingRef.current = false;
        }, 80);
      }
      if (Math.abs(dx) >= minSwipeDistance) {
        if (dx < 0 && activeIndex < itemCount - 1) {
          onChangeIndex(activeIndex + 1);
        } else if (dx > 0 && activeIndex > 0) {
          onChangeIndex(activeIndex - 1);
        }
      }
    }

    resetState();
  };

  const handleMouseDown = (e) => {
    if (disabled || itemCount <= 1 || e.button !== 0) return;
    startXRef.current = e.clientX;
    startYRef.current = e.clientY;
    currentDxRef.current = 0;
    directionRef.current = null;
    hasMovedRef.current = false;
    isPointerDownRef.current = true;
    setIsDragging(false);
    setDragOffset(0);
  };

  const handleMouseMove = (e) => {
    if (!isPointerDownRef.current || disabled || itemCount <= 1) return;
    const dx = e.clientX - startXRef.current;
    const dy = e.clientY - startYRef.current;

    if (!directionRef.current) {
      if (Math.abs(dx) > 6) {
        directionRef.current = "horizontal";
        setIsDragging(true);
      }
    }

    if (directionRef.current === "horizontal") {
      hasMovedRef.current = true;
      currentDxRef.current = dx;
      let effectiveDx = dx;
      if ((activeIndex === 0 && dx > 0) || (activeIndex === itemCount - 1 && dx < 0)) {
        effectiveDx = dx * 0.3;
      }
      setDragOffset(effectiveDx);
    }
  };

  const handleMouseUp = () => {
    if (!isPointerDownRef.current) return;
    handleTouchEnd();
  };

  return {
    dragOffset,
    isDragging,
    wasDraggingRef,
    swipeHandlers: {
      onTouchStart: handleTouchStart,
      onTouchMove: handleTouchMove,
      onTouchEnd: handleTouchEnd,
      onTouchCancel: handleTouchEnd,
      onMouseDown: handleMouseDown,
      onMouseMove: handleMouseMove,
      onMouseUp: handleMouseUp,
      onMouseLeave: handleMouseUp,
    },
  };
}

/* Lightbox Component with 1/N counter & Touch/Mouse Swipe Slider */
function ProductImageLightbox({ images, activeIndex, onChangeIndex, onClose, productName }) {
  const [zoom, setZoom] = useState(1);
  const activeImage = images[activeIndex] || "";

  useEffect(() => {
    setZoom(1);
  }, [activeIndex]);

  const { dragOffset, isDragging, wasDraggingRef, swipeHandlers } = useSwipeSlider({
    itemCount: images.length,
    activeIndex,
    onChangeIndex,
    disabled: zoom > 1,
  });

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Escape") onClose();
      if (event.key === "ArrowLeft" && images.length > 1) {
        onChangeIndex((activeIndex - 1 + images.length) % images.length);
      }
      if (event.key === "ArrowRight" && images.length > 1) {
        onChangeIndex((activeIndex + 1) % images.length);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeIndex, images.length, onChangeIndex, onClose]);

  if (!activeImage && images.length === 0) return null;

  return (
    <div
      className="fixed inset-0 z-[150] flex items-center justify-center bg-slate-950/95 p-4 select-none"
      onClick={onClose}
    >
      <button
        type="button"
        onClick={onClose}
        className="absolute right-4 top-4 z-30 inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white transition hover:bg-white/20"
      >
        <X className="h-5 w-5" />
      </button>

      {/* Counter Pill in Lightbox */}
      <div className="absolute top-5 left-6 z-30 rounded-full bg-slate-900/80 px-4 py-1.5 text-xs font-bold text-white backdrop-blur">
        {activeIndex + 1} / {images.length}
      </div>

      <div className="absolute top-4 left-1/2 z-30 flex -translate-x-1/2 gap-2">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setZoom((z) => Math.max(z - 0.5, 1));
          }}
          disabled={zoom <= 1}
          className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white transition hover:bg-white/20 disabled:opacity-30"
        >
          <ZoomOut className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setZoom((z) => Math.min(z + 0.5, 3));
          }}
          disabled={zoom >= 3}
          className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white transition hover:bg-white/20 disabled:opacity-30"
        >
          <ZoomIn className="h-4 w-4" />
        </button>
      </div>

      {images.length > 1 && (
        <>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onChangeIndex((activeIndex - 1 + images.length) % images.length);
            }}
            className="absolute left-4 top-1/2 z-30 inline-flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white transition hover:bg-white/20"
          >
            <ChevronLeft className="h-6 w-6" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onChangeIndex((activeIndex + 1) % images.length);
            }}
            className="absolute right-4 top-1/2 z-30 inline-flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white transition hover:bg-white/20"
          >
            <ChevronRight className="h-6 w-6" />
          </button>
        </>
      )}

      {zoom > 1 ? (
        <div className="h-full w-full overflow-auto" onClick={(e) => e.stopPropagation()}>
          <div className="flex min-h-full min-w-full items-center justify-center">
            <img
              src={activeImage}
              alt={productName || "Product"}
              className="transition-all duration-200 cursor-zoom-out select-none"
              style={{
                height: `${85 * zoom}vh`,
                maxWidth: "none",
                objectFit: "contain",
              }}
              onClick={() => setZoom(1)}
            />
          </div>
        </div>
      ) : (
        <div
          className="h-full w-full overflow-hidden touch-pan-y"
          onClick={(e) => e.stopPropagation()}
          {...swipeHandlers}
        >
          <div
            className={`flex h-full w-full items-center ${
              isDragging ? "" : "transition-transform duration-300 ease-out"
            }`}
            style={{
              transform: `translateX(calc(-${activeIndex * 100}% + ${dragOffset}px))`,
            }}
          >
            {images.map((img, idx) => (
              <div
                key={`lightbox-slide-${idx}`}
                className="flex h-full w-full shrink-0 items-center justify-center p-4 cursor-zoom-in"
                onClick={() => {
                  if (!wasDraggingRef.current) {
                    setZoom(2);
                  }
                }}
              >
                <img
                  src={img}
                  alt={`${productName || "Product"} - ${idx + 1}`}
                  className="max-h-[85vh] max-w-full object-contain pointer-events-none select-none transition-all duration-200"
                  draggable={false}
                />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/* Stepper Component */
function QuantityStepper({ quantity, stock, disabled, onDecrease, onIncrease, onChange }) {
  return (
    <div className="inline-flex h-9 items-center rounded-lg border border-slate-200 bg-white dark:border-white/10 dark:bg-slate-900">
      <button
        type="button"
        onClick={onDecrease}
        disabled={disabled || quantity <= 1}
        className="inline-flex h-9 w-9 items-center justify-center text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:text-slate-300 dark:hover:bg-slate-800"
      >
        <Minus className="h-3.5 w-3.5" />
      </button>
      <input
        type="text"
        inputMode="numeric"
        pattern="[0-9]*"
        aria-label="Jumlah produk"
        value={quantity}
        onChange={(e) => {
          const val = Number(e.target.value.replace(/[^\d]/g, "")) || 1;
          onChange(stock !== null ? Math.min(stock, Math.max(1, val)) : Math.max(1, val));
        }}
        disabled={disabled}
        className="h-full w-12 border-0 bg-transparent text-center text-sm font-bold text-slate-900 outline-none dark:text-white"
      />
      <button
        type="button"
        onClick={onIncrease}
        disabled={disabled || (stock !== null && quantity >= stock)}
        className="inline-flex h-9 w-9 items-center justify-center text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:text-slate-300 dark:hover:bg-slate-800"
      >
        <Plus className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

export default function StoreProductDetailPage2026() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const cart = useCart();
  const wishlist = useStorefrontWishlist();
  const { t, i18n } = useTranslation();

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
    if (String(activeLang || "").toLowerCase().startsWith("id")) return true;
    if (typeof window !== "undefined") {
      const stored = localStorage.getItem("store_language");
      if (stored === "Indonesia" || stored === "id") return true;
      if (stored === "English" || stored === "en") return false;
      const i18nLng = localStorage.getItem("i18nextLng");
      if (i18nLng?.startsWith("id")) return true;
    }
    return false;
  }, [activeLang]);

  const productQuery = useProduct(slug);
  const product = normalizePayload(productQuery.data);

  const [quantity, setQuantity] = useState(1);
  const [selectedOptions, setSelectedOptions] = useState({});
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [isDescExpanded, setIsDescExpanded] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [activeReviewFilter, setActiveReviewFilter] = useState("all");
  const [showAllReviews, setShowAllReviews] = useState(false);
  const [trustModalTopic, setTrustModalTopic] = useState(null);

  const variationGroups = useMemo(() => normalizeVariationGroups(product), [product]);
  const selectedVariant = useMemo(
    () => resolveSelectedVariant(product, selectedOptions),
    [product, selectedOptions]
  );

  useEffect(() => {
    if (selectedVariant?.image) {
      setActiveImageIndex(0);
    }
  }, [selectedVariant?.image]);

  const images = useMemo(() => {
    const variantImage = selectedVariant?.image ? [selectedVariant.image] : [];
    const all = Array.from(new Set([...variantImage, ...getProductImages(product)]));
    return all.length > 0 ? all : [""];
  }, [product, selectedVariant]);

  const rawDescription = useMemo(() => getProductDescription(product), [product]);
  const parsedDescriptionHtml = useMemo(
    () => parseProductDescription(rawDescription),
    [rawDescription]
  );
  const isDescCollapsible = useMemo(
    () => isDescriptionCollapsible(rawDescription),
    [rawDescription]
  );

  const {
    dragOffset: heroDragOffset,
    isDragging: isHeroDragging,
    wasDraggingRef: wasHeroDraggingRef,
    swipeHandlers: heroSwipeHandlers,
  } = useSwipeSlider({
    itemCount: images.length,
    activeIndex: activeImageIndex,
    onChangeIndex: setActiveImageIndex,
  });

  const activeImage = images[activeImageIndex] || images[0] || "";
  const price = getSelectedPrice(product, selectedVariant);
  const originalPrice = getSelectedOriginalPrice(product, selectedVariant);
  const discount =
    originalPrice > price
      ? Math.round(((originalPrice - price) / originalPrice) * 100)
      : getDiscountPercent(product);
  const stock = getStock(product, selectedVariant);
  const canPurchase = isPurchasable(product, selectedVariant, quantity);
  const rating = getRating(product);
  const reviewCount = getReviewCount(product);
  const reviews = useMemo(() => getReviews(product), [product]);

  const productId = product?.id ?? product?.productId;
  const isWishlisted = wishlist.isWishlisted(productId);

  const storeInfo = product?.sellerInfo || product?.store || {};
  const storeName = text(storeInfo?.name, product?.storeName, "Toko Penjual");

  useEffect(() => {
    if (typeof document === "undefined" || !product?.name) return;
    const productSeoTitle = text(product?.seo?.metaTitle);
    document.title =
      productSeoTitle || `${product.name}${storeName ? ` - ${storeName}` : ""} | TP PRENEURS`;
  }, [product?.name, product?.seo?.metaTitle, storeName]);
  const storeSlug = text(storeInfo?.slug, product?.storeSlug, product?.store?.slug);
  const storeCity = text(product?.store?.city, storeInfo?.city, "");
  const storeLogo = resolveAssetUrl(storeInfo?.logoUrl || product?.store?.logoUrl);

  const productType = String(
    product?.productType ||
      product?.seo?.productType ||
      (product?.isDigital ? "digital" : product?.isService ? "service" : "physical")
  ).toLowerCase();
  const isDigitalProduct = productType === "digital" || Boolean(product?.isDigital);
  const isServiceProduct = productType === "service" || Boolean(product?.isService);
  const isPhysicalProduct = !isDigitalProduct && !isServiceProduct;

  const mediaDetailsMap = useMemo(() => {
    const raw =
      (product?.mediaDetails && typeof product.mediaDetails === "object"
        ? product.mediaDetails
        : product?.seo?.mediaDetails && typeof product.seo.mediaDetails === "object"
          ? product.seo.mediaDetails
          : {}) || {};
    const mapped = {};
    Object.entries(raw).forEach(([key, val]) => {
      if (val && typeof val === "object") {
        mapped[key] = val;
        mapped[resolveAssetUrl(key)] = val;
      }
    });
    return mapped;
  }, [product?.mediaDetails, product?.seo?.mediaDetails]);

  const activeImageMeta = activeImage ? mediaDetailsMap[activeImage] || null : null;

  const identityQuery = useQuery({
    queryKey: ["storefront", "identity", storeSlug],
    queryFn: () => getStorePublicIdentityBySlug(storeSlug),
    enabled: Boolean(storeSlug),
    staleTime: 60 * 1000,
  });

  const storeSummary = identityQuery.data?.data?.summary;
  const storeRatingAverage =
    storeSummary?.ratingAverage !== undefined && storeSummary?.ratingAverage !== null
      ? Number(storeSummary.ratingAverage)
      : storeInfo?.ratingAverage !== undefined && storeInfo?.ratingAverage !== null
        ? Number(storeInfo.ratingAverage)
        : rating;
  const storeRatingCount =
    storeSummary?.ratingCount !== undefined && storeSummary?.ratingCount !== null
      ? Number(storeSummary.ratingCount)
      : storeInfo?.ratingCount !== undefined && storeInfo?.ratingCount !== null
        ? Number(storeInfo.ratingCount)
        : reviewCount;
  const storeProductCount =
    storeSummary?.productCount !== undefined && storeSummary?.productCount !== null
      ? Number(storeSummary.productCount)
      : storeInfo?.productCount != null
        ? Number(storeInfo.productCount)
        : 1;
  const storeResponseRate =
    storeSummary?.responseRate !== undefined && storeSummary?.responseRate !== null
      ? Number(storeSummary.responseRate)
      : storeInfo?.responseRate !== undefined && storeInfo?.responseRate !== null
        ? Number(storeInfo.responseRate)
        : null;

  const filteredReviews = useMemo(() => {
    if (!reviews || reviews.length === 0) return [];
    if (activeReviewFilter === "photo") {
      return reviews.filter((r) => Array.isArray(r.images) && r.images.length > 0);
    }
    if (activeReviewFilter === "5star") return reviews.filter((r) => r.rating === 5);
    if (activeReviewFilter === "4star") return reviews.filter((r) => r.rating === 4);
    if (activeReviewFilter === "3star") return reviews.filter((r) => r.rating === 3);
    if (activeReviewFilter === "2star") return reviews.filter((r) => r.rating === 2);
    if (activeReviewFilter === "1star") return reviews.filter((r) => r.rating === 1);
    return reviews;
  }, [reviews, activeReviewFilter]);

  /* Store Coupons Query for Real Store Voucher Pricing */
  const storeId = product?.storeId ?? storeInfo?.storeId ?? product?.store?.id ?? null;
  const couponsQuery = useQuery({
    queryKey: ["storefront", "coupons", storeId, storeSlug, "STORE"],
    queryFn: () =>
      fetchStoreCoupons({
        storeId: storeId || undefined,
        storeSlug: storeSlug || undefined,
        scopeType: "STORE",
      }),
    enabled: Boolean(storeId || storeSlug),
    staleTime: 60 * 1000,
  });

  const availableCoupons = useMemo(() => {
    const list = couponsQuery.data?.data;
    if (!Array.isArray(list)) return [];
    const now = new Date();
    return list.filter((c) => {
      if (!c || !c.code || c.published === false) return false;
      if (c.status && c.status.code !== "ACTIVE") return false;
      if (c.isPubliclyRedeemable === false) return false;
      // MUST be a store voucher for THIS specific store, NOT a platform voucher
      if (c.scopeType === "PLATFORM" || (!c.storeId && !c.store)) return false;
      if (c.storeId && storeId && Number(c.storeId) !== Number(storeId)) return false;
      if (c.store?.slug && storeSlug && c.store.slug !== storeSlug) return false;
      if (c.startsAt && new Date(c.startsAt) > now) return false;
      if (c.expiresAt && new Date(c.expiresAt) < now) return false;
      return true;
    });
  }, [couponsQuery.data, storeId, storeSlug]);

  const bestVoucher = useMemo(() => {
    if (!availableCoupons.length || !price) return null;
    let best = null;
    let maxSaving = 0;
    for (const c of availableCoupons) {
      const minSpend = Number(c.minSpend) || 0;
      if (price < minSpend) continue;

      const discountType = String(c.discountType || "").toLowerCase();
      const amount = Number(c.amount || c.discountValue || 0);
      let saving = 0;
      if (discountType === "percent" || discountType === "percentage") {
        saving = Math.round((price * amount) / 100);
        const maxDiscount = Number(c.maxDiscount);
        if (Number.isFinite(maxDiscount) && maxDiscount > 0) {
          saving = Math.min(saving, maxDiscount);
        }
      } else {
        saving = Math.min(price, amount);
      }

      if (saving > maxSaving) {
        maxSaving = saving;
        best = { ...c, saving };
      }
    }
    return best;
  }, [availableCoupons, price]);

  const hasVoucher = Boolean(bestVoucher && bestVoucher.saving > 0);
  const voucherDiscount = hasVoucher ? bestVoucher.saving : 0;
  const priceWithVoucher = hasVoucher ? Math.max(0, price - voucherDiscount) : price;

  const rawWhatsApp =
    (isServiceProduct && product?.serviceContactWhatsapp) ||
    storeInfo?.chatHref ||
    storeInfo?.whatsapp ||
    storeInfo?.phone ||
    product?.store?.whatsapp ||
    product?.store?.phone;
  const defaultChatText = product?.name
    ? `Halo ${storeName}, saya tertarik dengan produk "${product.name}" di TP Preneurs.`
    : `Halo ${storeName}, saya tertarik dengan produk di toko Anda di TP Preneurs.`;
  const whatsappChatHref = rawWhatsApp
    ? toPreferredWhatsAppLink(rawWhatsApp, "", defaultChatText)
    : null;

  /* Fetch other products from the same store */
  const storeProductsQuery = useProducts({
    storeSlug: storeSlug || undefined,
    limit: 8,
    page: 1,
    enabled: Boolean(storeSlug),
  });

  const storeOtherProducts = useMemo(() => {
    const currentSlug = getProductSlug(product);
    return normalizeArray(storeProductsQuery.data, ["items", "products", "rows"])
      .filter((item) => getProductSlug(item) !== currentSlug)
      .slice(0, 6);
  }, [product, storeProductsQuery.data]);

  /* Recommendations query ("Kamu Mungkin Juga Suka") */
  const recsQuery = useProducts({
    category: product ? getCategoryName(product) : undefined,
    limit: DEFAULT_LIMIT,
    page: 1,
    sort: "featured",
    enabled: Boolean(product),
    keepPreviousData: true,
  });

  const recommendations = useMemo(() => {
    const currentSlug = getProductSlug(product);
    return normalizeArray(recsQuery.data, ["items", "products", "rows"])
      .filter((item) => getProductSlug(item) !== currentSlug)
      .slice(0, 6);
  }, [product, recsQuery.data]);

  /* Store Customization Query for Product Slug Page (Summary Badges & Trust Highlights) */
  const customizationQuery = useQuery({
    queryKey: ["store-customization-pdp", isIndo ? "id" : "en"],
    queryFn: () =>
      getStoreCustomization({
        lang: isIndo ? "id" : "en",
        include: "productSlugPage",
      }),
    staleTime: 60 * 1000,
  });

  const rightBoxData =
    customizationQuery.data?.customization?.productSlugPage?.rightBox ||
    customizationQuery.data?.productSlugPage?.rightBox;

  const isRightBoxEnabled = rightBoxData ? Boolean(rightBoxData.enabled !== false) : true;

  const summaryLabels = useMemo(() => {
    if (!rightBoxData?.summaryLabels || !Array.isArray(rightBoxData.summaryLabels)) return [];
    return rightBoxData.summaryLabels.filter((l) => l && l.visible && l.title);
  }, [rightBoxData]);

  const customBenefitItems = useMemo(() => {
    const list = rightBoxData?.items || rightBoxData?.benefitItems;
    if (!Array.isArray(list)) return [];
    return list.filter((it) => it && it.visible && (it.title || it.message));
  }, [rightBoxData]);

  useEffect(() => {
    const defaults = {};
    variationGroups.forEach((group) => {
      if (group.options[0]) defaults[group.id] = group.options[0].selectionKey;
    });
    setSelectedOptions(defaults);
    setQuantity(1);
    setActiveImageIndex(0);
    setIsDescExpanded(false);
    setActiveReviewFilter("all");
    setShowAllReviews(false);
    setTrustModalTopic(null);
  }, [getProductSlug(product), variationGroups.length]);

  const handleShareProduct = async () => {
    const shareUrl = typeof window !== "undefined" ? window.location.href : "";
    const shareTitle = getProductName(product);
    try {
      if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
        await navigator.share({
          title: shareTitle,
          text: isIndo
            ? `Lihat ${shareTitle} di TP Preneurs`
            : `Check out ${shareTitle} on TP Preneurs`,
          url: shareUrl,
        });
        return;
      }
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        toast.success(isIndo ? "Tautan produk berhasil disalin." : "Product link copied to clipboard.");
      }
    } catch (error) {
      if (error?.name !== "AbortError") {
        toast.error(isIndo ? "Gagal membagikan tautan produk." : "Unable to share product link.");
      }
    }
  };

  const handleWishlistToggle = () => {
    wishlist.toggle({
      id: productId,
      productId: productId,
      slug: getProductSlug(product),
      name: getProductName(product),
      category: getCategoryName(product),
      price,
      originalPrice,
      imageUrl: activeImage,
      rating,
      reviewCount,
      stock,
      storeId: product?.storeId ?? storeInfo?.storeId ?? null,
      storeSlug,
    });
  };

  const buildSnapshot = (item, variant = null) => {
    const image = (variant?.image ? ensureProductImageUrl(variant.image) : "") || getProductImages(item)[0] || "";
    return {
      name: getProductName(item),
      price: getSelectedPrice(item, variant),
      imageUrl: image,
      stock: getStock(item, variant),
      slug: getProductSlug(item),
      storeId: item?.storeId ?? item?.store?.id ?? null,
      storeName: text(item?.storeName, item?.store?.name, item?.sellerInfo?.name),
      storeSlug: text(item?.storeSlug, item?.store?.slug),
      category: getCategoryName(item),
      variantKey: variant?.variantKey ?? variant?.combinationKey ?? null,
      variantLabel: variant?.variantLabel ?? null,
      variantSku: variant?.sku ?? null,
    };
  };

  const hasIncompleteVariants = variationGroups.length > 0 && !selectedVariant;

  const handleAddToCart = async () => {
    if (hasIncompleteVariants) {
      toast(isIndo ? "Silakan pilih opsi varian produk terlebih dahulu." : "Please select product options first.");
      return;
    }
    if (!canPurchase) return;
    setIsAdding(true);
    try {
      const added = await cart.add(Number(product.id), quantity, buildSnapshot(product, selectedVariant));
      if (added !== false) {
        toast.success(
          isIndo
            ? `${getProductName(product)} (${quantity}) ditambahkan ke keranjang.`
            : `${getProductName(product)} (${quantity}) added to cart.`
        );
      } else {
        toast.error(isIndo ? "Gagal menambahkan ke keranjang." : "Failed to add product to cart.");
      }
    } finally {
      setTimeout(() => setIsAdding(false), 300);
    }
  };

  const handleBuyNow = async () => {
    if (hasIncompleteVariants) {
      toast(isIndo ? "Silakan pilih opsi varian produk terlebih dahulu." : "Please select product options first.");
      return;
    }
    if (!canPurchase) return;
    setIsAdding(true);
    try {
      const ok = await cart.add(Number(product.id), quantity, buildSnapshot(product, selectedVariant));
      if (ok) {
        const isPlatform =
          bestVoucher &&
          (bestVoucher.scopeType === "PLATFORM" ||
            !bestVoucher.storeId ||
            bestVoucher.storeId === null);

        const autoCouponPayload =
          hasVoucher && bestVoucher
            ? {
                code: bestVoucher.code,
                discountAmount: bestVoucher.saving,
                discountType: bestVoucher.discountType || "percent",
                discountValue: bestVoucher.amount || bestVoucher.discountValue || 0,
                minSpend: Number(bestVoucher.minSpend) || 0,
                maxDiscount: Number(bestVoucher.maxDiscount) || 0,
                scopeType: isPlatform ? "PLATFORM" : "STORE",
                storeId: bestVoucher.storeId || storeId,
                storeSlug: storeSlug,
              }
            : null;

        if (autoCouponPayload) {
          try {
            sessionStorage.setItem("tp_auto_coupon", JSON.stringify(autoCouponPayload));
          } catch (_) {}
        }

        navigate("/cart", {
          state: {
            autoApplyCoupon: autoCouponPayload,
          },
        });
      }
    } finally {
      setTimeout(() => setIsAdding(false), 400);
    }
  };

  if (productQuery.isLoading) {
    return (
      <div className="pdp26-container px-4 py-8">
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="h-[480px] animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
          <div className="space-y-4">
            <div className="h-8 w-3/4 animate-pulse rounded-lg bg-slate-200 dark:bg-slate-800" />
            <div className="h-12 w-1/2 animate-pulse rounded-lg bg-slate-200 dark:bg-slate-800" />
            <div className="h-28 animate-pulse rounded-2xl bg-slate-100 dark:bg-slate-900" />
          </div>
        </div>
      </div>
    );
  }

  if (productQuery.isError || !product) {
    return (
      <div className="pdp26-container px-4 py-16 text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[var(--pdp-navy)]/10 text-[var(--pdp-navy)]">
          <SearchX className="h-8 w-8" />
        </div>
        <h1 className="mt-4 text-2xl font-black text-slate-900 dark:text-white">
          {t("productDetail.notFound")}
        </h1>
        <p className="mt-2 text-sm text-slate-500">{t("productDetail.tryAnother")}</p>
        <Link
          to="/shop"
          className="mt-6 inline-flex h-11 items-center justify-center rounded-xl bg-[var(--pdp-navy)] px-6 text-sm font-bold text-white transition hover:bg-[#023b68]"
        >
          {t("productDetail.backToShop")}
        </Link>
      </div>
    );
  }

  const categoryName = getCategoryName(product);
  const categorySlug = text(product?.category?.slug, product?.category?.code, categoryName);

  return (
    <div className="pdp26-container space-y-0 sm:space-y-4 px-0 sm:px-4 lg:px-6">
      {/* 1. Breadcrumb Navigation (Desktop Only - Hidden on Mobile to save vertical space) */}
      <nav className="hidden sm:flex flex-wrap items-center gap-1.5 pt-3 text-xs font-semibold text-slate-500 dark:text-slate-400">
        <Link to="/" className="inline-flex items-center gap-1 hover:text-[var(--pdp-navy)] dark:hover:text-white">
          <Home className="h-3.5 w-3.5" />
          <span>{t("productDetail.home")}</span>
        </Link>
        <ChevronRight className="h-3 w-3 text-slate-400" />
        <Link
          to={`/shop?category=${encodeURIComponent(categorySlug)}`}
          className="hover:text-[var(--pdp-navy)] dark:hover:text-white"
        >
          {categoryName}
        </Link>
        <ChevronRight className="h-3 w-3 text-slate-400" />
        <span className="line-clamp-1 font-bold text-slate-900 dark:text-white">
          {getProductName(product)}
        </span>
      </nav>

      {/* 2. Top Main Card: Hero Gallery (Left) & Price/Title/Actions (Right) */}
      <div className="pdp26-card grid gap-0 sm:gap-6 p-0 sm:p-6 lg:grid-cols-2">
        {/* Left: Gallery with Shopee Counter (1/3) & Swipe Chevrons */}
        <div className="space-y-0 sm:space-y-3">
          <div
            className="relative aspect-square w-full overflow-hidden bg-slate-50 dark:bg-slate-900 sm:rounded-xl select-none touch-pan-y"
            {...heroSwipeHandlers}
          >
            {images.length > 0 && images[0] ? (
              <div
                className={`flex h-full w-full ${
                  isHeroDragging ? "" : "transition-transform duration-300 ease-out"
                }`}
                style={{
                  transform: `translateX(calc(-${activeImageIndex * 100}% + ${heroDragOffset}px))`,
                }}
              >
                {images.map((img, idx) => (
                  <div
                    key={`hero-img-${idx}`}
                    className="relative h-full w-full shrink-0 flex items-center justify-center p-2 cursor-zoom-in"
                    onClick={() => {
                      if (!wasHeroDraggingRef.current) {
                        setIsLightboxOpen(true);
                      }
                    }}
                    title={isIndo ? "Klik untuk memperbesar" : "Click to zoom"}
                  >
                    <img
                      src={img}
                      alt={mediaDetailsMap[img]?.alt || `${getProductName(product)} - ${idx + 1}`}
                      className="h-full w-full object-contain pointer-events-none select-none transition duration-200 hover:scale-105"
                      draggable={false}
                    />
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex h-full w-full items-center justify-center text-slate-400">
                <ShoppingBag className="h-16 w-16" />
              </div>
            )}

            {/* Tap Chevrons for Easy Image Navigation on Mobile & Desktop */}
            {images.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveImageIndex((idx) => (idx - 1 + images.length) % images.length);
                  }}
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-slate-900/40 text-white backdrop-blur transition hover:bg-slate-900/60"
                  aria-label="Previous image"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveImageIndex((idx) => (idx + 1) % images.length);
                  }}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-slate-900/40 text-white backdrop-blur transition hover:bg-slate-900/60"
                  aria-label="Next image"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              </>
            )}

            {/* Shopee Style Counter Badge 1/N */}
            {images.length > 1 && (
              <div className="pdp26-counter-badge">
                {activeImageIndex + 1}/{images.length}
              </div>
            )}
          </div>

          {activeImageMeta?.caption ? (
            <p className="px-4 sm:px-0 text-xs text-slate-500 dark:text-slate-400">
              {activeImageMeta.caption}
            </p>
          ) : null}

          {/* Thumbnails row (Desktop Only - hidden on mobile to avoid pushing content below fold) */}
          {images.length > 1 && (
            <div className="pdp26-hide-scroll hidden sm:flex gap-2 overflow-x-auto pb-1">
              {images.map((img, idx) => (
                <button
                  key={`thumb-${idx}`}
                  type="button"
                  onClick={() => setActiveImageIndex(idx)}
                  className={`relative h-16 w-16 shrink-0 overflow-hidden rounded-lg border bg-slate-50 transition dark:bg-slate-900 ${
                    idx === activeImageIndex
                      ? "border-[var(--pdp-orange)] ring-2 ring-[var(--pdp-orange)]/20"
                      : "border-slate-200 hover:border-slate-400 dark:border-white/10"
                  }`}
                >
                  <img
                    src={img}
                    alt={`${getProductName(product)} ${idx + 1}`}
                    className="h-full w-full object-contain p-1"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right: Shopee Price, Benefit Badges, Title & Variants */}
        <div className="flex flex-col justify-between space-y-4 p-4 sm:p-0">
          <div className="space-y-3">
            {/* Price Row with Shopee Orange, Voucher Badge & Right-aligned Heart Wishlist Icon */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex flex-wrap items-baseline gap-2">
                <span className="pdp26-price-main">
                  {rupiah(priceWithVoucher)}
                </span>
                {hasVoucher ? (
                  <span className="text-xs sm:text-sm font-bold text-slate-400 line-through">
                    {rupiah(price)}
                  </span>
                ) : originalPrice > price ? (
                  <span className="text-xs sm:text-sm font-bold text-slate-400 line-through">
                    {rupiah(originalPrice)}
                  </span>
                ) : null}
                {!hasVoucher && discount > 0 && (
                  <span className="rounded bg-rose-50 px-1.5 py-0.5 text-xs font-black text-rose-600 dark:bg-rose-950/40 dark:text-rose-400">
                    -{discount}%
                  </span>
                )}
                {hasVoucher && (
                  <span
                    className="pdp26-voucher-badge"
                    title={
                      isIndo
                        ? `Hemat ${rupiah(voucherDiscount)} dengan voucher ${bestVoucher.code}`
                        : `Save ${rupiah(voucherDiscount)} with voucher ${bestVoucher.code}`
                    }
                  >
                    <Tag className="h-3 w-3" />
                    <span>{t("productDetail.withVoucher")}</span>
                  </span>
                )}
              </div>

              {/* Wishlist & Share Buttons right beside price */}
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={handleShareProduct}
                  aria-label={isIndo ? "Bagikan produk" : "Share product"}
                  title={isIndo ? "Bagikan produk" : "Share product"}
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-400 hover:text-[var(--pdp-navy)] dark:hover:text-sky-400 transition"
                >
                  <Share2 className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={handleWishlistToggle}
                  aria-label="Wishlist"
                  title={isIndo ? "Simpan ke Wishlist" : "Save to Wishlist"}
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-400 hover:text-[var(--pdp-orange)] transition"
                >
                  <Heart
                    className={`h-5 w-5 ${
                      isWishlisted ? "fill-[var(--pdp-orange)] text-[var(--pdp-orange)]" : ""
                    }`}
                  />
                </button>
              </div>
            </div>

            {/* Interactive Payment Protection Hint Row */}
            <button
              type="button"
              onClick={() => setTrustModalTopic("payment")}
              className="flex w-full items-center justify-between text-xs font-semibold text-slate-500 hover:text-[var(--pdp-navy)] dark:text-slate-400 dark:hover:text-sky-300 transition"
            >
              <span>{isIndo ? "Pembayaran Aman & Bergaransi" : "Secure Payment & Guaranteed"}</span>
              <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
            </button>

            {/* Product Type Pill + Product Title */}
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                {isDigitalProduct ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-purple-500/15 border border-purple-500/30 px-2.5 py-0.5 text-[11px] font-bold text-purple-600 dark:text-purple-300">
                    <Zap className="h-3 w-3" />
                    <span>{isIndo ? "Produk Digital • Akses Instan" : "Digital Product • Instant Access"}</span>
                  </span>
                ) : isServiceProduct ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-orange-500/15 border border-orange-500/30 px-2.5 py-0.5 text-[11px] font-bold text-orange-600 dark:text-orange-300">
                    <Briefcase className="h-3 w-3" />
                    <span>
                      {isIndo
                        ? `Layanan / Jasa • ${product?.serviceDeliveryType === "onsite" ? "On-Site" : "Online"}`
                        : `Service • ${product?.serviceDeliveryType === "onsite" ? "On-Site" : "Online"}`}
                    </span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/12 border border-sky-500/25 px-2.5 py-0.5 text-[11px] font-bold text-[#034c85] dark:text-sky-300">
                    <Package className="h-3 w-3" />
                    <span>{isIndo ? "Produk Fisik" : "Physical Product"}</span>
                  </span>
                )}
                {product?.brand ? (
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    {product.brand}
                  </span>
                ) : null}
              </div>
              <h1 className="text-base sm:text-2xl font-black text-slate-900 leading-snug dark:text-white">
                {getProductName(product)}
              </h1>
            </div>

            {/* Ratings, Review Count & Stock Pill */}
            <div className="flex flex-wrap items-center gap-2.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
              <div className="flex items-center gap-1">
                <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                <span className="text-xs font-black text-slate-900 dark:text-white">
                  {rating > 0 ? rating.toFixed(1) : "0.0"}
                </span>
              </div>
              <span className="text-slate-300 dark:text-slate-700">•</span>
              <span>
                {reviewCount > 0
                  ? t("productDetail.reviewsCount", { count: reviewCount })
                  : isIndo
                  ? "0 Ulasan"
                  : "0 Reviews"}
              </span>
              <span className="text-slate-300 dark:text-slate-700">•</span>
              <span>
                {product?.soldCount ? `${product.soldCount} ${isIndo ? "Terjual" : "Sold"}` : isIndo ? "0 Terjual" : "0 Sold"}
              </span>
              <span className="text-slate-300 dark:text-slate-700">•</span>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  canPurchase
                    ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
                    : "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300"
                }`}
              >
                {canPurchase
                  ? stock !== null
                    ? `${t("productDetail.inStock")} (${stock})`
                    : t("productDetail.inStock")
                  : t("productDetail.unavailable")}
              </span>
            </div>

            {/* Variations / Options (if any) */}
            {variationGroups.length > 0 && (
              <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-white/10 dark:bg-slate-900/60">
                {variationGroups.map((group) => (
                  <div key={group.id} className="space-y-2">
                    <div className="flex items-center justify-between text-xs font-bold text-slate-600 dark:text-slate-300">
                      <span>{group.label}</span>
                      <span className="text-[var(--pdp-navy)] dark:text-sky-400">
                        {group.options.find((opt) => opt.selectionKey === selectedOptions[group.id])?.value ||
                          t("productDetail.choose")}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {group.options.map((opt) => {
                        const active = selectedOptions[group.id] === opt.selectionKey;
                        const available = isOptionAvailable(product, group, opt, selectedOptions);
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() =>
                              setSelectedOptions((prev) => ({ ...prev, [group.id]: opt.selectionKey }))
                            }
                            className={`rounded-lg border px-3.5 py-1.5 text-xs font-bold transition flex items-center gap-1.5 ${
                              active
                                ? "border-[var(--pdp-orange)] bg-[var(--pdp-orange-soft)] text-[var(--pdp-orange)] shadow-sm"
                                : available
                                ? "border-slate-200 bg-white text-slate-700 hover:border-slate-300 dark:border-white/10 dark:bg-slate-800 dark:text-slate-200"
                                : "border-slate-200/60 bg-slate-100/70 text-slate-400 line-through dark:border-white/5 dark:bg-slate-800/40 dark:text-slate-500"
                            }`}
                          >
                            <span>{opt.value}</span>
                            {!available && (
                              <span className="no-underline text-[10px] font-semibold text-slate-400 dark:text-slate-500">
                                ({isIndo ? "Habis" : "Sold out"})
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Quantity Stepper Row (Visible on BOTH Mobile & Desktop) */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                {isIndo ? "Kuantitas:" : "Quantity:"}
              </span>
              <QuantityStepper
                quantity={quantity}
                stock={stock}
                disabled={!canPurchase || isAdding}
                onDecrease={() => setQuantity((q) => Math.max(1, q - 1))}
                onIncrease={() => setQuantity((q) => (stock !== null ? Math.min(stock, q + 1) : q + 1))}
                onChange={setQuantity}
              />
              {stock !== null && (
                <span className="text-xs text-slate-500">
                  {isIndo ? `Tersisa ${stock} buah` : `${stock} pieces available`}
                </span>
              )}
            </div>
          </div>

          {/* Delivery / Digital Access / Service Info & Protection Trust Rows (Interactive!) */}
          {isRightBoxEnabled && (
            <div className="space-y-0 rounded-xl border border-slate-200 bg-slate-50/50 overflow-hidden dark:border-white/10 dark:bg-slate-900/40">
              {isDigitalProduct ? (
                <>
                  <button
                    type="button"
                    onClick={() => setTrustModalTopic("digital")}
                    className="pdp26-trust-row cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Download className="h-4 w-4 text-purple-500 shrink-0" />
                      <div className="min-w-0">
                        <span className="font-bold text-slate-900 dark:text-white block">
                          {isIndo ? "Akses Digital Instan • Bebas Ongkir" : "Instant Digital Access • No Shipping Fee"}
                        </span>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {isIndo
                            ? "Tautan file & panduan akses langsung tersedia setelah pembayaran lunas"
                            : "Download link & instructions unlock immediately after payment is verified"}
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setTrustModalTopic("protection")}
                    className="pdp26-trust-row cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5">
                      <ShieldCheck className="h-4 w-4 text-[var(--pdp-navy)] dark:text-sky-400 shrink-0" />
                      <span className="font-bold text-slate-900 dark:text-white">
                        {isIndo ? "Transaksi Terverifikasi • Perlindungan Pembeli" : "Verified Transaction • Buyer Protection"}
                      </span>
                    </div>
                    <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" />
                  </button>
                </>
              ) : isServiceProduct ? (
                <>
                  <button
                    type="button"
                    onClick={() => setTrustModalTopic("service")}
                    className="pdp26-trust-row cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Globe className="h-4 w-4 text-[#fe6f05] shrink-0" />
                      <div className="min-w-0">
                        <span className="font-bold text-slate-900 dark:text-white block">
                          {product?.serviceDeliveryType === "onsite"
                            ? isIndo
                              ? "Layanan On-Site / Kunjungan Lokasi"
                              : "On-Site Service Appointment"
                            : isIndo
                              ? "Layanan Online / Jarak Jauh • Bebas Ongkir"
                              : "Online Remote Service • No Shipping Fee"}
                        </span>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {product?.serviceDuration
                            ? `${isIndo ? "Estimasi pengerjaan:" : "Estimated duration:"} ${product.serviceDuration}`
                            : isIndo
                              ? "Koordinasi jadwal & brief langsung dengan penyedia jasa"
                              : "Coordinate schedule & project brief directly with the provider"}
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setTrustModalTopic("protection")}
                    className="pdp26-trust-row cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5">
                      <ShieldCheck className="h-4 w-4 text-[var(--pdp-navy)] dark:text-sky-400 shrink-0" />
                      <span className="font-bold text-slate-900 dark:text-white">
                        {isIndo ? "Pembayaran Aman • Perlindungan Transaksi" : "Secure Payment • Transaction Protection"}
                      </span>
                    </div>
                    <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" />
                  </button>
                </>
              ) : customBenefitItems.length > 0 ? (
                customBenefitItems.map((item, idx) => {
                  const IconComp = BENEFIT_ICON_MAP[item.icon] || ShieldCheck;
                  return (
                    <button
                      type="button"
                      key={item.id || idx}
                      onClick={() => setTrustModalTopic("protection")}
                      className="pdp26-trust-row cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <IconComp className="h-4 w-4 text-[var(--pdp-navy)] dark:text-sky-400 shrink-0" />
                        <div className="min-w-0">
                          <span className="font-bold text-slate-900 dark:text-white block truncate">
                            {item.title}
                          </span>
                          {item.message ? (
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              {item.message}
                            </p>
                          ) : null}
                        </div>
                      </div>
                      <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" />
                    </button>
                  );
                })
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setTrustModalTopic("shipping")}
                    className="pdp26-trust-row cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5">
                      <Truck className="h-4 w-4 text-[#fe6f05] shrink-0" />
                      <div>
                        <span className="font-bold text-slate-900 dark:text-white">
                          {t("productDetail.deliveryEstimate")}
                        </span>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {t("productDetail.deliveryHint")}
                          {storeCity ? ` (${storeCity})` : ""}
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setTrustModalTopic("protection")}
                    className="pdp26-trust-row cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5">
                      <ShieldCheck className="h-4 w-4 text-[var(--pdp-navy)] dark:text-sky-400 shrink-0" />
                      <span className="font-bold text-slate-900 dark:text-white">
                        {t("productDetail.returnGuarantee")} • {t("productDetail.productProtection")}
                      </span>
                    </div>
                    <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" />
                  </button>
                </>
              )}
            </div>
          )}

          {/* Desktop Direct CTA Buttons (Includes Chat Seller so Desktop doesn't need bottom sticky bar!) */}
          <div className="hidden gap-2.5 sm:flex">
            {whatsappChatHref ? (
              <a
                href={whatsappChatHref}
                target="_blank"
                rel="noreferrer"
                className="pdp26-btn-chat-desktop"
                title={t("productDetail.chatSeller")}
              >
                <MessageCircle className="h-4 w-4" />
                <span>{t("productDetail.chat")}</span>
              </a>
            ) : null}
            <button
              type="button"
              onClick={handleAddToCart}
              disabled={!canPurchase || isAdding}
              className="pdp26-btn-add-cart"
            >
              {isAdding ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShoppingCart className="h-4 w-4" />}
              <span>{t("productDetail.addToCart")}</span>
            </button>
            <button
              type="button"
              onClick={handleBuyNow}
              disabled={!canPurchase || isAdding}
              className="pdp26-btn-buy-now"
            >
              <span>
                {hasVoucher
                  ? t("productDetail.buyWithVoucher") || (isIndo ? "Beli Dengan Voucher" : "Buy with Voucher")
                  : t("productDetail.buyNow")}
              </span>
            </button>
          </div>

          {/* Product Summary Badges (from Admin Customization) */}
          {isRightBoxEnabled && summaryLabels.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {summaryLabels.map((lbl, idx) => {
                const IconComp = BENEFIT_ICON_MAP[lbl.icon] || ShieldCheck;
                return (
                  <span
                    key={lbl.id || idx}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:border-white/10 dark:bg-slate-800/80 dark:text-slate-200"
                  >
                    <IconComp className="h-3.5 w-3.5 text-[#034c85] dark:text-sky-400 shrink-0" />
                    <span>{lbl.title}</span>
                  </span>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Shopee Section Divider */}
      <div className="pdp26-section-divider" />

      {/* 3. Penilaian Produk (Synced with Product Reviews!) */}
      <div className="pdp26-card p-4 sm:p-5 space-y-3.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
              {reviewCount > 0 && rating > 0 ? Number(rating).toFixed(1) : "0.0"}
            </span>
            <div className="flex items-center gap-1 text-sm font-bold text-amber-500">
              <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
              <span className="text-sm font-bold text-slate-900 dark:text-white">
                {isIndo ? "Penilaian Produk" : "Product Ratings"} ({reviewCount})
              </span>
            </div>
          </div>
          {reviews.length > 0 ? (
            <button
              type="button"
              onClick={() => {
                setActiveReviewFilter("all");
                setShowAllReviews((prev) => !prev);
              }}
              className="inline-flex items-center gap-1 text-xs font-bold text-[var(--pdp-navy)] hover:underline dark:text-sky-400"
            >
              <span>
                {showAllReviews
                  ? isIndo
                    ? "Tampilkan Ringkas"
                    : "Show Less"
                  : t("productDetail.viewAll")}
              </span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>

        {/* Shopee Review Star Filter Pills */}
        <div className="pdp26-hide-scroll flex gap-2 overflow-x-auto pb-1">
          {[
            { key: "all", label: isIndo ? "Semua" : "All" },
            { key: "photo", label: isIndo ? "Dengan Foto" : "With Photos" },
            { key: "5star", label: isIndo ? "5 Bintang" : "5 Stars" },
            { key: "4star", label: isIndo ? "4 Bintang" : "4 Stars" },
            { key: "3star", label: isIndo ? "3 Bintang" : "3 Stars" },
            { key: "2star", label: isIndo ? "2 Bintang" : "2 Stars" },
            { key: "1star", label: isIndo ? "1 Bintang" : "1 Star" },
          ].map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setActiveReviewFilter(item.key)}
              className={`pdp26-review-pill shrink-0 ${
                activeReviewFilter === item.key ? "is-active" : ""
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Reviews List */}
        {filteredReviews.length > 0 ? (
          <div className="space-y-3.5 pt-2 divide-y divide-slate-100 dark:divide-white/5">
            {(showAllReviews ? filteredReviews : filteredReviews.slice(0, 5)).map((rev) => (
              <div key={rev.id} className="pt-3 first:pt-0 space-y-1.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--pdp-navy)]/10 text-xs font-black text-[var(--pdp-navy)]">
                      {rev.name.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <span className="text-xs font-bold text-slate-900 dark:text-white">{rev.name}</span>
                      <div className="flex items-center gap-0.5">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star
                            key={i}
                            className={`h-2.5 w-2.5 ${
                              i < rev.rating
                                ? "fill-amber-400 text-amber-400"
                                : "text-slate-300 dark:text-slate-600"
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                  <span className="text-[11px] text-slate-400">{rev.date}</span>
                </div>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">{rev.comment}</p>
                {rev.sellerReply && (
                  <div className="rounded-lg border-l-2 border-[var(--pdp-navy)] bg-slate-50 p-2 text-xs dark:bg-slate-900">
                    <span className="font-bold text-[var(--pdp-navy)] dark:text-sky-400">
                      {t("productDetail.storeReply")}:
                    </span>
                    <p className="mt-0.5 text-slate-600 dark:text-slate-300">{rev.sellerReply}</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="py-2.5 text-xs text-slate-500 dark:text-slate-400">
            {reviewCount === 0
              ? isIndo
                ? "Belum ada ulasan untuk produk ini."
                : "No reviews for this product yet."
              : isIndo
                ? "Tidak ada ulasan pada filter ini."
                : "No reviews found for this filter."}
          </div>
        )}
      </div>

      {/* Shopee Section Divider */}
      <div className="pdp26-section-divider" />

      {/* 4. Shopee Seller / Store Card */}
      <div className="pdp26-card pdp26-store-card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {storeLogo ? (
              <img src={storeLogo} alt={storeName} className="pdp26-store-avatar" />
            ) : (
              <div className="pdp26-store-avatar flex items-center justify-center text-[var(--pdp-navy)]">
                <Store className="h-6 w-6" />
              </div>
            )}
            <div>
              <div className="flex items-center gap-1.5">
                <Link
                  to={storeSlug ? `/store/${encodeURIComponent(storeSlug)}` : "/shop"}
                  className="text-sm sm:text-base font-black text-slate-900 hover:text-[var(--pdp-navy)] dark:text-white"
                >
                  {storeName}
                </Link>
                <BadgeCheck className="h-4 w-4 fill-emerald-500 text-white" />
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isIndo ? "Aktif beberapa saat lalu" : "Active recently"}
              </p>
              {storeCity ? (
                <div className="mt-0.5 flex items-center gap-1 text-xs text-slate-500">
                  <MapPin className="h-3 w-3 text-slate-400" />
                  <span>{storeCity}</span>
                </div>
              ) : null}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {whatsappChatHref ? (
              <a
                href={whatsappChatHref}
                target="_blank"
                rel="noreferrer"
                className="pdp26-btn-visit"
                title={t("productDetail.chatSeller")}
              >
                <MessageCircle className="h-3.5 w-3.5" />
                <span>{t("productDetail.chat")}</span>
              </a>
            ) : null}
            <Link
              to={storeSlug ? `/store/${encodeURIComponent(storeSlug)}` : "/shop"}
              className="pdp26-btn-visit"
            >
              <span>{t("productDetail.visitStore")}</span>
            </Link>
          </div>
        </div>

        {/* 3 Metrics: Penilaian, Produk, Status Toko / Chat */}
        <div className="grid grid-cols-3 divide-x divide-slate-200 rounded-xl border border-slate-200 bg-slate-50/60 dark:divide-white/10 dark:border-white/10 dark:bg-slate-900/40">
          <div className="pdp26-metric-box">
            <span className="pdp26-metric-val">
              {storeRatingCount > 0 && storeRatingAverage ? Number(storeRatingAverage).toFixed(1) : "0.0"}
            </span>
            <span className="pdp26-metric-lbl">{t("productDetail.rating")}</span>
          </div>
          <div className="pdp26-metric-box">
            <span className="pdp26-metric-val">{storeProductCount}</span>
            <span className="pdp26-metric-lbl">{t("productDetail.productsCount")}</span>
          </div>
          <div className="pdp26-metric-box">
            <span className="pdp26-metric-val">
              {storeResponseRate && storeResponseRate > 0
                ? `${storeResponseRate}%`
                : isIndo
                  ? "Aktif"
                  : "Active"}
            </span>
            <span className="pdp26-metric-lbl">
              {storeResponseRate && storeResponseRate > 0
                ? t("productDetail.chatResponseRate")
                : isIndo
                  ? "Status Toko"
                  : "Store Status"}
            </span>
          </div>
        </div>
      </div>

      {/* Shopee Section Divider */}
      <div className="pdp26-section-divider" />

      {/* 5. "Produk Lain Dari Toko Ini" Shelf */}
      {storeOtherProducts.length > 0 && (
        <>
          <div className="pdp26-card p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-black text-slate-900 dark:text-white">
                {t("productDetail.otherProductsFromStore")}
              </h2>
              <Link
                to={storeSlug ? `/store/${encodeURIComponent(storeSlug)}` : "/shop"}
                className="inline-flex items-center gap-1 text-xs font-bold text-[var(--pdp-navy)] dark:text-sky-400"
              >
                <span>{t("productDetail.viewAll")}</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="pdp26-shelf-scroll">
              {storeOtherProducts.map((item) => {
                const itemImg = getProductImages(item)[0] || "";
                const itemSlug = getProductSlug(item);
                const itemPrice = getBasePrice(item);
                return (
                  <Link
                    key={item.id || itemSlug}
                    to={`/product/${encodeURIComponent(itemSlug)}`}
                    className="pdp26-mini-card p-2.5 flex flex-col justify-between"
                  >
                    <div className="aspect-square w-full overflow-hidden rounded-lg bg-slate-100 dark:bg-slate-800">
                      {itemImg ? (
                        <img
                          src={itemImg}
                          alt={getProductName(item)}
                          className="h-full w-full object-contain p-1"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-slate-400">
                          <ShoppingBag className="h-6 w-6" />
                        </div>
                      )}
                    </div>
                    <div className="mt-2 space-y-1">
                      <p className="line-clamp-2 text-xs font-bold text-slate-900 dark:text-white">
                        {getProductName(item)}
                      </p>
                      <p className="text-xs font-black text-[var(--pdp-orange)]">
                        {rupiah(itemPrice)}
                      </p>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
          <div className="pdp26-section-divider" />
        </>
      )}

      {/* 6. Specifications & Description Section (Shopee Style) */}
      <div className="pdp26-card p-4 sm:p-5 space-y-4">
        {/* Specifications Table */}
        <div className="space-y-3">
          <h2 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
            {t("productDetail.specifications")}
          </h2>
          <div className="space-y-0 border-t border-slate-200 dark:border-white/10">
            <div className="pdp26-spec-row">
              <span className="pdp26-spec-label">{isIndo ? "Tipe Produk" : "Product Type"}</span>
              <span className="pdp26-spec-value">
                {isDigitalProduct
                  ? isIndo
                    ? "Produk Digital"
                    : "Digital Product"
                  : isServiceProduct
                    ? isIndo
                      ? "Layanan / Jasa"
                      : "Service"
                    : isIndo
                      ? "Produk Fisik"
                      : "Physical Product"}
              </span>
            </div>
            <div className="pdp26-spec-row">
              <span className="pdp26-spec-label">{t("productDetail.category")}</span>
              <span className="pdp26-spec-value text-[var(--pdp-navy)] dark:text-sky-400">
                {Array.isArray(product?.categories) && product.categories.length > 0
                  ? product.categories.map((c) => c.name).filter(Boolean).join(", ")
                  : categoryName}
              </span>
            </div>
            {product?.brand ? (
              <div className="pdp26-spec-row">
                <span className="pdp26-spec-label">{isIndo ? "Merek" : "Brand"}</span>
                <span className="pdp26-spec-value">{product.brand}</span>
              </div>
            ) : null}
            <div className="pdp26-spec-row">
              <span className="pdp26-spec-label">{t("productDetail.stock") || (isIndo ? "Stok" : "Stock")}</span>
              <span className="pdp26-spec-value">{stock !== null ? stock : "-"}</span>
            </div>
            {isDigitalProduct ? (
              <>
                <div className="pdp26-spec-row">
                  <span className="pdp26-spec-label">{isIndo ? "Pengiriman" : "Delivery"}</span>
                  <span className="pdp26-spec-value">
                    {isIndo ? "Akses Digital Instan (Tanpa Ongkir)" : "Instant Digital Access (No Shipping)"}
                  </span>
                </div>
                {product?.digitalInstructions ? (
                  <div className="pdp26-spec-row">
                    <span className="pdp26-spec-label">{isIndo ? "Petunjuk Akses" : "Access Guide"}</span>
                    <span className="pdp26-spec-value whitespace-pre-line">{product.digitalInstructions}</span>
                  </div>
                ) : null}
              </>
            ) : isServiceProduct ? (
              <>
                <div className="pdp26-spec-row">
                  <span className="pdp26-spec-label">{isIndo ? "Mode Layanan" : "Service Mode"}</span>
                  <span className="pdp26-spec-value">
                    {product?.serviceDeliveryType === "onsite"
                      ? isIndo
                        ? "On-Site / Lokasi"
                        : "On-Site"
                      : isIndo
                        ? "Online / Jarak Jauh"
                        : "Online / Remote"}
                  </span>
                </div>
                {product?.serviceDuration ? (
                  <div className="pdp26-spec-row">
                    <span className="pdp26-spec-label">{isIndo ? "Estimasi Durasi" : "Duration"}</span>
                    <span className="pdp26-spec-value">{product.serviceDuration}</span>
                  </div>
                ) : null}
                {product?.serviceInstructions ? (
                  <div className="pdp26-spec-row">
                    <span className="pdp26-spec-label">{isIndo ? "Panduan Brief" : "Buyer Brief"}</span>
                    <span className="pdp26-spec-value whitespace-pre-line">{product.serviceInstructions}</span>
                  </div>
                ) : null}
              </>
            ) : (
              <>
                {storeCity ? (
                  <div className="pdp26-spec-row">
                    <span className="pdp26-spec-label">{t("productDetail.shipsFrom")}</span>
                    <span className="pdp26-spec-value">{storeCity}</span>
                  </div>
                ) : null}
                {product?.weight != null && Number(product.weight) > 0 ? (
                  <div className="pdp26-spec-row">
                    <span className="pdp26-spec-label">{isIndo ? "Berat" : "Weight"}</span>
                    <span className="pdp26-spec-value">
                      {product.weight} {product.weightUnit || "kg"}
                    </span>
                  </div>
                ) : null}
                {product?.dimensions &&
                (product.dimensions.length || product.dimensions.width || product.dimensions.height) ? (
                  <div className="pdp26-spec-row">
                    <span className="pdp26-spec-label">{isIndo ? "Dimensi" : "Dimensions"}</span>
                    <span className="pdp26-spec-value">
                      {[product.dimensions.length, product.dimensions.width, product.dimensions.height]
                        .map((v) => (v != null ? v : "-"))
                        .join(" × ")}{" "}
                      {product.dimensions.unit || "cm"}
                    </span>
                  </div>
                ) : null}
                <div className="pdp26-spec-row">
                  <span className="pdp26-spec-label">{t("productDetail.condition")}</span>
                  <span className="pdp26-spec-value">
                    {product?.condition || t("productDetail.conditionNew")}
                  </span>
                </div>
              </>
            )}
            {product?.sku && (
              <div className="pdp26-spec-row">
                <span className="pdp26-spec-label">SKU</span>
                <span className="pdp26-spec-value">{product.sku}</span>
              </div>
            )}
            {product?.notes ? (
              <div className="pdp26-spec-row">
                <span className="pdp26-spec-label">{isIndo ? "Catatan Tambahan" : "Additional Notes"}</span>
                <span className="pdp26-spec-value whitespace-pre-line">{product.notes}</span>
              </div>
            ) : null}
          </div>
        </div>

        {/* Description Section with Adaptive "Selengkapnya / Show More" */}
        <div className="space-y-2 border-t border-slate-200 pt-3 dark:border-white/10">
          <h2 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
            {t("productDetail.description")}
          </h2>
          <div className={`pdp26-desc-box ${isDescCollapsible && !isDescExpanded ? "is-collapsed" : ""}`}>
            <div
              className="pdp26-desc-content"
              dangerouslySetInnerHTML={{
                __html:
                  parsedDescriptionHtml ||
                  (isIndo
                    ? "<p class='pdp26-desc-p'>Layanan penyediaan produk berkualitas pilihan seller terpercaya.</p>"
                    : "<p class='pdp26-desc-p'>High quality product provided by verified store.</p>"),
              }}
            />
          </div>

          {isDescCollapsible && (
            <button
              type="button"
              onClick={() => setIsDescExpanded((expanded) => !expanded)}
              className="pdp26-toggle-btn"
              aria-expanded={isDescExpanded}
            >
              <span>{isDescExpanded ? (isIndo ? "Tampilkan Lebih Sedikit" : t("productDetail.showLess")) : (isIndo ? "Selengkapnya" : t("productDetail.showMore"))}</span>
              {isDescExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>
          )}
        </div>
      </div>

      {/* Shopee Section Divider */}
      <div className="pdp26-section-divider" />

      {/* 7. "Kamu Mungkin Juga Suka" Recommendation Grid */}
      {recommendations.length > 0 && (
        <div className="pdp26-card p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
              {t("productDetail.youMayAlsoLike")}
            </h2>
            <Link
              to="/shop"
              className="inline-flex items-center gap-1 text-xs font-bold text-[var(--pdp-navy)] dark:text-sky-400"
            >
              <span>{t("productDetail.viewMore")}</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="pdp26-rec-grid">
            {recommendations.map((item) => {
              const itemImg = getProductImages(item)[0] || "";
              const itemSlug = getProductSlug(item);
              const itemPrice = getBasePrice(item);
              const itemRating = getRating(item);
              return (
                <Link
                  key={item.id || itemSlug}
                  to={`/product/${encodeURIComponent(itemSlug)}`}
                  className="pdp26-rec-card p-2 sm:p-2.5 justify-between"
                >
                  <div className="aspect-square w-full overflow-hidden rounded-lg bg-slate-100 dark:bg-slate-800">
                    {itemImg ? (
                      <img
                        src={itemImg}
                        alt={getProductName(item)}
                        className="h-full w-full object-contain p-2"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-slate-400">
                        <ShoppingBag className="h-8 w-8" />
                      </div>
                    )}
                  </div>
                  <div className="mt-2 space-y-1">
                    <p className="line-clamp-2 text-xs font-bold text-slate-900 dark:text-white">
                      {getProductName(item)}
                    </p>
                    <p className="text-xs sm:text-sm font-black text-[var(--pdp-orange)]">
                      {rupiah(itemPrice)}
                    </p>
                    <div className="flex items-center justify-between text-[10px] text-slate-400">
                      <div className="flex items-center gap-0.5">
                        <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                        <span>
                          {itemRating > 0 ? itemRating.toFixed(1) : isIndo ? "Baru" : "New"}
                        </span>
                      </div>
                      <span className="truncate max-w-[90px]">
                        {text(item?.store?.city, item?.store?.name, "TP Preneurs")}
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      )}

      {/* 8. Lightbox Modal Preview */}
      {isLightboxOpen && (
        <ProductImageLightbox
          images={images}
          activeIndex={activeImageIndex}
          onChangeIndex={setActiveImageIndex}
          onClose={() => setIsLightboxOpen(false)}
          productName={getProductName(product)}
        />
      )}

      {/* 8.5. Interactive Trust & Guarantee Info Modal */}
      {trustModalTopic ? (
        <div
          className="fixed inset-0 z-[140] flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs"
          onClick={() => setTrustModalTopic(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-slate-900"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-[#034c85] dark:text-sky-400" />
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {trustModalTopic === "digital"
                    ? isIndo
                      ? "Akses Produk Digital"
                      : "Digital Product Access"
                    : trustModalTopic === "service"
                      ? isIndo
                        ? "Informasi Layanan & Jasa"
                        : "Service Delivery Info"
                      : trustModalTopic === "shipping"
                        ? isIndo
                          ? "Informasi Pengiriman"
                          : "Shipping Information"
                        : isIndo
                          ? "Jaminan & Perlindungan Pembeli"
                          : "Buyer Protection & Guarantee"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setTrustModalTopic(null)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                aria-label={isIndo ? "Tutup" : "Close"}
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-4 space-y-3 text-sm text-slate-600 dark:text-slate-300">
              {trustModalTopic === "digital" ? (
                <>
                  <p>
                    {isIndo
                      ? "Produk ini dikirim secara digital tanpa biaya ongkos kirim. Setelah pembayaran terverifikasi lunas, tautan akses/unduhan akan langsung tersedia di halaman Detail Pesanan Anda."
                      : "This product is delivered digitally with zero shipping fee. Once payment is verified, the download/access link unlocks immediately on your Order Details page."}
                  </p>
                  {product?.digitalInstructions ? (
                    <div className="rounded-xl bg-slate-50 p-3 text-xs dark:bg-slate-800">
                      <strong className="block text-slate-900 dark:text-white mb-1">
                        {isIndo ? "Petunjuk Akses:" : "Access Instructions:"}
                      </strong>
                      <span className="whitespace-pre-line">{product.digitalInstructions}</span>
                    </div>
                  ) : null}
                </>
              ) : trustModalTopic === "service" ? (
                <>
                  <p>
                    {isIndo
                      ? "Setelah pembayaran dikonfirmasi, Anda dapat langsung berkoordinasi dengan penyedia jasa terkait jadwal dan kebutuhan pengerjaan."
                      : "Once payment is confirmed, coordinate directly with the service provider regarding schedule and deliverables."}
                  </p>
                  {product?.serviceInstructions ? (
                    <div className="rounded-xl bg-slate-50 p-3 text-xs dark:bg-slate-800">
                      <strong className="block text-slate-900 dark:text-white mb-1">
                        {isIndo ? "Panduan Brief Pembeli:" : "Buyer Brief Guide:"}
                      </strong>
                      <span className="whitespace-pre-line">{product.serviceInstructions}</span>
                    </div>
                  ) : null}
                </>
              ) : (
                <>
                  <p>
                    {isIndo
                      ? "Seluruh transaksi di TP Preneurs diproses melalui kanal pembayaran resmi (iPaymu, Duitku, dan Direct Pay terverifikasi) dengan pencatatan status pesanan secara transparan."
                      : "All transactions on TP Preneurs are processed via official verified payment rails with transparent order status tracking."}
                  </p>
                  <p>
                    {isIndo
                      ? "Jika terdapat kendala pada pesanan, Anda dapat menghubungi penjual melalui tombol Chat atau membuka Pusat Bantuan TP Preneurs."
                      : "If you experience any issue with your order, contact the seller via Chat or reach out to TP Preneurs Help Center."}
                  </p>
                </>
              )}
            </div>
            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setTrustModalTopic(null)}
                className="rounded-lg bg-[#034c85] px-4 py-2 text-sm font-bold text-white hover:bg-[#023b68]"
              >
                {isIndo ? "Mengerti" : "Got it"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* 9. Shopee Sticky Bottom Action Bar (Mobile Only < 640px) */}
      <div className="pdp26-sticky-bar">
        <div className="pdp26-sticky-inner">
          {/* 1. Chat Action Button */}
          {whatsappChatHref ? (
            <a
              href={whatsappChatHref}
              target="_blank"
              rel="noreferrer"
              className="pdp26-icon-action"
              title={t("productDetail.chatSeller")}
            >
              <MessageCircle className="h-5 w-5" />
              <span>{t("productDetail.chat")}</span>
            </a>
          ) : (
            <button type="button" disabled className="pdp26-icon-action opacity-40">
              <MessageCircle className="h-5 w-5" />
              <span>{t("productDetail.chat")}</span>
            </button>
          )}

          <div className="h-7 w-[1px] bg-slate-200 dark:bg-white/10 shrink-0" />

          {/* 2. Keranjang Action Button (Cart icon with '+' inside basket) */}
          <button
            type="button"
            onClick={handleAddToCart}
            disabled={!canPurchase || isAdding}
            className="pdp26-icon-action text-[var(--pdp-navy)] dark:text-sky-400"
            title={t("productDetail.addToCart")}
          >
            {isAdding ? <Loader2 className="h-5 w-5 animate-spin" /> : <CartPlusIcon className="h-5 w-5" />}
            <span className="text-[10px] leading-tight font-bold mt-0.5 whitespace-nowrap">{isIndo ? "Keranjang" : "Cart"}</span>
          </button>

          {/* 3. Beli Sekarang / Beli Dengan Voucher Button (Unified Mobile & Desktop with Price) */}
          <button
            type="button"
            onClick={handleBuyNow}
            disabled={!canPurchase || isAdding}
            className="pdp26-mobile-buy-btn"
          >
            <span className="text-[11px] sm:text-xs font-black tracking-wide leading-tight uppercase">
              {hasVoucher
                ? t("productDetail.buyWithVoucher") || (isIndo ? "Beli Dengan Voucher" : "Buy with Voucher")
                : t("productDetail.buyNow")}
            </span>
            <span className="text-xs sm:text-sm font-black leading-tight">
              {rupiah(priceWithVoucher * quantity)}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
