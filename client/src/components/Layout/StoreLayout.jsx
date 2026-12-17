import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Home, Menu, ShoppingCart, UserRound, Bell, Store } from "lucide-react";
import { Link, Outlet, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import StoreHeaderKacha from "../kachabazar-demo/StoreHeaderKacha.jsx";
import FloatingCartWidget from "../kachabazar-demo/FloatingCartWidget.jsx";
import StoreFooterKacha from "../kachabazar-demo/StoreFooterKacha.jsx";
import ShopCompactFooter2026 from "../../pages/store/shop2026/ShopCompactFooter2026.jsx";
import { StoreCartDrawer } from "../store/StoreCartDrawer2026.jsx";
import { useCart } from "../../hooks/useCart.ts";
import MobileMenuDrawer from "./MobileMenuDrawer.jsx";
import {
  getStoreCustomization,
  getStoreSettings,
} from "../../api/public/storeCustomizationPublic.ts";
import {
  CANONICAL_CLIENT_LOGO_URL,
  getCachedClientLogoUrl,
  getCachedStoreSettings,
  setCachedStoreSettings,
  setCachedStoreBranding,
} from "../../lib/branding.js";

const DEFAULT_PUBLIC_STORE_SETTINGS = {
  payments: {
    gatewayRoutingMode: "SINGLE_PRIMARY",
    primaryGateway: "DUITKU",
    cashOnDeliveryEnabled: false,
    manualTransferEnabled: false,
    stripeEnabled: false,
    razorPayEnabled: false,
    duitkuEnabled: false,
    ipaymuEnabled: false,
    ipaymuCheckoutMode: "channel_select",
    platformDirectEnabled: false,
    platformDirectUniqueCodeEnabled: true,
    platformDirectChannels: [],
    stripeKey: "",
    razorPayKeyId: "",
    methods: [],
  },
  socialLogin: {
    googleEnabled: false,
    githubEnabled: false,
    facebookEnabled: false,
    googleClientId: "",
    githubId: "",
    facebookId: "",
  },
  analytics: {
    googleAnalyticsEnabled: false,
    googleAnalyticKey: "",
  },
  chat: {
    tawkEnabled: false,
    tawkPropertyId: "",
    tawkWidgetId: "",
  },
  branding: {
    clientLogoUrl: getCachedClientLogoUrl(),
    adminLogoUrl: "",
    sellerLogoUrl: "",
    workspaceBrandName: "TP PRENEURS",
  },
};

const isPlainObject = (value) =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value);

const toText = (value, fallback = "") => {
  const normalized = String(value ?? "").trim();
  return normalized || fallback;
};

const toBool = (value, fallback = false) => {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value !== 0;
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    if (["true", "1", "yes", "on"].includes(normalized)) return true;
    if (["false", "0", "no", "off"].includes(normalized)) return false;
  }
  return fallback;
};

const normalizePublicStoreSettings = (raw) => {
  const source = isPlainObject(raw) ? raw : {};
  const payments = isPlainObject(source.payments) ? source.payments : {};
  const socialLogin = isPlainObject(source.socialLogin) ? source.socialLogin : {};
  const analytics = isPlainObject(source.analytics) ? source.analytics : {};
  const chat = isPlainObject(source.chat) ? source.chat : {};
  const branding = isPlainObject(source.branding) ? source.branding : {};

  return {
    payments: {
      gatewayRoutingMode: toText(
        payments.gatewayRoutingMode,
        DEFAULT_PUBLIC_STORE_SETTINGS.payments.gatewayRoutingMode
      ).toUpperCase(),
      primaryGateway: toText(
        payments.primaryGateway,
        DEFAULT_PUBLIC_STORE_SETTINGS.payments.primaryGateway
      ).toUpperCase(),
      cashOnDeliveryEnabled: toBool(
        payments.cashOnDeliveryEnabled,
        DEFAULT_PUBLIC_STORE_SETTINGS.payments.cashOnDeliveryEnabled
      ),
      manualTransferEnabled: toBool(
        payments.manualTransferEnabled,
        DEFAULT_PUBLIC_STORE_SETTINGS.payments.manualTransferEnabled
      ),
      stripeEnabled: toBool(
        payments.stripeEnabled,
        DEFAULT_PUBLIC_STORE_SETTINGS.payments.stripeEnabled
      ),
      razorPayEnabled: toBool(
        payments.razorPayEnabled,
        DEFAULT_PUBLIC_STORE_SETTINGS.payments.razorPayEnabled
      ),
      duitkuEnabled: toBool(
        payments.duitkuEnabled,
        DEFAULT_PUBLIC_STORE_SETTINGS.payments.duitkuEnabled
      ),
      ipaymuEnabled: toBool(
        payments.ipaymuEnabled,
        DEFAULT_PUBLIC_STORE_SETTINGS.payments.ipaymuEnabled
      ),
      ipaymuCheckoutMode:
        toText(payments.ipaymuCheckoutMode, "channel_select").toLowerCase() === "hosted_redirect"
          ? "hosted_redirect"
          : "channel_select",
      platformDirectEnabled: toBool(
        payments.platformDirectEnabled,
        DEFAULT_PUBLIC_STORE_SETTINGS.payments.platformDirectEnabled
      ),
      platformDirectUniqueCodeEnabled: toBool(
        payments.platformDirectUniqueCodeEnabled,
        DEFAULT_PUBLIC_STORE_SETTINGS.payments.platformDirectUniqueCodeEnabled
      ),
      platformDirectChannels: Array.isArray(payments.platformDirectChannels)
        ? payments.platformDirectChannels
            .filter((channel) => isPlainObject(channel))
            .map((channel) => ({
              ...channel,
              id: toText(channel.id, ""),
              type: toText(channel.type, "").toUpperCase(),
              code: toText(channel.code, ""),
              label: toText(channel.label, ""),
            }))
            .filter((channel) => channel.id && channel.label)
        : [],
      stripeKey: toText(payments.stripeKey, ""),
      razorPayKeyId: toText(payments.razorPayKeyId, ""),
      methods: Array.isArray(payments.methods)
        ? payments.methods
            .map((method) => ({
              code: toText(method?.code, "").toUpperCase(),
              label: toText(method?.label, ""),
              description: toText(method?.description, ""),
            }))
            .filter((method) => method.code && method.label)
        : [
            ...(toBool(
              payments.cashOnDeliveryEnabled,
              DEFAULT_PUBLIC_STORE_SETTINGS.payments.cashOnDeliveryEnabled
            )
              ? [
                  {
                    code: "COD",
                    label: "Cash on Delivery",
                    description: "Pay when your order arrives.",
                  },
                ]
              : []),
          ],
    },
    socialLogin: {
      googleEnabled: toBool(
        socialLogin.googleEnabled,
        DEFAULT_PUBLIC_STORE_SETTINGS.socialLogin.googleEnabled
      ),
      githubEnabled: toBool(
        socialLogin.githubEnabled,
        DEFAULT_PUBLIC_STORE_SETTINGS.socialLogin.githubEnabled
      ),
      facebookEnabled: toBool(
        socialLogin.facebookEnabled,
        DEFAULT_PUBLIC_STORE_SETTINGS.socialLogin.facebookEnabled
      ),
      googleClientId: toText(socialLogin.googleClientId, ""),
      githubId: toText(socialLogin.githubId, ""),
      facebookId: toText(socialLogin.facebookId, ""),
    },
    analytics: {
      googleAnalyticsEnabled: toBool(
        analytics.googleAnalyticsEnabled,
        DEFAULT_PUBLIC_STORE_SETTINGS.analytics.googleAnalyticsEnabled
      ),
      googleAnalyticKey: toText(analytics.googleAnalyticKey, ""),
    },
    chat: {
      tawkEnabled: toBool(chat.tawkEnabled, DEFAULT_PUBLIC_STORE_SETTINGS.chat.tawkEnabled),
      tawkPropertyId: toText(chat.tawkPropertyId, ""),
      tawkWidgetId: toText(chat.tawkWidgetId, ""),
    },
    branding: {
      clientLogoUrl: toText(
        branding.clientLogoUrl,
        DEFAULT_PUBLIC_STORE_SETTINGS.branding.clientLogoUrl
      ),
      adminLogoUrl: toText(
        branding.adminLogoUrl,
        DEFAULT_PUBLIC_STORE_SETTINGS.branding.adminLogoUrl
      ),
      sellerLogoUrl: toText(
        branding.sellerLogoUrl,
        DEFAULT_PUBLIC_STORE_SETTINGS.branding.sellerLogoUrl
      ),
      workspaceBrandName: toText(
        branding.workspaceBrandName,
        DEFAULT_PUBLIC_STORE_SETTINGS.branding.workspaceBrandName
      ),
    },
  };
};

const isScriptInjectionBlocked = () =>
  import.meta.env.MODE === "test" ||
  (typeof window !== "undefined" && Boolean(window.__QA_MVF__));

export default function StoreLayout() {
  const location = useLocation();
  const isCheckoutRoute = location.pathname.startsWith("/checkout");
  const isOrderDetailRoute = /^\/user\/my-orders\/[^/]+(?:\/payment)?$/.test(
    location.pathname
  );
  const showMobileBottomNav = !isCheckoutRoute && !isOrderDetailRoute;
  const isShopRoute =
    location.pathname === "/shop" ||
    location.pathname === "/search" ||
    location.pathname === "/categories";
  const { count: totalQty } = useCart();
  const isHomeActive = location.pathname === "/";
  const isCartRoute = location.pathname.startsWith("/cart");
  const isCartActive = isCartRoute;
  const isShopNavActive = location.pathname === "/shop" || location.pathname === "/search" || location.pathname.startsWith("/product/");
  const isNotificationsActive = location.pathname === "/user/notifications";
  const isProfileActive =
    location.pathname.startsWith("/user") ||
    location.pathname.startsWith("/account") ||
    location.pathname.startsWith("/my-account");
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isCartDrawerOpen, setIsCartDrawerOpen] = useState(false);
  const storeSettingsQuery = useQuery({
    queryKey: ["store-settings", "public"],
    queryFn: getStoreSettings,
    staleTime: 10_000,
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
    retry: 1,
    placeholderData: () => getCachedStoreSettings(),
  });
  const { i18n } = useTranslation();
  const isIndo = i18n.language === "id" || i18n.language === "id-ID" || i18n.language?.startsWith("id") || (typeof window !== "undefined" && localStorage.getItem("store_language") === "Indonesia");
  const currentLang = isIndo ? "id" : "en";

  const homeCustomizationQuery = useQuery({
    queryKey: ["store-customization", "store-layout", currentLang],
    queryFn: () => getStoreCustomization({ lang: currentLang, include: "home" }),
    staleTime: 60_000,
    retry: 1,
    refetchOnWindowFocus: false,
    initialData: () => {
      if (typeof window === "undefined") return undefined;
      try {
        const raw = window.localStorage.getItem(`tp_home_customization_store_layout_${currentLang}`);
        return raw ? JSON.parse(raw) : undefined;
      } catch {
        return undefined;
      }
    },
  });

  useEffect(() => {
    if (storeSettingsQuery.data && !storeSettingsQuery.isPlaceholderData) {
      setCachedStoreSettings(storeSettingsQuery.data);
      const liveBranding = storeSettingsQuery.data?.data?.storeSettings?.branding;
      if (liveBranding) {
        setCachedStoreBranding(liveBranding);
      }
    }
  }, [storeSettingsQuery.data, storeSettingsQuery.isPlaceholderData]);

  useEffect(() => {
    if (homeCustomizationQuery.data && typeof window !== "undefined") {
      try {
        window.localStorage.setItem(
          `tp_home_customization_store_layout_${currentLang}`,
          JSON.stringify(homeCustomizationQuery.data)
        );
      } catch {}
    }
  }, [homeCustomizationQuery.data, currentLang]);
  const storeSettings = normalizePublicStoreSettings(
    storeSettingsQuery.data?.data?.storeSettings
  );
  const footerConfig = homeCustomizationQuery.data?.customization?.home?.footer;

  useEffect(() => {
    setIsMenuOpen(false);
    setIsCartDrawerOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    const onOpenDrawer = () => setIsCartDrawerOpen(true);
    window.addEventListener("cart-drawer:open", onOpenDrawer);
    return () => window.removeEventListener("cart-drawer:open", onOpenDrawer);
  }, []);

  useEffect(() => {
    if (!isCartDrawerOpen || isCartRoute) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        setIsCartDrawerOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [isCartDrawerOpen, isCartRoute]);

  useEffect(() => {
    if (isScriptInjectionBlocked()) return;
    const key = toText(storeSettings.analytics.googleAnalyticKey, "");
    const enabled = Boolean(storeSettings.analytics.googleAnalyticsEnabled && key);
    const scriptId = "store-ga-script";
    const inlineId = "store-ga-inline";

    const existingScript = document.getElementById(scriptId);
    const existingInline = document.getElementById(inlineId);
    if (!enabled) {
      existingScript?.remove();
      existingInline?.remove();
      return;
    }

    if (existingScript?.getAttribute("data-ga-key") !== key) {
      existingScript?.remove();
      const script = document.createElement("script");
      script.id = scriptId;
      script.async = true;
      script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(key)}`;
      script.setAttribute("data-ga-key", key);
      document.head.appendChild(script);
    }

    if (existingInline?.getAttribute("data-ga-key") !== key) {
      existingInline?.remove();
      const inline = document.createElement("script");
      inline.id = inlineId;
      inline.setAttribute("data-ga-key", key);
      inline.text = `window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', '${key}');`;
      document.head.appendChild(inline);
    }
  }, [
    storeSettings.analytics.googleAnalyticsEnabled,
    storeSettings.analytics.googleAnalyticKey,
  ]);

  useEffect(() => {
    if (isScriptInjectionBlocked()) return;
    const propertyId = toText(storeSettings.chat.tawkPropertyId, "");
    const widgetId = toText(storeSettings.chat.tawkWidgetId, "");
    const enabled =
      Boolean(storeSettings.chat.tawkEnabled) && Boolean(propertyId) && Boolean(widgetId);
    const scriptId = "store-tawk-script";
    const existing = document.getElementById(scriptId);

    if (!enabled) {
      existing?.remove();
      return;
    }

    const source = `https://embed.tawk.to/${propertyId}/${widgetId}`;
    if (existing?.getAttribute("data-src") === source) return;
    existing?.remove();

    const script = document.createElement("script");
    script.id = scriptId;
    script.async = true;
    script.src = source;
    script.setAttribute("data-src", source);
    script.charset = "UTF-8";
    script.setAttribute("crossorigin", "*");
    document.body.appendChild(script);
  }, [storeSettings.chat.tawkEnabled, storeSettings.chat.tawkPropertyId, storeSettings.chat.tawkWidgetId]);

  const openCartDrawer = () => {
    setIsCartDrawerOpen(true);
  };

  const closeCartDrawer = () => {
    setIsCartDrawerOpen(false);
  };

  const showFloatingCartWidget = !isCheckoutRoute && !isCartRoute;

  return (
    <div className="storefront-shell min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <StoreHeaderKacha
        onCartClick={openCartDrawer}
        brandingLogoUrl={storeSettings.branding.clientLogoUrl}
        storeSettings={storeSettings}
      />
      <main className={isShopRoute ? "w-full pb-28 sm:pb-8" : "mx-auto w-full max-w-7xl px-4 sm:px-5 lg:px-6 py-6 pb-28 sm:pb-8"}>
        <Outlet context={{ storeSettings, footerConfig }} />
      </main>
      {!isCheckoutRoute ? (
        <StoreFooterKacha
          footerConfig={footerConfig}
          brandingLogoUrl={storeSettings.branding.clientLogoUrl}
          brandingName={storeSettings.branding.workspaceBrandName}
        />
      ) : null}
      {showFloatingCartWidget ? (
        <FloatingCartWidget />
      ) : null}
      {showMobileBottomNav ? (
        <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--tp-primary)]/70 bg-[var(--tp-primary)] px-2 pt-1 pb-[max(0.45rem,env(safe-area-inset-bottom,0.45rem))] text-white shadow-[0_-8px_24px_rgba(3,76,133,0.4)] sm:hidden">
          <div className="mx-auto grid max-w-7xl grid-cols-4 gap-1">
            <Link
              to="/"
              className="flex flex-col items-center justify-center py-0.5 text-[11px] tracking-[0.01em] text-white transition-colors min-w-0"
            >
              <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full mb-0.5 transition-colors ${isHomeActive ? "bg-[var(--tp-accent)]" : "bg-transparent"}`}>
                <Home className="h-[18px] w-[18px]" />
              </div>
              <span className={`text-[10px] w-full text-center truncate leading-tight ${isHomeActive ? "font-bold" : "font-medium"}`}>
                {isIndo ? "Beranda" : "Home"}
              </span>
            </Link>
            <Link
              to="/shop"
              className="flex flex-col items-center justify-center py-0.5 text-[11px] tracking-[0.01em] text-white transition-colors min-w-0"
            >
              <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full mb-0.5 transition-colors ${isShopNavActive ? "bg-[var(--tp-accent)]" : "bg-transparent"}`}>
                <Store className="h-[18px] w-[18px]" />
              </div>
              <span className={`text-[10px] w-full text-center truncate leading-tight ${isShopNavActive ? "font-bold" : "font-medium"}`}>
                {isIndo ? "Belanja" : "Shop"}
              </span>
            </Link>
            <Link
              to="/user/notifications"
              className="relative flex flex-col items-center justify-center py-0.5 text-[11px] tracking-[0.01em] text-white transition-colors min-w-0"
            >
              <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full mb-0.5 transition-colors ${isNotificationsActive ? "bg-[var(--tp-accent)]" : "bg-transparent"}`}>
                <Bell className="h-[18px] w-[18px]" />
              </div>
              <span className={`text-[10px] w-full text-center truncate leading-tight ${isNotificationsActive ? "font-bold" : "font-medium"}`}>
                {isIndo ? "Notifikasi" : "Notifications"}
              </span>
            </Link>
            <Link
              to="/user/my-account"
              className="flex flex-col items-center justify-center py-0.5 text-[11px] tracking-[0.01em] text-white transition-colors min-w-0"
            >
              <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full mb-0.5 transition-colors ${isProfileActive ? "bg-[var(--tp-accent)]" : "bg-transparent"}`}>
                <UserRound className="h-[18px] w-[18px]" />
              </div>
              <span className={`text-[10px] w-full text-center truncate leading-tight ${isProfileActive ? "font-bold" : "font-medium"}`}>
                {isIndo ? "Akun" : "Profile"}
              </span>
            </Link>
          </div>
        </nav>
      ) : null}
      <MobileMenuDrawer isOpen={isMenuOpen} onClose={() => setIsMenuOpen(false)} />
      {!isCartRoute ? (
        <StoreCartDrawer
          isOpen={isCartDrawerOpen}
          onClose={closeCartDrawer}
          showBackdrop
        />
      ) : null}
    </div>
  );
}
