import { Router } from "express";
import { Op, QueryTypes } from "sequelize";
import { z } from "zod";
import multer from "multer";
import { requireAdmin, requireStaffOrAdmin } from "../middleware/requireRole.js";
import { Product } from "../models/Product.js";
import { CartItem, Category, OrderItem, ProductCategory, ProductReview, Store, SuborderItem, sequelize, } from "../models/index.js";
import { buildProductVisibilitySnapshot } from "../services/productVisibility.js";
import { buildPublicStoreOperationalReadiness } from "../services/sharedContracts/publicStoreIdentity.js";
import { STORE_PAYMENT_PROFILE_BASE_ATTRIBUTES } from "../services/sharedContracts/storePaymentProfileCompat.js";
import { logProductActivity, PRODUCT_ACTIVITY_LOG_ACTIONS, } from "../services/productActivityLog.service.js";
import { buildProductAttributeOwnershipWarnings, logProductAttributeOwnershipWarnings, } from "../services/productAttributeOwnershipWarnings.js";
import { assertSellerVariationRuntimeValid as assertAdminVariationRuntimeValid, } from "../services/attributeVariationRuntimeValidation.js";
import { getProductTypeMetadata, mergeProductTypeMetadataIntoSeo, normalizeProductType, } from "../services/productTypeMetadata.js";
const router = Router();
router.use(requireStaffOrAdmin);
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });
const asSingle = (v) => (Array.isArray(v) ? v[0] : v);
const slugify = (value) => value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)+/g, "");
const parseId = (value) => {
    const n = Number(value);
    return Number.isInteger(n) && n > 0 ? n : null;
};
const parseOptionalPositiveId = (value) => {
    if (value === null || typeof value === "undefined" || value === "")
        return null;
    const parsed = Number(value);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
};
const normalizePositiveIdList = (value) => {
    const input = Array.isArray(value)
        ? value
        : typeof value === "string"
            ? value.split(",")
            : typeof value === "number"
                ? [value]
                : [];
    return Array.from(new Set(input
        .map((entry) => parseOptionalPositiveId(entry))
        .filter((entry) => entry !== null)));
};
const normalizeCategoryIdsInput = (value) => {
    if (!Array.isArray(value))
        return undefined;
    return Array.from(new Set(value.map((entry) => parseOptionalPositiveId(entry)).filter((entry) => entry !== null)));
};
const normalizeUploadsUrl = (value) => {
    const normalized = typeof value === "string" ? value.trim() : "";
    if (!normalized)
        return null;
    if (normalized === "[]" ||
        normalized === "[" ||
        normalized === "]" ||
        normalized === "{}" ||
        normalized === "null" ||
        normalized === "undefined") {
        return null;
    }
    if (normalized.startsWith("[") || normalized.startsWith("{")) {
        try {
            const parsed = JSON.parse(normalized);
            if (Array.isArray(parsed)) {
                return normalizeUploadsUrl(parsed[0]);
            }
            if (parsed && typeof parsed === "object") {
                return (normalizeUploadsUrl(parsed.url) ||
                    normalizeUploadsUrl(parsed.path) ||
                    normalizeUploadsUrl(parsed.src));
            }
        }
        catch {
            return null;
        }
    }
    if (/^https?:\/\//i.test(normalized))
        return normalized;
    if (normalized.startsWith("/uploads/"))
        return normalized;
    if (normalized.startsWith("/"))
        return normalized;
    return `/uploads/${normalized}`;
};
const normalizeImagePathList = (value) => {
    if (Array.isArray(value)) {
        return Array.from(new Set(value.map((entry) => normalizeUploadsUrl(entry)).filter(Boolean)));
    }
    const normalized = typeof value === "string" ? value.trim() : "";
    if (!normalized)
        return [];
    if (normalized.startsWith("[")) {
        try {
            const parsed = JSON.parse(normalized);
            if (Array.isArray(parsed)) {
                return Array.from(new Set(parsed.map((entry) => normalizeUploadsUrl(entry)).filter(Boolean)));
            }
        }
        catch {
            return [];
        }
    }
    const single = normalizeUploadsUrl(normalized);
    return single ? [single] : [];
};
const isMalformedLiteral = (value) => {
    const normalized = value.trim();
    return (normalized === "[]" ||
        normalized === "[" ||
        normalized === "]" ||
        normalized === "{}" ||
        normalized === "null" ||
        normalized === "undefined");
};
const tryParseJson = (value) => {
    try {
        return { ok: true, value: JSON.parse(value) };
    }
    catch {
        return { ok: false, value: null };
    }
};
const normalizeAdminJsonValue = (value) => {
    if (value === null || typeof value === "undefined")
        return null;
    if (typeof value === "string") {
        const normalized = value.trim();
        if (!normalized || isMalformedLiteral(normalized))
            return null;
        const parsed = tryParseJson(normalized);
        return parsed.ok ? parsed.value : normalized;
    }
    return value;
};
const createEmptyAdminProductSeo = () => ({
    metaTitle: "",
    metaDescription: "",
    keywords: [],
    ogImageUrl: "",
});
const isValidAdminProductSeoOgImageUrl = (value) => /^https?:\/\//i.test(value) || value.startsWith("/");
export const sanitizeAdminProductSeo = (value) => {
    const normalizedValue = normalizeAdminJsonValue(value);
    if (normalizedValue === null || typeof normalizedValue === "undefined")
        return null;
    if (!normalizedValue || typeof normalizedValue !== "object" || Array.isArray(normalizedValue)) {
        throw createCategoryContractError("seo must be an object or null.");
    }
    const raw = normalizedValue;
    const metaTitle = String(raw.metaTitle ?? "").trim();
    const metaDescription = String(raw.metaDescription ?? "").trim();
    const ogImageUrl = String(raw.ogImageUrl ?? "").trim();
    const keywordsRaw = raw.keywords;
    if (metaTitle.length > 255) {
        throw createCategoryContractError("seo.metaTitle must be 255 characters or fewer.");
    }
    if (metaDescription.length > 1000) {
        throw createCategoryContractError("seo.metaDescription must be 1000 characters or fewer.");
    }
    if (ogImageUrl.length > 2048) {
        throw createCategoryContractError("seo.ogImageUrl must be 2048 characters or fewer.");
    }
    if (ogImageUrl && !isValidAdminProductSeoOgImageUrl(ogImageUrl)) {
        throw createCategoryContractError("seo.ogImageUrl must be an absolute http(s) URL or a local path starting with /.");
    }
    if (typeof keywordsRaw !== "undefined" && !Array.isArray(keywordsRaw)) {
        throw createCategoryContractError("seo.keywords must be an array of strings.");
    }
    const keywords = [];
    const seenKeywords = new Set();
    for (const entry of Array.isArray(keywordsRaw) ? keywordsRaw : []) {
        if (typeof entry !== "string") {
            throw createCategoryContractError("seo.keywords must contain only strings.");
        }
        const keyword = entry.trim();
        if (!keyword)
            continue;
        if (keyword.length > 100) {
            throw createCategoryContractError("seo.keywords entries must be 100 characters or fewer.");
        }
        const dedupeKey = keyword.toLowerCase();
        if (seenKeywords.has(dedupeKey))
            continue;
        seenKeywords.add(dedupeKey);
        keywords.push(keyword);
    }
    if (keywords.length > 30) {
        throw createCategoryContractError("seo.keywords must contain 30 entries or fewer.");
    }
    if (!metaTitle && !metaDescription && keywords.length === 0 && !ogImageUrl) {
        return null;
    }
    return {
        metaTitle,
        metaDescription,
        keywords,
        ogImageUrl,
    };
};
export const normalizeAdminProductSeoResponse = (value) => {
    const normalizedValue = normalizeAdminJsonValue(value);
    if (!normalizedValue || typeof normalizedValue !== "object" || Array.isArray(normalizedValue)) {
        return createEmptyAdminProductSeo();
    }
    const raw = normalizedValue;
    const metaTitle = String(raw.metaTitle ?? "").trim();
    const metaDescription = String(raw.metaDescription ?? "").trim();
    const ogImageUrlRaw = String(raw.ogImageUrl ?? "").trim();
    const ogImageUrl = isValidAdminProductSeoOgImageUrl(ogImageUrlRaw) ? ogImageUrlRaw : "";
    const keywords = [];
    const seenKeywords = new Set();
    for (const entry of Array.isArray(raw.keywords) ? raw.keywords : []) {
        if (typeof entry !== "string")
            continue;
        const keyword = entry.trim();
        if (!keyword)
            continue;
        const dedupeKey = keyword.toLowerCase();
        if (seenKeywords.has(dedupeKey))
            continue;
        seenKeywords.add(dedupeKey);
        keywords.push(keyword);
    }
    return {
        metaTitle,
        metaDescription,
        keywords,
        ogImageUrl,
    };
};
export const mergeAdminProductSeoInput = (existingSeo, seoPatch) => {
    if (seoPatch === null)
        return null;
    if (!seoPatch || typeof seoPatch !== "object" || Array.isArray(seoPatch))
        return seoPatch;
    return {
        ...normalizeAdminProductSeoResponse(existingSeo),
        ...seoPatch,
    };
};
const normalizeAdminProductTags = (value) => {
    const result = [];
    const seen = new Set();
    const pushTag = (candidate) => {
        const normalized = String(candidate ?? "").trim();
        if (!normalized || isMalformedLiteral(normalized))
            return;
        const dedupeKey = normalized.toLowerCase();
        if (seen.has(dedupeKey))
            return;
        seen.add(dedupeKey);
        result.push(normalized);
    };
    const consume = (entry, depth = 0) => {
        if (entry === null || typeof entry === "undefined" || depth > 4)
            return;
        if (Array.isArray(entry)) {
            entry.forEach((item) => consume(item, depth + 1));
            return;
        }
        if (typeof entry === "string") {
            let normalized = entry.trim();
            if (!normalized || isMalformedLiteral(normalized))
                return;
            const parsed = tryParseJson(normalized);
            if (parsed.ok) {
                consume(parsed.value, depth + 1);
                return;
            }
            const unescaped = normalized
                .replace(/\\"/g, '"')
                .replace(/\\'/g, "'")
                .replace(/\\\\/g, "\\")
                .trim();
            if (unescaped && unescaped !== normalized) {
                const reparsed = tryParseJson(unescaped);
                if (reparsed.ok) {
                    consume(reparsed.value, depth + 1);
                    return;
                }
                normalized = unescaped;
            }
            if ((normalized.startsWith('"') && normalized.endsWith('"')) ||
                (normalized.startsWith("'") && normalized.endsWith("'"))) {
                const stripped = normalized.slice(1, -1).trim();
                if (stripped && stripped !== normalized) {
                    consume(stripped, depth + 1);
                    return;
                }
            }
            if (normalized.includes(",")) {
                normalized
                    .split(",")
                    .map((part) => part.trim())
                    .filter(Boolean)
                    .forEach((part) => consume(part, depth + 1));
                return;
            }
            pushTag(normalized);
            return;
        }
        if (typeof entry === "object") {
            const record = entry;
            const unitValue = record.unit ?? record.Unit;
            if (unitValue !== null && typeof unitValue !== "undefined") {
                consume(unitValue, depth + 1);
            }
            Object.entries(record).forEach(([key, item]) => {
                if (key === "unit" || key === "Unit")
                    return;
                if (/^(source|seed|__)/i.test(key))
                    return;
                consume(item, depth + 1);
            });
            return;
        }
        pushTag(entry);
    };
    consume(value);
    return result;
};
const extractAdminProductUnit = (value) => {
    const consume = (entry, depth = 0) => {
        if (entry === null || typeof entry === "undefined" || depth > 4)
            return null;
        if (Array.isArray(entry)) {
            for (const item of entry) {
                const resolved = consume(item, depth + 1);
                if (resolved)
                    return resolved;
            }
            return null;
        }
        if (typeof entry === "string") {
            const normalized = entry.trim();
            if (!normalized || isMalformedLiteral(normalized))
                return null;
            const parsed = tryParseJson(normalized);
            if (parsed.ok)
                return consume(parsed.value, depth + 1);
            const unescaped = normalized
                .replace(/\\"/g, '"')
                .replace(/\\'/g, "'")
                .replace(/\\\\/g, "\\")
                .trim();
            if (unescaped && unescaped !== normalized) {
                const reparsed = tryParseJson(unescaped);
                if (reparsed.ok)
                    return consume(reparsed.value, depth + 1);
            }
            return null;
        }
        if (typeof entry === "object") {
            const record = entry;
            const directUnit = record.unit ?? record.Unit;
            if (directUnit !== null && typeof directUnit !== "undefined") {
                const normalized = String(directUnit).trim();
                return normalized && !isMalformedLiteral(normalized) ? normalized : null;
            }
        }
        return null;
    };
    return consume(value);
};
const toNumber = (value, fallback = 0) => {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : fallback;
};
const asOptionalString = (value) => {
    if (value === null || typeof value === "undefined")
        return null;
    const normalized = String(value).trim();
    return normalized ? normalized : null;
};
const toBooleanOrUndefined = (value) => {
    if (typeof value === "boolean")
        return value;
    if (value === 1 || value === "1")
        return true;
    if (value === 0 || value === "0")
        return false;
    if (typeof value === "string") {
        const normalized = value.trim().toLowerCase();
        if (normalized === "true")
            return true;
        if (normalized === "false")
            return false;
    }
    return undefined;
};
const normalizeSellerSubmissionStatus = (value) => {
    const normalized = String(value || "").trim().toLowerCase();
    if (normalized === "submitted")
        return "submitted";
    if (normalized === "needs_revision")
        return "needs_revision";
    return "none";
};
const normalizeAdminSellerSubmissionFilter = (value) => {
    const normalized = String(value || "").trim().toLowerCase();
    if (normalized === "submitted")
        return "submitted";
    if (normalized === "needs_revision")
        return "needs_revision";
    if (normalized === "review_queue")
        return "review_queue";
    return null;
};
const normalizeAdminInventoryFilter = (value) => {
    const normalized = String(value || "").trim().toLowerCase();
    if (normalized === "selling")
        return "selling";
    if (normalized === "out_of_stock")
        return "out_of_stock";
    return null;
};
const normalizeAdminProductSort = (value) => {
    const normalized = String(value || "").trim().toLowerCase();
    if (normalized === "price_asc")
        return "price_asc";
    if (normalized === "price_desc")
        return "price_desc";
    if (normalized === "date_updated")
        return "date_updated";
    return "date_added";
};
const normalizeAdminVariationCompareKey = (value) => String(value ?? "")
    .trim()
    .toLowerCase();
const normalizeAdminVariationAttributeKey = (value, attributeId) => {
    const normalized = String(value || "")
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)+/g, "");
    return normalized || `attribute-${attributeId}`;
};
const buildAdminVariationCombination = (selections) => selections.map((entry) => entry.value).filter(Boolean).join(" / ");
const buildAdminVariationReadableCombination = (selections) => selections
    .map((entry) => {
    const attributeName = String(entry?.attributeName || "").trim();
    const value = String(entry?.value || "").trim();
    return attributeName && value ? `${attributeName}: ${value}` : "";
})
    .filter(Boolean)
    .join(" / ");
const buildAdminVariationCombinationKey = (selections) => selections
    .map((entry) => `${entry.attributeId}:${String(entry.valueId ?? entry.value).trim().toLowerCase()}`)
    .join("|");
const buildAdminVariationReadableCombinationKey = (selections) => selections
    .map((entry) => {
    const attributeKey = normalizeAdminVariationAttributeKey(entry.attributeName, entry.attributeId);
    const value = String(entry.value || "").trim();
    return attributeKey && value ? `${attributeKey}:${value}` : "";
})
    .filter(Boolean)
    .join("|");
const buildAdminSqlInClause = (values) => values.map(() => "?").join(", ");
const loadAdminVariationDomainSnapshot = async (attributeIds, referencedValueIds = []) => {
    if (!attributeIds.length) {
        return {
            attributeById: new Map(),
            valueById: new Map(),
            valuesByAttributeId: new Map(),
        };
    }
    const inClause = buildAdminSqlInClause(attributeIds);
    const normalizedReferencedValueIds = Array.from(new Set(referencedValueIds.map((id) => Number(id)).filter((id) => Number.isInteger(id) && id > 0)));
    const valueWhereClauses = [`attribute_id IN (${inClause})`];
    const valueReplacements = [...attributeIds];
    if (normalizedReferencedValueIds.length > 0) {
        valueWhereClauses.push(`id IN (${buildAdminSqlInClause(normalizedReferencedValueIds)})`);
        valueReplacements.push(...normalizedReferencedValueIds);
    }
    const [attributeRows, valueRows] = await Promise.all([
        sequelize.query(`
        SELECT id, name, display_name AS displayName
        FROM attributes
        WHERE id IN (${inClause})
      `, {
            replacements: attributeIds,
            type: QueryTypes.SELECT,
        }),
        sequelize.query(`
        SELECT id, attribute_id AS attributeId, value
        FROM attribute_values
        WHERE ${valueWhereClauses.join(" OR ")}
      `, {
            replacements: valueReplacements,
            type: QueryTypes.SELECT,
        }),
    ]);
    const attributeById = new Map();
    attributeRows.forEach((row) => {
        attributeById.set(Number(row.id), {
            id: Number(row.id),
            name: String(row.name || "").trim(),
            displayName: asOptionalString(row.displayName),
        });
    });
    const valueById = new Map();
    const valuesByAttributeId = new Map();
    valueRows.forEach((row) => {
        const normalizedRow = {
            id: Number(row.id),
            attributeId: Number(row.attributeId),
            value: String(row.value || "").trim(),
        };
        valueById.set(normalizedRow.id, normalizedRow);
        const current = valuesByAttributeId.get(normalizedRow.attributeId) || {
            byId: new Map(),
            byValue: new Map(),
        };
        current.byId.set(normalizedRow.id, normalizedRow);
        current.byValue.set(normalizeAdminVariationCompareKey(normalizedRow.value), normalizedRow);
        valuesByAttributeId.set(normalizedRow.attributeId, current);
    });
    return {
        attributeById,
        valueById,
        valuesByAttributeId,
    };
};
const resolveAdminVariationAttributeName = (row) => String(row.displayName || row.name || "").trim();
const resolveAdminVariationValueRow = (input) => {
    const candidateId = parseOptionalPositiveId(input.candidateId);
    const candidateValue = asOptionalString(input.candidateValue);
    const attributeValues = input.valuesByAttributeId.get(input.attributeId);
    if (candidateId) {
        const match = input.valueById.get(candidateId);
        if (!match) {
            throw createCategoryContractError(`${input.path} references unknown value id ${candidateId}.`);
        }
        if (Number(match.attributeId) !== Number(input.attributeId)) {
            throw createCategoryContractError(`${input.path} value id ${candidateId} does not belong to attribute ${input.attributeName}.`);
        }
        if (candidateValue &&
            normalizeAdminVariationCompareKey(candidateValue) !==
                normalizeAdminVariationCompareKey(match.value)) {
            throw createCategoryContractError(`${input.path} value "${candidateValue}" does not match value id ${candidateId}.`);
        }
        return match;
    }
    if (!candidateValue) {
        throw createCategoryContractError(`${input.path} requires a valid value id or value label.`);
    }
    const match = attributeValues?.byValue.get(normalizeAdminVariationCompareKey(candidateValue));
    if (!match) {
        throw createCategoryContractError(`${input.path} value "${candidateValue}" does not belong to attribute ${input.attributeName}.`);
    }
    return match;
};
const sanitizeAdminProductVariations = async (value) => {
    if (value === null || typeof value === "undefined")
        return null;
    if (!value || typeof value !== "object" || Array.isArray(value)) {
        throw createCategoryContractError("variations must be an object.");
    }
    const raw = value;
    const hasVariants = Boolean(raw.hasVariants);
    if (!hasVariants)
        return null;
    const selectedAttributesInput = Array.isArray(raw.selectedAttributes) ? raw.selectedAttributes : [];
    if (selectedAttributesInput.length === 0) {
        throw createCategoryContractError("variations.selectedAttributes must contain at least one attribute when hasVariants is true.");
    }
    const requestedAttributeIds = [];
    const seenSelectedAttributeIds = new Set();
    selectedAttributesInput.forEach((entry, index) => {
        const id = parseOptionalPositiveId(entry?.id);
        if (!id) {
            throw createCategoryContractError(`variations.selectedAttributes[${index}] has an invalid attribute id.`);
        }
        if (seenSelectedAttributeIds.has(id)) {
            throw createCategoryContractError(`variations.selectedAttributes contains duplicate attribute id ${id}.`);
        }
        seenSelectedAttributeIds.add(id);
        requestedAttributeIds.push(id);
    });
    const referencedValueIds = Array.from(new Set([
        ...(Array.isArray(raw.selectedAttributeValues) ? raw.selectedAttributeValues : []).flatMap((entry) => (Array.isArray(entry?.values) ? entry.values : [])
            .map((item) => parseOptionalPositiveId(item?.id))
            .filter((item) => item !== null)),
        ...(Array.isArray(raw.variants) ? raw.variants : []).flatMap((entry) => (Array.isArray(entry?.selections) ? entry.selections : [])
            .map((selection) => parseOptionalPositiveId(selection?.valueId))
            .filter((item) => item !== null)),
    ].map((id) => Number(id))));
    const { attributeById, valueById, valuesByAttributeId } = await loadAdminVariationDomainSnapshot(requestedAttributeIds, referencedValueIds);
    const missingAttributeIds = requestedAttributeIds.filter((id) => !attributeById.has(id));
    if (missingAttributeIds.length > 0) {
        throw createCategoryContractError(`variations.selectedAttributes references unknown attribute ids: ${missingAttributeIds.join(", ")}.`);
    }
    const selectedAttributes = requestedAttributeIds.map((id) => {
        const attribute = attributeById.get(id);
        return {
            id,
            name: resolveAdminVariationAttributeName(attribute),
        };
    });
    const selectedAttributeIds = new Set(selectedAttributes.map((entry) => entry.id));
    const selectedAttributeOrder = new Map(selectedAttributes.map((entry, index) => [entry.id, index]));
    const selectedAttributeValuesInput = Array.isArray(raw.selectedAttributeValues)
        ? raw.selectedAttributeValues
        : [];
    if (selectedAttributeValuesInput.length === 0) {
        throw createCategoryContractError("variations.selectedAttributeValues must contain at least one entry when hasVariants is true.");
    }
    const selectedAttributeValuesByAttributeId = new Map();
    selectedAttributeValuesInput.forEach((entry, index) => {
        const attributeId = parseOptionalPositiveId(entry?.attributeId);
        if (!attributeId || !selectedAttributeIds.has(attributeId)) {
            throw createCategoryContractError(`variations.selectedAttributeValues[${index}] references an invalid selected attribute.`);
        }
        if (selectedAttributeValuesByAttributeId.has(attributeId)) {
            throw createCategoryContractError(`variations.selectedAttributeValues contains duplicate entries for attribute id ${attributeId}.`);
        }
        const attributeName = selectedAttributes.find((item) => item.id === attributeId)?.name || `#${attributeId}`;
        const rawValues = Array.isArray(entry?.values) ? entry.values : [];
        if (rawValues.length === 0) {
            throw createCategoryContractError(`variations.selectedAttributeValues[${index}] must include at least one value.`);
        }
        const seenValueIds = new Set();
        const values = rawValues.map((item, valueIndex) => {
            const resolved = resolveAdminVariationValueRow({
                attributeId,
                attributeName,
                candidateId: item?.id,
                candidateValue: item?.value ?? item?.label,
                valueById,
                valuesByAttributeId,
                path: `variations.selectedAttributeValues[${index}].values[${valueIndex}]`,
            });
            if (seenValueIds.has(resolved.id)) {
                throw createCategoryContractError(`variations.selectedAttributeValues[${index}] contains duplicate value "${resolved.value}".`);
            }
            seenValueIds.add(resolved.id);
            return {
                id: resolved.id,
                label: resolved.value,
                value: resolved.value,
            };
        });
        selectedAttributeValuesByAttributeId.set(attributeId, {
            attributeId,
            values,
        });
    });
    const missingSelectedValueAttributes = selectedAttributes
        .map((entry) => entry.id)
        .filter((attributeId) => !selectedAttributeValuesByAttributeId.has(attributeId));
    if (missingSelectedValueAttributes.length > 0) {
        throw createCategoryContractError(`variations.selectedAttributeValues must include values for every selected attribute. Missing: ${missingSelectedValueAttributes.join(", ")}.`);
    }
    const selectedAttributeValues = selectedAttributes.map((attribute) => selectedAttributeValuesByAttributeId.get(attribute.id));
    const selectedValueIdsByAttributeId = new Map(selectedAttributeValues.map((entry) => [
        entry.attributeId,
        new Set(entry.values.map((value) => Number(value.id))),
    ]));
    const seenVariantKeys = new Set();
    const variantsInput = Array.isArray(raw.variants) ? raw.variants : [];
    if (variantsInput.length === 0) {
        throw createCategoryContractError("variations.variants must contain at least one variant when hasVariants is true.");
    }
    const variants = variantsInput
        .map((entry, index) => {
        if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
            throw createCategoryContractError(`variations.variants[${index}] must be an object.`);
        }
        const providedCombination = asOptionalString(entry.combination);
        const providedCombinationKey = asOptionalString(entry.combinationKey);
        if (!providedCombination || !providedCombinationKey) {
            throw createCategoryContractError(`variations.variants[${index}] requires combination and combinationKey.`);
        }
        const rawSelections = Array.isArray(entry.selections) ? entry.selections : [];
        if (rawSelections.length === 0) {
            throw createCategoryContractError(`variations.variants[${index}].selections must contain one value per selected attribute.`);
        }
        const selectionByAttributeId = new Map();
        rawSelections
            .map((selection, selectionIndex) => {
            const attributeId = parseOptionalPositiveId(selection?.attributeId);
            if (!attributeId || !selectedAttributeIds.has(attributeId)) {
                throw createCategoryContractError(`variations.variants[${index}].selections[${selectionIndex}] references an invalid selected attribute.`);
            }
            if (selectionByAttributeId.has(attributeId)) {
                throw createCategoryContractError(`variations.variants[${index}] contains duplicate selections for attribute id ${attributeId}.`);
            }
            const attributeName = selectedAttributes.find((item) => item.id === attributeId)?.name || `#${attributeId}`;
            const resolvedValue = resolveAdminVariationValueRow({
                attributeId,
                attributeName,
                candidateId: selection?.valueId,
                candidateValue: selection?.value,
                valueById,
                valuesByAttributeId,
                path: `variations.variants[${index}].selections[${selectionIndex}]`,
            });
            if (!selectedValueIdsByAttributeId.get(attributeId)?.has(resolvedValue.id)) {
                throw createCategoryContractError(`variations.variants[${index}].selections[${selectionIndex}] uses value "${resolvedValue.value}" outside the selected values for attribute ${attributeName}.`);
            }
            selectionByAttributeId.set(attributeId, {
                attributeId,
                attributeName,
                valueId: resolvedValue.id,
                value: resolvedValue.value,
            });
        })
            .filter(Boolean);
        if (selectionByAttributeId.size !== selectedAttributes.length) {
            throw createCategoryContractError(`variations.variants[${index}].selections must include exactly one value for each selected attribute.`);
        }
        const selections = selectedAttributes
            .slice()
            .sort((left, right) => (selectedAttributeOrder.get(left.id) ?? 0) - (selectedAttributeOrder.get(right.id) ?? 0))
            .map((attribute) => {
            const selection = selectionByAttributeId.get(attribute.id);
            if (!selection) {
                throw createCategoryContractError(`variations.variants[${index}].selections is missing attribute ${attribute.name}.`);
            }
            return selection;
        });
        const combination = buildAdminVariationCombination(selections);
        const readableCombination = buildAdminVariationReadableCombination(selections);
        const combinationKey = buildAdminVariationCombinationKey(selections);
        const readableCombinationKey = buildAdminVariationReadableCombinationKey(selections);
        if (providedCombination !== combination && providedCombination !== readableCombination) {
            throw createCategoryContractError(`variations.variants[${index}].combination does not match the selected attribute values.`);
        }
        if (providedCombinationKey !== combinationKey &&
            providedCombinationKey !== readableCombinationKey) {
            throw createCategoryContractError(`variations.variants[${index}].combinationKey does not match the selected attribute values.`);
        }
        if (seenVariantKeys.has(combinationKey)) {
            throw createCategoryContractError(`Duplicate variation combination "${combination}" is not allowed.`);
        }
        seenVariantKeys.add(combinationKey);
        const price = entry.price === null || typeof entry.price === "undefined" || entry.price === ""
            ? null
            : toNumber(entry.price, Number.NaN);
        if (price !== null && !Number.isFinite(price)) {
            throw createCategoryContractError(`variations.variants[${index}].price must be a valid number.`);
        }
        const salePrice = entry.salePrice === null || typeof entry.salePrice === "undefined" || entry.salePrice === ""
            ? null
            : toNumber(entry.salePrice, Number.NaN);
        if (salePrice !== null && !Number.isFinite(salePrice)) {
            throw createCategoryContractError(`variations.variants[${index}].salePrice must be a valid number.`);
        }
        if (price !== null && salePrice !== null && salePrice > price) {
            throw createCategoryContractError(`variations.variants[${index}].salePrice cannot be greater than price.`);
        }
        const quantity = entry.quantity === null || typeof entry.quantity === "undefined" || entry.quantity === ""
            ? entry.stock === null || typeof entry.stock === "undefined" || entry.stock === ""
                ? null
                : Math.round(toNumber(entry.stock, Number.NaN))
            : Math.round(toNumber(entry.quantity, Number.NaN));
        if (quantity !== null && (!Number.isFinite(quantity) || quantity < 0)) {
            throw createCategoryContractError(`variations.variants[${index}].quantity must be a valid non-negative integer.`);
        }
        const status = asOptionalString(entry.status)?.toLowerCase() === "inactive" ? "inactive" : "active";
        return {
            id: asOptionalString(entry.id) ?? `variant-${index + 1}`,
            combination: providedCombination,
            combinationKey: providedCombinationKey,
            selections,
            sku: asOptionalString(entry.sku),
            barcode: asOptionalString(entry.barcode),
            price,
            salePrice,
            quantity,
            status,
            image: normalizeUploadsUrl(entry.image),
        };
    })
        .filter(Boolean);
    return {
        hasVariants: true,
        selectedAttributes,
        selectedAttributeValues,
        variants,
    };
};
const csvEscape = (value) => {
    const text = String(value ?? "");
    if (!/[",\r\n]/.test(text))
        return text;
    return `"${text.replace(/"/g, '""')}"`;
};
const csvRow = (values) => values.map((value) => csvEscape(value)).join(",");
const resolveReferencedProductIds = async (productIds) => {
    if (!productIds.length)
        return [];
    const [orderRefs, suborderRefs, reviewRefs] = await Promise.all([
        OrderItem.findAll({
            where: { productId: { [Op.in]: productIds } },
            attributes: ["productId"],
            group: ["productId"],
            raw: true,
        }),
        SuborderItem.findAll({
            where: { productId: { [Op.in]: productIds } },
            attributes: ["productId"],
            group: ["productId"],
            raw: true,
        }),
        ProductReview.findAll({
            where: { productId: { [Op.in]: productIds } },
            attributes: ["productId"],
            group: ["productId"],
            raw: true,
        }),
    ]);
    return Array.from(new Set([...orderRefs, ...suborderRefs, ...reviewRefs]
        .map((entry) => Number(entry?.productId))
        .filter((value) => Number.isInteger(value) && value > 0)));
};
const deleteProductsSafely = async (productIds) => {
    const uniqueIds = Array.from(new Set(productIds.filter((value) => Number.isInteger(value) && value > 0)));
    if (!uniqueIds.length) {
        return {
            affected: 0,
            blockedIds: [],
        };
    }
    const blockedIds = await resolveReferencedProductIds(uniqueIds);
    const deletableIds = uniqueIds.filter((id) => !blockedIds.includes(id));
    if (!deletableIds.length) {
        return {
            affected: 0,
            blockedIds,
        };
    }
    const affected = await sequelize.transaction(async (transaction) => {
        await ProductCategory.destroy({
            where: { productId: { [Op.in]: deletableIds } },
            transaction,
        });
        await CartItem.destroy({
            where: { productId: { [Op.in]: deletableIds } },
            transaction,
        });
        return Product.destroy({
            where: { id: { [Op.in]: deletableIds } },
            transaction,
        });
    });
    return {
        affected,
        blockedIds,
    };
};
const isSuperAdminRequest = (req) => {
    const normalized = String(req.user?.role || "")
        .trim()
        .toLowerCase();
    return ["super_admin", "superadmin", "super-admin", "super admin"].includes(normalized);
};
const getPlainAttr = (entity, key) => entity?.get ? entity.get(key) : entity?.[key];
const getProductSellerSubmissionStatus = (product) => normalizeSellerSubmissionStatus(getPlainAttr(product, "sellerSubmissionStatus"));
const getProductLifecycleStatus = (product) => String(getPlainAttr(product, "status") || "draft").trim().toLowerCase();
const buildClearedSellerSubmissionPatch = () => ({
    sellerSubmissionStatus: "none",
    sellerSubmittedAt: null,
    sellerSubmittedByUserId: null,
    sellerRevisionRequestedAt: null,
    sellerRevisionRequestedByUserId: null,
    sellerRevisionNote: null,
});
const archiveProductsSafely = async (productIds) => {
    const uniqueIds = Array.from(new Set(productIds.filter((value) => Number.isInteger(value) && value > 0)));
    if (!uniqueIds.length) {
        return {
            affected: 0,
            archivedIds: [],
        };
    }
    await sequelize.transaction(async (transaction) => {
        await Product.update({
            isPublished: false,
            status: "inactive",
            ...buildClearedSellerSubmissionPatch(),
        }, {
            where: { id: { [Op.in]: uniqueIds } },
            transaction,
        });
    });
    return {
        affected: uniqueIds.length,
        archivedIds: uniqueIds,
    };
};
const resolveAdminPublishGate = (plain) => {
    const submissionStatus = normalizeSellerSubmissionStatus(plain?.sellerSubmissionStatus);
    const lifecycleStatus = String(plain?.status || "draft").trim().toLowerCase();
    if (submissionStatus === "submitted") {
        return {
            canUseListToggle: false,
            canPublishFromReview: true,
            requiresFinalReviewOutcome: true,
            willClearSubmissionState: true,
            nextLifecycleStatus: lifecycleStatus === "active" ? "active" : "active",
            reasonCode: "REVIEW_SUBMITTED",
            hint: "Open review preview to approve this seller submission. Seller publish remains a separate action after approval.",
        };
    }
    if (submissionStatus === "needs_revision") {
        return {
            canUseListToggle: false,
            canPublishFromReview: false,
            requiresFinalReviewOutcome: false,
            willClearSubmissionState: false,
            nextLifecycleStatus: lifecycleStatus,
            reasonCode: "REVISION_PENDING",
            hint: "This product is waiting for seller revisions and cannot be published yet.",
        };
    }
    return {
        canUseListToggle: true,
        canPublishFromReview: true,
        requiresFinalReviewOutcome: false,
        willClearSubmissionState: false,
        nextLifecycleStatus: lifecycleStatus,
        reasonCode: null,
        hint: null,
    };
};
const assertAdminPublishAllowed = (product, options) => {
    if (!options.nextPublished) {
        return {
            patch: null,
            sellerSubmissionStatus: getProductSellerSubmissionStatus(product),
        };
    }
    const sellerSubmissionStatus = getProductSellerSubmissionStatus(product);
    if (sellerSubmissionStatus === "needs_revision") {
        const error = new Error("Products in needs revision cannot be published until the seller resubmits for review.");
        error.status = 409;
        throw error;
    }
    if (options.route === "bulk" && sellerSubmissionStatus !== "none") {
        const error = new Error("Bulk publish is disabled for seller review products. Open the review drawer and publish each reviewed product individually.");
        error.status = 409;
        throw error;
    }
    if (sellerSubmissionStatus === "submitted") {
        const effectiveStatus = typeof options.nextStatus === "string" && options.nextStatus.trim()
            ? options.nextStatus.trim().toLowerCase()
            : getProductLifecycleStatus(product) === "active"
                ? "active"
                : "active";
        if (effectiveStatus !== "active") {
            const error = new Error("Submitted seller products must move to active before they can be published.");
            error.status = 409;
            throw error;
        }
        return {
            patch: {
                status: "active",
                isPublished: false,
                ...buildClearedSellerSubmissionPatch(),
            },
            sellerSubmissionStatus,
        };
    }
    return {
        patch: null,
        sellerSubmissionStatus,
    };
};
const serializeAdminSellerSubmission = (plain) => {
    const status = normalizeSellerSubmissionStatus(plain?.sellerSubmissionStatus);
    const publishGate = resolveAdminPublishGate(plain);
    return {
        status,
        label: status === "submitted"
            ? "Submitted for review"
            : status === "needs_revision"
                ? "Needs revision"
                : "Not submitted",
        hasSubmission: status !== "none",
        submittedAt: plain?.sellerSubmittedAt ?? null,
        submittedByUserId: typeof plain?.sellerSubmittedByUserId === "number"
            ? plain.sellerSubmittedByUserId
            : plain?.sellerSubmittedByUserId
                ? Number(plain.sellerSubmittedByUserId)
                : null,
        reviewState: status === "submitted"
            ? "PENDING_REVIEW"
            : status === "needs_revision"
                ? "NEEDS_REVISION"
                : "NOT_SUBMITTED",
        revisionRequestedAt: plain?.sellerRevisionRequestedAt ?? null,
        revisionRequestedByUserId: typeof plain?.sellerRevisionRequestedByUserId === "number"
            ? plain.sellerRevisionRequestedByUserId
            : plain?.sellerRevisionRequestedByUserId
                ? Number(plain.sellerRevisionRequestedByUserId)
                : null,
        revisionNote: plain?.sellerRevisionNote === null || typeof plain?.sellerRevisionNote === "undefined"
            ? null
            : String(plain.sellerRevisionNote).trim() || null,
        requiresSellerChanges: status === "needs_revision",
        publishGate,
    };
};
const normalizeImportedSalePrice = (salePrice, basePrice) => {
    if (salePrice === null)
        return null;
    if (typeof salePrice === "undefined" || salePrice === "")
        return undefined;
    const parsed = Number(salePrice);
    if (!Number.isFinite(parsed) || parsed <= 0 || parsed >= basePrice) {
        return null;
    }
    return parsed;
};
const buildProductsWhere = (query, options = {}) => {
    const includeSellerSubmission = options.includeSellerSubmission !== false;
    const q = String(asSingle(query.q) ?? "").trim();
    const categoryIdParam = String(asSingle(query.categoryId) ?? "").trim();
    const categoryIds = Array.from(new Set([
        ...normalizePositiveIdList(query.categoryIds),
        ...normalizePositiveIdList(query.categories),
        ...normalizePositiveIdList(categoryIdParam),
    ]));
    const sellerSubmissionFilter = includeSellerSubmission
        ? normalizeAdminSellerSubmissionFilter(asSingle(query.sellerSubmissionStatus))
        : null;
    const publishedFilter = toBooleanOrUndefined(asSingle(query.published));
    const inventoryStatusFilter = normalizeAdminInventoryFilter(asSingle(query.inventoryStatus) ?? asSingle(query.status));
    const sort = normalizeAdminProductSort(asSingle(query.sort));
    const productType = String(asSingle(query.productType) ?? "").trim().toLowerCase();
    const andConditions = [];
    if (productType === "digital") {
        andConditions.push({
            [Op.or]: [
                sequelize.literal("COALESCE(JSON_UNQUOTE(JSON_EXTRACT(Product.seo, '$.productType')), '') = 'digital'"),
                sequelize.literal("COALESCE(JSON_UNQUOTE(JSON_EXTRACT(Product.seo, '$.isDigital')), '') IN ('true', '1')"),
                sequelize.literal("Product.seo LIKE '%\"productType\":\"digital\"%'"),
                sequelize.literal("Product.seo LIKE '%\"isDigital\":true%'"),
            ],
        });
    }
    else if (productType === "service") {
        andConditions.push({
            [Op.or]: [
                sequelize.literal("COALESCE(JSON_UNQUOTE(JSON_EXTRACT(Product.seo, '$.productType')), '') = 'service'"),
                sequelize.literal("COALESCE(JSON_UNQUOTE(JSON_EXTRACT(Product.seo, '$.isService')), '') IN ('true', '1')"),
                sequelize.literal("Product.seo LIKE '%\"productType\":\"service\"%'"),
                sequelize.literal("Product.seo LIKE '%\"isService\":true%'"),
            ],
        });
    }
    else if (productType === "physical") {
        andConditions.push({
            [Op.or]: [
                sequelize.literal("COALESCE(JSON_UNQUOTE(JSON_EXTRACT(Product.seo, '$.productType')), '') = 'physical'"),
                {
                    [Op.and]: [
                        sequelize.literal("COALESCE(JSON_UNQUOTE(JSON_EXTRACT(Product.seo, '$.productType')), '') NOT IN ('digital', 'service')"),
                        sequelize.literal("COALESCE(JSON_UNQUOTE(JSON_EXTRACT(Product.seo, '$.isDigital')), '') NOT IN ('true', '1')"),
                        sequelize.literal("COALESCE(JSON_UNQUOTE(JSON_EXTRACT(Product.seo, '$.isService')), '') NOT IN ('true', '1')"),
                    ],
                },
            ],
        });
    }
    if (q) {
        andConditions.push({
            [Op.or]: [
                { name: { [Op.like]: `%${q}%` } },
                { slug: { [Op.like]: `%${q}%` } },
            ],
        });
    }
    if (categoryIds.length > 0) {
        const idsCsv = categoryIds.join(",");
        andConditions.push({
            [Op.or]: [
                { categoryId: { [Op.in]: categoryIds } },
                { defaultCategoryId: { [Op.in]: categoryIds } },
                sequelize.literal(`EXISTS (SELECT 1 FROM product_categories pc WHERE pc.product_id = Product.id AND pc.category_id IN (${idsCsv}))`),
            ],
        });
    }
    if (typeof publishedFilter === "boolean") {
        andConditions.push({ isPublished: publishedFilter });
    }
    if (inventoryStatusFilter === "selling") {
        andConditions.push({ stock: { [Op.gt]: 0 } });
    }
    else if (inventoryStatusFilter === "out_of_stock") {
        andConditions.push({ stock: { [Op.lte]: 0 } });
    }
    if (sellerSubmissionFilter === "submitted" || sellerSubmissionFilter === "needs_revision") {
        andConditions.push({ sellerSubmissionStatus: sellerSubmissionFilter });
    }
    else if (sellerSubmissionFilter === "review_queue") {
        andConditions.push({
            sellerSubmissionStatus: {
                [Op.in]: ["submitted", "needs_revision"],
            },
        });
    }
    const where = andConditions.length > 0 ? { [Op.and]: andConditions } : {};
    return {
        where,
        q,
        categoryIdParam,
        categoryIds,
        sellerSubmissionFilter,
        publishedFilter,
        inventoryStatusFilter,
        sort,
    };
};
const toAdminCategorySummary = (category) => {
    if (!category)
        return null;
    const plain = category?.get ? category.get({ plain: true }) : category;
    return {
        id: plain?.id ?? null,
        name: plain?.name ?? null,
        code: plain?.code ?? null,
        parentId: plain?.parentId ?? plain?.parent_id ?? plain?.parent?.id ?? null,
    };
};
const resolveProductSelectedCategories = (plain) => {
    const selected = Array.isArray(plain?.categories) ? plain.categories : [];
    return selected.map(toAdminCategorySummary).filter(Boolean);
};
const resolveProductDefaultCategory = (plain) => toAdminCategorySummary(plain?.defaultCategory ?? plain?.category);
const getAdminProductStoreId = (product) => {
    const direct = Number(product?.storeId ?? product?.get?.("storeId") ?? 0) ||
        Number(product?.store?.id ??
            product?.get?.("store")?.id ??
            product?.dataValues?.store?.id ??
            0);
    return Number.isInteger(direct) && direct > 0 ? direct : 0;
};
const loadAdminStoreOperationalReadinessByIds = async (storeIds) => {
    const normalizedIds = Array.from(new Set(storeIds.map((value) => Number(value)).filter((value) => Number.isInteger(value) && value > 0)));
    if (!normalizedIds.length) {
        return new Map();
    }
    const stores = await Store.findAll({
        where: { id: { [Op.in]: normalizedIds } },
        attributes: ["id", "status", "activeStorePaymentProfileId"],
        include: [
            {
                association: "paymentProfile",
                attributes: [...STORE_PAYMENT_PROFILE_BASE_ATTRIBUTES],
                required: false,
            },
            {
                association: "activePaymentProfile",
                attributes: [...STORE_PAYMENT_PROFILE_BASE_ATTRIBUTES],
                required: false,
            },
        ],
    });
    return new Map(stores.map((store) => [
        Number(store?.id || 0),
        buildPublicStoreOperationalReadiness(store),
    ]));
};
const resolveAdminProductStoreOwnership = async (storeId) => {
    if (!Number.isInteger(Number(storeId)) || Number(storeId) <= 0) {
        return null;
    }
    const store = await Store.findByPk(Number(storeId), {
        attributes: ["id", "ownerUserId", "status"],
    });
    if (!store) {
        throw createCategoryContractError("Selected store was not found.");
    }
    const ownerUserId = Number(store.ownerUserId || 0);
    if (!Number.isInteger(ownerUserId) || ownerUserId <= 0) {
        throw createCategoryContractError("Selected store does not have a valid owner.");
    }
    return {
        storeId: Number(store.id),
        ownerUserId,
        status: String(store.status || "").trim().toUpperCase() || null,
    };
};
const buildAdminProductIncludes = () => [
    {
        model: Store,
        as: "store",
        attributes: ["id", "name", "slug", "status", "activeStorePaymentProfileId"],
        include: [
            {
                association: "paymentProfile",
                attributes: [...STORE_PAYMENT_PROFILE_BASE_ATTRIBUTES],
                required: false,
            },
            {
                association: "activePaymentProfile",
                attributes: [...STORE_PAYMENT_PROFILE_BASE_ATTRIBUTES],
                required: false,
            },
        ],
        required: false,
    },
    {
        model: Category,
        as: "category",
        attributes: ["id", "name", "code", "parentId"],
        required: false,
    },
    {
        model: Category,
        as: "defaultCategory",
        attributes: ["id", "name", "code", "parentId"],
        required: false,
    },
    {
        model: Category,
        as: "categories",
        attributes: ["id", "name", "code", "parentId"],
        through: { attributes: [] },
        required: false,
    },
];
const buildAdminProductsOrder = (sort) => {
    if (sort === "price_asc")
        return [["price", "ASC"]];
    if (sort === "price_desc")
        return [["price", "DESC"]];
    if (sort === "date_updated")
        return [["updatedAt", "DESC"]];
    return [["createdAt", "DESC"]];
};
const createCategoryContractError = (message) => {
    const error = new Error(message);
    error.status = 400;
    return error;
};
const assertCategoryIdsExist = async (categoryIds) => {
    if (!categoryIds.length)
        return;
    const rows = await Category.findAll({
        where: { id: { [Op.in]: categoryIds } },
        attributes: ["id"],
    });
    const existingIds = new Set(rows.map((row) => Number(row.id)));
    const missing = categoryIds.filter((id) => !existingIds.has(Number(id)));
    if (missing.length > 0) {
        throw createCategoryContractError(`Selected categories were not found: ${missing.join(", ")}`);
    }
};
const resolveCategorySelection = async (input, options) => {
    const hasCategoryIds = typeof input?.categoryIds !== "undefined";
    const hasCompatibilityCategoryId = typeof input?.categoryId !== "undefined";
    const hasDefaultCategoryId = typeof input?.defaultCategoryId !== "undefined";
    if (options.mode === "update" &&
        !hasCategoryIds &&
        !hasCompatibilityCategoryId &&
        !hasDefaultCategoryId) {
        return null;
    }
    const normalizedCategoryIds = normalizeCategoryIdsInput(input?.categoryIds);
    const compatibilityCategoryId = parseOptionalPositiveId(input?.categoryId);
    const providedDefaultCategoryId = hasDefaultCategoryId
        ? parseOptionalPositiveId(input?.defaultCategoryId)
        : undefined;
    let categoryIds;
    if (hasCategoryIds) {
        categoryIds = normalizedCategoryIds || [];
    }
    else if (hasCompatibilityCategoryId) {
        categoryIds = compatibilityCategoryId ? [compatibilityCategoryId] : [];
    }
    else {
        categoryIds = Array.isArray(options.existingCategoryIds) ? [...options.existingCategoryIds] : [];
    }
    let defaultCategoryId;
    if (hasDefaultCategoryId) {
        defaultCategoryId = providedDefaultCategoryId ?? null;
    }
    else if (hasCompatibilityCategoryId) {
        defaultCategoryId = compatibilityCategoryId;
    }
    else {
        defaultCategoryId = options.existingDefaultCategoryId ?? null;
    }
    if (defaultCategoryId !== null && categoryIds.length === 0) {
        throw createCategoryContractError("defaultCategoryId requires at least one selected category in categoryIds.");
    }
    if (categoryIds.length > 0 && defaultCategoryId === null) {
        throw createCategoryContractError("defaultCategoryId is required when categoryIds are provided.");
    }
    if (defaultCategoryId !== null && !categoryIds.includes(defaultCategoryId)) {
        throw createCategoryContractError("defaultCategoryId must belong to categoryIds.");
    }
    await assertCategoryIdsExist(categoryIds);
    return {
        categoryIds,
        defaultCategoryId,
        categoryId: defaultCategoryId,
    };
};
const syncProductCategoryAssignments = async (productId, categoryIds, transaction) => {
    const existingRows = await ProductCategory.findAll({
        where: { productId },
        attributes: ["categoryId"],
        transaction,
    });
    const existingIds = existingRows
        .map((row) => Number(row.categoryId))
        .filter((id) => id > 0);
    const nextIds = Array.from(new Set(categoryIds.map((id) => Number(id)).filter((id) => id > 0)));
    const idsToDelete = existingIds.filter((id) => !nextIds.includes(id));
    const idsToCreate = nextIds.filter((id) => !existingIds.includes(id));
    if (idsToDelete.length > 0) {
        await ProductCategory.destroy({
            where: { productId, categoryId: { [Op.in]: idsToDelete } },
            transaction,
        });
    }
    if (idsToCreate.length > 0) {
        await ProductCategory.bulkCreate(idsToCreate.map((categoryId) => ({ productId, categoryId })), { ignoreDuplicates: true, transaction });
    }
};
const resolveAdminPriceFields = (plain) => {
    const basePrice = toNumber(plain?.price, 0);
    const salePriceRaw = plain?.salePrice;
    const normalizedSalePrice = salePriceRaw === null || typeof salePriceRaw === "undefined"
        ? null
        : toNumber(salePriceRaw, 0);
    const hasDiscount = normalizedSalePrice !== null &&
        normalizedSalePrice > 0 &&
        normalizedSalePrice < basePrice;
    return {
        // Admin CRUD keeps `price` as the source-of-truth base price.
        price: basePrice,
        salePrice: hasDiscount ? normalizedSalePrice : null,
        originalPrice: hasDiscount ? basePrice : null,
        discountPercent: hasDiscount && basePrice > 0
            ? Math.round(((basePrice - Number(normalizedSalePrice)) / basePrice) * 100)
            : 0,
    };
};
const toAdminProductListItem = (product, storeOperationalReadiness = null) => {
    const plain = product?.get ? product.get({ plain: true }) : product;
    const imagePaths = normalizeImagePathList(plain?.imagePaths);
    const imageUrl = normalizeUploadsUrl(plain?.imageUrl) ||
        normalizeUploadsUrl(plain?.promoImagePath) ||
        normalizeUploadsUrl(plain?.image) ||
        imagePaths[0] ||
        null;
    const allImagePaths = imageUrl && !imagePaths.includes(imageUrl) ? [imageUrl, ...imagePaths] : imagePaths;
    const priceFields = resolveAdminPriceFields(plain);
    const published = typeof plain?.published !== "undefined"
        ? Boolean(plain.published)
        : Boolean(plain?.isPublished);
    const visibility = buildProductVisibilitySnapshot({
        isPublished: published,
        status: plain?.status,
        submissionStatus: plain?.sellerSubmissionStatus,
        stock: plain?.stock,
        variations: plain?.variations,
        storeOperationalReadiness,
        storeStatus: plain?.store?.status,
        storeId: plain?.storeId,
    });
    const ratingAvgRaw = toNumber(plain?.ratingAvg ?? plain?.rating_avg, 0);
    const ratingAvg = Number(ratingAvgRaw.toFixed(1));
    const reviewCount = Math.max(0, Math.round(toNumber(plain?.reviewCount ?? plain?.review_count, 0)));
    const unit = extractAdminProductUnit(plain?.tags);
    const productTypeMetadata = getProductTypeMetadata(plain);
    return {
        id: plain?.id,
        name: plain?.name,
        slug: plain?.slug,
        sku: plain?.sku ?? null,
        barcode: plain?.barcode ?? null,
        storeId: plain?.storeId ?? plain?.store?.id ?? null,
        store: plain?.store
            ? {
                id: plain.store.id,
                name: plain.store.name ?? null,
                slug: plain.store.slug ?? null,
                status: plain.store.status ?? null,
            }
            : null,
        categoryId: plain?.defaultCategoryId ?? plain?.categoryId ?? null,
        defaultCategoryId: plain?.defaultCategoryId ?? plain?.categoryId ?? null,
        category: resolveProductDefaultCategory(plain),
        defaultCategory: resolveProductDefaultCategory(plain),
        categoryIds: resolveProductSelectedCategories(plain).map((category) => Number(category.id)),
        categories: resolveProductSelectedCategories(plain),
        imageUrl,
        promoImagePath: imageUrl,
        imagePaths: allImagePaths,
        imageUrls: allImagePaths,
        price: priceFields.price,
        originalPrice: priceFields.originalPrice,
        salePrice: priceFields.salePrice,
        discountPercent: priceFields.discountPercent,
        ratingAvg,
        reviewCount,
        unit,
        stock: plain?.stock ?? 0,
        weight: plain?.weight ?? null,
        productType: productTypeMetadata.productType,
        isPhysical: productTypeMetadata.isPhysical,
        isDigital: productTypeMetadata.isDigital,
        isService: productTypeMetadata.isService,
        isWeightless: productTypeMetadata.isWeightless,
        serviceDeliveryType: productTypeMetadata.serviceDeliveryType,
        serviceDuration: productTypeMetadata.serviceDuration,
        notes: plain?.notes ?? null,
        length: plain?.length ?? null,
        width: plain?.width ?? null,
        height: plain?.height ?? null,
        status: plain?.status ?? "draft",
        sellerSubmission: serializeAdminSellerSubmission(plain),
        published,
        visibility,
        storefrontVisibilityState: visibility.stateCode,
        createdAt: plain?.createdAt ?? null,
        updatedAt: plain?.updatedAt ?? null,
    };
};
const toAdminProductDetail = (product, storeOperationalReadiness = null) => {
    const plain = product?.get ? product.get({ plain: true }) : product;
    const imagePaths = normalizeImagePathList(plain?.imagePaths);
    const imageUrl = normalizeUploadsUrl(plain?.imageUrl) ||
        normalizeUploadsUrl(plain?.promoImagePath) ||
        normalizeUploadsUrl(plain?.image) ||
        imagePaths[0] ||
        null;
    const allImagePaths = imageUrl && !imagePaths.includes(imageUrl) ? [imageUrl, ...imagePaths] : imagePaths;
    const priceFields = resolveAdminPriceFields(plain);
    const tags = normalizeAdminProductTags(plain?.tags);
    const seo = normalizeAdminProductSeoResponse(plain?.seo);
    const variations = normalizeAdminJsonValue(plain?.variations);
    const productTypeMetadata = getProductTypeMetadata(plain);
    const published = typeof plain?.published !== "undefined"
        ? Boolean(plain.published)
        : Boolean(plain?.isPublished);
    const visibility = buildProductVisibilitySnapshot({
        isPublished: published,
        status: plain?.status,
        submissionStatus: plain?.sellerSubmissionStatus,
        stock: plain?.stock,
        variations,
        storeOperationalReadiness,
        storeStatus: plain?.store?.status,
        storeId: plain?.storeId,
    });
    const rawSeoMeta = normalizeAdminJsonValue(plain?.seo);
    const seoMetaObj = rawSeoMeta && typeof rawSeoMeta === "object" && !Array.isArray(rawSeoMeta)
        ? rawSeoMeta
        : {};
    const storedWeightGrams = plain?.weight == null ? null : Number(plain.weight);
    const storedWeightUnit = seoMetaObj.weightUnit === "g" || seoMetaObj.weightUnit === "kg"
        ? seoMetaObj.weightUnit
        : storedWeightGrams && storedWeightGrams >= 50
            ? "g"
            : "kg";
    const storedWeightDisplay = typeof seoMetaObj.weightDisplay === "number" && Number.isFinite(seoMetaObj.weightDisplay)
        ? seoMetaObj.weightDisplay
        : storedWeightGrams;
    const storedDimsDisplay = seoMetaObj.dimensionsDisplay && typeof seoMetaObj.dimensionsDisplay === "object"
        ? seoMetaObj.dimensionsDisplay
        : null;
    return {
        id: plain?.id,
        name: plain?.name,
        slug: plain?.slug,
        sku: plain?.sku ?? null,
        barcode: plain?.barcode ?? null,
        brand: typeof seoMetaObj.brand === "string" && seoMetaObj.brand.trim()
            ? seoMetaObj.brand.trim()
            : null,
        lowStockThreshold: typeof seoMetaObj.lowStockThreshold === "number" &&
            Number.isFinite(seoMetaObj.lowStockThreshold)
            ? seoMetaObj.lowStockThreshold
            : null,
        storeId: plain?.storeId ?? plain?.store?.id ?? null,
        store: plain?.store
            ? {
                id: plain.store.id,
                name: plain.store.name ?? null,
                slug: plain.store.slug ?? null,
                status: plain.store.status ?? null,
            }
            : null,
        description: plain?.description ?? "",
        price: priceFields.price,
        salePrice: priceFields.salePrice,
        stock: plain?.stock ?? 0,
        weight: storedWeightDisplay,
        weightGrams: storedWeightGrams,
        weightUnit: storedWeightUnit,
        productType: productTypeMetadata.productType,
        isPhysical: productTypeMetadata.isPhysical,
        isDigital: productTypeMetadata.isDigital,
        isService: productTypeMetadata.isService,
        isWeightless: productTypeMetadata.isWeightless,
        digitalAssetUrl: productTypeMetadata.digitalAssetUrl,
        digitalInstructions: productTypeMetadata.digitalInstructions,
        serviceDeliveryType: productTypeMetadata.serviceDeliveryType,
        serviceDuration: productTypeMetadata.serviceDuration,
        serviceInstructions: productTypeMetadata.serviceInstructions,
        serviceContactWhatsapp: productTypeMetadata.serviceContactWhatsapp,
        notes: plain?.notes ?? null,
        length: storedDimsDisplay?.length ?? plain?.length ?? null,
        width: storedDimsDisplay?.width ?? plain?.width ?? null,
        height: storedDimsDisplay?.height ?? plain?.height ?? null,
        dimensions: storedDimsDisplay
            ? {
                length: storedDimsDisplay.length ?? null,
                width: storedDimsDisplay.width ?? null,
                height: storedDimsDisplay.height ?? null,
                unit: storedDimsDisplay.unit || "cm",
            }
            : null,
        mediaDetails: seoMetaObj.mediaDetails && typeof seoMetaObj.mediaDetails === "object"
            ? seoMetaObj.mediaDetails
            : {},
        status: plain?.status ?? "draft",
        sellerSubmission: serializeAdminSellerSubmission(plain),
        published,
        visibility,
        storefrontVisibilityState: visibility.stateCode,
        categoryId: plain?.defaultCategoryId ?? plain?.categoryId ?? null,
        defaultCategoryId: plain?.defaultCategoryId ?? plain?.categoryId ?? null,
        category: resolveProductDefaultCategory(plain),
        defaultCategory: resolveProductDefaultCategory(plain),
        categoryIds: resolveProductSelectedCategories(plain).map((category) => Number(category.id)),
        categories: resolveProductSelectedCategories(plain),
        imageUrl,
        promoImagePath: imageUrl,
        imagePaths: allImagePaths,
        imageUrls: allImagePaths,
        tags,
        seo,
        variations,
        createdAt: plain?.createdAt ?? null,
        updatedAt: plain?.updatedAt ?? null,
    };
};
const toAdminProductDetailWithAttributeWarnings = async (product, storeOperationalReadiness = null) => {
    const detail = toAdminProductDetail(product, storeOperationalReadiness);
    const productStoreId = getAdminProductStoreId(product);
    const warnings = await buildProductAttributeOwnershipWarnings({
        productId: Number(detail?.id || 0) || null,
        productStoreId,
        variations: detail?.variations ?? null,
    });
    if (warnings.length > 0) {
        logProductAttributeOwnershipWarnings("admin.products.detail", warnings, {
            productId: Number(detail?.id || 0) || null,
            productStoreId,
        });
    }
    return {
        ...detail,
        attributeOwnershipWarnings: warnings,
    };
};
const toAdminProductExportItem = (product) => {
    const detail = toAdminProductDetail(product);
    return {
        id: detail.id,
        name: detail.name,
        slug: detail.slug,
        sku: detail.sku,
        barcode: detail.barcode,
        description: detail.description,
        price: detail.price,
        salePrice: detail.salePrice,
        stock: detail.stock,
        status: detail.status,
        sellerSubmission: detail.sellerSubmission,
        published: detail.published,
        categoryId: detail.categoryId,
        defaultCategoryId: detail.defaultCategoryId,
        categoryIds: detail.categoryIds,
        categoryCode: detail.category?.code ?? null,
        categoryName: detail.category?.name ?? null,
        defaultCategoryCode: detail.defaultCategory?.code ?? null,
        defaultCategoryName: detail.defaultCategory?.name ?? null,
        categoryCodes: detail.categories.map((category) => category?.code).filter(Boolean),
        categoryNames: detail.categories.map((category) => category?.name).filter(Boolean),
        category: detail.category,
        defaultCategory: detail.defaultCategory,
        categories: detail.categories,
        imageUrl: detail.imageUrl,
        imagePaths: detail.imagePaths,
        tags: detail.tags,
        seo: detail.seo,
        createdAt: detail.createdAt,
        updatedAt: detail.updatedAt,
    };
};
const buildAdminProductsCsv = (rows) => {
    const header = csvRow([
        "id",
        "name",
        "slug",
        "category",
        "categories",
        "price",
        "sale_price",
        "stock",
        "inventory_status",
        "published",
        "lifecycle_status",
        "seller_submission_status",
        "created_at",
        "updated_at",
    ]);
    const lines = rows.map((row) => {
        const item = toAdminProductExportItem(row);
        const stock = Number(item.stock || 0);
        return csvRow([
            item.id,
            item.name,
            item.slug,
            item.category?.name ?? item.defaultCategory?.name ?? "",
            item.categories.map((category) => category?.name).filter(Boolean).join(" | "),
            item.price ?? "",
            item.salePrice ?? "",
            stock,
            stock > 0 ? "selling" : "out_of_stock",
            item.published ? "published" : "unpublished",
            item.status ?? "",
            item.sellerSubmission?.status ?? "none",
            item.createdAt ? new Date(item.createdAt).toISOString() : "",
            item.updatedAt ? new Date(item.updatedAt).toISOString() : "",
        ]);
    });
    return [header, ...lines].join("\n");
};
const buildUniqueProductSlug = async (baseValue) => {
    const normalizedBase = slugify(baseValue) || `product-copy-${Date.now()}`;
    let candidate = normalizedBase;
    let suffix = 2;
    while (true) {
        const existingCount = await Product.count({ where: { slug: candidate } });
        if (existingCount === 0)
            return candidate;
        candidate = `${normalizedBase}-${suffix}`;
        suffix += 1;
    }
};
const resolveImportCategoryId = async (input) => {
    if (input.categoryId) {
        const category = await Category.findByPk(input.categoryId);
        if (!category) {
            throw new Error(`Category id ${input.categoryId} was not found.`);
        }
        return Number(category.id);
    }
    if (input.categoryCode) {
        const category = await Category.findOne({ where: { code: input.categoryCode } });
        if (!category) {
            throw new Error(`Category code ${input.categoryCode} was not found.`);
        }
        return Number(category.id);
    }
    if (input.categoryName) {
        const category = await Category.findOne({ where: { name: input.categoryName } });
        if (!category) {
            throw new Error(`Category name ${input.categoryName} was not found.`);
        }
        return Number(category.id);
    }
    return undefined;
};
const normalizeImportCategoryReference = (value) => {
    if (value === null || typeof value === "undefined" || value === "")
        return null;
    if (typeof value === "number" || typeof value === "string") {
        const numericId = parseOptionalPositiveId(value);
        if (numericId) {
            return { categoryId: numericId, categoryCode: null, categoryName: null };
        }
        const textValue = asOptionalString(value);
        if (textValue) {
            return { categoryId: null, categoryCode: textValue, categoryName: null };
        }
        return null;
    }
    if (typeof value === "object" && !Array.isArray(value)) {
        return {
            categoryId: parseOptionalPositiveId(value.categoryId ?? value.id),
            categoryCode: asOptionalString(value.categoryCode ?? value.code),
            categoryName: asOptionalString(value.categoryName ?? value.name),
        };
    }
    return null;
};
const resolveImportCategorySelection = async (row, options) => {
    const categoryRefs = [
        ...(Array.isArray(row.categoryIds) ? row.categoryIds.map((value) => ({ categoryId: value })) : []),
        ...(Array.isArray(row.categories)
            ? row.categories.map((value) => normalizeImportCategoryReference(value)).filter(Boolean)
            : []),
        ...(Array.isArray(row.categoryCodes)
            ? row.categoryCodes
                .map((value) => ({ categoryCode: asOptionalString(value) }))
                .filter((value) => value.categoryCode)
            : []),
        ...(Array.isArray(row.categoryNames)
            ? row.categoryNames
                .map((value) => ({ categoryName: asOptionalString(value) }))
                .filter((value) => value.categoryName)
            : []),
    ];
    const legacyCategoryRef = normalizeImportCategoryReference({
        categoryId: row.categoryId,
        categoryCode: row.categoryCode,
        categoryName: row.categoryName,
    });
    if (legacyCategoryRef) {
        categoryRefs.push(legacyCategoryRef);
    }
    const hasCategorySelectionInput = categoryRefs.length > 0 ||
        typeof row.defaultCategoryId !== "undefined" ||
        typeof row.defaultCategory !== "undefined" ||
        typeof row.defaultCategoryCode !== "undefined" ||
        typeof row.defaultCategoryName !== "undefined";
    if (options.mode === "update" && !hasCategorySelectionInput) {
        return null;
    }
    const resolvedCategoryIds = Array.from(new Set((await Promise.all(categoryRefs.map((reference) => resolveImportCategoryId({
        categoryId: reference?.categoryId ?? null,
        categoryCode: reference?.categoryCode ?? null,
        categoryName: reference?.categoryName ?? null,
    })))).filter((value) => typeof value === "number" && Number.isInteger(value) && value > 0)));
    const defaultCategoryReference = normalizeImportCategoryReference(row.defaultCategory ?? {
        categoryId: row.defaultCategoryId,
        categoryCode: row.defaultCategoryCode,
        categoryName: row.defaultCategoryName,
    });
    const resolvedDefaultCategoryId = defaultCategoryReference
        ? await resolveImportCategoryId({
            categoryId: defaultCategoryReference.categoryId ?? null,
            categoryCode: defaultCategoryReference.categoryCode ?? null,
            categoryName: defaultCategoryReference.categoryName ?? null,
        })
        : resolvedCategoryIds.length === 1
            ? resolvedCategoryIds[0]
            : undefined;
    return resolveCategorySelection({
        categoryIds: resolvedCategoryIds,
        defaultCategoryId: typeof resolvedDefaultCategoryId !== "undefined" ? resolvedDefaultCategoryId : undefined,
        categoryId: resolvedCategoryIds.length === 1
            ? resolvedCategoryIds[0]
            : legacyCategoryRef?.categoryId ?? undefined,
    }, options);
};
const normalizeImportProductRow = (raw) => {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
        throw new Error("Each product row must be an object.");
    }
    const category = raw.category && typeof raw.category === "object" && !Array.isArray(raw.category)
        ? raw.category
        : null;
    const defaultCategory = raw.defaultCategory && typeof raw.defaultCategory === "object" && !Array.isArray(raw.defaultCategory)
        ? raw.defaultCategory
        : null;
    const name = asOptionalString(raw.name);
    const slugSource = asOptionalString(raw.slug) || name;
    const slug = slugSource ? slugify(slugSource) : "";
    if (!slug) {
        throw new Error("Each product row requires a valid `slug` or `name`.");
    }
    const price = raw.price === null || typeof raw.price === "undefined" || raw.price === ""
        ? undefined
        : toNumber(raw.price, Number.NaN);
    if (typeof price !== "undefined" && !Number.isFinite(price)) {
        throw new Error("`price` must be a valid number.");
    }
    const stock = raw.stock === null || typeof raw.stock === "undefined" || raw.stock === ""
        ? undefined
        : Math.max(0, Math.round(toNumber(raw.stock, Number.NaN)));
    if (typeof stock !== "undefined" && !Number.isFinite(stock)) {
        throw new Error("`stock` must be a valid integer.");
    }
    const status = asOptionalString(raw.status);
    if (status && !["active", "inactive", "draft"].includes(status)) {
        throw new Error("`status` must be active, inactive, or draft.");
    }
    const categoryIdRaw = raw.categoryId ?? category?.id ?? null;
    const categoryId = categoryIdRaw === null || typeof categoryIdRaw === "undefined" || categoryIdRaw === ""
        ? undefined
        : toNumber(categoryIdRaw, Number.NaN);
    if (typeof categoryId !== "undefined" && !Number.isFinite(categoryId)) {
        throw new Error("`categoryId` must be a valid number.");
    }
    const imagePaths = Array.isArray(raw.imagePaths)
        ? raw.imagePaths.map((value) => asOptionalString(value)).filter(Boolean)
        : [];
    const imageUrl = asOptionalString(raw.imageUrl);
    const tagsRaw = raw.tags ?? [];
    const tags = typeof raw.tags === "undefined"
        ? undefined
        : Array.isArray(tagsRaw)
            ? tagsRaw.map((tag) => String(tag || "").trim()).filter(Boolean)
            : typeof tagsRaw === "string"
                ? tagsRaw
                    .split(",")
                    .map((tag) => tag.trim())
                    .filter(Boolean)
                : [];
    const salePrice = raw.salePrice === undefined
        ? undefined
        : raw.salePrice === null || raw.salePrice === ""
            ? null
            : toNumber(raw.salePrice, Number.NaN);
    if (typeof salePrice !== "undefined" && salePrice !== null && !Number.isFinite(salePrice)) {
        throw new Error("`salePrice` must be a valid number.");
    }
    return {
        name,
        slug,
        sku: asOptionalString(raw.sku),
        barcode: asOptionalString(raw.barcode),
        description: typeof raw.description === "undefined" ? undefined : asOptionalString(raw.description) ?? "",
        price,
        salePrice,
        stock,
        status: status ?? undefined,
        published: toBooleanOrUndefined(raw.published),
        categoryId: typeof categoryId !== "undefined" ? Math.max(1, Math.round(categoryId)) : undefined,
        categoryIds: normalizeCategoryIdsInput(raw.categoryIds),
        categoryCode: asOptionalString(raw.categoryCode ?? category?.code),
        categoryName: asOptionalString(raw.categoryName ?? category?.name),
        categoryCodes: Array.isArray(raw.categoryCodes) ? raw.categoryCodes : undefined,
        categoryNames: Array.isArray(raw.categoryNames) ? raw.categoryNames : undefined,
        categories: Array.isArray(raw.categories) ? raw.categories : undefined,
        defaultCategoryId: parseOptionalPositiveId(raw.defaultCategoryId ?? defaultCategory?.id),
        defaultCategoryCode: asOptionalString(raw.defaultCategoryCode ?? defaultCategory?.code),
        defaultCategoryName: asOptionalString(raw.defaultCategoryName ?? defaultCategory?.name),
        defaultCategory,
        imageUrls: imagePaths.length ? imagePaths : imageUrl ? [imageUrl] : undefined,
        tags,
    };
};
const sanitizeAdminMediaDetails = (value) => {
    if (!value || typeof value !== "object" || Array.isArray(value))
        return undefined;
    const sanitized = {};
    for (const [key, entry] of Object.entries(value)) {
        const cleanKey = String(key || "").trim().slice(0, 255);
        if (!cleanKey || !entry || typeof entry !== "object" || Array.isArray(entry))
            continue;
        const raw = entry;
        const alt = String(raw.alt ?? "").trim().slice(0, 200);
        const caption = String(raw.caption ?? "").trim().slice(0, 300);
        if (alt || caption) {
            sanitized[cleanKey] = {
                ...(alt ? { alt } : {}),
                ...(caption ? { caption } : {}),
            };
        }
    }
    return sanitized;
};
const mergeAdminExtendedMetadataIntoSeo = (baseSeo, extras) => {
    const next = baseSeo && typeof baseSeo === "object" && !Array.isArray(baseSeo)
        ? { ...baseSeo }
        : {};
    if (typeof extras.brand !== "undefined") {
        if (extras.brand && String(extras.brand).trim()) {
            next.brand = String(extras.brand).trim().slice(0, 120);
        }
        else {
            delete next.brand;
        }
    }
    if (typeof extras.lowStockThreshold !== "undefined") {
        if (extras.lowStockThreshold !== null && Number.isFinite(extras.lowStockThreshold)) {
            next.lowStockThreshold = Math.max(0, Math.round(extras.lowStockThreshold));
        }
        else {
            delete next.lowStockThreshold;
        }
    }
    if (typeof extras.weightDisplay !== "undefined") {
        if (extras.weightDisplay !== null && Number.isFinite(extras.weightDisplay)) {
            next.weightDisplay = extras.weightDisplay;
            next.weightUnit = extras.weightUnit === "g" ? "g" : "kg";
        }
        else {
            delete next.weightDisplay;
            delete next.weightUnit;
        }
    }
    if (typeof extras.dimensionsDisplay !== "undefined") {
        if (extras.dimensionsDisplay &&
            (extras.dimensionsDisplay.length != null ||
                extras.dimensionsDisplay.width != null ||
                extras.dimensionsDisplay.height != null)) {
            next.dimensionsDisplay = {
                length: extras.dimensionsDisplay.length ?? null,
                width: extras.dimensionsDisplay.width ?? null,
                height: extras.dimensionsDisplay.height ?? null,
                unit: extras.dimensionsDisplay.unit || "cm",
            };
        }
        else {
            delete next.dimensionsDisplay;
        }
    }
    if (typeof extras.mediaDetails !== "undefined") {
        if (extras.mediaDetails && Object.keys(extras.mediaDetails).length > 0) {
            next.mediaDetails = extras.mediaDetails;
        }
        else {
            delete next.mediaDetails;
        }
    }
    return Object.keys(next).length > 0 ? next : null;
};
const resolveUniqueAdminProductSlug = async (rawCandidate, excludeProductId) => {
    const baseSlug = slugify(rawCandidate) || `product-${Date.now()}`;
    let candidate = baseSlug;
    let suffix = 2;
    for (let attempt = 0; attempt < 25; attempt += 1) {
        const existing = await Product.findOne({
            where: {
                slug: candidate,
                ...(excludeProductId ? { id: { [Op.ne]: excludeProductId } } : {}),
            },
            attributes: ["id"],
        });
        if (!existing)
            return candidate;
        candidate = `${baseSlug}-${suffix}`;
        suffix += 1;
    }
    return `${baseSlug}-${Date.now().toString(36)}`;
};
const createSchema = z.object({
    name: z.string().min(1),
    description: z.string().optional(),
    price: z.coerce.number().min(0),
    salePrice: z.coerce.number().min(0).nullable().optional(),
    stock: z.coerce.number().int().min(0).optional(),
    storeId: z.preprocess((value) => (value === "" ? null : value), z.union([z.coerce.number().int().positive(), z.null()])).optional(),
    categoryId: z.coerce.number().int().nonnegative().optional(),
    categoryIds: z.array(z.coerce.number().int().positive()).optional(),
    defaultCategoryId: z.preprocess((value) => (value === "" ? null : value), z.union([z.coerce.number().int().positive(), z.null()])).optional(),
    status: z.enum(["active", "inactive", "draft"]).optional(),
    published: z.boolean().optional(),
    sku: z.string().max(100).optional().nullable(),
    barcode: z.string().max(100).optional().nullable(),
    brand: z.string().max(120).optional().nullable(),
    lowStockThreshold: z.coerce.number().int().nonnegative().nullable().optional(),
    slug: z.string().min(1).max(255).optional(),
    tags: z.array(z.string()).optional(),
    imageUrl: z.string().max(255).optional().nullable(),
    imageUrls: z.array(z.string().max(255)).optional(),
    mediaDetails: z.unknown().nullable().optional(),
    seo: z.unknown().nullable().optional(),
    productType: z.preprocess((value) => (value === "" || value === null ? undefined : normalizeProductType(value)), z.enum(["physical", "digital", "service"]).optional()),
    digitalAssetUrl: z.string().max(5000).nullable().optional(),
    digitalInstructions: z.string().max(2000).nullable().optional(),
    serviceDeliveryType: z.string().max(40).nullable().optional(),
    serviceDuration: z.string().max(100).nullable().optional(),
    serviceInstructions: z.string().max(3000).nullable().optional(),
    serviceContactWhatsapp: z.string().max(50).nullable().optional(),
    variations: z.unknown().nullable().optional(),
    weight: z.coerce.number().nonnegative().nullable().optional(),
    weightUnit: z.enum(["kg", "g"]).optional(),
    notes: z.string().max(5000).nullable().optional(),
    length: z.coerce.number().nonnegative().nullable().optional(),
    width: z.coerce.number().nonnegative().nullable().optional(),
    height: z.coerce.number().nonnegative().nullable().optional(),
    dimensions: z
        .object({
        length: z.coerce.number().nonnegative().nullable().optional(),
        width: z.coerce.number().nonnegative().nullable().optional(),
        height: z.coerce.number().nonnegative().nullable().optional(),
        unit: z.string().max(20).optional(),
    })
        .nullable()
        .optional(),
});
const updateSchema = createSchema.partial();
const updatePublishedSchema = z.object({
    published: z.boolean(),
});
const requestRevisionSchema = z.object({
    note: z
        .string()
        .trim()
        .max(1000, "Revision note must be 1000 characters or fewer.")
        .nullable()
        .optional(),
});
const bulkActionSchema = z.object({
    action: z.enum(["delete", "publish", "unpublish"]),
    ids: z.array(z.coerce.number().int().positive()).min(1),
});
// GET /api/admin/products?page=&limit=&q=&categoryId=
router.get("/", async (req, res, next) => {
    try {
        const page = Math.max(1, parseInt(String(req.query.page || "1"), 10));
        const limit = Math.min(50, Math.max(1, parseInt(String(req.query.limit || req.query.pageSize || "10"), 10)));
        const { where, sellerSubmissionFilter, sort } = buildProductsWhere(req.query);
        const { where: reviewQueueWhere } = buildProductsWhere(req.query, {
            includeSellerSubmission: false,
        });
        const offset = (page - 1) * limit;
        const [reviewSubmittedCount, reviewNeedsRevisionCount, publishedCount, draftCount, outOfStockCount, { rows, count },] = await Promise.all([
            Product.count({
                where: {
                    ...reviewQueueWhere,
                    sellerSubmissionStatus: "submitted",
                },
                include: buildAdminProductIncludes(),
                distinct: true,
                col: "id",
            }),
            Product.count({
                where: {
                    ...reviewQueueWhere,
                    sellerSubmissionStatus: "needs_revision",
                },
                include: buildAdminProductIncludes(),
                distinct: true,
                col: "id",
            }),
            Product.count({
                where: {
                    ...where,
                    isPublished: true,
                },
                include: buildAdminProductIncludes(),
                distinct: true,
                col: "id",
            }),
            Product.count({
                where: {
                    ...where,
                    [Op.or]: [{ isPublished: false }, { status: "draft" }],
                },
                include: buildAdminProductIncludes(),
                distinct: true,
                col: "id",
            }),
            Product.count({
                where: {
                    ...where,
                    stock: { [Op.lte]: 0 },
                },
                include: buildAdminProductIncludes(),
                distinct: true,
                col: "id",
            }),
            Product.findAndCountAll({
                where,
                attributes: [
                    "id",
                    "name",
                    "slug",
                    "sku",
                    "barcode",
                    "storeId",
                    "price",
                    "salePrice",
                    "stock",
                    "variations",
                    "status",
                    "sellerSubmissionStatus",
                    "sellerSubmittedAt",
                    "sellerSubmittedByUserId",
                    "sellerRevisionRequestedAt",
                    "sellerRevisionRequestedByUserId",
                    "sellerRevisionNote",
                    "published",
                    "categoryId",
                    "defaultCategoryId",
                    "promoImagePath",
                    "imagePaths",
                    "tags",
                    "seo",
                    "createdAt",
                    "updatedAt",
                    [
                        sequelize.literal("(SELECT ROUND(AVG(pr.rating), 1) FROM product_reviews pr WHERE pr.product_id = Product.id AND COALESCE(pr.status, 'published') = 'published')"),
                        "ratingAvg",
                    ],
                    [
                        sequelize.literal("(SELECT COUNT(*) FROM product_reviews pr WHERE pr.product_id = Product.id AND COALESCE(pr.status, 'published') = 'published')"),
                        "reviewCount",
                    ],
                ],
                include: buildAdminProductIncludes(),
                distinct: true,
                limit,
                offset,
                order: buildAdminProductsOrder(sort),
            }),
        ]);
        const storeReadinessById = await loadAdminStoreOperationalReadinessByIds(rows.map((row) => getAdminProductStoreId(row)));
        res.json({
            data: rows.map((row) => toAdminProductListItem(row, storeReadinessById.get(getAdminProductStoreId(row)) || null)),
            meta: {
                page,
                limit,
                total: count,
                totalPages: Math.max(1, Math.ceil(count / limit)),
                stats: {
                    total: Number(count || 0),
                    published: Number(publishedCount || 0),
                    draft: Number(draftCount || 0),
                    reviewQueue: Number(reviewSubmittedCount || 0) + Number(reviewNeedsRevisionCount || 0),
                    outOfStock: Number(outOfStockCount || 0),
                },
                reviewQueue: {
                    submitted: Number(reviewSubmittedCount || 0),
                    needsRevision: Number(reviewNeedsRevisionCount || 0),
                    total: Number(reviewSubmittedCount || 0) + Number(reviewNeedsRevisionCount || 0),
                    activeFilter: sellerSubmissionFilter || null,
                },
            },
        });
    }
    catch (err) {
        next(err);
    }
});
router.get("/export", async (req, res, next) => {
    try {
        const format = String(asSingle(req.query.format) || "json").trim().toLowerCase() === "csv"
            ? "csv"
            : "json";
        const { where, q, categoryIdParam, categoryIds, sellerSubmissionFilter, publishedFilter, inventoryStatusFilter, sort, } = buildProductsWhere(req.query);
        const rows = await Product.findAll({
            where,
            attributes: [
                "id",
                "name",
                "slug",
                "sku",
                "barcode",
                "description",
                "price",
                "salePrice",
                "stock",
                "status",
                "sellerSubmissionStatus",
                "sellerSubmittedAt",
                "sellerSubmittedByUserId",
                "sellerRevisionRequestedAt",
                "sellerRevisionRequestedByUserId",
                "sellerRevisionNote",
                "published",
                "categoryId",
                "defaultCategoryId",
                "promoImagePath",
                "imagePaths",
                "tags",
                "seo",
                "createdAt",
                "updatedAt",
            ],
            include: buildAdminProductIncludes(),
            order: buildAdminProductsOrder(sort),
        });
        const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
        if (format === "csv") {
            const csv = `\uFEFF${buildAdminProductsCsv(rows)}`;
            res.setHeader("Content-Type", "text/csv; charset=utf-8");
            res.setHeader("Content-Disposition", `attachment; filename="products-export-${timestamp}.csv"`);
            return res.status(200).send(csv);
        }
        const payload = {
            format: "admin-products.v1",
            exportedAt: new Date().toISOString(),
            total: rows.length,
            filters: {
                q: q || null,
                categoryId: categoryIdParam || null,
                categoryIds,
                sellerSubmissionStatus: sellerSubmissionFilter || null,
                published: typeof publishedFilter === "boolean" ? publishedFilter : null,
                inventoryStatus: inventoryStatusFilter || null,
                sort,
            },
            items: rows.map(toAdminProductExportItem),
        };
        res.setHeader("Content-Type", "application/json; charset=utf-8");
        res.setHeader("Content-Disposition", `attachment; filename="products-export-${timestamp}.json"`);
        return res.send(JSON.stringify(payload, null, 2));
    }
    catch (err) {
        next(err);
    }
});
router.post("/import", requireAdmin, upload.single("file"), async (req, res, next) => {
    try {
        const buf = req.file?.buffer;
        if (!buf) {
            return res.status(400).json({ success: false, message: "No file uploaded." });
        }
        let parsedPayload;
        try {
            parsedPayload = JSON.parse(buf.toString("utf8"));
        }
        catch {
            return res.status(400).json({ success: false, message: "Invalid JSON file." });
        }
        const items = Array.isArray(parsedPayload)
            ? parsedPayload
            : Array.isArray(parsedPayload?.items)
                ? parsedPayload.items
                : null;
        if (!items) {
            return res.status(400).json({
                success: false,
                message: "Import file must be a JSON array or an object with an `items` array.",
            });
        }
        let created = 0;
        let updated = 0;
        let failed = 0;
        const errors = [];
        const actorUserId = Number(req.user?.id || 0) || null;
        for (let index = 0; index < items.length; index += 1) {
            const rawRow = items[index];
            try {
                const row = normalizeImportProductRow(rawRow);
                const existing = await Product.findOne({
                    where: { slug: row.slug },
                    include: buildAdminProductIncludes(),
                });
                const basePrice = typeof row.price !== "undefined"
                    ? row.price
                    : Number(existing?.get?.("price") ?? 0);
                const normalizedSalePrice = normalizeImportedSalePrice(row.salePrice, basePrice);
                const existingCategoryIds = existing
                    ? resolveProductSelectedCategories(existing).map((category) => Number(category.id))
                    : [];
                const categorySelection = await resolveImportCategorySelection(row, {
                    mode: existing ? "update" : "create",
                    existingCategoryIds,
                    existingDefaultCategoryId: existing
                        ? parseOptionalPositiveId(existing.get?.("defaultCategoryId")) ??
                            parseOptionalPositiveId(existing.get?.("categoryId"))
                        : null,
                });
                if (existing) {
                    const beforeSnapshot = existing.get?.({ plain: true }) ?? existing;
                    const patch = {};
                    if (row.name)
                        patch.name = row.name;
                    patch.slug = row.slug;
                    if (typeof row.price !== "undefined")
                        patch.price = row.price;
                    if (typeof row.salePrice !== "undefined")
                        patch.salePrice = normalizedSalePrice ?? null;
                    if (typeof row.stock !== "undefined")
                        patch.stock = row.stock;
                    if (typeof row.status !== "undefined")
                        patch.status = row.status;
                    if (typeof row.published !== "undefined")
                        patch.isPublished = row.published;
                    if (categorySelection) {
                        patch.categoryId = categorySelection.categoryId;
                        patch.defaultCategoryId = categorySelection.defaultCategoryId;
                    }
                    if (typeof row.description !== "undefined")
                        patch.description = row.description;
                    if (typeof row.sku !== "undefined")
                        patch.sku = row.sku || null;
                    if (typeof row.barcode !== "undefined")
                        patch.barcode = row.barcode || null;
                    if (typeof row.imageUrls !== "undefined") {
                        patch.imagePaths = row.imageUrls;
                        patch.promoImagePath = row.imageUrls?.[0] || null;
                    }
                    if (typeof row.tags !== "undefined")
                        patch.tags = row.tags;
                    await sequelize.transaction(async (transaction) => {
                        await existing.update(patch, { transaction });
                        if (categorySelection) {
                            await syncProductCategoryAssignments(Number(existing.id), categorySelection.categoryIds, transaction);
                        }
                    });
                    await logProductActivity({
                        storeId: getAdminProductStoreId(existing),
                        entityId: Number(existing?.id || 0),
                        action: PRODUCT_ACTIVITY_LOG_ACTIONS.IMPORTED,
                        actorType: "admin",
                        actorId: actorUserId,
                        before: beforeSnapshot,
                        after: existing,
                        metadata: {
                            source: "import",
                            importFormat: "json",
                            lane: "admin",
                            importMode: "update",
                        },
                    });
                    updated += 1;
                    continue;
                }
                if (!row.name) {
                    throw new Error("New products require `name`.");
                }
                if (typeof row.price === "undefined") {
                    throw new Error("New products require `price`.");
                }
                const createdProduct = await sequelize.transaction(async (transaction) => {
                    const createdProduct = await Product.create({
                        name: row.name,
                        slug: row.slug,
                        description: row.description,
                        price: row.price,
                        salePrice: normalizedSalePrice ?? null,
                        stock: row.stock ?? 0,
                        categoryId: categorySelection?.categoryId ?? row.categoryId,
                        defaultCategoryId: categorySelection?.defaultCategoryId ?? null,
                        status: row.status || "active",
                        userId: req.user?.id ?? 0,
                        isPublished: row.published ?? true,
                        sku: row.sku ?? null,
                        barcode: row.barcode ?? null,
                        tags: row.tags ?? [],
                        promoImagePath: row.imageUrls?.[0] || null,
                        imagePaths: row.imageUrls ?? [],
                    }, { transaction });
                    if (categorySelection) {
                        await syncProductCategoryAssignments(Number(createdProduct.id), categorySelection.categoryIds, transaction);
                    }
                    return Product.findByPk(Number(createdProduct.id), {
                        include: buildAdminProductIncludes(),
                        transaction,
                    });
                });
                await logProductActivity({
                    storeId: getAdminProductStoreId(createdProduct),
                    entityId: Number(createdProduct?.id || 0),
                    action: PRODUCT_ACTIVITY_LOG_ACTIONS.IMPORTED,
                    actorType: "admin",
                    actorId: actorUserId,
                    after: createdProduct,
                    metadata: {
                        source: "import",
                        importFormat: "json",
                        lane: "admin",
                        importMode: "create",
                    },
                });
                created += 1;
            }
            catch (error) {
                failed += 1;
                errors.push({
                    row: index + 1,
                    slug: asOptionalString(rawRow?.slug ?? rawRow?.name),
                    message: error?.message || "Import row failed.",
                });
            }
        }
        return res.json({
            data: {
                totalRows: items.length,
                created,
                updated,
                failed,
                errors,
            },
        });
    }
    catch (err) {
        if (err?.status === 409) {
            return res.status(409).json({ message: err.message });
        }
        next(err);
    }
});
router.post("/bulk", requireAdmin, async (req, res, next) => {
    try {
        const { action, ids } = bulkActionSchema.parse(req.body);
        const uniqueIds = Array.from(new Set(ids.map((value) => Number(value))));
        if (uniqueIds.length === 0) {
            return res.status(400).json({ success: false, message: "ids must not be empty" });
        }
        let affected = 0;
        if (action === "delete") {
            const actorIsSuperAdmin = isSuperAdminRequest(req);
            const deletion = await deleteProductsSafely(uniqueIds);
            affected = deletion.affected;
            if (deletion.blockedIds.length > 0) {
                if (actorIsSuperAdmin) {
                    const archiveResult = await archiveProductsSafely(deletion.blockedIds);
                    return res.json({
                        success: true,
                        affected,
                        archived: archiveResult.affected,
                        archivedIds: archiveResult.archivedIds,
                        mode: archiveResult.affected > 0
                            ? affected > 0
                                ? "delete_and_archive"
                                : "archive_only"
                            : "delete",
                    });
                }
                const blockedLabel = deletion.blockedIds.length === 1
                    ? `Product #${deletion.blockedIds[0]} is`
                    : `${deletion.blockedIds.length} selected products are`;
                const deletedLabel = deletion.affected > 0
                    ? `${deletion.affected} product(s) deleted. `
                    : "";
                const message = `${deletedLabel}${blockedLabel} already used in orders, reviews, or suborders and cannot be deleted.`;
                return res.status(409).json({
                    success: false,
                    message,
                    affected,
                    blockedIds: deletion.blockedIds,
                });
            }
        }
        else {
            const nextPublished = action === "publish";
            if (nextPublished) {
                const reviewBoundProducts = await Product.findAll({
                    where: {
                        id: { [Op.in]: uniqueIds },
                        sellerSubmissionStatus: { [Op.in]: ["submitted", "needs_revision"] },
                    },
                    attributes: ["id", "sellerSubmissionStatus"],
                });
                reviewBoundProducts.forEach((product) => {
                    assertAdminPublishAllowed(product, {
                        nextPublished,
                        route: "bulk",
                    });
                });
            }
            const [updatedCount] = await Product.update({ isPublished: nextPublished }, { where: { id: { [Op.in]: uniqueIds } } });
            affected = Number(updatedCount || 0);
        }
        return res.json({ success: true, affected });
    }
    catch (err) {
        next(err);
    }
});
router.post("/:id/duplicate", requireAdmin, async (req, res, next) => {
    try {
        const idNum = parseId(req.params.id);
        if (!idNum)
            return res.status(400).json({ message: "Invalid id" });
        const product = await Product.findByPk(idNum, {
            include: buildAdminProductIncludes(),
        });
        if (!product)
            return res.status(404).json({ message: "Not found" });
        const beforeSnapshot = product.get?.({ plain: true }) ?? product;
        const plain = product.get ? product.get({ plain: true }) : product;
        const priceFields = resolveAdminPriceFields(plain);
        const sourceCategoryIds = resolveProductSelectedCategories(plain)
            .map((category) => Number(category?.id))
            .filter((value) => Number.isInteger(value) && value > 0);
        const defaultCategoryId = parseOptionalPositiveId(plain?.defaultCategoryId) ??
            parseOptionalPositiveId(plain?.categoryId);
        const nextCategoryIds = sourceCategoryIds.length > 0
            ? sourceCategoryIds
            : defaultCategoryId
                ? [defaultCategoryId]
                : [];
        const nextDefaultCategoryId = defaultCategoryId && nextCategoryIds.includes(defaultCategoryId)
            ? defaultCategoryId
            : nextCategoryIds[0] ?? null;
        const nextSlug = await buildUniqueProductSlug(`${String(plain?.slug || plain?.name || `product-${idNum}`).trim()}-copy`);
        const duplicateStoreOwnership = await resolveAdminProductStoreOwnership(parseOptionalPositiveId(plain?.storeId));
        const duplicateOwnerId = duplicateStoreOwnership?.ownerUserId ||
            Number(req.user?.id || 0) ||
            Number(plain?.userId || 0);
        const imagePaths = normalizeImagePathList(plain?.imagePaths);
        const promoImagePath = normalizeUploadsUrl(plain?.promoImagePath) || imagePaths[0] || null;
        const duplicated = await sequelize.transaction(async (transaction) => {
            const created = await Product.create({
                name: `${String(plain?.name || `Product ${idNum}`).trim()} (Copy)`,
                slug: nextSlug,
                sku: null,
                barcode: null,
                price: priceFields.price,
                salePrice: priceFields.salePrice,
                stock: Number(plain?.stock || 0),
                userId: duplicateOwnerId,
                storeId: duplicateStoreOwnership?.storeId ?? null,
                categoryId: nextDefaultCategoryId,
                defaultCategoryId: nextDefaultCategoryId,
                status: String(plain?.status || "draft").trim().toLowerCase() || "draft",
                isPublished: false,
                sellerSubmissionStatus: "none",
                sellerSubmittedAt: null,
                sellerSubmittedByUserId: null,
                sellerRevisionRequestedAt: null,
                sellerRevisionRequestedByUserId: null,
                sellerRevisionNote: null,
                description: plain?.description ?? null,
                promoImagePath,
                imagePaths,
                tags: plain?.tags ?? [],
                seo: plain?.seo ?? null,
                weight: plain?.weight ?? null,
                notes: plain?.notes ?? null,
                parentSku: plain?.parentSku ?? null,
                condition: plain?.condition ?? null,
                length: plain?.length ?? null,
                width: plain?.width ?? null,
                height: plain?.height ?? null,
                dangerousProduct: Boolean(plain?.dangerousProduct),
                preOrder: Boolean(plain?.preOrder),
                preorderDays: plain?.preorderDays ?? null,
                youtubeLink: plain?.youtubeLink ?? null,
                variations: plain?.variations ?? null,
                wholesale: plain?.wholesale ?? null,
            }, { transaction });
            if (nextCategoryIds.length > 0) {
                await syncProductCategoryAssignments(Number(created.id), nextCategoryIds, transaction);
            }
            return Product.findByPk(Number(created.id), {
                include: buildAdminProductIncludes(),
                transaction,
            });
        });
        const storeReadinessById = await loadAdminStoreOperationalReadinessByIds([
            getAdminProductStoreId(duplicated),
        ]);
        await logProductActivity({
            storeId: getAdminProductStoreId(duplicated),
            entityId: Number(duplicated?.id || 0),
            action: PRODUCT_ACTIVITY_LOG_ACTIONS.DUPLICATED,
            actorType: "admin",
            actorId: Number(req.user?.id || 0) || null,
            before: beforeSnapshot,
            after: duplicated,
            metadata: {
                source: "duplicate",
                lane: "admin",
                sourceProductId: idNum,
                sourceProductName: String(plain?.name || "").trim() || null,
            },
        });
        return res.status(201).json({
            data: await toAdminProductDetailWithAttributeWarnings(duplicated, storeReadinessById.get(getAdminProductStoreId(duplicated)) || null),
        });
    }
    catch (err) {
        next(err);
    }
});
// GET /api/admin/products/:id
router.get("/:id", async (req, res, next) => {
    try {
        const idNum = parseId(String(asSingle(req.params.id) ?? ""));
        if (!idNum)
            return res.status(400).json({ success: false, message: "Invalid id" });
        const p = await Product.findByPk(idNum, {
            include: buildAdminProductIncludes(),
        });
        if (!p)
            return res.status(404).json({ success: false, message: "Not found" });
        const storeReadinessById = await loadAdminStoreOperationalReadinessByIds([
            getAdminProductStoreId(p),
        ]);
        res.json({
            data: await toAdminProductDetailWithAttributeWarnings(p, storeReadinessById.get(getAdminProductStoreId(p)) || null),
        });
    }
    catch (err) {
        next(err);
    }
});
router.post("/", requireAdmin, async (req, res, next) => {
    try {
        const body = createSchema.parse(req.body);
        const storeOwnership = await resolveAdminProductStoreOwnership(body.storeId ?? null);
        const categorySelection = await resolveCategorySelection(body, { mode: "create" });
        const resolvedProductType = normalizeProductType(body.productType);
        const isWeightless = resolvedProductType === "digital" || resolvedProductType === "service";
        const weightUnit = body.weightUnit === "g" ? "g" : "kg";
        const weightInGrams = isWeightless
            ? 0
            : typeof body.weight === "number" && Number.isFinite(body.weight)
                ? weightUnit === "g"
                    ? Math.round(body.weight)
                    : Math.round(body.weight * 1000)
                : null;
        const rawLength = isWeightless ? 0 : body.length ?? body.dimensions?.length ?? null;
        const rawWidth = isWeightless ? 0 : body.width ?? body.dimensions?.width ?? null;
        const rawHeight = isWeightless ? 0 : body.height ?? body.dimensions?.height ?? null;
        const seoWithType = mergeProductTypeMetadataIntoSeo(sanitizeAdminProductSeo(body.seo), {
            productType: resolvedProductType,
            digitalAssetUrl: body.digitalAssetUrl,
            digitalInstructions: body.digitalInstructions,
            serviceDeliveryType: body.serviceDeliveryType,
            serviceDuration: body.serviceDuration,
            serviceInstructions: body.serviceInstructions,
            serviceContactWhatsapp: body.serviceContactWhatsapp,
        });
        const seo = mergeAdminExtendedMetadataIntoSeo(seoWithType, {
            brand: body.brand,
            lowStockThreshold: body.lowStockThreshold,
            weightDisplay: isWeightless
                ? null
                : typeof body.weight === "number" && Number.isFinite(body.weight)
                    ? body.weight
                    : null,
            weightUnit,
            dimensionsDisplay: isWeightless || (rawLength == null && rawWidth == null && rawHeight == null)
                ? null
                : {
                    length: rawLength,
                    width: rawWidth,
                    height: rawHeight,
                    unit: body.dimensions?.unit || "cm",
                },
            mediaDetails: sanitizeAdminMediaDetails(body.mediaDetails),
        });
        const variations = await sanitizeAdminProductVariations(body.variations);
        if (variations) {
            await assertAdminVariationRuntimeValid(variations, {
                storeId: storeOwnership?.storeId ?? null,
            });
        }
        const name = body.name.trim();
        const slug = await resolveUniqueAdminProductSlug(body.slug || name);
        const imageUrls = body.imageUrls?.length
            ? body.imageUrls
            : body.imageUrl
                ? [body.imageUrl]
                : [];
        const created = await sequelize.transaction(async (transaction) => {
            const nextProduct = await Product.create({
                name,
                slug,
                description: body.description,
                price: body.price,
                salePrice: body.salePrice ?? null,
                categoryId: categorySelection?.categoryId ?? body.categoryId,
                defaultCategoryId: categorySelection?.defaultCategoryId ?? null,
                stock: body.stock ?? 0,
                sku: body.sku ?? null,
                barcode: body.barcode ?? null,
                tags: body.tags ?? [],
                seo,
                promoImagePath: imageUrls[0] || null,
                imagePaths: imageUrls,
                variations,
                weight: weightInGrams,
                notes: body.notes ?? null,
                length: rawLength == null ? null : Math.round(rawLength),
                width: rawWidth == null ? null : Math.round(rawWidth),
                height: rawHeight == null ? null : Math.round(rawHeight),
                status: body.status || "active",
                userId: storeOwnership?.ownerUserId ?? (req.user?.id ?? 0),
                storeId: storeOwnership?.storeId ?? null,
                isPublished: body.status === "draft" ? false : (body.published ?? true),
            }, { transaction });
            if (categorySelection) {
                await syncProductCategoryAssignments(Number(nextProduct.id), categorySelection.categoryIds, transaction);
            }
            return Product.findByPk(Number(nextProduct.id), {
                include: buildAdminProductIncludes(),
                transaction,
            });
        });
        const storeReadinessById = await loadAdminStoreOperationalReadinessByIds([
            getAdminProductStoreId(created),
        ]);
        await logProductActivity({
            storeId: getAdminProductStoreId(created),
            entityId: Number(created?.id || 0),
            action: PRODUCT_ACTIVITY_LOG_ACTIONS.CREATED,
            actorType: "admin",
            actorId: Number(req.user?.id || 0) || null,
            after: created,
            metadata: {
                source: "manual",
                lane: "admin",
            },
        });
        return res.status(201).json({
            data: await toAdminProductDetailWithAttributeWarnings(created, storeReadinessById.get(getAdminProductStoreId(created)) || null),
        });
    }
    catch (err) {
        if (err?.status === 400) {
            return res.status(400).json({
                message: err.message,
                ...(err?.code ? { code: err.code } : {}),
                ...(Array.isArray(err?.issues) ? { issues: err.issues } : {}),
            });
        }
        if (err?.status === 409) {
            return res.status(409).json({ message: err.message });
        }
        if (err?.name === "SequelizeUniqueConstraintError") {
            return res.status(409).json({ message: "Slug already exists" });
        }
        next(err);
    }
});
router.patch("/:id", requireAdmin, async (req, res, next) => {
    try {
        const { id } = req.params;
        const idNum = parseId(id);
        if (!idNum)
            return res.status(400).json({ message: "Invalid id" });
        const body = updateSchema.parse(req.body);
        const nextStoreOwnership = typeof body.storeId !== "undefined"
            ? await resolveAdminProductStoreOwnership(body.storeId ?? null)
            : null;
        const product = await Product.findByPk(idNum, {
            include: buildAdminProductIncludes(),
        });
        if (!product) {
            return res.status(404).json({ message: "Not found" });
        }
        const nextVariationStoreId = typeof body.storeId !== "undefined"
            ? nextStoreOwnership?.storeId ?? null
            : parseOptionalPositiveId(product.get?.("storeId")) ??
                parseOptionalPositiveId(product.storeId);
        const variations = typeof body.variations !== "undefined"
            ? await sanitizeAdminProductVariations(body.variations)
            : undefined;
        if (variations) {
            await assertAdminVariationRuntimeValid(variations, {
                storeId: nextVariationStoreId,
            });
        }
        const beforeSnapshot = product.get?.({ plain: true }) ?? product;
        const currentSubmissionStatus = normalizeSellerSubmissionStatus(product.get?.("sellerSubmissionStatus") ?? product.sellerSubmissionStatus);
        const existingSeo = product.get?.("seo");
        const existingSeoObj = existingSeo && typeof existingSeo === "object" && !Array.isArray(existingSeo)
            ? existingSeo
            : {};
        const existingProductTypeMetadata = getProductTypeMetadata(product.get?.({ plain: true }) ?? product);
        const nextProductType = typeof body.productType !== "undefined"
            ? normalizeProductType(body.productType)
            : existingProductTypeMetadata.productType;
        const isWeightlessUpdate = nextProductType === "digital" || nextProductType === "service";
        const weightUnitUpdate = body.weightUnit === "g" || body.weightUnit === "kg"
            ? body.weightUnit
            : existingSeoObj.weightUnit === "g"
                ? "g"
                : "kg";
        const hasAnySeoOrMetaUpdate = typeof body.seo !== "undefined" ||
            typeof body.productType !== "undefined" ||
            typeof body.digitalAssetUrl !== "undefined" ||
            typeof body.digitalInstructions !== "undefined" ||
            typeof body.serviceDeliveryType !== "undefined" ||
            typeof body.serviceDuration !== "undefined" ||
            typeof body.serviceInstructions !== "undefined" ||
            typeof body.serviceContactWhatsapp !== "undefined" ||
            typeof body.brand !== "undefined" ||
            typeof body.lowStockThreshold !== "undefined" ||
            typeof body.weight !== "undefined" ||
            typeof body.weightUnit !== "undefined" ||
            typeof body.length !== "undefined" ||
            typeof body.width !== "undefined" ||
            typeof body.height !== "undefined" ||
            typeof body.dimensions !== "undefined" ||
            typeof body.mediaDetails !== "undefined";
        const seoBaseForUpdate = hasAnySeoOrMetaUpdate
            ? mergeProductTypeMetadataIntoSeo(sanitizeAdminProductSeo(typeof body.seo !== "undefined"
                ? mergeAdminProductSeoInput(existingSeo, body.seo)
                : existingSeo), {
                productType: nextProductType,
                digitalAssetUrl: typeof body.digitalAssetUrl !== "undefined"
                    ? body.digitalAssetUrl
                    : existingProductTypeMetadata.digitalAssetUrl,
                digitalInstructions: typeof body.digitalInstructions !== "undefined"
                    ? body.digitalInstructions
                    : existingProductTypeMetadata.digitalInstructions,
                serviceDeliveryType: typeof body.serviceDeliveryType !== "undefined"
                    ? body.serviceDeliveryType
                    : existingProductTypeMetadata.serviceDeliveryType,
                serviceDuration: typeof body.serviceDuration !== "undefined"
                    ? body.serviceDuration
                    : existingProductTypeMetadata.serviceDuration,
                serviceInstructions: typeof body.serviceInstructions !== "undefined"
                    ? body.serviceInstructions
                    : existingProductTypeMetadata.serviceInstructions,
                serviceContactWhatsapp: typeof body.serviceContactWhatsapp !== "undefined"
                    ? body.serviceContactWhatsapp
                    : existingProductTypeMetadata.serviceContactWhatsapp,
            })
            : undefined;
        const nextLengthVal = typeof body.length !== "undefined"
            ? body.length
            : typeof body.dimensions?.length !== "undefined"
                ? body.dimensions.length
                : undefined;
        const nextWidthVal = typeof body.width !== "undefined"
            ? body.width
            : typeof body.dimensions?.width !== "undefined"
                ? body.dimensions.width
                : undefined;
        const nextHeightVal = typeof body.height !== "undefined"
            ? body.height
            : typeof body.dimensions?.height !== "undefined"
                ? body.dimensions.height
                : undefined;
        const seo = hasAnySeoOrMetaUpdate
            ? mergeAdminExtendedMetadataIntoSeo({
                ...existingSeoObj,
                ...(seoBaseForUpdate && typeof seoBaseForUpdate === "object"
                    ? seoBaseForUpdate
                    : {}),
            }, {
                brand: typeof body.brand !== "undefined" ? body.brand : undefined,
                lowStockThreshold: typeof body.lowStockThreshold !== "undefined"
                    ? body.lowStockThreshold
                    : undefined,
                weightDisplay: isWeightlessUpdate
                    ? null
                    : typeof body.weight !== "undefined"
                        ? body.weight
                        : undefined,
                weightUnit: weightUnitUpdate,
                dimensionsDisplay: isWeightlessUpdate
                    ? null
                    : typeof nextLengthVal !== "undefined" ||
                        typeof nextWidthVal !== "undefined" ||
                        typeof nextHeightVal !== "undefined"
                        ? {
                            length: nextLengthVal ?? existingSeoObj.dimensionsDisplay?.length ?? null,
                            width: nextWidthVal ?? existingSeoObj.dimensionsDisplay?.width ?? null,
                            height: nextHeightVal ?? existingSeoObj.dimensionsDisplay?.height ?? null,
                            unit: body.dimensions?.unit || existingSeoObj.dimensionsDisplay?.unit || "cm",
                        }
                        : undefined,
                mediaDetails: typeof body.mediaDetails !== "undefined"
                    ? sanitizeAdminMediaDetails(body.mediaDetails) ?? {}
                    : undefined,
            })
            : undefined;
        const existingCategoryIds = resolveProductSelectedCategories(product).map((category) => Number(category.id));
        const categorySelection = await resolveCategorySelection(body, {
            mode: "update",
            existingCategoryIds,
            existingDefaultCategoryId: parseOptionalPositiveId(product.get?.("defaultCategoryId")) ??
                parseOptionalPositiveId(product.get?.("categoryId")),
        });
        const patch = {};
        if (body.name) {
            patch.name = body.name;
        }
        if (body.price !== undefined)
            patch.price = body.price;
        if (body.salePrice !== undefined)
            patch.salePrice = body.salePrice;
        if (body.stock !== undefined)
            patch.stock = body.stock;
        if (typeof body.storeId !== "undefined") {
            patch.storeId = nextStoreOwnership?.storeId ?? null;
            patch.userId = nextStoreOwnership?.ownerUserId ?? Number(req.user?.id || 0);
        }
        if (categorySelection) {
            patch.categoryId = categorySelection.categoryId;
            patch.defaultCategoryId = categorySelection.defaultCategoryId;
        }
        if (body.description !== undefined)
            patch.description = body.description;
        if (body.sku !== undefined)
            patch.sku = body.sku || null;
        if (body.barcode !== undefined)
            patch.barcode = body.barcode || null;
        if (body.tags !== undefined)
            patch.tags = body.tags;
        if (typeof seo !== "undefined")
            patch.seo = seo;
        if (typeof variations !== "undefined")
            patch.variations = variations;
        if (isWeightlessUpdate) {
            patch.weight = 0;
            patch.length = 0;
            patch.width = 0;
            patch.height = 0;
        }
        else {
            if (body.weight !== undefined) {
                patch.weight =
                    body.weight === null
                        ? null
                        : weightUnitUpdate === "g"
                            ? Math.round(body.weight)
                            : Math.round(body.weight * 1000);
            }
            if (nextLengthVal !== undefined) {
                patch.length = nextLengthVal === null ? null : Math.round(nextLengthVal);
            }
            if (nextWidthVal !== undefined) {
                patch.width = nextWidthVal === null ? null : Math.round(nextWidthVal);
            }
            if (nextHeightVal !== undefined) {
                patch.height = nextHeightVal === null ? null : Math.round(nextHeightVal);
            }
        }
        if (body.notes !== undefined)
            patch.notes = body.notes;
        if (body.imageUrls !== undefined) {
            patch.imagePaths = body.imageUrls;
            patch.promoImagePath = body.imageUrls?.[0] || null;
        }
        else if (body.imageUrl !== undefined) {
            patch.promoImagePath = body.imageUrl;
            patch.imagePaths = body.imageUrl ? [body.imageUrl] : [];
        }
        if (body.status !== undefined) {
            patch.status = body.status;
            if (body.status === "draft") {
                patch.isPublished = false;
            }
        }
        if (body.published !== undefined && body.status !== "draft") {
            const publishGatePatch = assertAdminPublishAllowed(product, {
                nextPublished: body.published,
                route: "update",
                nextStatus: typeof body.status === "string" ? body.status : undefined,
            });
            patch.isPublished = body.published;
            if (publishGatePatch.patch) {
                Object.assign(patch, publishGatePatch.patch);
            }
        }
        if (body.slug !== undefined) {
            const normalizedSlug = String(body.slug || "").trim();
            const currentSlug = String(product.get?.("slug") || "").trim();
            if (normalizedSlug && slugify(normalizedSlug) !== currentSlug) {
                patch.slug = await resolveUniqueAdminProductSlug(normalizedSlug, idNum);
            }
        }
        const updated = await sequelize.transaction(async (transaction) => {
            await product.update(patch, { transaction });
            if (categorySelection) {
                await syncProductCategoryAssignments(idNum, categorySelection.categoryIds, transaction);
            }
            return Product.findByPk(idNum, {
                include: buildAdminProductIncludes(),
                transaction,
            });
        });
        const storeReadinessById = await loadAdminStoreOperationalReadinessByIds([
            getAdminProductStoreId(updated),
        ]);
        const actorUserId = Number(req.user?.id || 0) || null;
        await logProductActivity({
            storeId: getAdminProductStoreId(updated),
            entityId: idNum,
            action: PRODUCT_ACTIVITY_LOG_ACTIONS.UPDATED,
            actorType: "admin",
            actorId: actorUserId,
            before: beforeSnapshot,
            after: updated,
            metadata: {
                source: "manual",
                lane: "admin",
            },
        });
        if (body.published === true) {
            const finalPublished = Boolean(updated?.get?.("isPublished") ??
                updated?.get?.("published") ??
                updated?.isPublished ??
                patch.isPublished);
            if (currentSubmissionStatus === "submitted") {
                await logProductActivity({
                    storeId: getAdminProductStoreId(updated),
                    entityId: idNum,
                    action: PRODUCT_ACTIVITY_LOG_ACTIONS.REVIEW_APPROVED,
                    actorType: "admin",
                    actorId: actorUserId,
                    before: beforeSnapshot,
                    after: updated,
                    metadata: {
                        source: "manual",
                        lane: "admin",
                    },
                });
            }
            if (finalPublished) {
                await logProductActivity({
                    storeId: getAdminProductStoreId(updated),
                    entityId: idNum,
                    action: PRODUCT_ACTIVITY_LOG_ACTIONS.PUBLISHED,
                    actorType: "admin",
                    actorId: actorUserId,
                    before: beforeSnapshot,
                    after: updated,
                    metadata: {
                        source: "manual",
                        lane: "admin",
                    },
                });
            }
        }
        else if (body.published === false) {
            await logProductActivity({
                storeId: getAdminProductStoreId(updated),
                entityId: idNum,
                action: PRODUCT_ACTIVITY_LOG_ACTIONS.UNPUBLISHED,
                actorType: "admin",
                actorId: actorUserId,
                before: beforeSnapshot,
                after: updated,
                metadata: {
                    source: "manual",
                    lane: "admin",
                },
            });
        }
        return res.json({
            data: await toAdminProductDetailWithAttributeWarnings(updated, storeReadinessById.get(getAdminProductStoreId(updated)) || null),
        });
    }
    catch (err) {
        if (err?.status === 400) {
            return res.status(400).json({
                message: err.message,
                ...(err?.code ? { code: err.code } : {}),
                ...(Array.isArray(err?.issues) ? { issues: err.issues } : {}),
            });
        }
        if (err?.name === "SequelizeUniqueConstraintError") {
            return res.status(409).json({ message: "Slug already exists" });
        }
        next(err);
    }
});
router.patch("/:id/revision-request", requireAdmin, async (req, res, next) => {
    try {
        const idNum = parseId(req.params.id);
        if (!idNum)
            return res.status(400).json({ message: "Invalid id" });
        const { note } = requestRevisionSchema.parse(req.body);
        const product = await Product.findByPk(idNum, {
            include: buildAdminProductIncludes(),
        });
        if (!product)
            return res.status(404).json({ message: "Not found" });
        const beforeSnapshot = product.get?.({ plain: true }) ?? product;
        const currentSubmissionStatus = normalizeSellerSubmissionStatus(product.get?.("sellerSubmissionStatus") ?? product.sellerSubmissionStatus);
        if (currentSubmissionStatus !== "submitted") {
            return res.status(409).json({
                message: "Only submitted seller products can be moved into revision.",
            });
        }
        const updated = await sequelize.transaction(async (transaction) => {
            await product.update({
                sellerSubmissionStatus: "needs_revision",
                sellerRevisionRequestedAt: new Date(),
                sellerRevisionRequestedByUserId: req.user?.id ?? null,
                sellerRevisionNote: note ?? null,
            }, { transaction });
            return Product.findByPk(idNum, {
                include: buildAdminProductIncludes(),
                transaction,
            });
        });
        const storeReadinessById = await loadAdminStoreOperationalReadinessByIds([
            getAdminProductStoreId(updated),
        ]);
        await logProductActivity({
            storeId: getAdminProductStoreId(updated),
            entityId: idNum,
            action: PRODUCT_ACTIVITY_LOG_ACTIONS.REVIEW_REJECTED,
            actorType: "admin",
            actorId: Number(req.user?.id || 0) || null,
            before: beforeSnapshot,
            after: updated,
            metadata: {
                source: "manual",
                lane: "admin",
                note: note ?? null,
            },
        });
        return res.json({
            data: await toAdminProductDetailWithAttributeWarnings(updated, storeReadinessById.get(getAdminProductStoreId(updated)) || null),
        });
    }
    catch (err) {
        if (err?.name === "ZodError") {
            return res.status(400).json({ message: err.issues?.[0]?.message || "Invalid payload" });
        }
        next(err);
    }
});
router.patch("/:id/published", requireAdmin, async (req, res, next) => {
    try {
        const idNum = parseId(req.params.id);
        if (!idNum)
            return res.status(400).json({ message: "Invalid id" });
        const { published } = updatePublishedSchema.parse(req.body);
        const product = await Product.findByPk(idNum);
        if (!product)
            return res.status(404).json({ message: "Not found" });
        const beforeSnapshot = product.get?.({ plain: true }) ?? product;
        const currentSubmissionStatus = normalizeSellerSubmissionStatus(product.get?.("sellerSubmissionStatus") ?? product.sellerSubmissionStatus);
        const publishGatePatch = assertAdminPublishAllowed(product, {
            nextPublished: published,
            route: "toggle",
        });
        await product.update({
            isPublished: published,
            ...(publishGatePatch.patch || {}),
        });
        const afterSnapshot = product.get?.({ plain: true }) ?? product;
        const finalPublished = Boolean(product.get?.("isPublished") ?? product.get?.("published") ?? published);
        if (!published || finalPublished) {
            await logProductActivity({
                storeId: getAdminProductStoreId(product),
                entityId: idNum,
                action: finalPublished
                    ? PRODUCT_ACTIVITY_LOG_ACTIONS.PUBLISHED
                    : PRODUCT_ACTIVITY_LOG_ACTIONS.UNPUBLISHED,
                actorType: "admin",
                actorId: Number(req.user?.id || 0) || null,
                before: beforeSnapshot,
                after: afterSnapshot,
                metadata: {
                    source: "manual",
                    lane: "admin",
                },
            });
        }
        if (published && currentSubmissionStatus === "submitted") {
            await logProductActivity({
                storeId: getAdminProductStoreId(product),
                entityId: idNum,
                action: PRODUCT_ACTIVITY_LOG_ACTIONS.REVIEW_APPROVED,
                actorType: "admin",
                actorId: Number(req.user?.id || 0) || null,
                before: beforeSnapshot,
                after: afterSnapshot,
                metadata: {
                    source: "manual",
                    lane: "admin",
                },
            });
        }
        return res.json({
            data: {
                id: idNum,
                published: Boolean(product.get?.("published") ?? product.get?.("isPublished") ?? published),
                status: String(product.get?.("status") ?? product.status ?? ""),
                sellerSubmission: serializeAdminSellerSubmission(product.get?.({ plain: true }) ?? product),
            },
        });
    }
    catch (err) {
        if (err?.status === 409) {
            return res.status(409).json({ message: err.message });
        }
        next(err);
    }
});
router.delete("/:id", requireAdmin, async (req, res, next) => {
    try {
        const { id } = req.params;
        const idNum = parseId(id);
        if (!idNum)
            return res.status(400).json({ message: "Invalid id" });
        const product = await Product.findByPk(idNum);
        if (!product)
            return res.status(404).json({ message: "Not found" });
        const beforeSnapshot = product.get?.({ plain: true }) ?? product;
        const actorUserId = Number(req.user?.id || 0) || null;
        const deletion = await deleteProductsSafely([idNum]);
        if (deletion.blockedIds.length > 0) {
            if (isSuperAdminRequest(req)) {
                const archiveResult = await archiveProductsSafely([idNum]);
                const archivedProduct = await Product.findByPk(idNum);
                await logProductActivity({
                    storeId: getAdminProductStoreId(product),
                    entityId: idNum,
                    action: PRODUCT_ACTIVITY_LOG_ACTIONS.ARCHIVED,
                    actorType: "admin",
                    actorId: actorUserId,
                    before: beforeSnapshot,
                    after: archivedProduct,
                    metadata: {
                        source: "manual",
                        lane: "admin",
                        archiveReason: "ORDER_OR_REVIEW_HISTORY",
                    },
                });
                return res.json({
                    ok: true,
                    archived: true,
                    archivedCount: archiveResult.affected,
                    archivedIds: archiveResult.archivedIds,
                    message: "This product is already used in transaction history, so it was hidden from the catalog instead of being deleted.",
                });
            }
            return res.status(409).json({
                message: "This product is already used in orders, reviews, or suborders and cannot be deleted.",
            });
        }
        if (deletion.affected <= 0) {
            return res.status(409).json({
                message: "Delete failed. Please try again.",
            });
        }
        await logProductActivity({
            storeId: getAdminProductStoreId(product),
            entityId: idNum,
            action: PRODUCT_ACTIVITY_LOG_ACTIONS.DELETED,
            actorType: "admin",
            actorId: actorUserId,
            before: beforeSnapshot,
            after: null,
            metadata: {
                source: "manual",
                lane: "admin",
            },
        });
        return res.json({ ok: true });
    }
    catch (err) {
        next(err);
    }
});
export default router;
