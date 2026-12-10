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

export const normalizeRecentOrders = (payload, fallbackCustomer = "") =>
  asArray(payload?.data ?? payload).map((order, index) => ({
    id: order?.id ?? order?.orderId ?? index,
    invoiceNo: String(order?.invoiceNo ?? order?.invoice ?? order?.ref ?? "").trim(),
    customer: String(
      order?.customerName ?? order?.customer?.name ?? order?.customer ?? fallbackCustomer
    ).trim(),
    total: asNumber(order?.totalAmount ?? order?.amount ?? order?.total),
    status: String(order?.status ?? order?.rawStatus ?? "pending").toLowerCase(),
    createdAt: order?.createdAt ?? order?.orderTime ?? null,
  }));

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
