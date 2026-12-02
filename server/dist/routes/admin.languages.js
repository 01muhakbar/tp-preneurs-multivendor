import { Router } from "express";
import { QueryTypes } from "sequelize";
import { sequelize } from "../models/index.js";
import { requireSuperAdmin } from "../middleware/requireRole.js";
const router = Router();
const DEFAULT_LANGUAGES = [
    { name: "English", isoCode: "en", flag: "US", published: true, isDefault: true, direction: "ltr" },
    { name: "Arabic", isoCode: "ar", flag: "SA", published: true, direction: "rtl" },
    { name: "German", isoCode: "de", flag: "DE", published: true, direction: "ltr" },
    { name: "French", isoCode: "fr", flag: "FR", published: true, direction: "ltr" },
    { name: "Urdu", isoCode: "ur", flag: "PK", published: true, direction: "rtl" },
    { name: "Bengali", isoCode: "bn", flag: "BD", published: true, direction: "ltr" },
    { name: "Hindi", isoCode: "hi", flag: "IN", published: true, direction: "ltr" },
    { name: "Indonesian", isoCode: "id", flag: "ID", published: true, direction: "ltr" },
];
const hasOwn = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);
const normalizeText = (value) => String(value ?? "").trim();
const normalizeIsoCode = (value) => normalizeText(value).toLowerCase();
const normalizeFlag = (value) => {
    const text = normalizeText(value).toUpperCase();
    return text ? text : null;
};
const normalizeDirection = (value) => String(value ?? "").trim().toLowerCase() === "rtl" ? "rtl" : "ltr";
const toBoolean = (value, fallback) => {
    if (typeof value === "boolean")
        return value;
    if (typeof value === "number")
        return value !== 0;
    if (typeof value === "string") {
        const normalized = value.trim().toLowerCase();
        if (["true", "1", "yes", "on"].includes(normalized))
            return true;
        if (["false", "0", "no", "off"].includes(normalized))
            return false;
    }
    return fallback;
};
const mapLanguageRow = (row) => ({
    id: Number(row.id),
    name: String(row.name),
    isoCode: String(row.isoCode),
    flag: row.flag == null ? null : String(row.flag),
    published: Boolean(Number(row.published)),
    isDefault: Boolean(Number(row.isDefault ?? 0)),
    direction: normalizeDirection(row.direction),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
});
const isDuplicateKeyError = (error) => {
    const code = error?.original?.code || error?.parent?.code || error?.code;
    return code === "ER_DUP_ENTRY";
};
const ensureLanguageColumn = async (columnName, definitionSql) => {
    const cols = (await sequelize.query(`SHOW COLUMNS FROM languages LIKE :columnName`, { type: QueryTypes.SELECT, replacements: { columnName } }));
    if (cols.length === 0) {
        await sequelize.query(`ALTER TABLE languages ADD COLUMN ${columnName} ${definitionSql}`);
    }
};
export const ensureLanguagesTableAndDefaults = async () => {
    await sequelize.query(`
    CREATE TABLE IF NOT EXISTS languages (
      id INT UNSIGNED NOT NULL AUTO_INCREMENT,
      name VARCHAR(120) NOT NULL,
      isoCode VARCHAR(16) NOT NULL,
      flag VARCHAR(8) NULL,
      published TINYINT(1) NOT NULL DEFAULT 1,
      isDefault TINYINT(1) NOT NULL DEFAULT 0,
      direction VARCHAR(8) NOT NULL DEFAULT 'ltr',
      createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      UNIQUE KEY uq_languages_isoCode (isoCode)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
    await ensureLanguageColumn("isDefault", "TINYINT(1) NOT NULL DEFAULT 0");
    await ensureLanguageColumn("direction", "VARCHAR(8) NOT NULL DEFAULT 'ltr'");
    const countRows = (await sequelize.query("SELECT COUNT(*) AS total FROM languages", { type: QueryTypes.SELECT }));
    const total = Number(countRows[0]?.total || 0);
    if (total === 0) {
        for (const language of DEFAULT_LANGUAGES) {
            await sequelize.query(`
          INSERT INTO languages (name, isoCode, flag, published, isDefault, direction, createdAt, updatedAt)
          VALUES (:name, :isoCode, :flag, :published, :isDefault, :direction, NOW(), NOW())
        `, {
                replacements: {
                    name: language.name,
                    isoCode: language.isoCode,
                    flag: language.flag,
                    published: language.published ? 1 : 0,
                    isDefault: language.isDefault ? 1 : 0,
                    direction: language.direction || "ltr",
                },
            });
        }
        return;
    }
    const defaultCheck = (await sequelize.query("SELECT id FROM languages WHERE isDefault = 1 LIMIT 1", { type: QueryTypes.SELECT }));
    if (defaultCheck.length === 0) {
        await sequelize.query(`
      UPDATE languages
      SET isDefault = 1, published = 1
      WHERE id = (
        SELECT id FROM (
          SELECT id FROM languages
          ORDER BY CASE WHEN isoCode = 'en' THEN 0 WHEN published = 1 THEN 1 ELSE 2 END, id ASC
          LIMIT 1
        ) AS fallback_lang
      )
    `);
    }
};
const getLanguageById = async (id) => {
    const rows = (await sequelize.query(`
      SELECT id, name, isoCode, flag, published, isDefault, direction, createdAt, updatedAt
      FROM languages
      WHERE id = :id
      LIMIT 1
    `, { type: QueryTypes.SELECT, replacements: { id } }));
    return rows[0] ? mapLanguageRow(rows[0]) : null;
};
const getLanguagesStats = async () => {
    const rows = (await sequelize.query(`
      SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN published = 1 THEN 1 ELSE 0 END) AS totalPublished
      FROM languages
    `, { type: QueryTypes.SELECT }));
    return {
        total: Number(rows[0]?.total || 0),
        totalPublished: Number(rows[0]?.totalPublished || 0),
    };
};
// GET /api/admin/languages
router.get("/", async (req, res, next) => {
    try {
        await ensureLanguagesTableAndDefaults();
        const search = normalizeText(req.query?.search);
        let sql = `
      SELECT id, name, isoCode, flag, published, isDefault, direction, createdAt, updatedAt
      FROM languages
    `;
        const replacements = {};
        if (search) {
            sql += `
        WHERE name LIKE :search
          OR isoCode LIKE :search
          OR flag LIKE :search
      `;
            replacements.search = `%${search}%`;
        }
        sql += " ORDER BY isDefault DESC, name ASC, id ASC";
        const rows = (await sequelize.query(sql, {
            type: QueryTypes.SELECT,
            replacements,
        }));
        return res.json({ success: true, data: rows.map(mapLanguageRow) });
    }
    catch (error) {
        return next(error);
    }
});
// POST /api/admin/languages
router.post("/", requireSuperAdmin, async (req, res, next) => {
    try {
        await ensureLanguagesTableAndDefaults();
        const name = normalizeText(req.body?.name);
        const isoCode = normalizeIsoCode(req.body?.isoCode);
        const flag = normalizeFlag(req.body?.flag);
        const isDefault = toBoolean(req.body?.isDefault, false);
        const published = isDefault ? true : toBoolean(req.body?.published, true);
        const direction = normalizeDirection(req.body?.direction);
        if (!name) {
            return res.status(400).json({ success: false, message: "Name is required" });
        }
        if (!isoCode) {
            return res
                .status(400)
                .json({ success: false, message: "isoCode is required" });
        }
        try {
            if (isDefault) {
                await sequelize.query("UPDATE languages SET isDefault = 0");
            }
            await sequelize.query(`
          INSERT INTO languages (name, isoCode, flag, published, isDefault, direction, createdAt, updatedAt)
          VALUES (:name, :isoCode, :flag, :published, :isDefault, :direction, NOW(), NOW())
        `, {
                replacements: {
                    name,
                    isoCode,
                    flag,
                    published: published ? 1 : 0,
                    isDefault: isDefault ? 1 : 0,
                    direction,
                },
            });
            const createdRows = (await sequelize.query(`
          SELECT id, name, isoCode, flag, published, isDefault, direction, createdAt, updatedAt
          FROM languages
          WHERE isoCode = :isoCode
          ORDER BY id DESC
          LIMIT 1
        `, { type: QueryTypes.SELECT, replacements: { isoCode } }));
            const created = createdRows[0] ? mapLanguageRow(createdRows[0]) : null;
            return res.status(201).json({ success: true, data: created });
        }
        catch (error) {
            if (isDuplicateKeyError(error)) {
                return res.status(409).json({
                    success: false,
                    message: "Language with this isoCode already exists",
                });
            }
            throw error;
        }
    }
    catch (error) {
        return next(error);
    }
});
// PUT /api/admin/languages/:id
router.put("/:id", requireSuperAdmin, async (req, res, next) => {
    try {
        await ensureLanguagesTableAndDefaults();
        const id = Number(req.params.id);
        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({ success: false, message: "Invalid id" });
        }
        const existing = await getLanguageById(id);
        if (!existing) {
            return res.status(404).json({ success: false, message: "Language not found" });
        }
        const body = req.body || {};
        const hasName = hasOwn(body, "name");
        const hasIsoCode = hasOwn(body, "isoCode");
        const hasFlag = hasOwn(body, "flag");
        const hasPublished = hasOwn(body, "published");
        const hasIsDefault = hasOwn(body, "isDefault");
        const hasDirection = hasOwn(body, "direction");
        if (!hasName && !hasIsoCode && !hasFlag && !hasPublished && !hasIsDefault && !hasDirection) {
            return res
                .status(400)
                .json({ success: false, message: "No fields to update" });
        }
        const nextName = hasName ? normalizeText(body.name) : existing.name;
        const nextIsoCode = hasIsoCode
            ? normalizeIsoCode(body.isoCode)
            : existing.isoCode;
        const nextFlag = hasFlag ? normalizeFlag(body.flag) : existing.flag;
        const nextIsDefault = hasIsDefault
            ? toBoolean(body.isDefault, existing.isDefault)
            : existing.isDefault;
        const nextDirection = hasDirection
            ? normalizeDirection(body.direction)
            : existing.direction;
        if (existing.isDefault && hasIsDefault && !nextIsDefault) {
            return res.status(409).json({
                success: false,
                message: "Cannot unset default language directly. Set another language as default instead.",
            });
        }
        const requestedPublished = hasPublished
            ? toBoolean(body.published, existing.published)
            : existing.published;
        if (nextIsDefault && !requestedPublished) {
            return res.status(409).json({
                success: false,
                message: "Cannot unpublish the default language. Set another language as default first.",
            });
        }
        const nextPublished = nextIsDefault ? true : requestedPublished;
        if (!nextName) {
            return res.status(400).json({ success: false, message: "Name is required" });
        }
        if (!nextIsoCode) {
            return res
                .status(400)
                .json({ success: false, message: "isoCode is required" });
        }
        if (existing.published && !nextPublished) {
            const stats = await getLanguagesStats();
            if (stats.totalPublished <= 1) {
                return res.status(409).json({
                    success: false,
                    message: "Cannot unpublish the last published language. At least one language must remain published.",
                });
            }
        }
        try {
            if (nextIsDefault && !existing.isDefault) {
                await sequelize.query("UPDATE languages SET isDefault = 0 WHERE id != :id", {
                    replacements: { id },
                });
            }
            await sequelize.query(`
          UPDATE languages
          SET
            name = :name,
            isoCode = :isoCode,
            flag = :flag,
            published = :published,
            isDefault = :isDefault,
            direction = :direction,
            updatedAt = NOW()
          WHERE id = :id
        `, {
                replacements: {
                    id,
                    name: nextName,
                    isoCode: nextIsoCode,
                    flag: nextFlag,
                    published: nextPublished ? 1 : 0,
                    isDefault: nextIsDefault ? 1 : 0,
                    direction: nextDirection,
                },
            });
        }
        catch (error) {
            if (isDuplicateKeyError(error)) {
                return res.status(409).json({
                    success: false,
                    message: "Language with this isoCode already exists",
                });
            }
            throw error;
        }
        const updated = await getLanguageById(id);
        return res.json({ success: true, data: updated });
    }
    catch (error) {
        return next(error);
    }
});
// DELETE /api/admin/languages/:id
router.delete("/:id", requireSuperAdmin, async (req, res, next) => {
    try {
        await ensureLanguagesTableAndDefaults();
        const id = Number(req.params.id);
        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({ success: false, message: "Invalid id" });
        }
        const existing = await getLanguageById(id);
        if (!existing) {
            return res.status(404).json({ success: false, message: "Language not found" });
        }
        if (existing.isDefault) {
            return res.status(409).json({
                success: false,
                message: "Cannot delete the default language. Set another language as default first.",
            });
        }
        const stats = await getLanguagesStats();
        if (stats.total <= 1) {
            return res.status(409).json({
                success: false,
                message: "Cannot delete the last remaining language. At least one language must exist.",
            });
        }
        if (existing.published && stats.totalPublished <= 1) {
            return res.status(409).json({
                success: false,
                message: "Cannot delete the last published language. At least one language must remain published.",
            });
        }
        const [_rows, meta] = await sequelize.query("DELETE FROM languages WHERE id = :id", { replacements: { id } });
        const affected = Number(meta?.affectedRows || 0);
        if (affected === 0) {
            return res.status(404).json({ success: false, message: "Language not found" });
        }
        return res.status(204).end();
    }
    catch (error) {
        return next(error);
    }
});
const parsePositiveIds = (incoming) => {
    const list = Array.isArray(incoming) ? incoming : [];
    return Array.from(new Set(list
        .map((value) => Number(value))
        .filter((value) => Number.isInteger(value) && value > 0)));
};
const executeBulkDeleteIds = async (ids) => {
    const placeholders = ids.map(() => "?").join(", ");
    const stats = await getLanguagesStats();
    const targetRows = (await sequelize.query(`SELECT id, published, isDefault FROM languages WHERE id IN (${placeholders})`, { type: QueryTypes.SELECT, replacements: ids }));
    if (targetRows.some((r) => Number(r.isDefault) === 1)) {
        return {
            status: 409,
            message: "Cannot delete the default language. Set another language as default first.",
        };
    }
    if (targetRows.length >= stats.total) {
        return {
            status: 409,
            message: "Cannot delete all remaining languages. At least one language must exist.",
        };
    }
    const publishedDeletingCount = targetRows.filter((r) => Number(r.published) === 1).length;
    if (stats.totalPublished - publishedDeletingCount <= 0) {
        return {
            status: 409,
            message: "Cannot delete all published languages. At least one published language must remain active.",
        };
    }
    const [_rows, meta] = await sequelize.query(`DELETE FROM languages WHERE id IN (${placeholders})`, { replacements: ids });
    return { status: 200, affected: Number(meta?.affectedRows || 0) };
};
// POST /api/admin/languages/bulk-delete
router.post("/bulk-delete", requireSuperAdmin, async (req, res, next) => {
    try {
        await ensureLanguagesTableAndDefaults();
        const ids = parsePositiveIds(req.body?.ids);
        if (ids.length === 0) {
            return res
                .status(400)
                .json({ success: false, message: "ids must be a non-empty array" });
        }
        const result = await executeBulkDeleteIds(ids);
        if (result.status !== 200) {
            return res.status(result.status).json({ success: false, message: result.message });
        }
        return res.json({ success: true, affected: result.affected });
    }
    catch (error) {
        return next(error);
    }
});
// POST /api/admin/languages/bulk-action
router.post("/bulk-action", requireSuperAdmin, async (req, res, next) => {
    try {
        await ensureLanguagesTableAndDefaults();
        const ids = parsePositiveIds(req.body?.ids);
        const action = normalizeText(req.body?.action).toLowerCase();
        if (ids.length === 0) {
            return res
                .status(400)
                .json({ success: false, message: "ids must be a non-empty array" });
        }
        if (!["publish", "unpublish", "delete"].includes(action)) {
            return res.status(400).json({
                success: false,
                message: "action must be one of: publish, unpublish, delete",
            });
        }
        if (action === "delete") {
            const result = await executeBulkDeleteIds(ids);
            if (result.status !== 200) {
                return res.status(result.status).json({ success: false, message: result.message });
            }
            return res.json({ success: true, action, affected: result.affected });
        }
        const placeholders = ids.map(() => "?").join(", ");
        if (action === "unpublish") {
            const stats = await getLanguagesStats();
            const targetRows = (await sequelize.query(`SELECT id, published, isDefault FROM languages WHERE id IN (${placeholders})`, { type: QueryTypes.SELECT, replacements: ids }));
            if (targetRows.some((r) => Number(r.isDefault) === 1)) {
                return res.status(409).json({
                    success: false,
                    message: "Cannot unpublish the default language. Set another language as default first.",
                });
            }
            const unpublishingCount = targetRows.filter((r) => Number(r.published) === 1).length;
            if (stats.totalPublished - unpublishingCount <= 0) {
                return res.status(409).json({
                    success: false,
                    message: "Cannot unpublish all active languages. At least one language must remain published.",
                });
            }
        }
        const nextPublished = action === "publish" ? 1 : 0;
        const [_rows, meta] = await sequelize.query(`UPDATE languages SET published = ?, updatedAt = NOW() WHERE id IN (${placeholders})`, { replacements: [nextPublished, ...ids] });
        return res.json({
            success: true,
            action,
            affected: Number(meta?.affectedRows || 0),
        });
    }
    catch (error) {
        return next(error);
    }
});
export default router;
