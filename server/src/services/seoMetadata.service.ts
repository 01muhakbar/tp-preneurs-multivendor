import fs from "node:fs";
import path from "node:path";
import { QueryTypes } from "sequelize";
import { Product, Store, sequelize } from "../models/index.js";
import { isMissingUploadAsset } from "../utils/uploadAsset.js";

export type SeoSettingsPayload = {
  faviconDataUrl: string;
  metaTitle: string;
  metaDescription: string;
  metaUrl: string;
  metaKeywords: string;
  metaImageDataUrl: string;
};

export type SeoLanguageAuditRow = {
  lang: string;
  hasPublishedSeo: boolean;
  hasUnpublishedChanges: boolean;
  publishedAt: string | null;
  draftUpdatedAt: string | null;
  publishedSeo: SeoSettingsPayload;
  draftSeo: SeoSettingsPayload;
};

const DEFAULT_SEO_PAYLOAD: SeoSettingsPayload = {
  faviconDataUrl: "",
  metaTitle: "",
  metaDescription: "",
  metaUrl: "",
  metaKeywords: "",
  metaImageDataUrl: "",
};

const toText = (value: unknown, fallback = "") => {
  const normalized = String(value ?? "").trim();
  return normalized || fallback;
};

const firstText = (...values: unknown[]) => {
  for (const value of values) {
    const normalized = String(value ?? "").trim();
    if (normalized) return normalized;
  }
  return "";
};

export const stripHtmlToSnippet = (raw: unknown, maxLen = 160): string => {
  const text = String(raw ?? "")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/\s+/g, " ")
    .trim();

  if (!text) return "";
  if (text.length <= maxLen) return text;
  return `${text.slice(0, Math.max(10, maxLen - 3)).trim()}...`;
};

export const normalizeSeoPayload = (raw: unknown): SeoSettingsPayload => {
  const source = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as any) : {};
  const favicon = toText(
    firstText(source.faviconDataUrl, source.favicon, source.faviconImage),
    ""
  );
  const metaImage = toText(
    firstText(source.metaImageDataUrl, source.metaImage, source.image),
    ""
  );

  return {
    faviconDataUrl: isMissingUploadAsset(favicon) ? "" : favicon,
    metaTitle: toText(source.metaTitle, ""),
    metaDescription: toText(source.metaDescription, ""),
    metaUrl: toText(source.metaUrl, ""),
    metaKeywords: toText(source.metaKeywords, ""),
    metaImageDataUrl: isMissingUploadAsset(metaImage) ? "" : metaImage,
  };
};

export const hasAnySeoContent = (seo: SeoSettingsPayload): boolean =>
  Boolean(
    seo.metaTitle ||
      seo.metaDescription ||
      seo.metaUrl ||
      seo.metaKeywords ||
      seo.faviconDataUrl ||
      seo.metaImageDataUrl
  );

const parseCustomizationSeoObject = (raw: unknown): SeoSettingsPayload => {
  if (!raw) return { ...DEFAULT_SEO_PAYLOAD };
  try {
    const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
    const seo = parsed?.seoSettings || parsed?.seo || {};
    return normalizeSeoPayload(seo);
  } catch {
    return { ...DEFAULT_SEO_PAYLOAD };
  }
};

export const resolveIconMimeType = (assetUrl: unknown): string => {
  const clean = String(assetUrl || "").split("?")[0].trim().toLowerCase();
  if (clean.endsWith(".ico")) return "image/x-icon";
  if (clean.endsWith(".webp")) return "image/webp";
  if (clean.endsWith(".svg")) return "image/svg+xml";
  if (clean.endsWith(".jpg") || clean.endsWith(".jpeg")) return "image/jpeg";
  return "image/png";
};

export const resolveUploadAssetFileOnDisk = (assetUrl: unknown): string | null => {
  const raw = String(assetUrl || "").split("?")[0].trim();
  if (!raw || !raw.startsWith("/uploads/")) return null;
  const relative = raw.replace(/^\/uploads\//, "").replace(/\\/g, "/");
  if (!relative || relative.includes("..")) return null;

  const baseCandidates = [
    path.resolve(process.cwd(), process.env.UPLOAD_DIR || "uploads"),
    path.resolve(process.cwd(), "server/public/uploads"),
    path.resolve(process.cwd(), "client/public/uploads"),
    path.resolve(process.cwd(), "client/dist/uploads"),
    path.resolve(process.cwd(), "uploads"),
    path.resolve(process.cwd(), "server/uploads"),
    path.resolve(process.cwd(), "public/uploads"),
    path.resolve(process.cwd(), "../server/public/uploads"),
    path.resolve(process.cwd(), "../uploads"),
    path.resolve(process.cwd(), "../server/uploads"),
  ];

  for (const base of baseCandidates) {
    const candidate = path.resolve(base, relative);
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      return candidate;
    }
  }
  return null;
};

export async function loadSeoLanguageAudit(): Promise<{
  effectiveSourceLang: "id" | "en" | "default";
  effectiveSeo: SeoSettingsPayload;
  languages: Record<"id" | "en", SeoLanguageAuditRow>;
}> {
  const emptyRow = (lang: string): SeoLanguageAuditRow => ({
    lang,
    hasPublishedSeo: false,
    hasUnpublishedChanges: false,
    publishedAt: null,
    draftUpdatedAt: null,
    publishedSeo: { ...DEFAULT_SEO_PAYLOAD },
    draftSeo: { ...DEFAULT_SEO_PAYLOAD },
  });

  const result = {
    id: emptyRow("id"),
    en: emptyRow("en"),
  };

  try {
    const rows = (await sequelize.query(
      `
        SELECT lang, data, draftData, publishedData, hasUnpublishedChanges, draftUpdatedAt, publishedAt
        FROM store_customizations
        WHERE lang IN ('id', 'en')
      `,
      { type: QueryTypes.SELECT }
    )) as any[];

    for (const row of rows) {
      const langKey = String(row?.lang || "").trim().toLowerCase();
      if (langKey !== "id" && langKey !== "en") continue;
      const publishedSeo = parseCustomizationSeoObject(row?.publishedData ?? row?.data);
      const draftSeo = parseCustomizationSeoObject(
        row?.draftData ?? row?.publishedData ?? row?.data
      );
      result[langKey] = {
        lang: langKey,
        hasPublishedSeo: hasAnySeoContent(publishedSeo),
        hasUnpublishedChanges: Boolean(Number(row?.hasUnpublishedChanges) || row?.hasUnpublishedChanges === true),
        publishedAt: row?.publishedAt ? new Date(row.publishedAt).toISOString() : null,
        draftUpdatedAt: row?.draftUpdatedAt ? new Date(row.draftUpdatedAt).toISOString() : null,
        publishedSeo,
        draftSeo,
      };
    }
  } catch (error) {
    console.error("[seoMetadata] Failed to query store_customizations:", error);
  }

  // Primary market is Indonesian (<html lang="id">), so prefer published `id` SEO first, then `en`.
  if (result.id.hasPublishedSeo) {
    return {
      effectiveSourceLang: "id",
      effectiveSeo: result.id.publishedSeo,
      languages: result,
    };
  }
  if (result.en.hasPublishedSeo) {
    return {
      effectiveSourceLang: "en",
      effectiveSeo: result.en.publishedSeo,
      languages: result,
    };
  }

  return {
    effectiveSourceLang: "default",
    effectiveSeo: { ...DEFAULT_SEO_PAYLOAD },
    languages: result,
  };
}

export async function loadPublishedSeoSettings(): Promise<SeoSettingsPayload> {
  const audit = await loadSeoLanguageAudit();
  return audit.effectiveSeo;
}

export const STATIC_ROUTE_SEO_DEFAULTS: Record<
  string,
  { title: string; description: string; canonicalPath: string }
> = {
  "/shop": {
    title: "Belanja & Cari Produk | TP PRENEURS",
    description:
      "Jelajahi katalog produk inovatif, buku, media pembelajaran, dan karya kreatif edupreneur di TP PRENEURS.",
    canonicalPath: "/shop",
  },
  "/search": {
    title: "Pencarian Produk | TP PRENEURS",
    description:
      "Cari produk dan toko resmi pilihan Anda di TP PRENEURS Marketplace Multivendor.",
    canonicalPath: "/shop",
  },
  "/categories": {
    title: "Kategori Produk | TP PRENEURS",
    description:
      "Temukan berbagai kategori produk edupreneur dan inovasi mahasiswa terpercaya di TP PRENEURS.",
    canonicalPath: "/categories",
  },
  "/offers": {
    title: "Promo & Penawaran Spesial | TP PRENEURS",
    description:
      "Dapatkan kupon diskon, voucher toko, dan promo produk terbaik di TP PRENEURS.",
    canonicalPath: "/offers",
  },
  "/about-us": {
    title: "Tentang Kami | TP PRENEURS",
    description:
      "Mengenal TP PRENEURS, platform marketplace multivendor untuk karya edupreneur dan technopreneur muda.",
    canonicalPath: "/about-us",
  },
  "/faq": {
    title: "Tanya Jawab (FAQ) | TP PRENEURS",
    description:
      "Panduan belanja, pembayaran, pengiriman, dan berjualan di TP PRENEURS.",
    canonicalPath: "/faq",
  },
  "/faqs": {
    title: "Tanya Jawab (FAQ) | TP PRENEURS",
    description:
      "Panduan belanja, pembayaran, pengiriman, dan berjualan di TP PRENEURS.",
    canonicalPath: "/faq",
  },
  "/contact-us": {
    title: "Hubungi Kami | TP PRENEURS",
    description:
      "Hubungi tim layanan pelanggan dan dukungan mitra penjual TP PRENEURS.",
    canonicalPath: "/contact-us",
  },
  "/privacy-policy": {
    title: "Kebijakan Privasi | TP PRENEURS",
    description:
      "Informasi perlindungan data pribadi dan privasi pengguna di platform TP PRENEURS.",
    canonicalPath: "/privacy-policy",
  },
  "/terms": {
    title: "Syarat & Ketentuan | TP PRENEURS",
    description:
      "Syarat dan ketentuan penggunaan platform belanja dan toko mitra TP PRENEURS.",
    canonicalPath: "/terms",
  },
  "/terms-and-conditions": {
    title: "Syarat & Ketentuan | TP PRENEURS",
    description:
      "Syarat dan ketentuan penggunaan platform belanja dan toko mitra TP PRENEURS.",
    canonicalPath: "/terms",
  },
};

const escapeXml = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");

type SitemapCacheEntry = {
  origin: string;
  xml: string;
  stats: {
    staticCount: number;
    storeCount: number;
    productCount: number;
    totalUrls: number;
    generatedAt: string;
  };
  expiresAt: number;
};

const SITEMAP_CACHE_TTL_MS = 5 * 60 * 1000;
let sitemapCache: SitemapCacheEntry | null = null;

export const invalidateSeoSitemapCache = () => {
  sitemapCache = null;
};

export async function buildDynamicSitemap(origin: string) {
  const normalizedOrigin = String(origin || "https://tppreneurs.com").replace(/\/+$/, "");
  if (
    sitemapCache &&
    sitemapCache.origin === normalizedOrigin &&
    Date.now() < sitemapCache.expiresAt
  ) {
    return sitemapCache;
  }

  const nowIso = new Date().toISOString();
  const staticEntries = [
    { loc: "/", changefreq: "daily", priority: "1.0", lastmod: nowIso },
    { loc: "/shop", changefreq: "daily", priority: "0.9", lastmod: nowIso },
    { loc: "/categories", changefreq: "weekly", priority: "0.8", lastmod: nowIso },
    { loc: "/offers", changefreq: "daily", priority: "0.8", lastmod: nowIso },
    { loc: "/about-us", changefreq: "monthly", priority: "0.6", lastmod: nowIso },
    { loc: "/faq", changefreq: "monthly", priority: "0.6", lastmod: nowIso },
    { loc: "/contact-us", changefreq: "monthly", priority: "0.5", lastmod: nowIso },
    { loc: "/privacy-policy", changefreq: "yearly", priority: "0.4", lastmod: nowIso },
    { loc: "/terms", changefreq: "yearly", priority: "0.4", lastmod: nowIso },
  ];

  let storeEntries: Array<{ loc: string; changefreq: string; priority: string; lastmod: string }> =
    [];
  let productEntries: Array<{ loc: string; changefreq: string; priority: string; lastmod: string }> =
    [];

  try {
    const stores = await Store.findAll({
      where: { status: "ACTIVE" } as any,
      attributes: ["slug", "updatedAt"],
      order: [["updatedAt", "DESC"]],
      limit: 2000,
    });
    storeEntries = stores
      .map((store: any) => {
        const slug = toText(store?.slug);
        if (!slug) return null;
        return {
          loc: `/store/${encodeURIComponent(slug)}`,
          changefreq: "weekly",
          priority: "0.8",
          lastmod: store?.updatedAt ? new Date(store.updatedAt).toISOString() : nowIso,
        };
      })
      .filter(Boolean) as any[];
  } catch (error) {
    console.error("[seoSitemap] Failed to load active stores:", error);
  }

  try {
    const products = await Product.findAll({
      where: { status: "active", isPublished: true } as any,
      attributes: ["slug", "updatedAt"],
      order: [["updatedAt", "DESC"]],
      limit: 5000,
    });
    productEntries = products
      .map((product: any) => {
        const slug = toText(product?.slug);
        if (!slug) return null;
        return {
          loc: `/product/${encodeURIComponent(slug)}`,
          changefreq: "weekly",
          priority: "0.7",
          lastmod: product?.updatedAt ? new Date(product.updatedAt).toISOString() : nowIso,
        };
      })
      .filter(Boolean) as any[];
  } catch (error) {
    console.error("[seoSitemap] Failed to load published products:", error);
  }

  const allUrls = [...staticEntries, ...storeEntries, ...productEntries];
  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...allUrls.map((entry) =>
      [
        "  <url>",
        `    <loc>${escapeXml(`${normalizedOrigin}${entry.loc}`)}</loc>`,
        `    <lastmod>${escapeXml(entry.lastmod)}</lastmod>`,
        `    <changefreq>${escapeXml(entry.changefreq)}</changefreq>`,
        `    <priority>${escapeXml(entry.priority)}</priority>`,
        "  </url>",
      ].join("\n")
    ),
    "</urlset>",
    "",
  ].join("\n");

  sitemapCache = {
    origin: normalizedOrigin,
    xml,
    stats: {
      staticCount: staticEntries.length,
      storeCount: storeEntries.length,
      productCount: productEntries.length,
      totalUrls: allUrls.length,
      generatedAt: nowIso,
    },
    expiresAt: Date.now() + SITEMAP_CACHE_TTL_MS,
  };

  return sitemapCache;
}
