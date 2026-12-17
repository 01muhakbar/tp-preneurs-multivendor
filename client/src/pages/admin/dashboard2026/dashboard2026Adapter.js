const asNumber = (value) => {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
};

const asArray = (value) => (Array.isArray(value) ? value : []);

export const normalizeOverview = (payload) => {
  const source = payload?.data ?? payload ?? {};
  const statuses = source.statusCounts ?? source.statuses ?? {};
  const pending = asNumber(statuses.pending);
  const paid = asNumber(statuses.paid);
  const processing = asNumber(statuses.processing);
  const shipped = asNumber(statuses.shipped ?? statuses.shipping);
  const delivered = asNumber(statuses.delivered ?? statuses.completed);
  const cancelled = asNumber(statuses.cancelled ?? statuses.canceled);
  const computedSum = pending + paid + processing + shipped + delivered + cancelled;
  const total = asNumber(source.allTimeOrdersCount ?? statuses.total) || computedSum;

  const actionRequiredSource = source.actionRequired ?? {};
  const sparklinesSource = source.sparklines ?? {};

  return {
    todayOrders: asNumber(source.todayOrdersCount ?? source.todayOrders),
    yesterdayOrders: asNumber(source.yesterdayOrdersCount ?? source.yesterdayOrders),
    todayRevenue: asNumber(source.todayRevenue),
    yesterdayRevenue: asNumber(source.yesterdayRevenue),
    monthRevenue: asNumber(source.monthRevenue ?? source.thisMonthRevenue),
    lastMonthRevenue: asNumber(source.lastMonthRevenue),
    allTimeRevenue: asNumber(source.allTimeRevenue ?? source.totalRevenue),
    validOrders: asNumber(source.validOrdersCount),
    activeStores: asNumber(source.activeStoresCount ?? source.activeStores),
    statuses: { total, pending, paid, processing, shipped, delivered, cancelled },
    actionRequired: {
      ordersToProcess:
        actionRequiredSource.ordersToProcess !== undefined
          ? asNumber(actionRequiredSource.ordersToProcess)
          : pending + paid + processing,
      pendingOrders:
        actionRequiredSource.pendingOrders !== undefined
          ? asNumber(actionRequiredSource.pendingOrders)
          : pending,
      processingOrders:
        actionRequiredSource.processingOrders !== undefined
          ? asNumber(actionRequiredSource.processingOrders)
          : processing,
      storeApplications: asNumber(actionRequiredSource.storeApplications),
      withdrawals: asNumber(actionRequiredSource.withdrawals),
    },
    sparklines: {
      orders: asArray(sparklinesSource.orders).map(asNumber),
      sales: asArray(sparklinesSource.sales).map(asNumber),
    },
    lastUpdatedAt: source.lastUpdatedAt || null,
  };
};

export const normalizeSeries = (payload) =>
  asArray(payload?.data ?? payload).map((item) => ({
    date: item?.date ?? item?.day ?? item?.label ?? "",
    sales: asNumber(item?.sales ?? item?.revenue ?? item?.value),
    orders: asNumber(item?.orders ?? item?.count),
  }));

export const normalizeBestSellers = (payload, fallbackProductName = "") =>
  asArray(payload?.data ?? payload)
    .map((item, index) => ({
      id: item?.productId ?? item?.id ?? `product-${index}`,
      name: String(item?.name ?? item?.productName ?? fallbackProductName).trim(),
      quantity: asNumber(item?.soldQty ?? item?.qty ?? item?.quantity),
      revenue: asNumber(item?.revenue ?? item?.sales),
    }))
    .filter((item) => item.quantity > 0 || item.revenue > 0);

export const formatCompactOrderNumber = (invoiceNo, orderId, createdAt) => {
  const raw = String(invoiceNo || "").trim();
  if (!raw && !orderId) return "-";
  if (/^TP-\d{6}-\w+/i.test(raw)) return raw;

  const d = createdAt ? new Date(createdAt) : null;
  const dateStr =
    d && !Number.isNaN(d.getTime())
      ? `${String(d.getFullYear()).slice(-2)}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`
      : "261104";

  const numPart = orderId
    ? String(orderId).padStart(4, "0")
    : raw.replace(/[^A-Za-z0-9]/g, "").slice(-4) || "0001";

  return `TP-${dateStr}-${numPart}`;
};

export const normalizeRecentOrders = (payload, fallbackCustomer = "") =>
  asArray(payload?.data ?? payload).map((order, index) => {
    const id = order?.id ?? order?.orderId ?? index;
    const invoiceNo = String(
      order?.invoiceNo ?? order?.invoice ?? order?.orderRef ?? order?.reference ?? order?.ref ?? ""
    ).trim();
    const createdAt =
      order?.orderTime ??
      order?.orderDate ??
      order?.createdAt ??
      order?.created_at ??
      order?.order_time ??
      null;
    const compactOrderNo = formatCompactOrderNumber(invoiceNo, order?.id ?? order?.orderId ?? null, createdAt);
    const targetOrderRef =
      compactOrderNo && compactOrderNo !== "-" ? compactOrderNo : invoiceNo || String(id);

    return {
      id,
      invoiceNo,
      compactOrderNo,
      targetOrderRef,
      customer: String(
        order?.customerName ?? order?.customer?.name ?? order?.customer ?? fallbackCustomer
      ).trim(),
      total: asNumber(order?.totalAmount ?? order?.amount ?? order?.total),
      status: String(order?.status ?? order?.rawStatus ?? "pending").toLowerCase(),
      createdAt,
    };
  });

export const calculateTrend = (current, previous) => {
  const now = asNumber(current);
  const before = asNumber(previous);
  if (before === 0) return now === 0 ? 0 : 100;
  return ((now - before) / Math.abs(before)) * 100;
};

export const buildSparklinePath = (rawValues) => {
  const values = asArray(rawValues).map(asNumber);
  if (values.length < 2) return "";
  const max = Math.max(...values);
  if (max <= 0) return "";
  const min = Math.min(...values);
  const span = max - min || 1;
  const width = 120;
  const height = 20;
  const padTop = 3;

  return values
    .map((val, idx) => {
      const x = (idx / (values.length - 1)) * width;
      const normalized = (val - min) / span;
      const y = padTop + (1 - normalized) * (height - padTop * 2);
      return `${idx === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(" ");
};
