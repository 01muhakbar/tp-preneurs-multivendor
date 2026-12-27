import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "react-hot-toast";
import {
  ArrowRight,
  BarChart3,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  Moon,
  ShieldCheck,
  Sun,
  UsersRound,
} from "lucide-react";
import { useAdminAuth } from "../../auth/authDomainHooks.js";
import { clearPendingAuthNotice, readPendingAuthNotice } from "../../auth/authSessionNotice.js";
import AuthNotice from "../../components/auth/AuthNotice.jsx";
import ActivePortalSessionCard from "../../components/auth/ActivePortalSessionCard.jsx";
import useStoreBranding from "../../hooks/useStoreBranding.js";
import { getWorkspaceLogoUrl } from "../../lib/branding.js";
import { useTheme } from "../../theme/ThemeProvider.jsx";
import { useTranslation } from "react-i18next";
import { buildCooldownButtonLabel } from "../../utils/authUi.js";
import "./admin-login-2026.css";

const REMEMBERED_ADMIN_EMAIL_KEY = "adminLoginRememberedEmail";
const ADMIN_LOGIN_BRAND_NAME = "TP Preneurs";
const ADMIN_LOGIN_WORKSPACE_LABEL = "Admin Workspace";

const readRememberedEmail = () => {
  try {
    return localStorage.getItem(REMEMBERED_ADMIN_EMAIL_KEY) || "";
  } catch {
    return "";
  }
};

const persistRememberedEmail = (rememberEmail, email) => {
  try {
    if (rememberEmail) {
      localStorage.setItem(REMEMBERED_ADMIN_EMAIL_KEY, email);
    } else {
      localStorage.removeItem(REMEMBERED_ADMIN_EMAIL_KEY);
    }
  } catch {
    // Ignore storage failures in private or locked-down browser contexts.
  }
};

const isValidEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

const getRedirectPath = (from) => {
  const fallback = "/admin/dashboard";
  const rawPath =
    typeof from === "string"
      ? from
      : [from?.pathname, from?.search, from?.hash].filter(Boolean).join("");
  if (!rawPath || !rawPath.startsWith("/admin")) return fallback;
  if (
    rawPath.startsWith("/admin/login") ||
    rawPath.startsWith("/admin/create-account") ||
    rawPath.startsWith("/admin/forgot-password") ||
    rawPath.startsWith("/admin/reset-password") ||
    rawPath.startsWith("/admin/verify-account") ||
    rawPath.startsWith("/admin/resend-verification")
  ) {
    return fallback;
  }
  return rawPath;
};

const mapLoginError = (error, t, isIndo = false, cooldown = 0) => {
  const status = Number(error?.status || error?.response?.status || 0);
  const code = error?.code || error?.response?.data?.code || "";
  const message = error?.response?.data?.message || error?.message || "";
  if (status === 429 || code === "RATE_LIMIT_EXCEEDED" || code === "TOO_MANY_REQUESTS") {
    const wait = cooldown || Number(error?.retryAfterSeconds || 0) || 60;
    return isIndo
      ? `Terlalu banyak percobaan masuk gagal. Silakan tunggu ${wait} detik sebelum mencoba lagi.`
      : `Too many failed login attempts. Please wait ${wait} seconds before trying again.`;
  }
  if (code === "VERIFICATION_REQUIRED") {
    return t("login.Please verify your email before accessing Admin Workspace.");
  }
  if (code === "APPROVAL_REQUIRED") {
    return t("login.Your staff account is verified and waiting for approval.");
  }
  if (code === "ACCOUNT_INACTIVE") {
    return t("login.This account is inactive. Contact Admin Workspace to restore sign-in access.");
  }
  return message || t("login.Login failed. Check your email and password.");
};

function AdminLoginBrand({ logoSrc, brandName = ADMIN_LOGIN_BRAND_NAME, className = "" }) {
  return (
    <div
      className={`admin-login-2026__brand ${className}`.trim()}
      aria-label={`${brandName} ${ADMIN_LOGIN_WORKSPACE_LABEL}`}
    >
      <span className="admin-login-2026__brand-mark">
        <img src={logoSrc} alt="" className="admin-login-2026__brand-image" />
      </span>
      <span className="admin-login-2026__brand-copy">
        <strong>{brandName}</strong>
        <small>{ADMIN_LOGIN_WORKSPACE_LABEL}</small>
      </span>
    </div>
  );
}

export default function AdminLoginPage() {
  const {
    user: adminUser,
    isAuthenticated,
    isAdminRole,
    isLoading: isAdminAuthLoading,
    login,
    logout,
  } = useAdminAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const { branding } = useStoreBranding();
  const { resolvedTheme, setTheme } = useTheme();
  const { i18n, t } = useTranslation("admin");

  const isIndo = String(i18n.language || "").toLowerCase().startsWith("id");
  const isDark = resolvedTheme === "dark";
  const noticeRef = useRef(null);
  const errorRef = useRef(null);
  const emailInputRef = useRef(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberEmail, setRememberEmail] = useState(true);
  const [authNotice, setAuthNotice] = useState("");
  const [clientError, setClientError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);
  const [isSwitchingAccount, setIsSwitchingAccount] = useState(false);

  const redirectPath = useMemo(() => getRedirectPath(location.state?.from), [location.state?.from]);
  const hasActiveAdminSession = !isAdminAuthLoading && isAuthenticated && isAdminRole && Boolean(adminUser);

  useEffect(() => {
    if (cooldownSeconds <= 0) return undefined;
    const timer = window.setTimeout(() => {
      setCooldownSeconds((value) => Math.max(0, value - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [cooldownSeconds]);

  const mutation = useMutation({
    mutationFn: async () => {
      const normalizedEmail = email.trim();
      const result = await login(normalizedEmail, password, { remember: rememberEmail });
      if (!result?.ok) {
        const nextError = new Error(result?.message || t("login.Login failed."));
        nextError.code = result?.code || "";
        nextError.status = result?.status || null;
        nextError.retryAfterSeconds = Number(result?.data?.retryAfterSeconds || 0) || 0;
        throw nextError;
      }
      return result;
    },
    onSuccess: async () => {
      const normalizedEmail = email.trim();
      persistRememberedEmail(rememberEmail, normalizedEmail);
      toast.success(t("login.Login success."), {
        id: "admin-login-success",
      });
      await queryClient.invalidateQueries({ queryKey: ["admin", "me"], exact: true });
      navigate(redirectPath, { replace: true });
    },
    onError: (err) => {
      const wait = Number(err?.retryAfterSeconds || 0);
      if (err?.status === 429 && wait > 0) {
        setCooldownSeconds(wait);
      }
    },
  });

  const handleSwitchAdminAccount = async () => {
    setIsSwitchingAccount(true);
    setClientError("");
    mutation.reset();
    try {
      await logout("admin");
      setPassword("");
      setAuthNotice(
        isIndo
          ? "Anda telah keluar dari sesi Admin sebelumnya. Silakan masuk dengan akun Admin lain."
          : "Signed out of your previous Admin session. You can now sign in with another Admin account."
      );
      window.setTimeout(() => {
        emailInputRef.current?.focus();
      }, 60);
    } finally {
      setIsSwitchingAccount(false);
    }
  };

  useEffect(() => {
    const rememberedEmail = readRememberedEmail();
    if (rememberedEmail) {
      setEmail(rememberedEmail);
      setRememberEmail(true);
    }
  }, []);

  useEffect(() => {
    const nextNotice = String(location.state?.authNotice || readPendingAuthNotice() || "").trim();
    if (nextNotice) {
      setAuthNotice(nextNotice);
      clearPendingAuthNotice();
    }
  }, [location.state]);

  useEffect(() => {
    if (authNotice && noticeRef.current) {
      noticeRef.current.focus();
    }
  }, [authNotice]);

  useEffect(() => {
    if ((clientError || mutation.isError) && errorRef.current) {
      errorRef.current.focus();
    }
  }, [clientError, mutation.isError]);

  const handleSubmit = (event) => {
    event.preventDefault();
    const normalizedEmail = email.trim();
    setClientError("");

    if (!normalizedEmail) {
      setClientError(t("login.Email is required."));
      emailInputRef.current?.focus();
      return;
    }
    if (!isValidEmail(normalizedEmail)) {
      setClientError(t("login.Enter a valid email address."));
      emailInputRef.current?.focus();
      return;
    }
    if (!password) {
      setClientError(t("login.Password is required."));
      return;
    }

    mutation.mutate();
  };

  const handleEmailChange = (event) => {
    setEmail(event.target.value);
    if (clientError) setClientError("");
    if (mutation.isError) mutation.reset();
  };

  const handlePasswordChange = (event) => {
    setPassword(event.target.value);
    if (clientError) setClientError("");
    if (mutation.isError) mutation.reset();
  };

  const errorMessage =
    clientError || (mutation.isError ? mapLoginError(mutation.error, t, isIndo, cooldownSeconds) : "");
  const errorCode = mutation.error?.code || "";
  const adminLogoSrc = getWorkspaceLogoUrl("admin", branding?.adminLogoUrl);
  const brandDisplayName = String(branding?.workspaceBrandName || ADMIN_LOGIN_BRAND_NAME).trim();
  const passwordToggleLabel = showPassword
    ? isIndo
      ? "Sembunyikan kata sandi"
      : "Hide password"
    : isIndo
      ? "Tampilkan kata sandi"
      : "Show password";

  return (
    <main className={`admin-login-2026 ${isDark ? "admin-login-2026--dark" : ""}`}>
      <div className="admin-login-topbar">
        <button
          type="button"
          className="admin-login-icon-btn"
          onClick={() => setTheme(isDark ? "light" : "dark")}
          aria-label={isIndo ? "Ubah tema tampilan" : "Toggle theme"}
        >
          {isDark ? <Moon size={16} /> : <Sun size={16} />}
        </button>
        <select
          className="admin-login-lang-select"
          value={i18n.language?.startsWith("id") ? "id" : "en"}
          onChange={(e) => i18n.changeLanguage(e.target.value)}
          aria-label={isIndo ? "Pilih bahasa" : "Select language"}
        >
          <option value="en">English</option>
          <option value="id">Indonesia</option>
        </select>
      </div>

      <section className="admin-login-2026__shell" aria-label="Admin login">
        <aside className="admin-login-2026__hero" aria-label="TP Preneurs admin workspace">
          <AdminLoginBrand logoSrc={adminLogoSrc} brandName={brandDisplayName} />

          <div className="admin-login-2026__hero-copy">
            <h1>{t("login.Welcome back, Admin")}</h1>
            <p>{t("login.Secure access to your workspace.")}</p>
            <span aria-hidden="true" />
          </div>

          <div className="admin-login-2026__stage" aria-hidden="true">
            <div className="admin-login-2026__dashboard admin-login-2026__dashboard--left">
              <span>{t("login.Overview")}</span>
              <div className="admin-login-2026__chart-line" />
              <div className="admin-login-2026__donut">RBAC</div>
            </div>
            <div className="admin-login-2026__shield">
              <ShieldCheck />
              <LockKeyhole />
            </div>
            <div className="admin-login-2026__dashboard admin-login-2026__dashboard--right">
              <span>{isIndo ? "Akses" : "Access"}</span>
              <strong>{isIndo ? "Terkontrol" : "Scoped"}</strong>
              <small>{isIndo ? "Sesi HttpOnly Terisolasi" : "Isolated HttpOnly Session"}</small>
              <em>TLS</em>
            </div>
            <div className="admin-login-2026__bulb">
              <div className="admin-login-2026__bulb-rays">
                <span />
                <span />
                <span />
              </div>
              <div className="admin-login-2026__bulb-glass">
                <span />
              </div>
              <div className="admin-login-2026__bulb-base" />
            </div>
            <div className="admin-login-2026__plant" />
          </div>

          <div className="admin-login-2026__features" aria-label="Admin capabilities">
            <div className="admin-login-2026__feature">
              <ShieldCheck aria-hidden="true" />
              <div>
                <strong>{t("login.Secure & Protected")}</strong>
                <span>{t("login.Enterprise-grade security")}</span>
              </div>
            </div>
            <div className="admin-login-2026__feature">
              <BarChart3 aria-hidden="true" />
              <div>
                <strong>{t("login.Real-time Insights")}</strong>
                <span>{t("login.Monitor performance live")}</span>
              </div>
            </div>
            <div className="admin-login-2026__feature">
              <UsersRound aria-hidden="true" />
              <div>
                <strong>{t("login.Team Management")}</strong>
                <span>{t("login.Manage users and roles")}</span>
              </div>
            </div>
          </div>

          <p className="admin-login-2026__copyright">&copy; 2026 {brandDisplayName}. {t("login.All rights reserved.")}</p>
        </aside>

        <section className="admin-login-2026__panel" aria-labelledby="admin-login-title">
          <AdminLoginBrand
            logoSrc={adminLogoSrc}
            brandName={brandDisplayName}
            className="admin-login-2026__mobile-brand"
          />

          <div className="admin-login-2026__card">
            <p className="admin-login-2026__eyebrow">
              <ShieldCheck aria-hidden="true" />
              {t("login.Secure Access")}
            </p>
            <h2 id="admin-login-title">{t("login.Admin Login")}</h2>
            <p className="admin-login-2026__subtitle">{t("login.Sign in to access your workspace.")}</p>

            <AuthNotice
              id="admin-login-notice"
              tone="warning"
              focusRef={noticeRef}
              className="admin-login-2026__notice"
            >
              {authNotice}
            </AuthNotice>

            {hasActiveAdminSession ? (
              <ActivePortalSessionCard
                portalLabel="Admin"
                user={adminUser}
                isIndo={isIndo}
                continueLabel={isIndo ? "Lanjutkan ke Dashboard Admin" : "Continue to Admin Dashboard"}
                onContinue={() => navigate(redirectPath, { replace: true })}
                onSwitchAccount={handleSwitchAdminAccount}
                switching={isSwitchingAccount}
              />
            ) : (
              <form className="admin-login-2026__form" onSubmit={handleSubmit} noValidate>
                <div className="admin-login-2026__field">
                  <label htmlFor="admin-login-email">{t("login.Email")}</label>
                  <div className="admin-login-2026__input-wrap">
                    <Mail aria-hidden="true" />
                    <input
                      id="admin-login-email"
                      ref={emailInputRef}
                      type="email"
                      value={email}
                      onChange={handleEmailChange}
                      placeholder="admin@tppreneurs.com"
                      autoComplete="email"
                      required
                      aria-describedby={errorMessage ? "admin-login-error" : undefined}
                    />
                  </div>
                </div>

                <div className="admin-login-2026__field">
                  <div className="admin-login-2026__label-row">
                    <label htmlFor="admin-login-password">{t("login.Password")}</label>
                    <Link to="/admin/forgot-password">{t("login.Forgot password?")}</Link>
                  </div>
                  <div className="admin-login-2026__input-wrap">
                    <LockKeyhole aria-hidden="true" />
                    <input
                      id="admin-login-password"
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={handlePasswordChange}
                      placeholder="••••••••••••"
                      autoComplete="current-password"
                      required
                      aria-describedby={errorMessage ? "admin-login-error" : undefined}
                    />
                    <button
                      type="button"
                      className="admin-login-2026__password-toggle"
                      onClick={() => setShowPassword((value) => !value)}
                      aria-label={passwordToggleLabel}
                      title={passwordToggleLabel}
                      aria-pressed={showPassword}
                    >
                      {showPassword ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
                    </button>
                  </div>
                </div>

                <div className="admin-login-2026__options">
                  <label className="admin-login-2026__remember">
                    <input
                      type="checkbox"
                      checked={rememberEmail}
                      onChange={(event) => {
                        const checked = event.target.checked;
                        setRememberEmail(checked);
                        if (!checked) persistRememberedEmail(false, "");
                      }}
                    />
                    <span aria-hidden="true" />
                    {isIndo ? "Ingat saya (7 hari)" : t("login.Remember email")}
                  </label>
                </div>

                <AuthNotice
                  id="admin-login-error"
                  tone="error"
                  live="assertive"
                  focusRef={errorRef}
                  className="admin-login-2026__notice"
                >
                  {errorMessage}
                </AuthNotice>

                {errorCode === "VERIFICATION_REQUIRED" ? (
                  <p className="admin-login-2026__helper">
                    {t("login.Need another verification email?")}{" "}
                    <Link to={`/admin/resend-verification?email=${encodeURIComponent(email.trim())}`}>
                      {t("login.Resend verification")}
                    </Link>
                  </p>
                ) : null}
                {errorCode === "APPROVAL_REQUIRED" ? (
                  <p className="admin-login-2026__helper">
                    {t("login.Your account is verified. Admin Workspace approval is still pending.")}
                  </p>
                ) : null}
                {errorCode === "ACCOUNT_INACTIVE" ? (
                  <p className="admin-login-2026__helper">
                    {t("login.This account is inactive. Contact Admin Workspace if you need sign-in access restored.")}
                  </p>
                ) : null}

                <button
                  type="submit"
                  className="admin-login-2026__submit"
                  disabled={mutation.isPending || cooldownSeconds > 0}
                >
                  <span>
                    {mutation.isPending
                      ? t("login.Signing in...")
                      : buildCooldownButtonLabel(cooldownSeconds, t("login.Login"))}
                  </span>
                  <ArrowRight aria-hidden="true" />
                </button>
              </form>
            )}

            <p className="admin-login-2026__create">
              {t("login.Need a staff account?")} <Link to="/admin/create-account">{t("login.Create account")}</Link>
            </p>
          </div>
        </section>
      </section>
    </main>
  );
}
