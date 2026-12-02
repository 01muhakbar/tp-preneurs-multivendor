import {
  buildStoreSettingsContracts,
  ensureSettingsTable,
  getPersistedStoreSettings,
  resolveEffectiveMaintenanceContracts,
} from "./storeSettings.js";

export type MaintenanceScope = "client" | "seller";

export type MaintenanceScopeTranslations = {
  id?: { title?: string; message?: string };
  en?: { title?: string; message?: string };
};

export type PublicMaintenanceScopeState = {
  enabled: boolean;
  title: string;
  message: string;
  translations?: MaintenanceScopeTranslations;
  estimatedEndAt: string;
  supportContact: string;
};

export type PublicMaintenanceStatus = {
  client: PublicMaintenanceScopeState;
  seller: PublicMaintenanceScopeState;
  updatedAt: string;
};

const CACHE_TTL_MS = 2000;

let cachedAdminSettings: ReturnType<typeof buildStoreSettingsContracts>["admin"]["storeSettings"] | null =
  null;
let cacheExpiresAt = 0;
let pendingFetch: Promise<
  ReturnType<typeof buildStoreSettingsContracts>["admin"]["storeSettings"]
> | null = null;

export const invalidateMaintenanceCache = () => {
  cachedAdminSettings = null;
  cacheExpiresAt = 0;
};

export const getCachedMaintenanceAdminConfig = async () => {
  const now = Date.now();
  if (cachedAdminSettings && now < cacheExpiresAt) {
    return cachedAdminSettings;
  }
  if (!pendingFetch) {
    pendingFetch = (async () => {
      await ensureSettingsTable();
      const persisted = await getPersistedStoreSettings();
      const contracts = buildStoreSettingsContracts(persisted);
      cachedAdminSettings = contracts.admin.storeSettings;
      cacheExpiresAt = Date.now() + CACHE_TTL_MS;
      return cachedAdminSettings;
    })().finally(() => {
      pendingFetch = null;
    });
  }
  return pendingFetch;
};

export const getEffectiveMaintenanceStatus = async (
  nowMs = Date.now()
): Promise<PublicMaintenanceStatus> => {
  const storeSettings = await getCachedMaintenanceAdminConfig();
  const effective = resolveEffectiveMaintenanceContracts(storeSettings.maintenance, nowMs);
  return {
    client: {
      enabled: effective.client.effectiveEnabled,
      title: effective.client.title,
      message: effective.client.message,
      translations: effective.client.translations,
      estimatedEndAt: effective.client.estimatedEndAt,
      supportContact: effective.client.supportContact,
    },
    seller: {
      enabled: effective.seller.effectiveEnabled,
      title: effective.seller.title,
      message: effective.seller.message,
      translations: effective.seller.translations,
      estimatedEndAt: effective.seller.estimatedEndAt,
      supportContact: effective.seller.supportContact,
    },
    updatedAt: effective.updatedAt,
  };
};

const matchesPrefix = (pathname: string, prefix: string) =>
  pathname === prefix || pathname.startsWith(`${prefix}/`);

export const classifyApiMaintenanceScope = (rawUrl: string): MaintenanceScope | null => {
  const pathname = String(rawUrl || "").split("?")[0].toLowerCase();
  if (!pathname.startsWith("/api")) {
    return null;
  }

  // Always allow admin workspace, admin auth, health, maintenance status, public settings, and payment webhooks.
  if (
    matchesPrefix(pathname, "/api/admin") ||
    matchesPrefix(pathname, "/api/auth/admin") ||
    pathname === "/api/health" ||
    pathname === "/api/auth/health" ||
    pathname === "/api/maintenance/status" ||
    pathname === "/api/store/settings" ||
    pathname === "/api/languages" ||
    pathname === "/api/currencies" ||
    pathname === "/api/auth/me" ||
    pathname === "/api/auth/account/me" ||
    pathname === "/api/auth/seller/me" ||
    pathname === "/api/auth/logout" ||
    pathname === "/api/auth/seller/logout" ||
    matchesPrefix(pathname, "/api/store/stripe/webhook") ||
    matchesPrefix(pathname, "/api/store/stripe-webhook") ||
    matchesPrefix(pathname, "/api/payments/duitku")
  ) {
    return null;
  }

  // Seller portal APIs & onboarding
  if (
    matchesPrefix(pathname, "/api/seller") ||
    matchesPrefix(pathname, "/api/auth/seller") ||
    matchesPrefix(pathname, "/api/user/store-applications")
  ) {
    return "seller";
  }

  // Client / Storefront APIs & buyer auth
  if (
    matchesPrefix(pathname, "/api/store") ||
    matchesPrefix(pathname, "/api/stores") ||
    matchesPrefix(pathname, "/api/cart") ||
    matchesPrefix(pathname, "/api/checkout") ||
    matchesPrefix(pathname, "/api/orders") ||
    matchesPrefix(pathname, "/api/payments") ||
    matchesPrefix(pathname, "/api/products") ||
    matchesPrefix(pathname, "/api/categories") ||
    matchesPrefix(pathname, "/api/user") ||
    matchesPrefix(pathname, "/api/notifications") ||
    matchesPrefix(pathname, "/api/newsletter") ||
    matchesPrefix(pathname, "/api/bug-reports") ||
    pathname === "/api/upload" ||
    pathname === "/api/auth/login" ||
    matchesPrefix(pathname, "/api/auth/register") ||
    pathname === "/api/auth/forgot-password" ||
    pathname === "/api/auth/reset-password"
  ) {
    return "client";
  }

  return null;
};
