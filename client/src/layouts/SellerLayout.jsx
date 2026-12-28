import { useEffect, useMemo, useRef, useState } from "react";
import {
  Link,
  Navigate,
  NavLink,
  Outlet,
  useLocation,
  useNavigate,
  useParams,
} from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  BadgeCheck,
  Bell,
  CheckCheck,
  ChevronDown,
  ChevronRight,
  CreditCard,
  History,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Tags,
  Search,
  ShoppingBag,
  Store,
  TicketPercent,
  Truck,
  UserRound,
  Users,
  ShieldCheck,
  ShieldAlert,
  Lock,
  Star,
  Wallet,
  X
} from "lucide-react";
import {
  getSellerWorkspaceContext,
  getSellerWorkspaceContextBySlug,
} from "../api/sellerWorkspace.ts";
import {
  sellerShellPageClass,
  SellerWorkspaceBadge,
  SellerWorkspacePanel,
} from "../components/seller/SellerWorkspaceFoundation.jsx";
import {
  createSellerWorkspaceRoutes,
  isLegacySellerStoreIdParam,
  normalizeSellerStoreParam,
  replaceSellerWorkspaceStorePath,
} from "../utils/sellerWorkspaceRoute.js";
import { useSellerAuth } from "../auth/authDomainHooks.js";
import useStoredBoolean from "../hooks/useStoredBoolean.js";
import WorkspaceSidebarBrand from "../components/workspace/WorkspaceSidebarBrand.jsx";
import ThemeToggle from "../components/admin/ThemeToggle.jsx";
import { useTheme } from "../theme/ThemeProvider.jsx";
import { resolveAssetUrl } from "../lib/assetUrl.js";
import {
  getSellerNotificationUnreadCount,
  getSellerNotifications,
  markAllSellerNotificationsRead,
  markSellerNotificationRead,
} from "../api/sellerNotifications.ts";
import { fetchPublicLanguages } from "../api/storeCustomizationPublic.ts";
import i18n from "../i18n.js";
import "../components/Layout/MainLayout.css";
import "../components/Layout/Navbar.css";

const SELLER_SIDEBAR_COLLAPSED_KEY = "seller_sidebar_collapsed";
const SELLER_THEME_KEY = "seller_theme";
const SELLER_LANGUAGE_KEY = "seller_language";

const getErrorMessage = (error, fallback) =>
  error?.response?.data?.message || error?.message || fallback;

const joinClassNames = (...items) => items.filter(Boolean).join(" ");

const readStoredSellerTheme = () => {
  if (typeof window === "undefined") return null;
  const value = String(window.localStorage.getItem(SELLER_THEME_KEY) || "").trim();
  return value === "dark" || value === "light" ? value : null;
};

const normalizeLanguage = (item) => ({
  id: Number(item?.id || 0),
  name: String(item?.name || "").trim(),
  isoCode: String(item?.isoCode || "").trim().toLowerCase(),
  flag: String(item?.flag || "").trim().toUpperCase(),
  published:
    item?.published === true ||
    String(item?.published || "").toLowerCase() === "true" ||
    Number(item?.published) === 1,
  isDefault:
    item?.isDefault === true ||
    String(item?.isDefault || "").toLowerCase() === "true" ||
    Number(item?.isDefault) === 1,
});

const readStoredSellerLanguage = () => {
  if (typeof window === "undefined") return null;
  try {
    const raw = JSON.parse(window.localStorage.getItem(SELLER_LANGUAGE_KEY) || "null");
    if (!raw || !raw.isoCode) return null;
    return raw;
  } catch {
    return null;
  }
};

const persistSellerLanguage = (value) => {
  if (typeof window === "undefined" || !value) return;
  window.localStorage.setItem(
    SELLER_LANGUAGE_KEY,
    JSON.stringify({
      isoCode: value.isoCode,
      label: value.label,
      flag: value.flag,
      name: value.name,
    })
  );
};

const getSellerIdentityInitials = (sellerContext) => {
  const source = String(
    sellerContext?.store?.name ||
      sellerContext?.store?.slug ||
      sellerContext?.access?.roleCode ||
      "S"
  ).trim();
  if (!source) return "S";
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0] || ""}${parts[1][0] || ""}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
};

const formatSellerNotificationTime = (value) => {
  if (!value) return "";
  const timestamp = new Date(value);
  if (Number.isNaN(timestamp.getTime())) return "";
  return timestamp.toLocaleString("en-SG", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
};

const getSellerNotificationTypeKey = (notification) => {
  const meta = notification?.meta && typeof notification.meta === "object" ? notification.meta : {};
  const code = String(meta.actionCode || notification?.type || notification?.category || "").toLowerCase();
  const title = String(notification?.title || "").toLowerCase();
  if (code.includes("order") || code.includes("suborder") || title.includes("order") || title.includes("suborder")) return "order";
  if (code.includes("payment") || code.includes("settle") || code.includes("payout") || title.includes("payment")) return "payment";
  if (code.includes("product") || code.includes("catalog") || title.includes("product")) return "product";
  if (code.includes("stock") || title.includes("stock")) return "stock";
  if (code.includes("team") || code.includes("member") || title.includes("team")) return "team";
  return "general";
};

const getSellerNotificationLabel = (notification, isId = false) => {
  const meta = notification?.meta && typeof notification.meta === "object" ? notification.meta : {};
  const actionCode = String(meta.actionCode || notification?.type || "").trim().toUpperCase();
  const rawTitle = String(notification?.title || "").toLowerCase();

  if (
    actionCode === "SELLER_SUBORDER_CREATED" ||
    actionCode.includes("ORDER") ||
    rawTitle.includes("order") ||
    rawTitle.includes("suborder")
  ) {
    return isId ? "Pesanan Baru" : "New Order";
  }
  if (actionCode === "SELLER_PAYMENT_SETTLED" || rawTitle.includes("settled")) {
    return isId ? "Pembayaran Lunas" : "Payment Settled";
  }
  if (actionCode === "SELLER_PAYMENT_REVIEW_REQUIRED" || rawTitle.includes("review")) {
    return isId ? "Tinjauan Pembayaran" : "Payment Review";
  }
  if (actionCode === "SELLER_PAYMENT_FAILED" || rawTitle.includes("failed")) {
    return isId ? "Pembayaran Gagal" : "Payment Failed";
  }
  if (actionCode === "SELLER_PAYMENT_CANCELLED" || rawTitle.includes("cancelled")) {
    return isId ? "Dibatalkan" : "Cancelled";
  }
  if (actionCode.includes("PRODUCT")) return isId ? "Produk" : "Product";
  if (actionCode.includes("STOCK")) return isId ? "Stok" : "Stock";
  return isId ? "Notifikasi" : "Notification";
};

const formatSellerNotificationTitle = (notification, isId = false) => {
  const rawTitle = String(notification?.title || "").trim();
  const meta = notification?.meta && typeof notification.meta === "object" ? notification.meta : {};
  const actionCode = String(meta.actionCode || notification?.type || "").trim().toUpperCase();

  const suborderId = meta.suborderId || meta.targetId;
  const rawInvoice = String(meta.invoiceNo || meta.suborderNumber || meta.orderNumber || meta.ref || "").trim();
  const isIdemp = rawInvoice.startsWith("STORE-IDEMP-") || rawInvoice.startsWith("STORE-") || rawTitle.includes("STORE-IDEMP-");
  const cleanOrderRef = !isIdemp && rawInvoice ? (rawInvoice.startsWith("#") ? rawInvoice : `#${rawInvoice}`) : suborderId ? `#SUB-${suborderId}` : "";
  const amount = Number(meta.amount || meta.totalAmount || 0);
  const amountStr =
    amount > 0
      ? new Intl.NumberFormat("id-ID", {
          style: "currency",
          currency: "IDR",
          maximumFractionDigits: 0,
        }).format(amount)
      : "";

  if (
    rawTitle.includes("STORE-IDEMP-") ||
    rawTitle.includes("is awaiting buyer payment") ||
    actionCode === "SELLER_SUBORDER_CREATED" ||
    actionCode.includes("ORDER") ||
    /suborder|pesanan/i.test(rawTitle)
  ) {
    if (cleanOrderRef && amountStr) {
      return isId
        ? `Pesanan Baru: ${cleanOrderRef} (${amountStr})`
        : `New Order: ${cleanOrderRef} (${amountStr})`;
    }
    if (cleanOrderRef) {
      return isId ? `Pesanan Baru: ${cleanOrderRef}` : `New Order: ${cleanOrderRef}`;
    }
    if (amountStr) {
      return isId ? `Pesanan Baru: ${amountStr}` : `New Order: ${amountStr}`;
    }
    return isId ? "Pesanan Baru Masuk" : "New Order Received";
  }

  if (actionCode === "SELLER_PAYMENT_SETTLED") {
    return isId
      ? (cleanOrderRef ? `Pembayaran Diterima: ${cleanOrderRef}` : "Pembayaran Diterima")
      : (cleanOrderRef ? `Payment Settled: ${cleanOrderRef}` : "Payment Settled");
  }

  if (actionCode === "SELLER_PAYMENT_REVIEW_REQUIRED") {
    return isId
      ? (cleanOrderRef ? `Tinjauan Pembayaran: ${cleanOrderRef}` : "Tinjauan Pembayaran")
      : (cleanOrderRef ? `Payment Review: ${cleanOrderRef}` : "Payment Review");
  }

  if (actionCode === "SELLER_PAYMENT_FAILED" || actionCode === "SELLER_PAYMENT_CANCELLED") {
    return isId
      ? (cleanOrderRef ? `Pembayaran Dibatalkan: ${cleanOrderRef}` : "Pembayaran Dibatalkan")
      : (cleanOrderRef ? `Payment Cancelled: ${cleanOrderRef}` : "Payment Cancelled");
  }

  let clean = rawTitle
    .replace(/STORE-IDEMP-[A-Za-z0-9]+(-S\d+)?/g, cleanOrderRef || "")
    .replace(/\s{2,}/g, " ")
    .trim();
  clean = clean.replace(/!+$/, "");
  return clean || (isId ? "Notifikasi Toko" : "Store Notification");
};

const formatSellerNotificationMessage = (notification, isId = false) => {
  const meta = notification?.meta && typeof notification.meta === "object" ? notification.meta : {};
  const actionCode = String(meta.actionCode || notification?.type || "").trim().toUpperCase();
  const rawTitle = String(notification?.title || "").trim();
  let rawMessage = String(meta.message || notification?.message || "").trim();

  if (
    rawTitle.includes("STORE-IDEMP-") ||
    rawMessage.includes("STORE-IDEMP-") ||
    actionCode === "SELLER_SUBORDER_CREATED" ||
    actionCode.includes("ORDER") ||
    /suborder|pesanan/i.test(rawTitle)
  ) {
    return isId
      ? "Pesanan masuk menunggu pembayaran pembeli via Duitku."
      : "New suborder awaiting buyer payment via Duitku.";
  }

  if (actionCode === "SELLER_PAYMENT_SETTLED") {
    return isId
      ? "Pembayaran pesanan lunas via Duitku. Siap diproses."
      : "Payment settled via Duitku. Ready to pack and ship.";
  }

  if (actionCode === "SELLER_PAYMENT_REVIEW_REQUIRED") {
    return isId
      ? "Transaksi pembayaran sedang ditinjau gateway Duitku."
      : "Payment transaction under review by Duitku gateway.";
  }

  if (actionCode === "SELLER_PAYMENT_FAILED" || actionCode === "SELLER_PAYMENT_CANCELLED") {
    return isId
      ? "Pembayaran pesanan dibatalkan atau waktu habis."
      : "Order payment expired or was cancelled.";
  }

  if (rawMessage.includes("STORE-IDEMP-")) {
    rawMessage = rawMessage
      .replace(/from checkout STORE-IDEMP-[^\s.]+/gi, isId ? "melalui Duitku." : "via Duitku.")
      .replace(/STORE-IDEMP-[^\s.]+/gi, "")
      .replace(/\s{2,}/g, " ")
      .trim();
  }
  rawMessage = rawMessage.replace(/!+$/, ".");
  return rawMessage;
};

const resolveSellerNotificationRoute = (notification, sellerRoutes) => {
  const meta = notification?.meta && typeof notification.meta === "object" ? notification.meta : {};
  const directRoute = String(meta.route || "").trim();
  const canonicalBase = sellerRoutes.home();
  if (
    directRoute &&
    directRoute.startsWith(canonicalBase) &&
    !directRoute.includes("/seller-2026") &&
    !/^https?:\/\//i.test(directRoute) &&
    !directRoute.startsWith("//")
  ) {
    return directRoute;
  }

  const actionCode = String(meta.actionCode || notification?.type || "")
    .trim()
    .toUpperCase();
  const productId = Number(meta.productId || meta.targetId || 0);
  const suborderId = Number(meta.suborderId || 0);
  const memberId = Number(meta.memberId || 0);
  if (
    ["SELLER_PRODUCT_REVIEW_REQUIRED", "SELLER_PRODUCT_NEEDS_REVISION"].includes(actionCode) &&
    Number.isFinite(productId) &&
    productId > 0
  ) {
    return sellerRoutes.productEdit(productId);
  }
  if (
    ["SELLER_PRODUCT_UPDATED", "SELLER_STOCK_ALERT"].includes(actionCode) &&
    Number.isFinite(productId) &&
    productId > 0
  ) {
    return sellerRoutes.productDetail(productId);
  }
  if (
    [
      "SELLER_SUBORDER_CREATED",
      "SELLER_PAYMENT_SETTLED",
      "SELLER_PAYMENT_FAILED",
      "SELLER_PAYMENT_CANCELLED",
    ].includes(actionCode) &&
    Number.isFinite(suborderId) &&
    suborderId > 0
  ) {
    return sellerRoutes.orderDetail(suborderId);
  }
  if (actionCode === "SELLER_PAYMENT_REVIEW_REQUIRED") {
    return sellerRoutes.paymentReview();
  }
  if (actionCode === "SELLER_PAYMENT_PROFILE_REQUIRED") {
    return sellerRoutes.paymentProfile();
  }
  if (actionCode === "SELLER_COUPON_UPDATED") {
    return sellerRoutes.coupons();
  }
  if (actionCode === "SELLER_TEAM_AUDIT") {
    return sellerRoutes.teamAudit();
  }
  if (actionCode === "SELLER_TEAM_MEMBER_UPDATED" && Number.isFinite(memberId) && memberId > 0) {
    return sellerRoutes.memberLifecycle(memberId);
  }
  if (actionCode === "SELLER_STORE_PROFILE_UPDATED") {
    return sellerRoutes.storeProfile();
  }
  if (actionCode === "SELLER_WORKSPACE_UPDATE") {
    return sellerRoutes.home();
  }
  return null;
};

const getSellerPageMeta = (pathname, isId = false) => {
  if (pathname.includes("/team/audit")) {
    return {
      title: isId ? "Audit Tim" : "Team Audit",
      subtitle: isId
        ? "Perubahan akses tim untuk toko aktif."
        : "Team access changes for the active store.",
    };
  }

  if (pathname.includes("/team/")) {
    return {
      title: isId ? "Siklus Keanggotaan" : "Member Lifecycle",
      subtitle: isId
        ? "Riwayat keanggotaan dan perubahan peran untuk toko ini."
        : "Membership timeline and role changes for the current store.",
    };
  }

  if (pathname.endsWith("/team")) {
    return {
      title: isId ? "Tim" : "Team",
      subtitle: isId
        ? "Ruang kerja keanggotaan penjual untuk toko aktif."
        : "Seller membership workspace for the active store.",
    };
  }

  if (pathname.endsWith("/catalog/products/new")) {
    return {
      title: isId ? "Produk Baru" : "New Product",
      subtitle: isId
        ? "Buat draf produk untuk toko ini."
        : "Create a product draft for this store.",
    };
  }

  if (pathname.endsWith("/edit")) {
    return {
      title: isId ? "Edit Draf Produk" : "Edit Product Draft",
      subtitle: isId
        ? "Edit draf produk untuk toko ini."
        : "Edit a product draft for this store.",
    };
  }

  if (
    pathname.endsWith("/catalog/reviews") ||
    pathname.endsWith("/catalog/products/reviews")
  ) {
    return {
      title: isId ? "Ulasan Produk" : "Product Reviews",
      subtitle: isId
        ? "Pantau dan tanggapi ulasan pelanggan."
        : "Monitor and respond to customer feedback.",
    };
  }

  if (pathname.includes("/catalog/products/")) {
    return {
      title: isId ? "Detail Produk" : "Product Detail",
      subtitle: isId
        ? "Detail katalog untuk toko ini."
        : "Catalog details for this store.",
    };
  }

  if (pathname.endsWith("/catalog/products")) {
    return {
      title: isId ? "Katalog" : "Catalog",
      subtitle: isId
        ? "Produk yang dimiliki oleh toko saat ini."
        : "Products owned by the current store.",
    };
  }

  if (pathname.endsWith("/catalog/categories")) {
    return {
      title: isId ? "Etalase Toko" : "Store Showcases",
      subtitle: isId
        ? "Kelola etalase dan pengelompokan produk untuk toko Anda."
        : "Manage store showcases and product collections.",
    };
  }

  if (pathname.includes("/orders/")) {
    return {
      title: isId ? "Detail Pesanan" : "Order Detail",
      subtitle: isId
        ? "Tindakan pesanan untuk toko saat ini."
        : "Order actions for the current store.",
    };
  }

  if (pathname.endsWith("/orders")) {
    return {
      title: isId ? "Pesanan" : "Orders",
      subtitle: isId
        ? "Daftar pesanan toko, status pembayaran, dan kontrol pemenuhan untuk operasional penjual."
        : "Store orders, payment state, and fulfillment controls for seller operations.",
    };
  }

  if (pathname.endsWith("/payment-review")) {
    return {
      title: isId ? "Riwayat Pembayaran" : "Payment History",
      subtitle: isId
        ? "Catatan transaksi pembayaran pesanan toko via Payment Gateway."
        : "Automated order payment records processed via Payment Gateway.",
    };
  }

  if (pathname.endsWith("/payment-setup") || pathname.endsWith("/payment-profile")) {
    return {
      title: isId ? "Pengaturan Pembayaran" : "Payment Setup",
      subtitle: isId
        ? "Konfigurasi rekening pencairan dana toko dan kesiapan penarikan saldo."
        : "Store payout disbursement account and withdrawal readiness.",
    };
  }

  if (pathname.endsWith("/withdrawals") || pathname.endsWith("/payment-center")) {
    return {
      title: isId ? "Penarikan Dana" : "Withdrawals",
      subtitle: isId
        ? "Kelola saldo toko, pengajuan penarikan dana, dan riwayat transfer."
        : "Manage store balance, withdrawal requests, and payout history.",
    };
  }

  if (pathname.endsWith("/coupons")) {
    return {
      title: isId ? "Kupon" : "Coupons",
      subtitle: isId
        ? "Manajemen kupon untuk toko penjual aktif."
        : "Coupon management for the active seller store.",
    };
  }

  if (pathname.endsWith("/store-profile") || pathname.endsWith("/profile")) {
    return {
      title: isId ? "Profil Toko" : "Store Profile",
      subtitle: isId
        ? "Identitas toko, detail kontak, dan informasi publik."
        : "Store identity, contact details, and public information.",
    };
  }

  return {
    title: isId ? "Ringkasan" : "Overview",
    subtitle: isId
      ? "Ringkasan ruang kerja, konteks akses, dan kesiapan penjual."
      : "Workspace summary, access context, and seller readiness.",
  };
};

function SellerShellState({ title, description, tone = "neutral", children, icon: Icon }) {
  const toneClass =
    tone === "danger"
      ? "border-rose-200/50 bg-rose-50/80 text-rose-800 dark:border-rose-500/20 dark:bg-rose-950/40 dark:text-rose-200"
      : "border-slate-200/50 bg-white/80 text-slate-700 dark:border-slate-700/50 dark:bg-slate-900/80 dark:text-slate-200";
      
  const iconTone = 
    tone === "danger"
      ? "bg-rose-100 text-rose-600 dark:bg-rose-900/50 dark:text-rose-400"
      : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400";

  return (
    <div className={`flex min-h-[80vh] items-center justify-center p-4 sm:p-6`}>
      <div className="w-full max-w-md animate-[fade-in_0.3s_ease-out]">
        <SellerWorkspacePanel className={`relative overflow-hidden shadow-2xl shadow-slate-200/40 backdrop-blur-xl dark:shadow-none ${toneClass} rounded-3xl p-8 sm:p-10 text-center`}>
          {/* Subtle gradient glow */}
          <div className={`absolute -top-24 -right-24 h-48 w-48 rounded-full blur-3xl opacity-20 ${tone === "danger" ? "bg-rose-500" : "bg-sky-500"}`} />
          
          <div className="relative z-10 flex flex-col items-center">
            {Icon && (
              <div className={`mb-6 flex h-16 w-16 items-center justify-center rounded-2xl ${iconTone} shadow-inner`}>
                <Icon size={32} strokeWidth={1.5} />
              </div>
            )}
            
            <p className="text-[0.65rem] font-bold uppercase tracking-[0.3em] opacity-60">
              Seller Workspace
            </p>
            <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-950 dark:text-white">{title}</h1>
            <p className="mt-3 text-sm leading-relaxed opacity-80">{description}</p>
            
            {children ? <div className="mt-8 flex w-full flex-col gap-3">{children}</div> : null}
          </div>
        </SellerWorkspacePanel>
      </div>
    </div>
  );
}

function SellerNotificationsMenu({
  open = false,
  onToggle,
  containerRef,
  unreadCount = 0,
  items = [],
  isLoading = false,
  isDark = false,
  isId = false,
  onItemClick,
  onMarkAllRead,
  isMarkingAllRead = false,
  onShowAll,
}) {
  const prevOpenRef = useRef(open);

  useEffect(() => {
    // When dropdown was open and now closes, mark all read automatically
    if (prevOpenRef.current && !open && unreadCount > 0) {
      onMarkAllRead?.();
    }
    prevOpenRef.current = open;
  }, [open, unreadCount, onMarkAllRead]);

  const handleToggle = () => {
    // If popover is currently open, clicking bell again closes and marks all read!
    if (open && unreadCount > 0) {
      onMarkAllRead?.();
    }
    onToggle?.();
  };

  return (
    <div className="navbar__notify" ref={containerRef}>
      <button
        type="button"
        className="navbar__icon navbar__icon--notify"
        aria-label={isId ? "Notifikasi penjual" : "Seller notifications"}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={handleToggle}
        title={isId ? "Notifikasi penjual" : "Seller notifications"}
      >
        <Bell size={18} />
        {unreadCount > 0 ? (
          <span className="navbar__badge" aria-label={`${unreadCount} unread`}>
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        ) : null}
      </button>

      {open ? (
        <div className="navbar__notify-menu" role="menu">
          {/* Header */}
          <div className="navbar__notify-head">
            <div className="navbar__notify-head-title-wrap">
              <p className="navbar__notify-head-title">
                {isId ? "Notifikasi Penjual" : "Seller Notifications"}
              </p>
              {unreadCount > 0 ? (
                <span className="navbar__notify-unread-badge">
                  {unreadCount} {isId ? "Baru" : "Unread"}
                </span>
              ) : (
                <span className="navbar__notify-head-sub">
                  {isId ? "Semua telah dibaca" : "All caught up"}
                </span>
              )}
            </div>

            {unreadCount > 0 ? (
              <button
                type="button"
                onClick={onMarkAllRead}
                disabled={isMarkingAllRead}
                className="navbar__notify-head-action"
                title={isId ? "Tandai dibaca" : "Mark all read"}
              >
                <CheckCheck size={13} />
                <span>{isId ? "Tandai dibaca" : "Mark all read"}</span>
              </button>
            ) : null}
          </div>

          {/* Loading state */}
          {isLoading && items.length === 0 ? (
            <div className="navbar__notify-empty">
              <div className="tp-spin-loader" />
              <span>{isId ? "Memuat notifikasi penjual..." : "Loading seller notifications..."}</span>
            </div>
          ) : null}

          {/* Empty state */}
          {!isLoading && items.length === 0 ? (
            <div className="navbar__notify-empty">
              <Bell size={24} className="navbar__notify-empty-icon" />
              <span>{isId ? "Belum ada notifikasi untuk toko ini." : "No notifications yet for this store."}</span>
            </div>
          ) : null}

          {/* List */}
          {!isLoading && items.length > 0 ? (
            <div className="navbar__notify-list">
              {items.map((notification) => {
                const typeKey = getSellerNotificationTypeKey(notification);
                const IconComponent =
                  typeKey === "order"
                    ? ShoppingBag
                    : typeKey === "payment"
                    ? CreditCard
                    : typeKey === "product"
                    ? Package
                    : typeKey === "stock"
                    ? Tags
                    : typeKey === "team"
                    ? Users
                    : Bell;
                const titleText = formatSellerNotificationTitle(notification, isId);
                const messageText = formatSellerNotificationMessage(notification, isId);
                const timeLabel = formatSellerNotificationTime(notification?.createdAt);
                const badgeLabel = getSellerNotificationLabel(notification, isId);

                return (
                  <button
                    key={notification.id}
                    type="button"
                    role="menuitem"
                    className={`navbar__notify-item ${notification?.isRead ? "is-read" : "is-unread"} w-full text-left`}
                    onClick={() => onItemClick?.(notification)}
                  >
                    <div
                      className={`navbar__notify-icon-wrap navbar__notify-icon-wrap--${typeKey}`}
                      aria-hidden="true"
                    >
                      <IconComponent size={15} />
                    </div>

                    <div className="navbar__notify-main">
                      <div className="navbar__notify-row-top">
                        <p className="navbar__notify-title" title={titleText}>
                          {titleText}
                        </p>
                        {!notification?.isRead && (
                          <span
                            className="navbar__notify-dot"
                            title={isId ? "Belum dibaca" : "Unread"}
                            aria-label="Unread"
                          />
                        )}
                      </div>

                      {messageText ? (
                        <p className="navbar__notify-subtext">
                          {messageText}
                        </p>
                      ) : null}

                      <div className="navbar__notify-meta">
                        <span className="navbar__notify-label">{badgeLabel}</span>
                        {timeLabel ? (
                          <span className="navbar__notify-time">{timeLabel}</span>
                        ) : null}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : null}

          {/* Footer Action */}
          {!isLoading && items.length > 0 ? (
            <div className="navbar__notify-footer">
              <button
                type="button"
                onClick={onShowAll}
                className="navbar__notify-footer-action"
              >
                <span>{isId ? "Lihat Semua Notifikasi" : "Show All Notifications"}</span>
                <ArrowRight size={14} />
              </button>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function SellerProfileMenu({
  open = false,
  onToggle,
  onClose,
  containerRef,
  sellerContext,
  sellerRoutes,
  isId = false,
  onLogout,
}) {
  const navigate = useNavigate();
  const initials = useMemo(() => getSellerIdentityInitials(sellerContext), [sellerContext]);
  const logoUrl = resolveAssetUrl(
    sellerContext?.store?.logoUrl || sellerContext?.store?.imageUrl || ""
  );

  const goto = (path) => {
    onClose?.();
    navigate(path);
  };

  const handleLogout = async () => {
    onClose?.();
    await onLogout?.();
  };

  return (
    <div className="navbar__profile" ref={containerRef}>
      <button
        type="button"
        className="navbar__avatar navbar__avatar--button"
        onClick={onToggle}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Seller profile menu"
        title={sellerContext?.store?.name || "Seller profile menu"}
      >
        {logoUrl ? (
          <img
            src={logoUrl}
            alt={sellerContext?.store?.name || "Seller store"}
            className="h-full w-full rounded-full object-cover"
          />
        ) : (
          initials
        )}
      </button>

      {open ? (
        <div className="navbar__profile-menu" role="menu">
          <button
            type="button"
            className="navbar__profile-item"
            onClick={() => goto(sellerRoutes.home())}
            role="menuitem"
          >
            <LayoutDashboard size={14} />
            <span>{isId ? "Ringkasan" : "Dashboard"}</span>
          </button>
          <button
            type="button"
            className="navbar__profile-item"
            onClick={() => goto(sellerRoutes.storeProfile())}
            role="menuitem"
          >
            <UserRound size={14} />
            <span>{isId ? "Edit Profil" : "Edit Profile"}</span>
          </button>
          <button
            type="button"
            className="navbar__profile-item navbar__profile-item--danger"
            onClick={handleLogout}
            role="menuitem"
          >
            <LogOut size={14} />
            <span>{isId ? "Keluar" : "Log Out"}</span>
          </button>
        </div>
      ) : null}
    </div>
  );
}

function SellerSidebar({
  storeSlug,
  sellerContext,
  collapsed = false,
  mobileOpen = false,
  isDark = false,
  isId = false,
  onNavigate,
  onLogout,
}) {
  const navigate = useNavigate();
  const permissionKeys = sellerContext?.access?.permissionKeys || [];
  const hasPermission = (permissionKey) => permissionKeys.includes(permissionKey);
  const sellerRoutes = createSellerWorkspaceRoutes(storeSlug);
  const location = useLocation();
  const pathname = location.pathname;
  const shippingSetupStatus = sellerContext?.store?.shippingSetupStatus || null;
  const shippingSetupMeta = sellerContext?.store?.shippingSetupMeta || null;

  const normalizeActivePath = (to) => String(to || "").split("#")[0].split("?")[0];
  const isPathActive = (to) => {
    const normalized = normalizeActivePath(to);
    if (
      normalized === sellerRoutes.reviews() &&
      pathname.endsWith("/catalog/products/reviews")
    ) {
      return true;
    }
    return pathname === normalized ||
      (normalized !== sellerRoutes.home() && pathname.startsWith(`${normalized}/`));
  };
  const handleNavLinkClick = (event, to) => {
    event.preventDefault();
    onNavigate?.();
    if (normalizeActivePath(to) !== pathname) {
      navigate(to);
    }
  };

  const navSections = [
    {
      title: isId ? "Umum" : "General",
      items: [
        {
          label: isId ? "Ringkasan" : "Overview",
          to: sellerRoutes.home(),
          Icon: LayoutDashboard,
          enabled: hasPermission("STORE_VIEW"),
          implemented: true,
        },
        {
          label: isId ? "Profil Toko" : "Store Profile",
          to: sellerRoutes.storeProfile(),
          Icon: Store,
          enabled: hasPermission("STORE_VIEW"),
          implemented: true,
        },
        {
          label: isId ? "Pengaturan Hukum & Pajak" : "Legal & Tax Settings",
          to: `${sellerRoutes.home()}/legal-tax`,
          Icon: ShieldCheck,
          enabled: hasPermission("STORE_VIEW"),
          implemented: true,
        },
        {
          label: isId ? "Pengaturan Pengiriman" : "Shipping Setup",
          to: sellerRoutes.shippingSetup(),
          Icon: Truck,
          enabled: hasPermission("STORE_VIEW"),
          implemented: true,
          badge: shippingSetupStatus
            ? {
                label:
                  isId && shippingSetupStatus.label === "Ready"
                    ? "Siap"
                    : isId && shippingSetupStatus.label === "Unavailable"
                    ? "Tidak Tersedia"
                    : shippingSetupStatus.label || (isId ? "Tidak Tersedia" : "Unavailable"),
                tone: shippingSetupStatus.tone || "stone",
              }
            : null,
        },
      ],
    },
    {
      title: isId ? "Katalog" : "Catalog",
      items: [
        {
          label: isId ? "Produk" : "Products",
          to: sellerRoutes.catalog(),
          Icon: Package,
          enabled: hasPermission("PRODUCT_VIEW"),
          implemented: true,
        },
        {
          label: isId ? "Etalase Toko" : "Store Showcases",
          to: sellerRoutes.categories(),
          Icon: Layers,
          enabled: hasPermission("CATEGORY_VIEW"),
          implemented: true,
        },
        {
          label: isId ? "Atribut" : "Attributes",
          to: sellerRoutes.attributes(),
          Icon: Tags,
          enabled: hasPermission("ATTRIBUTE_VIEW"),
          implemented: true,
        },
        {
          label: isId ? "Kupon" : "Coupons",
          to: sellerRoutes.coupons(),
          Icon: TicketPercent,
          enabled: hasPermission("PRODUCT_VIEW"),
          implemented: true,
        },
        {
          label: isId ? "Ulasan" : "Reviews",
          to: sellerRoutes.reviews(),
          Icon: Star,
          enabled: hasPermission("PRODUCT_VIEW"),
          implemented: true,
        },
      ],
    },
    {
      title: isId ? "Operasional" : "Operations",
      items: [
        {
          label: isId ? "Pesanan" : "Orders",
          to: sellerRoutes.orders(),
          Icon: ShoppingBag,
          enabled: hasPermission("ORDER_VIEW"),
          implemented: true,
        },
      ],
    },
    {
      title: isId ? "Keuangan" : "Finance",
      items: [
        {
          label: isId ? "Riwayat Pembayaran" : "Payment History",
          to: sellerRoutes.paymentReview(),
          Icon: BadgeCheck,
          enabled: hasPermission("ORDER_VIEW") && hasPermission("PAYMENT_STATUS_VIEW"),
          implemented: true,
        },
        {
          label: isId ? "Penarikan Dana" : "Withdrawals",
          to: sellerRoutes.withdrawals(),
          Icon: Wallet,
          enabled: hasPermission("STORE_VIEW") && (hasPermission("PAYMENT_PROFILE_VIEW") || hasPermission("PAYMENT_STATUS_VIEW")),
          implemented: true,
        },
        {
          label: isId ? "Pengaturan Pembayaran" : "Payment Setup",
          to: sellerRoutes.paymentProfile(),
          Icon: CreditCard,
          enabled: hasPermission("PAYMENT_PROFILE_VIEW"),
          implemented: true,
        },
      ],
    },
    {
      title: isId ? "Ruang Kerja" : "Workspace",
      items: [
        {
          label: isId ? "Notifikasi" : "Notifications",
          to: sellerRoutes.notifications(),
          Icon: Bell,
          enabled: true,
          implemented: true,
        },
        {
          label: isId ? "Tim" : "Team",
          to: sellerRoutes.team(),
          Icon: Users,
          enabled: hasPermission("STORE_MEMBERS_MANAGE"),
          implemented: true,
        },
        {
          label: isId ? "Audit Tim" : "Team Audit",
          to: sellerRoutes.teamAudit(),
          Icon: History,
          enabled: hasPermission("AUDIT_LOG_VIEW"),
          implemented: true,
        },
      ],
    },
  ]
    .map((section) => ({
      ...section,
      items: section.items.filter((item) => item.enabled),
    }))
    .filter((section) => section.items.length > 0);

  return (
    <aside
      className={joinClassNames(
        "fixed inset-y-0 left-0 z-50 flex h-screen max-h-screen w-[min(88vw,320px)] shrink-0 flex-col shadow-xl transition-[transform,width] duration-200 lg:sticky lg:top-0 lg:z-20 lg:h-screen lg:max-h-screen lg:self-start lg:translate-x-0 lg:overflow-hidden lg:shadow-none",
        mobileOpen ? "translate-x-0" : "-translate-x-full",
        isDark ? "border-r border-slate-800/90 bg-[#070e18]" : "border-r border-slate-200/90 bg-[#f8fafc]",
        collapsed ? "lg:w-[86px]" : "lg:w-[252px]"
      )}
    >
      <div
        className={joinClassNames(
          "border-b py-3",
          isDark ? "border-slate-800" : "border-slate-200",
          collapsed ? "px-2.5" : "px-3.5"
        )}
      >
        <div className="flex items-center justify-between">
          <WorkspaceSidebarBrand
            brandName="TP PRENEURS"
            workspaceLabel={isId ? "Ruang Kerja Penjual" : "Seller Workspace"}
            workspaceKey="seller"
            collapsed={collapsed}
            isDark={isDark}
          />
          {mobileOpen ? (
            <button
              type="button"
              onClick={onNavigate}
              className={joinClassNames(
                "flex h-8 w-8 items-center justify-center rounded-lg border transition lg:hidden",
                isDark
                  ? "border-slate-800 bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-white"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              )}
              aria-label={isId ? "Tutup navigasi" : "Close navigation"}
            >
              <X className="h-4 w-4" />
            </button>
          ) : null}
        </div>
        {collapsed ? (
          <div
            className="mt-2.5 flex justify-center"
            title={sellerContext?.store?.name || (isId ? "Ruang Kerja Penjual" : "Seller Workspace")}
          >
            <div
              className={joinClassNames(
                "flex h-9 w-9 items-center justify-center rounded-xl border text-sm font-semibold transition",
                isDark
                  ? "border-[#034c85]/40 bg-[#034c85]/20 text-white"
                  : "border-[#034c85]/20 bg-[#034c85]/10 text-[#034c85]"
              )}
            >
              {(sellerContext?.store?.name || "S").trim().charAt(0).toUpperCase()}
            </div>
          </div>
        ) : (
          <div
            className={joinClassNames(
              "mt-2.5 flex items-center gap-2.5 rounded-xl border px-3 py-2 transition",
              isDark
                ? "border-slate-800/80 bg-slate-900/90 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]"
                : "border-slate-200/90 bg-white shadow-sm"
            )}
          >
            <div
              className={joinClassNames(
                "flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg font-bold text-xs text-white shadow-sm",
                sellerContext?.store?.logoUrl || sellerContext?.store?.imageUrl
                  ? "bg-white ring-1 ring-slate-200/80 dark:ring-white/15"
                  : isDark
                    ? "bg-gradient-to-br from-[#034c85] to-[#022c50] ring-1 ring-white/10"
                    : "bg-gradient-to-br from-[#034c85] to-[#023359] shadow-[#034c85]/15"
              )}
            >
              {sellerContext?.store?.logoUrl || sellerContext?.store?.imageUrl ? (
                <img
                  src={resolveAssetUrl(
                    sellerContext?.store?.logoUrl || sellerContext?.store?.imageUrl
                  )}
                  alt={sellerContext?.store?.name || "Store logo"}
                  className="h-full w-full object-contain p-0.5"
                  onError={(e) => {
                    e.currentTarget.style.display = "none";
                  }}
                />
              ) : (
                (sellerContext?.store?.name || "S").trim().charAt(0).toUpperCase()
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span
                  className={joinClassNames(
                    "truncate text-xs font-semibold leading-tight",
                    isDark ? "text-slate-100" : "text-slate-900"
                  )}
                  title={sellerContext?.store?.name || "Seller Workspace"}
                >
                  {sellerContext?.store?.name || "Seller Workspace"}
                </span>
                <span
                  className={joinClassNames(
                    "inline-flex shrink-0 items-center rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider",
                    isDark
                      ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                      : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                  )}
                >
                  {isId ? "AKTIF" : "ACTIVE"}
                </span>
              </div>
              <p
                className={joinClassNames(
                  "mt-0.5 truncate font-mono text-[10px]",
                  isDark ? "text-slate-400" : "text-slate-500"
                )}
              >
                @{sellerContext?.store?.slug || "store"}
              </p>
            </div>
          </div>
        )}
      </div>

      <nav
        className={joinClassNames(
          "seller-sidebar-nav flex-1 overflow-y-auto py-2.5",
          collapsed ? "px-1.5" : "px-2.5"
        )}
        aria-label={isId ? "Navigasi ruang kerja penjual" : "Seller workspace navigation"}
      >
        {navSections.map((section) => (
          <div key={section.title} className="mb-3 last:mb-0">
            {collapsed ? null : (
              <p
                className={joinClassNames(
                  "mb-1.5 px-2 text-[9px] font-semibold uppercase tracking-[0.18em]",
                  isDark ? "text-slate-400" : "text-slate-500"
                )}
              >
                {section.title}
              </p>
            )}
            <div className="space-y-0.5">
              {section.items.map((item) =>
                item.implemented ? (
                  item.children?.length && !collapsed ? (
                    <div key={item.label} className="space-y-1">
                      <div
                        className={joinClassNames(
                          "group relative flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] transition",
                          item.children.some((child) => isPathActive(child.to))
                            ? isDark
                              ? "bg-[#034c85]/25 text-white shadow-[inset_0_0_0_1px_rgba(3,76,133,0.35)]"
                              : "bg-[#034c85]/10 text-[#034c85] shadow-[inset_0_0_0_1px_rgba(3,76,133,0.15)]"
                            : isDark
                              ? "text-slate-100"
                              : "text-slate-600"
                        )}
                      >
                        <span
                          className={joinClassNames(
                            "absolute inset-y-1.5 left-0 w-[2px] rounded-full",
                            item.children.some((child) => isPathActive(child.to))
                              ? "bg-[#fe6f05]"
                              : "bg-transparent"
                          )}
                          aria-hidden="true"
                        />
                        <span
                          className={joinClassNames(
                            "flex h-7 w-7 items-center justify-center rounded-lg transition",
                            item.children.some((child) => isPathActive(child.to))
                              ? isDark
                                ? "bg-[#034c85] text-white shadow-sm shadow-[#034c85]/40"
                                : "bg-[#034c85] text-white shadow-sm shadow-[#034c85]/20"
                              : isDark
                                ? "bg-slate-800 text-slate-200"
                                : "bg-slate-100 text-slate-500"
                          )}
                        >
                          <item.Icon className="h-[18px] w-[18px]" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span
                            className={joinClassNames(
                              "block truncate font-semibold",
                              item.children.some((child) => isPathActive(child.to))
                                ? isDark
                                  ? "!text-white"
                                  : "text-[#034c85]"
                                : isDark
                                  ? "!text-slate-100"
                                  : "text-slate-700"
                            )}
                          >
                            {item.label}
                          </span>
                        </span>
                        <ChevronRight
                          className={joinClassNames(
                            "h-3.5 w-3.5 transition",
                            item.children.some((child) => isPathActive(child.to))
                              ? "rotate-90 text-[#fe6f05]"
                              : isDark
                                ? "text-slate-400"
                                : "text-slate-300"
                          )}
                        />
                      </div>

                      <div
                        className={joinClassNames(
                          "ml-[2.35rem] space-y-0.5 border-l pl-2.5",
                          isDark ? "border-slate-800" : "border-slate-200"
                        )}
                      >
                        {item.children.map((child) => (
                          <NavLink
                            key={child.label}
                            to={child.to}
                            end={child.to === sellerRoutes.catalog()}
                            onClick={(event) => handleNavLinkClick(event, child.to)}
                            className={({ isActive }) =>
                              joinClassNames(
                                "group flex items-center gap-2 rounded-md px-2.5 py-1.5 text-[12.5px] transition",
                                isActive
                                  ? isDark
                                    ? "bg-[#034c85]/25 font-semibold text-white"
                                    : "bg-[#034c85]/10 font-semibold text-[#034c85]"
                                  : isDark
                                    ? "text-slate-200 hover:bg-slate-800 hover:text-white"
                                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                              )
                            }
                          >
                            {({ isActive }) => (
                              <>
                                <span
                                  className={joinClassNames(
                                    "h-1 w-1 rounded-full",
                                    isActive
                                      ? "bg-[#fe6f05]"
                                      : isDark
                                        ? "bg-slate-400"
                                        : "bg-slate-300"
                                  )}
                                  aria-hidden="true"
                                />
                                <span
                                  className={joinClassNames(
                                    "truncate",
                                    isActive
                                      ? isDark
                                        ? "!text-white"
                                        : "text-[#034c85]"
                                      : isDark
                                        ? "!text-slate-200"
                                        : "text-slate-700"
                                  )}
                                >
                                  {child.label}
                                </span>
                              </>
                            )}
                          </NavLink>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <NavLink
                      key={item.label}
                      to={item.to}
                      end={item.to === sellerRoutes.home() || item.to === sellerRoutes.catalog()}
                      title={collapsed ? item.label : undefined}
                      onClick={(event) => handleNavLinkClick(event, item.to)}
                      className={({ isActive }) =>
                        joinClassNames(
                          "group relative flex items-center rounded-lg py-1.5 text-[13px] transition",
                          collapsed ? "justify-center px-1.5" : "gap-2.5 px-2.5",
                          isActive
                            ? isDark
                              ? "bg-[#034c85]/25 text-white shadow-[inset_0_0_0_1px_rgba(3,76,133,0.35)]"
                              : "bg-[#034c85]/10 text-[#034c85] shadow-[inset_0_0_0_1px_rgba(3,76,133,0.15)]"
                            : isDark
                              ? "text-slate-100 hover:bg-slate-800 hover:text-white"
                              : "text-slate-600 hover:bg-slate-100/70 hover:text-slate-900"
                        )
                      }
                    >
                      {({ isActive }) => (
                        <>
                          <span
                            className={joinClassNames(
                              "absolute inset-y-1.5 left-0 w-[2px] rounded-full",
                              isActive ? "bg-[#fe6f05]" : "bg-transparent"
                            )}
                            aria-hidden="true"
                          />
                          <span
                            className={joinClassNames(
                              "flex h-7 w-7 items-center justify-center rounded-lg transition",
                              isActive
                                ? isDark
                                  ? "bg-[#034c85] text-white shadow-sm shadow-[#034c85]/40"
                                  : "bg-[#034c85] text-white shadow-sm shadow-[#034c85]/20"
                                : isDark
                                  ? "bg-slate-800 text-slate-200 group-hover:bg-slate-700 group-hover:text-white"
                                  : "bg-slate-100 text-slate-500 group-hover:bg-white group-hover:text-slate-700"
                            )}
                          >
                            <item.Icon className="h-[18px] w-[18px]" />
                          </span>
                          {collapsed ? null : (
                            <>
                              <span className="min-w-0 flex-1 flex items-center justify-between gap-1.5">
                                <span
                                  className={joinClassNames(
                                    "truncate font-semibold",
                                    isActive
                                      ? isDark
                                        ? "!text-white"
                                        : "text-[#034c85]"
                                      : isDark
                                        ? "!text-slate-100"
                                        : "text-slate-700"
                                  )}
                                >
                                  {item.label}
                                </span>
                                {item.badge ? (
                                  <span
                                    className={joinClassNames(
                                      "inline-flex shrink-0 items-center rounded-full px-1.5 py-0.5 text-[9px] font-bold tracking-tight",
                                      isActive
                                        ? isDark
                                          ? "bg-[#fe6f05]/20 text-[#fe6f05] border border-[#fe6f05]/40"
                                          : "bg-[#fe6f05]/10 text-[#fe6f05] border border-[#fe6f05]/30"
                                        : isDark
                                          ? "bg-slate-800 text-slate-300 border border-slate-700"
                                          : "bg-slate-100 text-slate-600 border border-slate-200"
                                    )}
                                  >
                                    {item.badge.label}
                                  </span>
                                ) : null}
                              </span>
                              <ChevronRight
                                className={joinClassNames(
                                  "h-3.5 w-3.5 shrink-0 transition",
                                  isActive
                                    ? "text-[#fe6f05]"
                                    : isDark
                                      ? "text-slate-400"
                                      : "text-slate-300"
                                )}
                              />
                            </>
                          )}
                        </>
                      )}
                    </NavLink>
                  )
                ) : (
                  <div
                    key={item.label}
                    title={collapsed ? item.label : undefined}
                    className={joinClassNames(
                      "rounded-lg border border-dashed py-1.5",
                      isDark
                        ? "border-slate-700 bg-slate-900 text-slate-400"
                        : "border-slate-200 bg-slate-50 text-slate-500",
                      collapsed
                        ? "flex items-center justify-center px-1.5"
                        : "flex items-center gap-2.5 px-2.5"
                    )}
                  >
                    <span
                      className={joinClassNames(
                        "flex h-7 w-7 items-center justify-center rounded-lg",
                        isDark ? "bg-slate-800 text-slate-500" : "bg-white text-slate-400"
                      )}
                    >
                      <item.Icon className="h-[18px] w-[18px]" />
                    </span>
                    {collapsed ? null : (
                      <>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[13px] font-semibold">{item.label}</span>
                        </span>
                        <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
                          Soon
                        </span>
                      </>
                    )}
                  </div>
                )
              )}
            </div>
          </div>
        ))}
      </nav>

      <div
        className={joinClassNames(
          "mt-auto border-t py-2.5",
          isDark ? "border-slate-800" : "border-slate-200",
          collapsed ? "px-2.5" : "px-3.5"
        )}
      >
        <button
          type="button"
          onClick={() => void onLogout?.()}
          title={collapsed ? (isId ? "Keluar" : "Log Out") : undefined}
          className={joinClassNames(
            "inline-flex w-full items-center justify-center rounded-lg border text-sm font-semibold transition",
            collapsed ? "h-10 px-0" : "h-9 gap-2 px-3",
            isDark
              ? "border-slate-800 bg-slate-900 text-slate-300 hover:border-rose-900/50 hover:bg-rose-950/20 hover:text-rose-400"
              : "border-slate-200 bg-white text-slate-600 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
          )}
        >
          <LogOut className="h-4 w-4" />
          {collapsed ? null : <span>{isId ? "Keluar" : "Log Out"}</span>}
        </button>
      </div>
    </aside>
  );
}

export default function SellerLayout() {
  const { storeSlug } = useParams();
  const { pathname, search, hash } = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const sellerAuth = useSellerAuth();
  const { resolvedTheme, setTheme: setGlobalTheme } = useTheme();
  const initialSellerThemeRef = useRef(readStoredSellerTheme());
  const [sidebarCollapsed, setSidebarCollapsed] = useStoredBoolean(
    SELLER_SIDEBAR_COLLAPSED_KEY,
    false
  );
  const [selectedLanguage, setSelectedLanguage] = useState(readStoredSellerLanguage);
  const [langOpen, setLangOpen] = useState(false);
  const [activeMenu, setActiveMenu] = useState(null);

  const languagesQuery = useQuery({
    queryKey: ["seller-navbar-languages"],
    queryFn: () => fetchPublicLanguages(),
    staleTime: 60_000,
  });

  const publishedLanguages = useMemo(
    () =>
      (languagesQuery.data?.data || [])
        .map(normalizeLanguage)
        .filter((item) => item.name && item.isoCode && item.published),
    [languagesQuery.data]
  );

  useEffect(() => {
    if (publishedLanguages.length === 0) return;

    const fromStorage = readStoredSellerLanguage();
    const preferredIsoCode = fromStorage?.isoCode || selectedLanguage?.isoCode;
    const selectedFromList = preferredIsoCode
      ? publishedLanguages.find((item) => item.isoCode === preferredIsoCode)
      : null;

    const fallbackLanguage =
      selectedFromList ||
      publishedLanguages.find((item) => item.isDefault) ||
      publishedLanguages.find((item) => item.isoCode === "en") ||
      publishedLanguages[0];

    const nextValue = {
      isoCode: fallbackLanguage.isoCode,
      name: fallbackLanguage.name,
      flag: fallbackLanguage.flag,
      label: ((fallbackLanguage.flag || fallbackLanguage.isoCode).toUpperCase() + " " + fallbackLanguage.name),
    };

    if (
      !selectedLanguage ||
      selectedLanguage.isoCode !== nextValue.isoCode ||
      selectedLanguage.name !== nextValue.name ||
      selectedLanguage.flag !== nextValue.flag
    ) {
      setSelectedLanguage(nextValue);
      persistSellerLanguage(nextValue);
      const code = String(nextValue.isoCode || "").toLowerCase().startsWith("id") ? "id" : "en";
      if (typeof window !== "undefined") {
        window.localStorage.setItem("store_language", code);
      }
      if (i18n.language !== code) {
        i18n.changeLanguage(code);
      }
    }
  }, [publishedLanguages, selectedLanguage]);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const langDropdownRef = useRef(null);
  const notifyDropdownRef = useRef(null);
  const profileDropdownRef = useRef(null);
  const normalizedStoreSlug = normalizeSellerStoreParam(storeSlug);
  const isLegacyIdRoute = isLegacySellerStoreIdParam(normalizedStoreSlug);
  const sellerActorKey = String(
    sellerAuth.user?.id || sellerAuth.user?.email || sellerAuth.role || "guest"
  ).trim();

  const navigateToSellerLogin = () => {
    let loginPath = "/seller/login";
    try {
      const storedPath = localStorage.getItem("seller_login_path");
      if (storedPath && storedPath.startsWith("/seller")) {
        loginPath = storedPath;
      }
    } catch {}

    navigate(loginPath, {
      replace: true,
      state: {
        from: `${pathname}${search}${hash}`,
      },
    });
  };

  const handleSellerLogout = async () => {
    await sellerAuth.logout?.();
    navigateToSellerLogin();
  };

  const sellerContextQuery = useQuery({
    queryKey: [
      "seller",
      "workspace",
      "context",
      sellerActorKey,
      isLegacyIdRoute ? "legacy-id" : "slug",
      normalizedStoreSlug,
    ],
    queryFn: () =>
      isLegacyIdRoute
        ? getSellerWorkspaceContext(normalizedStoreSlug)
        : getSellerWorkspaceContextBySlug(normalizedStoreSlug),
    enabled: Boolean(normalizedStoreSlug) && !sellerAuth.isLoading,
    retry: false,
  });

  const isId = String(selectedLanguage?.isoCode || "").toLowerCase() === "id";
  const sellerContext = sellerContextQuery.data;
  const canonicalStoreSlug =
    normalizeSellerStoreParam(sellerContext?.store?.slug) || normalizedStoreSlug;
  const canonicalStoreId = Number(sellerContext?.store?.id || 0) || null;
  const pageMeta = getSellerPageMeta(pathname, isId);
  const sellerRoutes = createSellerWorkspaceRoutes(canonicalStoreSlug);
  const chipText = selectedLanguage?.label ? selectedLanguage.label.toUpperCase() : "US ENGLISH";
  const theme = resolvedTheme === "dark" ? "dark" : "light";
  const isDark = theme === "dark";
  const sellerNotificationCountQuery = useQuery({
    queryKey: ["seller", "notifications", canonicalStoreId, "count"],
    queryFn: () => getSellerNotificationUnreadCount(canonicalStoreId),
    enabled: Boolean(canonicalStoreId),
    refetchInterval: 15_000,
    refetchOnWindowFocus: true,
  });
  const sellerNotificationsQuery = useQuery({
    queryKey: ["seller", "notifications", canonicalStoreId, "list"],
    queryFn: () => getSellerNotifications(canonicalStoreId, { limit: 8 }),
    enabled: Boolean(canonicalStoreId) && activeMenu === "notify",
    refetchInterval: activeMenu === "notify" ? 15_000 : false,
    refetchOnWindowFocus: true,
  });
  const markSellerNotificationReadMutation = useMutation({
    mutationFn: (notificationId) => markSellerNotificationRead(canonicalStoreId, notificationId),
    meta: {
      suppressGlobalToast: true,
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["seller", "notifications", canonicalStoreId, "count"],
        }),
        queryClient.invalidateQueries({
          queryKey: ["seller", "notifications", canonicalStoreId, "list"],
        }),
      ]);
    },
  });
  const markAllSellerNotificationsReadMutation = useMutation({
    mutationFn: () => markAllSellerNotificationsRead(canonicalStoreId),
    meta: {
      suppressGlobalToast: true,
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["seller", "notifications", canonicalStoreId, "count"],
        }),
        queryClient.invalidateQueries({
          queryKey: ["seller", "notifications", canonicalStoreId, "list"],
        }),
      ]);
    },
  });

  useEffect(() => {
    const initialSellerTheme = initialSellerThemeRef.current;
    if (!initialSellerTheme) return;
    initialSellerThemeRef.current = null;
    if (initialSellerTheme === resolvedTheme) return;
    setGlobalTheme(initialSellerTheme);
  }, [resolvedTheme, setGlobalTheme]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(SELLER_THEME_KEY, theme);
  }, [theme]);

  useEffect(() => {
    if (!selectedLanguage) return;
    persistSellerLanguage(selectedLanguage);
    const code = String(selectedLanguage.isoCode || "").toLowerCase().startsWith("id") ? "id" : "en";
    if (typeof window !== "undefined") {
      window.localStorage.setItem("store_language", code);
    }
    if (i18n.language !== code) {
      i18n.changeLanguage(code);
    }
  }, [selectedLanguage]);

  useEffect(() => {
    if (!langOpen) return undefined;
    const onMouseDown = (event) => {
      if (!langDropdownRef.current?.contains(event.target)) {
        setLangOpen(false);
      }
    };
    const onKeyDown = (event) => {
      if (event.key === "Escape") setLangOpen(false);
    };
    document.addEventListener("mousedown", onMouseDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [langOpen]);

  useEffect(() => {
    if (!activeMenu) return undefined;
    const onMouseDown = (event) => {
      const targetRef =
        activeMenu === "notify"
          ? notifyDropdownRef
          : activeMenu === "profile"
            ? profileDropdownRef
            : null;
      if (targetRef?.current && !targetRef.current.contains(event.target)) {
        if (activeMenu === "notify" && Number(sellerNotificationCountQuery.data?.count || 0) > 0) {
          void handleMarkAllSellerNotificationsRead();
        }
        setActiveMenu(null);
      }
    };
    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        if (activeMenu === "notify" && Number(sellerNotificationCountQuery.data?.count || 0) > 0) {
          void handleMarkAllSellerNotificationsRead();
        }
        setActiveMenu(null);
      }
    };
    document.addEventListener("mousedown", onMouseDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [activeMenu, sellerNotificationCountQuery.data?.count]);

  const contextValue = useMemo(
    () => ({
      sellerContext,
      workspaceStoreId: canonicalStoreId,
      workspaceStoreSlug: canonicalStoreSlug,
      refetchSellerContext: sellerContextQuery.refetch,
      selectedLanguage,
      isId,
      isDark,
      theme,
    }),
    [canonicalStoreId, canonicalStoreSlug, sellerContext, sellerContextQuery.refetch, selectedLanguage, isId, isDark, theme]
  );

  if (!normalizedStoreSlug) {
    return (
      <SellerShellState
        title={isId ? "Toko Tidak Valid" : "Invalid Store"}
        description={isId ? "Ruang kerja penjual membutuhkan slug toko yang valid di URL." : "Seller workspace needs a valid store slug in the URL."}
        tone="danger"
      />
    );
  }

  if (sellerContextQuery.isLoading) {
    return (
      <SellerShellState
          title={isId ? "Memuat Ruang Kerja Penjual" : "Loading Seller Workspace"}
          description={
            sellerAuth.isLoading
              ? (isId ? "Memeriksa sesi Seller dan akses ruang kerja penjual." : "Checking seller session and workspace access.")
              : (isId ? "Membuka ruang kerja penjual ini dan memeriksa akses Anda." : "Opening this seller workspace and checking your access.")
        }
      />
    );
  }

  if (sellerContext && canonicalStoreSlug && normalizedStoreSlug !== canonicalStoreSlug) {
    return (
      <Navigate
        to={`${replaceSellerWorkspaceStorePath(pathname, canonicalStoreSlug)}${search}${hash}`}
        replace
      />
    );
  }

  if (sellerContextQuery.isError) {
    const status = Number(sellerContextQuery.error?.response?.status || 0);

    if (status === 401) {
      return (
        <SellerShellState
          title="Sesi Penjual Diperlukan"
          description={
            sellerAuth.isAdminSession
              ? "Sesi saat ini adalah sesi Admin. Silakan masuk menggunakan akun Seller yang memiliki akses ke toko ini."
              : "Silakan masuk menggunakan akun Seller yang memiliki akses ke toko ini."
          }
          tone="danger"
          icon={Lock}
        >
          <button
            type="button"
            onClick={navigateToSellerLogin}
            className="w-full rounded-2xl bg-slate-950 px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-slate-800 hover:shadow-lg hover:shadow-slate-900/20 active:scale-[0.98] dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100"
          >
            Login ke Seller
          </button>
        </SellerShellState>
      );
    }

    if (status === 403) {
      return (
        <SellerShellState
          title="Akses Ditolak"
          description={getErrorMessage(
            sellerContextQuery.error,
            "Akun ini tidak memiliki akses ke Seller Workspace toko yang dipilih."
          )}
          tone="danger"
          icon={ShieldAlert}
        >
          {sellerAuth.isAdminSession ? (
            <p className="text-sm leading-relaxed opacity-80 mb-2">
              Sesi Admin hanya berlaku untuk Admin Workspace. Seller Workspace membutuhkan akun Storefront yang terdaftar sebagai penjual di toko ini.
            </p>
          ) : sellerAuth.isAuthenticated ? (
            <p className="text-sm leading-relaxed opacity-80 mb-2">
              Akun Seller saat ini sedang masuk, tetapi tidak terhubung ke toko ini. Ganti akun untuk melanjutkan.
            </p>
          ) : null}
          
          <div className="flex w-full flex-col gap-3">
            {sellerAuth.isAuthenticated ? (
              <button
                type="button"
                onClick={handleSellerLogout}
                className="w-full rounded-2xl bg-slate-950 px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-slate-800 hover:shadow-lg hover:shadow-slate-900/20 active:scale-[0.98] dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100"
              >
                Ganti Akun
              </button>
            ) : (
              <button
                type="button"
                onClick={navigateToSellerLogin}
                className="w-full rounded-2xl bg-slate-950 px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-slate-800 hover:shadow-lg hover:shadow-slate-900/20 active:scale-[0.98] dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100"
              >
                Login ke Seller
              </button>
            )}
            
            {sellerAuth.isAdminSession ? (
              <Link
                to="/admin"
                className="w-full rounded-2xl border-2 border-slate-200 px-5 py-3.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 active:scale-[0.98] dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800/50"
              >
                Buka Admin Workspace
              </Link>
            ) : null}
            
            <button
              type="button"
              onClick={() => sellerContextQuery.refetch()}
              className="w-full rounded-2xl bg-transparent px-5 py-3 text-sm font-semibold text-slate-500 transition hover:bg-slate-100 active:scale-[0.98] dark:hover:bg-slate-800"
            >
              Coba Lagi
            </button>
          </div>
        </SellerShellState>
      );
    }

    if (status === 404) {
      return (
        <SellerShellState
          title="Toko Tidak Ditemukan"
          description={getErrorMessage(
            sellerContextQuery.error,
            "Toko yang Anda pilih tidak dapat ditemukan."
          )}
          tone="danger"
          icon={Store}
        />
      );
    }

    return (
      <SellerShellState
        title="Workspace Tidak Tersedia"
        description={getErrorMessage(
          sellerContextQuery.error,
          "Konteks Seller Workspace tidak dapat dimuat."
        )}
        tone="danger"
        icon={ShieldAlert}
      >
        <button
          type="button"
          onClick={() => sellerContextQuery.refetch()}
          className="w-full rounded-2xl bg-slate-950 px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-slate-800 hover:shadow-lg hover:shadow-slate-900/20 active:scale-[0.98] dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100"
        >
          Coba Lagi
        </button>
      </SellerShellState>
    );
  }

  const handleLanguageSelect = (language) => {
    setSelectedLanguage(language);
    persistSellerLanguage(language);
    const code = String(language?.isoCode || "").toLowerCase().startsWith("id") ? "id" : "en";
    if (typeof window !== "undefined") {
      window.localStorage.setItem("store_language", code);
    }
    i18n.changeLanguage(code);
    setLangOpen(false);
  };

  const handleToggleTheme = () => {
    setGlobalTheme(theme === "dark" ? "light" : "dark");
  };

  const handleSidebarToggle = () => {
    if (typeof window !== "undefined" && window.matchMedia("(min-width: 1024px)").matches) {
      setSidebarCollapsed((prev) => !prev);
      return;
    }

    setMobileSidebarOpen((prev) => !prev);
  };

  const toggleMenu = (menuName) => {
    setLangOpen(false);
    setActiveMenu((prev) => (prev === menuName ? null : menuName));
  };

  const handleSellerNotificationClick = async (notification) => {
    const notificationId = Number(notification?.id || 0);
    const nextRoute = resolveSellerNotificationRoute(notification, sellerRoutes);

    if (notificationId > 0 && !notification?.isRead) {
      try {
        await markSellerNotificationReadMutation.mutateAsync(notificationId);
      } catch {
        // keep navigation usable even if mark-read fails
      }
    }

    setActiveMenu(null);
    if (nextRoute) {
      navigate(nextRoute);
    }
  };

  const handleMarkAllSellerNotificationsRead = async () => {
    queryClient.setQueryData(
      ["seller", "notifications", canonicalStoreId, "count"],
      { count: 0 }
    );
    try {
      await markAllSellerNotificationsReadMutation.mutateAsync();
    } catch {
      // keep dropdown stable; unread count will refresh on next poll
    }
  };

  const handleShowAllSellerNotifications = () => {
    if (activeMenu === "notify") {
      if (Number(sellerNotificationCountQuery.data?.count || 0) > 0) {
        void handleMarkAllSellerNotificationsRead();
      }
      setActiveMenu(null);
    }
    navigate(sellerRoutes.notifications());
  };

  return (
    <div
      className={`layout flex ${sellerShellPageClass} ${
        isDark ? "admin-theme-dark dark" : "admin-theme-light"
      }`}
      data-seller-theme={theme}
      data-sidebar-collapsed={sidebarCollapsed ? "true" : "false"}
    >
      {mobileSidebarOpen ? (
        <button
          type="button"
          aria-label="Close seller navigation"
          className="fixed inset-0 z-40 bg-slate-950/35 backdrop-blur-[1px] lg:hidden"
          onClick={() => setMobileSidebarOpen(false)}
        />
      ) : null}
      <SellerSidebar
        storeSlug={canonicalStoreSlug}
        sellerContext={sellerContext}
        collapsed={sidebarCollapsed && !mobileSidebarOpen}
        mobileOpen={mobileSidebarOpen}
        isDark={isDark}
        isId={isId}
        onNavigate={() => setMobileSidebarOpen(false)}
        onLogout={handleSellerLogout}
      />

      <div
        className={`layout__content relative flex min-w-0 flex-1 flex-col overflow-x-hidden ${
          isDark ? "bg-slate-950" : "bg-transparent"
        }`}
      >
        <header className="navbar">
          <div className="navbar__left">
            <button
              className={`navbar__menu ${sidebarCollapsed || mobileSidebarOpen ? "is-active" : ""}`}
              aria-label={
                mobileSidebarOpen
                  ? isId
                    ? "Tutup navigasi penjual"
                    : "Close seller navigation"
                  : isId
                    ? "Buka navigasi penjual"
                    : "Open seller navigation"
              }
              aria-expanded={mobileSidebarOpen || !sidebarCollapsed}
              aria-pressed={sidebarCollapsed}
              title={
                isId
                  ? sidebarCollapsed
                    ? "Buka bilah samping"
                    : "Ciutkan bilah samping"
                  : sidebarCollapsed
                    ? "Expand sidebar"
                    : "Collapse sidebar"
              }
              type="button"
              onClick={handleSidebarToggle}
            >
              <Menu className="navbar__menu-icon" />
            </button>
            <div className="navbar__search-shell" role="search" aria-label="Seller search">
              <Search size={16} className="navbar__search-icon" />
              <input
                type="search"
                value=""
                readOnly
                tabIndex={-1}
                aria-label="Seller search placeholder"
                placeholder={isId ? `Cari di dalam ${pageMeta.title.toLowerCase()}...` : `Search inside ${pageMeta.title.toLowerCase()}...`}
                className="navbar__search-input"
              />
            </div>
          </div>
          <div className="navbar__actions">
            <div className="navbar__cluster">
              <div className="navbar__lang-wrap" ref={langDropdownRef}>
                <button
                  className={`navbar__lang ${langOpen ? "is-open" : ""}`}
                  type="button"
                  onClick={() => {
                    setActiveMenu(null);
                    setLangOpen((prev) => !prev);
                  }}
                  aria-haspopup="menu"
                  aria-expanded={langOpen}
                >
                  <span className="navbar__lang-text">{chipText}</span>
                  <ChevronDown className="navbar__lang-caret" />
                </button>
                {langOpen ? (
                  <div className="navbar__lang-menu" role="menu">
                    {languagesQuery.isLoading ? (
                      <p className="navbar__lang-empty">Loading languages...</p>
                    ) : publishedLanguages.length === 0 ? (
                      <p className="navbar__lang-empty">No published languages.</p>
                    ) : (
                      publishedLanguages.map((language) => {
                        const isSelected = selectedLanguage?.isoCode === language.isoCode;
                        const languageLabel = ((language.flag || language.isoCode).toUpperCase() + ' ' + language.name).toUpperCase();
                        return (
                          <button
                            key={language.isoCode}
                            type="button"
                            role="menuitem"
                            className={`navbar__lang-item ${isSelected ? "is-selected" : ""}`}
                            onClick={() => handleLanguageSelect({ ...language, label: languageLabel })}
                          >
                            <span className="navbar__lang-item-main">
                              {languageLabel}
                            </span>
                          </button>
                        );
                      })
                    )}
                  </div>
                ) : null}
              </div>
              <ThemeToggle theme={theme} onToggle={handleToggleTheme} />
              <SellerNotificationsMenu
                open={activeMenu === "notify"}
                onToggle={() => toggleMenu("notify")}
                containerRef={notifyDropdownRef}
                unreadCount={Number(sellerNotificationCountQuery.data?.count || 0)}
                items={sellerNotificationsQuery.data?.items || []}
                isLoading={sellerNotificationsQuery.isLoading}
                isDark={isDark}
                isId={isId}
                onItemClick={handleSellerNotificationClick}
                onMarkAllRead={handleMarkAllSellerNotificationsRead}
                isMarkingAllRead={markAllSellerNotificationsReadMutation.isPending}
                onShowAll={handleShowAllSellerNotifications}
              />
              <SellerProfileMenu
                open={activeMenu === "profile"}
                onToggle={() => toggleMenu("profile")}
                onClose={() => setActiveMenu(null)}
                containerRef={profileDropdownRef}
                sellerContext={sellerContext}
                sellerRoutes={sellerRoutes}
                isId={isId}
                onLogout={handleSellerLogout}
              />
            </div>
          </div>
        </header>

        <main className="w-full overflow-x-hidden px-4 py-4 sm:px-5 sm:py-4">
          <div className="mx-auto w-full max-w-[1300px] space-y-4">
            <Outlet key={pathname} context={contextValue} />
          </div>
        </main>
      </div>
    </div>
  );
}
