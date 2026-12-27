import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  BarChart3,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Headphones,
  LockKeyhole,
  Mail,
  Moon,
  Phone,
  ShieldCheck,
  ShoppingBag,
  Store,
  Sun,
  UserRound,
} from "lucide-react";
import { api } from "../../../api/axios.ts";
import { useSellerAuth } from "../../../auth/authDomainHooks.js";
import ActivePortalSessionCard from "../../../components/auth/ActivePortalSessionCard.jsx";
import { useTheme } from "../../../theme/ThemeProvider.jsx";
import { useTranslation } from "react-i18next";
import useStoreBranding from "../../../hooks/useStoreBranding.js";
import { getWorkspaceLogoUrl, hasCustomBrandingLogo } from "../../../lib/branding.js";
import { getRetryAfterSeconds } from "../../../utils/authRateLimit.js";
import { buildCooldownButtonLabel } from "../../../utils/authUi.js";
import "./seller-create-account-2026.css";

const STORE_APPLICATION_PATH = "/seller/store-application?from=seller-create-account";
const LOGIN_AFTER_REGISTRATION_PATH = "/seller/login";

const getBenefits = (t) => [
  {
    title: t("signup.Your Store, Your Brand"),
    description: t("signup.Customize your storefront and build a brand customers remember."),
    Icon: Store,
  },
  {
    title: t("signup.Powerful Dashboard"),
    description: t("signup.Manage products, orders, and business insights in one place."),
    Icon: BarChart3,
  },
  {
    title: t("signup.Secure & Reliable"),
    description: t("signup.Your account and store access are protected at every step."),
    Icon: ShieldCheck,
  },
];

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const getSafeInternalPath = (value) => {
  if (typeof value !== "string") return null;
  const candidate = value.trim();
  if (!candidate.startsWith("/") || candidate.startsWith("//")) return null;

  try {
    const target = new URL(candidate, window.location.origin);
    return target.origin === window.location.origin
      ? `${target.pathname}${target.search}${target.hash}`
      : null;
  } catch {
    return null;
  }
};

const getResponseData = (response) => response?.data?.data || response?.data || {};

const getPhoneNumber = (phone) => {
  let digits = String(phone || "").replace(/\D/g, "");
  if (digits.startsWith("62")) {
    digits = digits.slice(2);
  } else if (digits.startsWith("0")) {
    digits = digits.slice(1);
  }
  return `+62${digits}`;
};

export default function SellerCreateAccountPage() {
  const navigate = useNavigate();
  const { user, isSellerSession, isLoading: isSellerAuthLoading, logout } = useSellerAuth();
  const { resolvedTheme, setTheme } = useTheme();
  const { branding } = useStoreBranding();
  const { i18n, t } = useTranslation("seller");
  const isIndo = String(i18n.language || "").toLowerCase().startsWith("id");
  const startedAtRef = useRef(Date.now());
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [agree, setAgree] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState("");
  const [isExistingAccountConflict, setIsExistingAccountConflict] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSwitchingAccount, setIsSwitchingAccount] = useState(false);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [pendingVerification, setPendingVerification] = useState(null);

  const hasActiveSellerSession = !isSellerAuthLoading && isSellerSession && Boolean(user);
  const brandDisplayName = String(branding?.workspaceBrandName || "TP Preneurs").trim();

  useEffect(() => {
    if (cooldownSeconds <= 0) return undefined;
    const timer = window.setTimeout(() => {
      setCooldownSeconds((value) => Math.max(0, value - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [cooldownSeconds]);

  const handleContinueSellerSession = async () => {
    try {
      const res = await api.get("/auth/seller/me");
      const data = res?.data?.data || res?.data;
      const stores = Array.isArray(data?.stores) ? data.stores : [];
      const activeStore = stores.find((s) => String(s?.status || "").toUpperCase() === "ACTIVE") || stores[0];
      const slug = activeStore?.slug || activeStore?.storeSlug || activeStore?.id;
      if (slug) {
        navigate(`/seller/stores/${encodeURIComponent(String(slug))}`, { replace: true });
        return;
      }
      navigate(STORE_APPLICATION_PATH, { replace: true });
    } catch {
      navigate("/seller/login", { replace: true });
    }
  };

  const handleSwitchSellerAccount = async () => {
    setIsSwitchingAccount(true);
    setSubmitError("");
    setSuccessMessage("");
    setFieldErrors({});
    try {
      await logout("seller");
      startedAtRef.current = Date.now();
      setSuccessMessage(
        isIndo
          ? "Anda telah keluar dari akun Seller sebelumnya. Silakan lengkapi formulir untuk mendaftar akun baru."
          : "Signed out of your previous Seller account. You can now create a new Seller account."
      );
    } finally {
      setIsSwitchingAccount(false);
    }
  };

  // Aligned 100% with backend passwordStrengthSchema (min 8, letters + at least 1 digit)
  const passwordRules = useMemo(
    () => [
      { label: t("signup.At least 8 characters"), met: password.length >= 8 },
      {
        label: isIndo ? "Minimal 1 huruf (A–Z / a–z)" : "At least one letter (A–Z)",
        met: /[A-Za-z]/.test(password),
      },
      {
        label: isIndo ? "Minimal 1 angka (0–9)" : "At least one number (0–9)",
        met: /\d/.test(password),
      },
    ],
    [password, t, isIndo]
  );

  const clearFieldError = (name) => {
    setFieldErrors((current) => {
      if (!current[name]) return current;
      return { ...current, [name]: "" };
    });
  };

  const handlePhoneChange = (rawValue) => {
    let sanitized = String(rawValue || "").replace(/\s+/g, "");
    if (sanitized.startsWith("+62")) {
      sanitized = sanitized.slice(3);
    } else if (sanitized.startsWith("62") && sanitized.length > 3) {
      sanitized = sanitized.slice(2);
    }
    setPhone(sanitized);
    clearFieldError("phone");
  };

  const validate = () => {
    const errors = {};
    const trimmedName = fullName.trim();
    if (!trimmedName) {
      errors.fullName = t("signup.Enter your full name.");
    } else if (trimmedName.length < 3) {
      errors.fullName = isIndo
        ? "Nama lengkap minimal 3 karakter."
        : "Full name must be at least 3 characters.";
    }
    if (!email.trim()) {
      errors.email = t("signup.Enter your email address.");
    } else if (!EMAIL_PATTERN.test(email.trim())) {
      errors.email = t("signup.Enter a valid email address.");
    }
    if (!phone.trim()) {
      errors.phone = t("signup.Enter your phone number.");
    } else {
      const cleanPhone = phone.trim().replace(/[- ]/g, "");
      if (!/^(?:\+62|62|0)?8[1-9][0-9]{6,11}$/.test(cleanPhone)) {
        errors.phone = t("signup.Enter a valid Indonesian phone number starting with +62 or 08.");
      }
    }
    if (!password) {
      errors.password = t("signup.Create a password.");
    } else if (!passwordRules.every((rule) => rule.met)) {
      errors.password = isIndo
        ? "Kata sandi minimal 8 karakter serta mengandung minimal 1 huruf dan 1 angka."
        : "Password must be at least 8 characters and include at least 1 letter and 1 number.";
    }
    if (!confirmPassword) {
      errors.confirmPassword = t("signup.Confirm your password.");
    } else if (confirmPassword !== password) {
      errors.confirmPassword = t("signup.Passwords do not match.");
    }
    if (!agree) errors.agree = t("signup.You must agree to the Terms and Privacy Policy.");

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitError("");
    setIsExistingAccountConflict(false);
    setSuccessMessage("");
    setPendingVerification(null);

    if (!validate()) return;

    const normalizedName = fullName.trim();
    const normalizedEmail = email.trim().toLowerCase();
    const phoneNumber = getPhoneNumber(phone);
    setIsSubmitting(true);

    try {
      const response = await api.post("/auth/register", {
        name: normalizedName,
        fullName: normalizedName,
        email: normalizedEmail,
        phone: phoneNumber,
        phoneNumber,
        password,
        passwordConfirm: confirmPassword,
        confirmPassword,
        passwordConfirmation: confirmPassword,
        termsAccepted: agree,
        honeypot: "",
        startedAt: startedAtRef.current,
        roleIntent: "seller",
        onboardingIntent: "seller",
        source: "seller_create_account",
      });

      const responseData = getResponseData(response);
      const safeRedirect = getSafeInternalPath(
        responseData?.redirectTo || responseData?.next || response?.data?.redirectTo || response?.data?.next
      );
      const verification =
        responseData?.pendingRegistration ||
        responseData?.pendingVerification ||
        responseData?.verification ||
        null;
      const requiresVerification =
        Boolean(verification) ||
        response?.data?.code === "VERIFICATION_REQUIRED" ||
        responseData?.requiresEmailVerification === true ||
        responseData?.emailVerificationRequired === true;

      if (safeRedirect) {
        navigate(safeRedirect, { replace: true });
        return;
      }

      if (requiresVerification) {
        try {
          localStorage.setItem("seller_verify_email_address", normalizedEmail);
          const vid = verification?.verification?.verificationId || verification?.verificationId || "";
          if (vid) localStorage.setItem("seller_verify_verification_id", vid);
        } catch { /* storage unavailable */ }
        navigate(
          `/seller/verify-email?email=${encodeURIComponent(normalizedEmail)}`,
          {
            replace: true,
            state: {
              email: normalizedEmail,
              verificationId: verification?.verification?.verificationId || verification?.verificationId,
              pendingRegistration: verification,
            },
          }
        );
        return;
      }

      let hasSession = Boolean(
        responseData?.user || responseData?.session || responseData?.authenticated
      );
      if (!hasSession) {
        try {
          const sessionResponse = await api.get("/auth/seller/me");
          hasSession = Boolean(
            sessionResponse?.data?.data?.user ||
              sessionResponse?.data?.user ||
              sessionResponse?.data?.id
          );
        } catch {
          hasSession = false;
        }
      }

      navigate(hasSession ? STORE_APPLICATION_PATH : LOGIN_AFTER_REGISTRATION_PATH, {
        replace: true,
      });
    } catch (error) {
      const errorCode = String(error?.response?.data?.code || "").trim();
      const pendingOnError =
        error?.response?.data?.data?.pending ||
        error?.response?.data?.data?.pendingRegistration ||
        null;

      // If OTP delivery failed (503) but the pending registration exists, forward user to verify page so they can Resend!
      if (errorCode === "OTP_DELIVERY_FAILED" && pendingOnError) {
        try {
          localStorage.setItem("seller_verify_email_address", normalizedEmail);
          const vid =
            pendingOnError?.verification?.verificationId || pendingOnError?.verificationId || "";
          if (vid) localStorage.setItem("seller_verify_verification_id", vid);
        } catch {
          /* ignore */
        }
        navigate(`/seller/verify-email?email=${encodeURIComponent(normalizedEmail)}`, {
          replace: true,
          state: {
            email: normalizedEmail,
            verificationId:
              pendingOnError?.verification?.verificationId || pendingOnError?.verificationId,
            pendingRegistration: pendingOnError,
            deliveryFailed: true,
          },
        });
        return;
      }

      const retryAfterSeconds = getRetryAfterSeconds(error);
      if (retryAfterSeconds > 0) {
        setCooldownSeconds(retryAfterSeconds);
      }

      const rawFieldErrors =
        error?.response?.data?.errors?.fieldErrors ||
        error?.response?.data?.errors ||
        error?.fieldErrors ||
        {};

      const newFieldErrors = {};
      const isIndonesian = isIndo;

      if (rawFieldErrors.fullName || rawFieldErrors.name) {
        newFieldErrors.fullName = isIndonesian
          ? "Nama lengkap minimal 3 karakter."
          : Array.isArray(rawFieldErrors.fullName || rawFieldErrors.name)
            ? (rawFieldErrors.fullName || rawFieldErrors.name)[0]
            : String(rawFieldErrors.fullName || rawFieldErrors.name);
      }
      if (rawFieldErrors.email) {
        const msg = Array.isArray(rawFieldErrors.email) ? rawFieldErrors.email[0] : String(rawFieldErrors.email);
        newFieldErrors.email = isIndonesian && (msg.toLowerCase().includes("unavailable") || msg.toLowerCase().includes("already") || msg.toLowerCase().includes("use"))
          ? "Alamat email ini sudah terdaftar. Silakan gunakan email lain atau masuk."
          : msg;
      }
      if (rawFieldErrors.phone || rawFieldErrors.phoneNumber) {
        const msg = Array.isArray(rawFieldErrors.phone || rawFieldErrors.phoneNumber)
          ? (rawFieldErrors.phone || rawFieldErrors.phoneNumber)[0]
          : String(rawFieldErrors.phone || rawFieldErrors.phoneNumber);
        newFieldErrors.phone = isIndonesian && (msg.toLowerCase().includes("unavailable") || msg.toLowerCase().includes("already") || msg.toLowerCase().includes("registered") || msg.toLowerCase().includes("use"))
          ? "Nomor WhatsApp / telepon ini sudah terdaftar pada akun lain. Silakan gunakan nomor lain."
          : msg;
      }
      if (rawFieldErrors.password) {
        newFieldErrors.password = isIndonesian
          ? "Kata sandi minimal 8 karakter serta mengandung minimal 1 huruf dan 1 angka."
          : Array.isArray(rawFieldErrors.password)
            ? rawFieldErrors.password[0]
            : String(rawFieldErrors.password);
      }
      if (rawFieldErrors.confirmPassword || rawFieldErrors.passwordConfirm || rawFieldErrors.passwordConfirmation) {
        newFieldErrors.confirmPassword = Array.isArray(rawFieldErrors.confirmPassword || rawFieldErrors.passwordConfirm || rawFieldErrors.passwordConfirmation)
          ? (rawFieldErrors.confirmPassword || rawFieldErrors.passwordConfirm || rawFieldErrors.passwordConfirmation)[0]
          : String(rawFieldErrors.confirmPassword || rawFieldErrors.passwordConfirm || rawFieldErrors.passwordConfirmation);
      }
      if (rawFieldErrors.agree || rawFieldErrors.termsAccepted) {
        newFieldErrors.agree = Array.isArray(rawFieldErrors.agree || rawFieldErrors.termsAccepted)
          ? (rawFieldErrors.agree || rawFieldErrors.termsAccepted)[0]
          : String(rawFieldErrors.agree || rawFieldErrors.termsAccepted);
      }

      setFieldErrors(newFieldErrors);

      let bannerMessage = error?.response?.data?.message;
      if (error?.response?.status === 429 || errorCode === "RATE_LIMIT_EXCEEDED" || errorCode === "TOO_MANY_REQUESTS") {
        const wait = retryAfterSeconds || 60;
        bannerMessage = isIndonesian
          ? `Terlalu banyak percobaan pendaftaran. Mohon tunggu ${wait} detik sebelum mencoba kembali.`
          : `Too many registration attempts. Please wait ${wait} seconds before trying again.`;
      } else if (errorCode === "REQUEST_REJECTED") {
        bannerMessage = isIndonesian
          ? "Permintaan pendaftaran terlalu cepat atau tidak dapat diproses. Mohon tunggu 2 detik lalu coba lagi."
          : "We could not process this registration request right now. Please wait 2 seconds and try again.";
      } else if (error?.response?.status === 409 || errorCode === "CONTACT_UNAVAILABLE") {
        setIsExistingAccountConflict(true);
        if (newFieldErrors.phone) {
          bannerMessage = isIndonesian
            ? "Nomor telepon yang Anda masukkan sudah terdaftar pada akun lain. Silakan masuk atau gunakan nomor lain."
            : "This phone number is already registered to another account. Please sign in or use a different number.";
        } else if (newFieldErrors.email) {
          bannerMessage = isIndonesian
            ? "Alamat email yang Anda masukkan sudah terdaftar. Silakan masuk ke akun Anda atau gunakan email lain."
            : "This email address is already registered. Please sign in or use another email.";
        } else {
          bannerMessage = isIndonesian
            ? "Data pendaftaran sudah terdaftar pada akun lain. Silakan masuk atau periksa kembali email dan nomor HP Anda."
            : "Registration conflict detected. Please sign in or review your email and phone number.";
        }
      }

      setSubmitError(
        bannerMessage ||
          t("signup.Unable to create your seller account. Please review your details and try again.")
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const continueToVerification = () => {
    navigate("/seller/verify-email", {
      state: {
        pendingRegistration: pendingVerification,
        email: email.trim().toLowerCase(),
      },
    });
  };

  return (
    <main className="seller-create-page">
      <section className="seller-create-shell" aria-labelledby="seller-create-title">
        <aside className="seller-create-hero">
          <div className="seller-create-hero__glow" aria-hidden="true" />
          <div className="seller-create-brand">
            <span 
              className="seller-create-brand__mark" 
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
                <ShoppingBag size={25} strokeWidth={2.3} />
              )}
            </span>
            <span>
              <strong>{brandDisplayName}</strong>
              <small>Seller Workspace</small>
            </span>
          </div>

          <div className="seller-create-hero__content">
            <h1>{t("signup.Start selling.")}<br /><em>{t("signup.Grow your store.")}</em></h1>
            <p>{t("signup.Create your seller account and take the first step toward building your business on TP Preneurs.")}</p>
            <div className="seller-create-benefits">
              {getBenefits(t).map(({ title, description, Icon }) => (
                <article className="seller-create-benefit" key={title}>
                  <span aria-hidden="true"><Icon size={23} strokeWidth={2.2} /></span>
                  <div>
                    <h2>{title}</h2>
                    <p>{description}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>

          <div className="seller-create-shop" aria-hidden="true">
            <div className="seller-create-shop__halo" />
            <div className="seller-create-shop__roof" />
            <div className="seller-create-shop__awning"><i /><i /><i /><i /><i /></div>
            <div className="seller-create-shop__building">
              <span className="seller-create-shop__window"><b /><b /><b /></span>
              <span className="seller-create-shop__door" />
            </div>
            <div className="seller-create-shop__bag">TP</div>
            <div className="seller-create-shop__plant seller-create-shop__plant--left"><i /><i /><i /></div>
            <div className="seller-create-shop__plant seller-create-shop__plant--right"><i /><i /><i /></div>
          </div>

          <div className="seller-create-login-card">
            <span><strong>{t("signup.Already have an account?")}</strong><small>{t("signup.Sign in to access your seller workspace.")}</small></span>
            <Link to="/seller/login">{t("signup.Back to Login")} <ArrowRight size={17} /></Link>
          </div>
        </aside>

        <section className="seller-create-form-panel">
          <div className="seller-create-topbar">
            <button
              type="button"
              className="seller-create-icon-btn"
              onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
              aria-label="Toggle theme"
            >
              {resolvedTheme === "dark" ? <Moon size={16} /> : <Sun size={16} />}
            </button>
            <select
              className="seller-create-lang-select"
              value={i18n.language?.startsWith("id") ? "id" : "en"}
              onChange={(e) => i18n.changeLanguage(e.target.value)}
              aria-label="Select language"
            >
              <option value="en">English</option>
              <option value="id">Indonesia</option>
            </select>
          </div>

          <div className="seller-create-card">
            <header className="seller-create-card__header">
              <span className="seller-create-card__icon" aria-hidden="true"><UserRound size={31} /><i>+</i></span>
              <h2 id="seller-create-title">{t("signup.Create")} <em>{t("signup.Seller")}</em> {t("signup.Account")}</h2>
              <p>{t("signup.Join TP Preneurs and start growing your business today.")}</p>
            </header>

            {hasActiveSellerSession ? (
              <ActivePortalSessionCard
                portalLabel="Seller"
                user={user}
                isIndo={isIndo}
                continueLabel={isIndo ? "Lanjutkan ke Seller Center" : "Continue to Seller Center"}
                onContinue={handleContinueSellerSession}
                onSwitchAccount={handleSwitchSellerAccount}
                switching={isSwitchingAccount}
                otherPortalNote={
                  isIndo
                    ? "Anda sedang masuk dengan akun Seller ini. Untuk mendaftarkan akun Seller baru, keluar terlebih dahulu — sesi Pembeli/Admin di tab lain tetap aman."
                    : "You are currently signed in to this Seller account. Sign out here first to register a new Seller account — your Buyer/Admin tabs stay untouched."
                }
              />
            ) : (
              <form className="seller-create-form" onSubmit={handleSubmit} noValidate>
                <div className="seller-create-field">
                  <label htmlFor="seller-create-name">{t("signup.Full Name")}</label>
                  <div className={`seller-create-input ${fieldErrors.fullName ? "has-error" : ""}`}>
                    <UserRound size={18} aria-hidden="true" />
                    <input id="seller-create-name" value={fullName} onChange={(event) => { setFullName(event.target.value); clearFieldError("fullName"); }} type="text" autoComplete="name" placeholder={t("signup.Enter your full name")} aria-invalid={Boolean(fieldErrors.fullName)} aria-describedby={fieldErrors.fullName ? "seller-create-name-error" : undefined} />
                  </div>
                  {fieldErrors.fullName ? <p id="seller-create-name-error" className="seller-create-field__error">{fieldErrors.fullName}</p> : null}
                </div>

                <div className="seller-create-field">
                  <label htmlFor="seller-create-email">{t("signup.Email Address")}</label>
                  <div className={`seller-create-input ${fieldErrors.email ? "has-error" : ""}`}>
                    <Mail size={18} aria-hidden="true" />
                    <input id="seller-create-email" value={email} onChange={(event) => { setEmail(event.target.value); clearFieldError("email"); }} type="email" inputMode="email" autoComplete="email" placeholder={t("signup.Enter your email address")} aria-invalid={Boolean(fieldErrors.email)} aria-describedby={fieldErrors.email ? "seller-create-email-error" : undefined} />
                  </div>
                  {fieldErrors.email ? <p id="seller-create-email-error" className="seller-create-field__error">{fieldErrors.email}</p> : null}
                </div>

                <div className="seller-create-field">
                  <label htmlFor="seller-create-phone">{t("signup.WhatsApp / Phone number")}</label>
                  <div className="seller-create-phone-row">
                    <div className="seller-create-fixed-code" aria-label={isIndo ? "Kode negara Indonesia" : "Country calling code"}>
                      <svg aria-hidden="true" className="seller-create-fixed-flag" viewBox="0 0 3 2" width="18" height="13" style={{ borderRadius: '1.5px', border: '1px solid rgba(128, 128, 128, 0.15)', display: 'block', overflow: 'hidden' }}>
                        <rect width="3" height="1" fill="#ed2939" />
                        <rect y="1" width="3" height="1" fill="#ffffff" />
                      </svg>
                      <span className="seller-create-fixed-num">+62</span>
                    </div>
                    <div className={`seller-create-input ${fieldErrors.phone ? "has-error" : ""}`}>
                      <Phone size={18} aria-hidden="true" />
                      <input id="seller-create-phone" value={phone} onChange={(event) => handlePhoneChange(event.target.value)} type="tel" inputMode="tel" autoComplete="tel-national" placeholder={t("signup.Enter your phone number")} aria-invalid={Boolean(fieldErrors.phone)} aria-describedby={fieldErrors.phone ? "seller-create-phone-error" : undefined} />
                    </div>
                  </div>
                  {fieldErrors.phone ? <p id="seller-create-phone-error" className="seller-create-field__error">{fieldErrors.phone}</p> : null}
                </div>

                <div className="seller-create-field">
                  <label htmlFor="seller-create-password">{t("signup.Password")}</label>
                  <div className={`seller-create-input ${fieldErrors.password ? "has-error" : ""}`}>
                    <LockKeyhole size={18} aria-hidden="true" />
                    <input id="seller-create-password" value={password} onChange={(event) => { setPassword(event.target.value); clearFieldError("password"); }} type={showPassword ? "text" : "password"} autoComplete="new-password" placeholder={t("signup.Create a strong password")} aria-invalid={Boolean(fieldErrors.password)} aria-describedby="seller-create-password-rules" />
                    <button type="button" className="seller-create-password-toggle" onClick={() => setShowPassword((current) => !current)} aria-label={showPassword ? (isIndo ? "Sembunyikan kata sandi" : "Hide password") : (isIndo ? "Tampilkan kata sandi" : "Show password")} aria-pressed={showPassword}>{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button>
                  </div>
                  {fieldErrors.password ? <p className="seller-create-field__error">{fieldErrors.password}</p> : null}
                </div>

                <div className="seller-create-field">
                  <label htmlFor="seller-create-password-confirm">{t("signup.Confirm Password")}</label>
                  <div className={`seller-create-input ${fieldErrors.confirmPassword ? "has-error" : ""}`}>
                    <LockKeyhole size={18} aria-hidden="true" />
                    <input id="seller-create-password-confirm" value={confirmPassword} onChange={(event) => { setConfirmPassword(event.target.value); clearFieldError("confirmPassword"); }} type={showConfirmPassword ? "text" : "password"} autoComplete="new-password" placeholder={t("signup.Confirm your password")} aria-invalid={Boolean(fieldErrors.confirmPassword)} aria-describedby={fieldErrors.confirmPassword ? "seller-create-confirm-error" : undefined} />
                    <button type="button" className="seller-create-password-toggle" onClick={() => setShowConfirmPassword((current) => !current)} aria-label={showConfirmPassword ? (isIndo ? "Sembunyikan konfirmasi sandi" : "Hide confirmed password") : (isIndo ? "Tampilkan konfirmasi sandi" : "Show confirmed password")} aria-pressed={showConfirmPassword}>{showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button>
                  </div>
                  {fieldErrors.confirmPassword ? <p id="seller-create-confirm-error" className="seller-create-field__error">{fieldErrors.confirmPassword}</p> : null}
                </div>

                <div className="seller-create-rules" id="seller-create-password-rules">
                  {passwordRules.map((rule) => <span className={rule.met ? "is-met" : ""} key={rule.label}><CheckCircle2 size={15} aria-hidden="true" />{rule.label}</span>)}
                </div>

                <div>
                  <label className="seller-create-agreement">
                    <input type="checkbox" checked={agree} onChange={(event) => { setAgree(event.target.checked); clearFieldError("agree"); }} aria-invalid={Boolean(fieldErrors.agree)} aria-describedby={fieldErrors.agree ? "seller-create-agree-error" : undefined} />
                    <span className="seller-create-checkbox" aria-hidden="true"><Check size={13} strokeWidth={3} /></span>
                    <span>
                      {t("signup.I agree to the")}{" "}
                      <a href="/terms-and-conditions" target="_blank" rel="noopener noreferrer">
                        {t("signup.Terms of Service")}
                      </a>{" "}
                      {t("signup.and")}{" "}
                      <a href="/privacy-policy" target="_blank" rel="noopener noreferrer">
                        {t("signup.Privacy Policy")}
                      </a>.
                    </span>
                  </label>
                  {fieldErrors.agree ? <p id="seller-create-agree-error" className="seller-create-field__error">{fieldErrors.agree}</p> : null}
                </div>

                {submitError ? (
                  <div className="seller-create-alert seller-create-alert--error" role="alert">
                    <ShieldCheck size={18} aria-hidden="true" />
                    <div className="flex flex-col gap-1.5">
                      <span>{submitError}</span>
                      {isExistingAccountConflict ? (
                        <Link to="/seller/login" className="inline-flex items-center gap-1 font-semibold underline">
                          {isIndo ? "Masuk ke Seller Center Sekarang" : "Sign in to Seller Center"} <ArrowRight size={14} />
                        </Link>
                      ) : null}
                    </div>
                  </div>
                ) : null}
                {successMessage ? (
                  <div className="seller-create-alert seller-create-alert--success" role="status">
                    <CheckCircle2 size={19} aria-hidden="true" />
                    <span>{successMessage}</span>
                    {pendingVerification ? <button type="button" onClick={continueToVerification}>{t("signup.Continue to email verification")} <ArrowRight size={15} /></button> : null}
                  </div>
                ) : null}

                <button className="seller-create-submit" type="submit" disabled={isSubmitting || cooldownSeconds > 0}>
                  <UserRound size={19} aria-hidden="true" />
                  {isSubmitting
                    ? t("signup.Creating Account...")
                    : buildCooldownButtonLabel(cooldownSeconds, t("signup.Create Account"))}
                </button>
              </form>
            )}

            <div className="seller-create-form-links">
              <p>
                {t("signup.Already have an account?")}{" "}
                <Link to="/seller/login">{t("signup.Back to Login")}</Link>
              </p>
            </div>

            <div className="seller-create-next-step">
              <ShieldCheck size={18} aria-hidden="true" />
              <p><strong>{t("signup.What happens next?")}</strong>{t("signup.Your seller application is reviewed before any store is activated.")}</p>
            </div>
          </div>
        </section>
      </section>

      <section className="seller-create-support">
        <span aria-hidden="true"><Headphones size={25} /></span>
        <p><strong>{t("signup.Need help?")}</strong><small>{t("signup.Our support team is here to help you anytime.")}</small></p>
        <Link to="/contact-us"><Headphones size={18} aria-hidden="true" /> {t("signup.Contact Support")}</Link>
      </section>

      <footer className="seller-create-footer">
        © 2026 {brandDisplayName}. {isIndo ? "Hak cipta dilindungi." : "All rights reserved."}
      </footer>
    </main>
  );
}
