import fs from "fs";
import path from "path";
import { Product, Store } from "../models/index.js";
import { getRuntimePublicOrigin } from "../config/deploymentOrigin.js";
import { isMissingUploadAsset } from "./uploadAsset.js";
import { STATIC_ROUTE_SEO_DEFAULTS, loadPublishedSeoSettings, resolveIconMimeType, stripHtmlToSnippet, } from "../services/seoMetadata.service.js";
const DEFAULT_TITLE = "TP PRENEURS | Marketplace Edupreneur & Karya Inovasi Kampus";
const DEFAULT_DESCRIPTION = "Temukan produk inovasi, media pembelajaran digital, buku berkualitas, dan karya kreatif mahasiswa terpercaya di TP PRENEURS Marketplace Multivendor.";
const DEFAULT_IMAGE_PATH = "/og-image.png";
const DEFAULT_FAVICON_PATH = "/favicon.png";
const isHttpUrl = (value) => /^https?:\/\//i.test(value);
const isCrawlerUnsafeAsset = (value) => /^(data:|blob:)/i.test(value);
const escapeHtml = (value) => value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
const toText = (value, fallback = "") => {
    const normalized = String(value ?? "").trim();
    return normalized || fallback;
};
const stripExistingSeoTags = (html) => html
    .replace(/<title>[\s\S]*?<\/title>/gi, "")
    .replace(/<meta\s+[^>]*name=["']description["'][^>]*>\s*/gi, "")
    .replace(/<meta\s+[^>]*name=["']keywords["'][^>]*>\s*/gi, "")
    .replace(/<meta\s+[^>]*name=["']robots["'][^>]*>\s*/gi, "")
    .replace(/<meta\s+[^>]*property=["']og:[^"']+["'][^>]*>\s*/gi, "")
    .replace(/<meta\s+[^>]*name=["']twitter:[^"']+["'][^>]*>\s*/gi, "")
    .replace(/<link\s+[^>]*rel=["']canonical["'][^>]*>\s*/gi, "")
    .replace(/<link\s+[^>]*rel=["']icon["'][^>]*>\s*/gi, "")
    .replace(/<link\s+[^>]*rel=["']shortcut icon["'][^>]*>\s*/gi, "")
    .replace(/<link\s+[^>]*rel=["']apple-touch-icon["'][^>]*>\s*/gi, "");
const resolveOrigin = (req) => {
    const host = String(req.get("host") || "").trim();
    if (host) {
        const forwardedProto = String(req.get("x-forwarded-proto") || "")
            .split(",")[0]
            ?.trim();
        const protocol = forwardedProto || req.protocol || (req.secure ? "https" : "http");
        return `${protocol}://${host}`;
    }
    return getRuntimePublicOrigin() || "https://tppreneurs.com";
};
const resolveAssetAbsoluteUrl = (req, assetUrl) => {
    const asset = String(assetUrl || "").trim();
    if (!asset)
        return "";
    if (isCrawlerUnsafeAsset(asset)) {
        return "";
    }
    if (isMissingUploadAsset(asset)) {
        return "";
    }
    if (isHttpUrl(asset)) {
        return asset;
    }
    const origin = resolveOrigin(req);
    const leadingSlash = asset.startsWith("/") ? "" : "/";
    return `${origin}${leadingSlash}${asset}`;
};
const resolveSeoAssetAbsoluteUrl = (req, assetUrl, fallbackPath) => resolveAssetAbsoluteUrl(req, assetUrl) ||
    resolveAssetAbsoluteUrl(req, fallbackPath);
const resolveCanonicalUrl = (req, rawUrl, fallbackPath) => {
    const configured = toText(rawUrl);
    const effectiveFallback = fallbackPath || req.path || "/";
    const target = configured || effectiveFallback;
    return resolveAssetAbsoluteUrl(req, target) || resolveAssetAbsoluteUrl(req, effectiveFallback);
};
const isPrivateRoute = (pathname) => [
    "/admin",
    "/seller",
    "/user",
    "/cart",
    "/checkout",
    "/wishlist",
    "/auth",
    "/account",
].some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
const normalizeRoutePath = (pathname) => {
    const clean = String(pathname || "/").split("?")[0].trim();
    if (clean.length > 1 && clean.endsWith("/"))
        return clean.slice(0, -1);
    return clean || "/";
};
export async function resolveSeoHeadForRequest(req, overridePath) {
    const pathname = normalizeRoutePath(overridePath || req.path || "/");
    const globalSeo = await loadPublishedSeoSettings();
    let metaTitle = DEFAULT_TITLE;
    let metaDescription = DEFAULT_DESCRIPTION;
    let metaKeywords = toText(globalSeo?.metaKeywords);
    let metaImage = resolveSeoAssetAbsoluteUrl(req, globalSeo?.metaImageDataUrl, DEFAULT_IMAGE_PATH);
    let favicon = resolveSeoAssetAbsoluteUrl(req, globalSeo?.faviconDataUrl, DEFAULT_FAVICON_PATH);
    let canonicalUrl = resolveCanonicalUrl(req, pathname, pathname);
    let ogType = "website";
    let extraSchemaNodes = [];
    const robots = isPrivateRoute(pathname)
        ? "noindex,nofollow,noarchive"
        : "index,follow";
    const storeMatch = pathname.match(/^\/store\/([^/?#]+)$/i);
    const productMatch = pathname.match(/^\/product\/([^/?#]+)$/i);
    const isHomeRoute = pathname === "/";
    if (storeMatch && storeMatch[1]) {
        const rawSlug = decodeURIComponent(storeMatch[1]).trim().toLowerCase();
        try {
            const store = await Store.findOne({
                where: { slug: rawSlug },
            });
            if (store && String(store.status).toUpperCase() === "ACTIVE") {
                const storeName = toText(store.name, "Toko Resmi");
                metaTitle = `${storeName} - Toko Resmi | TP PRENEURS`;
                const snippet = stripHtmlToSnippet(store.description, 170);
                metaDescription = snippet
                    ? `${storeName} adalah toko resmi di TP PRENEURS. ${snippet}`
                    : `Kunjungi toko online resmi ${storeName} di TP PRENEURS. Temukan produk berkualitas, penawaran terbaik, dan kemudahan belanja terpercaya.`;
                canonicalUrl = resolveCanonicalUrl(req, `/store/${store.slug}`, `/store/${store.slug}`);
                if (store.logoUrl) {
                    metaImage = resolveSeoAssetAbsoluteUrl(req, store.logoUrl, DEFAULT_IMAGE_PATH);
                }
                else if (store.bannerUrl) {
                    metaImage = resolveSeoAssetAbsoluteUrl(req, store.bannerUrl, DEFAULT_IMAGE_PATH);
                }
                extraSchemaNodes.push({
                    "@type": "Store",
                    "@id": `${canonicalUrl}#store`,
                    name: storeName,
                    url: canonicalUrl,
                    description: metaDescription,
                    image: metaImage,
                });
            }
        }
        catch (err) {
            console.error("[seoRenderer] Store lookup failed:", err);
        }
    }
    else if (productMatch && productMatch[1]) {
        const slug = decodeURIComponent(productMatch[1]).trim().toLowerCase();
        try {
            const product = await Product.findOne({
                where: { slug, status: "active", isPublished: true },
                include: [
                    {
                        model: Store,
                        as: "store",
                        attributes: ["name", "slug", "status"],
                        required: false,
                    },
                ],
            });
            if (product) {
                const productSeo = product.seo && typeof product.seo === "object" ? product.seo : {};
                const storeName = toText(product?.store?.name);
                metaTitle = toText(productSeo.metaTitle, storeName ? `${product.name} - ${storeName} | TP PRENEURS` : `${product.name} | TP PRENEURS`);
                const cleanDesc = stripHtmlToSnippet(productSeo.metaDescription || product.description, 160);
                metaDescription =
                    cleanDesc ||
                        `Beli ${product.name} berkualitas${storeName ? ` dari ${storeName}` : ""} di TP PRENEURS.`;
                canonicalUrl = resolveCanonicalUrl(req, `/product/${product.slug}`, `/product/${product.slug}`);
                ogType = "product";
                const rawImages = Array.isArray(product.imagePaths) ? product.imagePaths : [];
                const primaryImage = toText(product.promoImagePath, toText(rawImages[0]));
                if (primaryImage) {
                    metaImage = resolveSeoAssetAbsoluteUrl(req, primaryImage, DEFAULT_IMAGE_PATH);
                }
                const effectivePrice = Number(product.salePrice) > 0 && Number(product.salePrice) < Number(product.price)
                    ? Number(product.salePrice)
                    : Number(product.price || 0);
                extraSchemaNodes.push({
                    "@type": "Product",
                    "@id": `${canonicalUrl}#product`,
                    name: product.name,
                    description: metaDescription,
                    image: metaImage,
                    sku: product.sku || undefined,
                    url: canonicalUrl,
                    offers: {
                        "@type": "Offer",
                        priceCurrency: "IDR",
                        price: Number.isFinite(effectivePrice) ? effectivePrice : 0,
                        availability: Number(product.stock || 0) > 0
                            ? "https://schema.org/InStock"
                            : "https://schema.org/OutOfStock",
                        url: canonicalUrl,
                    },
                });
            }
        }
        catch (err) {
            console.error("[seoRenderer] Product lookup failed:", err);
        }
    }
    else if (isHomeRoute) {
        metaTitle = toText(globalSeo?.metaTitle, DEFAULT_TITLE);
        metaDescription = toText(globalSeo?.metaDescription, DEFAULT_DESCRIPTION);
        canonicalUrl = resolveCanonicalUrl(req, globalSeo?.metaUrl || "/", "/");
    }
    else {
        const staticRoute = STATIC_ROUTE_SEO_DEFAULTS[pathname];
        if (staticRoute) {
            metaTitle = staticRoute.title;
            metaDescription = staticRoute.description;
            canonicalUrl = resolveCanonicalUrl(req, staticRoute.canonicalPath, staticRoute.canonicalPath);
        }
        else if (isPrivateRoute(pathname)) {
            metaTitle = pathname.startsWith("/admin")
                ? "TP PRENEURS | Admin Workspace"
                : pathname.startsWith("/seller")
                    ? "TP PRENEURS | Seller Workspace"
                    : toText(globalSeo?.metaTitle, DEFAULT_TITLE);
            canonicalUrl = resolveCanonicalUrl(req, pathname, pathname);
        }
        else {
            metaTitle = toText(globalSeo?.metaTitle, DEFAULT_TITLE);
            metaDescription = toText(globalSeo?.metaDescription, DEFAULT_DESCRIPTION);
            canonicalUrl = resolveCanonicalUrl(req, pathname, pathname);
        }
    }
    const origin = resolveOrigin(req);
    const faviconMime = resolveIconMimeType(favicon);
    const appleTouchIcon = resolveSeoAssetAbsoluteUrl(req, globalSeo?.faviconDataUrl || "/apple-touch-icon.png", DEFAULT_FAVICON_PATH);
    const schemaGraph = {
        "@context": "https://schema.org",
        "@graph": [
            {
                "@type": "WebSite",
                "@id": `${origin}/#website`,
                url: `${origin}/`,
                name: "TP PRENEURS",
                description: toText(globalSeo?.metaDescription, DEFAULT_DESCRIPTION),
                potentialAction: {
                    "@type": "SearchAction",
                    target: `${origin}/shop?q={search_term_string}`,
                    "query-input": "required name=search_term_string",
                },
                publisher: {
                    "@id": `${origin}/#organization`,
                },
            },
            {
                "@type": "Organization",
                "@id": `${origin}/#organization`,
                name: "TP PRENEURS",
                url: `${origin}/`,
                logo: {
                    "@type": "ImageObject",
                    url: favicon,
                },
            },
            ...extraSchemaNodes,
        ],
    };
    return {
        pathname,
        metaTitle,
        metaDescription,
        metaKeywords,
        metaImage,
        favicon,
        faviconMime,
        appleTouchIcon,
        canonicalUrl,
        robots,
        ogType,
        schemaGraph,
    };
}
export const seoRenderer = (clientDistDir) => {
    const indexHtmlPath = path.join(clientDistDir, "index.html");
    return async (req, res, next) => {
        try {
            if (!fs.existsSync(indexHtmlPath)) {
                return next();
            }
            let html = stripExistingSeoTags(await fs.promises.readFile(indexHtmlPath, "utf8"));
            const seoHead = await resolveSeoHeadForRequest(req);
            const ogTags = `
        <title>${escapeHtml(seoHead.metaTitle)}</title>
        <meta name="description" content="${escapeHtml(seoHead.metaDescription)}" />
        ${seoHead.metaKeywords ? `<meta name="keywords" content="${escapeHtml(seoHead.metaKeywords)}" />` : ""}
        <meta name="robots" content="${seoHead.robots}" />
        <link rel="canonical" href="${escapeHtml(seoHead.canonicalUrl)}" />
        <link rel="icon" type="${escapeHtml(seoHead.faviconMime)}" href="${escapeHtml(seoHead.favicon)}" />
        <link rel="shortcut icon" href="${escapeHtml(seoHead.favicon)}" />
        <link rel="apple-touch-icon" href="${escapeHtml(seoHead.appleTouchIcon)}" />
        <meta property="og:site_name" content="TP Preneurs" />
        <meta property="og:type" content="${escapeHtml(seoHead.ogType)}" />
        <meta property="og:locale" content="id_ID" />
        <meta property="og:title" content="${escapeHtml(seoHead.metaTitle)}" />
        <meta property="og:description" content="${escapeHtml(seoHead.metaDescription)}" />
        <meta property="og:url" content="${escapeHtml(seoHead.canonicalUrl)}" />
        <meta property="og:image" content="${escapeHtml(seoHead.metaImage)}" />
        <meta property="og:image:secure_url" content="${escapeHtml(seoHead.metaImage)}" />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        <meta property="og:image:alt" content="${escapeHtml(seoHead.metaTitle)}" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:site" content="@tppreneurs" />
        <meta name="twitter:title" content="${escapeHtml(seoHead.metaTitle)}" />
        <meta name="twitter:description" content="${escapeHtml(seoHead.metaDescription)}" />
        <meta name="twitter:image" content="${escapeHtml(seoHead.metaImage)}" />
        <meta name="twitter:image:alt" content="${escapeHtml(seoHead.metaTitle)}" />
        <script type="application/ld+json">${JSON.stringify(seoHead.schemaGraph)}</script>
      `;
            html = html.replace("</head>", `${ogTags}</head>`);
            return res.send(html);
        }
        catch (error) {
            console.error("[seoRenderer] Error rendering HTML:", error);
            return res.sendFile(indexHtmlPath);
        }
    };
};
