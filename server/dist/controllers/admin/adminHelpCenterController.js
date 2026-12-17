import { Op, fn, col } from "sequelize";
import { HelpArticle, HelpCategory, HelpFeedback, User } from "../../models/index.js";
import { ensureHelpCenterSeeded, seedHelpCenterData, } from "../../services/helpCenterSeed.service.js";
const ALLOWED_STATUSES = ["DRAFT", "PUBLISHED", "ARCHIVED"];
function slugify(value) {
    return String(value || "")
        .toLowerCase()
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 160);
}
function toSafeInt(value, fallback = 0) {
    const num = Number(value);
    return Number.isFinite(num) ? Math.trunc(num) : fallback;
}
function toSafeBool(value, fallback = false) {
    if (typeof value === "boolean")
        return value;
    if (typeof value === "number")
        return value !== 0;
    if (typeof value === "string") {
        const lower = value.trim().toLowerCase();
        if (["true", "1", "yes", "on"].includes(lower))
            return true;
        if (["false", "0", "no", "off"].includes(lower))
            return false;
    }
    return fallback;
}
// ---------------------------------------------------------------------------
// SUMMARY
// ---------------------------------------------------------------------------
export async function getAdminHelpSummary(_req, res) {
    try {
        await ensureHelpCenterSeeded();
        const [totalCategories, activeCategories, totalArticles, publishedArticles, draftArticles, archivedArticles, totalFeedbacks, helpfulFeedbacks, viewRow,] = await Promise.all([
            HelpCategory.count(),
            HelpCategory.count({ where: { isActive: true } }),
            HelpArticle.count(),
            HelpArticle.count({ where: { status: "PUBLISHED" } }),
            HelpArticle.count({ where: { status: "DRAFT" } }),
            HelpArticle.count({ where: { status: "ARCHIVED" } }),
            HelpFeedback.count(),
            HelpFeedback.count({ where: { isHelpful: true } }),
            HelpArticle.findOne({
                attributes: [[fn("COALESCE", fn("SUM", col("view_count")), 0), "totalViews"]],
                raw: true,
            }),
        ]);
        const notHelpfulFeedbacks = Math.max(0, totalFeedbacks - helpfulFeedbacks);
        const helpfulRate = totalFeedbacks > 0 ? Math.round((helpfulFeedbacks / totalFeedbacks) * 100) : 0;
        return res.json({
            success: true,
            data: {
                totalCategories,
                activeCategories,
                totalArticles,
                publishedArticles,
                draftArticles,
                archivedArticles,
                totalViews: Number(viewRow?.totalViews || 0),
                totalFeedbacks,
                helpfulFeedbacks,
                notHelpfulFeedbacks,
                helpfulRate,
            },
        });
    }
    catch (error) {
        console.error("[adminHelpCenter.summary] failed:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to load Help Center summary.",
        });
    }
}
export async function seedDefaultHelpCenter(_req, res) {
    try {
        const result = await seedHelpCenterData({ forceUpsert: false });
        return res.json({
            success: true,
            data: result,
        });
    }
    catch (error) {
        console.error("[adminHelpCenter.seedDefaults] failed:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to seed default Help Center content.",
        });
    }
}
// ---------------------------------------------------------------------------
// CATEGORIES CRUD
// ---------------------------------------------------------------------------
export async function listAdminHelpCategories(_req, res) {
    try {
        await ensureHelpCenterSeeded();
        const categories = await HelpCategory.findAll({
            order: [
                ["sortOrder", "ASC"],
                ["id", "ASC"],
            ],
            include: [
                {
                    model: HelpArticle,
                    as: "articles",
                    attributes: ["id", "status"],
                },
            ],
        });
        const items = categories.map((cat) => {
            const articles = cat.articles || [];
            return {
                id: cat.id,
                slug: cat.slug,
                nameId: cat.nameId,
                nameEn: cat.nameEn,
                descriptionId: cat.descriptionId ?? "",
                descriptionEn: cat.descriptionEn ?? "",
                icon: cat.icon,
                sortOrder: cat.sortOrder,
                isActive: Boolean(cat.isActive),
                articleCount: articles.length,
                publishedCount: articles.filter((a) => a.status === "PUBLISHED").length,
                createdAt: cat.createdAt,
                updatedAt: cat.updatedAt,
            };
        });
        return res.json({
            success: true,
            data: { items },
        });
    }
    catch (error) {
        console.error("[adminHelpCenter.listCategories] failed:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to list Help Center categories.",
        });
    }
}
export async function createAdminHelpCategory(req, res) {
    try {
        const body = req.body || {};
        const nameId = String(body.nameId || "").trim();
        const nameEn = String(body.nameEn || nameId).trim();
        const slug = slugify(body.slug || nameId || nameEn);
        if (!nameId || !slug) {
            return res.status(400).json({
                success: false,
                message: "Category name (ID) and valid slug are required.",
            });
        }
        const exists = await HelpCategory.findOne({ where: { slug } });
        if (exists) {
            return res.status(409).json({
                success: false,
                message: `Category slug "${slug}" already exists.`,
            });
        }
        const created = await HelpCategory.create({
            slug,
            nameId,
            nameEn: nameEn || nameId,
            descriptionId: String(body.descriptionId || "").trim() || null,
            descriptionEn: String(body.descriptionEn || "").trim() || null,
            icon: String(body.icon || "CircleHelp").trim().slice(0, 64) || "CircleHelp",
            sortOrder: toSafeInt(body.sortOrder, 0),
            isActive: toSafeBool(body.isActive, true),
        });
        return res.status(201).json({
            success: true,
            data: created,
        });
    }
    catch (error) {
        console.error("[adminHelpCenter.createCategory] failed:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to create Help Center category.",
        });
    }
}
export async function updateAdminHelpCategory(req, res) {
    try {
        const id = toSafeInt(req.params.id, 0);
        const category = await HelpCategory.findByPk(id);
        if (!category) {
            return res.status(404).json({
                success: false,
                message: "Help category not found.",
            });
        }
        const body = req.body || {};
        const nameId = body.nameId !== undefined ? String(body.nameId).trim() : category.nameId;
        const nameEn = body.nameEn !== undefined ? String(body.nameEn).trim() : category.nameEn;
        const nextSlug = body.slug !== undefined ? slugify(String(body.slug)) : category.slug;
        if (!nameId || !nextSlug) {
            return res.status(400).json({
                success: false,
                message: "Category name (ID) and valid slug are required.",
            });
        }
        if (nextSlug !== category.slug) {
            const conflict = await HelpCategory.findOne({
                where: { slug: nextSlug, id: { [Op.ne]: category.id } },
            });
            if (conflict) {
                return res.status(409).json({
                    success: false,
                    message: `Category slug "${nextSlug}" already exists.`,
                });
            }
        }
        await category.update({
            slug: nextSlug,
            nameId,
            nameEn: nameEn || nameId,
            descriptionId: body.descriptionId !== undefined
                ? String(body.descriptionId || "").trim() || null
                : category.descriptionId,
            descriptionEn: body.descriptionEn !== undefined
                ? String(body.descriptionEn || "").trim() || null
                : category.descriptionEn,
            icon: body.icon !== undefined
                ? String(body.icon || "CircleHelp").trim().slice(0, 64) || "CircleHelp"
                : category.icon,
            sortOrder: body.sortOrder !== undefined ? toSafeInt(body.sortOrder, category.sortOrder) : category.sortOrder,
            isActive: body.isActive !== undefined ? toSafeBool(body.isActive, category.isActive) : category.isActive,
        });
        return res.json({
            success: true,
            data: category,
        });
    }
    catch (error) {
        console.error("[adminHelpCenter.updateCategory] failed:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to update Help Center category.",
        });
    }
}
export async function deleteAdminHelpCategory(req, res) {
    try {
        const id = toSafeInt(req.params.id, 0);
        const category = await HelpCategory.findByPk(id);
        if (!category) {
            return res.status(404).json({
                success: false,
                message: "Help category not found.",
            });
        }
        const articleCount = await HelpArticle.count({ where: { categoryId: category.id } });
        if (articleCount > 0) {
            return res.status(409).json({
                success: false,
                message: `Cannot delete category "${category.nameId}" because it still has ${articleCount} article(s). Move or delete the articles first.`,
            });
        }
        await category.destroy();
        return res.json({
            success: true,
            data: { id: category.id, deleted: true },
        });
    }
    catch (error) {
        console.error("[adminHelpCenter.deleteCategory] failed:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to delete Help Center category.",
        });
    }
}
// ---------------------------------------------------------------------------
// ARTICLES CRUD
// ---------------------------------------------------------------------------
export async function listAdminHelpArticles(req, res) {
    try {
        await ensureHelpCenterSeeded();
        const page = Math.max(1, toSafeInt(req.query.page, 1));
        const limit = Math.min(Math.max(1, toSafeInt(req.query.limit, 20)), 100);
        const offset = (page - 1) * limit;
        const search = String(req.query.search || "").trim();
        const categoryId = toSafeInt(req.query.categoryId, 0);
        const status = String(req.query.status || "ALL").trim().toUpperCase();
        const featured = String(req.query.featured || "ALL").trim().toLowerCase();
        const whereClause = {};
        if (categoryId > 0) {
            whereClause.categoryId = categoryId;
        }
        if (ALLOWED_STATUSES.includes(status)) {
            whereClause.status = status;
        }
        if (featured === "true" || featured === "false") {
            whereClause.isFeatured = featured === "true";
        }
        if (search) {
            const pattern = `%${search}%`;
            whereClause[Op.or] = [
                { titleId: { [Op.like]: pattern } },
                { titleEn: { [Op.like]: pattern } },
                { slug: { [Op.like]: pattern } },
                { tagId: { [Op.like]: pattern } },
                { tagEn: { [Op.like]: pattern } },
                { keywords: { [Op.like]: pattern } },
            ];
        }
        const { rows, count } = await HelpArticle.findAndCountAll({
            where: whereClause,
            include: [
                {
                    model: HelpCategory,
                    as: "category",
                    attributes: ["id", "slug", "nameId", "nameEn", "icon", "isActive"],
                },
            ],
            order: [
                ["sortOrder", "ASC"],
                ["updatedAt", "DESC"],
                ["id", "DESC"],
            ],
            limit,
            offset,
        });
        return res.json({
            success: true,
            data: {
                items: rows,
                pagination: {
                    page,
                    limit,
                    total: count,
                    totalPages: Math.max(1, Math.ceil(count / limit)),
                },
            },
        });
    }
    catch (error) {
        console.error("[adminHelpCenter.listArticles] failed:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to list Help Center articles.",
        });
    }
}
export async function getAdminHelpArticleDetail(req, res) {
    try {
        const id = toSafeInt(req.params.id, 0);
        const article = await HelpArticle.findByPk(id, {
            include: [
                {
                    model: HelpCategory,
                    as: "category",
                    attributes: ["id", "slug", "nameId", "nameEn", "icon"],
                },
                {
                    model: User,
                    as: "author",
                    attributes: ["id", "name", "email"],
                },
                {
                    model: User,
                    as: "editor",
                    attributes: ["id", "name", "email"],
                },
            ],
        });
        if (!article) {
            return res.status(404).json({
                success: false,
                message: "Help article not found.",
            });
        }
        return res.json({
            success: true,
            data: article,
        });
    }
    catch (error) {
        console.error("[adminHelpCenter.getArticle] failed:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to load Help article detail.",
        });
    }
}
export async function createAdminHelpArticle(req, res) {
    try {
        const body = req.body || {};
        const categoryId = toSafeInt(body.categoryId, 0);
        const titleId = String(body.titleId || "").trim();
        const titleEn = String(body.titleEn || titleId).trim();
        const contentHtmlId = String(body.contentHtmlId || "").trim();
        const contentHtmlEn = String(body.contentHtmlEn || contentHtmlId).trim();
        const slug = slugify(body.slug || titleId || titleEn);
        if (!categoryId || !titleId || !contentHtmlId || !slug) {
            return res.status(400).json({
                success: false,
                message: "Category, title (ID), slug, and content (ID) are required.",
            });
        }
        const category = await HelpCategory.findByPk(categoryId);
        if (!category) {
            return res.status(404).json({
                success: false,
                message: "Selected category does not exist.",
            });
        }
        const slugExists = await HelpArticle.findOne({ where: { slug } });
        if (slugExists) {
            return res.status(409).json({
                success: false,
                message: `Article slug "${slug}" already exists.`,
            });
        }
        const rawStatus = String(body.status || "PUBLISHED").toUpperCase();
        const status = ALLOWED_STATUSES.includes(rawStatus)
            ? rawStatus
            : "PUBLISHED";
        const actorId = req.user?.id ? Number(req.user.id) : null;
        const created = await HelpArticle.create({
            categoryId,
            slug,
            tagId: String(body.tagId || "").trim().slice(0, 80) || null,
            tagEn: String(body.tagEn || body.tagId || "").trim().slice(0, 80) || null,
            titleId,
            titleEn: titleEn || titleId,
            summaryId: String(body.summaryId || "").trim() || null,
            summaryEn: String(body.summaryEn || "").trim() || null,
            contentHtmlId,
            contentHtmlEn: contentHtmlEn || contentHtmlId,
            keywords: String(body.keywords || "").trim() || null,
            ctaLabelId: String(body.ctaLabelId || "").trim().slice(0, 120) || null,
            ctaLabelEn: String(body.ctaLabelEn || "").trim().slice(0, 120) || null,
            ctaUrl: String(body.ctaUrl || "").trim().slice(0, 255) || null,
            sortOrder: toSafeInt(body.sortOrder, 0),
            isFeatured: toSafeBool(body.isFeatured, false),
            status,
            publishedAt: status === "PUBLISHED" ? new Date() : null,
            createdBy: actorId,
            updatedBy: actorId,
        });
        return res.status(201).json({
            success: true,
            data: created,
        });
    }
    catch (error) {
        console.error("[adminHelpCenter.createArticle] failed:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to create Help article.",
        });
    }
}
export async function updateAdminHelpArticle(req, res) {
    try {
        const id = toSafeInt(req.params.id, 0);
        const article = await HelpArticle.findByPk(id);
        if (!article) {
            return res.status(404).json({
                success: false,
                message: "Help article not found.",
            });
        }
        const body = req.body || {};
        const nextCategoryId = body.categoryId !== undefined ? toSafeInt(body.categoryId, article.categoryId) : article.categoryId;
        if (nextCategoryId !== article.categoryId) {
            const cat = await HelpCategory.findByPk(nextCategoryId);
            if (!cat) {
                return res.status(404).json({
                    success: false,
                    message: "Selected category does not exist.",
                });
            }
        }
        const nextTitleId = body.titleId !== undefined ? String(body.titleId).trim() : article.titleId;
        const nextTitleEn = body.titleEn !== undefined ? String(body.titleEn).trim() : article.titleEn;
        const nextContentHtmlId = body.contentHtmlId !== undefined ? String(body.contentHtmlId).trim() : article.contentHtmlId;
        const nextContentHtmlEn = body.contentHtmlEn !== undefined ? String(body.contentHtmlEn).trim() : article.contentHtmlEn;
        const nextSlug = body.slug !== undefined ? slugify(String(body.slug)) : article.slug;
        if (!nextTitleId || !nextContentHtmlId || !nextSlug) {
            return res.status(400).json({
                success: false,
                message: "Title (ID), slug, and content (ID) are required.",
            });
        }
        if (nextSlug !== article.slug) {
            const conflict = await HelpArticle.findOne({
                where: { slug: nextSlug, id: { [Op.ne]: article.id } },
            });
            if (conflict) {
                return res.status(409).json({
                    success: false,
                    message: `Article slug "${nextSlug}" already exists.`,
                });
            }
        }
        const rawStatus = body.status !== undefined
            ? String(body.status).toUpperCase()
            : article.status;
        const nextStatus = ALLOWED_STATUSES.includes(rawStatus)
            ? rawStatus
            : article.status;
        const actorId = req.user?.id ? Number(req.user.id) : null;
        await article.update({
            categoryId: nextCategoryId,
            slug: nextSlug,
            tagId: body.tagId !== undefined
                ? String(body.tagId || "").trim().slice(0, 80) || null
                : article.tagId,
            tagEn: body.tagEn !== undefined
                ? String(body.tagEn || "").trim().slice(0, 80) || null
                : article.tagEn,
            titleId: nextTitleId,
            titleEn: nextTitleEn || nextTitleId,
            summaryId: body.summaryId !== undefined
                ? String(body.summaryId || "").trim() || null
                : article.summaryId,
            summaryEn: body.summaryEn !== undefined
                ? String(body.summaryEn || "").trim() || null
                : article.summaryEn,
            contentHtmlId: nextContentHtmlId,
            contentHtmlEn: nextContentHtmlEn || nextContentHtmlId,
            keywords: body.keywords !== undefined
                ? String(body.keywords || "").trim() || null
                : article.keywords,
            ctaLabelId: body.ctaLabelId !== undefined
                ? String(body.ctaLabelId || "").trim().slice(0, 120) || null
                : article.ctaLabelId,
            ctaLabelEn: body.ctaLabelEn !== undefined
                ? String(body.ctaLabelEn || "").trim().slice(0, 120) || null
                : article.ctaLabelEn,
            ctaUrl: body.ctaUrl !== undefined
                ? String(body.ctaUrl || "").trim().slice(0, 255) || null
                : article.ctaUrl,
            sortOrder: body.sortOrder !== undefined ? toSafeInt(body.sortOrder, article.sortOrder) : article.sortOrder,
            isFeatured: body.isFeatured !== undefined ? toSafeBool(body.isFeatured, article.isFeatured) : article.isFeatured,
            status: nextStatus,
            publishedAt: nextStatus === "PUBLISHED" && !article.publishedAt ? new Date() : article.publishedAt,
            updatedBy: actorId,
        });
        return res.json({
            success: true,
            data: article,
        });
    }
    catch (error) {
        console.error("[adminHelpCenter.updateArticle] failed:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to update Help article.",
        });
    }
}
export async function updateAdminHelpArticleStatus(req, res) {
    try {
        const id = toSafeInt(req.params.id, 0);
        const article = await HelpArticle.findByPk(id);
        if (!article) {
            return res.status(404).json({
                success: false,
                message: "Help article not found.",
            });
        }
        const nextStatus = String(req.body?.status || "").toUpperCase();
        if (!ALLOWED_STATUSES.includes(nextStatus)) {
            return res.status(400).json({
                success: false,
                message: "Invalid status. Expected DRAFT, PUBLISHED, or ARCHIVED.",
            });
        }
        const actorId = req.user?.id ? Number(req.user.id) : null;
        await article.update({
            status: nextStatus,
            publishedAt: nextStatus === "PUBLISHED" && !article.publishedAt ? new Date() : article.publishedAt,
            updatedBy: actorId,
        });
        return res.json({
            success: true,
            data: article,
        });
    }
    catch (error) {
        console.error("[adminHelpCenter.updateArticleStatus] failed:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to update article status.",
        });
    }
}
export async function deleteAdminHelpArticle(req, res) {
    try {
        const id = toSafeInt(req.params.id, 0);
        const article = await HelpArticle.findByPk(id);
        if (!article) {
            return res.status(404).json({
                success: false,
                message: "Help article not found.",
            });
        }
        await article.destroy();
        return res.json({
            success: true,
            data: { id: article.id, deleted: true },
        });
    }
    catch (error) {
        console.error("[adminHelpCenter.deleteArticle] failed:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to delete Help article.",
        });
    }
}
// ---------------------------------------------------------------------------
// FEEDBACKS MANAGEMENT
// ---------------------------------------------------------------------------
export async function listAdminHelpFeedbacks(req, res) {
    try {
        const page = Math.max(1, toSafeInt(req.query.page, 1));
        const limit = Math.min(Math.max(1, toSafeInt(req.query.limit, 20)), 100);
        const offset = (page - 1) * limit;
        const helpfulFilter = String(req.query.isHelpful || "ALL").trim().toLowerCase();
        const articleId = toSafeInt(req.query.articleId, 0);
        const search = String(req.query.search || "").trim();
        const whereClause = {};
        if (helpfulFilter === "true" || helpfulFilter === "false") {
            whereClause.isHelpful = helpfulFilter === "true";
        }
        if (articleId > 0) {
            whereClause.articleId = articleId;
        }
        if (search) {
            const pattern = `%${search}%`;
            whereClause[Op.or] = [
                { reason: { [Op.like]: pattern } },
                { comment: { [Op.like]: pattern } },
            ];
        }
        const { rows, count } = await HelpFeedback.findAndCountAll({
            where: whereClause,
            include: [
                {
                    model: HelpArticle,
                    as: "article",
                    attributes: ["id", "slug", "titleId", "titleEn", "tagId", "tagEn"],
                },
                {
                    model: User,
                    as: "user",
                    attributes: ["id", "name", "email"],
                },
            ],
            order: [["createdAt", "DESC"]],
            limit,
            offset,
        });
        return res.json({
            success: true,
            data: {
                items: rows,
                pagination: {
                    page,
                    limit,
                    total: count,
                    totalPages: Math.max(1, Math.ceil(count / limit)),
                },
            },
        });
    }
    catch (error) {
        console.error("[adminHelpCenter.listFeedbacks] failed:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to list Help Center feedbacks.",
        });
    }
}
export async function deleteAdminHelpFeedback(req, res) {
    try {
        const id = toSafeInt(req.params.id, 0);
        const feedback = await HelpFeedback.findByPk(id);
        if (!feedback) {
            return res.status(404).json({
                success: false,
                message: "Feedback not found.",
            });
        }
        const article = await HelpArticle.findByPk(feedback.articleId, {
            attributes: ["id", "helpfulYesCount", "helpfulNoCount"],
        });
        await feedback.destroy();
        if (article) {
            if (feedback.isHelpful && article.helpfulYesCount > 0) {
                await article.update({ helpfulYesCount: article.helpfulYesCount - 1 });
            }
            else if (!feedback.isHelpful && article.helpfulNoCount > 0) {
                await article.update({ helpfulNoCount: article.helpfulNoCount - 1 });
            }
        }
        return res.json({
            success: true,
            data: { id: feedback.id, deleted: true },
        });
    }
    catch (error) {
        console.error("[adminHelpCenter.deleteFeedback] failed:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to delete feedback.",
        });
    }
}
