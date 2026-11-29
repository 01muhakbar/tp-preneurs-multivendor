import { Shipment, Store, TrackingEvent } from "../models/index.js";
import {
  isMultistoreShipmentMvpEnabled,
  isMultistoreShipmentMutationEnabled,
} from "./featureFlags.service.js";
import { buildStoreShippingSetupReadiness } from "./sellerShippingSetup.service.js";

const getAttr = (row: any, key: string) =>
  row?.getDataValue?.(key) ?? row?.get?.(key) ?? row?.dataValues?.[key];

const toNumber = (value: unknown, fallback = 0) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const toUpper = (value: unknown, fallback = "") =>
  String(value || fallback)
    .trim()
    .toUpperCase();

const normalizeText = (value: unknown) => String(value || "").trim();

const normalizeParentOrderStatus = (value: unknown) =>
  String(value || "pending")
    .trim()
    .toLowerCase();

const SHIPMENT_STATUS_PRIORITY: Record<string, number> = {
  WAITING_PAYMENT: 10,
  READY_TO_FULFILL: 20,
  PROCESSING: 30,
  PACKED: 40,
  SHIPPED: 50,
  IN_TRANSIT: 60,
  OUT_FOR_DELIVERY: 70,
  FAILED_DELIVERY: 75,
  DELIVERED: 80,
  RETURNED: 90,
  CANCELLED: 90,
};

export const normalizeShipmentStatus = (value: unknown, fallback = "WAITING_PAYMENT") => {
  const status = toUpper(value, fallback) || fallback;
  return SHIPMENT_STATUS_PRIORITY[status] ? status : fallback;
};

const deriveLegacyShipmentStatus = (input: {
  paymentStatus?: unknown;
  fulfillmentStatus?: unknown;
}) => {
  const fulfillmentStatus = toUpper(input.fulfillmentStatus, "UNFULFILLED") || "UNFULFILLED";
  if (fulfillmentStatus === "CANCELLED") return "CANCELLED";
  if (fulfillmentStatus === "DELIVERED") return "DELIVERED";
  if (fulfillmentStatus === "SHIPPED") return "SHIPPED";
  if (fulfillmentStatus === "PROCESSING") return "PACKED";

  const paymentStatus = toUpper(input.paymentStatus, "UNPAID") || "UNPAID";
  if (paymentStatus === "PAID") return "READY_TO_FULFILL";
  return "WAITING_PAYMENT";
};

const resolveEffectiveShipmentStatus = (shipment: any, suborder: any) => {
  const persistedStatus = normalizeShipmentStatus(getAttr(shipment, "status"), "WAITING_PAYMENT");
  const legacyStatus = deriveLegacyShipmentStatus({
    paymentStatus: getAttr(suborder, "paymentStatus"),
    fulfillmentStatus: getAttr(suborder, "fulfillmentStatus"),
  });

  if (legacyStatus === "CANCELLED") return "CANCELLED";
  if (persistedStatus === "RETURNED") return "RETURNED";
  if (persistedStatus === "CANCELLED") return "CANCELLED";
  if (persistedStatus === "FAILED_DELIVERY") return "FAILED_DELIVERY";

  return (SHIPMENT_STATUS_PRIORITY[legacyStatus] || 0) >
    (SHIPMENT_STATUS_PRIORITY[persistedStatus] || 0)
    ? legacyStatus
    : persistedStatus;
};

const createShipmentMutationError = (
  code: string,
  message: string,
  statusCode = 409
) => {
  const error = new Error(message) as Error & {
    code: string;
    statusCode: number;
  };
  error.code = code;
  error.statusCode = statusCode;
  return error;
};

const SELLER_ACTION_SHIPMENT_STATUS: Record<
  string,
  {
    shipmentStatus: string;
    compatibilityFulfillmentStatus: string;
    allowedFrom: string[];
    eventType: string;
    eventLabel: string;
    eventDescription: string;
    requiresPersistedShipment?: boolean;
  }
> = {
  MARK_PROCESSING: {
    shipmentStatus: "PACKED",
    compatibilityFulfillmentStatus: "PROCESSING",
    allowedFrom: ["READY_TO_FULFILL"],
    eventType: "PACKED",
    eventLabel: "Packed",
    eventDescription: "Seller packed the shipment and it is ready for dispatch.",
  },
  MARK_SHIPPED: {
    shipmentStatus: "SHIPPED",
    compatibilityFulfillmentStatus: "SHIPPED",
    allowedFrom: ["READY_TO_FULFILL", "PACKED"],
    eventType: "SHIPPED",
    eventLabel: "Shipped",
    eventDescription: "Seller dispatched the shipment and provided tracking details.",
  },
  UPDATE_TRACKING: {
    shipmentStatus: "SHIPPED",
    compatibilityFulfillmentStatus: "SHIPPED",
    allowedFrom: [
      "READY_TO_FULFILL",
      "PACKED",
      "SHIPPED",
      "IN_TRANSIT",
      "OUT_FOR_DELIVERY",
      "FAILED_DELIVERY",
    ],
    eventType: "TRACKING_UPDATED",
    eventLabel: "Tracking Updated",
    eventDescription: "Seller updated courier shipping information and tracking number.",
  },
  MARK_DELIVERED: {
    shipmentStatus: "DELIVERED",
    compatibilityFulfillmentStatus: "DELIVERED",
    allowedFrom: ["SHIPPED", "IN_TRANSIT", "OUT_FOR_DELIVERY"],
    eventType: "DELIVERED",
    eventLabel: "Delivered",
    eventDescription: "Seller confirmed the shipment reached the buyer.",
  },
  MARK_FAILED_DELIVERY: {
    shipmentStatus: "FAILED_DELIVERY",
    compatibilityFulfillmentStatus: "SHIPPED",
    allowedFrom: ["SHIPPED", "IN_TRANSIT", "OUT_FOR_DELIVERY"],
    eventType: "FAILED_DELIVERY",
    eventLabel: "Delivery Failed",
    eventDescription: "Seller recorded a failed delivery attempt for follow-up.",
    requiresPersistedShipment: true,
  },
  MARK_RETURNED: {
    shipmentStatus: "RETURNED",
    compatibilityFulfillmentStatus: "SHIPPED",
    allowedFrom: ["FAILED_DELIVERY"],
    eventType: "RETURNED",
    eventLabel: "Returned",
    eventDescription: "Seller recorded that the shipment was returned after delivery failure.",
    requiresPersistedShipment: true,
  },
  CANCEL_SHIPMENT: {
    shipmentStatus: "CANCELLED",
    compatibilityFulfillmentStatus: "CANCELLED",
    allowedFrom: ["READY_TO_FULFILL", "PACKED"],
    eventType: "CANCELLED",
    eventLabel: "Shipment Cancelled",
    eventDescription: "Seller cancelled the shipment before dispatch.",
    requiresPersistedShipment: true,
  },
};

const ADMIN_CORRECTION_SHIPMENT_STATUS: Record<
  string,
  {
    shipmentStatus: string;
    compatibilityFulfillmentStatus: string;
    allowedFrom: string[];
    eventLabel: string;
    eventDescription: string;
  }
> = {
  FAILED_DELIVERY: {
    shipmentStatus: "FAILED_DELIVERY",
    compatibilityFulfillmentStatus: "SHIPPED",
    allowedFrom: ["SHIPPED", "IN_TRANSIT", "OUT_FOR_DELIVERY"],
    eventLabel: "Delivery Failed",
    eventDescription: "Admin flagged this shipment with a delivery exception for follow-up.",
  },
  RETURNED: {
    shipmentStatus: "RETURNED",
    compatibilityFulfillmentStatus: "SHIPPED",
    allowedFrom: ["FAILED_DELIVERY", "SHIPPED", "IN_TRANSIT", "OUT_FOR_DELIVERY"],
    eventLabel: "Returned",
    eventDescription: "Admin reconciled the shipment exception as returned to seller.",
  },
  SHIPPED: {
    shipmentStatus: "SHIPPED",
    compatibilityFulfillmentStatus: "SHIPPED",
    allowedFrom: ["FAILED_DELIVERY", "RETURNED"],
    eventLabel: "Re-dispatched",
    eventDescription: "Admin reconciled the shipment exception as re-dispatched.",
  },
  DELIVERED: {
    shipmentStatus: "DELIVERED",
    compatibilityFulfillmentStatus: "DELIVERED",
    allowedFrom: ["FAILED_DELIVERY", "SHIPPED", "IN_TRANSIT", "OUT_FOR_DELIVERY"],
    eventLabel: "Delivered",
    eventDescription: "Admin reconciled the shipment as delivered to buyer.",
  },
  CANCELLED: {
    shipmentStatus: "CANCELLED",
    compatibilityFulfillmentStatus: "CANCELLED",
    allowedFrom: ["RETURNED", "FAILED_DELIVERY"],
    eventLabel: "Shipment Cancelled",
    eventDescription: "Admin closed the exception shipment as cancelled.",
  },
};

const normalizeAdminCorrectionReason = (value: unknown) =>
  normalizeText(value).replace(/\s+/g, " ").slice(0, 500);

const appendTrackingEvent = async (input: {
  shipmentId: number;
  eventType: string;
  eventLabel: string;
  eventDescription: string;
  source: "SYSTEM" | "SELLER" | "ADMIN";
  actorType: "SYSTEM" | "USER" | "ADMIN";
  actorId?: number | null;
  metadata?: Record<string, unknown> | null;
  transaction?: any;
}) =>
  TrackingEvent.create(
    {
      shipmentId: input.shipmentId,
      eventType: input.eventType,
      eventLabel: input.eventLabel,
      eventDescription: input.eventDescription,
      occurredAt: new Date(),
      source: input.source,
      actorType: input.actorType,
      actorId: input.actorId ?? null,
      metadata: input.metadata ?? null,
    } as any,
    { transaction: input.transaction }
  );

const ensureReadyToFulfillSync = async (input: {
  shipment: any;
  suborder: any;
  transaction?: any;
}) => {
  const paymentStatus = toUpper(getAttr(input.suborder, "paymentStatus"), "UNPAID");
  if (paymentStatus !== "PAID") {
    return {
      shipmentStatus: resolveEffectiveShipmentStatus(input.shipment, input.suborder),
      changed: false,
    };
  }

  const rawStatus = normalizeShipmentStatus(getAttr(input.shipment, "status"), "WAITING_PAYMENT");
  if (rawStatus !== "WAITING_PAYMENT") {
    return {
      shipmentStatus: resolveEffectiveShipmentStatus(input.shipment, input.suborder),
      changed: false,
    };
  }

  const existingReadyEvent = Array.isArray(input.shipment?.trackingEvents)
    ? input.shipment.trackingEvents.some(
        (event: any) => toUpper(getAttr(event, "eventType"), "") === "READY_TO_FULFILL"
      )
    : false;

  await input.shipment.update(
    {
      status: "READY_TO_FULFILL",
    },
    { transaction: input.transaction }
  );

  if (!existingReadyEvent) {
    await appendTrackingEvent({
      shipmentId: toNumber(getAttr(input.shipment, "id"), 0),
      eventType: "READY_TO_FULFILL",
      eventLabel: "Ready to Fulfill",
      eventDescription:
        "Payment is settled. Seller can now pack and dispatch this shipment.",
      source: "SYSTEM",
      actorType: "SYSTEM",
      actorId: null,
      metadata: {
        reason: "PAYMENT_READY",
        suborderId: toNumber(getAttr(input.suborder, "id"), 0) || null,
      },
      transaction: input.transaction,
    });
  }

  return {
    shipmentStatus: "READY_TO_FULFILL",
    changed: true,
  };
};

export const applySellerShipmentFulfillment = async (input: {
  suborder: any;
  actionCode: string;
  actorUserId?: number | null;
  transaction?: any;
  payload?: {
    courierCode?: unknown;
    courierService?: unknown;
    trackingNumber?: unknown;
  };
}) => {
  const action = SELLER_ACTION_SHIPMENT_STATUS[input.actionCode];
  if (!action) {
    throw createShipmentMutationError(
      "INVALID_SHIPMENT_ACTION",
      "Shipment action is not supported."
    );
  }

  const paymentStatus = toUpper(getAttr(input.suborder, "paymentStatus"), "UNPAID");
  if (paymentStatus !== "PAID") {
    throw createShipmentMutationError(
      "SUBORDER_PAYMENT_NOT_SETTLED",
      "Seller shipment can move forward only after this store split payment is settled."
    );
  }

  const parentOrderStatus = normalizeParentOrderStatus(
    getAttr(input.suborder?.order, "status")
  );
  if (parentOrderStatus === "cancelled") {
    throw createShipmentMutationError(
      "PARENT_ORDER_CANCELLED",
      "Parent order is cancelled, so seller shipment can no longer move forward."
    );
  }
  if (parentOrderStatus === "delivered" || parentOrderStatus === "completed") {
    throw createShipmentMutationError(
      "PARENT_ORDER_FINALIZED",
      "Parent order is already in a final delivered state, so seller shipment can no longer move forward."
    );
  }

  const mvpEnabled = isMultistoreShipmentMvpEnabled();
  if (!mvpEnabled) {
    if (action.requiresPersistedShipment) {
      throw createShipmentMutationError(
        "SHIPMENT_ACTION_REQUIRES_PERSISTED_SHIPMENT",
        "This shipment exception action requires a persisted shipment record."
      );
    }
    return {
      shipment: null,
      usedLegacyFallback: true,
      compatibilityFulfillmentStatus: action.compatibilityFulfillmentStatus,
    };
  }

  const storeScope =
    input.suborder?.store ??
    input.suborder?.get?.("store") ??
    (await Store.findByPk(toNumber(getAttr(input.suborder, "storeId"), 0), {
      attributes: [
        "id",
        "name",
        "phone",
        "whatsapp",
        "addressLine1",
        "addressLine2",
        "city",
        "province",
        "postalCode",
        "country",
        "shippingSetup",
        "ownerUserId",
        "owner_user_id",
      ],
      transaction: input.transaction,
    }));

  let shipment =
    input.suborder?.shipment ??
    input.suborder?.get?.("shipment") ??
    (await Shipment.findOne({
      where: {
        suborderId: toNumber(getAttr(input.suborder, "id"), 0),
      },
      include: [
        {
          model: TrackingEvent,
          as: "trackingEvents",
          required: false,
        },
      ],
      transaction: input.transaction,
      lock: input.transaction?.LOCK?.UPDATE ? input.transaction.LOCK.UPDATE : undefined,
    }));

  if (!shipment) {
    const suborderId = toNumber(getAttr(input.suborder, "id"), 0);
    const orderId = toNumber(getAttr(input.suborder, "orderId"), 0);
    const storeId = toNumber(getAttr(input.suborder, "storeId"), 0);
    const order = input.suborder?.order ?? input.suborder?.get?.("order") ?? null;
    const shippingDetails = getAttr(order, "shippingDetails") || null;
    const sellerUserId =
      toNumber(getAttr(storeScope, "ownerUserId"), 0) ||
      toNumber(getAttr(storeScope, "owner_user_id"), 0) ||
      null;

    if (orderId > 0 && suborderId > 0 && storeId > 0) {
      shipment = await Shipment.create(
        {
          orderId,
          suborderId,
          storeId,
          sellerUserId,
          status: "READY_TO_FULFILL",
          courierCode: normalizeText(input.payload?.courierCode) || null,
          courierService: normalizeText(input.payload?.courierService) || null,
          trackingNumber: normalizeText(input.payload?.trackingNumber) || null,
          shippingFee: Math.max(0, toNumber(getAttr(input.suborder, "shippingAmount"), 0)),
          shippingAddressSnapshot: shippingDetails,
        } as any,
        { transaction: input.transaction }
      );

      await appendTrackingEvent({
        shipmentId: shipment.id,
        eventType: "ORDER_CREATED",
        eventLabel: "Pesanan Dibuat",
        eventDescription: "Pesanan berhasil dibuat oleh pembeli.",
        source: "SYSTEM",
        actorType: "SYSTEM",
        actorId: null,
        transaction: input.transaction,
      });
    }
  }

  if (!shipment) {
    if (action.requiresPersistedShipment) {
      throw createShipmentMutationError(
        "SHIPMENT_ACTION_REQUIRES_PERSISTED_SHIPMENT",
        "This shipment exception action requires a persisted shipment record."
      );
    }
    return {
      shipment: null,
      usedLegacyFallback: true,
      compatibilityFulfillmentStatus: action.compatibilityFulfillmentStatus,
    };
  }

  if (!isMultistoreShipmentMutationEnabled()) {
    throw createShipmentMutationError(
      "SHIPMENT_MUTATION_DISABLED",
      "Shipment mutation is disabled for the current rollout."
    );
  }

  const shippingSetupReadiness = buildStoreShippingSetupReadiness(storeScope);
  if (!shippingSetupReadiness.isShippingReady) {
    throw createShipmentMutationError(
      "STORE_SHIPPING_SETUP_INCOMPLETE",
      String(shippingSetupReadiness.shippingSetupMeta?.message || "").trim() ||
        "Store shipping setup is not ready for seller shipment operations."
    );
  }

  await ensureReadyToFulfillSync({
    shipment,
    suborder: input.suborder,
    transaction: input.transaction,
  });

  const currentShipmentStatus = resolveEffectiveShipmentStatus(shipment, input.suborder);
  const isUpdateTracking = input.actionCode === "UPDATE_TRACKING";

  if (!isUpdateTracking && currentShipmentStatus === action.shipmentStatus) {
    throw createShipmentMutationError(
      "SHIPMENT_STATUS_ALREADY_SET",
      `Shipment is already ${action.eventLabel.toLowerCase()}.`
    );
  }
  if (!action.allowedFrom.includes(currentShipmentStatus)) {
    throw createShipmentMutationError(
      "INVALID_SHIPMENT_TRANSITION",
      `Cannot ${action.eventLabel.toLowerCase()} from ${currentShipmentStatus.replaceAll("_", " ").toLowerCase()}.`
    );
  }

  const courierCode = normalizeText(input.payload?.courierCode);
  const courierService = normalizeText(input.payload?.courierService);
  const trackingNumber = normalizeText(input.payload?.trackingNumber);

  if (action.shipmentStatus === "SHIPPED") {
    if (!trackingNumber && !isUpdateTracking) {
      throw createShipmentMutationError(
        "TRACKING_NUMBER_REQUIRED",
        "Tracking number is required before the shipment can be marked as shipped."
      );
    }
    if (!courierCode && !courierService && !isUpdateTracking) {
      throw createShipmentMutationError(
        "COURIER_DETAILS_REQUIRED",
        "Courier code or courier service is required before the shipment can be marked as shipped."
      );
    }
  }

  const updatePayload: Record<string, unknown> = {
    status:
      isUpdateTracking &&
      ["IN_TRANSIT", "OUT_FOR_DELIVERY", "DELIVERED"].includes(currentShipmentStatus)
        ? currentShipmentStatus
        : action.shipmentStatus,
  };
  if (courierCode) updatePayload.courierCode = courierCode;
  if (courierService) updatePayload.courierService = courierService;
  if (trackingNumber) updatePayload.trackingNumber = trackingNumber;

  await shipment.update(updatePayload as any, { transaction: input.transaction });

  const effectiveDescription =
    isUpdateTracking && (courierCode || courierService || trackingNumber)
      ? `Informasi pengiriman diperbarui: ${[courierCode, courierService].filter(Boolean).join(" - ")}${trackingNumber ? ` (Resi: ${trackingNumber})` : ""}`
      : action.eventDescription;

  await appendTrackingEvent({
    shipmentId: toNumber(getAttr(shipment, "id"), 0),
    eventType: action.eventType,
    eventLabel: action.eventLabel,
    eventDescription: effectiveDescription,
    source: "SELLER",
    actorType: "USER",
    actorId: input.actorUserId ?? null,
    metadata: {
      actionCode: input.actionCode,
      suborderId: toNumber(getAttr(input.suborder, "id"), 0) || null,
      courierCode: courierCode || null,
      courierService: courierService || null,
      trackingNumber: trackingNumber || null,
    },
    transaction: input.transaction,
  });

  const refreshedShipment = await Shipment.findOne({
    where: { id: toNumber(getAttr(shipment, "id"), 0) },
    include: [
      {
        model: TrackingEvent,
        as: "trackingEvents",
        required: false,
      },
    ],
    transaction: input.transaction,
  });

  return {
    shipment: refreshedShipment ?? shipment,
    usedLegacyFallback: false,
    compatibilityFulfillmentStatus: action.compatibilityFulfillmentStatus,
  };
};

export const applyAdminShipmentCorrection = async (input: {
  suborder: any;
  targetStatus: unknown;
  reason: unknown;
  actorUserId?: number | null;
  transaction?: any;
}) => {
  const targetStatus = toUpper(input.targetStatus, "");
  const correction = ADMIN_CORRECTION_SHIPMENT_STATUS[targetStatus];
  if (!correction) {
    throw createShipmentMutationError(
      "INVALID_ADMIN_SHIPMENT_CORRECTION_TARGET",
      "Admin shipment correction target is not supported.",
      400
    );
  }

  const reason = normalizeAdminCorrectionReason(input.reason);
  if (reason.length < 8) {
    throw createShipmentMutationError(
      "ADMIN_SHIPMENT_CORRECTION_REASON_REQUIRED",
      "Admin shipment correction requires a clear reason.",
      400
    );
  }

  if (!isMultistoreShipmentMvpEnabled() || !isMultistoreShipmentMutationEnabled()) {
    throw createShipmentMutationError(
      "SHIPMENT_MUTATION_DISABLED",
      "Shipment mutation is disabled for the current rollout."
    );
  }

  const paymentStatus = toUpper(getAttr(input.suborder, "paymentStatus"), "UNPAID");
  if (paymentStatus !== "PAID") {
    throw createShipmentMutationError(
      "ADMIN_SHIPMENT_CORRECTION_PAYMENT_NOT_SETTLED",
      "Admin shipment correction cannot bypass split payment settlement."
    );
  }

  const shipment =
    input.suborder?.shipment ??
    input.suborder?.get?.("shipment") ??
    (await Shipment.findOne({
      where: {
        suborderId: toNumber(getAttr(input.suborder, "id"), 0),
      },
      include: [
        {
          model: TrackingEvent,
          as: "trackingEvents",
          required: false,
        },
      ],
      transaction: input.transaction,
      lock: input.transaction?.LOCK?.UPDATE ? input.transaction.LOCK.UPDATE : undefined,
    }));

  if (!shipment) {
    throw createShipmentMutationError(
      "SHIPMENT_ACTION_REQUIRES_PERSISTED_SHIPMENT",
      "Admin shipment correction requires a persisted shipment record."
    );
  }

  const currentShipmentStatus = resolveEffectiveShipmentStatus(shipment, input.suborder);
  if (currentShipmentStatus === correction.shipmentStatus) {
    throw createShipmentMutationError(
      "SHIPMENT_STATUS_ALREADY_SET",
      `Shipment is already ${correction.eventLabel.toLowerCase()}.`
    );
  }

  if (!correction.allowedFrom.includes(currentShipmentStatus)) {
    throw createShipmentMutationError(
      "INVALID_ADMIN_SHIPMENT_CORRECTION_TRANSITION",
      `Admin cannot correct shipment from ${currentShipmentStatus.replaceAll("_", " ").toLowerCase()} to ${correction.shipmentStatus.replaceAll("_", " ").toLowerCase()}.`
    );
  }

  await shipment.update(
    {
      status: correction.shipmentStatus,
    },
    { transaction: input.transaction }
  );

  await input.suborder.update(
    {
      fulfillmentStatus: correction.compatibilityFulfillmentStatus,
    },
    { transaction: input.transaction }
  );

  await appendTrackingEvent({
    shipmentId: toNumber(getAttr(shipment, "id"), 0),
    eventType: correction.shipmentStatus,
    eventLabel: correction.eventLabel,
    eventDescription: correction.eventDescription,
    source: "ADMIN",
    actorType: "ADMIN",
    actorId: input.actorUserId ?? null,
    metadata: {
      correction: true,
      source: "ADMIN_SHIPPING_EXCEPTION_CORRECTION",
      reason,
      statusFrom: currentShipmentStatus,
      statusTo: correction.shipmentStatus,
      suborderId: toNumber(getAttr(input.suborder, "id"), 0) || null,
    },
    transaction: input.transaction,
  });

  const refreshedShipment = await Shipment.findOne({
    where: { id: toNumber(getAttr(shipment, "id"), 0) },
    include: [
      {
        model: TrackingEvent,
        as: "trackingEvents",
        required: false,
      },
    ],
    transaction: input.transaction,
  });

  return {
    shipment: refreshedShipment ?? shipment,
    usedLegacyFallback: false,
    fromShipmentStatus: currentShipmentStatus,
    toShipmentStatus: correction.shipmentStatus,
    compatibilityFulfillmentStatus: correction.compatibilityFulfillmentStatus,
    reason,
  };
};
