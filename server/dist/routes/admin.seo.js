import fs from "node:fs";
import path from "node:path";
import { Router } from "express";
import { buildDynamicSitemap, loadSeoLanguageAudit, resolveUploadAssetFileOnDisk, } from "../services/seoMetadata.service.js";
import { resolveSeoHeadForRequest } from "../utils/seoRenderer.js";
import { getRuntimePublicOrigin } from "../config/deploymentOrigin.js";
const router = Router();
const getRequestOrigin = (req) => {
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
router.get("/diagnostics", async (req, res) => {
    try {
        const origin = getRequestOrigin(req);
        const [audit, ssrHome, sitemap] = await Promise.all([
            loadSeoLanguageAudit(),
            resolveSeoHeadForRequest(req, "/"),
            buildDynamicSitemap(origin),
        ]);
        const customFaviconUrl = audit.effectiveSeo.faviconDataUrl || "";
        const customFaviconResolvedOnDisk = customFaviconUrl
            ? Boolean(resolveUploadAssetFileOnDisk(customFaviconUrl))
            : false;
        const fallbackFaviconCandidates = [
            path.resolve(process.cwd(), "client/dist/favicon.ico"),
            path.resolve(process.cwd(), "client/public/favicon.ico"),
        ];
        const fallbackFaviconExists = fallbackFaviconCandidates.some((candidate) => fs.existsSync(candidate));
        const customOgImageUrl = audit.effectiveSeo.metaImageDataUrl || "";
        const customOgImageResolvedOnDisk = customOgImageUrl
            ? Boolean(resolveUploadAssetFileOnDisk(customOgImageUrl))
            : false;
        const checks = [];
        const titleLen = ssrHome.metaTitle.length;
        if (titleLen === 0) {
            checks.push({
                id: "title",
                status: "error",
                title: "Meta Title kosong",
                detail: "Isi Meta Title minimal 40–60 karakter agar tampil jelas di Google.",
            });
        }
        else if (titleLen < 40 || titleLen > 70) {
            checks.push({
                id: "title",
                status: "warning",
                title: `Meta Title berisiko diganti Google (${titleLen} karakter)`,
                detail: "Panjang optimal adalah 40–60 karakter agar Google tidak memotong atau menggantinya.",
            });
        }
        else {
            checks.push({
                id: "title",
                status: "ok",
                title: `Meta Title optimal (${titleLen} karakter)`,
                detail: "Panjang judul sudah ideal untuk hasil pencarian desktop dan mobile.",
            });
        }
        const descLen = ssrHome.metaDescription.length;
        if (descLen === 0) {
            checks.push({
                id: "description",
                status: "error",
                title: "Meta Description kosong",
                detail: "Google akan mengambil potongan teks acak dari halaman jika deskripsi kosong.",
            });
        }
        else if (descLen < 100) {
            checks.push({
                id: "description",
                status: "warning",
                title: `Meta Description terlalu pendek (${descLen} karakter)`,
                detail: "Deskripsi di bawah 100 karakter sering diabaikan Google dan diganti dengan cuplikan teks halaman.",
            });
        }
        else if (descLen > 165) {
            checks.push({
                id: "description",
                status: "warning",
                title: `Meta Description melebihi 160 karakter (${descLen})`,
                detail: "Sebagian kalimat akan terpotong dengan tanda (...) pada hasil pencarian.",
            });
        }
        else {
            checks.push({
                id: "description",
                status: "ok",
                title: `Meta Description optimal (${descLen} karakter)`,
                detail: "Ringkasan halaman sudah cukup deskriptif untuk Google Snippet.",
            });
        }
        if (audit.languages.id.hasUnpublishedChanges || audit.languages.en.hasUnpublishedChanges) {
            checks.push({
                id: "publish-sync",
                status: "warning",
                title: "Ada perubahan Draf yang belum dipublikasikan",
                detail: "Googlebot hanya membaca versi yang sudah dipublikasikan. Klik 'Publikasikan' untuk menerapkan draf terbaru.",
            });
        }
        else if (audit.effectiveSourceLang === "default") {
            checks.push({
                id: "publish-sync",
                status: "warning",
                title: "Masih memakai metadata bawaan sistem",
                detail: "Belum ada SEO kustom yang dipublikasikan. Simpan dan klik 'Publikasikan'.",
            });
        }
        else {
            checks.push({
                id: "publish-sync",
                status: "ok",
                title: `Tersinkronisasi dari versi terpublikasi (${audit.effectiveSourceLang.toUpperCase()})`,
                detail: "Metadata yang tersimpan di server HTML cocok dengan versi terpublikasi.",
            });
        }
        if (customFaviconUrl && !customFaviconResolvedOnDisk && !customFaviconUrl.startsWith("http")) {
            checks.push({
                id: "favicon",
                status: "warning",
                title: "File favicon kustom tidak ditemukan di disk",
                detail: "Unggah ulang favicon Anda lalu klik Publikasikan.",
            });
        }
        else if (customFaviconUrl || fallbackFaviconExists) {
            checks.push({
                id: "favicon",
                status: "ok",
                title: customFaviconUrl ? "Favicon kustom aktif" : "Favicon bawaan aktif",
                detail: `Disajikan di ${origin}/favicon.ico dan terhubung ke Schema.org Organization.`,
            });
        }
        else {
            checks.push({
                id: "favicon",
                status: "error",
                title: "Favicon tidak ditemukan",
                detail: "Unggah file favicon (.png/.ico) minimal 48x48 px.",
            });
        }
        checks.push({
            id: "sitemap",
            status: "ok",
            title: `Sitemap dinamis aktif (${sitemap.stats.totalUrls} URL)`,
            detail: `Mencakup ${sitemap.stats.staticCount} halaman utama, ${sitemap.stats.storeCount} toko aktif, dan ${sitemap.stats.productCount} produk terpublikasi.`,
        });
        return res.json({
            success: true,
            data: {
                checkedAt: new Date().toISOString(),
                origin,
                effectiveSourceLang: audit.effectiveSourceLang,
                languages: {
                    id: {
                        hasPublishedSeo: audit.languages.id.hasPublishedSeo,
                        hasUnpublishedChanges: audit.languages.id.hasUnpublishedChanges,
                        publishedAt: audit.languages.id.publishedAt,
                        draftUpdatedAt: audit.languages.id.draftUpdatedAt,
                    },
                    en: {
                        hasPublishedSeo: audit.languages.en.hasPublishedSeo,
                        hasUnpublishedChanges: audit.languages.en.hasUnpublishedChanges,
                        publishedAt: audit.languages.en.publishedAt,
                        draftUpdatedAt: audit.languages.en.draftUpdatedAt,
                    },
                },
                ssrHome: {
                    metaTitle: ssrHome.metaTitle,
                    metaDescription: ssrHome.metaDescription,
                    canonicalUrl: ssrHome.canonicalUrl,
                    favicon: ssrHome.favicon,
                    faviconMime: ssrHome.faviconMime,
                    metaImage: ssrHome.metaImage,
                    robots: ssrHome.robots,
                    customOgImageActive: Boolean(customOgImageUrl && (customOgImageResolvedOnDisk || customOgImageUrl.startsWith("http"))),
                },
                sitemap: {
                    url: `${origin}/sitemap.xml`,
                    ...sitemap.stats,
                },
                checks,
            },
        });
    }
    catch (error) {
        console.error("[admin.seo][diagnostics] failed:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to run live SEO diagnostics.",
        });
    }
});
export default router;
