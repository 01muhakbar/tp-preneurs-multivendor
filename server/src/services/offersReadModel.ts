import { Op } from "sequelize";
import { Category, Coupon, Product, Store, sequelize } from "../models/index.js";
import {
  getCouponTimeWindow,
  normalizeCouponScopeType,
  serializePublicCouponSnapshot,
} from "./sharedContracts/couponGovernance.js";

type OffersCouponSelectionStatus =
  | "empty"
  | "all"
  | "valid"
  | "not_found"
  | "inactive"
  | "not_started"
  | "expired"
  | "unsupported_scope";

export type FlashSaleScheduleStatus = "disabled" | "always_on" | "scheduled" | "live" | "ended";

const isPlainObject = (value: unknown): value is Record<string, any> =>
  !!value && typeof value === "object" && !Array.isArray(value);

const toText = (value: unknown, fallback = "") => {
  const normalized = String(value ?? "").trim();
  return normalized || fallback;
};

const toBool = (value: unknown, fallback = false) => {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value !== 0;
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    if (["true", "1", "yes", "on"].includes(normalized)) return true;
    if (["false", "0", "no", "off"].includes(normalized)) return false;
  }
  return fallback;
};

const normalizeDateIso = (value: unknown) => {
  const raw = toText(value);
  if (!raw) return null;
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
};

const resolvePublicOffersCouponSelection = async (activeCouponCode: string) => {
  const normalizedCode = toText(activeCouponCode, "").toUpperCase();

  if (!normalizedCode) {
    return {
      selectionStatus: "empty" as OffersCouponSelectionStatus,
      couponSnapshot: null,
    };
  }

  if (normalizedCode === "ALL") {
    return {
      selectionStatus: "all" as OffersCouponSelectionStatus,
      couponSnapshot: null,
    };
  }

  const coupon = await Coupon.findOne({
    where: { code: normalizedCode } as any,
    attributes: [
      "id",
      "code",
      "campaignName",
      "discountType",
      "amount",
      "minSpend",
      "active",
      "scopeType",
      "storeId",
      "startsAt",
      "expiresAt",
    ],
  });

  if (!coupon) {
    return {
      selectionStatus: "not_found" as OffersCouponSelectionStatus,
      couponSnapshot: null,
    };
  }

  const scopeType = normalizeCouponScopeType((coupon as any).get?.("scopeType"));
  if (scopeType !== "PLATFORM") {
    return {
      selectionStatus: "unsupported_scope" as OffersCouponSelectionStatus,
      couponSnapshot: null,
    };
  }

  if (!Boolean((coupon as any).get?.("active"))) {
    return {
      selectionStatus: "inactive" as OffersCouponSelectionStatus,
      couponSnapshot: null,
    };
  }

  const timeWindow = getCouponTimeWindow(coupon);
  if (!timeWindow.started) {
    return {
      selectionStatus: "not_started" as OffersCouponSelectionStatus,
      couponSnapshot: null,
    };
  }

  if (timeWindow.expired) {
    return {
      selectionStatus: "expired" as OffersCouponSelectionStatus,
      couponSnapshot: null,
    };
  }

  return {
    selectionStatus: "valid" as OffersCouponSelectionStatus,
    couponSnapshot: serializePublicCouponSnapshot(coupon),
  };
};

export const countActiveDiscountedProducts = async (): Promise<number> => {
  try {
    const count = await Product.count({
      where: {
        isPublished: true,
        [Op.and]: [
          sequelize.literal(
            "Product.sale_price IS NOT NULL AND Product.sale_price > 0 AND Product.sale_price < Product.price"
          ),
        ],
      } as any,
    });
    return Number(count || 0);
  } catch (error) {
    console.warn("[offersReadModel] failed to count discounted products", error);
    return 0;
  }
};

export const hydrateCuratedFlashSaleProducts = async (
  productIds: number[],
  maxProducts: number
) => {
  if (!Array.isArray(productIds) || productIds.length === 0) return [];
  const limitedIds = productIds.slice(0, maxProducts);

  try {
    const rows = await Product.findAll({
      where: {
        id: { [Op.in]: limitedIds },
        isPublished: true,
      } as any,
      attributes: [
        "id",
        "name",
        "slug",
        "sku",
        "price",
        "salePrice",
        "stock",
        "promoImagePath",
        "imagePaths",
        "variations",
        "storeId",
        "categoryId",
        [
          sequelize.literal(
            "(SELECT COALESCE(ROUND(AVG(pr.rating), 1), 0) FROM product_reviews pr WHERE pr.product_id = Product.id AND COALESCE(pr.status, 'published') = 'published')"
          ),
          "ratingAvg",
        ],
        [
          sequelize.literal(
            "(SELECT COUNT(*) FROM product_reviews pr WHERE pr.product_id = Product.id AND COALESCE(pr.status, 'published') = 'published')"
          ),
          "reviewCount",
        ],
      ],
      include: [
        {
          model: Store,
          as: "store",
          attributes: ["id", "name", "slug", "status"],
          required: false,
        },
        {
          model: Category,
          as: "category",
          attributes: ["id", "name", "slug"],
          required: false,
        },
      ],
    });

    const byId = new Map<number, any>();
    for (const row of rows as any[]) {
      const plain = typeof row.get === "function" ? row.get({ plain: true }) : row;
      const storeStatus = String(plain?.store?.status || "ACTIVE").toUpperCase();
      if (plain?.store && storeStatus !== "ACTIVE") continue;
      byId.set(Number(plain.id), {
        ...plain,
        price: Number(plain.price || 0),
        salePrice: plain.salePrice != null ? Number(plain.salePrice) : null,
        stock: Number(plain.stock || 0),
        ratingAvg: Number(plain.ratingAvg || 0),
        reviewCount: Number(plain.reviewCount || 0),
      });
    }

    return limitedIds.map((id) => byId.get(id)).filter(Boolean);
  } catch (error) {
    console.warn("[offersReadModel] failed to hydrate curated flash sale products", error);
    return [];
  }
};

const resolvePublicFlashSale = async (rawFlashSale: unknown) => {
  const source = isPlainObject(rawFlashSale) ? rawFlashSale : {};
  const enabled = toBool(source.enabled, true);
  const startsAt = normalizeDateIso(source.startsAt);
  const endsAt = normalizeDateIso(source.endsAt);
  const showCountdown = toBool(source.showCountdown, true);
  const selectionMode =
    toText(source.selectionMode).toLowerCase() === "curated" ? "curated" : "auto_discounted";
  const rawMax = Number(source.maxProducts);
  const maxProducts = Number.isFinite(rawMax) && rawMax >= 4 ? Math.min(48, Math.round(rawMax)) : 12;
  const productIds = Array.isArray(source.productIds)
    ? Array.from(
        new Set(
          source.productIds
            .map((v: unknown) => Number(v))
            .filter((n: number) => Number.isInteger(n) && n > 0)
        )
      ).slice(0, 48)
    : [];

  const now = Date.now();
  const startMs = startsAt ? Date.parse(startsAt) : null;
  const endMs = endsAt ? Date.parse(endsAt) : null;

  let scheduleStatus: FlashSaleScheduleStatus = "always_on";
  if (!enabled) {
    scheduleStatus = "disabled";
  } else if (startMs && now < startMs) {
    scheduleStatus = "scheduled";
  } else if (endMs && now > endMs) {
    scheduleStatus = "ended";
  } else if (startMs || endMs) {
    scheduleStatus = "live";
  }

  const curatedProducts =
    selectionMode === "curated" && productIds.length > 0
      ? await hydrateCuratedFlashSaleProducts(productIds, maxProducts)
      : [];

  return {
    enabled,
    startsAt,
    endsAt,
    showCountdown,
    selectionMode,
    productIds,
    maxProducts,
    scheduleStatus,
    serverNow: new Date(now).toISOString(),
    curatedProducts,
  };
};

export const buildPublicOffersCustomization = async (rawOffers: unknown) => {
  const offers = isPlainObject(rawOffers) ? rawOffers : {};
  const superDiscount = isPlainObject(offers.superDiscount) ? offers.superDiscount : {};
  const activeCouponCode = toText(
    superDiscount.activeCouponCode ?? superDiscount.couponCode,
    ""
  ).toUpperCase();

  const [couponSelection, flashSale] = await Promise.all([
    resolvePublicOffersCouponSelection(activeCouponCode),
    resolvePublicFlashSale(offers.flashSale),
  ]);

  return {
    ...offers,
    superDiscount: {
      ...superDiscount,
      activeCouponCode,
      selectionStatus: couponSelection.selectionStatus,
      couponSnapshot: couponSelection.couponSnapshot,
    },
    flashSale,
  };
};
