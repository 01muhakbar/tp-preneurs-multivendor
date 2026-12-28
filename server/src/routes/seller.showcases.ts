import { Router } from "express";
import { Op } from "sequelize";
import { z } from "zod";
import requireSellerStoreAccess from "../middleware/requireSellerStoreAccess.js";
import { StoreShowcase, StoreShowcaseProduct, Product } from "../models/index.js";

const router = Router();

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

const PRODUCT_SHOWCASE_ATTRIBUTES = [
  "id",
  "name",
  "price",
  "salePrice",
  "stock",
  "promoImagePath",
  "imagePaths",
  "slug",
  "status",
  "isPublished",
];

let showcaseTablesReadyPromise: Promise<void> | null = null;
const ensureStoreShowcaseTables = async () => {
  if (!showcaseTablesReadyPromise) {
    showcaseTablesReadyPromise = (async () => {
      await StoreShowcase.sync();
      await StoreShowcaseProduct.sync();
    })().catch((err) => {
      showcaseTablesReadyPromise = null;
      throw err;
    });
  }
  await showcaseTablesReadyPromise;
};

const toText = (value: unknown) => String(value ?? "").trim();

const parseImageList = (promoImagePath: unknown, imagePaths: unknown): string[] => {
  const candidates: string[] = [];
  if (typeof promoImagePath === "string" && promoImagePath.trim()) {
    candidates.push(promoImagePath.trim());
  }
  if (Array.isArray(imagePaths)) {
    for (const entry of imagePaths) {
      if (typeof entry === "string" && entry.trim()) candidates.push(entry.trim());
    }
  } else if (typeof imagePaths === "string" && imagePaths.trim()) {
    try {
      const parsed = JSON.parse(imagePaths);
      if (Array.isArray(parsed)) {
        for (const entry of parsed) {
          if (typeof entry === "string" && entry.trim()) candidates.push(entry.trim());
        }
      } else {
        candidates.push(imagePaths.trim());
      }
    } catch {
      candidates.push(imagePaths.trim());
    }
  }
  return Array.from(new Set(candidates));
};

const serializeShowcaseProduct = (raw: any) => {
  const plain = raw?.get ? raw.get({ plain: true }) : raw || {};
  const price = Number(plain.price || 0);
  const salePriceRaw =
    plain.salePrice != null && plain.salePrice !== "" ? Number(plain.salePrice) : null;
  const salePrice =
    salePriceRaw != null && Number.isFinite(salePriceRaw) && salePriceRaw > 0 && salePriceRaw < price
      ? salePriceRaw
      : null;
  const images = parseImageList(plain.promoImagePath, plain.imagePaths);
  return {
    id: Number(plain.id),
    name: String(plain.name || ""),
    slug: plain.slug || null,
    price,
    salePrice,
    effectivePrice: salePrice ?? price,
    stock: Number(plain.stock || 0),
    status: String(plain.status || "draft").toLowerCase(),
    isPublished: Boolean(plain.isPublished ?? plain.published),
    promoImagePath: images[0] || null,
    imagePaths: images,
    images,
  };
};

const serializeShowcaseRow = (row: any) => {
  const plain = row?.get ? row.get({ plain: true }) : row || {};
  const rawProducts = Array.isArray(plain.products) ? plain.products : [];
  const products = rawProducts.map(serializeShowcaseProduct);
  return {
    id: Number(plain.id),
    storeId: Number(plain.storeId),
    name: String(plain.name || ""),
    slug: String(plain.slug || ""),
    description: plain.description || null,
    icon: plain.icon || null,
    sortOrder: Number(plain.sortOrder || 0),
    isActive: Boolean(plain.isActive),
    productCount: products.length,
    productsCount: products.length,
    productIds: products.map((p: any) => Number(p.id)),
    products,
    createdAt: plain.createdAt,
    updatedAt: plain.updatedAt,
  };
};

const buildSlug = (name: string, suffix = "") => {
  const base = String(name || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)+/g, "")
    .slice(0, 50);
  const root = base || "showcase";
  const nextSuffix = suffix
    ? suffix.toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 6)
    : Math.random().toString(36).slice(2, 6);
  return `${root}-${nextSuffix}`.slice(0, 140);
};

const resolveUniqueSlug = async (storeId: number, name: string) => {
  const baseSlug =
    String(name || "")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)+/g, "")
      .slice(0, 60) || "showcase";

  const directMatch = await StoreShowcase.findOne({
    where: { storeId, slug: baseSlug },
  });
  if (!directMatch) return baseSlug;

  for (let attempt = 1; attempt <= 10; attempt += 1) {
    const slug = buildSlug(name, String(attempt));
    const existing = await StoreShowcase.findOne({ where: { storeId, slug } });
    if (!existing) return slug;
  }
  return buildSlug(name, String(Date.now()).slice(-4));
};

const showcaseInputSchema = z.object({
  name: z.string().trim().min(1).max(120),
  slug: z.string().trim().max(140).optional().nullable(),
  description: z.string().trim().max(255).optional().nullable(),
  icon: z.string().trim().max(255).optional().nullable(),
  isActive: z.boolean().optional(),
  sortOrder: z.number().int().optional(),
  productIds: z.array(z.number().int().positive()).optional(),
});

// GET /api/seller/stores/:storeId/showcases
router.get(
  "/stores/:storeId/showcases",
  requireSellerStoreAccess(["CATEGORY_VIEW"]),
  async (req, res, next) => {
    try {
      await ensureStoreShowcaseTables();
      const storeId = Number(req.params.storeId || 0);
      const q = toText(req.query.q);
      const activeParam = req.query.isActive ?? req.query.active;
      const page = Math.max(1, Number(req.query.page || 1) || 1);
      const limit = Math.min(
        MAX_LIMIT,
        Math.max(1, Number(req.query.limit || DEFAULT_LIMIT) || DEFAULT_LIMIT)
      );
      const offset = (page - 1) * limit;

      const where: Record<string, any> = { storeId };
      if (q) where.name = { [Op.like]: `%${q}%` };
      if (activeParam === "true" || activeParam === "1") where.isActive = true;
      if (activeParam === "false" || activeParam === "0") where.isActive = false;

      const { rows, count } = await StoreShowcase.findAndCountAll({
        where,
        include: [
          {
            model: Product,
            as: "products",
            attributes: PRODUCT_SHOWCASE_ATTRIBUTES,
            through: { attributes: ["sortOrder"] },
            required: false,
          },
        ],
        order: [
          ["sortOrder", "ASC"],
          ["createdAt", "DESC"],
        ],
        limit,
        offset,
        distinct: true,
      });

      const items = rows.map(serializeShowcaseRow);

      return res.json({
        success: true,
        data: {
          items,
          meta: {
            page,
            limit,
            total: count,
            totalPages: Math.max(1, Math.ceil(count / limit)),
          },
        },
      });
    } catch (error) {
      return next(error);
    }
  }
);

// POST /api/seller/stores/:storeId/showcases
router.post(
  "/stores/:storeId/showcases",
  requireSellerStoreAccess(["CATEGORY_MANAGE"]),
  async (req, res, next) => {
    try {
      await ensureStoreShowcaseTables();
      const storeId = Number(req.params.storeId || 0);
      const body = showcaseInputSchema.parse(req.body);

      const name = toText(body.name);
      const slug = body.slug
        ? toText(body.slug).toLowerCase()
        : await resolveUniqueSlug(storeId, name);
      const description = toText(body.description) || null;
      const icon = toText(body.icon) || null;
      const isActive = body.isActive !== false;

      let sortOrder = typeof body.sortOrder === "number" ? body.sortOrder : 0;
      if (typeof body.sortOrder !== "number") {
        const currentMax = await StoreShowcase.max("sortOrder", { where: { storeId } });
        sortOrder = Number.isFinite(Number(currentMax)) ? Number(currentMax) + 1 : 0;
      }

      const showcase = await StoreShowcase.create({
        storeId,
        name,
        slug,
        description,
        icon,
        isActive,
        sortOrder,
      });

      if (Array.isArray(body.productIds) && body.productIds.length > 0) {
        const uniqueIds = Array.from(new Set(body.productIds));
        const validProducts = await Product.findAll({
          attributes: ["id"],
          where: {
            id: { [Op.in]: uniqueIds },
            storeId,
          },
          raw: true,
        });
        const validIdSet = new Set(validProducts.map((p: any) => Number(p.id)));
        const orderedValidIds = uniqueIds.filter((id) => validIdSet.has(id));

        const pivotRows = orderedValidIds.map((productId, idx) => ({
          showcaseId: showcase.id,
          productId,
          sortOrder: idx,
        }));

        if (pivotRows.length > 0) {
          await StoreShowcaseProduct.bulkCreate(pivotRows as any, { ignoreDuplicates: true });
        }
      }

      const created = await StoreShowcase.findByPk(showcase.id, {
        include: [
          {
            model: Product,
            as: "products",
            attributes: PRODUCT_SHOWCASE_ATTRIBUTES,
            through: { attributes: ["sortOrder"] },
            required: false,
          },
        ],
      });

      return res.status(201).json({
        success: true,
        data: serializeShowcaseRow(created || showcase),
      });
    } catch (error: any) {
      if (error?.name === "ZodError") {
        return res.status(400).json({
          success: false,
          message: error.issues?.[0]?.message || "Invalid showcase payload.",
        });
      }
      return next(error);
    }
  }
);

// PUT /api/seller/stores/:storeId/showcases/reorder (MUST be declared BEFORE /:showcaseId)
router.put(
  "/stores/:storeId/showcases/reorder",
  requireSellerStoreAccess(["CATEGORY_MANAGE"]),
  async (req, res, next) => {
    try {
      await ensureStoreShowcaseTables();
      const storeId = Number(req.params.storeId || 0);
      const schema = z.object({
        items: z.array(
          z.object({
            id: z.number().int().positive(),
            sortOrder: z.number().int(),
          })
        ),
      });

      const { items } = schema.parse(req.body);

      await Promise.all(
        items.map((item) =>
          StoreShowcase.update(
            { sortOrder: item.sortOrder },
            { where: { id: item.id, storeId } }
          )
        )
      );

      return res.json({
        success: true,
        message: "Showcase order updated successfully.",
      });
    } catch (error: any) {
      if (error?.name === "ZodError") {
        return res.status(400).json({
          success: false,
          message: error.issues?.[0]?.message || "Invalid reorder payload.",
        });
      }
      return next(error);
    }
  }
);

// GET /api/seller/stores/:storeId/showcases/:showcaseId
router.get(
  "/stores/:storeId/showcases/:showcaseId",
  requireSellerStoreAccess(["CATEGORY_VIEW"]),
  async (req, res, next) => {
    try {
      await ensureStoreShowcaseTables();
      const storeId = Number(req.params.storeId || 0);
      const showcaseId = Number(req.params.showcaseId || 0);

      if (!Number.isInteger(showcaseId) || showcaseId <= 0) {
        return res.status(400).json({
          success: false,
          code: "INVALID_SHOWCASE_ID",
          message: "Invalid showcase ID.",
        });
      }

      const showcase = await StoreShowcase.findOne({
        where: { id: showcaseId, storeId },
        include: [
          {
            model: Product,
            as: "products",
            attributes: PRODUCT_SHOWCASE_ATTRIBUTES,
            through: { attributes: ["sortOrder"] },
            required: false,
          },
        ],
      });

      if (!showcase) {
        return res.status(404).json({
          success: false,
          code: "SELLER_SHOWCASE_NOT_FOUND",
          message: "Store showcase was not found.",
        });
      }

      return res.json({
        success: true,
        data: serializeShowcaseRow(showcase),
      });
    } catch (error) {
      return next(error);
    }
  }
);

// PUT /api/seller/stores/:storeId/showcases/:showcaseId
router.put(
  "/stores/:storeId/showcases/:showcaseId",
  requireSellerStoreAccess(["CATEGORY_MANAGE"]),
  async (req, res, next) => {
    try {
      await ensureStoreShowcaseTables();
      const storeId = Number(req.params.storeId || 0);
      const showcaseId = Number(req.params.showcaseId || 0);

      if (!Number.isInteger(showcaseId) || showcaseId <= 0) {
        return res.status(400).json({
          success: false,
          code: "INVALID_SHOWCASE_ID",
          message: "Invalid showcase ID.",
        });
      }

      const showcase = await StoreShowcase.findOne({
        where: { id: showcaseId, storeId },
      });

      if (!showcase) {
        return res.status(404).json({
          success: false,
          code: "SELLER_SHOWCASE_NOT_FOUND",
          message: "Store showcase was not found.",
        });
      }

      const body = showcaseInputSchema.partial().parse(req.body);
      const patch: Record<string, any> = {};

      if (typeof body.name === "string" && toText(body.name)) {
        patch.name = toText(body.name);
      }
      if (typeof body.slug === "string" && toText(body.slug)) {
        const slug = toText(body.slug).toLowerCase();
        if (slug !== showcase.slug) {
          const existing = await StoreShowcase.findOne({
            where: { storeId, slug, id: { [Op.ne]: showcaseId } },
          });
          if (!existing) {
            patch.slug = slug;
          }
        }
      }
      if (Object.prototype.hasOwnProperty.call(body, "description")) {
        patch.description = toText(body.description) || null;
      }
      if (Object.prototype.hasOwnProperty.call(body, "icon")) {
        patch.icon = toText(body.icon) || null;
      }
      if (typeof body.isActive === "boolean") {
        patch.isActive = body.isActive;
      }
      if (typeof body.sortOrder === "number") {
        patch.sortOrder = body.sortOrder;
      }

      if (Object.keys(patch).length > 0) {
        await showcase.update(patch);
      }

      if (Array.isArray(body.productIds)) {
        await StoreShowcaseProduct.destroy({
          where: { showcaseId: showcase.id },
        });

        const uniqueIds = Array.from(new Set(body.productIds));
        if (uniqueIds.length > 0) {
          const validProducts = await Product.findAll({
            attributes: ["id"],
            where: {
              id: { [Op.in]: uniqueIds },
              storeId,
            },
            raw: true,
          });
          const validIdSet = new Set(validProducts.map((p: any) => Number(p.id)));
          const orderedValidIds = uniqueIds.filter((id) => validIdSet.has(id));

          const pivotRows = orderedValidIds.map((productId, idx) => ({
            showcaseId: showcase.id,
            productId,
            sortOrder: idx,
          }));

          if (pivotRows.length > 0) {
            await StoreShowcaseProduct.bulkCreate(pivotRows as any, { ignoreDuplicates: true });
          }
        }
      }

      const updated = await StoreShowcase.findByPk(showcase.id, {
        include: [
          {
            model: Product,
            as: "products",
            attributes: PRODUCT_SHOWCASE_ATTRIBUTES,
            through: { attributes: ["sortOrder"] },
            required: false,
          },
        ],
      });

      return res.json({
        success: true,
        data: serializeShowcaseRow(updated || showcase),
      });
    } catch (error: any) {
      if (error?.name === "ZodError") {
        return res.status(400).json({
          success: false,
          message: error.issues?.[0]?.message || "Invalid showcase payload.",
        });
      }
      return next(error);
    }
  }
);

// PATCH /api/seller/stores/:storeId/showcases/:showcaseId/active
router.patch(
  "/stores/:storeId/showcases/:showcaseId/active",
  requireSellerStoreAccess(["CATEGORY_MANAGE"]),
  async (req, res, next) => {
    try {
      await ensureStoreShowcaseTables();
      const storeId = Number(req.params.storeId || 0);
      const showcaseId = Number(req.params.showcaseId || 0);

      if (!Number.isInteger(showcaseId) || showcaseId <= 0) {
        return res.status(400).json({
          success: false,
          code: "INVALID_SHOWCASE_ID",
          message: "Invalid showcase ID.",
        });
      }

      const showcase = await StoreShowcase.findOne({
        where: { id: showcaseId, storeId },
      });

      if (!showcase) {
        return res.status(404).json({
          success: false,
          code: "SELLER_SHOWCASE_NOT_FOUND",
          message: "Store showcase was not found.",
        });
      }

      const isActive =
        typeof req.body.isActive === "boolean"
          ? req.body.isActive
          : typeof req.body.published === "boolean"
            ? req.body.published
            : !showcase.isActive;

      await showcase.update({ isActive });

      return res.json({
        success: true,
        data: {
          id: showcase.id,
          storeId: showcase.storeId,
          isActive: showcase.isActive,
        },
      });
    } catch (error) {
      return next(error);
    }
  }
);

// DELETE /api/seller/stores/:storeId/showcases/:showcaseId
router.delete(
  "/stores/:storeId/showcases/:showcaseId",
  requireSellerStoreAccess(["CATEGORY_MANAGE"]),
  async (req, res, next) => {
    try {
      await ensureStoreShowcaseTables();
      const storeId = Number(req.params.storeId || 0);
      const showcaseId = Number(req.params.showcaseId || 0);

      if (!Number.isInteger(showcaseId) || showcaseId <= 0) {
        return res.status(400).json({
          success: false,
          code: "INVALID_SHOWCASE_ID",
          message: "Invalid showcase ID.",
        });
      }

      const showcase = await StoreShowcase.findOne({
        where: { id: showcaseId, storeId },
      });

      if (!showcase) {
        return res.status(404).json({
          success: false,
          code: "SELLER_SHOWCASE_NOT_FOUND",
          message: "Store showcase was not found.",
        });
      }

      await StoreShowcaseProduct.destroy({
        where: { showcaseId: showcase.id },
      });

      await showcase.destroy();

      return res.json({
        success: true,
        message: "Store showcase deleted successfully.",
      });
    } catch (error) {
      return next(error);
    }
  }
);

export default router;
