import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  BadgeDollarSign,
  BarChart3,
  Boxes,
  Check,
  ClipboardCheck,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  Moon,
  PackageCheck,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Store,
  Sun,
  Truck,
  UserRound,
  WalletCards,
} from "lucide-react";
import { api } from "../../../api/axios.ts";
import { sellerLogin } from "../../../api/auth.service.js";
import { useSellerAuth } from "../../../auth/authDomainHooks.js";
import ActivePortalSessionCard from "../../../components/auth/ActivePortalSessionCard.jsx";
import { useTheme } from "../../../theme/ThemeProvider.jsx";
import { useTranslation } from "react-i18next";
import useStoreBranding from "../../../hooks/useStoreBranding.js";
import { getWorkspaceLogoUrl, hasCustomBrandingLogo } from "../../../lib/branding.js";
import { getRetryAfterSeconds } from "../../../utils/authRateLimit.js";
import { buildRetryAfterMessage, buildCooldownButtonLabel } from "../../../utils/authUi.js";
import "./seller-login-2026.css";

const REMEMBERED_EMAIL_KEY = "seller_login_remembered_email";
const ADMIN_WORKSPACE_ROLES = new Set(["admin", "staff", "super_admin", "superadmin"]);

const getFeatures = (t) => [
  {
    title: t("login.Catalog Control"),
    description: t("login.Manage products, stock, and storefront readiness."),
    Icon: Boxes,
  },
  {
    title: t("login.Order Fulfillment"),
    description: t("login.Track orders and keep every delivery moving."),
    Icon: ClipboardCheck,
  },
  {
    title: t("login.Payment Review"),
    description: t("login.Review payment activity and payout readiness."),
    Icon: WalletCards,
  },
  {
    title: t("login.Live Insights"),
    description: t("login.See store performance from one focused view."),
    Icon: BarChart3,
  },
];

const getTrustItems = (t) => [
  {
    title: t("login.Secure Access"),
    description: t("login.Protected seller sessions"),
    Icon: ShieldCheck,
  },
  {
    title: t("login.Catalog Ready"),
    description: t("login.Products and stock aligned"),
    Icon: PackageCheck,
  },
  {
    title: t("login.Finance Flow"),
    description: t("login.Payment visibility built in"),
    Icon: BadgeDollarSign,
  },
  {
    title: t("login.Fulfillment"),
    description: t("login.Orders stay on track"),
    Icon: Truck,
  },
];

const normalizeRole = (value) => String(value || "").trim().toLowerCase();

const getResponseRole = (payload) =>
  normalizeRole(
    payload?.data?.user?.role ||
      payload?.user?.role ||
      payload?.data?.role ||
      payload?.role
  );

const normalizeStores = (payload) => {
  const candidates = [
    payload?.stores,
    payload?.data?.stores,
    payload?.data?.items,
    payload?.items,
    payload?.data,
  ];
  return candidates.find(Array.isArray) || [];
};

const getStoreStatus = (entry) =>
  String(entry?.status || entry?.storeStatus || entry?.store?.status || "")
    .trim()
    .toUpperCase();

const getStoreSlug = (entry) => {
  const value =
    entry?.slug ||
    entry?.storeSlug ||
    entry?.canonicalSlug ||
    entry?.store?.slug ||
    entry?.id ||
    entry?.storeId ||
    entry?.store?.id;
  return String(value ?? "").trim();
};

const getPreferredStore = (stores) =>
  stores.find((entry) => getStoreStatus(entry) === "ACTIVE") || stores[0] || null;

const getSafeNextPath = (search) => {
  const value = new URLSearchParams(search).get("next");
  if (!value) return null;
  const normalized = value.trim();
  if (
    !normalized.startsWith("/seller/stores/") ||
    normalized.startsWith("//") ||
    normalized.includes("://")
  ) {
    return null;
  }
  return normalized;
};

const readRememberedEmail = () => {
  try {
    return String(window.localStorage.getItem(REMEMBERED_EMAIL_KEY) || "").trim();
  } catch {
    return "";
  }
};

const persistRememberedEmail = (remember, email) => {
  try {
    if (remember) {
      window.localStorage.setItem(REMEMBERED_EMAIL_KEY, email);
    } else {
      window.localStorage.removeItem(REMEMBERED_EMAIL_KEY);
    }
  } catch {
    // Storage may be unavailable in private or test contexts.
  }
};

export default function SellerLoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isSellerSession, isLoading: isSellerAuthLoading, refreshSession, logout } = useSellerAuth();
  const { resolvedTheme, setTheme } = useTheme();
  const { branding } = useStoreBranding();
  const { i18n, t } = useTranslation("seller");
  const isIndo = String(i18n.language || "").toLowerCase().startsWith("id");
  const emailRef = useRef(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState("");
  const [submitErrorCode, setSubmitErrorCode] = useState("");
  const [pendingVerificationData, setPendingVerificationData] = useState(null);
  const [sessionNotice, setSessionNotice] = useState("");
  const [showAdminLink, setShowAdminLink] = useState(false);
  const [isInvalidCredentials, setIsInvalidCredentials] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isContinuingSession, setIsContinuingSession] = useState(false);
  const [isSwitchingAccount, setIsSwitchingAccount] = useState(false);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);

  useEffect(() => {
    if (cooldownSeconds <= 0) return;
    const timer = setInterval(() => {
      setCooldownSeconds((current) => Math.max(0, current - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldownSeconds]);

  const safeNextPath = useMemo(
    () => getSafeNextPath(location.search),
    [location.search]
  );

  const hasActiveSellerSession = !isSellerAuthLoading && isSellerSession && Boolean(user);

  const handleContinueSellerSession = async () => {
    setIsContinuingSession(true);
    try {
      const res = await api.get("/auth/seller/me");
      const data = res?.data?.data || res?.data;
      const stores = data?.stores || [];
      if (stores.length === 0 || data?.requiresOnboarding) {
        navigate(
          safeNextPath ||
            data?.redirectTo ||
            "/seller/store-application?from=seller-verify-email",
          { replace: true }
        );
        return;
      }
      const selectedStore = getPreferredStore(normalizeStores(stores));
      const storeSlug = getStoreSlug(selectedStore);
      if (storeSlug) {
        navigate(
          safeNextPath || `/seller/stores/${encodeURIComponent(storeSlug)}`,
          { replace: true }
        );
        return;
      }
      navigate("/seller/store-application?from=seller-verify-email", { replace: true });
    } catch {
      setSubmitError(
        isIndo
          ? "Sesi Seller Anda tidak dapat dimuat. Silakan masuk kembali."
          : "Could not resume your Seller session. Please sign in again."
      );
      await logout("seller");
    } finally {
      setIsContinuingSession(false);
    }
  };

  const handleSwitchSellerAccount = async () => {
    setIsSwitchingAccount(true);
    setSubmitError("");
    setSubmitErrorCode("");
    setShowAdminLink(false);
    setIsInvalidCredentials(false);
    try {
      await logout("seller");
      setPassword("");
      setSessionNotice(
        isIndo
          ? "Anda telah keluar dari akun Seller sebelumnya. Silakan masuk dengan akun Seller lain."
          : "Signed out of your previous Seller account. You can now sign in with another Seller account."
      );
      window.setTimeout(() => {
        emailRef.current?.focus();
      }, 60);
    } finally {
      setIsSwitchingAccount(false);
    }
  };

  useEffect(() => {
    const rememberedEmail = readRememberedEmail();
    if (rememberedEmail) {
      setEmail(rememberedEmail);
      setRemember(true);
    }
    emailRef.current?.focus();
  }, []);

  const validate = () => {
    const errors = {};
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      errors.email = t("login.Enter your email address.", {
        defaultValue: "Enter your email address.",
      });
    } else {
      const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail.toLowerCase());
      const digits = trimmedEmail.replace(/\D/g, "");
      const isPhone = digits.length >= 8 && digits.length <= 16;
      if (!isEmail && !isPhone) {
        errors.email = t("login.Enter a valid email address.", {
          defaultValue: "Enter a valid email address.",
        });
      }
    }

    if (!password) {
      errors.password = t("login.Enter your password.", {
        defaultValue: "Enter your password.",
      });
    } else if (password.length < 6) {
      errors.password = t("login.Password must be at least 6 characters.", {
        defaultValue: "Password must be at least 6 characters.",
      });
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleEmailChange = (event) => {
    setEmail(event.target.value);
    if (fieldErrors.email) {
      setFieldErrors((current) => ({ ...current, email: "" }));
    }
  };

  const handlePasswordChange = (event) => {
    setPassword(event.target.value);
    if (fieldErrors.password) {
      setFieldErrors((current) => ({ ...current, password: "" }));
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitError("");
    setSubmitErrorCode("");
    setPendingVerificationData(null);
    setSessionNotice("");
    setShowAdminLink(false);
    setIsInvalidCredentials(false);

    if (!validate()) return;

    const normalizedEmail = email.trim();
    persistRememberedEmail(remember, normalizedEmail);
    setIsSubmitting(true);

    try {
      const loginResponse = await sellerLogin({
        email: normalizedEmail,
        password,
        remember,
      });
      const authenticatedRole = getResponseRole(loginResponse);

      if (ADMIN_WORKSPACE_ROLES.has(authenticatedRole)) {
        setSubmitError(t("login.This account belongs to Admin Workspace. Please use Admin Login."));
        setShowAdminLink(true);
        return;
      }

      // Strictly refresh ONLY the seller scope so Buyer/Admin sessions in the same browser stay untouched
      await refreshSession({}, "seller");

      try {
        localStorage.setItem("seller_login_path", "/seller/login");
      } catch {}

      const responseData = loginResponse?.data || loginResponse;
      const requiresOnboarding = Boolean(
        responseData?.requiresOnboarding ||
        (Array.isArray(responseData?.stores) && responseData.stores.length === 0)
      );

      if (requiresOnboarding) {
        navigate(
          safeNextPath ||
            responseData?.redirectTo ||
            "/seller/store-application?from=seller-verify-email",
          { replace: true }
        );
        return;
      }

      const storesResponse = await api.get("/seller/stores");
      const storesData = storesResponse?.data;
      const stores = normalizeStores(storesData);
      const selectedStore = getPreferredStore(stores);

      if (!selectedStore) {
        navigate(
          safeNextPath ||
            "/seller/store-application?from=seller-verify-email",
          { replace: true }
        );
        return;
      }

      if (safeNextPath) {
        navigate(safeNextPath, { replace: true });
        return;
      }

      const storeSlug = getStoreSlug(selectedStore);
      if (!storeSlug) {
        navigate(
          safeNextPath ||
            "/seller/store-application?from=seller-verify-email",
          { replace: true }
        );
        return;
      }

      navigate(`/seller/stores/${encodeURIComponent(storeSlug)}`, { replace: true });
    } catch (error) {
      const responseData = error?.response?.data;
      const responseRole = getResponseRole(responseData);
      const isAdminAccount =
        ADMIN_WORKSPACE_ROLES.has(responseRole) ||
        responseData?.code === "ADMIN_WORKSPACE_LOGIN_REQUIRED";

      if (isAdminAccount) {
        setSubmitErrorCode("ADMIN_WORKSPACE_LOGIN_REQUIRED");
        setSubmitError(t("login.This account belongs to Admin Workspace. Please use Admin Login."));
        setShowAdminLink(true);
      } else {
        const errorCode = String(responseData?.code || "").trim();
        setSubmitErrorCode(errorCode);
        const rawMessage = responseData?.message || "";
        let displayError = rawMessage;

        if (errorCode === "VERIFICATION_REQUIRED") {
          setPendingVerificationData(responseData?.data?.pending || responseData?.data || null);
          displayError = isIndo
            ? "Email akun Seller Anda belum diverifikasi. Silakan verifikasi email terlebih dahulu."
            : "Your Seller account email is not verified yet. Please verify your email first.";
        } else if (errorCode === "ACCOUNT_NOT_ACTIVE") {
          displayError = isIndo
            ? "Akun Seller Anda saat ini belum aktif atau ditangguhkan. Silakan hubungi tim bantuan."
            : "Your Seller account is currently inactive or suspended. Please contact support.";
        } else if (
          !rawMessage ||
          rawMessage === "Invalid payload" ||
          rawMessage === "Please check your email and password format." ||
          errorCode === "INVALID_PAYLOAD"
        ) {
          displayError = t("login.Check your email and password format.", {
            defaultValue: "Invalid email or password format. Please verify and try again.",
          });
        } else if (
          rawMessage === "Invalid credentials" ||
          rawMessage === "Invalid credentials."
        ) {
          setIsInvalidCredentials(true);
          displayError = t("login.Email or password does not match", {
            defaultValue: "Email atau kata sandi tidak sesuai",
          });
        } else if (
          rawMessage === "Please enter a valid email address." ||
          errorCode === "INVALID_IDENTIFIER_FORMAT"
        ) {
          displayError = t("login.Enter a valid email address.", {
            defaultValue: "Please enter a valid email address.",
          });
        }

        if (error?.response?.status === 429 && getRetryAfterSeconds(error) > 0) {
          displayError = buildRetryAfterMessage(getRetryAfterSeconds(error));
        }

        setSubmitError(displayError);
        const retryAfterSeconds = getRetryAfterSeconds(error);
        if (retryAfterSeconds > 0) {
          setCooldownSeconds(retryAfterSeconds);
        }
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="seller-login-page">
      <section className="seller-login-shell" aria-labelledby="seller-login-title">
        <div className="seller-login-hero">
          <div className="seller-login-hero__rings" aria-hidden="true" />

          <div className="seller-login-brand">
            <span 
              className="seller-login-brand__mark" 
              aria-hidden="true"
              style={hasCustomBrandingLogo(branding?.sellerLogoUrl) ? { background: "transparent", boxShadow: "none" } : undefined}
            >
              {hasCustomBrandingLogo(branding?.sellerLogoUrl) ? (
                <img 
                  src={getWorkspaceLogoUrl("seller", branding?.sellerLogoUrl)} 
                  alt="Seller Workspace Logo" 
                  className="h-full w-full object-contain" 
                />
              ) : (
                <ShoppingBag size={24} strokeWidth={2.2} />
              )}
            </span>
            <span>
              <strong>
                TP <b>Preneurs</b>
              </strong>
              <small>Seller Workspace</small>
            </span>
          </div>

          <div className="seller-login-hero__content">
            <p className="seller-login-eyebrow">{t("login.Built for modern merchants")}</p>
            <h1>{t("login.Run your store, orders, and payouts from one clean dashboard.")}</h1>
            <p className="seller-login-hero__intro">
              {t("login.Stay close to the work that grows your business, with store-scoped access and a workspace designed for daily operations.")}
            </p>

            <div className="seller-login-feature-list">
              {getFeatures(t).map(({ title, description, Icon }) => (
                <div className="seller-login-feature" key={title}>
                  <span className="seller-login-feature__icon" aria-hidden="true">
                    <Icon size={19} strokeWidth={2} />
                  </span>
                  <span>
                    <strong>{title}</strong>
                    <small>{description}</small>
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="seller-login-illustration" aria-hidden="true">
            <div className="seller-login-illustration__signal">
              <BarChart3 size={19} />
            </div>
            <div className="seller-login-illustration__shop">
              <div className="seller-login-illustration__sign">
                {isIndo ? "Toko Anda" : "Your Store"}
              </div>
              <div className="seller-login-illustration__awning">
                <span />
                <span />
                <span />
                <span />
                <span />
              </div>
              <div className="seller-login-illustration__building">
                <div className="seller-login-illustration__window">
                  <i />
                  <i />
                  <i />
                </div>
                <div className="seller-login-illustration__door" />
              </div>
            </div>
            <div className="seller-login-illustration__plant">
              <span />
              <span />
              <span />
              <i />
            </div>
            <div className="seller-login-illustration__boxes">
              <span />
              <span />
              <span />
            </div>
          </div>
        </div>

        <div className="seller-login-form-panel">
          <div className="seller-login-topbar">
            <button
              type="button"
              className="seller-login-icon-btn"
              onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
              aria-label="Toggle theme"
            >
              {resolvedTheme === "dark" ? <Moon size={16} /> : <Sun size={16} />}
            </button>
            <select
              className="seller-login-lang-select"
              value={i18n.language?.startsWith("id") ? "id" : "en"}
              onChange={(e) => i18n.changeLanguage(e.target.value)}
              aria-label="Select language"
            >
              <option value="en">English</option>
              <option value="id">Indonesia</option>
            </select>
          </div>

          <div className="seller-login-card">
            <div className="seller-login-card__heading">
              <span className="seller-login-card__icon" aria-hidden="true">
                <Store size={30} strokeWidth={2.2} />
              </span>
              <p className="seller-login-eyebrow">{t("login.Seller access")}</p>
              <h2 id="seller-login-title">{t("login.Welcome back")}</h2>
              <p>{t("login.Sign in to continue to your Seller Workspace.")}</p>
            </div>

            {sessionNotice ? (
              <div
                role="status"
                className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300"
              >
                {sessionNotice}
              </div>
            ) : null}

            {hasActiveSellerSession ? (
              <ActivePortalSessionCard
                portalLabel="Seller"
                user={user}
                isIndo={isIndo}
                continueLabel={
                  isContinuingSession
                    ? isIndo
                      ? "Membuka Seller Center..."
                      : "Opening Seller Center..."
                    : isIndo
                      ? "Lanjutkan ke Seller Center"
                      : "Continue to Seller Center"
                }
                onContinue={handleContinueSellerSession}
                onSwitchAccount={handleSwitchSellerAccount}
                switching={isSwitchingAccount || isContinuingSession}
              />
            ) : (
              <form className="seller-login-form" onSubmit={handleSubmit} noValidate>
                <div className="seller-login-field">
                  <label htmlFor="seller-login-email">
                    {isIndo ? "Email atau Nomor HP" : "Email or Phone Number"}
                  </label>
                  <div
                    className={`seller-login-input ${
                      fieldErrors.email ? "seller-login-input--error" : ""
                    }`}
                  >
                    <Mail size={19} aria-hidden="true" />
                    <input
                      id="seller-login-email"
                      ref={emailRef}
                      type="text"
                      inputMode="email"
                      value={email}
                      onChange={handleEmailChange}
                      placeholder={
                        isIndo
                          ? "Masukkan email atau nomor HP terdaftar"
                          : "Enter your registered email or phone"
                      }
                      autoComplete="username"
                      aria-invalid={Boolean(fieldErrors.email)}
                      aria-describedby={
                        fieldErrors.email ? "seller-login-email-error" : undefined
                      }
                    />
                  </div>
                  {fieldErrors.email ? (
                    <p className="seller-login-field__error" id="seller-login-email-error">
                      {fieldErrors.email}
                    </p>
                  ) : null}
                </div>

                <div className="seller-login-field">
                  <div className="seller-login-field__label-row">
                    <label htmlFor="seller-login-password">{t("login.Password")}</label>
                    <Link to="/seller/forgot-password">{t("login.Forgot password?")}</Link>
                  </div>
                  <div
                    className={`seller-login-input ${
                      fieldErrors.password ? "seller-login-input--error" : ""
                    }`}
                  >
                    <LockKeyhole size={19} aria-hidden="true" />
                    <input
                      id="seller-login-password"
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={handlePasswordChange}
                      placeholder={t("login.Enter your password")}
                      autoComplete="current-password"
                      aria-invalid={Boolean(fieldErrors.password)}
                      aria-describedby={
                        fieldErrors.password ? "seller-login-password-error" : undefined
                      }
                    />
                    <button
                      className="seller-login-password-toggle"
                      type="button"
                      onClick={() => setShowPassword((current) => !current)}
                      aria-label={
                        showPassword
                          ? isIndo
                            ? "Sembunyikan kata sandi"
                            : "Hide password"
                          : isIndo
                            ? "Tampilkan kata sandi"
                            : "Show password"
                      }
                      aria-pressed={showPassword}
                      title={
                        showPassword
                          ? isIndo
                            ? "Sembunyikan kata sandi"
                            : "Hide password"
                          : isIndo
                            ? "Tampilkan kata sandi"
                            : "Show password"
                      }
                    >
                      {showPassword ? (
                        <EyeOff size={19} aria-hidden="true" />
                      ) : (
                        <Eye size={19} aria-hidden="true" />
                      )}
                    </button>
                  </div>
                  {fieldErrors.password ? (
                    <p
                      className="seller-login-field__error"
                      id="seller-login-password-error"
                    >
                      {fieldErrors.password}
                    </p>
                  ) : null}
                </div>

                <label className="seller-login-remember">
                  <input
                    type="checkbox"
                    checked={remember}
                    onChange={(event) => {
                      const checked = event.target.checked;
                      setRemember(checked);
                      if (!checked) persistRememberedEmail(false, "");
                    }}
                  />
                  <span aria-hidden="true">
                    <Check size={13} strokeWidth={3} />
                  </span>
                  {t("login.Remember me")}
                </label>

                {submitError ? (
                  <div className="seller-login-alert" role="alert" aria-live="polite">
                    <ShieldAlert size={19} className="seller-login-alert__icon" aria-hidden="true" />
                    <div className="seller-login-alert__body">
                      <p className="seller-login-alert__title">
                        {isInvalidCredentials
                          ? t("login.Email or password does not match", {
                              defaultValue: "Email atau kata sandi tidak sesuai",
                            })
                          : submitError}
                      </p>
                      {isInvalidCredentials ? (
                        <p className="seller-login-alert__desc">
                          {t(
                            "login.Please verify your email and password (check for Caps Lock or typos). You can reset your password if you forgot it, or create a seller account if you haven't registered.",
                            {
                              defaultValue:
                                "Periksa kembali penulisan email dan kata sandi Anda (pastikan Caps Lock tidak aktif). Anda dapat mengatur ulang kata sandi jika lupa, atau mendaftar jika belum memiliki akun.",
                            }
                          )}
                        </p>
                      ) : null}
                      {showAdminLink ? (
                        <div className="seller-login-alert__actions">
                          <Link to="/admin/login" className="seller-login-alert__link">
                            {t("login.Open Admin Login")} &rarr;
                          </Link>
                        </div>
                      ) : null}
                      {submitErrorCode === "VERIFICATION_REQUIRED" ? (
                        <div className="seller-login-alert__actions">
                          <Link
                            to={`/seller/verify-email?email=${encodeURIComponent(email.trim())}`}
                            state={{
                              email: email.trim().toLowerCase(),
                              verificationId:
                                pendingVerificationData?.verification?.verificationId ||
                                pendingVerificationData?.verificationId ||
                                "",
                              pendingRegistration: pendingVerificationData || undefined,
                            }}
                            className="seller-login-alert__link"
                          >
                            {isIndo ? "Verifikasi Email Sekarang" : "Verify Email Now"} &rarr;
                          </Link>
                        </div>
                      ) : null}
                      {submitErrorCode === "ACCOUNT_NOT_ACTIVE" ? (
                        <div className="seller-login-alert__actions">
                          <Link to="/contact-us" className="seller-login-alert__link">
                            {isIndo ? "Hubungi Bantuan" : "Contact Support"} &rarr;
                          </Link>
                        </div>
                      ) : null}
                      {isInvalidCredentials ? (
                        <div className="seller-login-alert__actions">
                          <Link to="/seller/forgot-password" className="seller-login-alert__link">
                            {t("login.Forgot password?", { defaultValue: "Lupa kata sandi?" })}
                          </Link>
                          <span className="seller-login-alert__dot" aria-hidden="true">
                            &bull;
                          </span>
                          <Link to="/seller/create-account" className="seller-login-alert__link">
                            {t("login.Create an account", { defaultValue: "Buat akun" })}
                          </Link>
                        </div>
                      ) : null}
                    </div>
                  </div>
                ) : null}

                <button
                  className={`seller-login-submit ${
                    isSubmitting || cooldownSeconds > 0 ? "is-loading" : ""
                  }`}
                  type="submit"
                  disabled={isSubmitting || cooldownSeconds > 0}
                  aria-busy={isSubmitting}
                >
                  {isSubmitting ? (
                    t("login.Signing in...")
                  ) : (
                    <>
                      <span>{buildCooldownButtonLabel(cooldownSeconds, t("login.Sign In"))}</span>
                      <ArrowRight size={19} aria-hidden="true" />
                    </>
                  )}
                </button>
              </form>
            )}

            <div className="seller-login-card__links">
              <p>
                {t("login.New to selling?")} <Link to="/seller/create-account">{t("login.Create an account")}</Link>
              </p>
              <p>
                {t("login.Admin team?")} <Link to="/admin/login">{t("login.Admin Login")}</Link>
              </p>
            </div>

            <div className="seller-login-security">
              <LockKeyhole size={16} aria-hidden="true" />
              <p>
                {t("login.Your session is protected and store access is verified before the workspace opens.")}
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="seller-login-trust" aria-label="Seller workspace benefits">
        {getTrustItems(t).map(({ title, description, Icon }) => (
          <div className="seller-login-trust__item" key={title}>
            <span aria-hidden="true">
              <Icon size={21} strokeWidth={2} />
            </span>
            <p>
              <strong>{title}</strong>
              <small>{description}</small>
            </p>
          </div>
        ))}
      </section>

      <footer className="seller-login-footer">
        © 2026 {String(branding?.workspaceBrandName || "TP Preneurs").trim()}.{" "}
        {isIndo ? "Hak cipta dilindungi." : "All rights reserved."}
      </footer>
    </main>
  );
}
