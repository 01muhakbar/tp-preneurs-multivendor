import { Router } from "express";
import { Op } from "sequelize";
import { z } from "zod";
import path from "path";
import fs from "fs";
import multer from "multer";
import bcrypt from "bcrypt";
import { Category, Product, User, NewsletterSubscriber, sequelize } from "../models/index.js";
import { QueryTypes } from "sequelize";
import { ensureLanguagesTableAndDefaults } from "./admin.languages.js";
import { ensureCurrenciesTableAndDefaults } from "./admin.currencies.js";
import { protect } from "../middleware/authMiddleware.js";
import { saveMediaAssetToDb } from "../services/mediaAsset.service.js";
import { buildPublicOperationalStoreInclude } from "../services/sharedContracts/publicStoreIdentity.js";
import { clearUserNotifications, getUserNotifications, streamUserNotifications, getUserUnreadNotificationCount, readAllUserNotifications, removeUserNotification, readUserNotification, } from "../controllers/user/userNotificationsController.js";
import { getUserMe, updateUserMe } from "../controllers/user/userMeController.js";
import { createUserAddress, deleteUserAddress, getUserAddresses, getUserDefaultAddress, updateUserAddress, } from "../controllers/user/userAddressController.js";
const router = Router();
const toNumber = (value) => (value == null ? null : Number(value));
const toSafeNumber = (value, fallback = 0) => {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : fallback;
};
const getPlain = (value) => (value?.get ? value.get({ plain: true }) : value);
const normalizeImagePaths = (value) => {
    if (Array.isArray(value))
        return value.map((entry) => String(entry || "").trim()).filter(Boolean);
    if (typeof value !== "string")
        return [];
    const trimmed = value.trim();
    if (!trimmed)
        return [];
    try {
        const parsed = JSON.parse(trimmed);
        return Array.isArray(parsed)
            ? parsed.map((entry) => String(entry || "").trim()).filter(Boolean)
            : [];
    }
    catch {
        return [trimmed];
    }
};
const toProductListItem = (product) => {
    const plain = getPlain(product);
    const imagePaths = normalizeImagePaths(plain?.imagePaths);
    const imageUrl = plain?.promoImagePath || imagePaths[0] || null;
    const basePrice = toSafeNumber(plain?.price, 0);
    const salePriceRaw = toNumber(plain?.salePrice);
    const hasDiscount = salePriceRaw !== null && Number.isFinite(salePriceRaw) && salePriceRaw > 0 && salePriceRaw < basePrice;
    const store = plain?.store
        ? {
            id: plain.store.id ?? null,
            name: plain.store.name ?? null,
            slug: plain.store.slug ?? null,
            status: plain.store.status ?? null,
        }
        : null;
    const category = plain.category
        ? {
            id: plain.category.id,
            name: plain.category.name,
            slug: plain.category.code,
        }
        : null;
    return {
        id: plain.id,
        name: plain.name,
        slug: plain.slug,
        sku: plain.sku ?? null,
        price: hasDiscount ? salePriceRaw : basePrice,
        originalPrice: hasDiscount ? basePrice : null,
        salePrice: hasDiscount ? salePriceRaw : null,
        imageUrl,
        imagePaths,
        imageUrls: imagePaths,
        categoryId: plain.categoryId ?? null,
        category,
        stock: plain.stock ?? null,
        storeId: plain.storeId ?? store?.id ?? null,
        storeSlug: store?.slug ?? null,
        store,
        status: plain.status ?? null,
        published: plain.isPublished ?? plain.published ?? false,
    };
};
const buildPublicProductWhere = (extraWhere = {}) => ({
    isPublished: { [Op.in]: [1, true] },
    status: "active",
    sellerSubmissionStatus: "none",
    storeId: { [Op.not]: null },
    ...extraWhere,
});
const listQuerySchema = z.object({
    category: z.string().optional(),
    q: z.string().optional(),
    search: z.string().optional(),
    query: z.string().optional(),
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().optional(),
    pageSize: z.coerce.number().int().positive().optional(),
});
const changePasswordSchema = z.object({
    currentPassword: z.string().min(1),
    newPassword: z
        .string()
        .min(8)
        .regex(/^(?=.*[A-Za-z])(?=.*\d).+$/, "Password must include letters and numbers"),
});
// POST /api/user/change-password
router.post("/user/change-password", protect, async (req, res) => {
    const parsed = changePasswordSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({
            success: false,
            message: "Invalid password input",
        });
    }
    const userId = Number(req?.user?.id);
    if (!Number.isFinite(userId) || userId <= 0) {
        return res.status(401).json({ success: false, message: "Unauthorized" });
    }
    try {
        const user = await User.findByPk(userId);
        if (!user) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }
        const { currentPassword, newPassword } = parsed.data;
        const isCurrentPasswordValid = await bcrypt.compare(currentPassword, String(user.password || ""));
        if (!isCurrentPasswordValid) {
            return res
                .status(422)
                .json({ success: false, message: "Current password is incorrect" });
        }
        if (currentPassword === newPassword ||
            (await bcrypt.compare(newPassword, String(user.password || "")))) {
            return res.status(400).json({
                success: false,
                message: "New password must be different from current password",
            });
        }
        const hashedPassword = await bcrypt.hash(newPassword, 10);
        await user.update({ password: hashedPassword });
        return res.json({ success: true, message: "Password updated" });
    }
    catch (error) {
        console.error("[user/change-password] failed", error);
        return res.status(500).json({ success: false, message: "Internal server error" });
    }
});
// GET /api/user/notifications?limit=20
router.get("/user/notifications", protect, getUserNotifications);
router.get("/user/notifications/stream", protect, streamUserNotifications);
router.get("/user/notifications/unread-count", protect, getUserUnreadNotificationCount);
router.delete("/user/notifications", protect, clearUserNotifications);
router.post("/user/notifications/read-all", protect, readAllUserNotifications);
router.patch("/user/notifications/read-all", protect, readAllUserNotifications);
// POST /api/user/notifications/:id/read
router.post("/user/notifications/:id/read", protect, readUserNotification);
// PATCH /api/user/notifications/:id/read
router.patch("/user/notifications/:id/read", protect, readUserNotification);
router.delete("/user/notifications/:id", protect, removeUserNotification);
// Backward-compatible customer notification aliases.
router.get("/notifications", protect, getUserNotifications);
router.get("/notifications/stream", protect, streamUserNotifications);
router.get("/notifications/unread-count", protect, getUserUnreadNotificationCount);
router.delete("/notifications", protect, clearUserNotifications);
router.post("/notifications/read-all", protect, readAllUserNotifications);
router.patch("/notifications/read-all", protect, readAllUserNotifications);
router.post("/notifications/:id/read", protect, readUserNotification);
router.patch("/notifications/:id/read", protect, readUserNotification);
router.delete("/notifications/:id", protect, removeUserNotification);
// GET /api/user/me
router.get("/user/me", protect, getUserMe);
// PUT /api/user/me
router.put("/user/me", protect, updateUserMe);
// GET /api/user/addresses
router.get("/user/addresses", protect, getUserAddresses);
// GET /api/user/addresses/default
router.get("/user/addresses/default", protect, getUserDefaultAddress);
// POST /api/user/addresses
router.post("/user/addresses", protect, createUserAddress);
// PUT /api/user/addresses/:id
router.put("/user/addresses/:id", protect, updateUserAddress);
// DELETE /api/user/addresses/:id
router.delete("/user/addresses/:id", protect, deleteUserAddress);
// GET /api/categories
router.get("/categories", async (_req, res) => {
    try {
        const categories = await Category.findAll({
            where: { published: true },
            order: [["createdAt", "DESC"]],
        });
        return res.json({
            success: true,
            data: {
                items: categories.map((category) => ({
                    id: category.id,
                    name: category.name,
                    slug: category.code,
                    image: category.icon ?? null,
                    parentId: category.parentId ?? null,
                    parent_id: category.parentId ?? null,
                    published: Boolean(category.published),
                })),
            },
        });
    }
    catch (error) {
        return res.status(500).json({ success: false, message: "Internal server error" });
    }
});
// GET /api/languages
router.get("/languages", async (_req, res) => {
    try {
        await ensureLanguagesTableAndDefaults();
        const rows = (await sequelize.query(`
        SELECT id, name, isoCode, flag, published, isDefault, direction
        FROM languages
        WHERE published = 1
        ORDER BY isDefault DESC, name ASC, id ASC
      `, { type: QueryTypes.SELECT }));
        res.setHeader("Cache-Control", "public, max-age=30");
        return res.json({
            success: true,
            data: rows.map((lang) => ({
                id: Number(lang.id),
                name: String(lang.name),
                isoCode: String(lang.isoCode),
                flag: lang.flag ?? null,
                published: Boolean(Number(lang.published)),
                isDefault: Boolean(Number(lang.isDefault ?? 0)),
                direction: String(lang.direction || "ltr").toLowerCase() === "rtl" ? "rtl" : "ltr",
            })),
        });
    }
    catch (error) {
        return res.status(500).json({ success: false, message: "Internal server error" });
    }
});
// GET /api/currencies
router.get("/currencies", async (_req, res) => {
    try {
        await ensureCurrenciesTableAndDefaults();
        const rows = (await sequelize.query(`
        SELECT id, name, code, symbol, exchange_rate AS exchangeRate, published, isDefault, decimalPlaces, symbolPosition
        FROM currencies
        WHERE published = 1
        ORDER BY isDefault DESC, name ASC, id ASC
      `, { type: QueryTypes.SELECT }));
        res.setHeader("Cache-Control", "public, max-age=30");
        return res.json({
            success: true,
            data: rows.map((curr) => ({
                id: Number(curr.id),
                name: String(curr.name),
                code: String(curr.code).toUpperCase(),
                symbol: String(curr.symbol),
                exchangeRate: String(curr.exchangeRate ?? "1"),
                published: Boolean(Number(curr.published)),
                isDefault: Boolean(Number(curr.isDefault ?? 0)),
                decimalPlaces: Number.isInteger(Number(curr.decimalPlaces))
                    ? Number(curr.decimalPlaces)
                    : String(curr.code).toUpperCase() === "IDR"
                        ? 0
                        : 2,
                symbolPosition: String(curr.symbolPosition || "").toLowerCase() === "right" ? "right" : "left",
            })),
        });
    }
    catch (error) {
        return res.status(500).json({ success: false, message: "Internal server error" });
    }
});
// GET /api/products?category=&q=&page=&limit=
router.get("/products", async (req, res) => {
    const parsed = listQuerySchema.safeParse(req.query);
    if (!parsed.success) {
        return res.status(400).json({ success: false, message: "Invalid query" });
    }
    const page = Math.max(1, parsed.data.page ?? 1);
    const pageSize = Math.min(100, parsed.data.pageSize ?? parsed.data.limit ?? 12);
    const limit = pageSize;
    const search = (parsed.data.q ?? parsed.data.search ?? parsed.data.query ?? "").trim();
    const categoryParam = (parsed.data.category ?? "").trim();
    try {
        const where = buildPublicProductWhere();
        if (search) {
            where.name = { [Op.like]: `%${search}%` };
        }
        if (categoryParam) {
            const categoryId = Number(categoryParam);
            let category = null;
            if (Number.isFinite(categoryId) && categoryId > 0) {
                category = await Category.findByPk(categoryId);
            }
            if (!category) {
                const lowerParam = categoryParam.toLowerCase().trim();
                const unslugged = lowerParam.replace(/-/g, " ");
                const allCategories = await Category.findAll({ where: { published: true } });
                category = allCategories.find((cat) => {
                    const catId = String(cat.id || "");
                    const catCode = String(cat.code || "").toLowerCase().trim();
                    const catName = String(cat.name || "").toLowerCase().trim();
                    const catSlug = (catCode || catName.replace(/[^a-z0-9]+/g, "-")).trim();
                    return (catId === lowerParam ||
                        catCode === lowerParam ||
                        catName === lowerParam ||
                        catName === unslugged ||
                        catSlug === lowerParam);
                });
            }
            if (!category) {
                return res.json({
                    success: true,
                    data: { items: [], meta: { page, limit, total: 0 } },
                });
            }
            where.categoryId = category.id;
        }
        const offset = (page - 1) * limit;
        const { rows, count } = await Product.findAndCountAll({
            where,
            include: [
                { model: Category, as: "category", attributes: ["id", "name", "code"] },
                buildPublicOperationalStoreInclude({
                    attributes: ["id", "name", "slug", "status"],
                }),
            ],
            order: [["createdAt", "DESC"]],
            limit,
            offset,
        });
        return res.json({
            success: true,
            data: {
                items: rows.map(toProductListItem),
                meta: {
                    page,
                    pageSize,
                    total: Number(count || 0),
                    totalPages: Math.max(1, Math.ceil(Number(count || 0) / pageSize)),
                },
            },
        });
    }
    catch (error) {
        return res.status(500).json({ success: false, message: "Internal server error" });
    }
});
// GET /api/products/:slug
router.get("/products/:slug", async (req, res) => {
    const raw = String(req.params.slug || "").trim();
    if (!raw) {
        return res.status(400).json({ success: false, message: "Invalid slug" });
    }
    try {
        const isNumericId = /^\d+$/.test(raw);
        const where = isNumericId
            ? buildPublicProductWhere({ id: Number(raw) })
            : buildPublicProductWhere({ slug: raw });
        const product = await Product.findOne({
            where,
            include: [
                { model: Category, as: "category", attributes: ["id", "name", "code"] },
                buildPublicOperationalStoreInclude({
                    attributes: ["id", "name", "slug", "status"],
                }),
            ],
        });
        if (!product) {
            return res.status(404).json({ success: false, message: "Not found" });
        }
        return res.json({
            success: true,
            data: {
                ...toProductListItem(product),
                slug: product.slug,
                description: product.description ?? null,
                salePrice: toNumber(product.salePrice),
            },
        });
    }
    catch (error) {
        return res.status(500).json({ success: false, message: "Internal server error" });
    }
});
const UPLOAD_BASE_DIR = path.resolve(process.cwd(), process.env.UPLOAD_DIR || "uploads");
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const ALLOWED_UPLOAD_MIME_TYPES = new Set([
    "image/jpeg",
    "image/png",
    "image/webp",
    "application/pdf",
]);
const uploadStorage = multer.diskStorage({
    destination: (_req, _file, cb) => {
        const targetDir = path.join(UPLOAD_BASE_DIR, "products");
        if (!fs.existsSync(targetDir)) {
            fs.mkdirSync(targetDir, { recursive: true });
        }
        cb(null, targetDir);
    },
    filename: (_req, file, cb) => {
        const ext = path.extname(file.originalname || "");
        const safeExt = ext && ext.length <= 10 ? ext : "";
        const name = `${Date.now()}-${Math.round(Math.random() * 1e9)}${safeExt}`;
        cb(null, name);
    },
});
const upload = multer({
    storage: uploadStorage,
    limits: { fileSize: MAX_UPLOAD_BYTES },
    fileFilter: (_req, file, cb) => {
        if (!ALLOWED_UPLOAD_MIME_TYPES.has(file.mimetype)) {
            cb(new Error("Only JPG, PNG, WEBP, and PDF files are allowed."));
            return;
        }
        cb(null, true);
    },
});
// POST /api/upload (multipart, authenticated & persisted to DB + disk cache)
router.post("/upload", protect, (req, res) => {
    upload.single("file")(req, res, async (error) => {
        if (error) {
            if (error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE") {
                return res.status(400).json({
                    success: false,
                    message: "File too large (max 5MB).",
                });
            }
            return res.status(400).json({
                success: false,
                message: error?.message || "Invalid upload payload.",
            });
        }
        if (!req.file) {
            return res.status(400).json({ success: false, message: "File is required" });
        }
        const url = `/uploads/products/${req.file.filename}`;
        const uploadedByUserId = Number(req?.user?.id || 0) || null;
        try {
            await saveMediaAssetToDb({
                storageKey: url,
                filePath: req.file.path,
                mimeType: req.file.mimetype,
                uploadedByUserId,
            });
        }
        catch (dbError) {
            console.error("[upload] failed to persist media asset to database", dbError);
            return res.status(500).json({
                success: false,
                message: "Failed to persist uploaded file to database.",
            });
        }
        // Mirror to candidate folders as best-effort local disk cache
        const mirrorDirs = [
            path.resolve(process.cwd(), "server/public/uploads/products"),
            path.resolve(process.cwd(), "public/uploads/products"),
            path.resolve(process.cwd(), "server/uploads/products"),
        ];
        for (const dir of mirrorDirs) {
            try {
                if (!fs.existsSync(dir))
                    fs.mkdirSync(dir, { recursive: true });
                const dest = path.join(dir, req.file.filename);
                if (req.file.path && req.file.path !== dest && !fs.existsSync(dest)) {
                    fs.copyFileSync(req.file.path, dest);
                }
            }
            catch (_copyErr) {
                // Ignore mirror error
            }
        }
        return res.status(201).json({ success: true, data: { url, persisted: true } });
    });
});
router.post("/newsletter/subscribe", async (req, res) => {
    try {
        const email = String(req.body?.email || "").trim().toLowerCase();
        const lang = String(req.body?.lang || req.query.lang || "id").trim().toLowerCase();
        const isIndo = lang.startsWith("id");
        if (!email) {
            return res.status(400).json({
                success: false,
                message: isIndo ? "Alamat email wajib diisi." : "Email address is required.",
            });
        }
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(email) || email.length > 190) {
            return res.status(400).json({
                success: false,
                message: isIndo ? "Format alamat email tidak valid." : "Invalid email address format.",
            });
        }
        await NewsletterSubscriber.sync();
        const [subscriber, created] = await NewsletterSubscriber.findOrCreate({
            where: { email },
            defaults: {
                email,
                status: "active",
                source: String(req.body?.source || "storefront_footer"),
                lang,
            },
        });
        if (!created) {
            if (subscriber.status !== "active") {
                subscriber.status = "active";
                await subscriber.save();
                return res.json({
                    success: true,
                    alreadySubscribed: false,
                    message: isIndo
                        ? "Langganan newsletter Anda telah aktif kembali!"
                        : "Your newsletter subscription has been reactivated!",
                });
            }
            return res.json({
                success: true,
                alreadySubscribed: true,
                message: isIndo
                    ? "Email Anda sudah terdaftar dalam newsletter kami."
                    : "You are already subscribed to our newsletter.",
            });
        }
        return res.status(201).json({
            success: true,
            alreadySubscribed: false,
            message: isIndo
                ? "Terima kasih! Anda berhasil berlangganan newsletter TP Preneurs."
                : "Thank you! You have successfully subscribed to the TP Preneurs newsletter.",
        });
    }
    catch (error) {
        return res.status(500).json({
            success: false,
            message: error?.message || "Internal server error.",
        });
    }
});
export default router;
