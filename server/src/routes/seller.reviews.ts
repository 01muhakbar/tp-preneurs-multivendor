import { Op, type Order } from "sequelize";
import {
  Router,
  type NextFunction,
  type Request,
  type RequestHandler,
  type Response,
} from "express";
import requireSellerStoreAccess from "../middleware/requireSellerStoreAccess.js";
import { Product, ProductReview, User, sequelize } from "../models/index.js";
import { createNotification } from "../services/notification.service.js";

const router = Router();
const REVIEW_STATUSES = new Set(["pending", "published", "hidden"]);
const asyncRoute = (
  handler: (req: Request, res: Response) => Promise<unknown>
): RequestHandler =>
  (req: Request, res: Response, next: NextFunction) => {
    void handler(req, res).catch((error) => {
      console.error("[seller/reviews] request failed", error);
      if (res.headersSent) return next(error);
      return res.status(500).json({
        success: false,
        message: "The review request could not be completed.",
      });
    });
  };

const text = (value: unknown) => String(value ?? "").trim();
const positiveInt = (value: unknown, fallback: number, max: number) => {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? Math.min(parsed, max) : fallback;
};

const imageList = (value: unknown): string[] => {
  if (Array.isArray(value)) return value.map(text).filter(Boolean);
  const raw = text(value);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(text).filter(Boolean) : [raw];
  } catch {
    return [raw];
  }
};

const normalizeImage = (value: unknown) => {
  const raw = text(value);
  if (!raw) return "";
  if (/^(javascript:|vbscript:|data:(?!image\/))/i.test(raw)) return "";
  if (/^(https?:\/\/|data:image\/|blob:)/i.test(raw)) return raw;
  if (raw.startsWith("/uploads/")) return raw;
  if (raw.startsWith("uploads/")) return `/${raw}`;
  return raw.startsWith("/") ? raw : `/uploads/${raw}`;
};

const serializeReview = (review: any) => {
  const plain = review?.get ? review.get({ plain: true }) : review || {};
  const product = plain.product || {};
  const user = plain.user || {};
  const status = REVIEW_STATUSES.has(text(plain.status).toLowerCase())
    ? text(plain.status).toLowerCase()
    : "published";
  const productImages = imageList(product.imagePaths);

  return {
    id: Number(plain.id),
    userId: Number(plain.userId),
    productId: Number(plain.productId),
    rating: Math.max(1, Math.min(5, Number(plain.rating) || 1)),
    comment: plain.comment ?? null,
    images: imageList(plain.images).map(normalizeImage).filter(Boolean).slice(0, 4),
    status,
    moderationReason: plain.moderationReason ?? null,
    sellerReply: plain.sellerReply ?? null,
    repliedAt: plain.repliedAt ?? null,
    repliedByUserId: plain.repliedByUserId ?? null,
    reportedAt: plain.reportedAt ?? null,
    reportReason: plain.reportReason ?? null,
    reportedByUserId: plain.reportedByUserId ?? null,
    isReported: Boolean(plain.reportedAt && plain.reportReason),
    helpfulCount: Math.max(0, Number(plain.helpfulCount) || 0),
    notHelpfulCount: Math.max(0, Number(plain.notHelpfulCount) || 0),
    verifiedBuyer: true,
    createdAt: plain.createdAt ?? null,
    updatedAt: plain.updatedAt ?? null,
    user: {
      id: Number(user.id) || null,
      name: text(user.name) || "Customer",
    },
    product: {
      id: Number(product.id) || Number(plain.productId),
      name: text(product.name) || `Product #${plain.productId}`,
      slug: text(product.slug) || null,
      sku: text(product.sku) || null,
      price: Number(product.salePrice || product.price || 0),
      imageUrl:
        normalizeImage(product.promoImagePath) ||
        normalizeImage(productImages[0]) ||
        null,
    },
  };
};

const reviewInclude = (storeId: number) => [
  {
    model: Product,
    as: "product",
    attributes: [
      "id",
      "storeId",
      "name",
      "slug",
      "sku",
      "price",
      "salePrice",
      "promoImagePath",
      "imagePaths",
    ],
    where: { storeId },
    required: true,
  },
  {
    model: User,
    as: "user",
    attributes: ["id", "name"],
    required: false,
  },
];

const findScopedReview = (storeId: number, reviewId: number) =>
  ProductReview.findOne({
    where: { id: reviewId },
    include: reviewInclude(storeId),
  });

const readStats = async (storeId: number) => {
  const [rows] = await sequelize.query(
    `SELECT
       COUNT(pr.id) AS totalReviews,
       COALESCE(
         ROUND(AVG(CASE WHEN COALESCE(pr.status, 'published') = 'published' THEN pr.rating ELSE NULL END), 1),
         0
       ) AS averageRating,
       SUM(CASE WHEN COALESCE(pr.status, 'published') = 'pending' THEN 1 ELSE 0 END) AS pending,
       SUM(CASE WHEN COALESCE(pr.status, 'published') = 'published' THEN 1 ELSE 0 END) AS published,
       SUM(CASE WHEN COALESCE(pr.status, 'published') = 'hidden' THEN 1 ELSE 0 END) AS hidden,
       SUM(CASE WHEN COALESCE(pr.status, 'published') <> 'hidden' THEN 1 ELSE 0 END) AS activeTotal,
       SUM(CASE
         WHEN COALESCE(pr.status, 'published') <> 'hidden'
          AND (pr.seller_reply IS NULL OR TRIM(pr.seller_reply) = '')
         THEN 1 ELSE 0 END) AS pendingReplies,
       SUM(CASE
         WHEN COALESCE(pr.status, 'published') <> 'hidden'
          AND pr.seller_reply IS NOT NULL AND TRIM(pr.seller_reply) <> ''
         THEN 1 ELSE 0 END) AS repliedActive
     FROM product_reviews pr
     INNER JOIN products p ON p.id = pr.product_id
     WHERE p.store_id = ?`,
    { replacements: [storeId] }
  );
  const row = (Array.isArray(rows) ? rows[0] : {}) as Record<string, unknown>;
  const totalReviews = Number(row.totalReviews) || 0;
  const activeTotal = Number(row.activeTotal) || 0;
  const repliedActive = Number(row.repliedActive) || 0;
  return {
    totalReviews,
    averageRating: Number(row.averageRating) || 0,
    pendingReplies: Number(row.pendingReplies) || 0,
    responseRate: activeTotal > 0 ? Math.round((repliedActive / activeTotal) * 100) : 0,
    published: Number(row.published) || 0,
    pending: Number(row.pending) || 0,
    hidden: Number(row.hidden) || 0,
  };
};

router.get(
  "/stores/:storeId/reviews",
  requireSellerStoreAccess(["PRODUCT_VIEW"]),
  async (req, res) => {
    try {
      const storeId = Number(req.params.storeId);
      const page = positiveInt(req.query.page, 1, 10_000);
      const limit = positiveInt(req.query.limit, 10, 50);
      const status = text(req.query.status).toLowerCase();
      const search = text(req.query.search);
      const sort = text(req.query.sort).toLowerCase() || "newest";
      const productId = positiveInt(req.query.productId, 0, 10_000_000);
      const rating = positiveInt(req.query.rating, 0, 5);
      const replyState = text(req.query.replyState).toLowerCase();
      const andConditions: any[] = [];

      if (REVIEW_STATUSES.has(status)) andConditions.push({ status });
      if (productId > 0) andConditions.push({ productId });
      if (rating > 0) andConditions.push({ rating });
      if (replyState === "unreplied") {
        andConditions.push({
          status: { [Op.ne]: "hidden" },
          [Op.or]: [{ sellerReply: null }, { sellerReply: "" }],
        });
      } else if (replyState === "replied") {
        andConditions.push({
          sellerReply: { [Op.and]: [{ [Op.ne]: null }, { [Op.ne]: "" }] },
        });
      }
      if (search) {
        const like = `%${search}%`;
        andConditions.push({
          [Op.or]: [
            { comment: { [Op.like]: like } },
            { sellerReply: { [Op.like]: like } },
            { "$product.name$": { [Op.like]: like } },
            { "$product.sku$": { [Op.like]: like } },
            { "$user.name$": { [Op.like]: like } },
          ],
        });
      }
      const where: Record<PropertyKey, unknown> =
        andConditions.length > 0 ? { [Op.and]: andConditions } : {};

      const orderMap: Record<string, Order> = {
        newest: [["createdAt", "DESC"], ["id", "DESC"]],
        oldest: [["createdAt", "ASC"], ["id", "ASC"]],
        rating_high: [["rating", "DESC"], ["createdAt", "DESC"]],
        rating_low: [["rating", "ASC"], ["createdAt", "DESC"]],
      };
      const [result, stats] = await Promise.all([
        ProductReview.findAndCountAll({
          where,
          include: reviewInclude(storeId),
          order: orderMap[sort] || orderMap.newest,
          limit,
          offset: (page - 1) * limit,
          distinct: true,
          subQuery: false,
        }),
        readStats(storeId),
      ]);
      const total = Number(result.count || 0);

      return res.json({
        success: true,
        data: {
          items: result.rows.map(serializeReview),
          stats,
          page,
          limit,
          total,
          totalPages: Math.max(1, Math.ceil(total / limit)),
        },
      });
    } catch (error) {
      console.error("[seller/reviews/list] error", error);
      return res.status(500).json({ success: false, message: "Failed to load seller reviews." });
    }
  }
);

router.get(
  "/stores/:storeId/reviews/:reviewId",
  requireSellerStoreAccess(["PRODUCT_VIEW"]),
  asyncRoute(async (req, res) => {
    const reviewId = positiveInt(req.params.reviewId, 0, 10_000_000);
    if (!reviewId) return res.status(400).json({ success: false, message: "Invalid review id." });
    const review = await findScopedReview(Number(req.params.storeId), reviewId);
    if (!review) return res.status(404).json({ success: false, message: "Review not found." });
    return res.json({ success: true, data: serializeReview(review) });
  })
);

router.patch(
  "/stores/:storeId/reviews/:reviewId/reply",
  requireSellerStoreAccess(["PRODUCT_EDIT"]),
  asyncRoute(async (req, res) => {
    const reviewId = positiveInt(req.params.reviewId, 0, 10_000_000);
    if (!reviewId) return res.status(400).json({ success: false, message: "Invalid review id." });
    const reply = text(req.body?.reply);
    if (!reply || reply.length > 500) {
      return res.status(400).json({
        success: false,
        message: "Reply is required and must be 500 characters or fewer.",
      });
    }
    const storeId = Number(req.params.storeId);
    const review = await findScopedReview(storeId, reviewId);
    if (!review) return res.status(404).json({ success: false, message: "Review not found." });
    await review.update({
      sellerReply: reply,
      repliedAt: new Date(),
      repliedByUserId: Number((req as any).user?.id) || null,
    });
    const refreshed = await findScopedReview(storeId, reviewId);
    const serialized = serializeReview(refreshed);

    // Non-fatal in-app notification to buyer
    try {
      const buyerUserId = Number(serialized.userId || 0);
      const sellerAccess = (req as any).sellerAccess;
      const storeName = text(sellerAccess?.store?.name) || `Toko #${storeId}`;
      if (buyerUserId > 0) {
        await createNotification({
          type: "REVIEW_REPLIED",
          title: `${storeName} membalas ulasan Anda pada ${serialized.product.name}`,
          meta: {
            audience: "USER",
            userId: buyerUserId,
            reviewId: serialized.id,
            productId: serialized.productId,
            productSlug: serialized.product.slug,
            storeId,
            storeName,
            route: "/user/my-reviews",
          },
        });
      }
    } catch (notifyErr) {
      console.error("[seller/reviews] buyer reply notification failed", notifyErr);
    }

    return res.json({ success: true, data: serialized });
  })
);

router.delete(
  "/stores/:storeId/reviews/:reviewId/reply",
  requireSellerStoreAccess(["PRODUCT_EDIT"]),
  asyncRoute(async (req, res) => {
    const reviewId = positiveInt(req.params.reviewId, 0, 10_000_000);
    if (!reviewId) return res.status(400).json({ success: false, message: "Invalid review id." });
    const storeId = Number(req.params.storeId);
    const review = await findScopedReview(storeId, reviewId);
    if (!review) return res.status(404).json({ success: false, message: "Review not found." });
    await review.update({
      sellerReply: null,
      repliedAt: null,
      repliedByUserId: null,
    });
    const refreshed = await findScopedReview(storeId, reviewId);
    return res.json({ success: true, data: serializeReview(refreshed) });
  })
);

router.patch(
  "/stores/:storeId/reviews/:reviewId/status",
  requireSellerStoreAccess(["PRODUCT_EDIT"]),
  asyncRoute(async (req, res) => {
    const reviewId = positiveInt(req.params.reviewId, 0, 10_000_000);
    if (!reviewId) return res.status(400).json({ success: false, message: "Invalid review id." });
    const status = text(req.body?.status).toLowerCase();
    const reason = text(req.body?.reason);
    if (!["published", "hidden"].includes(status)) {
      return res.status(400).json({ success: false, message: "Status must be published or hidden." });
    }
    const storeId = Number(req.params.storeId);
    const review = await findScopedReview(storeId, reviewId);
    if (!review) return res.status(404).json({ success: false, message: "Review not found." });
    await review.update({
      status: status as "published" | "hidden",
      moderationReason: status === "hidden" ? (reason || null) : null,
    });
    const refreshed = await findScopedReview(storeId, reviewId);
    return res.json({ success: true, data: serializeReview(refreshed) });
  })
);

router.post(
  "/stores/:storeId/reviews/:reviewId/report",
  requireSellerStoreAccess(["PRODUCT_EDIT"]),
  asyncRoute(async (req, res) => {
    const reviewId = positiveInt(req.params.reviewId, 0, 10_000_000);
    if (!reviewId) return res.status(400).json({ success: false, message: "Invalid review id." });
    const reason = text(req.body?.reason);
    if (!reason || reason.length > 1000) {
      return res.status(400).json({
        success: false,
        message: "Report reason is required and must be 1000 characters or fewer.",
      });
    }
    const storeId = Number(req.params.storeId);
    const review = await findScopedReview(storeId, reviewId);
    if (!review) return res.status(404).json({ success: false, message: "Review not found." });
    const reportedAt = new Date();
    const reportedByUserId = Number((req as any).user?.id) || null;
    await review.update({ reportedAt, reportReason: reason, reportedByUserId });
    const refreshed = await findScopedReview(storeId, reviewId);
    const serialized = serializeReview(refreshed);

    // Non-fatal in-app notification to Admin
    try {
      const sellerAccess = (req as any).sellerAccess;
      const storeName = text(sellerAccess?.store?.name) || `Toko #${storeId}`;
      await createNotification({
        type: "REVIEW_REPORTED",
        title: `Laporan ulasan produk dari ${storeName}: ${serialized.product.name}`,
        meta: {
          audience: "ADMIN",
          reviewId: serialized.id,
          productId: serialized.productId,
          productName: serialized.product.name,
          storeId,
          storeName,
          reportedByUserId,
          reason,
        },
      });
    } catch (notifyErr) {
      console.error("[seller/reviews] admin report notification failed", notifyErr);
    }

    return res.status(201).json({
      success: true,
      data: {
        review: serialized,
        report: { reason, reportedAt, reportedByUserId },
      },
    });
  })
);

export default router;
