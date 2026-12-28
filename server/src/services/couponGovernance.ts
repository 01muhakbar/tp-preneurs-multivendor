import { Op } from "sequelize";
import type { CouponScopeType } from "../models/Coupon.js";
import { Order, Suborder } from "../models/index.js";

export const COUPON_SCOPE_TYPES: CouponScopeType[] = ["PLATFORM", "STORE"];

export type CouponGovernanceScope = {
  scopeType: CouponScopeType;
  storeId: number | null;
  ownership: "ADMIN_PLATFORM" | "SELLER_STORE_ADMIN_GOVERNED";
};

const getPlain = (value: any) => (typeof value?.get === "function" ? value.get({ plain: true }) : value);

const toFiniteNumber = (value: any): number | null => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const toFiniteInteger = (value: any, fallback = 0): number => {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.max(0, Math.round(parsed));
};

const toIso = (value: any): string | null => {
  if (!value) return null;
  const parsed = new Date(String(value));
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
};

export const normalizeCouponAssetUrl = (value: any): string | null => {
  const text = String(value || "").trim();
  if (!text) return null;
  if (/^https?:\/\//i.test(text) || text.startsWith("/uploads/")) return text;
  if (text.startsWith("uploads/")) return `/${text}`;
  return null;
};

export const normalizeCouponScopeType = (value: any): CouponScopeType => {
  const normalized = String(value || "").trim().toUpperCase();
  return normalized === "STORE" ? "STORE" : "PLATFORM";
};

export const resolveCouponGovernanceScope = (coupon: any): CouponGovernanceScope => {
  const plain = getPlain(coupon);
  const storeId = toFiniteNumber(
    plain?.storeId ?? plain?.store_id ?? plain?.store?.id ?? null
  );
  const scopeType = normalizeCouponScopeType(
    plain?.scopeType ?? plain?.scope_type ?? (storeId ? "STORE" : "PLATFORM")
  );
  return {
    scopeType,
    storeId: scopeType === "STORE" ? storeId : null,
    ownership: scopeType === "STORE" ? "SELLER_STORE_ADMIN_GOVERNED" : "ADMIN_PLATFORM",
  };
};

export const getCouponTimeWindow = (coupon: any) => {
  const plain = getPlain(coupon);
  const startsAt = toIso(plain?.startsAt ?? plain?.starts_at ?? null);
  const expiresAt = toIso(plain?.expiresAt ?? plain?.expires_at ?? null);
  const now = Date.now();
  const started = !startsAt || Date.parse(startsAt) <= now;
  const expired = Boolean(expiresAt && Date.parse(expiresAt) < now);
  return {
    startsAt,
    expiresAt,
    started,
    expired,
  };
};

export const serializeCouponStoreSummary = (coupon: any) => {
  const plain = getPlain(coupon);
  const store = plain?.store;
  const storeId = toFiniteNumber(store?.id ?? plain?.storeId ?? plain?.store_id ?? null);
  if (!storeId) return null;
  return {
    id: storeId,
    name: String(store?.name || "").trim() || `Store #${storeId}`,
    slug: String(store?.slug || "").trim() || null,
    status: String(store?.status || "").trim().toUpperCase() || null,
  };
};

export const serializeAdminCouponGovernance = (coupon: any) => {
  const scope = resolveCouponGovernanceScope(coupon);
  const store = serializeCouponStoreSummary(coupon);
  return {
    scopeType: scope.scopeType,
    storeId: scope.storeId,
    ownership: scope.ownership,
    sellerEditable: scope.scopeType === "STORE",
    adminManaged: true,
    clientVisibleWhenValid: true,
    store,
    notes:
      scope.scopeType === "STORE"
        ? [
            "Store-scoped coupon only applies to the linked store.",
            "Admin can review, disable, or override seller coupons.",
          ]
        : [
            "Platform coupon is owned by admin.",
            "Platform coupon can apply across storefront according to validation rules.",
          ],
  };
};

export const serializePublicCouponScope = (coupon: any) => {
  const scope = resolveCouponGovernanceScope(coupon);
  return {
    scopeType: scope.scopeType,
    storeId: scope.storeId,
  };
};

export const serializePublicCouponSnapshot = (coupon: any) => {
  const plain = getPlain(coupon);
  const scope = serializePublicCouponScope(plain);
  const timeWindow = getCouponTimeWindow(plain);
  const store = serializeCouponStoreSummary(plain);
  const applicabilityNote =
    scope.scopeType === "STORE"
      ? store?.name
        ? `Valid only for ${store.name}.`
        : "Valid only for its linked store."
      : "Valid for eligible storefront orders.";
  return {
    id: toFiniteNumber(plain?.id ?? null),
    code: String(plain?.code || "").trim().toUpperCase(),
    campaignName:
      String(plain?.campaignName ?? plain?.campaign_name ?? plain?.code ?? "").trim() || null,
    discountType: plain?.discountType === "fixed" ? "fixed" : "percent",
    amount: toFiniteInteger(plain?.amount, 0),
    minSpend: toFiniteInteger(plain?.minSpend, 0),
    scopeType: scope.scopeType,
    storeId: scope.storeId,
    store,
    bannerImageUrl: normalizeCouponAssetUrl(plain?.bannerImageUrl ?? plain?.banner_image_url ?? null),
    published: Boolean(plain?.active),
    scopeLabel: scope.scopeType === "STORE" ? "Store coupon" : "Platform coupon",
    applicabilityNote,
    status: {
      code: "ACTIVE",
      label: "Active",
      tone: "emerald",
    },
    isPubliclyRedeemable: true,
    startsAt: timeWindow.startsAt,
    expiresAt: timeWindow.expiresAt,
    createdAt: toIso(plain?.createdAt ?? null),
    updatedAt: toIso(plain?.updatedAt ?? null),
  };
};

export type CouponUsageStats = {
  usedCount: number;
  totalDiscountGiven: number;
};

export const aggregateCouponUsageForCoupons = async (
  coupons: Array<{ id?: number | null; code?: string | null; storeId?: number | null; scopeType?: string | null }>
): Promise<Map<number, CouponUsageStats>> => {
  const result = new Map<number, CouponUsageStats>();
  if (!Array.isArray(coupons) || coupons.length === 0) return result;

  const idToCoupon = new Map<number, { id: number; code: string; storeId: number | null; scopeType: string }>();
  const codeToId = new Map<string, number>();

  for (const raw of coupons) {
    const plain = getPlain(raw);
    const id = Number(plain?.id || 0);
    const code = String(plain?.code || "").trim().toUpperCase();
    if (!Number.isFinite(id) || id <= 0) continue;
    const scope = resolveCouponGovernanceScope(plain);
    idToCoupon.set(id, { id, code, storeId: scope.storeId, scopeType: scope.scopeType });
    if (code) codeToId.set(code, id);
    result.set(id, { usedCount: 0, totalDiscountGiven: 0 });
  }

  const couponIds = Array.from(idToCoupon.keys());
  const couponCodes = Array.from(codeToId.keys());
  if (!couponIds.length && !couponCodes.length) return result;

  const countedOrderIdsByCoupon = new Map<number, Set<number>>();
  const markCounted = (couponId: number, orderId: number | null, discountAmount: number) => {
    const entry = result.get(couponId);
    if (!entry) return;
    entry.usedCount += 1;
    entry.totalDiscountGiven += Math.max(0, Math.round(Number(discountAmount || 0)));
    if (orderId && orderId > 0) {
      let set = countedOrderIdsByCoupon.get(couponId);
      if (!set) {
        set = new Set<number>();
        countedOrderIdsByCoupon.set(couponId, set);
      }
      set.add(orderId);
    }
  };

  try {
    const suborderOr: any[] = [];
    if (couponIds.length) suborderOr.push({ appliedCouponId: { [Op.in]: couponIds } });
    if (couponCodes.length) suborderOr.push({ appliedCouponCode: { [Op.in]: couponCodes } });

    const suborders = await Suborder.findAll({
      where: {
        [Op.or]: suborderOr,
        paymentStatus: { [Op.notIn]: ["CANCELLED", "FAILED", "EXPIRED"] },
        fulfillmentStatus: { [Op.ne]: "CANCELLED" },
      } as any,
      attributes: [
        "id",
        "orderId",
        "storeId",
        "appliedCouponId",
        "appliedCouponCode",
        "subtotalAmount",
        "shippingAmount",
        "serviceFeeAmount",
        "totalAmount",
      ],
    });

    const suborderOrderIds = Array.from(
      new Set(
        suborders
          .map((row: any) => Number(row?.orderId || row?.get?.("orderId") || 0))
          .filter((id) => Number.isFinite(id) && id > 0)
      )
    );

    const orderDiscountById = new Map<number, number>();
    if (suborderOrderIds.length > 0) {
      const parentOrders = await Order.findAll({
        where: { id: { [Op.in]: suborderOrderIds } } as any,
        attributes: ["id", "discountAmount", "couponCode"],
      });
      for (const order of parentOrders as any[]) {
        const oid = Number(order?.id || order?.get?.("id") || 0);
        const disc = Number(order?.discountAmount ?? order?.get?.("discountAmount") ?? 0);
        if (oid > 0) orderDiscountById.set(oid, Number.isFinite(disc) ? disc : 0);
      }
    }

    for (const row of suborders as any[]) {
      const plain = getPlain(row);
      const rawCouponId = Number(plain?.appliedCouponId || 0);
      const rawCode = String(plain?.appliedCouponCode || "").trim().toUpperCase();
      const matchedId =
        (rawCouponId > 0 && idToCoupon.has(rawCouponId) ? rawCouponId : null) ??
        (rawCode ? codeToId.get(rawCode) ?? null : null);
      if (!matchedId) continue;

      const gross =
        Number(plain?.subtotalAmount || 0) +
        Number(plain?.shippingAmount || 0) +
        Number(plain?.serviceFeeAmount || 0);
      const net = Number(plain?.totalAmount || 0);
      const derivedDiscount = Math.max(0, gross - net);
      const orderId = Number(plain?.orderId || 0) || null;
      const fallbackOrderDiscount = orderId ? orderDiscountById.get(orderId) || 0 : 0;
      const effectiveDiscount = derivedDiscount > 0 ? derivedDiscount : fallbackOrderDiscount;
      markCounted(matchedId, orderId, effectiveDiscount);
    }

    if (couponCodes.length > 0) {
      const legacyOrders = await Order.findAll({
        where: {
          couponCode: { [Op.in]: couponCodes },
          status: { [Op.notIn]: ["cancelled", "canceled"] },
        } as any,
        attributes: ["id", "couponCode", "discountAmount"],
      });

      for (const order of legacyOrders as any[]) {
        const plain = getPlain(order);
        const orderId = Number(plain?.id || 0);
        const rawCode = String(plain?.couponCode || "").trim().toUpperCase();
        const matchedId = rawCode ? codeToId.get(rawCode) ?? null : null;
        if (!matchedId) continue;
        if (orderId > 0 && countedOrderIdsByCoupon.get(matchedId)?.has(orderId)) continue;
        markCounted(matchedId, orderId || null, Number(plain?.discountAmount || 0));
      }
    }
  } catch (error) {
    // Non-fatal: keep coupon list resilient even if analytics aggregation fails
    console.warn("[couponGovernance] failed to aggregate coupon usage", error);
  }

  return result;
};

const parseCsvLines = (content: string): string[][] => {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  const normalized = content.replace(/^\uFEFF/, "");
  for (let i = 0; i < normalized.length; i += 1) {
    const ch = normalized[i];
    const next = normalized[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field.trim());
      field = "";
    } else if (ch === "\r" && next === "\n") {
      row.push(field.trim());
      rows.push(row);
      row = [];
      field = "";
      i += 1;
    } else if (ch === "\n" || ch === "\r") {
      row.push(field.trim());
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field.trim());
    rows.push(row);
  }

  return rows.filter((r) => r.some((cell) => cell.length > 0));
};

const parseBooleanLike = (value: unknown): boolean | undefined => {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value !== 0;
  const text = String(value ?? "").trim().toLowerCase();
  if (!text) return undefined;
  if (["true", "1", "yes", "published", "active", "aktif", "diterbitkan"].includes(text)) return true;
  if (["false", "0", "no", "unpublished", "inactive", "draft", "draf", "nonaktif", "tidak aktif"].includes(text)) return false;
  return undefined;
};

const parseDateLike = (value: unknown): string | null | undefined => {
  if (value === undefined) return undefined;
  if (value === null) return null;
  const text = String(value).trim();
  if (
    !text ||
    text === "-" ||
    ["not set", "tidak diatur", "no expiry", "tanpa batas", "null", "none"].includes(text.toLowerCase())
  ) {
    return null;
  }
  const parsed = new Date(text);
  if (Number.isNaN(parsed.getTime())) return undefined;
  return parsed.toISOString();
};

const normalizeDiscountTypeLike = (rawType: unknown, rawAmount?: unknown): "percent" | "fixed" | undefined => {
  const typeText = String(rawType ?? "").trim().toLowerCase();
  if (typeText) {
    if (typeText.includes("percent") || typeText.includes("persen") || typeText === "%") return "percent";
    if (typeText.includes("fixed") || typeText.includes("nominal") || typeText.includes("rp") || typeText === "amount") {
      return "fixed";
    }
  }
  const amountText = String(rawAmount ?? "").trim();
  if (amountText.includes("%")) return "percent";
  if (/rp|idr/i.test(amountText)) return "fixed";
  return undefined;
};

const normalizeHeaderKey = (value: string) =>
  value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");

export const normalizeImportedCouponRow = (rawRow: Record<string, any>) => {
  const raw = rawRow && typeof rawRow === "object" ? rawRow : {};
  const byNormalizedKey: Record<string, any> = {};
  for (const [k, v] of Object.entries(raw)) {
    byNormalizedKey[normalizeHeaderKey(k)] = v;
  }

  const pick = (...keys: string[]) => {
    for (const key of keys) {
      if (raw[key] !== undefined && raw[key] !== "") return raw[key];
      const norm = normalizeHeaderKey(key);
      if (byNormalizedKey[norm] !== undefined && byNormalizedKey[norm] !== "") {
        return byNormalizedKey[norm];
      }
    }
    return undefined;
  };

  const codeRaw = pick("code", "couponCode", "campaignCode", "kode");
  const campaignNameRaw = pick("campaignName", "campaign", "name", "title", "namaKampanye", "kampanye");
  const amountRaw = pick("amount", "discountValue", "discount", "nilaiDiskon", "diskon");
  const discountTypeRaw = pick("discountTypeCode", "discountType", "type", "tipeDiskon");
  const minSpendRaw = pick("minSpend", "minimumAmount", "minimumSpend", "minBelanja", "minimalBelanja");
  const activeRaw = pick("active", "published", "isActive", "diterbitkan");
  const startsAtRaw = pick("startsAt", "startDate", "tanggalMulai", "mulai");
  const expiresAtRaw = pick("expiresAt", "endDate", "endsAt", "tanggalBerakhir", "selesai");
  const scopeTypeRaw = pick("scopeType", "scope", "cakupan");
  const storeIdRaw = pick("storeId", "store_id");
  const bannerImageUrlRaw = pick("bannerImageUrl", "banner_image_url", "banner");

  const discountType = normalizeDiscountTypeLike(discountTypeRaw, amountRaw);
  const scopeType =
    scopeTypeRaw !== undefined
      ? String(scopeTypeRaw).trim().toUpperCase().includes("STORE") ||
        String(scopeTypeRaw).trim().toUpperCase().includes("TOKO")
        ? "STORE"
        : "PLATFORM"
      : undefined;

  return {
    code: codeRaw !== undefined ? String(codeRaw).trim().toUpperCase().replace(/\s+/g, "") : "",
    campaignName:
      campaignNameRaw !== undefined ? String(campaignNameRaw).trim() || null : undefined,
    discountType,
    amount: amountRaw,
    minSpend: minSpendRaw,
    active: parseBooleanLike(activeRaw),
    startsAt: parseDateLike(startsAtRaw),
    expiresAt: parseDateLike(expiresAtRaw),
    scopeType,
    storeId: storeIdRaw,
    bannerImageUrl:
      bannerImageUrlRaw !== undefined ? String(bannerImageUrlRaw || "").trim() || null : undefined,
  };
};

export const parseCouponImportFile = (
  buffer: Buffer,
  filename?: string
): { items: Record<string, any>[]; format: "json" | "csv" } => {
  const text = buffer.toString("utf8").trim();
  if (!text) {
    throw Object.assign(new Error("Uploaded file is empty."), { statusCode: 400 });
  }

  const lowerName = String(filename || "").toLowerCase();
  const looksLikeJson = text.startsWith("{") || text.startsWith("[") || lowerName.endsWith(".json");

  if (looksLikeJson) {
    try {
      const parsed = JSON.parse(text);
      const items = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.items)
          ? parsed.items
          : null;
      if (!items) {
        throw Object.assign(
          new Error("JSON file must be an array or an object with an `items` array."),
          { statusCode: 400 }
        );
      }
      return { items, format: "json" };
    } catch (err: any) {
      if (err?.statusCode) throw err;
      if (lowerName.endsWith(".json")) {
        throw Object.assign(new Error("Invalid JSON file."), { statusCode: 400 });
      }
    }
  }

  const rows = parseCsvLines(text);
  if (rows.length < 2) {
    throw Object.assign(
      new Error("CSV file must include a header row and at least one coupon row."),
      { statusCode: 400 }
    );
  }
  const headers = rows[0];
  const items = rows.slice(1).map((cells) => {
    const obj: Record<string, any> = {};
    headers.forEach((header, idx) => {
      if (header) obj[header] = cells[idx] ?? "";
    });
    return obj;
  });

  return { items, format: "csv" };
};
