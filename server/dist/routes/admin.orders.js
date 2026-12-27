import { Router } from "express";
import { Op, QueryTypes } from "sequelize";
import { requireAdmin, requireStaffOrAdmin } from "../middleware/requireRole.js";
import { Order } from "../models/Order.js";
import { User } from "../models/User.js";
import { OrderItem } from "../models/OrderItem.js";
import { Product } from "../models/Product.js";
import { Payment } from "../models/Payment.js";
import { DirectPaymentSession } from "../models/DirectPaymentSession.js";
import { Shipment } from "../models/Shipment.js";
import { Store } from "../models/Store.js";
import { Suborder } from "../models/Suborder.js";
import { SuborderItem } from "../models/SuborderItem.js";
import { TrackingEvent } from "../models/TrackingEvent.js";
import { createUserOrderStatusUpdatedNotification, formatCompactOrderNumber, } from "../services/notification.service.js";
import { sendOrderDeliveredEmail } from "../services/orderNotificationEmail.service.js";
import { inspectParentOrderFinalizationEligibility, recalculateParentOrderFulfillmentStatus, resolveParentOrderFulfillmentStatus, resolveParentPaymentStatus, } from "../services/orderPaymentAggregation.service.js";
import { resolveBuyerFacingPaymentStatus } from "../services/paymentCheckoutView.service.js";
import { buildAction, buildAdminOrderContract, buildFulfillmentStatusMeta, buildPaymentStatusMeta, } from "../services/orderLifecycleContract.service.js";
import { buildOrderShippingReadModel } from "../services/orderShippingReadModel.service.js";
import { applyAdminShipmentCorrection } from "../services/shipmentMutation.service.js";
import { fingerprintAuditValue, getRequestTraceId, logOperationalAuditEvent, } from "../services/operationalAudit.service.js";
import { listAdminShippingReconciliationReport } from "../services/shippingReconciliationReport.service.js";
import { resolveDuitkuPaymentMethodDisplay } from "../services/duitku/duitkuPaymentMethodDisplay.service.js";
import { buildWithdrawalEligibilityMeta, summarizeWithdrawalEligibility, } from "../services/withdrawals/withdrawalEligibility.service.js";
import { assertAdminOrderDeletionAllowed, deleteOrderCascade, } from "../services/orderDeletion.service.js";
import { DuitkuCallbackInbox, IpaymuCallbackInbox, OrderCollectionClaim, OrderPaymentAttempt, OrderPaymentAttemptEvent, } from "../models/index.js";
import { buildPaymentCollectionDto } from "../services/payments/paymentCollectionDto.service.js";
import { parseIpaymuDirectInstruction, resolveIpaymuPaymentMethodDisplay, } from "../services/ipaymu/ipaymuPaymentChannels.service.js";
import { buildSellerShippingLabel, getSellerSuborderDetailInclude, } from "./seller.orders.js";
import sequelize from "../config/database.js";
const router = Router();
const asSingle = (v) => (Array.isArray(v) ? v[0] : v);
const getAttr = (row, key) => row?.getDataValue?.(key) ??
    row?.get?.(key) ??
    row?.dataValues?.[key] ??
    row?.[key] ??
    undefined;
const csvEscape = (value) => {
    const text = String(value ?? "");
    if (!/[",\r\n]/.test(text))
        return text;
    return `"${text.replace(/"/g, '""')}"`;
};
const csvRow = (values) => values.map((value) => csvEscape(value)).join(",");
const normalizeVariantSelectionsSnapshot = (value) => {
    if (Array.isArray(value))
        return value;
    if (typeof value === "string") {
        const trimmed = value.trim();
        if (!trimmed)
            return [];
        try {
            const parsed = JSON.parse(trimmed);
            return Array.isArray(parsed) ? parsed : [];
        }
        catch {
            return [];
        }
    }
    return [];
};
const normalizeStatusInput = (raw) => {
    const value = String(raw || "").toLowerCase().trim();
    if (!value)
        return "";
    if (value === "shipping")
        return "shipped";
    if (value === "complete")
        return "delivered";
    if (value === "completed")
        return "delivered";
    if (value === "pending")
        return "pending";
    if (value === "processing")
        return "processing";
    if (value === "shipped")
        return "shipped";
    if (value === "delivered")
        return "delivered";
    if (value === "cancelled")
        return "cancelled";
    if (value === "cancel" || value === "canceled")
        return "cancelled";
    return "";
};
const toUiStatus = (raw) => {
    const value = String(raw || "").toLowerCase().trim();
    if (!value)
        return "pending";
    if (["pending_payment", "awaiting_payment", "unpaid"].includes(value)) {
        return "pending";
    }
    if (["processing", "process", "packed", "confirmed", "paid"].includes(value)) {
        return "processing";
    }
    if (["shipped", "shipping", "in_transit"].includes(value))
        return "shipping";
    if (["delivered", "completed", "complete"].includes(value))
        return "complete";
    if (["cancelled", "canceled", "cancel", "refunded", "failed"].includes(value)) {
        return "cancelled";
    }
    return "pending";
};
const toAdminActionStatus = (raw) => {
    const status = toUiStatus(raw);
    if (status === "shipping")
        return "shipping";
    if (status === "complete")
        return "delivered";
    if (status === "cancelled")
        return "cancel";
    return status;
};
const normalizeSuborderPaymentStatus = (raw) => {
    const value = String(raw || "UNPAID").toUpperCase().trim();
    return value || "UNPAID";
};
const normalizeSuborderFulfillmentStatus = (raw) => {
    const value = String(raw || "UNFULFILLED").toUpperCase().trim();
    return value || "UNFULFILLED";
};
const STARTED_FULFILLMENT_STATUSES = new Set(["PROCESSING", "SHIPPED", "DELIVERED"]);
const SHIPPED_COMPATIBLE_FULFILLMENT_STATUSES = new Set(["SHIPPED", "DELIVERED"]);
const CLOSED_NEGATIVE_PAYMENT_STATUSES = new Set(["FAILED", "CANCELLED", "EXPIRED"]);
const ADMIN_ACTION_OPTIONS = [
    { code: "pending", label: "Pending", normalizedStatus: "pending" },
    { code: "processing", label: "Processing", normalizedStatus: "processing" },
    { code: "shipping", label: "In Delivery", normalizedStatus: "shipped" },
    { code: "delivered", label: "Delivered", normalizedStatus: "delivered" },
    { code: "cancel", label: "Cancelled", normalizedStatus: "cancelled" },
];
const loadAdminOrderTransitionSnapshot = async (orderId) => {
    const suborders = await Suborder.findAll({
        where: { orderId },
        attributes: ["id", "suborderNumber", "storeId", "paymentStatus", "fulfillmentStatus"],
    });
    const normalized = suborders.map((suborder) => ({
        id: Number(getAttr(suborder, "id") || 0),
        suborderNumber: String(getAttr(suborder, "suborderNumber") || "").trim() || null,
        storeId: Number(getAttr(suborder, "storeId") || 0) || null,
        paymentStatus: normalizeSuborderPaymentStatus(getAttr(suborder, "paymentStatus")),
        fulfillmentStatus: normalizeSuborderFulfillmentStatus(getAttr(suborder, "fulfillmentStatus")),
    }));
    const activeSuborders = normalized.filter((suborder) => suborder.fulfillmentStatus !== "CANCELLED");
    return {
        totalSuborders: normalized.length,
        allSuborders: normalized,
        activeSuborders,
        aggregatePaymentStatus: resolveParentPaymentStatus(activeSuborders.map((suborder) => suborder.paymentStatus)),
        aggregateFulfillmentStatus: resolveParentOrderFulfillmentStatus(activeSuborders.map((suborder) => suborder.fulfillmentStatus)),
    };
};
const loadAdminOrderLifecycleReadContext = async (orderId) => {
    const suborders = await Suborder.findAll({
        where: { orderId },
        attributes: ["id", "paymentStatus", "fulfillmentStatus"],
        include: [
            {
                model: Payment,
                as: "payments",
                attributes: ["id", "status", "expiresAt", "updatedAt"],
                required: false,
            },
        ],
        order: [["id", "ASC"]],
    });
    const displayStatuses = suborders.map((suborder) => {
        const payment = Array.isArray(suborder?.payments)
            ? [...suborder.payments].sort((left, right) => {
                const leftTime = new Date(getAttr(left, "updatedAt") || 0).getTime();
                const rightTime = new Date(getAttr(right, "updatedAt") || 0).getTime();
                if (rightTime !== leftTime)
                    return rightTime - leftTime;
                return Number(getAttr(right, "id") || 0) - Number(getAttr(left, "id") || 0);
            })[0]
            : null;
        return resolveBuyerFacingPaymentStatus({
            paymentStatus: getAttr(payment, "status") || "CREATED",
            suborderPaymentStatus: getAttr(suborder, "paymentStatus") || "UNPAID",
            expiresAt: getAttr(payment, "expiresAt") || null,
        });
    });
    const fulfillmentStatuses = suborders.map((suborder) => normalizeSuborderFulfillmentStatus(getAttr(suborder, "fulfillmentStatus")));
    return {
        displayStatuses,
        fulfillmentStatuses,
    };
};
const getStaticAdminActionDisabledReason = (currentStatus, paymentStatus, actionCode) => {
    if (actionCode === currentStatus) {
        return "Order is already in this status.";
    }
    if (currentStatus === "cancel") {
        return actionCode === "cancel"
            ? "Order is already in this status."
            : "Order is already cancelled and cannot return to the active fulfillment flow.";
    }
    if (currentStatus === "delivered") {
        if (actionCode === "delivered")
            return "Order is already in this status.";
        if (actionCode === "cancel") {
            return "Order is already delivered and is now in a final operational state, so cancellation is no longer allowed.";
        }
        return "Order is already delivered, so earlier operational statuses are no longer relevant.";
    }
    if (CLOSED_NEGATIVE_PAYMENT_STATUSES.has(paymentStatus) &&
        ["processing", "shipping", "delivered"].includes(actionCode)) {
        return `Parent payment is already ${paymentStatus.toLowerCase()}, so operational fulfillment cannot move forward from this snapshot.`;
    }
    return null;
};
const buildAdminTransitionActions = async (input) => {
    const actions = [];
    for (const option of ADMIN_ACTION_OPTIONS) {
        const staticReason = getStaticAdminActionDisabledReason(input.currentStatus, input.paymentStatus, option.code);
        let reason = staticReason;
        if (!reason && (option.normalizedStatus === "processing" || option.normalizedStatus === "shipped")) {
            const eligibility = await inspectAdminOrderTransitionEligibility(input.orderId, option.normalizedStatus);
            if (!eligibility.allowed) {
                reason = eligibility.message || "This order cannot move to the requested status yet.";
            }
        }
        if (!reason && option.normalizedStatus === "delivered") {
            const precheck = await inspectAdminOrderTransitionEligibility(input.orderId, "delivered");
            if (!precheck.allowed) {
                reason = precheck.message || "This order cannot be finalized yet.";
            }
            else {
                const finalization = await inspectParentOrderFinalizationEligibility(input.orderId);
                if (!finalization.allowed) {
                    reason = "This order cannot be finalized yet.";
                }
            }
        }
        actions.push(buildAction({
            code: option.code,
            label: option.label,
            enabled: !reason,
            reason,
            tone: !reason ? "emerald" : "stone",
            nextStatus: option.normalizedStatus,
            scope: "ADMIN_ORDER_STATUS",
        }));
    }
    return actions;
};
const buildAdminContractForOrder = async (input) => {
    const lifecycleContext = await loadAdminOrderLifecycleReadContext(input.orderId);
    const currentActionStatus = toAdminActionStatus(input.orderStatus);
    const availableActions = await buildAdminTransitionActions({
        orderId: input.orderId,
        currentStatus: currentActionStatus,
        paymentStatus: input.paymentStatus,
    });
    return buildAdminOrderContract({
        orderStatus: input.orderStatus,
        paymentStatus: input.paymentStatus,
        paymentMethod: input.paymentMethod,
        displayStatuses: lifecycleContext.displayStatuses,
        fulfillmentStatuses: lifecycleContext.fulfillmentStatuses,
        availableActions,
    });
};
const methodLabelFallback = (method) => {
    const normalized = String(method || "").trim().toUpperCase();
    if (normalized === "IPAYMU")
        return "iPaymu";
    if (normalized === "PLATFORM_DIRECT")
        return "Platform Direct Pay";
    if (normalized === "DUITKU")
        return "Duitku POP";
    if (normalized === "QRIS")
        return "Static QRIS";
    if (normalized === "COD" || normalized === "CASH")
        return "COD";
    return String(method || "").trim() || "Static QRIS";
};
const resolveAdminPaymentMethodLabel = (method, paymentCode, resolvedLabel) => {
    const preResolved = String(resolvedLabel || "").trim();
    if (preResolved)
        return preResolved;
    const normalized = String(method || "").trim().toUpperCase();
    if (normalized === "IPAYMU") {
        return (resolveIpaymuPaymentMethodDisplay({
            paymentCode: paymentCode ? String(paymentCode) : null,
            fallback: "iPaymu",
        }) || "iPaymu");
    }
    if (normalized === "PLATFORM_DIRECT") {
        return "Platform Direct Pay";
    }
    return (resolveDuitkuPaymentMethodDisplay({
        paymentMethod: method,
        paymentCode,
        fallback: methodLabelFallback(method),
    }) || methodLabelFallback(method));
};
const loadLatestOrderPaymentDisplayMeta = async (orderIds) => {
    const normalizedIds = Array.from(new Set(orderIds.filter((id) => Number.isFinite(id) && id > 0)));
    const metaByOrderId = new Map();
    if (normalizedIds.length === 0)
        return metaByOrderId;
    const placeholders = normalizedIds.map(() => "?").join(",");
    // 1. Latest payment attempt + events (works for DUITKU, IPAYMU, PLATFORM_DIRECT)
    const eventRows = (await sequelize.query(`
      SELECT
        opa.order_id AS orderId,
        opa.provider AS provider,
        opa.provider_last_message AS providerLastMessage,
        opae.payment_code AS paymentCode
      FROM order_payment_attempts opa
      LEFT JOIN order_payment_attempt_events opae ON opae.payment_attempt_id = opa.id
      WHERE opa.order_id IN (${placeholders})
      ORDER BY opa.order_id ASC, opa.updated_at DESC, opa.id DESC, opae.last_received_at DESC, opae.id DESC
    `, {
        replacements: normalizedIds,
        type: QueryTypes.SELECT,
    }));
    // 2. Latest iPaymu callback channel info (viaRaw / channelRaw)
    let ipaymuCbRows = [];
    try {
        ipaymuCbRows = (await sequelize.query(`
        SELECT
          opa.order_id AS orderId,
          icb.via_raw AS viaRaw,
          icb.channel_raw AS channelRaw
        FROM ipaymu_callback_inbox icb
        INNER JOIN order_payment_attempts opa
          ON opa.id = COALESCE(icb.resolved_payment_attempt_id, icb.payment_attempt_id)
        WHERE opa.order_id IN (${placeholders})
        ORDER BY opa.order_id ASC, icb.last_received_at DESC, icb.id DESC
      `, {
            replacements: normalizedIds,
            type: QueryTypes.SELECT,
        }));
    }
    catch {
        ipaymuCbRows = [];
    }
    // 3. Suborder payment qrPayload (contains ipaymuDirectInstruction channelLabel/via/channel)
    const suborderPayments = await Payment.findAll({
        attributes: ["id", "qrPayload", "paymentChannel", "updatedAt"],
        include: [
            {
                model: Suborder,
                as: "suborder",
                attributes: ["orderId"],
                where: { orderId: { [Op.in]: normalizedIds } },
                required: true,
            },
        ],
        order: [["updatedAt", "DESC"], ["id", "DESC"]],
    });
    const ipaymuInstructionByOrderId = new Map();
    for (const paymentRow of suborderPayments) {
        const orderId = Number(getAttr(paymentRow?.suborder, "orderId") || 0);
        if (!orderId || ipaymuInstructionByOrderId.has(orderId))
            continue;
        const parsed = parseIpaymuDirectInstruction(getAttr(paymentRow, "qrPayload"));
        if (parsed)
            ipaymuInstructionByOrderId.set(orderId, parsed);
    }
    const ipaymuCbByOrderId = new Map();
    for (const row of ipaymuCbRows) {
        const orderId = Number(row?.orderId || 0);
        if (!orderId || ipaymuCbByOrderId.has(orderId))
            continue;
        ipaymuCbByOrderId.set(orderId, {
            via: String(row?.viaRaw || "").trim() || null,
            channel: String(row?.channelRaw || "").trim() || null,
        });
    }
    for (const row of eventRows) {
        const orderId = Number(row?.orderId || 0);
        if (!Number.isFinite(orderId) || orderId <= 0 || metaByOrderId.has(orderId)) {
            continue;
        }
        const provider = String(row?.provider || "").trim().toUpperCase();
        const rawCode = String(row?.paymentCode || "").trim() || null;
        const instruction = ipaymuInstructionByOrderId.get(orderId) || null;
        const cb = ipaymuCbByOrderId.get(orderId) || null;
        if (provider === "IPAYMU") {
            const paymentCode = rawCode ||
                (cb?.via && cb?.channel ? `${cb.via}:${cb.channel}` : cb?.channel) ||
                (instruction?.via && instruction?.channel ? `${instruction.via}:${instruction.channel}` : null);
            const label = resolveIpaymuPaymentMethodDisplay({
                paymentCode,
                via: cb?.via || instruction?.via || null,
                channel: cb?.channel || instruction?.channel || null,
                fallback: instruction?.channelLabel || "iPaymu",
            });
            metaByOrderId.set(orderId, { paymentCode, paymentMethodLabel: label || "iPaymu" });
        }
        else if (provider === "PLATFORM_DIRECT") {
            const msg = String(row?.providerLastMessage || "").toLowerCase();
            const cleanDirectLabel = msg.includes("otomatis") || msg.includes("bridge") || msg.includes("auto")
                ? "Direct Pay (Auto-Verified)"
                : msg.includes("manual") || msg.includes("admin")
                    ? "Direct Pay (Admin Verified)"
                    : "Direct Pay (Bank Transfer)";
            metaByOrderId.set(orderId, {
                paymentCode: rawCode,
                paymentMethodLabel: cleanDirectLabel,
            });
        }
        else if (provider === "DUITKU") {
            const label = resolveDuitkuPaymentMethodDisplay({
                paymentMethod: "DUITKU",
                paymentCode: rawCode,
                fallback: "Duitku POP",
            });
            metaByOrderId.set(orderId, { paymentCode: rawCode, paymentMethodLabel: label });
        }
        else {
            metaByOrderId.set(orderId, { paymentCode: rawCode, paymentMethodLabel: null });
        }
    }
    // Fallback for orders that have an iPaymu direct instruction on Payment even without attempt rows
    for (const [orderId, instruction] of ipaymuInstructionByOrderId.entries()) {
        if (metaByOrderId.has(orderId))
            continue;
        const paymentCode = instruction?.via && instruction?.channel ? `${instruction.via}:${instruction.channel}` : null;
        const label = resolveIpaymuPaymentMethodDisplay({
            paymentCode,
            via: instruction?.via || null,
            channel: instruction?.channel || null,
            fallback: instruction?.channelLabel || "iPaymu",
        });
        metaByOrderId.set(orderId, { paymentCode, paymentMethodLabel: label || "iPaymu" });
    }
    return metaByOrderId;
};
const inspectAdminOrderTransitionEligibility = async (orderId, targetStatus) => {
    const snapshot = await loadAdminOrderTransitionSnapshot(orderId);
    const baseData = {
        targetStatus,
        totalSuborders: snapshot.totalSuborders,
        activeSuborders: snapshot.activeSuborders.length,
        aggregatePaymentStatus: snapshot.aggregatePaymentStatus,
        aggregateFulfillmentStatus: snapshot.aggregateFulfillmentStatus,
    };
    if (snapshot.totalSuborders === 0) {
        return {
            allowed: true,
            code: null,
            message: null,
            data: {
                ...baseData,
                reason: "LEGACY_ORDER_WITHOUT_SUBORDERS",
                blockingSuborders: [],
            },
        };
    }
    if (snapshot.activeSuborders.length === 0) {
        return {
            allowed: false,
            code: "PARENT_ORDER_HAS_NO_ACTIVE_SUBORDERS",
            message: "Cannot move parent order forward because every linked suborder is already cancelled.",
            data: {
                ...baseData,
                reason: "NO_ACTIVE_SUBORDERS",
                blockingSuborders: [],
            },
        };
    }
    if (targetStatus === "processing") {
        const hasStartedFulfillment = snapshot.activeSuborders.some((suborder) => STARTED_FULFILLMENT_STATUSES.has(suborder.fulfillmentStatus));
        const hasFullySettledPayment = snapshot.aggregatePaymentStatus === "PAID";
        if (hasStartedFulfillment || hasFullySettledPayment) {
            return {
                allowed: true,
                code: null,
                message: null,
                data: {
                    ...baseData,
                    reason: hasStartedFulfillment
                        ? "SUBORDER_FULFILLMENT_ALREADY_STARTED"
                        : "ALL_ACTIVE_SUBORDERS_PAID",
                    blockingSuborders: [],
                },
            };
        }
        const blockingSuborders = snapshot.activeSuborders.filter((suborder) => suborder.paymentStatus !== "PAID" &&
            !STARTED_FULFILLMENT_STATUSES.has(suborder.fulfillmentStatus));
        return {
            allowed: false,
            code: "PARENT_PROCESSING_BLOCKED_BY_SUBORDER_STATE",
            message: "Cannot move parent order to processing while active suborders are still unpaid or not yet started by the seller.",
            data: {
                ...baseData,
                reason: "ACTIVE_SUBORDERS_NOT_READY_FOR_PROCESSING",
                blockingSuborders,
            },
        };
    }
    if (targetStatus === "shipped") {
        const blockingSuborders = snapshot.activeSuborders.filter((suborder) => !SHIPPED_COMPATIBLE_FULFILLMENT_STATUSES.has(suborder.fulfillmentStatus));
        if (blockingSuborders.length === 0) {
            return {
                allowed: true,
                code: null,
                message: null,
                data: {
                    ...baseData,
                    reason: "ALL_ACTIVE_SUBORDERS_SHIPPED_OR_DELIVERED",
                    blockingSuborders: [],
                },
            };
        }
        return {
            allowed: false,
            code: "PARENT_SHIPPING_BLOCKED_BY_SUBORDER_FULFILLMENT",
            message: "Cannot move parent order to shipped while active suborders are still unfulfilled or processing.",
            data: {
                ...baseData,
                reason: "ACTIVE_SUBORDERS_NOT_READY_FOR_SHIPPING",
                blockingSuborders,
            },
        };
    }
    return {
        allowed: true,
        code: null,
        message: null,
        data: {
            ...baseData,
            reason: "NO_EXTRA_GUARD_REQUIRED",
            blockingSuborders: [],
        },
    };
};
const methodPatternMap = {
    qris: ["QRIS"],
    duitku: ["DUITKU"],
    ipaymu: ["IPAYMU"],
    platform_direct: ["PLATFORM_DIRECT", "DIRECT_PAY"],
    cash: ["cod", "cash"],
    card: ["card", "debit", "credit card", "credit_card", "visa", "master"],
    credit: ["credit", "paylater", "installment"],
};
const normalizeMethodInput = (raw) => {
    const value = String(raw || "").toLowerCase().trim();
    if (!value)
        return "";
    if (["ipaymu", "ipaymu_direct", "ipaymu direct"].includes(value))
        return "ipaymu";
    if (["platform_direct", "platform direct", "direct_pay", "direct pay"].includes(value)) {
        return "platform_direct";
    }
    if (["duitku", "duitku_pop", "duitku pop"].includes(value))
        return "duitku";
    if (["qris", "static_qris", "static qris"].includes(value))
        return "qris";
    if (value === "cash" || value === "cod")
        return "cash";
    if (value === "card" || value === "visa" || value === "mastercard")
        return "card";
    if (value === "credit")
        return "credit";
    return "";
};
const normalizePaymentStatusInput = (raw) => {
    const value = String(raw || "").trim().toUpperCase();
    const aliases = {
        PAID: "PAID",
        UNPAID: "UNPAID",
        PENDING: "PENDING_CONFIRMATION",
        PENDING_CONFIRMATION: "PENDING_CONFIRMATION",
        WAITING_PAYMENT: "UNPAID",
        FAILED: "FAILED",
        EXPIRED: "EXPIRED",
        CANCELLED: "CANCELLED",
        CANCELED: "CANCELLED",
        ISSUES: "ISSUES",
        ATTENTION: "ISSUES",
        PAYMENT_ISSUES: "ISSUES",
    };
    return aliases[value] || "";
};
const normalizeDeliveryStatusInput = (raw) => {
    const value = String(raw || "").toLowerCase().trim();
    if (!value)
        return "";
    if (["waiting_payment", "waiting-payment", "unpaid"].includes(value))
        return "waiting_payment";
    if (["ready_to_fulfill", "ready-to-fulfill", "ready", "ready_to_fulfillment"].includes(value)) {
        return "ready_to_fulfill";
    }
    if (["processing", "packed"].includes(value))
        return "processing";
    if (["in_delivery", "in-delivery", "delivery", "shipping", "shipped", "out_for_delivery"].includes(value)) {
        return "in_delivery";
    }
    if (["delivered", "complete", "completed"].includes(value))
        return "delivered";
    if (["cancelled", "canceled", "cancel"].includes(value))
        return "cancelled";
    if (["failed", "failed_delivery", "failed-delivery", "rejected"].includes(value))
        return "failed";
    return "";
};
const normalizeMethodOutput = (raw) => {
    const value = String(raw || "").toLowerCase().trim();
    if (!value)
        return "qris";
    if (value.includes("ipaymu"))
        return "ipaymu";
    if (value.includes("platform_direct") || value.includes("direct_pay"))
        return "platform_direct";
    if (value.includes("duitku"))
        return "duitku";
    if (value.includes("qris"))
        return "qris";
    if (value.includes("cod") || value.includes("cash"))
        return "cash";
    if (value.includes("credit card") || value.includes("credit_card"))
        return "card";
    if (value.includes("card") || value.includes("debit") || value.includes("visa")) {
        return "card";
    }
    if (value.includes("credit") ||
        value.includes("paylater") ||
        value.includes("installment")) {
        return "credit";
    }
    return "qris";
};
const toMethodLabel = (method) => {
    if (method === "ipaymu")
        return "iPaymu";
    if (method === "platform_direct")
        return "Platform Direct Pay";
    if (method === "duitku")
        return "Duitku POP";
    if (method === "qris")
        return "Static QRIS";
    if (method === "card")
        return "Card";
    if (method === "credit")
        return "Credit";
    return "Cash";
};
const allowedStatuses = [
    "pending",
    "processing",
    "shipping",
    "complete",
    "delivered",
    "cancelled",
    "cancel",
];
const isUiOrderStatus = (value) => allowedStatuses.includes(value);
const parseDateAtBoundary = (raw, endOfDay) => {
    const value = String(raw || "").trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value))
        return null;
    const suffix = endOfDay ? "T23:59:59.999" : "T00:00:00.000";
    const date = new Date(`${value}${suffix}`);
    if (Number.isNaN(date.getTime()))
        return null;
    return date;
};
const parsePositiveInt = (raw, fallback, min, max) => {
    const parsed = Number(raw);
    if (!Number.isFinite(parsed))
        return fallback;
    return Math.max(min, Math.min(max, Math.floor(parsed)));
};
const parseLimitDays = (raw) => {
    const parsed = Number(raw);
    if (![5, 7, 15, 30].includes(parsed))
        return 0;
    return parsed;
};
const buildOrdersWhere = (filters) => {
    const where = {};
    if (filters.userId) {
        where.userId = filters.userId;
    }
    if (filters.search) {
        const trimmedSearch = filters.search.trim();
        const likeSearch = `%${trimmedSearch}%`;
        const numericSearch = Number(trimmedSearch.replace(/\D/g, ""));
        where[Op.or] = [
            { invoiceNo: { [Op.like]: likeSearch } },
            { customerName: { [Op.like]: likeSearch } },
            { customerPhone: { [Op.like]: likeSearch } },
            { "$customer.name$": { [Op.like]: likeSearch } },
            ...(Number.isFinite(numericSearch) && numericSearch > 0 ? [{ id: numericSearch }] : []),
        ];
    }
    if (filters.status) {
        where.status = filters.status;
    }
    if (filters.paymentStatus === "ISSUES") {
        where[Op.and] = [
            ...(where[Op.and] || []),
            { status: { [Op.notIn]: ["cancelled", "canceled", "cancel", "delivered", "completed", "complete"] } },
            {
                [Op.or]: [
                    { paymentStatus: { [Op.in]: ["UNPAID", "PENDING_CONFIRMATION", "FAILED", "EXPIRED"] } },
                    { paymentStatus: null },
                    { paymentStatus: "" },
                ],
            },
        ];
    }
    else if (filters.paymentStatus) {
        where.paymentStatus = filters.paymentStatus;
    }
    if (filters.method) {
        const patterns = methodPatternMap[filters.method] || [];
        if (patterns.length > 0) {
            const methodWhere = {
                [Op.or]: patterns.map((pattern) => ({
                    paymentMethod: { [Op.like]: `%${pattern}%` },
                })),
            };
            where[Op.and] = [...(where[Op.and] || []), methodWhere];
        }
    }
    // Rule: explicit startDate/endDate overrides limitDays.
    if (filters.startDate || filters.endDate) {
        where.createdAt = {};
        if (filters.startDate)
            where.createdAt[Op.gte] = filters.startDate;
        if (filters.endDate)
            where.createdAt[Op.lte] = filters.endDate;
    }
    else if (filters.limitDays > 0) {
        const start = new Date();
        start.setHours(0, 0, 0, 0);
        start.setDate(start.getDate() - filters.limitDays);
        where.createdAt = { [Op.gte]: start };
    }
    return where;
};
const parseOrdersQuery = (query) => {
    const page = parsePositiveInt(asSingle(query.page), 1, 1, 1_000_000);
    const pageSize = parsePositiveInt(asSingle(query.pageSize) ?? asSingle(query.limit), 10, 1, 100);
    const search = String(asSingle(query.customer) ?? asSingle(query.search) ?? asSingle(query.q) ?? "").trim();
    const status = normalizeStatusInput(asSingle(query.status));
    const paymentStatus = normalizePaymentStatusInput(asSingle(query.paymentStatus));
    const method = normalizeMethodInput(asSingle(query.paymentMethod) ?? asSingle(query.method));
    const deliveryStatus = normalizeDeliveryStatusInput(asSingle(query.deliveryStatus));
    const limitDays = parseLimitDays(asSingle(query.limitDays));
    const startDate = parseDateAtBoundary(asSingle(query.startDate), false);
    const endDate = parseDateAtBoundary(asSingle(query.endDate), true);
    const userIdRaw = Number(asSingle(query.userId));
    const userId = Number.isFinite(userIdRaw) && userIdRaw > 0 ? userIdRaw : null;
    const sortKey = String(asSingle(query.sortBy) || "orderDate").trim();
    const sortMap = {
        orderDate: "createdAt",
        createdAt: "createdAt",
        amount: "totalAmount",
        totalAmount: "totalAmount",
        invoiceNo: "invoiceNo",
    };
    const sortColumn = sortMap[sortKey] || "createdAt";
    const sortDir = String(asSingle(query.sortDir) || "desc").toLowerCase() === "asc" ? "ASC" : "DESC";
    const where = buildOrdersWhere({
        search,
        status,
        paymentStatus,
        method,
        limitDays,
        startDate,
        endDate,
        userId,
    });
    const baseSummaryWhere = buildOrdersWhere({
        search,
        status: "",
        paymentStatus: "",
        method,
        limitDays,
        startDate,
        endDate,
        userId,
    });
    return {
        page,
        pageSize,
        offset: (page - 1) * pageSize,
        where,
        baseSummaryWhere,
        filters: {
            search,
            status,
            paymentStatus,
            method,
            deliveryStatus,
            limitDays,
            startDate: startDate ? startDate.toISOString() : null,
            endDate: endDate ? endDate.toISOString() : null,
            dateSource: startDate || endDate ? "dateRange" : limitDays > 0 ? "limitDays" : "none",
        },
        sort: {
            sortBy: sortKey,
            sortColumn,
            sortDir,
        },
    };
};
const deliveryStatusMatches = (deliveryStatus, suborder) => {
    const paymentStatus = normalizeSuborderPaymentStatus(getAttr(suborder, "paymentStatus"));
    const fulfillmentStatus = normalizeSuborderFulfillmentStatus(getAttr(suborder, "fulfillmentStatus"));
    const shipment = suborder?.shipment ?? suborder?.get?.("shipment") ?? null;
    const shipmentStatus = String(getAttr(shipment, "status") || "").trim().toUpperCase();
    if (deliveryStatus === "waiting_payment") {
        return paymentStatus !== "PAID" || shipmentStatus === "WAITING_PAYMENT";
    }
    if (deliveryStatus === "ready_to_fulfill") {
        return shipmentStatus === "READY_TO_FULFILL" || (paymentStatus === "PAID" && fulfillmentStatus === "UNFULFILLED");
    }
    if (deliveryStatus === "processing") {
        return fulfillmentStatus === "PROCESSING" || ["PROCESSING", "PACKED"].includes(shipmentStatus);
    }
    if (deliveryStatus === "in_delivery") {
        return fulfillmentStatus === "SHIPPED" || ["SHIPPED", "IN_TRANSIT", "OUT_FOR_DELIVERY"].includes(shipmentStatus);
    }
    if (deliveryStatus === "delivered") {
        return fulfillmentStatus === "DELIVERED" || shipmentStatus === "DELIVERED";
    }
    if (deliveryStatus === "cancelled") {
        return fulfillmentStatus === "CANCELLED" || shipmentStatus === "CANCELLED";
    }
    if (deliveryStatus === "failed") {
        return ["FAILED", "EXPIRED"].includes(paymentStatus) || shipmentStatus === "FAILED_DELIVERY";
    }
    return true;
};
const listOrderIdsForDeliveryFilter = async (deliveryStatus) => {
    if (!deliveryStatus)
        return null;
    const suborders = await Suborder.findAll({
        attributes: ["orderId", "paymentStatus", "fulfillmentStatus"],
        include: [
            {
                model: Shipment,
                as: "shipment",
                attributes: ["status"],
                required: false,
            },
        ],
    });
    return Array.from(new Set(suborders
        .filter((suborder) => deliveryStatusMatches(deliveryStatus, suborder))
        .map((suborder) => Number(getAttr(suborder, "orderId") || 0))
        .filter((orderId) => Number.isFinite(orderId) && orderId > 0)));
};
const applyDeliveryFilter = async (baseWhere, deliveryStatus) => {
    if (!deliveryStatus)
        return baseWhere;
    const orderIds = await listOrderIdsForDeliveryFilter(deliveryStatus);
    if (!orderIds || orderIds.length === 0) {
        return { ...baseWhere, id: { [Op.in]: [] } };
    }
    return { ...baseWhere, id: { [Op.in]: orderIds } };
};
const summarizeAdminOrders = async (where) => {
    const rows = await Order.findAll({
        where,
        attributes: ["status", "paymentStatus"],
        include: [
            {
                model: User,
                as: "customer",
                attributes: [],
                required: false,
            },
        ],
    });
    return rows.reduce((summary, row) => {
        const status = toUiStatus(getAttr(row, "status"));
        const paymentStatus = String(getAttr(row, "paymentStatus") || "").toUpperCase().trim();
        summary.totalOrders += 1;
        if (status === "processing" || status === "shipping")
            summary.processing += 1;
        if (status === "complete")
            summary.delivered += 1;
        // Only active (non-cancelled, non-completed) orders with unpaid/pending/failed/expired payment need attention
        const isCancelledOrComplete = status === "cancelled" || status === "complete";
        if (!isCancelledOrComplete &&
            (!paymentStatus || ["UNPAID", "PENDING_CONFIRMATION", "FAILED", "EXPIRED"].includes(paymentStatus))) {
            summary.paymentIssues += 1;
        }
        return summary;
    }, { totalOrders: 0, processing: 0, delivered: 0, paymentIssues: 0 });
};
const resolveOrderWhere = (idOrRef) => {
    const trimmed = String(idOrRef || "").trim();
    const isNumeric = /^\d+$/.test(trimmed);
    if (isNumeric) {
        return { id: Number(trimmed) };
    }
    const tpMatch = trimmed.match(/^TP-\d{6}-(\d+)(?:-S\d+)?$/i);
    if (tpMatch) {
        const parsedId = Number(tpMatch[1]);
        if (Number.isFinite(parsedId) && parsedId > 0) {
            return {
                [Op.or]: [
                    { id: parsedId },
                    { invoiceNo: trimmed },
                ],
            };
        }
    }
    return { invoiceNo: trimmed };
};
const orderDetailInclude = [
    { model: User, as: "customer", attributes: ["name", "email"] },
    {
        model: OrderCollectionClaim,
        as: "collectionClaim",
        attributes: ["id", "orderId", "rail", "claimState", "claimSource", "orderPaymentAttemptId", "claimedAt", "paidAt", "terminalAt"],
        required: false,
    },
    {
        model: OrderPaymentAttempt,
        as: "paymentAttempts",
        attributes: [
            "id",
            "orderId",
            "provider",
            "status",
            "manualReviewReason",
            "merchantOrderId",
            "providerReference",
            "providerLastMessage",
            "paymentUrl",
            "amount",
            "currency",
            "expiresAt",
            "paidAt",
            "createdAt",
            "updatedAt",
        ],
        required: false,
        include: [
            {
                model: DuitkuCallbackInbox,
                as: "callbackInboxRows",
                attributes: ["id", "paymentAttemptId", "resolvedPaymentAttemptId", "paymentCodeRaw", "bindingState", "processingResult", "lastReceivedAt", "updatedAt"],
                required: false,
            },
            {
                model: IpaymuCallbackInbox,
                as: "ipaymuCallbackInboxRows",
                attributes: ["id", "paymentAttemptId", "resolvedPaymentAttemptId", "trxIdRaw", "viaRaw", "channelRaw", "bindingState", "processingResult", "lastReceivedAt", "updatedAt"],
                required: false,
            },
            {
                model: OrderPaymentAttemptEvent,
                as: "events",
                attributes: ["id", "paymentAttemptId", "paymentCode", "lastReceivedAt", "updatedAt"],
                required: false,
            },
        ],
    },
    {
        model: OrderItem,
        as: "items",
        attributes: [
            "id",
            "quantity",
            "price",
            "variantKey",
            "variantLabel",
            "variantSelections",
            "skuSnapshot",
            "barcodeSnapshot",
            "imageSnapshot",
            ["product_id", "productId"],
        ],
        include: [
            {
                model: Product,
                as: "product",
                attributes: ["id", "name", "weight"],
            },
        ],
    },
    {
        model: Suborder,
        as: "suborders",
        attributes: [
            "id",
            "suborderNumber",
            "storeId",
            "subtotalAmount",
            "shippingAmount",
            "serviceFeeAmount",
            "totalAmount",
            "paymentMethod",
            "paymentStatus",
            "fulfillmentStatus",
            "returnStatus",
            "returnReason",
            "returnNotes",
            "returnSolutionType",
            "returnBankDetails",
            "returnRequestedAmount",
            "returnSellerOfferAmount",
            "returnApprovedRefundAmount",
            "returnBuyerEvidence",
            "returnSellerEvidence",
            "returnAdminInfoTarget",
            "returnAdminInfoNote",
            "returnCourier",
            "returnTrackingNumber",
            "returnShippedAt",
            "returnReceivedBySellerAt",
            "returnSlaDeadline",
            "returnSlaStage",
            "returnRefundTransferredAt",
            "returnRefundProofUrl",
            "returnRequestedAt",
            "returnSellerNotes",
            "returnSellerRespondedAt",
            "returnAdminNotes",
            "returnAdminDecidedAt",
        ],
        required: false,
        include: [
            {
                model: Store,
                as: "store",
                attributes: ["id", "name", "slug"],
                required: false,
            },
            {
                model: SuborderItem,
                as: "items",
                attributes: [
                    "id",
                    "productNameSnapshot",
                    "skuSnapshot",
                    "productTypeSnapshot",
                    "variantKey",
                    "variantLabel",
                    "variantSelections",
                    "barcodeSnapshot",
                    "imageSnapshot",
                    "qty",
                    "priceSnapshot",
                    "totalPrice",
                    ["product_id", "productId"],
                ],
                required: false,
                include: [
                    {
                        model: Product,
                        as: "product",
                        attributes: ["id", "name", "slug", "weight"],
                        required: false,
                    },
                ],
            },
            {
                model: Payment,
                as: "payments",
                attributes: [
                    "id",
                    "suborderId",
                    "storeId",
                    "amount",
                    "status",
                    "paymentChannel",
                    "paymentType",
                    "qrPayload",
                    "expiresAt",
                    "paidAt",
                    "updatedAt",
                ],
                required: false,
            },
            {
                model: Shipment,
                as: "shipment",
                attributes: [
                    "id",
                    "orderId",
                    "suborderId",
                    "storeId",
                    "sellerUserId",
                    "status",
                    "courierCode",
                    "courierService",
                    "trackingNumber",
                    "estimatedDelivery",
                    "shippingFee",
                    "shippingAddressSnapshot",
                    "shippingRateSnapshot",
                    "createdAt",
                    "updatedAt",
                ],
                required: false,
                include: [
                    {
                        model: TrackingEvent,
                        as: "trackingEvents",
                        attributes: [
                            "id",
                            "shipmentId",
                            "eventType",
                            "eventLabel",
                            "eventDescription",
                            "occurredAt",
                            "source",
                            "actorType",
                            "actorId",
                            "metadata",
                            "createdAt",
                        ],
                        required: false,
                    },
                ],
            },
        ],
    },
];
const toOrderDetailPayload = (orderItem, paymentDisplayMeta = null, directSession = null) => {
    const paymentCode = paymentDisplayMeta?.paymentCode ?? null;
    const legacyItems = (orderItem.items ?? []).map((item) => ({
        id: getAttr(item, "id"),
        productId: getAttr(item, "productId") ?? item.get?.("productId") ?? item.product_id,
        quantity: getAttr(item, "quantity"),
        price: Number(getAttr(item, "price") || 0),
        lineTotal: Number(getAttr(item, "price") || 0) *
            Number(getAttr(item, "quantity") || 0),
        weight: Number(getAttr(item?.product, "weight") || 0) || null,
        variantKey: String(getAttr(item, "variantKey") || "").trim() || null,
        variantLabel: String(getAttr(item, "variantLabel") || "").trim() || null,
        variantSelections: normalizeVariantSelectionsSnapshot(getAttr(item, "variantSelections")),
        sku: String(getAttr(item, "skuSnapshot") || "").trim() || null,
        barcode: String(getAttr(item, "barcodeSnapshot") || "").trim() || null,
        image: String(getAttr(item, "imageSnapshot") || "").trim() || null,
        product: item.product
            ? {
                id: getAttr(item.product, "id"),
                name: getAttr(item.product, "name"),
                weight: Number(getAttr(item.product, "weight") || 0) || null,
            }
            : null,
    }));
    const customer = orderItem.customer ?? null;
    const suborders = Array.isArray(orderItem.suborders) ? orderItem.suborders : [];
    const allSuborderPayments = suborders.flatMap((suborder) => Array.isArray(suborder?.payments) ? suborder.payments : []);
    const collection = buildPaymentCollectionDto({
        order: orderItem,
        payments: allSuborderPayments,
    });
    const effectivePaymentCode = collection.paymentCode || paymentCode;
    const preResolvedLabel = collection.paymentMethodLabel || paymentDisplayMeta?.paymentMethodLabel || null;
    const shippingReadModel = buildOrderShippingReadModel(suborders);
    const groups = suborders.map((suborder) => {
        const payments = Array.isArray(suborder?.payments)
            ? [...suborder.payments].sort((left, right) => {
                const leftTime = new Date(getAttr(left, "updatedAt") || 0).getTime();
                const rightTime = new Date(getAttr(right, "updatedAt") || 0).getTime();
                if (rightTime !== leftTime)
                    return rightTime - leftTime;
                return Number(getAttr(right, "id") || 0) - Number(getAttr(left, "id") || 0);
            })
            : [];
        const latestPayment = payments[0] ?? null;
        const paymentStatus = normalizeSuborderPaymentStatus(getAttr(suborder, "paymentStatus"));
        const paymentMethodRaw = getAttr(suborder, "paymentMethod") ?? getAttr(orderItem, "paymentMethod") ?? "QRIS";
        const paymentMethod = normalizeMethodOutput(paymentMethodRaw);
        const paymentMethodLabel = resolveAdminPaymentMethodLabel(paymentMethodRaw, effectivePaymentCode, preResolvedLabel);
        const fulfillmentStatus = normalizeSuborderFulfillmentStatus(getAttr(suborder, "fulfillmentStatus"));
        const shippingSummary = shippingReadModel.suborders.get(Number(getAttr(suborder, "id") || 0)) ?? null;
        const withdrawalEligibility = buildWithdrawalEligibilityMeta({
            paymentStatus,
            fulfillmentStatus,
            shippingStatus: shippingSummary?.shippingStatus,
            orderStatus: getAttr(orderItem, "status"),
            returnStatus: getAttr(suborder, "returnStatus"),
            totalAmount: getAttr(suborder, "totalAmount"),
            serviceFeeAmount: getAttr(suborder, "serviceFeeAmount"),
        });
        const displayStatus = resolveBuyerFacingPaymentStatus({
            paymentStatus: getAttr(latestPayment, "status") || "CREATED",
            suborderPaymentStatus: paymentStatus,
            expiresAt: getAttr(latestPayment, "expiresAt") || null,
        });
        return {
            suborderId: Number(getAttr(suborder, "id") || 0) || null,
            suborderNumber: String(getAttr(suborder, "suborderNumber") || "").trim() || null,
            storeId: Number(getAttr(suborder, "storeId") || getAttr(suborder?.store, "id") || 0) || null,
            storeName: String(getAttr(suborder?.store, "name") || `Store #${getAttr(suborder, "storeId")}`),
            storeSlug: String(getAttr(suborder?.store, "slug") || "").trim() || null,
            returnStatus: String(getAttr(suborder, "returnStatus") || "NONE"),
            returnReason: getAttr(suborder, "returnReason") || null,
            returnNotes: getAttr(suborder, "returnNotes") || null,
            returnSolutionType: getAttr(suborder, "returnSolutionType") || null,
            returnBankDetails: getAttr(suborder, "returnBankDetails") || null,
            returnRequestedAmount: Number(getAttr(suborder, "returnRequestedAmount") || 0),
            returnSellerOfferAmount: Number(getAttr(suborder, "returnSellerOfferAmount") || 0),
            returnApprovedRefundAmount: Number(getAttr(suborder, "returnApprovedRefundAmount") || 0),
            returnBuyerEvidence: getAttr(suborder, "returnBuyerEvidence") || [],
            returnSellerEvidence: getAttr(suborder, "returnSellerEvidence") || [],
            returnAdminInfoTarget: getAttr(suborder, "returnAdminInfoTarget") || null,
            returnAdminInfoNote: getAttr(suborder, "returnAdminInfoNote") || null,
            returnCourier: getAttr(suborder, "returnCourier") || null,
            returnTrackingNumber: getAttr(suborder, "returnTrackingNumber") || null,
            returnShippedAt: getAttr(suborder, "returnShippedAt") || null,
            returnReceivedBySellerAt: getAttr(suborder, "returnReceivedBySellerAt") || null,
            returnSlaDeadline: getAttr(suborder, "returnSlaDeadline") || null,
            returnSlaStage: getAttr(suborder, "returnSlaStage") || null,
            returnRefundTransferredAt: getAttr(suborder, "returnRefundTransferredAt") || null,
            returnRefundProofUrl: getAttr(suborder, "returnRefundProofUrl") || null,
            returnRequestedAt: getAttr(suborder, "returnRequestedAt") || null,
            returnSellerNotes: getAttr(suborder, "returnSellerNotes") || null,
            returnSellerRespondedAt: getAttr(suborder, "returnSellerRespondedAt") || null,
            returnAdminNotes: getAttr(suborder, "returnAdminNotes") || null,
            returnAdminDecidedAt: getAttr(suborder, "returnAdminDecidedAt") || null,
            subtotalAmount: Number(getAttr(suborder, "subtotalAmount") || 0),
            shippingAmount: Number(getAttr(suborder, "shippingAmount") || 0),
            serviceFeeAmount: Number(getAttr(suborder, "serviceFeeAmount") || 0),
            totalAmount: Number(getAttr(suborder, "totalAmount") || 0),
            paymentMethod,
            method: paymentMethod,
            paymentMethodLabel,
            methodLabel: paymentMethodLabel,
            paymentCode,
            paymentStatus,
            paymentStatusMeta: buildPaymentStatusMeta(paymentStatus),
            withdrawalEligibility,
            fulfillmentStatus,
            fulfillmentStatusMeta: buildFulfillmentStatusMeta(fulfillmentStatus),
            shippingStatus: shippingSummary?.shippingStatus ?? fulfillmentStatus,
            shippingStatusMeta: shippingSummary?.shippingStatusMeta ?? buildFulfillmentStatusMeta(fulfillmentStatus),
            courierName: shippingSummary?.courierCode ||
                (Array.isArray(shippingSummary?.shipments) && shippingSummary.shipments[0]?.courierCode) ||
                null,
            courierCode: shippingSummary?.courierCode ||
                (Array.isArray(shippingSummary?.shipments) && shippingSummary.shipments[0]?.courierCode) ||
                null,
            courierService: shippingSummary?.courierService ||
                (Array.isArray(shippingSummary?.shipments) && shippingSummary.shipments[0]?.courierService) ||
                null,
            trackingNumber: shippingSummary?.trackingNumber ||
                (Array.isArray(shippingSummary?.shipments) && shippingSummary.shipments[0]?.trackingNumber) ||
                null,
            trackingNo: shippingSummary?.trackingNumber ||
                (Array.isArray(shippingSummary?.shipments) && shippingSummary.shipments[0]?.trackingNumber) ||
                null,
            shippingFee: Number(shippingSummary?.shippingFee ?? getAttr(suborder, "shippingAmount") ?? 0),
            shipments: Array.isArray(shippingSummary?.shipments) ? shippingSummary.shipments : [],
            trackingUrl: shippingSummary?.trackingUrl || null,
            trackingEvents: Array.isArray(shippingSummary?.trackingEvents)
                ? shippingSummary.trackingEvents
                : [],
            latestTrackingEvent: shippingSummary?.latestTrackingEvent || null,
            missingTrackingTimeline: Boolean(shippingSummary?.missingTrackingTimeline),
            incompleteTrackingData: Boolean(shippingSummary?.incompleteTrackingData),
            usedLegacyFallback: Boolean(shippingSummary?.usedLegacyFallback),
            hasPersistedShipment: Boolean(shippingSummary?.hasPersistedShipment),
            compatibilityMatchesStorage: typeof shippingSummary?.compatibilityMatchesStorage === "boolean"
                ? shippingSummary.compatibilityMatchesStorage
                : true,
            payment: latestPayment
                ? {
                    id: Number(getAttr(latestPayment, "id") || 0) || null,
                    status: String(getAttr(latestPayment, "status") || "CREATED"),
                    statusMeta: buildPaymentStatusMeta(getAttr(latestPayment, "status") || "CREATED"),
                    paymentChannel: String(getAttr(latestPayment, "paymentChannel") || ""),
                    paymentType: String(getAttr(latestPayment, "paymentType") || ""),
                    paymentMethod,
                    paymentMethodLabel,
                    paymentCode,
                    displayStatus,
                    displayStatusMeta: buildPaymentStatusMeta(displayStatus),
                    expiresAt: getAttr(latestPayment, "expiresAt") || null,
                    paidAt: getAttr(latestPayment, "paidAt") || null,
                }
                : null,
            isNonPhysicalSuborder: (Array.isArray(suborder?.items) ? suborder.items : []).length > 0 &&
                (Array.isArray(suborder?.items) ? suborder.items : []).every((item) => {
                    const type = String(getAttr(item, "productTypeSnapshot") || "physical").trim().toLowerCase();
                    return type === "digital" || type === "service";
                }),
            items: (Array.isArray(suborder?.items) ? suborder.items : []).map((item) => {
                const itemProductType = String(getAttr(item, "productTypeSnapshot") || "physical").trim().toLowerCase();
                const itemWeight = Number(getAttr(item?.product, "weight") || 0) || null;
                return {
                    id: Number(getAttr(item, "id") || 0) || null,
                    productId: Number(getAttr(item, "productId") || 0) || null,
                    productName: String(getAttr(item, "productNameSnapshot") ||
                        getAttr(item?.product, "name") ||
                        `Product #${getAttr(item, "productId")}`),
                    slug: String(getAttr(item?.product, "slug") || "").trim() || null,
                    qty: Number(getAttr(item, "qty") || 0),
                    price: Number(getAttr(item, "priceSnapshot") || 0),
                    lineTotal: Number(getAttr(item, "totalPrice") || 0),
                    weight: itemWeight,
                    image: String(getAttr(item, "imageSnapshot") || "").trim() || null,
                    variantKey: String(getAttr(item, "variantKey") || "").trim() || null,
                    variantLabel: String(getAttr(item, "variantLabel") || "").trim() || null,
                    variantSelections: normalizeVariantSelectionsSnapshot(getAttr(item, "variantSelections")),
                    sku: String(getAttr(item, "skuSnapshot") || "").trim() || null,
                    barcode: String(getAttr(item, "barcodeSnapshot") || "").trim() || null,
                    productType: itemProductType,
                    productTypeSnapshot: getAttr(item, "productTypeSnapshot") || null,
                    isPhysical: itemProductType === "physical",
                    isDigital: itemProductType === "digital",
                    isService: itemProductType === "service",
                };
            }),
        };
    });
    const splitSnapshotItems = groups.flatMap((group) => (Array.isArray(group?.items) ? group.items : []).map((item) => ({
        id: item.id,
        productId: item.productId,
        storeId: group.storeId,
        storeName: group.storeName,
        name: item.productName,
        productName: item.productName,
        quantity: item.qty,
        qty: item.qty,
        price: item.price,
        lineTotal: item.lineTotal,
        weight: item.weight,
        variantKey: item.variantKey,
        variantLabel: item.variantLabel,
        variantSelections: item.variantSelections,
        sku: item.sku,
        barcode: item.barcode,
        image: item.image,
        productType: item.productType,
        productTypeSnapshot: item.productTypeSnapshot,
        isPhysical: item.isPhysical,
        isDigital: item.isDigital,
        isService: item.isService,
        product: item.productId
            ? {
                id: item.productId,
                name: item.productName,
                slug: item.slug,
                weight: item.weight,
            }
            : null,
    })));
    const items = splitSnapshotItems.length > 0 ? splitSnapshotItems : legacyItems;
    const totalPackageWeight = items.reduce((sum, item) => {
        const isNonPhysical = Boolean(item.isDigital || item.isService);
        if (isNonPhysical)
            return sum;
        const w = Number(item.weight || 0);
        const q = Number(item.qty || item.quantity || 1);
        return sum + (w > 0 ? w * q : 0);
    }, 0);
    const computedSubtotal = items.reduce((sum, item) => {
        return sum + Number(item.lineTotal || 0);
    }, 0);
    const subtotalSnapshot = Number(getAttr(orderItem, "subtotalAmount"));
    const shippingSnapshot = Number(getAttr(orderItem, "shippingAmount") ?? 0);
    const serviceFeeAmount = Number(getAttr(orderItem, "serviceFeeAmount") || 0);
    const discount = Number(getAttr(orderItem, "discountAmount") || 0);
    const subtotal = Number.isFinite(subtotalSnapshot) ? subtotalSnapshot : computedSubtotal;
    const shipping = Number.isFinite(shippingSnapshot) ? shippingSnapshot : 0;
    const totalSnapshot = Number(getAttr(orderItem, "totalAmount"));
    const totalAmount = Number.isFinite(totalSnapshot)
        ? totalSnapshot
        : Math.max(0, subtotal + shipping + serviceFeeAmount - discount);
    const paymentMethodRaw = getAttr(orderItem, "paymentMethod") ?? "QRIS";
    const paymentMethod = normalizeMethodOutput(paymentMethodRaw);
    const paymentMethodLabel = resolveAdminPaymentMethodLabel(paymentMethodRaw, effectivePaymentCode, preResolvedLabel);
    const withdrawalEligibilitySummary = summarizeWithdrawalEligibility(groups.map((group) => group.withdrawalEligibility).filter(Boolean));
    const attemptsList = Array.isArray(orderItem.paymentAttempts)
        ? orderItem.paymentAttempts
        : [];
    const latestAttempt = [...attemptsList].sort((left, right) => {
        const leftTime = new Date(getAttr(left, "updatedAt") || getAttr(left, "createdAt") || 0).getTime();
        const rightTime = new Date(getAttr(right, "updatedAt") || getAttr(right, "createdAt") || 0).getTime();
        return rightTime - leftTime;
    })[0] ?? null;
    const gatewayTransactionRef = String(collection?.ipaymuDirectInstruction?.transactionId ||
        getAttr(directSession, "referenceCode") ||
        getAttr(latestAttempt, "providerReference") ||
        "").trim() || null;
    // Authoritative paidAt timestamp across DirectPaymentSession, attempt, claim, and suborder payments
    const orderPaymentStatusUpper = String(getAttr(orderItem, "paymentStatus") || "")
        .toUpperCase()
        .trim();
    const isOrderSettled = orderPaymentStatusUpper === "PAID" || orderPaymentStatusUpper === "SETTLED";
    const paidAt = getAttr(directSession, "paidAt") ||
        getAttr(latestAttempt, "paidAt") ||
        getAttr(orderItem?.collectionClaim, "paidAt") ||
        groups.map((g) => g.payment?.paidAt).find(Boolean) ||
        (isOrderSettled
            ? getAttr(directSession, "updatedAt") ||
                getAttr(latestAttempt, "updatedAt") ||
                getAttr(orderItem, "updatedAt")
            : null) ||
        null;
    // Unique transfer code reconciliation for Platform Direct Pay (e.g. Rp 147 -> Rp 28.147)
    const isPlatformDirectRail = Boolean(directSession) ||
        String(collection.collectionRail || collection.provider || paymentMethod || "")
            .toUpperCase()
            .includes("DIRECT");
    const directSessionUniqueCode = Number(getAttr(directSession, "uniqueCode") || 0);
    const directSessionPayable = Number(getAttr(directSession, "payableAmount") || 0);
    const attemptAmount = Number(getAttr(latestAttempt, "amount") || 0);
    const rawBridgeNote = String(getAttr(latestAttempt, "providerLastMessage") || "");
    const bridgeAmountMatch = rawBridgeNote.match(/Rp\s*([\d.,]+)/i);
    const parsedBridgeAmount = bridgeAmountMatch
        ? Number(bridgeAmountMatch[1].replace(/[.,]/g, ""))
        : 0;
    const candidatePaidAmount = directSessionPayable > totalAmount
        ? directSessionPayable
        : attemptAmount > totalAmount
            ? attemptAmount
            : parsedBridgeAmount > totalAmount
                ? parsedBridgeAmount
                : 0;
    const rawUniqueDelta = directSessionUniqueCode >= 1 && directSessionUniqueCode <= 999
        ? Math.round(directSessionUniqueCode)
        : isPlatformDirectRail && candidatePaidAmount > totalAmount
            ? Math.round(candidatePaidAmount - totalAmount)
            : 0;
    const uniqueCodeAmount = rawUniqueDelta >= 1 && rawUniqueDelta <= 999 ? rawUniqueDelta : 0;
    const paidAmount = uniqueCodeAmount > 0 ? totalAmount + uniqueCodeAmount : totalAmount;
    return {
        id: getAttr(orderItem, "id"),
        ref: getAttr(orderItem, "invoiceNo") ?? String(getAttr(orderItem, "id") ?? ""),
        invoiceNo: getAttr(orderItem, "invoiceNo"),
        collection,
        collectionRail: collection.collectionRail,
        claimState: collection.claimState,
        attemptStatus: collection.attemptStatus,
        callbackState: collection.callbackState,
        manualReviewReason: collection.manualReviewReason,
        paymentUrl: collection.paymentUrl,
        gatewayTransactionRef,
        paidAt,
        uniqueCodeAmount,
        paidAmount,
        checkoutMode: String(getAttr(orderItem, "checkoutMode") || "").toUpperCase().trim() || "LEGACY",
        rawStatus: String(getAttr(orderItem, "status") || "pending"),
        status: toUiStatus(getAttr(orderItem, "status")),
        paymentStatus: String(getAttr(orderItem, "paymentStatus") || "").toUpperCase().trim() || "UNPAID",
        paymentStatusMeta: buildPaymentStatusMeta(String(getAttr(orderItem, "paymentStatus") || "").toUpperCase().trim() || "UNPAID"),
        withdrawalEligibility: withdrawalEligibilitySummary,
        withdrawalEligibilitySummary,
        isNonPhysicalOrder: items.length > 0 && items.every((item) => item.isDigital || item.isService),
        totalAmount,
        subtotal,
        subtotalAmount: subtotal,
        discount,
        shipping,
        packageWeight: totalPackageWeight > 0 ? Number(totalPackageWeight.toFixed(2)) : null,
        shippingDetails: {
            courier: groups[0]?.courierName ||
                groups[0]?.courierCode ||
                shippingReadModel?.courierCode ||
                (Array.isArray(shippingReadModel?.shipments) && shippingReadModel.shipments[0]?.courierCode) ||
                null,
            courierCode: groups[0]?.courierCode ||
                shippingReadModel?.courierCode ||
                (Array.isArray(shippingReadModel?.shipments) && shippingReadModel.shipments[0]?.courierCode) ||
                null,
            service: groups[0]?.courierService ||
                shippingReadModel?.courierService ||
                (Array.isArray(shippingReadModel?.shipments) && shippingReadModel.shipments[0]?.courierService) ||
                null,
            courierService: groups[0]?.courierService ||
                shippingReadModel?.courierService ||
                (Array.isArray(shippingReadModel?.shipments) && shippingReadModel.shipments[0]?.courierService) ||
                null,
            trackingNumber: groups[0]?.trackingNumber ||
                shippingReadModel?.trackingNumber ||
                (Array.isArray(shippingReadModel?.shipments) && shippingReadModel.shipments[0]?.trackingNumber) ||
                null,
            trackingNo: groups[0]?.trackingNo ||
                groups[0]?.trackingNumber ||
                shippingReadModel?.trackingNumber ||
                (Array.isArray(shippingReadModel?.shipments) && shippingReadModel.shipments[0]?.trackingNumber) ||
                null,
            shippingFee: shipping,
            totalWeight: totalPackageWeight > 0 ? Number(totalPackageWeight.toFixed(2)) : null,
        },
        serviceFeeAmount,
        total: totalAmount,
        grandTotal: totalAmount,
        createdAt: getAttr(orderItem, "createdAt"),
        updatedAt: getAttr(orderItem, "updatedAt"),
        customerName: getAttr(orderItem, "customerName") ?? customer?.name ?? null,
        customerEmail: getAttr(customer, "email") ?? null,
        customerPhone: getAttr(orderItem, "customerPhone") ?? null,
        customerAddress: getAttr(orderItem, "customerAddress") ?? null,
        customerNotes: getAttr(orderItem, "customerNotes") ?? null,
        paymentMethod,
        method: paymentMethod,
        paymentMethodLabel,
        methodLabel: paymentMethodLabel,
        paymentCode: effectivePaymentCode,
        shipmentCount: shippingReadModel.shipmentCount,
        shippingStatus: shippingReadModel.shippingStatus,
        shippingStatusMeta: shippingReadModel.shippingStatusMeta,
        latestTrackingEvent: shippingReadModel.latestTrackingEvent,
        hasActiveShipment: shippingReadModel.hasActiveShipment,
        hasTrackingNumber: shippingReadModel.hasTrackingNumber,
        usedLegacyFallback: shippingReadModel.usedLegacyFallback,
        shipmentAuditMeta: shippingReadModel.shipmentAuditMeta,
        suborderShipmentSummary: shippingReadModel.suborderShipmentSummary,
        shipments: shippingReadModel.shipments,
        groups,
        items,
    };
};
// GET list with pagination, search, status/method/date filters.
router.get("/", requireStaffOrAdmin, async (req, res) => {
    try {
        const parsed = parseOrdersQuery(req.query || {});
        const { page, pageSize, offset, where } = parsed;
        const filteredWhere = await applyDeliveryFilter(where, parsed.filters.deliveryStatus);
        const { rows, count } = await Order.findAndCountAll({
            where: filteredWhere,
            include: [
                {
                    model: User,
                    as: "customer",
                    attributes: ["id", "name", "email"],
                    required: false,
                },
            ],
            attributes: [
                "id",
                "invoiceNo",
                "checkoutMode",
                "status",
                "paymentStatus",
                "createdAt",
                "totalAmount",
                "customerName",
                "customerPhone",
                "paymentMethod",
            ],
            order: [[parsed.sort.sortColumn, parsed.sort.sortDir]],
            limit: pageSize,
            offset,
            distinct: true,
            col: "id",
        });
        const paymentMetaByOrderId = await loadLatestOrderPaymentDisplayMeta(rows.map((orderRow) => Number(getAttr(orderRow, "id") || 0)));
        const items = await Promise.all(rows.map(async (orderRow) => {
            const customer = orderRow?.customer ??
                orderRow?.get?.("customer") ??
                orderRow?.dataValues?.customer ??
                null;
            const id = Number(getAttr(orderRow, "id") || 0);
            const invoiceNo = getAttr(orderRow, "invoiceNo");
            const amount = Number(getAttr(orderRow, "totalAmount") ??
                getAttr(orderRow, "total") ??
                getAttr(orderRow, "grandTotal") ??
                0);
            const methodRaw = getAttr(orderRow, "paymentMethod") ?? "COD";
            const method = normalizeMethodOutput(methodRaw);
            const paymentMeta = paymentMetaByOrderId.get(id) ?? null;
            const paymentCode = paymentMeta?.paymentCode ?? null;
            const paymentMethodLabel = resolveAdminPaymentMethodLabel(methodRaw, paymentCode, paymentMeta?.paymentMethodLabel ?? null);
            const customerName = getAttr(orderRow, "customerName") ??
                getAttr(orderRow, "shippingName") ??
                customer?.name ??
                "Guest";
            const rawOrderStatus = String(getAttr(orderRow, "status") || "pending");
            const paymentStatus = String(getAttr(orderRow, "paymentStatus") || "").toUpperCase().trim() || "UNPAID";
            const suborders = await Suborder.findAll({
                where: { orderId: id },
                attributes: [
                    "id",
                    "paymentStatus",
                    "fulfillmentStatus",
                    "returnStatus",
                    "totalAmount",
                    "serviceFeeAmount",
                ],
                include: [
                    {
                        model: Shipment,
                        as: "shipment",
                        required: false,
                        include: [
                            {
                                model: TrackingEvent,
                                as: "trackingEvents",
                                attributes: [
                                    "id",
                                    "shipmentId",
                                    "eventType",
                                    "eventLabel",
                                    "eventDescription",
                                    "occurredAt",
                                    "source",
                                    "actorType",
                                    "actorId",
                                    "metadata",
                                    "createdAt",
                                ],
                                required: false,
                            },
                        ],
                    },
                ],
                order: [["id", "ASC"]],
            });
            const shippingReadModel = buildOrderShippingReadModel(suborders);
            const withdrawalEligibilitySummary = summarizeWithdrawalEligibility(suborders.map((suborder) => buildWithdrawalEligibilityMeta({
                paymentStatus: getAttr(suborder, "paymentStatus"),
                fulfillmentStatus: getAttr(suborder, "fulfillmentStatus"),
                shippingStatus: getAttr(suborder?.shipment, "status"),
                returnStatus: getAttr(suborder, "returnStatus"),
                orderStatus: rawOrderStatus,
                totalAmount: getAttr(suborder, "totalAmount"),
                serviceFeeAmount: getAttr(suborder, "serviceFeeAmount"),
            })));
            const contract = await buildAdminContractForOrder({
                orderId: id,
                orderStatus: rawOrderStatus,
                paymentStatus,
                paymentMethod: String(methodRaw || "COD"),
            });
            return {
                id,
                ref: invoiceNo ?? String(id ?? ""),
                orderId: id,
                invoiceNo,
                checkoutMode: String(getAttr(orderRow, "checkoutMode") || "").toUpperCase().trim() || "LEGACY",
                orderTime: getAttr(orderRow, "createdAt"),
                createdAt: getAttr(orderRow, "createdAt"),
                customerName,
                customerEmail: customer?.email ?? null,
                customerPhone: getAttr(orderRow, "customerPhone") ??
                    getAttr(orderRow, "shippingPhone") ??
                    customer?.phone ??
                    null,
                method,
                paymentMethod: method,
                methodLabel: paymentMethodLabel,
                paymentMethodLabel,
                paymentCode,
                amount,
                totalAmount: amount,
                rawStatus: rawOrderStatus,
                status: toUiStatus(rawOrderStatus),
                paymentStatus,
                paymentStatusMeta: buildPaymentStatusMeta(paymentStatus),
                withdrawalEligibility: withdrawalEligibilitySummary,
                withdrawalEligibilitySummary,
                shippingStatus: shippingReadModel.shippingStatus,
                shippingStatusMeta: shippingReadModel.shippingStatusMeta,
                latestTrackingEvent: shippingReadModel.latestTrackingEvent,
                hasActiveShipment: shippingReadModel.hasActiveShipment,
                hasTrackingNumber: shippingReadModel.hasTrackingNumber,
                usedLegacyFallback: shippingReadModel.usedLegacyFallback,
                shipmentAuditMeta: shippingReadModel.shipmentAuditMeta,
                suborderShipmentSummary: shippingReadModel.suborderShipmentSummary,
                contract,
            };
        }));
        const totalPages = Math.max(1, Math.ceil(count / pageSize));
        const summary = await summarizeAdminOrders(parsed.baseSummaryWhere);
        return res.json({
            success: true,
            data: {
                items,
                total: count,
                page,
                pageSize,
                totalPages,
                // Backward compatibility for existing admin client consumers.
                limit: pageSize,
                totalItems: count,
                filters: parsed.filters,
                summary,
            },
        });
    }
    catch (error) {
        console.error("[admin.orders list] error", error);
        return res.status(500).json({ message: "Failed to load orders." });
    }
});
const exportOrdersCsv = async (req, res) => {
    try {
        const parsed = parseOrdersQuery(req.query || {});
        const filteredWhere = await applyDeliveryFilter(parsed.where, parsed.filters.deliveryStatus);
        const rows = await Order.findAll({
            where: filteredWhere,
            attributes: [
                "id",
                "invoiceNo",
                "checkoutMode",
                "status",
                "paymentStatus",
                "createdAt",
                "totalAmount",
                "customerName",
                "paymentMethod",
            ],
            include: [
                {
                    model: User,
                    as: "customer",
                    attributes: ["name", "email"],
                    required: false,
                },
            ],
            order: [[parsed.sort.sortColumn, parsed.sort.sortDir]],
        });
        const paymentMetaByOrderId = await loadLatestOrderPaymentDisplayMeta(rows.map((orderRow) => Number(getAttr(orderRow, "id") || 0)));
        const header = csvRow([
            "Invoice No",
            "Order Time",
            "Customer Name",
            "Method",
            "Payment Status",
            "Amount",
            "Status",
        ]);
        const lines = rows.map((orderRow) => {
            const customer = orderRow?.customer ??
                orderRow?.get?.("customer") ??
                orderRow?.dataValues?.customer ??
                null;
            const orderId = Number(getAttr(orderRow, "id") || 0);
            const rawInvoice = getAttr(orderRow, "invoiceNo") ?? String(orderId || "");
            const createdAtRaw = getAttr(orderRow, "createdAt");
            const invoiceNo = formatCompactOrderNumber(rawInvoice, orderId, createdAtRaw);
            const createdAt = createdAtRaw
                ? new Date(createdAtRaw).toISOString().replace("T", " ").slice(0, 19)
                : "";
            const customerName = getAttr(orderRow, "customerName") ?? customer?.name ?? customer?.email ?? "Guest";
            const methodRaw = getAttr(orderRow, "paymentMethod") ?? "COD";
            const paymentMeta = paymentMetaByOrderId.get(orderId) ?? null;
            const method = resolveAdminPaymentMethodLabel(methodRaw, paymentMeta?.paymentCode ?? null, paymentMeta?.paymentMethodLabel ?? null);
            const paymentStatus = String(getAttr(orderRow, "paymentStatus") || "UNPAID").toUpperCase().trim();
            const amount = Number(getAttr(orderRow, "totalAmount") ?? 0);
            const status = toUiStatus(getAttr(orderRow, "status"));
            return csvRow([invoiceNo, createdAt, customerName, method, paymentStatus, amount, status]);
        });
        const now = new Date();
        const stampDate = now.toISOString().slice(0, 10);
        const filename = `tp-preneurs-orders-${stampDate}.csv`;
        const csv = [header, ...lines].join("\n");
        res.setHeader("Content-Type", "text/csv; charset=utf-8");
        res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
        return res.status(200).send(csv);
    }
    catch (error) {
        console.error("[admin.orders export] error", error);
        return res.status(500).json({ message: "Failed to export orders." });
    }
};
router.get("/export", requireStaffOrAdmin, exportOrdersCsv);
router.get("/export.csv", requireStaffOrAdmin, exportOrdersCsv);
const findOrderDetail = async (lookup, preferInvoiceLookup = false) => {
    if (!lookup)
        return null;
    if (!preferInvoiceLookup) {
        return Order.findOne({
            where: resolveOrderWhere(lookup),
            include: orderDetailInclude,
        });
    }
    let orderItem = await Order.findOne({
        where: { invoiceNo: lookup },
        include: orderDetailInclude,
    });
    if (!orderItem && /^\d+$/.test(lookup)) {
        // Backward-compat fallback for legacy numeric links.
        orderItem = await Order.findOne({
            where: { id: Number(lookup) },
            include: orderDetailInclude,
        });
    }
    if (!orderItem && /^TP-\d{6}-(\d+)$/i.test(lookup)) {
        const match = lookup.match(/^TP-\d{6}-(\d+)$/i);
        const parsedId = Number(match?.[1]);
        if (Number.isFinite(parsedId) && parsedId > 0) {
            orderItem = await Order.findOne({
                where: { id: parsedId },
                include: orderDetailInclude,
            });
        }
    }
    return orderItem;
};
const sendOrderDetail = async (res, lookup, preferInvoiceLookup = false) => {
    const orderItem = await findOrderDetail(lookup, preferInvoiceLookup);
    if (!orderItem) {
        return res.status(404).json({ message: "Not found" });
    }
    const orderId = Number(getAttr(orderItem, "id") || 0);
    const [paymentMetaByOrderId, directSessions] = await Promise.all([
        loadLatestOrderPaymentDisplayMeta([orderId]),
        orderId > 0
            ? DirectPaymentSession.findAll({
                where: { orderId },
                attributes: [
                    "id",
                    "orderId",
                    "referenceCode",
                    "channelLabel",
                    "baseAmount",
                    "uniqueCode",
                    "payableAmount",
                    "status",
                    "settledBy",
                    "paidAt",
                    "updatedAt",
                ],
                order: [
                    ["updatedAt", "DESC"],
                    ["id", "DESC"],
                ],
                limit: 5,
            }).catch(() => [])
            : Promise.resolve([]),
    ]);
    const directSession = directSessions.find((s) => String(getAttr(s, "status") || "").toUpperCase() === "PAID") ||
        directSessions[0] ||
        null;
    const payload = toOrderDetailPayload(orderItem, paymentMetaByOrderId.get(orderId) ?? null, directSession);
    const contract = await buildAdminContractForOrder({
        orderId: Number(payload.id || 0),
        orderStatus: payload.rawStatus || payload.status || "pending",
        paymentStatus: payload.paymentStatus || "UNPAID",
        paymentMethod: String(payload.paymentMethod || payload.method || "COD"),
    });
    return res.json({
        success: true,
        data: {
            ...payload,
            contract,
        },
    });
};
router.get("/by-invoice/:invoiceNo", requireStaffOrAdmin, async (req, res) => {
    const invoiceNo = String(asSingle(req.params.invoiceNo) ?? "").trim();
    if (!invoiceNo) {
        return res.status(400).json({ message: "Invalid invoice no" });
    }
    return sendOrderDetail(res, invoiceNo, true);
});
router.get("/shipping-reconciliation/report", requireStaffOrAdmin, async (req, res) => {
    try {
        const report = await listAdminShippingReconciliationReport(req.query || {});
        return res.json({
            success: true,
            data: report.items,
            meta: report.meta,
        });
    }
    catch (error) {
        console.error("[admin/orders:shipping-reconciliation] error", error);
        return res.status(500).json({
            success: false,
            message: "Failed to load shipping reconciliation report.",
        });
    }
});
// GET /api/admin/orders/disputes/queue (Dispute Center list with SLA timers)
router.get("/disputes/queue", requireStaffOrAdmin, async (req, res) => {
    try {
        const tab = String(req.query.tab || req.query.status || "all").toLowerCase().trim();
        const search = String(req.query.search || "").toLowerCase().trim();
        const page = Math.max(1, Number(req.query.page) || 1);
        const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
        const offset = (page - 1) * limit;
        let statusCondition = { [Op.notIn]: ["NONE", ""] };
        if (tab === "dispute") {
            statusCondition = { [Op.in]: ["RETURN_DISPUTED", "NEED_MORE_INFO"] };
        }
        else if (tab === "requested") {
            statusCondition = { [Op.in]: ["RETURN_REQUESTED", "SELLER_OFFERED_PARTIAL"] };
        }
        else if (tab === "shipping") {
            statusCondition = { [Op.in]: ["WAITING_RETURN_SHIPPING", "RETURN_IN_TRANSIT"] };
        }
        else if (tab === "need_info") {
            statusCondition = "NEED_MORE_INFO";
        }
        else if (tab === "completed") {
            statusCondition = { [Op.in]: ["REFUNDED", "PARTIAL_REFUNDED", "RETURN_REJECTED"] };
        }
        const whereCondition = {
            returnStatus: statusCondition,
        };
        if (search) {
            whereCondition[Op.or] = [
                { suborderNumber: { [Op.like]: `%${search}%` } },
                { returnReason: { [Op.like]: `%${search}%` } },
                { returnNotes: { [Op.like]: `%${search}%` } },
            ];
        }
        const { count, rows } = await Suborder.findAndCountAll({
            where: whereCondition,
            include: [
                {
                    model: Order,
                    as: "order",
                    attributes: ["id", "invoiceNo", "customerName", "customerPhone", "createdAt"],
                    include: [
                        {
                            model: User,
                            as: "customer",
                            attributes: ["id", "name", "email"],
                            required: false,
                        },
                    ],
                },
                {
                    model: Store,
                    as: "store",
                    attributes: ["id", "name", "slug"],
                    required: false,
                },
                {
                    model: Shipment,
                    as: "shipment",
                    attributes: ["id", "courierCode", "trackingNumber", "status"],
                    required: false,
                },
            ],
            order: [
                [
                    sequelize.literal("CASE WHEN `Suborder`.`return_status` IN ('RETURN_DISPUTED', 'NEED_MORE_INFO') THEN 1 WHEN `Suborder`.`return_status` IN ('RETURN_REQUESTED', 'WAITING_RETURN_SHIPPING', 'RETURN_IN_TRANSIT', 'SELLER_OFFERED_PARTIAL') THEN 2 ELSE 3 END"),
                    "ASC",
                ],
                ["returnSlaDeadline", "ASC"],
                ["returnRequestedAt", "DESC"],
            ],
            limit,
            offset,
            distinct: true,
        });
        const now = new Date();
        const items = rows.map((sub) => {
            const order = sub.order;
            const store = sub.store;
            const shipment = sub.shipment;
            const deadline = sub.returnSlaDeadline ? new Date(sub.returnSlaDeadline) : null;
            let remainingSeconds = deadline ? Math.max(0, Math.floor((deadline.getTime() - now.getTime()) / 1000)) : null;
            let isOverdue = deadline ? deadline.getTime() < now.getTime() : false;
            return {
                suborderId: sub.id,
                suborderNumber: sub.suborderNumber,
                orderId: sub.orderId,
                invoiceNo: order?.invoiceNo || `ORDER #${sub.orderId}`,
                customerName: order?.customer?.name || order?.customerName || "Pembeli",
                customerEmail: order?.customer?.email || null,
                customerPhone: order?.customerPhone || null,
                storeName: store?.name || `Toko #${sub.storeId}`,
                storeSlug: store?.slug || null,
                totalAmount: Number(sub.totalAmount || 0),
                returnStatus: sub.returnStatus,
                returnReason: sub.returnReason,
                returnNotes: sub.returnNotes,
                returnSolutionType: sub.returnSolutionType,
                returnBankDetails: sub.returnBankDetails,
                returnRequestedAmount: Number(sub.returnRequestedAmount || 0),
                returnSellerOfferAmount: Number(sub.returnSellerOfferAmount || 0),
                returnApprovedRefundAmount: Number(sub.returnApprovedRefundAmount || 0),
                returnBuyerEvidence: sub.returnBuyerEvidence || [],
                returnSellerEvidence: sub.returnSellerEvidence || [],
                returnAdminInfoTarget: sub.returnAdminInfoTarget,
                returnAdminInfoNote: sub.returnAdminInfoNote,
                returnCourier: sub.returnCourier || shipment?.courierCode || null,
                returnTrackingNumber: sub.returnTrackingNumber || shipment?.trackingNumber || null,
                returnSlaDeadline: sub.returnSlaDeadline,
                returnSlaStage: sub.returnSlaStage,
                remainingSeconds,
                isOverdue,
                returnRequestedAt: sub.returnRequestedAt,
                returnSellerNotes: sub.returnSellerNotes,
                returnSellerRespondedAt: sub.returnSellerRespondedAt,
                returnAdminNotes: sub.returnAdminNotes,
                returnAdminDecidedAt: sub.returnAdminDecidedAt,
                returnRefundTransferredAt: sub.returnRefundTransferredAt,
                returnRefundProofUrl: sub.returnRefundProofUrl,
            };
        });
        // Summary counts for tabs
        const countsByStatus = await Suborder.findAll({
            attributes: [
                "returnStatus",
                [sequelize.fn("COUNT", sequelize.col("id")), "count"],
            ],
            where: {
                returnStatus: { [Op.notIn]: ["NONE", ""] },
            },
            group: [sequelize.col("Suborder.return_status")],
            raw: true,
        });
        const summary = {
            total: count,
            activeDisputes: 0,
            awaitingSeller: 0,
            waitingShipping: 0,
            needMoreInfo: 0,
            completed: 0,
        };
        for (const c of countsByStatus) {
            const st = String(c.returnStatus || "").toUpperCase();
            const cnt = Number(c.count || 0);
            if (["RETURN_DISPUTED"].includes(st))
                summary.activeDisputes += cnt;
            if (["RETURN_REQUESTED", "SELLER_OFFERED_PARTIAL"].includes(st))
                summary.awaitingSeller += cnt;
            if (["WAITING_RETURN_SHIPPING", "RETURN_IN_TRANSIT"].includes(st))
                summary.waitingShipping += cnt;
            if (["NEED_MORE_INFO"].includes(st))
                summary.needMoreInfo += cnt;
            if (["REFUNDED", "PARTIAL_REFUNDED", "RETURN_REJECTED"].includes(st))
                summary.completed += cnt;
        }
        return res.json({
            success: true,
            data: {
                items,
                pagination: {
                    total: count,
                    page,
                    limit,
                    pages: Math.ceil(count / limit) || 1,
                },
                counts: {
                    dispute: summary.activeDisputes + summary.needMoreInfo,
                    requested: summary.awaitingSeller,
                    shipping: summary.waitingShipping,
                    completed: summary.completed,
                    total: count,
                },
            },
            meta: {
                total: count,
                page,
                limit,
                totalPages: Math.ceil(count / limit) || 1,
                summary,
            },
        });
    }
    catch (error) {
        console.error("[admin/orders:disputes/queue] error", error);
        return res.status(500).json({
            success: false,
            message: "Gagal memuat antrean sengketa pengembalian.",
            detail: error instanceof Error ? error.message : String(error),
        });
    }
});
router.get("/:id/shipping-label", requireStaffOrAdmin, async (req, res) => {
    try {
        const idStr = String(asSingle(req.params.id) ?? "").trim();
        const requestedSuborderId = Number(asSingle(req.query?.suborderId) || 0);
        if (!idStr) {
            return res.status(400).json({ success: false, message: "Invalid order reference." });
        }
        const order = await Order.findOne({
            where: resolveOrderWhere(idStr),
            attributes: ["id"],
        });
        if (!order) {
            return res.status(404).json({ success: false, message: "Order not found." });
        }
        const orderId = Number(getAttr(order, "id") || 0);
        const suborderWhere = { orderId };
        if (Number.isFinite(requestedSuborderId) && requestedSuborderId > 0) {
            suborderWhere.id = requestedSuborderId;
        }
        const suborder = await Suborder.findOne({
            where: suborderWhere,
            attributes: [
                "id",
                "orderId",
                "suborderNumber",
                "storeId",
                "storePaymentProfileId",
                "subtotalAmount",
                "shippingAmount",
                "serviceFeeAmount",
                "totalAmount",
                "paymentMethod",
                "paymentStatus",
                "fulfillmentStatus",
                "paidAt",
                "createdAt",
                "updatedAt",
            ],
            include: await getSellerSuborderDetailInclude(),
            order: [["id", "ASC"]],
        });
        if (!suborder) {
            return res.status(404).json({
                success: false,
                message: "Suborder not found for this order.",
            });
        }
        const label = buildSellerShippingLabel(suborder);
        return res.json({
            success: true,
            data: label,
        });
    }
    catch (error) {
        console.error("[admin/orders/shipping-label] error", error);
        return res.status(500).json({
            success: false,
            message: "Failed to load admin shipping label.",
        });
    }
});
router.get("/:id", requireStaffOrAdmin, async (req, res) => {
    const idStr = String(asSingle(req.params.id) ?? "").trim();
    if (!idStr) {
        return res.status(400).json({ message: "Invalid id" });
    }
    return sendOrderDetail(res, idStr, false);
});
router.patch("/:id/suborders/:suborderId/shipment-correction", requireAdmin, async (req, res) => {
    const idStr = String(asSingle(req.params.id) ?? "").trim();
    const suborderId = Number(asSingle(req.params.suborderId));
    if (!idStr || !Number.isFinite(suborderId) || suborderId <= 0) {
        return res.status(400).json({
            success: false,
            code: "INVALID_ADMIN_SHIPMENT_CORRECTION_TARGET",
            message: "Invalid order or suborder target.",
        });
    }
    const targetStatus = String(req.body?.targetStatus || "").trim().toUpperCase();
    const reason = String(req.body?.reason || "").trim();
    const actorUserId = Number(req.user?.id || 0) || null;
    const tx = await sequelize.transaction();
    try {
        const order = await Order.findOne({
            where: resolveOrderWhere(idStr),
            attributes: ["id", "invoiceNo", "status", "paymentStatus", "userId"],
            transaction: tx,
            lock: tx.LOCK.UPDATE,
        });
        if (!order) {
            await tx.rollback();
            return res.status(404).json({
                success: false,
                code: "ORDER_NOT_FOUND",
                message: "Order was not found.",
            });
        }
        const orderId = Number(getAttr(order, "id") || 0);
        const suborder = await Suborder.findOne({
            where: { id: suborderId, orderId },
            attributes: [
                "id",
                "orderId",
                "suborderNumber",
                "storeId",
                "paymentStatus",
                "fulfillmentStatus",
            ],
            include: [
                {
                    model: Shipment,
                    as: "shipment",
                    required: false,
                    include: [
                        {
                            model: TrackingEvent,
                            as: "trackingEvents",
                            required: false,
                        },
                    ],
                },
            ],
            transaction: tx,
            lock: tx.LOCK.UPDATE,
        });
        if (!suborder) {
            await tx.rollback();
            return res.status(404).json({
                success: false,
                code: "SUBORDER_NOT_FOUND",
                message: "Suborder was not found for this order.",
            });
        }
        const beforeState = {
            orderId,
            invoiceNo: String(getAttr(order, "invoiceNo") || ""),
            suborderId: Number(getAttr(suborder, "id") || 0),
            suborderNumber: String(getAttr(suborder, "suborderNumber") || ""),
            paymentStatus: normalizeSuborderPaymentStatus(getAttr(suborder, "paymentStatus")),
            fulfillmentStatus: normalizeSuborderFulfillmentStatus(getAttr(suborder, "fulfillmentStatus")),
            shipmentStatus: String(getAttr(suborder.shipment, "status") || ""),
        };
        const correction = await applyAdminShipmentCorrection({
            suborder,
            targetStatus,
            reason,
            actorUserId,
            transaction: tx,
        });
        const parentOrderSync = await recalculateParentOrderFulfillmentStatus(orderId, tx);
        await tx.commit();
        logOperationalAuditEvent("admin.shipment.correction", {
            traceId: getRequestTraceId(req),
            actorUserId,
            orderId,
            invoiceNo: beforeState.invoiceNo,
            suborderId: beforeState.suborderId,
            suborderNumber: beforeState.suborderNumber,
            statusFrom: correction.fromShipmentStatus,
            statusTo: correction.toShipmentStatus,
            compatibilityFrom: beforeState.fulfillmentStatus,
            compatibilityTo: correction.compatibilityFulfillmentStatus,
            reasonFingerprint: fingerprintAuditValue(correction.reason),
            reasonLength: correction.reason.length,
        });
        if (parentOrderSync?.changed && parentOrderSync.userId) {
            try {
                await createUserOrderStatusUpdatedNotification({
                    userId: parentOrderSync.userId,
                    orderId,
                    invoiceNo: parentOrderSync.invoiceNo ||
                        String(getAttr(order, "invoiceNo") || "").trim() ||
                        null,
                    statusFrom: parentOrderSync.previousStatus,
                    statusTo: parentOrderSync.nextStatus,
                });
            }
            catch (notifyError) {
                console.warn("[admin/orders:shipment-correction] failed to create user status notification", notifyError);
            }
        }
        return res.json({
            success: true,
            message: "Admin shipment correction applied.",
            data: {
                correction: {
                    source: "ADMIN_SHIPPING_EXCEPTION_CORRECTION",
                    orderId,
                    invoiceNo: beforeState.invoiceNo,
                    suborderId: beforeState.suborderId,
                    suborderNumber: beforeState.suborderNumber,
                    from: correction.fromShipmentStatus,
                    to: correction.toShipmentStatus,
                    compatibilityFrom: beforeState.fulfillmentStatus,
                    compatibilityTo: correction.compatibilityFulfillmentStatus,
                    shipmentId: Number(getAttr(correction.shipment, "id") || 0) || null,
                },
                parentOrderSync: parentOrderSync
                    ? {
                        changed: Boolean(parentOrderSync.changed),
                        from: parentOrderSync.previousStatus,
                        to: parentOrderSync.nextStatus,
                        source: "SUBORDER_FULFILLMENT_AGGREGATION",
                    }
                    : null,
            },
        });
    }
    catch (error) {
        try {
            await tx.rollback();
        }
        catch {
            // ignore rollback failure after primary error
        }
        const code = String(error?.code || "").toUpperCase();
        const statusCode = Number(error?.statusCode || 0) || 500;
        if (code) {
            console.warn("[admin/orders:shipment-correction] rejected", {
                code,
                message: error?.message || "Failed to apply admin shipment correction.",
            });
            return res.status(statusCode).json({
                success: false,
                code,
                message: error?.message || "Failed to apply admin shipment correction.",
            });
        }
        console.error("[admin/orders:shipment-correction] error", error);
        return res.status(500).json({
            success: false,
            message: "Failed to apply admin shipment correction.",
        });
    }
});
router.post("/:id/suborders/:suborderId/return-decision", requireStaffOrAdmin, async (req, res) => {
    const idStr = String(asSingle(req.params.id) ?? "").trim();
    const suborderId = Number(asSingle(req.params.suborderId));
    if (!idStr || !Number.isFinite(suborderId) || suborderId <= 0) {
        return res.status(400).json({
            success: false,
            message: "Invalid order or suborder target.",
        });
    }
    const { decision, adminNotes, approvedRefundAmount, infoTarget, refundProofUrl } = req.body || {};
    const normalizedDecision = String(decision || "").toUpperCase().trim();
    if (!["REFUND_BUYER", "PARTIAL_REFUND", "RELEASE_TO_SELLER", "NEED_MORE_INFO"].includes(normalizedDecision)) {
        return res.status(400).json({
            success: false,
            message: "Keputusan tidak valid. Pilih salah satu dari: 'REFUND_BUYER', 'PARTIAL_REFUND', 'RELEASE_TO_SELLER', atau 'NEED_MORE_INFO'.",
        });
    }
    const tx = await sequelize.transaction();
    try {
        const order = await Order.findOne({
            where: resolveOrderWhere(idStr),
            attributes: ["id", "invoiceNo", "status"],
            transaction: tx,
            lock: tx.LOCK.UPDATE,
        });
        if (!order) {
            await tx.rollback();
            return res.status(404).json({
                success: false,
                message: "Order was not found.",
            });
        }
        const orderId = Number(getAttr(order, "id") || 0);
        const suborder = await Suborder.findOne({
            where: { id: suborderId, orderId },
            transaction: tx,
            lock: tx.LOCK.UPDATE,
        });
        if (!suborder) {
            await tx.rollback();
            return res.status(404).json({
                success: false,
                message: "Suborder was not found.",
            });
        }
        const currentReturnStatus = String(getAttr(suborder, "returnStatus") || "NONE")
            .toUpperCase()
            .trim();
        const allowedActiveStatuses = [
            "RETURN_REQUESTED",
            "RETURN_DISPUTED",
            "NEED_MORE_INFO",
            "WAITING_RETURN_SHIPPING",
            "RETURN_IN_TRANSIT",
            "SELLER_OFFERED_PARTIAL",
        ];
        if (!allowedActiveStatuses.includes(currentReturnStatus)) {
            await tx.rollback();
            return res.status(400).json({
                success: false,
                message: `Keputusan mediasi hanya dapat diberikan saat status pengajuan aktif (status saat ini: ${currentReturnStatus}).`,
            });
        }
        const notes = String(adminNotes || "").trim();
        if (notes.length < 5) {
            await tx.rollback();
            return res.status(400).json({
                success: false,
                message: "Harap isi catatan pertimbangan mediasi minimal 5 karakter.",
            });
        }
        let newStatus = "RETURN_DISPUTED";
        let updateFields = {
            returnAdminNotes: notes,
            returnAdminDecidedAt: new Date(),
        };
        let eventLabel = "";
        let eventDesc = "";
        let responseMsg = "";
        const suborderTotal = Number(suborder.totalAmount || 0);
        if (normalizedDecision === "REFUND_BUYER") {
            newStatus = "REFUNDED";
            const refundAmount = Number(suborder.returnRequestedAmount) > 0
                ? Number(suborder.returnRequestedAmount)
                : suborderTotal;
            updateFields = {
                ...updateFields,
                returnStatus: newStatus,
                returnApprovedRefundAmount: refundAmount,
                returnRefundTransferredAt: new Date(),
                returnRefundProofUrl: refundProofUrl ? String(refundProofUrl).trim() : null,
                returnSlaStage: null,
                returnSlaDeadline: null,
            };
            eventLabel = "Admin Menyetujui Refund Penuh Pembeli";
            eventDesc = `Admin platform memenangkan pembeli. Pengembalian dana penuh sebesar Rp ${refundAmount.toLocaleString("id-ID")} disetujui. Catatan pertimbangan admin: ${notes}`;
            responseMsg = `Keputusan mediasi disimpan: Refund penuh pembeli sebesar Rp ${refundAmount.toLocaleString("id-ID")} disetujui.`;
        }
        else if (normalizedDecision === "PARTIAL_REFUND") {
            newStatus = "PARTIAL_REFUNDED";
            const parsedAmount = Number(approvedRefundAmount);
            if (!Number.isFinite(parsedAmount) || parsedAmount <= 0 || parsedAmount >= suborderTotal) {
                await tx.rollback();
                return res.status(400).json({
                    success: false,
                    message: `Nominal refund parsial harus valid dan lebih kecil dari total suborder (antara Rp 1 hingga Rp ${(suborderTotal - 1).toLocaleString("id-ID")}).`,
                });
            }
            const sellerPortion = Math.max(0, suborderTotal - parsedAmount);
            updateFields = {
                ...updateFields,
                returnStatus: newStatus,
                returnApprovedRefundAmount: parsedAmount,
                returnRefundTransferredAt: new Date(),
                returnRefundProofUrl: refundProofUrl ? String(refundProofUrl).trim() : null,
                returnSlaStage: null,
                returnSlaDeadline: null,
            };
            eventLabel = "Admin Memutuskan Refund Sebagian (Split Settlement)";
            eventDesc = `Admin memutuskan pembagian dana: Pembeli menerima refund Rp ${parsedAmount.toLocaleString("id-ID")}, dan Penjual menerima sisa dana Rp ${sellerPortion.toLocaleString("id-ID")}. Catatan pertimbangan admin: ${notes}`;
            responseMsg = `Keputusan mediasi disimpan: Split refund disetujui (Pembeli: Rp ${parsedAmount.toLocaleString("id-ID")}, Penjual: Rp ${sellerPortion.toLocaleString("id-ID")}).`;
        }
        else if (normalizedDecision === "RELEASE_TO_SELLER") {
            newStatus = "RETURN_REJECTED";
            updateFields = {
                ...updateFields,
                returnStatus: newStatus,
                returnSlaStage: null,
                returnSlaDeadline: null,
            };
            eventLabel = "Admin Menolak Komplain / Melepas Dana ke Penjual";
            eventDesc = `Admin platform menolak klaim pengembalian pembeli. Dana transaksi escrow sepenuhnya dilepaskan ke saldo penjual. Catatan pertimbangan admin: ${notes}`;
            responseMsg =
                "Keputusan mediasi disimpan: Pengajuan pengembalian ditolak. Seluruh dana transaksi dilepaskan ke saldo penjual.";
        }
        else if (normalizedDecision === "NEED_MORE_INFO") {
            newStatus = "NEED_MORE_INFO";
            const target = String(infoTarget || "BUYER").toUpperCase() === "SELLER" ? "SELLER" : "BUYER";
            const infoDeadline = new Date(Date.now() + 48 * 3600 * 1000); // 2x24 Jam SLA kirim bukti tambahan
            updateFields = {
                ...updateFields,
                returnStatus: newStatus,
                returnAdminInfoTarget: target,
                returnAdminInfoNote: notes,
                returnSlaStage: target === "SELLER" ? "SELLER_MORE_INFO" : "BUYER_MORE_INFO",
                returnSlaDeadline: infoDeadline,
            };
            eventLabel = `Admin Meminta Bukti Tambahan dari ${target === "SELLER" ? "Penjual" : "Pembeli"}`;
            eventDesc = `Admin TP Preneurs meminta ${target === "SELLER" ? "Penjual" : "Pembeli"} melampirkan bukti tambahan dalam waktu 2x24 jam. Instruksi admin: ${notes}`;
            responseMsg = `Permintaan informasi tambahan berhasil dikirim ke ${target === "SELLER" ? "Penjual" : "Pembeli"} (Batas SLA: 2x24 Jam).`;
        }
        await suborder.update(updateFields, { transaction: tx });
        const shipment = await Shipment.findOne({
            where: { suborderId: suborder.id },
            transaction: tx,
        });
        if (shipment) {
            await TrackingEvent.create({
                shipmentId: shipment.id,
                eventType: newStatus,
                eventLabel,
                eventDescription: eventDesc,
                source: "ADMIN",
                occurredAt: new Date(),
            }, { transaction: tx }).catch(() => { });
        }
        await tx.commit();
        return res.json({
            success: true,
            message: responseMsg,
            data: {
                suborderId: suborder.id,
                returnStatus: newStatus,
                returnAdminNotes: notes,
                returnAdminDecidedAt: suborder.returnAdminDecidedAt,
                returnApprovedRefundAmount: updateFields.returnApprovedRefundAmount ?? null,
            },
        });
    }
    catch (error) {
        await tx.rollback().catch(() => { });
        console.error("[admin/orders:return-decision] error", error);
        return res.status(500).json({
            success: false,
            message: "Failed to record return decision.",
        });
    }
});
router.patch("/:id/status", requireStaffOrAdmin, async (req, res) => {
    const idStr = String(asSingle(req.params.id) ?? "");
    if (!idStr) {
        return res.status(400).json({ message: "Invalid id" });
    }
    const rawStatus = String(req.body?.status ?? "").toLowerCase().trim();
    if (!rawStatus || !isUiOrderStatus(rawStatus)) {
        return res.status(400).json({
            message: `Status tidak valid. Gunakan salah satu dari: ${allowedStatuses.join(", ")}`,
        });
    }
    const normalizedStatus = normalizeStatusInput(rawStatus);
    if (!normalizedStatus) {
        return res.status(400).json({
            message: `Status tidak valid. Gunakan salah satu dari: ${allowedStatuses.join(", ")}`,
        });
    }
    const existingOrder = await Order.findOne({
        where: resolveOrderWhere(idStr),
        attributes: ["id", "status", "paymentStatus", "invoiceNo", "userId"],
    });
    if (!existingOrder) {
        return res.status(404).json({ message: "Pesanan tidak ditemukan." });
    }
    const previousStatus = toUiStatus(getAttr(existingOrder, "status"));
    if (normalizedStatus === "cancelled" && previousStatus === "complete") {
        return res.status(409).json({
            success: false,
            code: "PARENT_ORDER_FINALIZED",
            message: "Parent order is already in a final delivered state, so it cannot be cancelled.",
            data: {
                currentStatus: previousStatus,
                targetStatus: "cancelled",
            },
        });
    }
    if (normalizedStatus === "processing" || normalizedStatus === "shipped") {
        const transitionCheck = await inspectAdminOrderTransitionEligibility(Number(getAttr(existingOrder, "id")), normalizedStatus);
        if (!transitionCheck.allowed) {
            return res.status(409).json({
                success: false,
                code: transitionCheck.code,
                message: transitionCheck.message,
                data: transitionCheck.data,
            });
        }
    }
    if (normalizedStatus === "delivered") {
        const precheck = await inspectAdminOrderTransitionEligibility(Number(getAttr(existingOrder, "id")), normalizedStatus);
        if (!precheck.allowed) {
            return res.status(409).json({
                success: false,
                code: precheck.code,
                message: precheck.message,
                data: precheck.data,
            });
        }
        const finalizationCheck = await inspectParentOrderFinalizationEligibility(Number(getAttr(existingOrder, "id")));
        if (!finalizationCheck.allowed) {
            const blockingStatuses = Array.from(new Set(finalizationCheck.blockingSuborders.map((suborder) => suborder.fulfillmentStatus)));
            const blockingCount = finalizationCheck.blockingSuborders.length;
            const suborderLabel = blockingCount === 1 ? "suborder" : "suborders";
            const verb = blockingCount === 1 ? "is" : "are";
            const statusSummary = blockingStatuses.length > 0 ? blockingStatuses.join(", ") : "UNKNOWN";
            return res.status(409).json({
                success: false,
                code: "PARENT_FINALIZATION_BLOCKED_BY_SUBORDER_FULFILLMENT",
                message: `Cannot finalize parent order while ${blockingCount} active ${suborderLabel} ${verb} still not delivered (${statusSummary}).`,
                data: finalizationCheck,
            });
        }
    }
    const orderUpdateFields = {
        status: normalizedStatus,
        updatedAt: new Date(),
    };
    const existingPaymentStatus = String(getAttr(existingOrder, "paymentStatus") || "")
        .toUpperCase()
        .trim();
    if (normalizedStatus === "cancelled" && existingPaymentStatus !== "PAID") {
        orderUpdateFields.paymentStatus = "CANCELLED";
    }
    const [updatedRows] = await Order.update(orderUpdateFields, {
        where: resolveOrderWhere(idStr),
    });
    if (updatedRows === 0) {
        return res.status(404).json({ message: "Pesanan tidak ditemukan." });
    }
    const orderTargetId = Number(getAttr(existingOrder, "id") || 0);
    if (orderTargetId > 0) {
        try {
            if (normalizedStatus === "cancelled") {
                const subordersToCancel = await Suborder.findAll({
                    where: { orderId: orderTargetId },
                    attributes: ["id", "paymentStatus", "fulfillmentStatus"],
                });
                const suborderIds = subordersToCancel
                    .map((s) => Number(getAttr(s, "id") || 0))
                    .filter((id) => id > 0);
                await Suborder.update({ fulfillmentStatus: "CANCELLED", updatedAt: new Date() }, {
                    where: {
                        orderId: orderTargetId,
                        fulfillmentStatus: { [Op.notIn]: ["DELIVERED", "CANCELLED"] },
                    },
                });
                await Suborder.update({ paymentStatus: "CANCELLED", updatedAt: new Date() }, {
                    where: {
                        orderId: orderTargetId,
                        paymentStatus: { [Op.notIn]: ["PAID", "CANCELLED"] },
                    },
                });
                await Shipment.update({ status: "CANCELLED", updatedAt: new Date() }, {
                    where: {
                        orderId: orderTargetId,
                        status: { [Op.notIn]: ["DELIVERED", "CANCELLED"] },
                    },
                });
                if (suborderIds.length > 0) {
                    await Payment.update({ status: "CANCELLED", updatedAt: new Date() }, {
                        where: {
                            suborderId: { [Op.in]: suborderIds },
                            status: { [Op.in]: ["CREATED", "PENDING_CONFIRMATION"] },
                        },
                    });
                }
            }
            else if (normalizedStatus === "shipped") {
                await Suborder.update({ fulfillmentStatus: "SHIPPED", updatedAt: new Date() }, {
                    where: {
                        orderId: orderTargetId,
                        fulfillmentStatus: { [Op.in]: ["PROCESSING", "PACKED", "UNFULFILLED"] },
                    },
                });
                await Shipment.update({ status: "SHIPPED", updatedAt: new Date() }, {
                    where: {
                        orderId: orderTargetId,
                        status: { [Op.in]: ["READY_TO_FULFILL", "PACKED"] },
                    },
                });
            }
            else if (normalizedStatus === "delivered") {
                await Suborder.update({ fulfillmentStatus: "DELIVERED", updatedAt: new Date() }, {
                    where: {
                        orderId: orderTargetId,
                        fulfillmentStatus: { [Op.in]: ["SHIPPED", "PROCESSING", "PACKED"] },
                    },
                });
                await Shipment.update({ status: "DELIVERED", updatedAt: new Date() }, {
                    where: {
                        orderId: orderTargetId,
                        status: { [Op.in]: ["SHIPPED", "IN_TRANSIT", "OUT_FOR_DELIVERY"] },
                    },
                });
                try {
                    const customerUser = await User.findByPk(Number(getAttr(existingOrder, "userId")), {
                        attributes: ["id", "name", "email"],
                    });
                    const recipientEmail = String(getAttr(customerUser, "email") || "").trim();
                    if (recipientEmail) {
                        const suborders = await Suborder.findAll({
                            where: { orderId: orderTargetId },
                            include: [{ model: Store, as: "store", attributes: ["id", "name"], required: false }],
                        });
                        const storeNames = Array.from(new Set(suborders
                            .map((s) => String(s?.store?.name || getAttr(s?.store, "name") || "").trim())
                            .filter(Boolean))).join(", ");
                        const latestShipment = await Shipment.findOne({
                            where: { orderId: orderTargetId },
                            order: [["id", "DESC"]],
                            attributes: ["courierCode", "courierService", "trackingNumber"],
                        });
                        const courierCode = String(getAttr(latestShipment, "courierCode") || "").trim();
                        const courierService = String(getAttr(latestShipment, "courierService") || "").trim();
                        const trackingNumber = String(getAttr(latestShipment, "trackingNumber") || "").trim();
                        const rawInvoice = String(getAttr(existingOrder, "invoiceNo") || "").trim();
                        const canonicalOrderNumber = formatCompactOrderNumber(rawInvoice, orderTargetId, getAttr(existingOrder, "createdAt"));
                        void sendOrderDeliveredEmail({
                            recipientEmail,
                            recipientName: String(getAttr(customerUser, "name") || getAttr(existingOrder, "customerName") || "Pelanggan").trim(),
                            orderNumber: canonicalOrderNumber,
                            orderId: orderTargetId,
                            createdAt: getAttr(existingOrder, "createdAt"),
                            storeName: storeNames || "TP Preneurs Store",
                            totalAmount: Number(getAttr(existingOrder, "totalAmount") || 0),
                            deliveryDate: new Date(),
                            courierName: [courierCode, courierService].filter(Boolean).join(" - ") || "Kurir Pengiriman",
                            trackingNumber: trackingNumber || "-",
                            returnWindowDays: 7,
                            storeReturnDays: 2,
                        });
                    }
                }
                catch (emailErr) {
                    console.warn("[admin.orders] delivery email dispatch warning", emailErr);
                }
            }
        }
        catch (syncErr) {
            console.warn("[admin.orders] status sync to suborders/shipments warning", syncErr);
        }
    }
    const updatedOrder = await Order.findOne({
        where: resolveOrderWhere(idStr),
        attributes: [
            "id",
            "invoiceNo",
            "status",
            "paymentStatus",
            "paymentMethod",
            "totalAmount",
            "createdAt",
            "updatedAt",
            "userId",
        ],
    });
    const updatedPaymentStatus = String(getAttr(updatedOrder, "paymentStatus") || "").toUpperCase().trim() || "UNPAID";
    const updatedContract = await buildAdminContractForOrder({
        orderId: Number(getAttr(updatedOrder, "id") || 0),
        orderStatus: String(getAttr(updatedOrder, "status") || "pending"),
        paymentStatus: updatedPaymentStatus,
        paymentMethod: String(getAttr(updatedOrder, "paymentMethod") || "COD"),
    });
    try {
        const userId = Number(getAttr(updatedOrder, "userId"));
        if (Number.isFinite(userId) && userId > 0) {
            await createUserOrderStatusUpdatedNotification({
                userId,
                orderId: Number(getAttr(updatedOrder, "id") || 0),
                invoiceNo: String(getAttr(updatedOrder, "invoiceNo") || ""),
                statusFrom: previousStatus,
                statusTo: toUiStatus(getAttr(updatedOrder, "status")),
            });
        }
    }
    catch (notifyError) {
        console.warn("[admin.orders] failed to create user status notification", notifyError);
    }
    return res.json({
        success: true,
        message: `Status pesanan berhasil diperbarui menjadi ${rawStatus}.`,
        data: {
            id: getAttr(updatedOrder, "id"),
            invoiceNo: getAttr(updatedOrder, "invoiceNo"),
            status: toUiStatus(getAttr(updatedOrder, "status")),
            rawStatus: String(getAttr(updatedOrder, "status") || "pending"),
            paymentStatus: updatedPaymentStatus,
            paymentStatusMeta: buildPaymentStatusMeta(updatedPaymentStatus),
            totalAmount: Number(getAttr(updatedOrder, "totalAmount") || 0),
            createdAt: getAttr(updatedOrder, "createdAt"),
            updatedAt: getAttr(updatedOrder, "updatedAt"),
            contract: updatedContract,
        },
    });
});
router.post("/bulk-delete", requireAdmin, async (req, res) => {
    let tx = null;
    try {
        const ids = Array.from(new Set((Array.isArray(req.body?.ids) ? req.body.ids : [])
            .map((value) => Number(value))
            .filter((value) => Number.isInteger(value) && value > 0)));
        if (ids.length === 0) {
            return res.status(400).json({
                success: false,
                code: "INVALID_ORDER_IDS",
                message: "Select at least one order to delete.",
            });
        }
        tx = await sequelize.transaction();
        const deletableOrders = [];
        for (const orderId of ids) {
            const snapshot = await assertAdminOrderDeletionAllowed(orderId, tx);
            deletableOrders.push({
                orderId,
                invoiceNo: String(getAttr(snapshot.order, "invoiceNo") || "").trim() || null,
            });
        }
        for (const item of deletableOrders) {
            await deleteOrderCascade(item.orderId, tx);
        }
        await tx.commit();
        tx = null;
        logOperationalAuditEvent("admin.orders.bulk_delete", {
            traceId: getRequestTraceId(req),
            actorUserId: Number(req.user?.id || 0) || null,
            deletedCount: deletableOrders.length,
            deletedOrders: deletableOrders,
        });
        return res.json({
            success: true,
            message: deletableOrders.length === 1
                ? "Order deleted."
                : `${deletableOrders.length} orders deleted.`,
            data: {
                deletedIds: deletableOrders.map((item) => item.orderId),
                deletedOrders: deletableOrders,
            },
        });
    }
    catch (error) {
        if (tx) {
            try {
                await tx.rollback();
            }
            catch {
                // ignore rollback failure after primary error
            }
        }
        const code = String(error?.code || "").toUpperCase();
        const statusCode = Number(error?.statusCode || 0) || 500;
        if (code) {
            return res.status(statusCode).json({
                success: false,
                code,
                message: error?.message || "Failed to delete selected orders.",
                data: error?.data || null,
            });
        }
        console.error("[admin.orders bulk-delete] error", error);
        return res.status(500).json({
            success: false,
            message: "Failed to delete selected orders.",
        });
    }
});
// Other CRUD endpoints for Orders can be added here following the same pattern as Customers
export default router;
