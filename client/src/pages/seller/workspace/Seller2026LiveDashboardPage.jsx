import { useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  AlertTriangle,
  BadgeCheck,
  Box,
  ChartNoAxesCombined,
  CheckCircle2,
  ChevronRight,
  CircleDollarSign,
  ClipboardCheck,
  CreditCard,
  ExternalLink,
  Link2,
  PackagePlus,
  Percent,
  ReceiptText,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Store,
  TicketPercent,
  Truck,
  Users,
  Wallet,
  WalletCards,
} from "lucide-react";
import { formatSeller2026Currency } from "../../../api/seller2026/dashboard.adapter.ts";
import { useSeller2026Dashboard } from "../../../hooks/seller2026/useSeller2026Dashboard.ts";
import { useSellerWorkspaceRoute } from "../../../utils/sellerWorkspaceRoute.js";
import { getSeller2026PagePermissions } from "./seller2026PagePermissions.js";
import "../../../features/sellerWorkspace2026/SellerWorkspace2026.css";

const toneForStatus = (status) => {
  const value = String(status || "").toLowerCase();
  if (
    value.includes("ready") ||
    value.includes("active") ||
    value.includes("siap") ||
    value.includes("aktif") ||
    value.includes("selesai") ||
    value.includes("complete")
  ) {
    return "success";
  }
  if (
    value.includes("no product") ||
    value.includes("update") ||
    value.includes("high") ||
    value.includes("tinggi") ||
    value.includes("perbarui") ||
    value.includes("belum ada")
  ) {
    return "warning";
  }
  if (
    value.includes("low") ||
    value.includes("rendah") ||
    value.includes("monitor") ||
    value.includes("pantau") ||
    value.includes("info")
  ) {
    return "info";
  }
  return "neutral";
};

const getReadinessRoute = (key, routes) => {
  switch (key) {
    case "profile":
      return routes.storeProfile();
    case "shipping":
      return routes.shippingSetup();
    case "payment":
      return routes.paymentProfile();
    case "products":
      return routes.catalog();
    default:
      return routes.home();
  }
};

const formatRole = (role, isId = false) => {
  const norm = String(role || "").toUpperCase();
  if (norm === "STORE_OWNER" || norm === "OWNER") return isId ? "Pemilik Toko" : "Store Owner";
  if (norm === "SELLER") return isId ? "Penjual" : "Seller";
  if (norm === "ADMIN" || norm === "SUPER_ADMIN") return "Admin";
  return role || "-";
};

const formatCouponStatus = (status, isId = false) => {
  if (!status) return "-";
  if (!isId) return status;
  const norm = String(status).toLowerCase();
  if (norm.includes("suborder-attributed") || norm.includes("attributed")) return "Teratribusi Suborder";
  if (norm.includes("monitor")) return "Pantau";
  if (norm.includes("no activity")) return "Belum ada aktivitas";
  return status;
};

function StatusPill({ children, tone }) {
  return (
    <span className={`seller2026-pill seller2026-pill--${tone || toneForStatus(children)}`}>
      {children}
    </span>
  );
}

function SectionCard({ title, icon: Icon, meta, children, className = "" }) {
  return (
    <section className={`seller2026-card ${className}`}>
      <header className="seller2026-card__header">
        <div className="seller2026-card__title">
          {Icon ? <span className="seller2026-card__icon"><Icon size={16} /></span> : null}
          <h2>{title}</h2>
        </div>
        {meta}
      </header>
      {children}
    </section>
  );
}

function MetricCard({ label, value, note, icon: Icon, tone, isId = false }) {
  return (
    <div className="seller2026-metric">
      <span className={`seller2026-metric__icon seller2026-metric__icon--${tone}`}>
        <Icon size={20} />
      </span>
      <div>
        <span className="seller2026-metric__label">{label}</span>
        <strong>{value}</strong>
        <small>{note || (isId ? "vs 7 hari lalu" : "vs last 7 days")}</small>
      </div>
    </div>
  );
}

function DashboardLink({ to, disabled, title, children, primary = false }) {
  const className = `seller2026-action${primary ? " seller2026-action--primary" : ""}${
    disabled ? " is-disabled" : ""
  }`;
  if (disabled) {
    return <span className={className} title={title}>{children}</span>;
  }
  return <Link className={className} to={to}>{children}</Link>;
}

function MiniChart({ labels, values, orders = [], isId = false }) {
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const max = Math.max(...values, 1);
  const coords = values.map((value, index) => {
    const x = 4 + (index / Math.max(values.length - 1, 1)) * 92;
    const y = 88 - (Number(value || 0) / max) * 70;
    return { x, y, value: Number(value || 0), orderCount: Number(orders[index] || 0) };
  });
  const points = coords.map((pt) => `${pt.x},${pt.y}`).join(" ");

  const translateDateLabel = (label) => {
    if (!isId || !label) return label;
    return String(label)
      .replace(/\bJan\b/g, "Jan")
      .replace(/\bFeb\b/g, "Feb")
      .replace(/\bMar\b/g, "Mar")
      .replace(/\bApr\b/g, "Apr")
      .replace(/\bMay\b/g, "Mei")
      .replace(/\bJun\b/g, "Jun")
      .replace(/\bJul\b/g, "Jul")
      .replace(/\bAug\b/g, "Ags")
      .replace(/\bSep\b/g, "Sep")
      .replace(/\bOct\b/g, "Okt")
      .replace(/\bNov\b/g, "Nov")
      .replace(/\bDec\b/g, "Des");
  };

  const activePoint = hoveredIdx !== null ? coords[hoveredIdx] : null;
  const activeLabel = hoveredIdx !== null ? translateDateLabel(labels[hoveredIdx]) : "";

  return (
    <div className="seller2026-chart" aria-label={isId ? "Penjualan 7 hari terakhir" : "Sales for the last 7 days"}>
      <div className="mb-1.5 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
        <span>
          {activePoint
            ? `${activeLabel}: ${formatSeller2026Currency(activePoint.value)} (${activePoint.orderCount} ${isId ? "pesanan lunas" : "paid orders"})`
            : isId
              ? "Arahkan kursor ke titik grafik untuk melihat detail harian"
              : "Hover a point on the chart for daily details"}
        </span>
        <strong className="font-semibold text-slate-700 dark:text-slate-200">
          {isId ? "Puncak" : "Peak"}: {formatSeller2026Currency(Math.max(...values, 0))}
        </strong>
      </div>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img">
        <defs>
          <linearGradient id="seller2026-chart-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#034c85" stopOpacity=".28" />
            <stop offset="100%" stopColor="#034c85" stopOpacity="0" />
          </linearGradient>
        </defs>
        <g className="seller2026-chart__grid">
          {[18, 41, 64, 87].map((y) => <line key={y} x1="4" x2="96" y1={y} y2={y} />)}
        </g>
        <polyline className="seller2026-chart__area" points={`4,92 ${points} 96,92`} />
        <polyline className="seller2026-chart__line" points={points} />
        {coords.map((pt, index) => (
          <g
            key={`${index}-${pt.value}`}
            onMouseEnter={() => setHoveredIdx(index)}
            onMouseLeave={() => setHoveredIdx(null)}
            style={{ cursor: "pointer" }}
          >
            <circle cx={pt.x} cy={pt.y} r="5.5" fill="transparent" />
            <circle cx={pt.x} cy={pt.y} r={hoveredIdx === index ? "2.4" : "1.45"}>
              <title>{`${translateDateLabel(labels[index])}: ${formatSeller2026Currency(pt.value)} (${pt.orderCount})`}</title>
            </circle>
          </g>
        ))}
      </svg>
      <div className="seller2026-chart__labels">
        {labels.map((label, idx) => (
          <span
            key={label}
            onMouseEnter={() => setHoveredIdx(idx)}
            onMouseLeave={() => setHoveredIdx(null)}
            style={{ cursor: "pointer", fontWeight: hoveredIdx === idx ? 700 : undefined }}
          >
            {translateDateLabel(label)}
          </span>
        ))}
      </div>
    </div>
  );
}

function DashboardSkeleton({ isId = false }) {
  return (
    <div className="seller2026-dashboard" aria-label={isId ? "Memuat ruang kerja" : "Loading workspace"}>
      <span className="sr-only">{isId ? "Memuat ruang kerja..." : "Loading workspace..."}</span>
      <div className="seller2026-skeleton seller2026-skeleton--hero" />
      <div className="seller2026-dashboard__two">
        <div className="seller2026-skeleton" />
        <div className="seller2026-skeleton" />
      </div>
      <div className="seller2026-dashboard__two">
        <div className="seller2026-skeleton" />
        <div className="seller2026-skeleton" />
      </div>
    </div>
  );
}

function translateDashboardItem(label, isId = false) {
  if (!label) return "";
  if (!isId) return label;
  const norm = String(label).trim().toLowerCase();
  if (norm === "store profile") return "Profil Toko";
  if (norm === "shipping setup") return "Pengaturan Pengiriman";
  if (norm === "payment setup") return "Pengaturan Pembayaran";
  if (norm === "products") return "Katalog Produk";
  return label;
}

function translateStatusLabel(status, isId = false) {
  if (!status) return "";
  if (!isId) return status;
  const norm = String(status).trim().toLowerCase();
  if (norm === "ready" || norm === "complete" || norm === "completed") return "Siap";
  if (norm === "needs update") return "Perlu diperbarui";
  if (norm === "no products" || norm === "no products yet") return "Belum ada produk";
  if (norm === "active") return "Aktif";
  if (norm === "inactive") return "Nonaktif";
  return status;
}

export default function Seller2026LiveDashboardPage() {
  const {
    sellerContext,
    workspaceStoreId: storeId,
    workspaceStoreSlug: storeSlug,
    workspaceRoutes,
    isId: outletIsId = false,
  } = useSellerWorkspaceRoute();
  const { i18n } = useTranslation();
  const isId = Boolean(outletIsId || String(i18n.language || "").toLowerCase().startsWith("id"));
  const { can } = getSeller2026PagePermissions(sellerContext);
  const canViewStore = can("STORE_DASHBOARD_VIEW");
  const canViewOrders = can("ORDER_READ");
  const canReviewPayments = can("PAYMENT_REVIEW_READ");
  const canCreateProduct = can("CATALOG_PRODUCT_CREATE");
  const dashboardQuery = useSeller2026Dashboard(storeSlug, {
    storeId,
    enabled: canViewStore,
    sellerContext,
    canViewOrders,
  });

  if (!canViewStore) {
    return (
      <div className="seller2026-dashboard">
        <div className="seller2026-error" role="alert">
          <ShieldCheck size={18} />
          <strong>
            {isId
              ? "Anda tidak memiliki izin untuk melihat ringkasan ruang kerja ini."
              : "You do not have permission to view this workspace overview."}
          </strong>
        </div>
      </div>
    );
  }
  if (dashboardQuery.isLoading) return <DashboardSkeleton isId={isId} />;

  const data = dashboardQuery.data;
  const store = data.store;
  const metrics = data.metrics;
  const publicStoreUrl = store.slug ? `/store/${encodeURIComponent(store.slug)}` : null;

  // Dynamic Needs Attention derived strictly from live store readiness & active queues (no static fake items or self-loops)
  const attention = [];
  if (!store.profileReady) {
    attention.push({
      label: isId ? "Lengkapi profil toko" : "Complete store profile",
      chip: isId ? "Tinggi" : "High",
      to: workspaceRoutes.storeProfile(),
      icon: Store,
    });
  }
  if (!store.shippingReady) {
    attention.push({
      label: isId ? "Atur lokasi & pengiriman toko" : "Configure store shipping setup",
      chip: isId ? "Tinggi" : "High",
      to: workspaceRoutes.shippingSetup(),
      icon: Truck,
    });
  }
  if (!store.paymentReady) {
    attention.push({
      label: isId ? "Konfigurasi profil pembayaran" : "Configure payment setup",
      chip: isId ? "Tinggi" : "High",
      to: workspaceRoutes.paymentProfile(),
      icon: WalletCards,
    });
  }
  if (metrics.products === 0 && canCreateProduct) {
    attention.push({
      label: isId ? "Tambahkan produk pertama Anda" : "Add your first product",
      chip: isId ? "Tinggi" : "High",
      to: workspaceRoutes.productCreate(),
      icon: PackagePlus,
    });
  }
  if (data.paymentsOrders.pendingReview > 0 && canReviewPayments) {
    attention.push({
      label: isId
        ? `${data.paymentsOrders.pendingReview} bukti bayar menunggu tinjauan`
        : `${data.paymentsOrders.pendingReview} payment(s) awaiting review`,
      chip: isId ? "Tinggi" : "High",
      to: workspaceRoutes.paymentReview(),
      icon: WalletCards,
    });
  }
  if (data.operational.processing > 0 && canViewOrders) {
    attention.push({
      label: isId
        ? `${data.operational.processing} pesanan perlu diproses / dikirim`
        : `${data.operational.processing} order(s) to process / ship`,
      chip: isId ? "Pantau" : "Monitor",
      to: workspaceRoutes.orders(),
      icon: ShoppingBag,
    });
  }
  if (data.operational.waiting > 0 && canViewOrders) {
    attention.push({
      label: isId
        ? `${data.operational.waiting} pesanan menunggu pembayaran`
        : `${data.operational.waiting} order(s) awaiting payment`,
      chip: isId ? "Rendah" : "Low",
      to: workspaceRoutes.orders(),
      icon: ReceiptText,
    });
  }

  const quickLinks = [
    [isId ? "Pesanan" : "Orders", workspaceRoutes.orders(), ShoppingBag, !canViewOrders],
    [isId ? "Pembayaran" : "Payments", workspaceRoutes.paymentProfile(), CreditCard, false],
    [isId ? "Produk" : "Products", workspaceRoutes.catalog(), Box, false],
    [isId ? "Penarikan Dana" : "Withdrawals", workspaceRoutes.withdrawals(), Wallet, false],
    [isId ? "Kupon" : "Coupons", workspaceRoutes.coupons(), TicketPercent, false],
    [isId ? "Tim" : "Team", workspaceRoutes.team(), Users, false],
  ];

  const formatSuborderBadge = (status) => {
    const token = String(status || "").toUpperCase();
    if (token === "PAID") return { label: isId ? "Lunas" : "Paid", tone: "success" };
    if (token === "PENDING_CONFIRMATION") return { label: isId ? "Tinjau" : "Review", tone: "warning" };
    if (token === "DELIVERED" || token === "COMPLETED") return { label: isId ? "Selesai" : "Completed", tone: "success" };
    if (token === "PROCESSING" || token === "SHIPPED") return { label: isId ? "Diproses" : "Processing", tone: "info" };
    if (token === "CANCELLED" || token === "FAILED" || token === "EXPIRED") return { label: isId ? "Batal" : "Cancelled", tone: "warning" };
    return { label: isId ? "Menunggu" : "Pending", tone: "neutral" };
  };

  return (
    <div className="seller2026-dashboard">
      {dashboardQuery.isError ? (
        <div className="seller2026-error" role="alert">
          <AlertTriangle size={18} />
          <strong>{isId ? "Gagal memuat ruang kerja" : "Unable to load workspace"}</strong>
          <button type="button" onClick={() => dashboardQuery.refetch()}>
            {isId ? "Coba Lagi" : "Retry"}
          </button>
        </div>
      ) : null}

      <div className="seller2026-dashboard__top">
        <SectionCard className="seller2026-command">
          <div className="seller2026-command__heading">
            <div>
              <div className="seller2026-command__title">
                <h1>{store.name}</h1>
                <StatusPill tone={String(store.status).toUpperCase() === "ACTIVE" ? "success" : "warning"}>
                  {String(store.status).toUpperCase() === "ACTIVE"
                    ? (isId ? "Aktif" : "Active")
                    : String(store.status).toLowerCase().replace(/(^|_)(\w)/g, (_, space, letter) => `${space ? " " : ""}${letter.toUpperCase()}`)}
                </StatusPill>
                <StatusPill tone={store.shippingReady ? "success" : "warning"}>
                  {store.shippingReady
                    ? (isId ? "Siap Kirim" : "Shipping Ready")
                    : (isId ? "Atur Pengiriman" : "Shipping Setup")}
                </StatusPill>
              </div>
              <p>{isId ? "Pusat Kendali" : "Command Center"}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => dashboardQuery.refetch()}
                disabled={dashboardQuery.isFetching}
                className="seller2026-view-store"
                title={isId ? "Segarkan data dashboard" : "Refresh dashboard data"}
              >
                <RefreshCw size={14} className={dashboardQuery.isFetching ? "animate-spin" : ""} />
                <span>{dashboardQuery.isFetching ? (isId ? "Memuat..." : "Refreshing...") : (isId ? "Segarkan" : "Refresh")}</span>
              </button>
              {publicStoreUrl ? (
                <Link className="seller2026-view-store" to={publicStoreUrl} target="_blank" rel="noreferrer">
                  {isId ? "Lihat Toko" : "View Store"} <ExternalLink size={15} />
                </Link>
              ) : (
                <span className="seller2026-view-store is-disabled">
                  {isId ? "Lihat Toko" : "View Store"}
                </span>
              )}
            </div>
          </div>

          <div className="seller2026-command__metrics">
            <MetricCard
              label={isId ? "Total Pendapatan" : "Total Revenue"}
              value={metrics.revenueTotalLabel}
              note={isId ? "Total pesanan lunas" : "All paid store orders"}
              icon={CircleDollarSign}
              tone="violet"
              isId={isId}
            />
            <MetricCard
              label={isId ? "Total Pesanan" : "Total Orders"}
              value={metrics.ordersTotalLabel}
              note={isId ? `${metrics.paidOrders} pesanan lunas` : `${metrics.paidOrders} paid orders`}
              icon={ShoppingBag}
              tone="mint"
              isId={isId}
            />
            <MetricCard
              label={isId ? "Produk" : "Products"}
              value={metrics.productsLabel}
              note={metrics.products ? (isId ? "Katalog saat ini" : "Current catalog") : (isId ? "Belum ada produk" : "No products yet")}
              icon={Box}
              tone="orange"
              isId={isId}
            />
            <MetricCard
              label={isId ? "Rasio Lunas" : "Paid Rate"}
              value={metrics.conversionLabel}
              note={isId ? "Pesanan lunas / total" : "Paid / total orders"}
              icon={Percent}
              tone="blue"
              isId={isId}
            />
          </div>

          <div className="seller2026-command__actions">
            <span>{isId ? "Aksi Cepat" : "Quick Actions"}</span>
            <DashboardLink to={workspaceRoutes.paymentReview()} disabled={!canReviewPayments} title={isId ? "Izin tinjau pembayaran diperlukan" : "Payment review permission required"}>
              <ShieldCheck size={16} /> {isId ? "Tinjau Pembayaran" : "Review Payments"}
            </DashboardLink>
            <DashboardLink to={workspaceRoutes.orders()} disabled={!canViewOrders} title={isId ? "Izin pesanan diperlukan" : "Order permission required"}>
              <ReceiptText size={16} /> {isId ? "Buka Pesanan" : "Open Orders"}
            </DashboardLink>
            <DashboardLink to={workspaceRoutes.productCreate()} disabled={!canCreateProduct} title={isId ? "Izin buat produk diperlukan" : "Product create permission required"} primary>
              <PackagePlus size={16} /> {isId ? "Tambah Produk" : "Add Product"}
            </DashboardLink>
          </div>
        </SectionCard>

        <SectionCard title={isId ? "Perlu Perhatian" : "Needs Attention"} icon={AlertTriangle}>
          {attention.length === 0 ? (
            <div className="flex items-center gap-3 rounded-xl border border-emerald-200/70 bg-emerald-50/70 p-4 text-xs text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
              <CheckCircle2 size={20} className="shrink-0" />
              <div>
                <strong className="block text-sm font-bold">
                  {isId ? "Semua siap!" : "All clear!"}
                </strong>
                <span>
                  {isId
                    ? "Profil toko siap dan tidak ada antrean mendesak saat ini."
                    : "Your store setup is complete and there are no urgent tasks right now."}
                </span>
              </div>
            </div>
          ) : (
            <div className="seller2026-list">
              {attention.slice(0, 5).map((item) => {
                const content = (
                  <>
                    <span className="seller2026-list__icon"><item.icon size={16} /></span>
                    <span>{item.label}</span>
                    <StatusPill>{item.chip}</StatusPill>
                    <ChevronRight size={16} />
                  </>
                );
                return item.disabled ? (
                  <span className="seller2026-list__row is-disabled" key={item.label} title={isId ? "Izin diperlukan" : "Permission required"}>{content}</span>
                ) : (
                  <Link className="seller2026-list__row" to={item.to} key={item.label}>{content}</Link>
                );
              })}
            </div>
          )}
        </SectionCard>
      </div>

      <div className="seller2026-dashboard__two">
        <SectionCard
          title={isId ? "Kesiapan Ruang Kerja" : "Workspace Readiness"}
          icon={ShieldCheck}
          meta={<StatusPill tone="info">{data.readiness.percent}% {isId ? "Siap" : "Ready"}</StatusPill>}
        >
          <div className="seller2026-readiness">
            {data.readiness.items.map((item) => (
              <Link to={getReadinessRoute(item.key, workspaceRoutes)} className="seller2026-readiness__item" key={item.key}>
                <strong>
                  <span>{translateDashboardItem(item.label, isId)}</span>
                  <ChevronRight size={14} />
                </strong>
                <span>{translateStatusLabel(item.status, isId)}</span>
                <div className="seller2026-progress"><i style={{ width: `${item.percent}%` }} /></div>
                <small>{item.completed}/{item.total} ({item.percent}%)</small>
              </Link>
            ))}
          </div>
        </SectionCard>

        <SectionCard
          title={isId ? "Daftar Periksa Onboarding" : "Onboarding Checklist"}
          icon={ClipboardCheck}
          meta={<span className="seller2026-card__meta">{data.checklistSummary.completed} / {data.checklistSummary.total} {isId ? "Selesai" : "Completed"}</span>}
        >
          <div className="seller2026-checklist">
            {data.checklist.map((item) => (
              <div className="seller2026-checklist__row" key={item.key}>
                <strong>{translateDashboardItem(item.label, isId)}</strong>
                <StatusPill>{translateStatusLabel(item.key === "products" && item.status === "No products" ? "No products yet" : item.status, isId)}</StatusPill>
                <span>{item.completed} / {item.total}</span>
                <div className="seller2026-progress"><i style={{ width: `${item.percent}%` }} /></div>
                <Link to={getReadinessRoute(item.key, workspaceRoutes)} className="seller2026-checklist__btn">
                  {item.percent === 100 ? (isId ? "Lihat" : "View") : (isId ? "Atur" : "Setup")} <ChevronRight size={13} />
                </Link>
              </div>
            ))}
          </div>
        </SectionCard>
      </div>

      <div className="seller2026-dashboard__content">
        <SectionCard title={isId ? "Analitik" : "Analytics"} icon={ChartNoAxesCombined} meta={<span className="seller2026-select">{isId ? "7 hari terakhir" : "Last 7 days"}</span>}>
          <div className="seller2026-analytics__metrics">
            <MetricCard
              label={isId ? "Pendapatan 7H" : "7d Revenue"}
              value={metrics.revenue7dLabel}
              note={isId ? "7 hari terakhir" : "Last 7 days"}
              icon={CircleDollarSign}
              tone="mint"
              isId={isId}
            />
            <MetricCard
              label={isId ? "Pesanan 7H" : "7d Paid Orders"}
              value={metrics.orders7dLabel}
              note={isId ? "7 hari terakhir" : "Last 7 days"}
              icon={ShoppingBag}
              tone="mint"
              isId={isId}
            />
            <MetricCard
              label="AOV"
              value={metrics.aovLabel}
              note={isId ? "Rata-rata transaksi" : "Avg. order value"}
              icon={Box}
              tone="orange"
              isId={isId}
            />
            <MetricCard
              label={isId ? "Kupon" : "Coupons"}
              value={metrics.couponsLabel}
              note={isId ? "Total kupon toko" : "Store coupons"}
              icon={Percent}
              tone="violet"
              isId={isId}
            />
          </div>
          <MiniChart
            labels={data.analytics.labels}
            values={data.analytics.sales}
            orders={data.analytics.orders}
            isId={isId}
          />
        </SectionCard>

        <div className="seller2026-dashboard__side">
          <div className="seller2026-dashboard__side-row">
            <SectionCard title={isId ? "Pembayaran & Pesanan" : "Payments & Orders"} icon={CreditCard}>
              <div className="seller2026-compact-list">
                <Link to={workspaceRoutes.paymentReview()}>
                  {data.paymentsOrders.pendingReview
                    ? (isId ? `${data.paymentsOrders.pendingReview} menunggu tinjauan` : `${data.paymentsOrders.pendingReview} pending review`)
                    : (isId ? "Tidak ada yang menunggu tinjauan" : "No pending review")}
                  <ChevronRight size={15} />
                </Link>
                <Link to={workspaceRoutes.orders()}>
                  {data.paymentsOrders.orders
                    ? (isId ? `${data.paymentsOrders.orders} pesanan` : `${data.paymentsOrders.orders} orders`)
                    : (isId ? "Belum ada pesanan" : "No orders")}
                  <ChevronRight size={15} />
                </Link>
              </div>
            </SectionCard>
            <SectionCard title={isId ? "Pengaturan Pembayaran" : "Payment Setup"} icon={WalletCards} meta={<StatusPill>{translateStatusLabel(data.paymentSetup.ready ? "Ready" : "Needs update", isId)}</StatusPill>}>
              <dl className="seller2026-definition">
                <div><dt>{isId ? "Penyedia" : "Provider"}</dt><dd>{data.paymentSetup.provider === "Not configured" && isId ? "Belum dikonfigurasi" : data.paymentSetup.provider}</dd></div>
                <div><dt>{isId ? "Tipe" : "Type"}</dt><dd>{data.paymentSetup.type === "Not configured" && isId ? "Belum dikonfigurasi" : data.paymentSetup.type === "QRIS Static" && isId ? "QRIS Statis" : data.paymentSetup.type}</dd></div>
              </dl>
              <Link to={workspaceRoutes.paymentProfile()} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11.5, fontWeight: 700, color: '#fe6f05', marginTop: 10 }}>
                {isId ? "Konfigurasi Pembayaran" : "Configure Payment"} <ChevronRight size={13} />
              </Link>
            </SectionCard>
          </div>
          <div className="seller2026-dashboard__side-row">
            <SectionCard title={isId ? "Konteks Toko" : "Store Context"} icon={Store}>
              <dl className="seller2026-definition">
                <div><dt>{isId ? "Peran" : "Role"}</dt><dd>{formatRole(store.role, isId)}</dd></div>
                <div><dt>{isId ? "Cakupan" : "Scope"}</dt><dd>{store.slug}</dd></div>
              </dl>
            </SectionCard>
            <SectionCard title={isId ? "Tautan Cepat" : "Quick Links"} icon={Link2}>
              <div className="seller2026-quick-links">
                {quickLinks.map(([label, to, Icon, disabled]) => disabled ? (
                  <span className="is-disabled" key={label}><Icon size={15} />{label}</span>
                ) : (
                  <Link to={to} key={label}><Icon size={15} />{label}</Link>
                ))}
              </div>
            </SectionCard>
          </div>
        </div>
      </div>

      <div className="seller2026-dashboard__bottom">
        <SectionCard title={isId ? "Ringkasan Operasional" : "Operational Snapshot"} icon={Truck}>
          <div className="seller2026-strip">
            {[
              [isId ? "Dana Terbagi" : "Paid Splits", data.operational.paidSplits],
              [isId ? "Diproses" : "Processing", data.operational.processing],
              [isId ? "Selesai" : "Completed", data.operational.completed],
              [isId ? "Menunggu" : "Waiting", data.operational.waiting],
              [isId ? "Kendala" : "Exceptions", data.operational.exceptions],
              [isId ? "Pendapatan Selesai" : "Completed Rev.", formatSeller2026Currency(data.operational.completedRevenue)],
              [isId ? "Pendapatan Proses" : "In-Flight Rev.", formatSeller2026Currency(data.operational.inFlightRevenue)],
              ["AOV", formatSeller2026Currency(data.operational.aov)],
            ].map(([label, value]) => <div key={label}><span>{label}</span><strong>{value}</strong></div>)}
          </div>
        </SectionCard>
        <SectionCard title={isId ? "Atribusi Kupon" : "Coupon Attribution"} icon={BadgeCheck}>
          <div className="seller2026-strip seller2026-strip--four">
            <div><span>{isId ? "Pesanan Teratribusi" : "Attributed Orders"}</span><strong>{data.couponAttribution.attributedOrders}</strong></div>
            <div><span>{isId ? "Diskon Teratribusi" : "Attributed Discount"}</span><strong>{formatSeller2026Currency(data.couponAttribution.attributedDiscount)}</strong></div>
            <div><span>{isId ? "Cakupan" : "Coverage"}</span><strong>{data.couponAttribution.coverage}%</strong></div>
            <div><span>Status</span><strong>{formatCouponStatus(data.couponAttribution.status, isId)}</strong></div>
          </div>
        </SectionCard>
      </div>

      {canViewOrders ? (
        <SectionCard
          title={isId ? "Pesanan Terbaru" : "Recent Store Orders"}
          icon={ShoppingBag}
          meta={
            <Link
              to={workspaceRoutes.orders()}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#034c85] hover:underline dark:text-sky-400"
            >
              {isId ? "Lihat Semua Pesanan" : "View All Orders"} <ChevronRight size={14} />
            </Link>
          }
        >
          {data.recentSuborders.length === 0 ? (
            <p className="py-3 text-xs text-slate-500 dark:text-slate-400">
              {isId
                ? "Belum ada pesanan masuk untuk toko ini."
                : "No orders received for this store yet."}
            </p>
          ) : (
            <div className="seller2026-list">
              {data.recentSuborders.map((suborder) => {
                const payBadge = formatSuborderBadge(suborder.paymentStatus);
                const orderHref = suborder.id
                  ? workspaceRoutes.orderDetail(suborder.orderNumber || suborder.id)
                  : workspaceRoutes.orders();
                return (
                  <Link
                    key={suborder.id || suborder.suborderNumber}
                    to={orderHref}
                    className="seller2026-list__row"
                  >
                    <span className="seller2026-list__icon">
                      <ReceiptText size={16} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <strong className="block truncate text-xs font-bold">
                        {suborder.orderNumber} · {suborder.buyerName}
                      </strong>
                      <small className="text-[11px] text-slate-500 dark:text-slate-400">
                        {formatSeller2026Currency(suborder.totalAmount)}
                      </small>
                    </div>
                    <StatusPill tone={payBadge.tone}>{payBadge.label}</StatusPill>
                    <ChevronRight size={16} />
                  </Link>
                );
              })}
            </div>
          )}
        </SectionCard>
      ) : null}
    </div>
  );
}
