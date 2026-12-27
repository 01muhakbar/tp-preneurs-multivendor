import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { analyticsService, orderService } from "../api/index.ts";
import { useAuth } from "../auth/useAuth.js";
import { can } from "../constants/permissions.js";
import { useTranslation } from "react-i18next";
import useAdminLocale from "../hooks/useAdminLocale.js";
import AdminDashboard2026View from "./admin/dashboard2026/AdminDashboard2026View.jsx";
import {
  normalizeBestSellers,
  normalizeOverview,
  normalizeRecentOrders,
  normalizeSeries,
} from "./admin/dashboard2026/dashboard2026Adapter.js";

const toLocalYmd = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const getStartDate = (days) => {
  const date = new Date();
  date.setDate(date.getDate() - (days - 1));
  return toLocalYmd(date);
};

export default function Dashboard() {
  const { user } = useAuth();
  const { t } = useTranslation("admin");
  const { formatMoney, formatDateTime } = useAdminLocale();
  const [range, setRange] = useState(7);
  const [metric, setMetric] = useState("sales");

  const overviewQuery = useQuery({
    queryKey: ["admin-dashboard-2026", "overview", range],
    queryFn: () => analyticsService.getOverview(range),
    select: normalizeOverview,
    staleTime: 15_000,
    refetchOnWindowFocus: true,
  });

  const weeklyQuery = useQuery({
    queryKey: ["admin-dashboard-2026", "weekly", range],
    queryFn: () => analyticsService.getWeeklySales(range),
    select: normalizeSeries,
    staleTime: 15_000,
    refetchOnWindowFocus: true,
  });

  const bestSellersQuery = useQuery({
    queryKey: ["admin-dashboard-2026", "best-sellers", range],
    queryFn: () => analyticsService.getBestSelling(range, 5),
    select: (data) => normalizeBestSellers(data, t("dashboard.Unnamed product")),
    staleTime: 15_000,
    refetchOnWindowFocus: true,
  });

  const recentOrdersQuery = useQuery({
    queryKey: ["admin-dashboard-2026", "recent-orders", range],
    queryFn: () =>
      orderService.listOrders({
        page: 1,
        pageSize: 6,
        sort: "createdAt",
        order: "desc",
        startDate: getStartDate(range),
      }),
    select: (data) => normalizeRecentOrders(data, t("dashboard.Guest")),
    staleTime: 15_000,
    refetchOnWindowFocus: true,
  });

  const quickActions = useMemo(
    () =>
      [
        {
          label: t("quickActions.Add Product"),
          description: t("quickActions.Create a new product"),
          to: "/admin/catalog/products/new",
          permission: "PRODUCTS_CREATE",
          tone: "blue",
          icon: "product",
        },
        {
          label: t("quickActions.Add Coupon"),
          description: t("quickActions.Create a new coupon"),
          to: "/admin/catalog/coupons/new",
          permission: "COUPONS_CRUD",
          tone: "orange",
          icon: "coupon",
        },
        {
          label: t("quickActions.Review Stores"),
          description: t("quickActions.Review store applications"),
          to: "/admin/store/applications",
          permission: "STORE_APPLICATIONS_REVIEW",
          tone: "green",
          icon: "store",
        },
        {
          label: t("quickActions.Payment Audit"),
          description: t("quickActions.Check payment records"),
          to: "/admin/online-store/payment-audit",
          permission: "DASHBOARD_VIEW",
          tone: "purple",
          icon: "audit",
        },
      ].filter((action) => can(user, action.permission)),
    [user, t]
  );

  const triageItems = useMemo(() => {
    const actionRequired = overviewQuery.data?.actionRequired || {};
    return [
      {
        key: "orders",
        label: t("dashboard.triage.ordersToProcess"),
        count: Number(actionRequired.ordersToProcess || 0),
        to: "/admin/orders",
        permission: "ORDERS_VIEW",
        tone: "orange",
      },
      {
        key: "stores",
        label: t("dashboard.triage.storeApplications"),
        count: Number(actionRequired.storeApplications || 0),
        to: "/admin/store/applications",
        permission: "STORE_APPLICATIONS_REVIEW",
        tone: "blue",
      },
      {
        key: "withdrawals",
        label: t("dashboard.triage.withdrawals"),
        count: Number(actionRequired.withdrawals || 0),
        to: "/admin/withdrawals",
        permission: "DASHBOARD_VIEW",
        tone: "purple",
      },
    ].filter((item) => can(user, item.permission));
  }, [overviewQuery.data, user, t]);

  const queries = [overviewQuery, weeklyQuery, bestSellersQuery, recentOrdersQuery];
  const handleRefresh = () => Promise.all(queries.map((query) => query.refetch()));

  return (
    <AdminDashboard2026View
      range={range}
      metric={metric}
      onRangeChange={setRange}
      onMetricChange={setMetric}
      onRefresh={handleRefresh}
      isRefreshing={queries.some((query) => query.isFetching)}
      overview={overviewQuery.data}
      overviewState={overviewQuery}
      series={weeklyQuery.data || []}
      weeklyState={weeklyQuery}
      bestSellers={bestSellersQuery.data || []}
      bestSellersState={bestSellersQuery}
      recentOrders={recentOrdersQuery.data || []}
      recentOrdersState={recentOrdersQuery}
      quickActions={quickActions}
      triageItems={triageItems}
      formatMoney={formatMoney}
      formatDateTime={formatDateTime}
    />
  );
}
