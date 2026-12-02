import { useEffect, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "react-router-dom";
import { getStoreCustomization } from "../api/public/storeCustomizationPublic.ts";
import useStoreBranding from "../hooks/useStoreBranding.js";
import { getWorkspaceFaviconUrl } from "../lib/branding.js";
import { normalizeSeoSettings, resolveSeoAbsoluteUrl } from "../utils/seoSettings.js";
import { useTranslation } from "react-i18next";
import { resolveAssetUrl } from "../lib/assetUrl.js";

const ensureMetaTag = (selector, attrs = {}) => {
  let element = document.head.querySelector(selector);
  if (!element) {
    element = document.createElement("meta");
    Object.entries(attrs).forEach(([key, value]) => {
      element.setAttribute(key, value);
    });
    document.head.appendChild(element);
  }
  return element;
};

const ensureLinkTag = (selector, attrs = {}) => {
  let element = document.head.querySelector(selector);
  if (!element) {
    element = document.createElement("link");
    Object.entries(attrs).forEach(([key, value]) => {
      element.setAttribute(key, value);
    });
    document.head.appendChild(element);
  }
  return element;
};

const isCrawlerUnsafeAsset = (value) => /^(data:|blob:)/i.test(String(value || "").trim());

const STATIC_ROUTE_SEO_TITLES = {
  "/shop": {
    title: "Belanja & Cari Produk | TP PRENEURS",
    description:
      "Jelajahi katalog produk inovatif, buku, media pembelajaran, dan karya kreatif edupreneur di TP PRENEURS.",
  },
  "/search": {
    title: "Pencarian Produk | TP PRENEURS",
    description: "Cari produk dan toko resmi pilihan Anda di TP PRENEURS Marketplace Multivendor.",
  },
  "/categories": {
    title: "Kategori Produk | TP PRENEURS",
    description: "Temukan berbagai kategori produk edupreneur dan inovasi mahasiswa terpercaya di TP PRENEURS.",
  },
  "/offers": {
    title: "Promo & Penawaran Spesial | TP PRENEURS",
    description: "Dapatkan kupon diskon, voucher toko, dan promo produk terbaik di TP PRENEURS.",
  },
  "/about-us": {
    title: "Tentang Kami | TP PRENEURS",
    description: "Mengenal TP PRENEURS, platform marketplace multivendor untuk karya edupreneur muda.",
  },
  "/faq": {
    title: "Tanya Jawab (FAQ) | TP PRENEURS",
    description: "Panduan belanja, pembayaran, pengiriman, dan berjualan di TP PRENEURS.",
  },
  "/faqs": {
    title: "Tanya Jawab (FAQ) | TP PRENEURS",
    description: "Panduan belanja, pembayaran, pengiriman, dan berjualan di TP PRENEURS.",
  },
  "/contact-us": {
    title: "Hubungi Kami | TP PRENEURS",
    description: "Hubungi tim layanan pelanggan dan dukungan mitra penjual TP PRENEURS.",
  },
  "/privacy-policy": {
    title: "Kebijakan Privasi | TP PRENEURS",
    description: "Informasi perlindungan data pribadi dan privasi pengguna di platform TP PRENEURS.",
  },
  "/terms": {
    title: "Syarat & Ketentuan | TP PRENEURS",
    description: "Syarat dan ketentuan penggunaan platform belanja dan toko mitra TP PRENEURS.",
  },
  "/terms-and-conditions": {
    title: "Syarat & Ketentuan | TP PRENEURS",
    description: "Syarat dan ketentuan penggunaan platform belanja dan toko mitra TP PRENEURS.",
  },
};

const normalizePathname = (pathname) => {
  const clean = String(pathname || "/").split("?")[0].trim();
  if (clean.length > 1 && clean.endsWith("/")) return clean.slice(0, -1);
  return clean || "/";
};

const buildDocumentTitle = (pathname, metaTitle, fallbackTitle, branding = {}) => {
  const workspaceBrandName =
    String(branding?.workspaceBrandName || "").trim() || "TP PRENEURS";
  const normalizedMetaTitle = String(metaTitle || "").trim();
  const fallback = String(fallbackTitle || workspaceBrandName).trim() || workspaceBrandName;

  if (pathname.startsWith("/admin")) {
    return `${workspaceBrandName} | Admin Workspace`;
  }

  if (pathname.startsWith("/seller")) {
    return `${workspaceBrandName} | Seller Workspace`;
  }

  const staticMeta = STATIC_ROUTE_SEO_TITLES[normalizePathname(pathname)];
  if (staticMeta) {
    return staticMeta.title;
  }

  return normalizedMetaTitle || workspaceBrandName || fallback;
};

export default function SeoCustomizationBridge() {
  const { i18n } = useTranslation();
  const isIndo =
    i18n.language === "id" ||
    i18n.language === "id-ID" ||
    i18n.language?.startsWith("id") ||
    (typeof window !== "undefined" && localStorage.getItem("store_language") === "Indonesia");
  const currentLang = isIndo ? "id" : "en";
  const location = useLocation();
  const normalizedPath = normalizePathname(location.pathname);
  const isWorkspaceRoute =
    normalizedPath.startsWith("/admin") || normalizedPath.startsWith("/seller");

  const { branding } = useStoreBranding();
  const seoSettingsQuery = useQuery({
    queryKey: ["store-customization", "seo-settings", currentLang],
    queryFn: () => getStoreCustomization({ lang: currentLang, include: "seoSettings" }),
    enabled: !isWorkspaceRoute,
    staleTime: 60_000,
    retry: 1,
  });
  const seoSettings = normalizeSeoSettings(
    seoSettingsQuery.data?.customization?.seoSettings
  );
  const currentUrl = useMemo(() => {
    if (typeof window === "undefined") return "";
    return window.location.href;
  }, [location.key, location.pathname, location.search, location.hash]);

  useEffect(() => {
    if (typeof document === "undefined") return;

    const existingTitle = document.title;
    const faviconLink = ensureLinkTag("link[rel='icon']", {
      rel: "icon",
      type: "image/png",
    });
    const originalFaviconHref = faviconLink.getAttribute("href") || "/favicon.png";
    const workspaceFaviconHref = getWorkspaceFaviconUrl(
      normalizedPath,
      branding,
      originalFaviconHref
    );

    const nextTitle = buildDocumentTitle(
      normalizedPath,
      seoSettings.metaTitle,
      existingTitle,
      branding
    );

    if (isWorkspaceRoute) {
      document.title = nextTitle;
      if (workspaceFaviconHref) {
        faviconLink.setAttribute("href", workspaceFaviconHref);
      }
      return undefined;
    }

    const descriptionMeta = ensureMetaTag("meta[name='description']", {
      name: "description",
    });
    const keywordsMeta = ensureMetaTag("meta[name='keywords']", { name: "keywords" });
    const ogTitleMeta = ensureMetaTag("meta[property='og:title']", {
      property: "og:title",
    });
    const ogDescriptionMeta = ensureMetaTag("meta[property='og:description']", {
      property: "og:description",
    });
    const ogImageMeta = ensureMetaTag("meta[property='og:image']", {
      property: "og:image",
    });
    const ogUrlMeta = ensureMetaTag("meta[property='og:url']", {
      property: "og:url",
    });
    const canonicalLink = ensureLinkTag("link[rel='canonical']", {
      rel: "canonical",
    });

    const staticMeta = STATIC_ROUTE_SEO_TITLES[normalizedPath];
    const nextDescription = staticMeta?.description || seoSettings.metaDescription;
    const nextKeywords = seoSettings.metaKeywords;
    const resolvedMetaImage = resolveAssetUrl(seoSettings.metaImageDataUrl);
    const nextImage = isCrawlerUnsafeAsset(resolvedMetaImage)
      ? resolveSeoAbsoluteUrl("/og-image.png", currentUrl)
      : resolveSeoAbsoluteUrl(resolvedMetaImage || "/og-image.png", currentUrl);

    const isHomeRoute = normalizedPath === "/";
    const isDynamicDetailRoute =
      normalizedPath.startsWith("/store/") || normalizedPath.startsWith("/product/");
    const nextUrl = isHomeRoute
      ? resolveSeoAbsoluteUrl(seoSettings.metaUrl || "/", currentUrl)
      : resolveSeoAbsoluteUrl(normalizedPath, currentUrl);

    if (!isDynamicDetailRoute) {
      document.title = nextTitle;
      if (nextDescription) {
        descriptionMeta.setAttribute("content", nextDescription);
        ogDescriptionMeta.setAttribute("content", nextDescription);
      }
      keywordsMeta.setAttribute("content", nextKeywords);
      ogTitleMeta.setAttribute("content", nextTitle);
      ogImageMeta.setAttribute("content", nextImage);
      ogUrlMeta.setAttribute("content", nextUrl);
      canonicalLink.setAttribute("href", nextUrl);
    }

    const resolvedFaviconUrl =
      resolveAssetUrl(seoSettings.faviconDataUrl) || workspaceFaviconHref || originalFaviconHref;

    faviconLink.setAttribute("href", resolvedFaviconUrl);
    const shortcutIcon = document.head.querySelector("link[rel='shortcut icon']");
    if (shortcutIcon) {
      shortcutIcon.setAttribute("href", resolvedFaviconUrl);
    }

    return () => {
      faviconLink.setAttribute("href", originalFaviconHref);
      if (shortcutIcon) {
        shortcutIcon.setAttribute("href", originalFaviconHref);
      }
    };
  }, [
    currentUrl,
    branding,
    isWorkspaceRoute,
    normalizedPath,
    seoSettings.faviconDataUrl,
    seoSettings.metaDescription,
    seoSettings.metaImageDataUrl,
    seoSettings.metaKeywords,
    seoSettings.metaTitle,
    seoSettings.metaUrl,
  ]);

  return null;
}
