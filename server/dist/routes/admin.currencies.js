import { Router } from "express";
import { QueryTypes } from "sequelize";
import { sequelize } from "../models/index.js";
import { requireSuperAdmin } from "../middleware/requireRole.js";
const router = Router();
const DEFAULT_CURRENCIES = [
    {
        name: "Indonesian Rupiah",
        code: "IDR",
        symbol: "Rp",
        exchangeRate: "1",
        published: true,
        isDefault: true,
        decimalPlaces: 0,
        symbolPosition: "left",
    },
    {
        name: "US Dollar",
        code: "USD",
        symbol: "$",
        exchangeRate: "0.000062",
        published: true,
        decimalPlaces: 2,
        symbolPosition: "left",
    },
    {
        name: "Euro",
        code: "EUR",
        symbol: "€",
        exchangeRate: "0.000057",
        published: true,
        decimalPlaces: 2,
        symbolPosition: "left",
    },
    {
        name: "British Pound",
        code: "GBP",
        symbol: "£",
        exchangeRate: "0.000049",
        published: true,
        decimalPlaces: 2,
        symbolPosition: "left",
    },
    {
        name: "Singapore Dollar",
        code: "SGD",
        symbol: "S$",
        exchangeRate: "0.000084",
        published: true,
        decimalPlaces: 2,
        symbolPosition: "left",
    },
];
const hasOwn = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);
const normalizeText = (value) => String(value ?? "").trim();
const normalizeCode = (value) => normalizeText(value).toUpperCase();
const normalizeSymbol = (value) => normalizeText(value);
const normalizeSymbolPosition = (value) => String(value ?? "").trim().toLowerCase() === "right" ? "right" : "left";
const normalizeDecimalPlaces = (value, fallback = 2) => {
    const num = Number(value);
    if (!Number.isInteger(num) || num < 0 || num > 4)
        return fallback;
    return num;
};
const parsePositiveExchangeRate = (value) => {
    const text = normalizeText(value);
    if (!text)
        return null;
    const parsed = Number(text);
    if (!Number.isFinite(parsed) || parsed <= 0)
        return null;
    return parsed.toFixed(6).replace(/\.?0+$/, "");
};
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
const mapCurrencyRow = (row) => ({
    id: Number(row.id),
    name: String(row.name),
    code: String(row.code).toUpperCase(),
    symbol: String(row.symbol),
    exchangeRate: String(row.exchangeRate ?? "1"),
    published: Boolean(Number(row.published)),
    isDefault: Boolean(Number(row.isDefault ?? 0)),
    decimalPlaces: normalizeDecimalPlaces(row.decimalPlaces, String(row.code).toUpperCase() === "IDR" ? 0 : 2),
    symbolPosition: normalizeSymbolPosition(row.symbolPosition),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
});
const isDuplicateKeyError = (error) => {
    const code = error?.original?.code || error?.parent?.code || error?.code;
    return code === "ER_DUP_ENTRY";
};
const ensureCurrencyColumn = async (columnName, definitionSql) => {
    const cols = (await sequelize.query(`SHOW COLUMNS FROM currencies LIKE :columnName`, { type: QueryTypes.SELECT, replacements: { columnName } }));
    if (cols.length === 0) {
        await sequelize.query(`ALTER TABLE currencies ADD COLUMN ${columnName} ${definitionSql}`);
    }
};
export const ensureCurrenciesTableAndDefaults = async () => {
    await sequelize.query(`
    CREATE TABLE IF NOT EXISTS currencies (
      id INT UNSIGNED NOT NULL AUTO_INCREMENT,
      name VARCHAR(120) NOT NULL,
      code VARCHAR(16) NOT NULL,
      symbol VARCHAR(16) NOT NULL,
      exchange_rate DECIMAL(18, 6) NOT NULL DEFAULT 1,
      published TINYINT(1) NOT NULL DEFAULT 1,
      isDefault TINYINT(1) NOT NULL DEFAULT 0,
      decimalPlaces INT UNSIGNED NOT NULL DEFAULT 2,
      symbolPosition VARCHAR(16) NOT NULL DEFAULT 'left',
      createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      UNIQUE KEY uq_currencies_code (code)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
    await ensureCurrencyColumn("isDefault", "TINYINT(1) NOT NULL DEFAULT 0");
    await ensureCurrencyColumn("decimalPlaces", "INT UNSIGNED NOT NULL DEFAULT 2");
    await ensureCurrencyColumn("symbolPosition", "VARCHAR(16) NOT NULL DEFAULT 'left'");
    const countRows = (await sequelize.query("SELECT COUNT(*) AS total FROM currencies", { type: QueryTypes.SELECT }));
    const total = Number(countRows[0]?.total || 0);
    if (total === 0) {
        for (const currency of DEFAULT_CURRENCIES) {
            await sequelize.query(`
          INSERT INTO currencies (name, code, symbol, exchange_rate, published, isDefault, decimalPlaces, symbolPosition, createdAt, updatedAt)
          VALUES (:name, :code, :symbol, :exchangeRate, :published, :isDefault, :decimalPlaces, :symbolPosition, NOW(), NOW())
        `, {
                replacements: {
                    name: currency.name,
                    code: currency.code,
                    symbol: currency.symbol,
                    exchangeRate: currency.exchangeRate,
                    published: currency.published ? 1 : 0,
                    isDefault: currency.isDefault ? 1 : 0,
                    decimalPlaces: currency.decimalPlaces,
                    symbolPosition: currency.symbolPosition,
                },
            });
        }
        return;
    }
    const defaultCheck = (await sequelize.query("SELECT id FROM currencies WHERE isDefault = 1 LIMIT 1", { type: QueryTypes.SELECT }));
    if (defaultCheck.length === 0) {
        await sequelize.query(`
      UPDATE currencies
      SET isDefault = 1, published = 1, exchange_rate = 1,
          decimalPlaces = CASE WHEN UPPER(code) = 'IDR' THEN 0 ELSE decimalPlaces END
      WHERE id = (
        SELECT id FROM (
          SELECT id FROM currencies
          ORDER BY CASE WHEN UPPER(code) = 'IDR' THEN 0 WHEN published = 1 THEN 1 ELSE 2 END, id ASC
          LIMIT 1
        ) AS fallback_curr
      )
    `);
    }
};
const getCurrencyById = async (id) => {
    const rows = (await sequelize.query(`
      SELECT id, name, code, symbol, exchange_rate AS exchangeRate, published, isDefault, decimalPlaces, symbolPosition, createdAt, updatedAt
      FROM currencies
      WHERE id = :id
      LIMIT 1
    `, { type: QueryTypes.SELECT, replacements: { id } }));
    return rows[0] ? mapCurrencyRow(rows[0]) : null;
};
const getCurrenciesStats = async () => {
    const rows = (await sequelize.query(`
      SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN published = 1 THEN 1 ELSE 0 END) AS totalPublished
      FROM currencies
    `, { type: QueryTypes.SELECT }));
    return {
        total: Number(rows[0]?.total || 0),
        totalPublished: Number(rows[0]?.totalPublished || 0),
    };
};
// GET /api/admin/currencies
router.get("/", async (req, res, next) => {
    try {
        await ensureCurrenciesTableAndDefaults();
        const search = normalizeText(req.query?.search);
        let sql = `
      SELECT id, name, code, symbol, exchange_rate AS exchangeRate, published, isDefault, decimalPlaces, symbolPosition, createdAt, updatedAt
      FROM currencies
    `;
        const replacements = {};
        if (search) {
            sql += `
        WHERE name LIKE :search
          OR code LIKE :search
          OR symbol LIKE :search
      `;
            replacements.search = `%${search}%`;
        }
        sql += " ORDER BY isDefault DESC, name ASC, id ASC";
        const rows = (await sequelize.query(sql, {
            type: QueryTypes.SELECT,
            replacements,
        }));
        return res.json({ success: true, data: rows.map(mapCurrencyRow) });
    }
    catch (error) {
        return next(error);
    }
});
// POST /api/admin/currencies
router.post("/", requireSuperAdmin, async (req, res, next) => {
    try {
        await ensureCurrenciesTableAndDefaults();
        const name = normalizeText(req.body?.name);
        const code = normalizeCode(req.body?.code);
        const symbol = normalizeSymbol(req.body?.symbol);
        const isDefault = toBoolean(req.body?.isDefault, false);
        const published = isDefault ? true : toBoolean(req.body?.published, true);
        const decimalPlaces = normalizeDecimalPlaces(req.body?.decimalPlaces, code === "IDR" ? 0 : 2);
        const symbolPosition = normalizeSymbolPosition(req.body?.symbolPosition);
        const parsedRate = req.body?.exchangeRate === undefined || req.body?.exchangeRate === ""
            ? "1"
            : parsePositiveExchangeRate(req.body?.exchangeRate);
        if (!name) {
            return res.status(400).json({ success: false, message: "Name is required" });
        }
        if (!code) {
            return res.status(400).json({ success: false, message: "Code is required" });
        }
        if (!symbol) {
            return res.status(400).json({ success: false, message: "Symbol is required" });
        }
        if (!parsedRate) {
            return res.status(400).json({
                success: false,
                message: "Exchange rate must be a positive number greater than 0",
            });
        }
        const finalExchangeRate = isDefault ? "1" : parsedRate;
        try {
            if (isDefault) {
                await sequelize.query("UPDATE currencies SET isDefault = 0");
            }
            await sequelize.query(`
          INSERT INTO currencies (name, code, symbol, exchange_rate, published, isDefault, decimalPlaces, symbolPosition, createdAt, updatedAt)
          VALUES (:name, :code, :symbol, :exchangeRate, :published, :isDefault, :decimalPlaces, :symbolPosition, NOW(), NOW())
        `, {
                replacements: {
                    name,
                    code,
                    symbol,
                    exchangeRate: finalExchangeRate,
                    published: published ? 1 : 0,
                    isDefault: isDefault ? 1 : 0,
                    decimalPlaces,
                    symbolPosition,
                },
            });
            const createdRows = (await sequelize.query(`
          SELECT id, name, code, symbol, exchange_rate AS exchangeRate, published, isDefault, decimalPlaces, symbolPosition, createdAt, updatedAt
          FROM currencies
          WHERE code = :code
          ORDER BY id DESC
          LIMIT 1
        `, { type: QueryTypes.SELECT, replacements: { code } }));
            const created = createdRows[0] ? mapCurrencyRow(createdRows[0]) : null;
            return res.status(201).json({ success: true, data: created });
        }
        catch (error) {
            if (isDuplicateKeyError(error)) {
                return res.status(409).json({
                    success: false,
                    message: "Currency with this code already exists",
                });
            }
            throw error;
        }
    }
    catch (error) {
        return next(error);
    }
});
// PUT /api/admin/currencies/:id
router.put("/:id", requireSuperAdmin, async (req, res, next) => {
    try {
        await ensureCurrenciesTableAndDefaults();
        const id = Number(req.params.id);
        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({ success: false, message: "Invalid id" });
        }
        const existing = await getCurrencyById(id);
        if (!existing) {
            return res.status(404).json({ success: false, message: "Currency not found" });
        }
        const body = req.body || {};
        const hasName = hasOwn(body, "name");
        const hasCode = hasOwn(body, "code");
        const hasSymbol = hasOwn(body, "symbol");
        const hasExchangeRate = hasOwn(body, "exchangeRate");
        const hasPublished = hasOwn(body, "published");
        const hasIsDefault = hasOwn(body, "isDefault");
        const hasDecimalPlaces = hasOwn(body, "decimalPlaces");
        const hasSymbolPosition = hasOwn(body, "symbolPosition");
        if (!hasName &&
            !hasCode &&
            !hasSymbol &&
            !hasExchangeRate &&
            !hasPublished &&
            !hasIsDefault &&
            !hasDecimalPlaces &&
            !hasSymbolPosition) {
            return res
                .status(400)
                .json({ success: false, message: "No fields to update" });
        }
        const nextName = hasName ? normalizeText(body.name) : existing.name;
        const nextCode = hasCode ? normalizeCode(body.code) : existing.code;
        const nextSymbol = hasSymbol ? normalizeSymbol(body.symbol) : existing.symbol;
        const nextIsDefault = hasIsDefault
            ? toBoolean(body.isDefault, existing.isDefault)
            : existing.isDefault;
        const nextDecimalPlaces = hasDecimalPlaces
            ? normalizeDecimalPlaces(body.decimalPlaces, existing.decimalPlaces)
            : existing.decimalPlaces;
        const nextSymbolPosition = hasSymbolPosition
            ? normalizeSymbolPosition(body.symbolPosition)
            : existing.symbolPosition;
        if (existing.isDefault && hasIsDefault && !nextIsDefault) {
            return res.status(409).json({
                success: false,
                message: "Cannot unset base/default currency directly. Set another currency as default instead.",
            });
        }
        const requestedPublished = hasPublished
            ? toBoolean(body.published, existing.published)
            : existing.published;
        if (nextIsDefault && !requestedPublished) {
            return res.status(409).json({
                success: false,
                message: "Cannot unpublish the base/default currency. Set another currency as default first.",
            });
        }
        const nextPublished = nextIsDefault ? true : requestedPublished;
        let nextExchangeRate = existing.exchangeRate;
        if (hasExchangeRate) {
            const parsed = parsePositiveExchangeRate(body.exchangeRate);
            if (!parsed) {
                return res.status(400).json({
                    success: false,
                    message: "Exchange rate must be a positive number greater than 0",
                });
            }
            nextExchangeRate = parsed;
        }
        if (nextIsDefault) {
            nextExchangeRate = "1";
        }
        if (!nextName) {
            return res.status(400).json({ success: false, message: "Name is required" });
        }
        if (!nextCode) {
            return res.status(400).json({ success: false, message: "Code is required" });
        }
        if (!nextSymbol) {
            return res.status(400).json({ success: false, message: "Symbol is required" });
        }
        if (existing.published && !nextPublished) {
            const stats = await getCurrenciesStats();
            if (stats.totalPublished <= 1) {
                return res.status(409).json({
                    success: false,
                    message: "Cannot unpublish the last active currency. At least one currency must remain published.",
                });
            }
        }
        try {
            if (nextIsDefault && !existing.isDefault) {
                await sequelize.query("UPDATE currencies SET isDefault = 0 WHERE id != :id", {
                    replacements: { id },
                });
            }
            await sequelize.query(`
          UPDATE currencies
          SET
            name = :name,
            code = :code,
            symbol = :symbol,
            exchange_rate = :exchangeRate,
            published = :published,
            isDefault = :isDefault,
            decimalPlaces = :decimalPlaces,
            symbolPosition = :symbolPosition,
            updatedAt = NOW()
          WHERE id = :id
        `, {
                replacements: {
                    id,
                    name: nextName,
                    code: nextCode,
                    symbol: nextSymbol,
                    exchangeRate: nextExchangeRate,
                    published: nextPublished ? 1 : 0,
                    isDefault: nextIsDefault ? 1 : 0,
                    decimalPlaces: nextDecimalPlaces,
                    symbolPosition: nextSymbolPosition,
                },
            });
        }
        catch (error) {
            if (isDuplicateKeyError(error)) {
                return res.status(409).json({
                    success: false,
                    message: "Currency with this code already exists",
                });
            }
            throw error;
        }
        const updated = await getCurrencyById(id);
        return res.json({ success: true, data: updated });
    }
    catch (error) {
        return next(error);
    }
});
// DELETE /api/admin/currencies/:id
router.delete("/:id", requireSuperAdmin, async (req, res, next) => {
    try {
        await ensureCurrenciesTableAndDefaults();
        const id = Number(req.params.id);
        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({ success: false, message: "Invalid id" });
        }
        const existing = await getCurrencyById(id);
        if (!existing) {
            return res.status(404).json({ success: false, message: "Currency not found" });
        }
        if (existing.isDefault) {
            return res.status(409).json({
                success: false,
                message: "Cannot delete the base/default currency. Set another currency as default first.",
            });
        }
        const stats = await getCurrenciesStats();
        if (stats.total <= 1) {
            return res.status(409).json({
                success: false,
                message: "Cannot delete the last remaining currency. At least one currency must exist.",
            });
        }
        if (existing.published && stats.totalPublished <= 1) {
            return res.status(409).json({
                success: false,
                message: "Cannot delete the last active currency. At least one currency must remain published.",
            });
        }
        const [_rows, meta] = await sequelize.query("DELETE FROM currencies WHERE id = :id", { replacements: { id } });
        const affected = Number(meta?.affectedRows || 0);
        if (affected === 0) {
            return res.status(404).json({ success: false, message: "Currency not found" });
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
    const stats = await getCurrenciesStats();
    const targetRows = (await sequelize.query(`SELECT id, published, isDefault FROM currencies WHERE id IN (${placeholders})`, { type: QueryTypes.SELECT, replacements: ids }));
    if (targetRows.some((r) => Number(r.isDefault) === 1)) {
        return {
            status: 409,
            message: "Cannot delete the base/default currency. Set another currency as default first.",
        };
    }
    if (targetRows.length >= stats.total) {
        return {
            status: 409,
            message: "Cannot delete all remaining currencies. At least one currency must exist.",
        };
    }
    const publishedDeletingCount = targetRows.filter((r) => Number(r.published) === 1).length;
    if (stats.totalPublished - publishedDeletingCount <= 0) {
        return {
            status: 409,
            message: "Cannot delete all active currencies. At least one published currency must remain active.",
        };
    }
    const [_rows, meta] = await sequelize.query(`DELETE FROM currencies WHERE id IN (${placeholders})`, { replacements: ids });
    return { status: 200, deleted: Number(meta?.affectedRows || 0) };
};
// POST /api/admin/currencies/bulk-delete
router.post("/bulk-delete", requireSuperAdmin, async (req, res, next) => {
    try {
        await ensureCurrenciesTableAndDefaults();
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
        return res.json({ success: true, deleted: result.deleted });
    }
    catch (error) {
        return next(error);
    }
});
// POST /api/admin/currencies/bulk-action
router.post("/bulk-action", requireSuperAdmin, async (req, res, next) => {
    try {
        await ensureCurrenciesTableAndDefaults();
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
            return res.json({ success: true, action, affected: result.deleted });
        }
        const placeholders = ids.map(() => "?").join(", ");
        if (action === "unpublish") {
            const stats = await getCurrenciesStats();
            const targetRows = (await sequelize.query(`SELECT id, published, isDefault FROM currencies WHERE id IN (${placeholders})`, { type: QueryTypes.SELECT, replacements: ids }));
            if (targetRows.some((r) => Number(r.isDefault) === 1)) {
                return res.status(409).json({
                    success: false,
                    message: "Cannot unpublish the base/default currency. Set another currency as default first.",
                });
            }
            const unpublishingCount = targetRows.filter((r) => Number(r.published) === 1).length;
            if (stats.totalPublished - unpublishingCount <= 0) {
                return res.status(409).json({
                    success: false,
                    message: "Cannot unpublish all active currencies. At least one currency must remain published.",
                });
            }
        }
        const nextPublished = action === "publish" ? 1 : 0;
        const [_rows, meta] = await sequelize.query(`UPDATE currencies SET published = ?, updatedAt = NOW() WHERE id IN (${placeholders})`, { replacements: [nextPublished, ...ids] });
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
