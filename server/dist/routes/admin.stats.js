// server/src/routes/admin.stats.ts
import { Router } from "express";
import { Op, fn, col, literal } from "sequelize";
import { Order } from "../models/Order.js";
import { OrderItem } from "../models/OrderItem.js";
import { Product } from "../models/Product.js";
import { Store } from "../models/Store.js";
import { StoreApplication } from "../models/StoreApplication.js";
import { StoreWithdrawal } from "../models/StoreWithdrawal.js";
import { requireStaffOrAdmin } from "../middleware/requireRole.js";
const router = Router();
const WITA_OFFSET_MS = 8 * 60 * 60 * 1000;
const TZ_OFFSET = "+08:00";
const STATUS_KEYS = [
    "pending",
    "paid",
    "processing",
    "shipped",
    "delivered",
    "cancelled",
];
const VALID_SALES_STATUSES = [
    "paid",
    "processing",
    "shipped",
    "delivered",
    "completed",
];
const CANCELLED_STATUSES = ["cancelled", "cancel", "canceled"];
const VALID_SALES_WHERE = {
    status: { [Op.notIn]: CANCELLED_STATUSES },
    [Op.or]: [
        { status: { [Op.in]: VALID_SALES_STATUSES } },
        { paymentStatus: "PAID" },
    ],
};
function toWitaDateKey(date = new Date()) {
    const shifted = new Date(date.getTime() + WITA_OFFSET_MS);
    return shifted.toISOString().slice(0, 10);
}
function shiftDaysWita(dateKey, deltaDays) {
    const baseMs = Date.parse(`${dateKey}T00:00:00Z`) + deltaDays * 86400000;
    return new Date(baseMs).toISOString().slice(0, 10);
}
function witaRange(startDayKey, endDayKey) {
    const start = new Date(`${startDayKey}T00:00:00.000${TZ_OFFSET}`);
    const end = new Date(`${endDayKey}T23:59:59.999${TZ_OFFSET}`);
    return { [Op.between]: [start, end] };
}
function getWitaMonthBounds(todayKey) {
    const [yearStr, monthStr] = todayKey.split("-");
    const year = Number(yearStr);
    const month = Number(monthStr); // 1-12
    const startMonthKey = `${yearStr}-${monthStr}-01`;
    const lastDayOfMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const endMonthKey = `${yearStr}-${monthStr}-${String(lastDayOfMonth).padStart(2, "0")}`;
    const prevMonthDate = new Date(Date.UTC(year, month - 2, 1));
    const prevYear = prevMonthDate.getUTCFullYear();
    const prevMonth = prevMonthDate.getUTCMonth() + 1;
    const prevLastDay = new Date(Date.UTC(prevYear, prevMonth, 0)).getUTCDate();
    const startLastMonthKey = `${prevYear}-${String(prevMonth).padStart(2, "0")}-01`;
    const endLastMonthKey = `${prevYear}-${String(prevMonth).padStart(2, "0")}-${String(prevLastDay).padStart(2, "0")}`;
    return {
        startMonthKey,
        endMonthKey,
        startLastMonthKey,
        endLastMonthKey,
    };
}
function normalizeStatusBucket(rawStatus) {
    const value = String(rawStatus || "").trim().toLowerCase();
    if (CANCELLED_STATUSES.includes(value))
        return "cancelled";
    if (value === "delivered" || value === "completed" || value === "complete") {
        return "delivered";
    }
    if (value === "shipped" || value === "shipping")
        return "shipped";
    if (value === "processing")
        return "processing";
    if (value === "paid")
        return "paid";
    return "pending";
}
async function getCountAndRevenue(where) {
    const [count, revenue] = await Promise.all([
        Order.count({ where }),
        Order.sum("totalAmount", { where }),
    ]);
    return {
        count: Number(count || 0),
        revenue: Number(revenue || 0),
    };
}
async function getDailySeries(days) {
    const todayKey = toWitaDateKey(new Date());
    const startKey = shiftDaysWita(todayKey, -(days - 1));
    const dayExpr = fn("DATE", literal(`CONVERT_TZ(\`created_at\`, '+00:00', '${TZ_OFFSET}')`));
    const rows = await Order.findAll({
        attributes: [
            [dayExpr, "day"],
            [fn("COUNT", col("id")), "orders"],
            [fn("SUM", col("total_amount")), "sales"],
        ],
        where: {
            ...VALID_SALES_WHERE,
            createdAt: witaRange(startKey, todayKey),
        },
        group: [dayExpr],
        order: [[dayExpr, "ASC"]],
        raw: true,
    });
    const map = new Map();
    rows.forEach((row) => {
        const rawDay = row?.day ?? "";
        const day = rawDay instanceof Date
            ? rawDay.toISOString().slice(0, 10)
            : String(rawDay).slice(0, 10);
        if (!day)
            return;
        map.set(day, {
            day,
            orders: Number(row.orders || 0),
            sales: Number(row.sales || 0),
        });
    });
    const data = [];
    for (let i = 0; i < days; i += 1) {
        const day = shiftDaysWita(startKey, i);
        data.push(map.get(day) || { day, orders: 0, sales: 0 });
    }
    return data;
}
async function safeCount(fnCall) {
    try {
        return Number((await fnCall()) || 0);
    }
    catch {
        return 0;
    }
}
async function buildOverview() {
    const todayKey = toWitaDateKey(new Date());
    const yesterdayKey = shiftDaysWita(todayKey, -1);
    const { startMonthKey, endMonthKey, startLastMonthKey, endLastMonthKey } = getWitaMonthBounds(todayKey);
    const [statusRows, totalAllOrders, today, yesterday, month, lastMonth, allTimeValid, activeStores, pendingStoreApplications, pendingWithdrawals, sparkline7d,] = await Promise.all([
        Order.findAll({
            attributes: ["status", [fn("COUNT", col("id")), "count"]],
            group: ["status"],
            raw: true,
        }),
        Order.count(),
        getCountAndRevenue({
            ...VALID_SALES_WHERE,
            createdAt: witaRange(todayKey, todayKey),
        }),
        getCountAndRevenue({
            ...VALID_SALES_WHERE,
            createdAt: witaRange(yesterdayKey, yesterdayKey),
        }),
        getCountAndRevenue({
            ...VALID_SALES_WHERE,
            createdAt: witaRange(startMonthKey, endMonthKey),
        }),
        getCountAndRevenue({
            ...VALID_SALES_WHERE,
            createdAt: witaRange(startLastMonthKey, endLastMonthKey),
        }),
        getCountAndRevenue(VALID_SALES_WHERE),
        safeCount(() => Store.count({ where: { status: "ACTIVE" } })),
        safeCount(() => StoreApplication.count({
            where: { status: { [Op.in]: ["submitted", "under_review"] } },
        })),
        safeCount(() => StoreWithdrawal.count({
            where: { status: { [Op.in]: ["PENDING", "PROCESSING"] } },
        })),
        getDailySeries(7),
    ]);
    const statusCounts = STATUS_KEYS.reduce((acc, key) => {
        acc[key] = 0;
        return acc;
    }, {});
    statusRows.forEach((row) => {
        const bucket = normalizeStatusBucket(row?.status);
        statusCounts[bucket] += Number(row?.count || 0);
    });
    const actionPendingOrders = Number(statusCounts.pending || 0) +
        Number(statusCounts.paid || 0) +
        Number(statusCounts.processing || 0);
    return {
        todayOrdersCount: today.count,
        todayRevenue: today.revenue,
        yesterdayOrdersCount: yesterday.count,
        yesterdayRevenue: yesterday.revenue,
        monthOrdersCount: month.count,
        monthRevenue: month.revenue,
        lastMonthOrdersCount: lastMonth.count,
        lastMonthRevenue: lastMonth.revenue,
        allTimeOrdersCount: Number(totalAllOrders || 0),
        validOrdersCount: allTimeValid.count,
        allTimeRevenue: allTimeValid.revenue,
        statusCounts: {
            ...statusCounts,
            total: Number(totalAllOrders || 0),
        },
        activeStoresCount: activeStores,
        actionRequired: {
            ordersToProcess: actionPendingOrders,
            pendingOrders: Number(statusCounts.pending || 0),
            processingOrders: Number(statusCounts.processing || 0),
            storeApplications: pendingStoreApplications,
            withdrawals: pendingWithdrawals,
        },
        sparklines: {
            orders: sparkline7d.map((item) => item.orders),
            sales: sparkline7d.map((item) => item.sales),
        },
        lastUpdatedAt: new Date().toISOString(),
    };
}
router.get("/", requireStaffOrAdmin, async (_req, res) => {
    res.json(await buildOverview());
});
router.get("/overview", requireStaffOrAdmin, async (_req, res) => {
    res.json(await buildOverview());
});
router.get("/statistics", requireStaffOrAdmin, async (_req, res) => {
    res.json(await buildOverview());
});
router.get("/weekly", requireStaffOrAdmin, async (req, res) => {
    const requestedDays = Number(req.query.days || 7);
    const days = [7, 30, 90].includes(requestedDays) ? requestedDays : 7;
    try {
        const data = await getDailySeries(days);
        res.json({ data });
    }
    catch (error) {
        console.error("[admin.stats] weekly failed", error);
        res.status(500).json({ data: [] });
    }
});
router.get("/best-sellers", requireStaffOrAdmin, async (req, res) => {
    const requestedDays = Number(req.query.days || 7);
    const days = [7, 30, 90].includes(requestedDays) ? requestedDays : 7;
    const limit = Math.min(10, Math.max(1, Number(req.query.limit || 5)));
    const todayKey = toWitaDateKey(new Date());
    const startKey = shiftDaysWita(todayKey, -(days - 1));
    try {
        const rows = await OrderItem.findAll({
            attributes: [
                "productId",
                [fn("SUM", col("OrderItem.quantity")), "qty"],
                [fn("SUM", literal("`OrderItem`.`quantity` * `OrderItem`.`price`")), "revenue"],
            ],
            include: [
                {
                    model: Order,
                    attributes: [],
                    where: {
                        ...VALID_SALES_WHERE,
                        createdAt: witaRange(startKey, todayKey),
                    },
                    required: true,
                },
                {
                    model: Product,
                    as: "product",
                    attributes: ["id", "name"],
                    required: false,
                },
            ],
            group: [col("OrderItem.product_id"), col("product.id"), col("product.name")],
            order: [[fn("SUM", literal("`OrderItem`.`quantity` * `OrderItem`.`price`")), "DESC"]],
            limit,
        });
        const data = rows.map((row) => ({
            productId: row.productId ?? row.get?.("productId"),
            name: row.product?.name ?? row.get?.("product")?.name ?? null,
            qty: Number(row.get?.("qty") ?? row.qty ?? 0),
            revenue: Number(row.get?.("revenue") ?? 0),
        }));
        res.json({ data });
    }
    catch (error) {
        console.error("[admin.stats] best-sellers failed", error);
        res.status(500).json({ data: [] });
    }
});
export default router;
