import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";

export const normalizePolicyLang = (value) => {
  const normalized = String(value || "").trim().toLowerCase();
  if (!normalized) return "";
  if (normalized === "id" || normalized.startsWith("id-") || normalized.includes("indo")) {
    return "id";
  }
  if (normalized === "en" || normalized.startsWith("en-") || normalized.includes("eng")) {
    return "en";
  }
  return "";
};

export const readStoreLang = (i18n) => {
  const fromI18n = normalizePolicyLang(i18n?.resolvedLanguage || i18n?.language);
  if (typeof window !== "undefined") {
    const fromStorage = normalizePolicyLang(localStorage.getItem("store_language"));
    if (fromStorage) return fromStorage;
  }
  return fromI18n || "en";
};

export const applyStoreLanguage = (i18n, targetLang) => {
  const code = targetLang === "id" ? "id" : "en";
  const label = code === "id" ? "Indonesia" : "English";
  if (typeof window !== "undefined") {
    localStorage.setItem("store_language", label);
  }
  if (i18n?.language !== code) {
    i18n?.changeLanguage?.(code);
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("storage"));
    window.dispatchEvent(
      new CustomEvent("store_language_changed", {
        detail: { isoCode: code, name: label },
      })
    );
  }
  return code;
};

/**
 * Keeps public policy pages (/faq, /refund-policy, /terms-and-conditions,
 * /privacy-policy, /contact-us) strictly synchronized with:
 *   1) URL query (?lang=id | ?lang=en) when opened from Admin or direct bilingual links
 *   2) Storefront Header language switcher (i18n + localStorage store_language + custom event)
 */
export function useStorePolicyLang() {
  const { i18n } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const urlLang = normalizePolicyLang(searchParams.get("lang"));

  const [lang, setLang] = useState(() => urlLang || readStoreLang(i18n));

  // If ?lang=id or ?lang=en is passed in URL, sync global storefront i18n & localStorage
  useEffect(() => {
    if (!urlLang) return;
    setLang(urlLang);
    applyStoreLanguage(i18n, urlLang);
  }, [urlLang, i18n]);

  // Listen to global storefront language changes (e.g. from Header switcher)
  useEffect(() => {
    const handleSync = (event) => {
      const detailLang = normalizePolicyLang(
        event?.detail?.isoCode || event?.detail?.name
      );
      const next = detailLang || readStoreLang(i18n);
      setLang(next);
      if (urlLang && next !== urlLang) {
        const nextParams = new URLSearchParams(searchParams);
        nextParams.set("lang", next);
        setSearchParams(nextParams, { replace: true });
      }
    };
    const handleI18nChanged = (lng) => {
      const next = normalizePolicyLang(lng) || readStoreLang(i18n);
      setLang(next);
    };

    i18n?.on?.("languageChanged", handleI18nChanged);
    window.addEventListener("storage", handleSync);
    window.addEventListener("store_language_changed", handleSync);
    return () => {
      i18n?.off?.("languageChanged", handleI18nChanged);
      window.removeEventListener("storage", handleSync);
      window.removeEventListener("store_language_changed", handleSync);
    };
  }, [i18n, urlLang, searchParams, setSearchParams]);

  const setStoreLang = useCallback(
    (nextLang) => {
      const code = applyStoreLanguage(i18n, nextLang);
      setLang(code);
      if (searchParams.has("lang")) {
        const nextParams = new URLSearchParams(searchParams);
        nextParams.set("lang", code);
        setSearchParams(nextParams, { replace: true });
      }
    },
    [i18n, searchParams, setSearchParams]
  );

  return { lang, isId: lang === "id", setStoreLang };
}
