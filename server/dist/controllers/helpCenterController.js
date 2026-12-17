import crypto from "crypto";
import { Op } from "sequelize";
import { HelpArticle, HelpCategory, HelpFeedback } from "../models/index.js";
import { ensureHelpCenterSeeded } from "../services/helpCenterSeed.service.js";
const POPULAR_TAGS = {
    id: [
        "Daftar Akun",
        "Verifikasi OTP",
        "Pembayaran iPaymu",
        "Lacak Pesanan",
        "Produk Digital",
        "Retur & Refund",
        "Buka Toko",
    ],
    en: [
        "Create Account",
        "OTP Verification",
        "iPaymu Payment",
        "Track Order",
        "Digital Products",
        "Return & Refund",
        "Open Store",
    ],
};
function buildVisitorHash(req, articleId) {
    const ip = String(req.headers["x-forwarded-for"] || req.ip || "")
        .split(",")[0]
        ?.trim() || "unknown";
    const ua = String(req.headers["user-agent"] || "unknown").slice(0, 160);
    return crypto
        .createHash("sha256")
        .update(`${articleId}|${ip}|${ua}`)
        .digest("hex");
}
function serializeCategory(cat, articles = []) {
    return {
        id: cat.id,
        slug: cat.slug,
        nameId: cat.nameId,
        nameEn: cat.nameEn,
        descriptionId: cat.descriptionId ?? "",
        descriptionEn: cat.descriptionEn ?? "",
        icon: cat.icon || "CircleHelp",
        sortOrder: cat.sortOrder,
        articleCount: articles.length,
        articles: articles.map((art) => ({
            id: art.id,
            categoryId: art.categoryId,
            slug: art.slug,
            tagId: art.tagId ?? "",
            tagEn: art.tagEn ?? "",
            titleId: art.titleId,
            titleEn: art.titleEn,
            summaryId: art.summaryId ?? "",
            summaryEn: art.summaryEn ?? "",
            sortOrder: art.sortOrder,
            isFeatured: Boolean(art.isFeatured),
            viewCount: Number(art.viewCount || 0),
            updatedAt: art.updatedAt,
        })),
    };
}
export async function getHelpCenterOverview(_req, res) {
    try {
        await ensureHelpCenterSeeded();
        const categories = await HelpCategory.findAll({
            where: { isActive: true },
            order: [
                ["sortOrder", "ASC"],
                ["id", "ASC"],
            ],
            include: [
                {
                    model: HelpArticle,
                    as: "articles",
                    where: { status: "PUBLISHED" },
                    required: false,
                    attributes: [
                        "id",
                        "categoryId",
                        "slug",
                        "tagId",
                        "tagEn",
                        "titleId",
                        "titleEn",
                        "summaryId",
                        "summaryEn",
                        "sortOrder",
                        "isFeatured",
                        "viewCount",
                        "updatedAt",
                    ],
                },
            ],
        });
        const formattedCategories = categories.map((cat) => {
            const sortedArticles = [...(cat.articles || [])].sort((a, b) => (a.sortOrder - b.sortOrder) || (a.id - b.id));
            return serializeCategory(cat, sortedArticles);
        });
        const activeCategoryIds = categories.map((c) => c.id);
        const featuredArticles = activeCategoryIds.length
            ? await HelpArticle.findAll({
                where: {
                    status: "PUBLISHED",
                    isFeatured: true,
                    categoryId: { [Op.in]: activeCategoryIds },
                },
                include: [
                    {
                        model: HelpCategory,
                        as: "category",
                        attributes: ["id", "slug", "nameId", "nameEn", "icon"],
                    },
                ],
                order: [
                    ["sortOrder", "ASC"],
                    ["viewCount", "DESC"],
                    ["id", "ASC"],
                ],
                limit: 8,
                attributes: [
                    "id",
                    "categoryId",
                    "slug",
                    "tagId",
                    "tagEn",
                    "titleId",
                    "titleEn",
                    "summaryId",
                    "summaryEn",
                    "viewCount",
                    "updatedAt",
                ],
            })
            : [];
        return res.json({
            success: true,
            data: {
                categories: formattedCategories,
                featuredArticles,
                popularTags: POPULAR_TAGS,
            },
        });
    }
    catch (error) {
        console.error("[helpCenter.overview] failed:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to load Help Center overview.",
        });
    }
}
export async function searchHelpArticles(req, res) {
    try {
        await ensureHelpCenterSeeded();
        const q = String(req.query.q || "").trim();
        const categorySlug = String(req.query.category || "").trim();
        const limit = Math.min(Math.max(Number(req.query.limit || 20), 1), 50);
        const activeCategories = await HelpCategory.findAll({
            where: {
                isActive: true,
                ...(categorySlug ? { slug: categorySlug } : {}),
            },
            attributes: ["id"],
        });
        const categoryIds = activeCategories.map((c) => c.id);
        if (categoryIds.length === 0) {
            return res.json({
                success: true,
                data: { items: [], query: q, total: 0 },
            });
        }
        const whereClause = {
            status: "PUBLISHED",
            categoryId: { [Op.in]: categoryIds },
        };
        if (q) {
            const pattern = `%${q}%`;
            whereClause[Op.or] = [
                { titleId: { [Op.like]: pattern } },
                { titleEn: { [Op.like]: pattern } },
                { summaryId: { [Op.like]: pattern } },
                { summaryEn: { [Op.like]: pattern } },
                { tagId: { [Op.like]: pattern } },
                { tagEn: { [Op.like]: pattern } },
                { keywords: { [Op.like]: pattern } },
                { contentHtmlId: { [Op.like]: pattern } },
                { contentHtmlEn: { [Op.like]: pattern } },
            ];
        }
        const items = await HelpArticle.findAll({
            where: whereClause,
            include: [
                {
                    model: HelpCategory,
                    as: "category",
                    attributes: ["id", "slug", "nameId", "nameEn", "icon"],
                },
            ],
            order: [
                ["isFeatured", "DESC"],
                ["viewCount", "DESC"],
                ["sortOrder", "ASC"],
                ["id", "ASC"],
            ],
            limit,
            attributes: [
                "id",
                "categoryId",
                "slug",
                "tagId",
                "tagEn",
                "titleId",
                "titleEn",
                "summaryId",
                "summaryEn",
                "isFeatured",
                "viewCount",
                "updatedAt",
            ],
        });
        return res.json({
            success: true,
            data: {
                items,
                query: q,
                total: items.length,
            },
        });
    }
    catch (error) {
        console.error("[helpCenter.search] failed:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to search Help Center articles.",
        });
    }
}
export async function getHelpCategoryBySlug(req, res) {
    try {
        await ensureHelpCenterSeeded();
        const slug = String(req.params.slug || "").trim();
        const category = await HelpCategory.findOne({
            where: { slug, isActive: true },
            include: [
                {
                    model: HelpArticle,
                    as: "articles",
                    where: { status: "PUBLISHED" },
                    required: false,
                    attributes: [
                        "id",
                        "categoryId",
                        "slug",
                        "tagId",
                        "tagEn",
                        "titleId",
                        "titleEn",
                        "summaryId",
                        "summaryEn",
                        "sortOrder",
                        "isFeatured",
                        "viewCount",
                        "updatedAt",
                    ],
                },
            ],
        });
        if (!category) {
            return res.status(404).json({
                success: false,
                message: "Help category not found.",
            });
        }
        const sortedArticles = [...(category.articles || [])].sort((a, b) => (a.sortOrder - b.sortOrder) || (a.id - b.id));
        return res.json({
            success: true,
            data: serializeCategory(category, sortedArticles),
        });
    }
    catch (error) {
        console.error("[helpCenter.category] failed:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to load Help category.",
        });
    }
}
export async function getHelpArticleBySlug(req, res) {
    try {
        await ensureHelpCenterSeeded();
        const slug = String(req.params.slug || "").trim();
        const article = await HelpArticle.findOne({
            where: { slug, status: "PUBLISHED" },
            include: [
                {
                    model: HelpCategory,
                    as: "category",
                    where: { isActive: true },
                    required: true,
                    attributes: ["id", "slug", "nameId", "nameEn", "descriptionId", "descriptionEn", "icon"],
                },
            ],
        });
        if (!article) {
            return res.status(404).json({
                success: false,
                message: "Help article not found.",
            });
        }
        // Increment view count asynchronously without blocking response
        HelpArticle.increment("viewCount", { where: { id: article.id } }).catch(() => { });
        const relatedArticles = await HelpArticle.findAll({
            where: {
                categoryId: article.categoryId,
                status: "PUBLISHED",
                id: { [Op.ne]: article.id },
            },
            order: [
                ["sortOrder", "ASC"],
                ["viewCount", "DESC"],
            ],
            limit: 5,
            attributes: [
                "id",
                "categoryId",
                "slug",
                "tagId",
                "tagEn",
                "titleId",
                "titleEn",
                "summaryId",
                "summaryEn",
                "viewCount",
                "updatedAt",
            ],
        });
        return res.json({
            success: true,
            data: {
                article: {
                    id: article.id,
                    categoryId: article.categoryId,
                    slug: article.slug,
                    tagId: article.tagId ?? "",
                    tagEn: article.tagEn ?? "",
                    titleId: article.titleId,
                    titleEn: article.titleEn,
                    summaryId: article.summaryId ?? "",
                    summaryEn: article.summaryEn ?? "",
                    contentHtmlId: article.contentHtmlId,
                    contentHtmlEn: article.contentHtmlEn,
                    keywords: article.keywords ?? "",
                    ctaLabelId: article.ctaLabelId ?? "",
                    ctaLabelEn: article.ctaLabelEn ?? "",
                    ctaUrl: article.ctaUrl ?? "",
                    isFeatured: Boolean(article.isFeatured),
                    viewCount: Number(article.viewCount || 0) + 1,
                    helpfulYesCount: Number(article.helpfulYesCount || 0),
                    helpfulNoCount: Number(article.helpfulNoCount || 0),
                    publishedAt: article.publishedAt,
                    updatedAt: article.updatedAt,
                    category: article.category,
                },
                relatedArticles,
            },
        });
    }
    catch (error) {
        console.error("[helpCenter.article] failed:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to load Help article.",
        });
    }
}
export async function submitHelpArticleFeedback(req, res) {
    try {
        const slug = String(req.params.slug || "").trim();
        const { isHelpful, reason, comment, lang } = req.body || {};
        if (typeof isHelpful !== "boolean") {
            return res.status(400).json({
                success: false,
                message: "isHelpful must be a boolean.",
            });
        }
        const article = await HelpArticle.findOne({
            where: { slug, status: "PUBLISHED" },
            attributes: ["id", "helpfulYesCount", "helpfulNoCount"],
        });
        if (!article) {
            return res.status(404).json({
                success: false,
                message: "Help article not found.",
            });
        }
        const cleanReason = typeof reason === "string" ? reason.trim().slice(0, 120) || null : null;
        const cleanComment = typeof comment === "string" ? comment.trim().slice(0, 1000) || null : null;
        const cleanLang = String(lang || "id").toLowerCase().startsWith("en") ? "en" : "id";
        const userId = req.user?.id ? Number(req.user.id) : null;
        const visitorHash = buildVisitorHash(req, article.id);
        // Prevent rapid accidental duplicate submission from same visitor within 10 minutes
        const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000);
        const recentVote = await HelpFeedback.findOne({
            where: {
                articleId: article.id,
                visitorHash,
                createdAt: { [Op.gte]: tenMinutesAgo },
            },
        });
        if (recentVote) {
            // Allow updating comment/reason on the same vote without double-counting
            if (cleanReason || cleanComment) {
                await recentVote.update({
                    reason: cleanReason ?? recentVote.reason,
                    comment: cleanComment ?? recentVote.comment,
                });
            }
            return res.json({
                success: true,
                data: {
                    feedbackId: recentVote.id,
                    alreadySubmitted: true,
                    helpfulYesCount: Number(article.helpfulYesCount || 0),
                    helpfulNoCount: Number(article.helpfulNoCount || 0),
                },
            });
        }
        const created = await HelpFeedback.create({
            articleId: article.id,
            isHelpful,
            reason: cleanReason,
            comment: cleanComment,
            lang: cleanLang,
            userId,
            visitorHash,
        });
        if (isHelpful) {
            await HelpArticle.increment("helpfulYesCount", { where: { id: article.id } });
        }
        else {
            await HelpArticle.increment("helpfulNoCount", { where: { id: article.id } });
        }
        const refreshed = await HelpArticle.findByPk(article.id, {
            attributes: ["helpfulYesCount", "helpfulNoCount"],
        });
        return res.status(201).json({
            success: true,
            data: {
                feedbackId: created.id,
                alreadySubmitted: false,
                helpfulYesCount: Number(refreshed?.helpfulYesCount ?? article.helpfulYesCount),
                helpfulNoCount: Number(refreshed?.helpfulNoCount ?? article.helpfulNoCount),
            },
        });
    }
    catch (error) {
        console.error("[helpCenter.feedback] failed:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to submit feedback.",
        });
    }
}
