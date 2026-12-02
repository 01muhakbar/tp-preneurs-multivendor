import { useEffect, useRef, useState } from "react";
import { Link, Outlet, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { AlertTriangle } from "lucide-react";
import Sidebar from "../Layout/Sidebar.jsx";
import Navbar from "../Layout/Navbar.jsx";
import AdminSearchPalette from "../admin/AdminSearchPalette.jsx";
import ErrorBoundary from "../common/ErrorBoundary.js";
import useStoredBoolean from "../../hooks/useStoredBoolean.js";
import useMaintenanceStatus from "../../hooks/useMaintenanceStatus.ts";
import { useTheme } from "../../theme/ThemeProvider.jsx";
import "../Layout/MainLayout.css";

const ADMIN_THEME_KEY = "admin_theme";
const ADMIN_SIDEBAR_COLLAPSED_KEY = "admin_sidebar_collapsed";

const readStoredTheme = () => {
  if (typeof window === "undefined") return null;
  const value = String(window.localStorage.getItem(ADMIN_THEME_KEY) || "").trim();
  return value === "dark" || value === "light" ? value : null;
};

export default function AdminLayout() {
  const { t } = useTranslation("admin");
  const { pathname } = useLocation();
  const { resolvedTheme, setTheme: setGlobalTheme } = useTheme();
  const { clientMaintenance, sellerMaintenance } = useMaintenanceStatus();
  const initialAdminThemeRef = useRef(readStoredTheme());

  const [searchPaletteOpen, setSearchPaletteOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== "undefined" && window.matchMedia("(max-width: 760px)").matches
  );
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useStoredBoolean(
    ADMIN_SIDEBAR_COLLAPSED_KEY,
    false
  );

  // If there's a stored admin theme, apply it ONCE on mount
  useEffect(() => {
    const stored = initialAdminThemeRef.current;
    if (!stored) return;
    initialAdminThemeRef.current = null;
    if (stored !== resolvedTheme) {
      setGlobalTheme(stored);
    }
  }, [resolvedTheme, setGlobalTheme]);

  const isDark = resolvedTheme === "dark";
  const theme = resolvedTheme;

  // Keep admin theme attribute, class names and localStorage in sync
  useEffect(() => {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(ADMIN_THEME_KEY, theme);
    }
    if (typeof document !== "undefined") {
      document.documentElement.setAttribute("data-admin-theme", theme);
      document.documentElement.classList.toggle("admin-theme-dark", isDark);
      document.documentElement.classList.toggle("admin-theme-light", !isDark);
      document.documentElement.classList.toggle("dark", isDark);
    }
  }, [theme, isDark]);

  useEffect(() => {
    return () => {
      if (typeof document !== "undefined") {
        document.documentElement.removeAttribute("data-admin-theme");
        document.documentElement.classList.remove("admin-theme-dark", "admin-theme-light");
      }
    };
  }, []);

  const handleToggleTheme = () => {
    const nextTheme = isDark ? "light" : "dark";
    if (typeof window !== "undefined") {
      window.localStorage.setItem(ADMIN_THEME_KEY, nextTheme);
    }
    setGlobalTheme(nextTheme);
  };

  useEffect(() => {
    const onKeyDown = (event) => {
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "k") {
        return;
      }
      event.preventDefault();
      setSearchPaletteOpen(true);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <div
      className={`layout admin-shell ${isDark ? "admin-theme-dark dark" : "admin-theme-light"}`}
      data-admin-theme={theme}
      data-sidebar-collapsed={sidebarCollapsed ? "true" : "false"}
    >
      <Sidebar collapsed={isMobile ? false : sidebarCollapsed} mobileOpen={mobileSidebarOpen} />
      {isMobile && mobileSidebarOpen ? (
        <button
          type="button"
          className="admin-mobile-sidebar-backdrop"
          aria-label="Close navigation"
          onClick={() => setMobileSidebarOpen(false)}
        />
      ) : null}
      <div className="layout__content admin-content">
        <Navbar
          theme={theme}
          onToggleTheme={handleToggleTheme}
          isSidebarCollapsed={isMobile ? !mobileSidebarOpen : sidebarCollapsed}
          onToggleSidebar={() =>
            isMobile
              ? setMobileSidebarOpen((prev) => !prev)
              : setSidebarCollapsed((prev) => !prev)
          }
          isSearchPaletteOpen={searchPaletteOpen}
          onOpenSearchPalette={() => setSearchPaletteOpen(true)}
        />
        <main className="layout__page admin-page-shell">
          {(clientMaintenance?.enabled || sellerMaintenance?.enabled) &&
          !pathname.startsWith("/admin/store/maintenance") ? (
            <div className="mx-auto mb-4 flex w-full max-w-[1280px] flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs text-amber-900 shadow-xs dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-200">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0 text-[#fe6f05]" />
                <span>
                  <strong>{t("maintenance.banner.title")}</strong>{" "}
                  {t("maintenance.banner.body", {
                    scopes: [
                      clientMaintenance?.enabled ? t("maintenance.scopes.client.title") : "",
                      sellerMaintenance?.enabled ? t("maintenance.scopes.seller.title") : "",
                    ]
                      .filter(Boolean)
                      .join(" & "),
                  })}
                </span>
              </div>
              <Link
                to="/admin/store/maintenance"
                style={{ backgroundColor: "#fe6f05", color: "#ffffff" }}
                className="inline-flex items-center rounded-lg px-3 py-1.5 text-[11px] font-extrabold transition hover:opacity-90"
              >
                {t("maintenance.banner.cta")}
              </Link>
            </div>
          ) : null}
          <ErrorBoundary key={pathname} resetKey={pathname}>
            <Outlet />
          </ErrorBoundary>
        </main>
      </div>
      <AdminSearchPalette
        open={searchPaletteOpen}
        onClose={() => setSearchPaletteOpen(false)}
      />
    </div>
  );
}
