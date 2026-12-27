import { ChevronDown, RotateCcw, Star } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { getShopCategoryValue, readShopText } from "./shopProductAdapter.js";

const RATINGS = [5, 4, 3, 2, 1];

const CATEGORY_TRANSLATIONS = {
  "makanan dan minuman": "Food & Beverage",
  "makanan & minuman": "Food & Beverage",
  "kerajinan dan kreatif": "Crafts & Creative",
  "kerajinan & kreatif": "Crafts & Creative",
  "jasa": "Services",
  "buku": "Books",
  "produk pembelajaran": "Learning Media",
  "elektronik & gadget": "Electronics",
  "fashion & pakaian": "Fashion & Apparel",
  "tanaman & pertanian": "Agriculture",
};

const toNumberOrEmpty = (value) => {
  if (value === "" || value === null || value === undefined) return "";
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? number : "";
};

export default function ShopFilters2026({
  categories = [],
  activeCategory = "",
  minPrice = "",
  maxPrice = "",
  minRating = "",
  readyStock = false,
  discounted = false,
  preOrder = false,
  showCategories = true,
  onCategoryChange,
  onPriceChange,
  onRatingChange,
  onToggleFilter,
  onClear,
  onApply,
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

  const [minimum, setMinimum] = useState(minPrice ?? "");
  const [maximum, setMaximum] = useState(maxPrice ?? "");

  useEffect(() => {
    setMinimum(minPrice ?? "");
    setMaximum(maxPrice ?? "");
  }, [minPrice, maxPrice]);

  const handleApplyPrice = () => {
    let minVal = toNumberOrEmpty(minimum);
    let maxVal = toNumberOrEmpty(maximum);
    if (minVal !== "" && maxVal !== "" && Number(minVal) > Number(maxVal)) {
      const swappedMin = maxVal;
      maxVal = minVal;
      minVal = swappedMin;
      setMinimum(minVal);
      setMaximum(maxVal);
    }
    onPriceChange(minVal, maxVal);
    if (onApply) onApply();
  };

  const handlePresetPrice = (minVal, maxVal) => {
    setMinimum(minVal);
    setMaximum(maxVal);
    onPriceChange(minVal, maxVal);
    if (onApply) onApply();
  };

  return (
    <div className="tp-shopee-filters">
      {/* Sidebar / Drawer Header */}
      <div className="tp-shopee-filters__header">
        <h2 className="tp-shopee-filters__title">
          {isIndo ? "Pilih Preferensi" : "Filter Preferences"}
        </h2>
        <button
          type="button"
          className="tp-shopee-filters__reset-btn"
          onClick={onClear}
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>{isIndo ? "Atur Ulang" : "Reset"}</span>
        </button>
      </div>

      <div className="tp-shopee-filters__body">
        {/* Category section only when explicitly shown (e.g. mobile drawer) */}
        {showCategories ? (
          <section className="tp-shopee-filters__group">
            <h3 className="tp-shopee-filters__group-title">
              {isIndo ? "Kategori" : "Categories"}
            </h3>
            <div className="tp-shopee-chips-grid">
              <button
                type="button"
                className={`tp-shopee-filter-chip ${!activeCategory ? "is-selected" : ""}`}
                onClick={() => {
                  onCategoryChange("");
                  if (onApply) onApply();
                }}
              >
                {isIndo ? "Semua" : "All"}
              </button>
              {categories.slice(0, 12).map((cat) => {
                const value = getShopCategoryValue(cat);
                const rawLabel = readShopText(cat?.name, cat?.title, value);
                const normalizedKey = rawLabel.toLowerCase().trim();
                const label =
                  !isIndo && CATEGORY_TRANSLATIONS[normalizedKey]
                    ? CATEGORY_TRANSLATIONS[normalizedKey]
                    : rawLabel;
                const isSelected = activeCategory === value;
                return (
                  <button
                    key={`filter-cat-${value}`}
                    type="button"
                    className={`tp-shopee-filter-chip ${isSelected ? "is-selected" : ""}`}
                    onClick={() => {
                      onCategoryChange(isSelected ? "" : value);
                      if (onApply) onApply();
                    }}
                  >
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          </section>
        ) : null}

        {/* Availability & Promo Filters synced with Seller & Admin catalog states */}
        <section className="tp-shopee-filters__group">
          <h3 className="tp-shopee-filters__group-title">
            {isIndo ? "Ketersediaan & Promo" : "Availability & Deals"}
          </h3>
          <div className="tp-shopee-chips-grid">
            <button
              type="button"
              className={`tp-shopee-filter-chip ${readyStock ? "is-selected" : ""}`}
              onClick={() => {
                onToggleFilter?.("readyStock", !readyStock);
                if (onApply) onApply();
              }}
            >
              {isIndo ? "Siap Kirim" : "Ready Stock"}
            </button>
            <button
              type="button"
              className={`tp-shopee-filter-chip ${discounted ? "is-selected" : ""}`}
              onClick={() => {
                onToggleFilter?.("discounted", !discounted);
                if (onApply) onApply();
              }}
            >
              {isIndo ? "Promo Diskon" : "On Sale"}
            </button>
            <button
              type="button"
              className={`tp-shopee-filter-chip ${preOrder ? "is-selected" : ""}`}
              onClick={() => {
                onToggleFilter?.("preOrder", !preOrder);
                if (onApply) onApply();
              }}
            >
              Pre-Order
            </button>
          </div>
        </section>

        {/* Price Range */}
        <section className="tp-shopee-filters__group">
          <h3 className="tp-shopee-filters__group-title">
            {isIndo ? "Batas Harga" : "Price Range"}
          </h3>
          <div className="tp-shopee-price-inputs">
            <div className="tp-shopee-price-field">
              <span className="tp-shopee-currency">Rp</span>
              <input
                type="number"
                min="0"
                inputMode="numeric"
                value={minimum}
                placeholder="MIN"
                onChange={(event) => setMinimum(event.target.value)}
                onKeyDown={(event) => event.key === "Enter" && handleApplyPrice()}
              />
            </div>
            <span className="tp-shopee-price-dash">—</span>
            <div className="tp-shopee-price-field">
              <span className="tp-shopee-currency">Rp</span>
              <input
                type="number"
                min="0"
                inputMode="numeric"
                value={maximum}
                placeholder="MAKS"
                onChange={(event) => setMaximum(event.target.value)}
                onKeyDown={(event) => event.key === "Enter" && handleApplyPrice()}
              />
            </div>
          </div>

          {/* Quick price chips */}
          <div className="tp-shopee-price-presets">
            <button
              type="button"
              className={`tp-shopee-preset-chip ${maximum === 50000 && !minimum ? "is-selected" : ""}`}
              onClick={() => handlePresetPrice("", 50000)}
            >
              {isIndo ? "< 50RB" : "< 50K"}
            </button>
            <button
              type="button"
              className={`tp-shopee-preset-chip ${minimum === 50000 && maximum === 150000 ? "is-selected" : ""}`}
              onClick={() => handlePresetPrice(50000, 150000)}
            >
              {isIndo ? "50RB - 150RB" : "50K - 150K"}
            </button>
            <button
              type="button"
              className={`tp-shopee-preset-chip ${minimum === 150000 && !maximum ? "is-selected" : ""}`}
              onClick={() => handlePresetPrice(150000, "")}
            >
              {isIndo ? "> 150RB" : "> 150K"}
            </button>
          </div>
        </section>

        {/* Rating section */}
        <section className="tp-shopee-filters__group">
          <h3 className="tp-shopee-filters__group-title">
            {isIndo ? "Penilaian" : "Rating"}
          </h3>
          <div className="tp-shopee-rating-chips">
            {RATINGS.map((rating) => {
              const isSelected = Number(minRating || 0) === rating;
              return (
                <button
                  key={`rating-chip-${rating}`}
                  type="button"
                  className={`tp-shopee-rating-chip ${isSelected ? "is-selected" : ""}`}
                  onClick={() => {
                    onRatingChange(isSelected ? "" : rating);
                    if (onApply) onApply();
                  }}
                >
                  <div className="flex items-center gap-1">
                    <Star className="w-3.5 h-3.5 fill-[#fe6f05] text-[#fe6f05]" />
                    <span className="font-semibold">{rating}</span>
                  </div>
                  <span className="tp-shopee-rating-sub">
                    {rating === 5
                      ? (isIndo ? "Bintang" : "Stars")
                      : (isIndo ? "ke atas" : "& up")}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* Sticky footer for drawer / panel */}
      <div className="tp-shopee-filters__footer">
        <button
          type="button"
          className="tp-shopee-btn-reset"
          onClick={onClear}
        >
          {isIndo ? "Atur Ulang" : "Reset"}
        </button>
        <button
          type="button"
          className="tp-shopee-btn-apply"
          onClick={handleApplyPrice}
        >
          {isIndo ? "Terapkan" : "Apply"}
        </button>
      </div>
    </div>
  );
}
