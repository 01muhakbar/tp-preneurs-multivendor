import { normalizeDuitkuPaymentCode, resolveDuitkuPaymentMethodDisplay, } from "../duitku/duitkuPaymentMethodDisplay.service.js";
import { parseIpaymuDirectInstruction, resolveIpaymuPaymentMethodDisplay, } from "../ipaymu/ipaymuPaymentChannels.service.js";
const getAttr = (row, key) => row?.getDataValue?.(key) ?? row?.get?.(key) ?? row?.dataValues?.[key];
const toNumber = (value, fallback = 0) => {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : fallback;
};
const asArray = (value) => (Array.isArray(value) ? value : []);
const latestByDate = (rows, key) => [...rows].sort((left, right) => {
    const leftTime = new Date(getAttr(left, key) || 0).getTime();
    const rightTime = new Date(getAttr(right, key) || 0).getTime();
    return rightTime - leftTime;
})[0] ?? null;
const readPaymentAttempts = (order) => asArray(order?.paymentAttempts ?? order?.get?.("paymentAttempts"));
const readCallbackRows = (attempt) => {
    const duitkuRows = asArray(attempt?.callbackInboxRows ?? attempt?.get?.("callbackInboxRows"));
    const ipaymuRows = asArray(attempt?.ipaymuCallbackInboxRows ?? attempt?.get?.("ipaymuCallbackInboxRows"));
    return [...duitkuRows, ...ipaymuRows];
};
const readAttemptEvents = (attempt) => asArray(attempt?.events ?? attempt?.get?.("events"));
export const buildPaymentCollectionDto = (input = {}) => {
    const order = input.order || null;
    const claim = order?.collectionClaim ?? order?.get?.("collectionClaim") ?? null;
    const attempts = readPaymentAttempts(order);
    const latestAttempt = latestByDate(attempts, "updatedAt");
    const callbacks = attempts.flatMap(readCallbackRows);
    const events = attempts.flatMap(readAttemptEvents);
    const latestCallback = latestByDate(callbacks, "updatedAt") || latestByDate(callbacks, "lastReceivedAt");
    const latestEventWithPaymentCode = latestByDate(events.filter((event) => getAttr(event, "paymentCode")), "lastReceivedAt") ||
        latestByDate(events.filter((event) => getAttr(event, "paymentCode")), "updatedAt");
    const latestProvider = String(getAttr(latestAttempt, "provider") || "").toUpperCase();
    const claimRailUpper = String(getAttr(claim, "rail") || "").toUpperCase();
    const isIpaymu = latestProvider === "IPAYMU" || claimRailUpper === "IPAYMU";
    const isPlatformDirect = latestProvider === "PLATFORM_DIRECT" || claimRailUpper === "PLATFORM_DIRECT";
    const suborders = asArray(input.suborders);
    const payments = input.payments && input.payments.length > 0
        ? asArray(input.payments)
        : suborders.flatMap((suborder) => asArray(suborder?.payments ?? suborder?.get?.("payments")));
    const ipaymuDirectInstruction = payments
        .map((payment) => parseIpaymuDirectInstruction(getAttr(payment, "qrPayload")))
        .find(Boolean) || null;
    const rawPaymentCode = getAttr(latestEventWithPaymentCode, "paymentCode") ||
        getAttr(latestCallback, "paymentCodeRaw") ||
        (getAttr(latestCallback, "viaRaw") && getAttr(latestCallback, "channelRaw")
            ? `${getAttr(latestCallback, "viaRaw")}:${getAttr(latestCallback, "channelRaw")}`
            : getAttr(latestCallback, "channelRaw")) ||
        (ipaymuDirectInstruction?.via && ipaymuDirectInstruction?.channel
            ? `${ipaymuDirectInstruction.via}:${ipaymuDirectInstruction.channel}`
            : null);
    const paymentCode = isIpaymu || isPlatformDirect
        ? (String(rawPaymentCode || "").trim() || null)
        : normalizeDuitkuPaymentCode(rawPaymentCode);
    const formatDirectPayLabel = (rawMessage) => {
        const msg = String(rawMessage || "").toLowerCase();
        if (msg.includes("otomatis") || msg.includes("bridge") || msg.includes("auto")) {
            return "Direct Pay (Auto-Verified)";
        }
        if (msg.includes("manual") || msg.includes("admin")) {
            return "Direct Pay (Admin Verified)";
        }
        return "Direct Pay (Bank Transfer)";
    };
    const paymentMethodLabel = isPlatformDirect
        ? formatDirectPayLabel(getAttr(latestAttempt, "providerLastMessage"))
        : isIpaymu
            ? resolveIpaymuPaymentMethodDisplay({
                paymentCode,
                via: getAttr(latestCallback, "viaRaw") || ipaymuDirectInstruction?.via || null,
                channel: getAttr(latestCallback, "channelRaw") || ipaymuDirectInstruction?.channel || null,
                fallback: ipaymuDirectInstruction?.channelLabel || "iPaymu",
            })
            : resolveDuitkuPaymentMethodDisplay({
                paymentMethod: latestProvider ? "DUITKU" : null,
                paymentCode,
                fallback: latestProvider ? "Duitku POP" : undefined,
            });
    const callbackProcessingResult = String(getAttr(latestCallback, "processingResult") || "").toUpperCase();
    const callbackBindingState = String(getAttr(latestCallback, "bindingState") || "").toUpperCase();
    const callbackState = latestCallback
        ? callbackProcessingResult === "QUARANTINED"
            ? "QUARANTINED"
            : callbackBindingState || "BOUND"
        : "NONE";
    return {
        collectionRail: getAttr(claim, "rail") ? String(getAttr(claim, "rail")) : null,
        claimState: getAttr(claim, "claimState") ? String(getAttr(claim, "claimState")) : null,
        claimSource: getAttr(claim, "claimSource") ? String(getAttr(claim, "claimSource")) : null,
        attemptStatus: getAttr(latestAttempt, "status") ? String(getAttr(latestAttempt, "status")) : null,
        provider: latestProvider || null,
        paymentCode,
        paymentMethodLabel,
        paymentUrl: getAttr(latestAttempt, "paymentUrl") ? String(getAttr(latestAttempt, "paymentUrl")) : null,
        ...(ipaymuDirectInstruction ? { ipaymuDirectInstruction } : {}),
        callbackState,
        manualReviewReason: getAttr(latestAttempt, "manualReviewReason")
            ? String(getAttr(latestAttempt, "manualReviewReason"))
            : null,
        allocations: payments.map((payment) => ({
            paymentId: toNumber(getAttr(payment, "id"), 0) || null,
            suborderId: toNumber(getAttr(payment, "suborderId"), 0) || null,
            storeId: toNumber(getAttr(payment, "storeId"), 0) || null,
            paymentChannel: String(getAttr(payment, "paymentChannel") || "QRIS"),
            paymentType: String(getAttr(payment, "paymentType") || "QRIS_STATIC"),
            status: String(getAttr(payment, "status") || "CREATED"),
            amount: toNumber(getAttr(payment, "amount"), 0),
        })),
    };
};
