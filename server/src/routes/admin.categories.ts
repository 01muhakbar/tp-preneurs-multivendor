import { Router } from "express";
import { requireAdmin, requireStaffOrAdmin } from "../middleware/requireRole.js";
import { Category, Product, ProductCategory } from "../models/index.js";
import { z } from "zod";
import multer from "multer";
import { Op } from "sequelize";

const router = Router();

// helpers
function parseBool(v: any): boolean | undefined {
  if (v === undefined) return undefined;
  const s = String(v).toLowerCase();
  if (s === "true" || s === "1") return true;
  if (s === "false" || s === "0") return false;
  return undefined;
}

async function getCategoryProductCountMap(categoryIds: number[]) {
  const ids = Array.from(
    new Set(
      categoryIds
        .map((id) => Number(id))
        .filter((id) => Number.isFinite(id) && id > 0)
    )
  );
  const counts = new Map<number, Set<number>>();
  ids.forEach((id) => counts.set(id, new Set<number>()));
  if (ids.length === 0) return new Map<number, number>();

  const directProducts = await Product.findAll({
    attributes: ["id", "categoryId", "defaultCategoryId"],
    where: {
      [Op.or]: [
        { categoryId: { [Op.in]: ids } },
        { defaultCategoryId: { [Op.in]: ids } },
      ],
    } as any,
    raw: true,
  });

  directProducts.forEach((product: any) => {
    const productId = Number(product.id);
    [product.categoryId, product.defaultCategoryId].forEach((categoryId) => {
      const normalizedCategoryId = Number(categoryId);
      if (counts.has(normalizedCategoryId) && Number.isFinite(productId)) {
        counts.get(normalizedCategoryId)!.add(productId);
      }
    });
  });

  const joinRows = await ProductCategory.findAll({
    attributes: ["productId", "categoryId"],
    where: { categoryId: { [Op.in]: ids } } as any,
    raw: true,
  });

  joinRows.forEach((row: any) => {
    const productId = Number(row.productId);
    const categoryId = Number(row.categoryId);
    if (counts.has(categoryId) && Number.isFinite(productId)) {
      counts.get(categoryId)!.add(productId);
    }
  });

  return new Map(ids.map((id) => [id, counts.get(id)?.size ?? 0]));
}

function serializeCategory(category: any, productCountMap = new Map<number, number>()) {
  const plain = category?.get ? category.get({ plain: true }) : category;
  const id = Number(plain?.id);
  return {
    ...plain,
    productCount: productCountMap.get(id) ?? Number(plain?.productCount ?? 0),
  };
}

function slugifyCategoryCode(value: string) {
  return String(value || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);
}

async function generateUniqueCategoryCode(sourceName: string, excludeId?: number) {
  const base = slugifyCategoryCode(sourceName) || `cat-${Date.now().toString(36).slice(-4)}`;
  let candidate = base.slice(0, 32);
  let suffix = 2;
  while (true) {
    const existing = await Category.findOne({
      where: {
        code: candidate,
        ...(excludeId ? { id: { [Op.ne]: excludeId } } : {}),
      } as any,
      attributes: ["id"],
    });
    if (!existing) return candidate;
    const suffixText = `-${suffix}`;
    candidate = `${base.slice(0, Math.max(1, 32 - suffixText.length))}${suffixText}`;
    suffix += 1;
    if (suffix > 100) {
      return `${base.slice(0, 24)}-${Math.random().toString(36).slice(2, 7)}`;
    }
  }
}

function buildSearchWhere(q: string) {
  const keyword = String(q || "").trim();
  if (!keyword) return null;
  const like = `%${keyword}%`;
  return {
    [Op.or]: [
      { name: { [Op.like]: like } },
      { code: { [Op.like]: like } },
      { description: { [Op.like]: like } },
    ],
  };
}

// GET /api/admin/categories
// supports: q, page, pageSize, parentsOnly, parentId, published, sort (e.g. "created_at:desc")
router.get("/", requireStaffOrAdmin, async (req, res, next) => {
  try {
    const q = String(req.query.q || "").trim();
    const page = Math.max(1, parseInt(String(req.query.page || 1), 10));
    const limit = Math.min(
      500,
      Math.max(1, parseInt(String(req.query.limit || req.query.pageSize || 10), 10))
    );
    const parentsOnly = parseBool(req.query.parentsOnly);
    const parentIdRaw = String(req.query.parentId ?? "").trim();
    const parentId = parentIdRaw ? Number(parentIdRaw) : null;
    const published = parseBool(req.query.published);
    const sort = String(req.query.sort || "created_at:desc");
    const [sortKey, sortDirRaw] = sort.split(":");
    const sortDir = (sortDirRaw || "desc").toUpperCase() === "ASC" ? "ASC" : "DESC";

    const where: any = {};
    const searchWhere = buildSearchWhere(q);
    if (searchWhere) Object.assign(where, searchWhere);
    if (Number.isFinite(parentId) && Number(parentId) > 0) {
      where.parent_id = Number(parentId);
    } else if (parentsOnly === true) {
      where.parent_id = { [Op.is]: null };
    }
    if (published !== undefined) where.published = published;

    const offset = (page - 1) * limit;
    const { rows, count } = await Category.findAndCountAll({
      where,
      limit,
      offset,
      order: [[sortKey, sortDir]],
      include: [{ model: Category, as: "parent", attributes: ["id", "name", "code"] }],
    });
    const productCountMap = await getCategoryProductCountMap(rows.map((row: any) => Number(row.id)));
    res.json({
      data: rows.map((row: any) => serializeCategory(row, productCountMap)),
      meta: { page, limit, total: count, totalPages: Math.max(1, Math.ceil(count / limit)) },
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/admin/categories/stats
router.get("/stats", requireStaffOrAdmin, async (_req, res, next) => {
  try {
    const [total, active, subcategories, draft] = await Promise.all([
      Category.count(),
      Category.count({ where: { published: true } as any }),
      Category.count({ where: { parent_id: { [Op.not]: null } } as any }),
      Category.count({ where: { published: false } as any }),
    ]);
    res.json({
      data: {
        total,
        active,
        subcategories,
        draft,
      },
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/admin/categories
router.post("/", requireAdmin, async (req, res, next) => {
  try {
    const body = z
      .object({
        code: z.string().max(32).nullable().optional(),
        name: z.string().trim().min(1).max(120),
        description: z.string().max(255).nullable().optional(),
        icon: z.string().max(255).nullable().optional(),
        parent_id: z.number().int().positive().nullable().optional(),
        published: z.boolean().optional(),
      })
      .parse(req.body);

    const parentId = body.parent_id ?? null;
    if (parentId !== null) {
      const parentExists = await Category.findByPk(parentId, { attributes: ["id"] });
      if (!parentExists) {
        return res.status(400).json({ success: false, message: "Parent category not found" });
      }
    }

    const explicitCode = body.code ? slugifyCategoryCode(body.code) : "";
    const code = explicitCode || (await generateUniqueCategoryCode(body.name));

    const created = await Category.create({
      code,
      name: body.name.trim(),
      description: body.description ? body.description.trim() || null : null,
      icon: body.icon ? body.icon.trim() || null : null,
      parentId,
      published: body.published ?? true,
    } as any);

    const refreshed = await Category.findByPk((created as any).id, {
      include: [{ model: Category, as: "parent", attributes: ["id", "name", "code"] }],
    });
    res.status(201).json({ data: serializeCategory(refreshed || created) });
  } catch (err) {
    // Handle race condition with DB unique constraint
    if ((err as any)?.name === 'SequelizeUniqueConstraintError') {
      return res.status(409).json({ success: false, message: "Category code already exists" });
    }
    next(err);
  }
});

// CSV export/import
function toCsvValue(v: any) {
  if (v === null || v === undefined) return "";
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

router.get("/export", requireStaffOrAdmin, async (req, res, next) => {
  try {
    const q = String(req.query.q || "").trim();
    const parentsOnly = parseBool(req.query.parentsOnly);
    const parentIdRaw = String(req.query.parentId ?? "").trim();
    const parentId = parentIdRaw ? Number(parentIdRaw) : null;
    const published = parseBool(req.query.published);
    const sort = String(req.query.sort || "created_at:desc");
    const [sortKey, sortDirRaw] = sort.split(":");
    const sortDir = (sortDirRaw || "desc").toUpperCase() === "ASC" ? "ASC" : "DESC";
    const format =
      String(req.query.format || "json").trim().toLowerCase() === "csv" ? "csv" : "json";

    const where: any = {};
    const searchWhere = buildSearchWhere(q);
    if (searchWhere) Object.assign(where, searchWhere);
    if (Number.isFinite(parentId) && Number(parentId) > 0) {
      where.parent_id = Number(parentId);
    } else if (parentsOnly === true) {
      where.parent_id = { [Op.is]: null };
    }
    if (published !== undefined) where.published = published;

    const rows = await Category.findAll({
      where,
      order: [[sortKey, sortDir]],
      include: [{ model: Category, as: "parent", attributes: ["id", "name", "code"] }],
    });
    const timestamp = new Date().toISOString().replace(/[:.]/g, "-");

    if (format === "json") {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="categories-export-${timestamp}.json"`
      );
      return res.status(200).json({
        format: "admin-categories.v1",
        exportedAt: new Date().toISOString(),
        total: rows.length,
        filters: {
          q: q || null,
          parentsOnly: typeof parentsOnly === "boolean" ? parentsOnly : null,
          parentId: Number.isFinite(parentId) && Number(parentId) > 0 ? Number(parentId) : null,
          published: typeof published === "boolean" ? published : null,
          sort,
        },
        items: rows.map((row: any) => ({
          id: row.id,
          code: row.code,
          name: row.name,
          description: row.description ?? "",
          icon: row.icon ?? "",
          published: Boolean(row.published),
          parentId: row.parentId ?? row.parent_id ?? null,
          parent: row.parent
            ? {
                id: row.parent.id,
                code: row.parent.code,
                name: row.parent.name,
              }
            : null,
          createdAt: row.createdAt ?? null,
          updatedAt: row.updatedAt ?? null,
        })),
      });
    }

    const header = "code,name,description,icon,published,parent_code\n";
    const body = rows
      .map((r: any) =>
        [r.code, r.name, r.description ?? "", r.icon ?? "", r.published ? "true" : "false", r.parent?.code ?? ""]
          .map(toCsvValue)
          .join(",")
      )
      .join("\n");
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="categories-export-${timestamp}.csv"`
    );
    res.send(header + body + "\n");
  } catch (err) {
    next(err);
  }
});

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 2 * 1024 * 1024 } });
router.post("/import", requireAdmin, upload.single("file"), async (req, res, next) => {
  try {
    const buf = req.file?.buffer;
    if (!buf) return res.status(400).json({ success: false, message: "No file uploaded" });
    const text = buf.toString("utf8").replace(/^\uFEFF/, "").trim();
    const lines = text.split(/\r?\n/);
    const header = lines.shift();
    if (!header || !/^code,?name,?description,?icon,?published,?parent_code/i.test(header.replace(/\s+/g, ""))) {
      return res.status(400).json({ success: false, message: "Invalid CSV header" });
    }
    const parsedRows = lines
      .map((line, idx) => {
        if (!line.trim()) return null;
        const cols = parseCsvLine(line);
        const [rawCode, rawName, description, icon, published, rawParentCode] = cols;
        const name = String(rawName || "").trim();
        const code = slugifyCategoryCode(rawCode || name);
        const parentCode = slugifyCategoryCode(rawParentCode || "");
        return {
          rowNumber: idx + 2,
          code,
          name,
          description: String(description || "").trim() || null,
          icon: String(icon || "").trim() || null,
          published: String(published ?? "true").trim().toLowerCase() !== "false",
          parentCode,
        };
      })
      .filter(Boolean) as Array<{
        rowNumber: number;
        code: string;
        name: string;
        description: string | null;
        icon: string | null;
        published: boolean;
        parentCode: string;
      }>;

    // Create top-level rows first, then child rows so parent_code resolves reliably
    const orderedRows = [
      ...parsedRows.filter((row) => !row.parentCode),
      ...parsedRows.filter((row) => Boolean(row.parentCode)),
    ];

    let created = 0;
    let skipped = 0;
    const errors: string[] = [];

    for (const row of orderedRows) {
      if (!row.code || !row.name) {
        skipped++;
        errors.push(`Row ${row.rowNumber}: missing code or name`);
        continue;
      }
      let parentId: number | null = null;
      if (row.parentCode) {
        const parent = await Category.findOne({ where: { code: row.parentCode } });
        parentId = (parent as any)?.id ?? null;
      }
      try {
        await Category.create({
          code: row.code,
          name: row.name,
          description: row.description,
          icon: row.icon,
          published: row.published,
          parentId,
        } as any);
        created++;
      } catch (rowErr: any) {
        skipped++;
        if (rowErr?.name === "SequelizeUniqueConstraintError") {
          errors.push(`Row ${row.rowNumber}: code "${row.code}" already exists`);
        } else {
          errors.push(`Row ${row.rowNumber}: failed to import "${row.name}"`);
        }
      }
    }
    res.json({ data: { created, skipped, errors: errors.slice(0, 10) } });
  } catch (err) {
    next(err);
  }
});

// GET /api/admin/categories/:id
router.get("/:id", requireStaffOrAdmin, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isFinite(id) || id <= 0) {
      return res.status(400).json({ success: false, message: "Invalid category id" });
    }
    const cat = await Category.findByPk(id, {
      include: [{ model: Category, as: "parent", attributes: ["id", "name", "code"] }],
    });
    if (!cat) return res.status(404).json({ success: false, message: "Not found" });
    const [productCountMap, children] = await Promise.all([
      getCategoryProductCountMap([id]),
      Category.findAll({
        where: { parentId: id } as any,
        attributes: ["id", "name", "code", "published"],
        order: [["name", "ASC"]],
      }),
    ]);
    res.json({
      data: {
        ...serializeCategory(cat, productCountMap),
        childrenCount: children.length,
        children,
      },
    });
  } catch (err) {
    next(err);
  }
});

// helper: prevent cycles when changing parent
async function wouldCauseCycle(id: number, parentId?: number | null) {
  if (!parentId) return false;
  if (parentId === id) return true;
  let cur = await Category.findByPk(parentId);
  while (cur && (cur as any).parentId) {
    if ((cur as any).parentId === id) return true;
    cur = await Category.findByPk((cur as any).parentId);
  }
  return false;
}

// PATCH /api/admin/categories/:id
router.patch("/:id", requireAdmin, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isFinite(id) || id <= 0) {
      return res.status(400).json({ success: false, message: "Invalid category id" });
    }
    const body = z
      .object({
        code: z.string().max(32).nullable().optional(),
        name: z.string().min(1).max(120),
        description: z.string().max(255).nullable().optional(),
        icon: z.string().max(255).nullable().optional(),
        parent_id: z.number().int().positive().nullable().optional(),
        published: z.boolean().optional(),
      })
      .parse(req.body);
    const cat = await Category.findByPk(id);
    if (!cat) return res.status(404).json({ success: false, message: "Not found" });
    if (body.parent_id !== undefined && body.parent_id !== null) {
      const parentExists = await Category.findByPk(body.parent_id, { attributes: ["id"] });
      if (!parentExists) {
        return res.status(400).json({ success: false, message: "Parent category not found" });
      }
    }
    if (await wouldCauseCycle(id, body.parent_id as any)) {
      return res.status(400).json({ success: false, message: "Invalid parent_id: cycle detected" });
    }
    const normalizedInputCode =
      body.code !== undefined && String(body.code || "").trim()
        ? slugifyCategoryCode(String(body.code))
        : "";
    const nextCode = normalizedInputCode || (cat as any).code;
    const nextDescription =
      body.description !== undefined
        ? (String(body.description || "").trim() || null)
        : (cat as any).description;
    const nextIcon =
      body.icon !== undefined
        ? (String(body.icon || "").trim() || null)
        : (cat as any).icon;

    await cat.update({
      code: nextCode,
      name: body.name.trim(),
      description: nextDescription,
      icon: nextIcon,
      parentId: body.parent_id !== undefined ? (body.parent_id as any) : (cat as any).parentId,
      published: body.published ?? (cat as any).published,
    } as any);

    const refreshed = await Category.findByPk(id, {
      include: [{ model: Category, as: "parent", attributes: ["id", "name", "code"] }],
    });
    const productCountMap = await getCategoryProductCountMap([id]);
    res.json({ data: serializeCategory(refreshed || cat, productCountMap) });
  } catch (err) {
    if ((err as any)?.name === 'SequelizeUniqueConstraintError') {
      return res.status(409).json({ success: false, message: "Category code already exists" });
    }
    next(err);
  }
});

// PATCH /api/admin/categories/:id/publish
router.patch("/:id/publish", requireAdmin, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isFinite(id) || id <= 0) {
      return res.status(400).json({ success: false, message: "Invalid category id" });
    }
    const { published } = z.object({ published: z.boolean() }).parse(req.body);
    const cat = await Category.findByPk(id);
    if (!cat) return res.status(404).json({ success: false, message: "Not found" });
    await (cat as any).update({ published });
    const [refreshed, productCountMap] = await Promise.all([
      Category.findByPk(id, {
        include: [{ model: Category, as: "parent", attributes: ["id", "name", "code"] }],
      }),
      getCategoryProductCountMap([id]),
    ]);
    res.json({ data: serializeCategory(refreshed || cat, productCountMap) });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/admin/categories/:id
router.delete("/:id", requireAdmin, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isFinite(id) || id <= 0) {
      return res.status(400).json({ success: false, message: "Invalid category id" });
    }
    const cat = await Category.findByPk(id);
    if (!cat) return res.status(404).json({ success: false, message: "Not found" });

    const [childrenCount, productCountMap] = await Promise.all([
      Category.count({ where: { parentId: id } as any }),
      getCategoryProductCountMap([id]),
    ]);
    const productCount = productCountMap.get(id) ?? 0;

    if (childrenCount > 0 || productCount > 0) {
      const reasons: string[] = [];
      if (childrenCount > 0) reasons.push(`${childrenCount} subkategori`);
      if (productCount > 0) reasons.push(`${productCount} produk`);
      return res.status(409).json({
        success: false,
        message: `Kategori "${(cat as any).name}" tidak dapat dihapus karena masih memiliki ${reasons.join(" dan ")}. Pindahkan atau hapus relasi terlebih dahulu.`,
        code: "CATEGORY_IN_USE",
        meta: { childrenCount, productCount },
      });
    }

    await cat.destroy();
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// POST /api/admin/categories/bulk
router.post("/bulk", requireAdmin, async (req, res, next) => {
  try {
    const body = z
      .object({
        action: z.enum(["delete", "publish", "unpublish"]),
        ids: z.array(z.number().int().positive()).min(1),
      })
      .parse(req.body);
    if (body.action === "delete") {
      const targetIds = Array.from(new Set(body.ids));
      const [targets, blockingChildren, productCountMap] = await Promise.all([
        Category.findAll({
          where: { id: { [Op.in]: targetIds } } as any,
          attributes: ["id", "name"],
        }),
        Category.findAll({
          where: {
            parentId: { [Op.in]: targetIds },
            id: { [Op.notIn]: targetIds },
          } as any,
          attributes: ["id", "parentId"],
        }),
        getCategoryProductCountMap(targetIds),
      ]);

      const childrenByParent = new Map<number, number>();
      blockingChildren.forEach((child: any) => {
        const pid = Number(child.parentId ?? child.parent_id);
        if (Number.isFinite(pid)) {
          childrenByParent.set(pid, (childrenByParent.get(pid) || 0) + 1);
        }
      });

      const blockedNames = targets
        .filter((cat: any) => {
          const cid = Number(cat.id);
          return (childrenByParent.get(cid) || 0) > 0 || (productCountMap.get(cid) || 0) > 0;
        })
        .map((cat: any) => String(cat.name || `#${cat.id}`));

      if (blockedNames.length > 0) {
        return res.status(409).json({
          success: false,
          message: `Tidak dapat menghapus kategori yang masih digunakan oleh subkategori atau produk: ${blockedNames.slice(0, 5).join(", ")}${blockedNames.length > 5 ? ", ..." : ""}.`,
          code: "CATEGORY_IN_USE",
          blockedCategories: blockedNames,
        });
      }

      await Category.destroy({ where: { id: { [Op.in]: targetIds } } as any });
    } else if (body.action === "publish") {
      await Category.update({ published: true } as any, { where: { id: { [Op.in]: body.ids } } as any });
    } else if (body.action === "unpublish") {
      await Category.update({ published: false } as any, { where: { id: { [Op.in]: body.ids } } as any });
    }
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

function parseCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!;
    if (quoted) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          quoted = false;
        }
      } else {
        cur += ch;
      }
    } else {
      if (ch === ',') {
        out.push(cur);
        cur = "";
      } else if (ch === '"') {
        quoted = true;
      } else {
        cur += ch;
      }
    }
  }
  out.push(cur);
  return out.map((s) => s.trim());
}

export default router;
