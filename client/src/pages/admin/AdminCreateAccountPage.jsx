import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { adminStaffSignupSchema } from "@ecommerce/schemas";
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
  Sparkles,
  Sun,
  UserPlus,
  UsersRound,
} from "lucide-react";
import { registerAdminStaffAccount } from "../../api/adminPublicAuth.ts";
import { useAdminAuth } from "../../auth/authDomainHooks.js";
import ActivePortalSessionCard from "../../components/auth/ActivePortalSessionCard.jsx";
import useStoreBranding from "../../hooks/useStoreBranding.js";
import { getWorkspaceLogoUrl } from "../../lib/branding.js";
import { useTheme } from "../../theme/ThemeProvider.jsx";
import { useTranslation } from "react-i18next";
import { getRetryAfterSeconds } from "../../utils/authRateLimit.js";
import {
  buildCooldownButtonLabel,
  buildRetryAfterMessage,
} from "../../utils/authUi.js";
import "./admin-create-account-2026.css";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const getFeatures = (t) => [
  {
    title: t("signup.Verified Access"),
    description: t("signup.Only authorized admins can access the system."),
    Icon: ShieldCheck,
  },
  {
    title: t("signup.Role-ready Setup"),
    description: t("signup.Assign roles and permissions after approval."),
    Icon: UsersRound,
  },
  {
    title: t("signup.Secure Credentials"),
    description: t("signup.Strong passwords and encryption keep data safe."),
    Icon: LockKeyhole,
  },
];

const EMPTY_FORM = {
  name: "",
  email: "",
  phoneNumber: "",
  password: "",
  passwordConfirm: "",
  honeypot: "",
};

const toFieldErrors = (error) => {
  const flattened =
    error?.flatten?.()?.fieldErrors ||
    error?.response?.data?.errors?.fieldErrors ||
    error?.fieldErrors ||
    {};
  return flattened && typeof flattened === "object" ? flattened : {};
};

const firstFieldError = (fieldErrors, key) => {
  const error = fieldErrors?.[key];
  if (Array.isArray(error)) return error[0] || "";
  return typeof error === "string" ? error : "";
};

const getLocalPhoneDigits = (phone) => {
  let digits = String(phone || "").replace(/\D/g, "");
  if (digits.startsWith("62")) digits = digits.slice(2);
  if (digits.startsWith("0")) digits = digits.slice(1);
  return digits;
};

const getNormalizedPhoneNumber = (phone) => `+62${getLocalPhoneDigits(phone)}`;

const validateForm = (form, termsAccepted, t) => {
  const errors = {};
  const name = form.name.trim();
  const email = form.email.trim();
  const phoneDigits = getLocalPhoneDigits(form.phoneNumber);

  if (!name) {
    errors.name = [t("signup.Full name is required.")];
  } else if (name.length < 3) {
    errors.name = [t("signup.Use at least 3 characters for your full name.")];
  }

  if (!email) {
    errors.email = [t("signup.Email is required.")];
  } else if (!EMAIL_PATTERN.test(email)) {
    errors.email = [t("signup.Enter a valid email address.")];
  }

  if (!phoneDigits) {
    errors.phoneNumber = [t("signup.WhatsApp or phone number is required.")];
  } else if (!/^8[1-9]\d{6,11}$/.test(phoneDigits)) {
    errors.phoneNumber = [t("signup.Enter a valid Indonesian mobile number.")];
  }

  if (!form.password) {
    errors.password = [t("signup.Password is required.")];
  } else if (form.password.length < 8) {
    errors.password = [t("signup.Password must contain at least 8 characters.")];
  } else if (!/[A-Za-z]/.test(form.password) || !/\d/.test(form.password)) {
    errors.password = [t("signup.Password must contain at least 1 letter and 1 number.")];
  }

  if (!form.passwordConfirm) {
    errors.passwordConfirm = [t("signup.Confirm your password.")];
  } else if (form.passwordConfirm !== form.password) {
    errors.passwordConfirm = [t("signup.Passwords do not match.")];
  }

  if (!termsAccepted) {
    errors.termsAccepted = [t("signup.Accept the Terms of Service and Privacy Policy to continue.")];
  }

  return errors;
};

const getPasswordStrength = (password, t) => {
  const value = String(password || "");
  if (!value) {
    return {
      score: 0,
      label: t("signup.Not set"),
      helper: t("signup.Use at least 8 characters, including at least 1 letter and 1 number."),
    };
  }

  let score = 0;
  if (value.length >= 8) score += 1;
  if (/[A-Za-z]/.test(value) && /\d/.test(value)) score += 1;
  if (/[a-z]/.test(value) && /[A-Z]/.test(value)) score += 1;
  if (/[^A-Za-z0-9]/.test(value) || value.length >= 12) score += 1;

  if (score === 1) {
    return { score, label: t("signup.Weak"), helper: t("signup.Add length and mix letters with numbers.") };
  }
  if (score < 4) {
    return { score, label: t("signup.Good"), helper: t("signup.Good start. Uppercase letters or symbols make it stronger.") };
  }
  return { score, label: t("signup.Strong"), helper: t("signup.Strong password.") };
};

function AdminSignupBrand({ logoSrc, brandName = "TP Preneurs", compact = false }) {
  return (
    <div className={`admin-signup-2026__brand${compact ? " is-compact" : ""}`}>
      <span className="admin-signup-2026__brand-mark">
        <img src={logoSrc} alt="" />
      </span>
      <span className="admin-signup-2026__brand-copy">
        <strong>{brandName}</strong>
        <small>Admin Workspace</small>
      </span>
    </div>
  );
}

function FieldError({ id, message }) {
  if (!message) return null;
  return (
    <p className="admin-signup-2026__field-error" id={id} role="alert">
      {message}
    </p>
  );
}

export default function AdminCreateAccountPage() {
  const navigate = useNavigate();
  const startedAtRef = useRef(Date.now());
  const statusRef = useRef(null);
  const fieldRefs = useRef({});
  const {
    user: adminUser,
    isAuthenticated,
    isAdminRole,
    isLoading: isAdminAuthLoading,
    logout,
  } = useAdminAuth();
  const { branding } = useStoreBranding();
  const { resolvedTheme, setTheme } = useTheme();
  const { i18n, t } = useTranslation("admin");
  const isIndo = String(i18n.language || "").toLowerCase().startsWith("id");
  const [form, setForm] = useState(EMPTY_FORM);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [statusMessage, setStatusMessage] = useState("");
  const [statusTone, setStatusTone] = useState("neutral");
  const [isExistingAccountConflict, setIsExistingAccountConflict] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSwitchingAccount, setIsSwitchingAccount] = useState(false);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);
  const [showPassword, setShowPassword] = useState(false);
  const [showPasswordConfirm, setShowPasswordConfirm] = useState(false);
  const [registrationComplete, setRegistrationComplete] = useState(false);
  const [registeredEmail, setRegisteredEmail] = useState("");

  const isDark = resolvedTheme === "dark";
  const adminLogoSrc = getWorkspaceLogoUrl("admin", branding?.adminLogoUrl);
  const brandDisplayName = String(branding?.workspaceBrandName || "TP Preneurs").trim();
  const hasActiveAdminSession =
    !isAdminAuthLoading && isAuthenticated && isAdminRole && Boolean(adminUser) && !registrationComplete;
  const passwordStrength = useMemo(
    () => getPasswordStrength(form.password, t),
    [form.password, t]
  );
  const validationErrors = useMemo(
    () => validateForm(form, termsAccepted, t),
    [form, termsAccepted, t]
  );

  const handleSwitchAdminAccount = async () => {
    setIsSwitchingAccount(true);
    setStatusMessage("");
    setStatusTone("neutral");
    setFieldErrors({});
    setIsExistingAccountConflict(false);
    try {
      await logout("admin");
      startedAtRef.current = Date.now();
      setStatusMessage(
        isIndo
          ? "Anda telah keluar dari sesi Admin sebelumnya. Silakan lengkapi data untuk mendaftarkan akun Staff baru."
          : "Signed out of your previous Admin session. You can now register a new Staff account."
      );
      setStatusTone("success");
    } finally {
      setIsSwitchingAccount(false);
    }
  };

  useEffect(() => {
    if (cooldownSeconds <= 0) return undefined;
    const timer = window.setTimeout(() => {
      setCooldownSeconds((value) => Math.max(0, value - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [cooldownSeconds]);

  const focusFirstError = (errors) => {
    const firstErrorKey = Object.keys(errors).find((key) => firstFieldError(errors, key));
    if (!firstErrorKey) return false;
    window.requestAnimationFrame(() => fieldRefs.current[firstErrorKey]?.focus());
    return true;
  };

  const focusStatus = () => {
    window.requestAnimationFrame(() => statusRef.current?.focus());
  };

  const setField = (key, value) => {
    let sanitizedValue = value;
    if (key === "phoneNumber") {
      sanitizedValue = String(value || "").replace(/\s+/g, "");
      if (sanitizedValue.startsWith("+62")) {
        sanitizedValue = sanitizedValue.slice(3);
      } else if (sanitizedValue.startsWith("62") && sanitizedValue.length > 3) {
        sanitizedValue = sanitizedValue.slice(2);
      }
    }
    setForm((current) => ({ ...current, [key]: sanitizedValue }));
    setIsExistingAccountConflict(false);
    setFieldErrors((current) => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  };

  const handleFieldBlur = (key) => {
    setTouched((current) => ({ ...current, [key]: true }));
    setFieldErrors((current) => {
      const next = { ...current };
      const error = validateForm(form, termsAccepted, t)[key];
      if (error) next[key] = error;
      else delete next[key];
      return next;
    });
  };

  const handleTermsChange = (event) => {
    const checked = event.target.checked;
    setTermsAccepted(checked);
    setTouched((current) => ({ ...current, termsAccepted: true }));
    setFieldErrors((current) => {
      const next = { ...current };
      if (checked) delete next.termsAccepted;
      else next.termsAccepted = validationErrors.termsAccepted;
      return next;
    });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const allTouched = {
      name: true,
      email: true,
      phoneNumber: true,
      password: true,
      passwordConfirm: true,
      termsAccepted: true,
    };
    setTouched(allTouched);
    setStatusMessage("");
    setStatusTone("neutral");
    setIsExistingAccountConflict(false);

    const frontendErrors = validateForm(form, termsAccepted, t);
    if (Object.keys(frontendErrors).length > 0) {
      setFieldErrors(frontendErrors);
      focusFirstError(frontendErrors);
      return;
    }

    const normalizedEmail = form.email.trim().toLowerCase();
    const payload = {
      name: form.name.trim(),
      email: normalizedEmail,
      phoneNumber: getNormalizedPhoneNumber(form.phoneNumber),
      password: form.password,
      passwordConfirm: form.passwordConfirm,
      honeypot: form.honeypot,
      startedAt: startedAtRef.current,
    };
    const parsed = adminStaffSignupSchema.safeParse(payload);
    if (!parsed.success) {
      const schemaFieldErrors = toFieldErrors(parsed.error);
      setFieldErrors(schemaFieldErrors);
      focusFirstError(schemaFieldErrors);
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await registerAdminStaffAccount(parsed.data);
      setRegisteredEmail(normalizedEmail);
      setRegistrationComplete(true);
      setStatusMessage(
        result?.message ||
          t("signup.Check your email to verify your staff account. Admin Workspace will review access after verification.")
      );
      setStatusTone("success");
      setForm((current) => ({ ...current, password: "", passwordConfirm: "" }));
      focusStatus();
    } catch (error) {
      const errorCode = String(error?.response?.data?.code || "").trim();
      const status = Number(error?.response?.status || 0);
      const rawBackendFieldErrors = toFieldErrors(error);
      const localizedErrors = { ...rawBackendFieldErrors };

      if (isIndo && localizedErrors.email) {
        localizedErrors.email = [
          status === 409 || errorCode === "CONTACT_UNAVAILABLE"
            ? "Alamat email ini sudah terdaftar pada akun lain."
            : "Masukkan alamat email yang valid.",
        ];
      }
      if (isIndo && localizedErrors.phoneNumber) {
        localizedErrors.phoneNumber = [
          status === 409 || errorCode === "CONTACT_UNAVAILABLE"
            ? "Nomor WhatsApp / telepon ini sudah terdaftar pada akun lain."
            : "Masukkan nomor telepon Indonesia yang valid.",
        ];
      }

      setFieldErrors(localizedErrors);
      const retryAfterSeconds = getRetryAfterSeconds(error);
      if (status === 409 || errorCode === "CONTACT_UNAVAILABLE") {
        setIsExistingAccountConflict(true);
      }

      let nextStatusMessage =
        error?.response?.data?.message || t("signup.We could not create this account right now.");
      if (status === 429 && retryAfterSeconds > 0) {
        nextStatusMessage = isIndo
          ? `Terlalu banyak percobaan pendaftaran. Mohon tunggu ${retryAfterSeconds} detik sebelum mencoba kembali.`
          : buildRetryAfterMessage(retryAfterSeconds);
      } else if (errorCode === "REQUEST_REJECTED") {
        nextStatusMessage = isIndo
          ? "Permintaan terlalu cepat atau tidak dapat diproses. Mohon tunggu 2 detik lalu coba kembali."
          : "Request submitted too quickly. Please wait 2 seconds and try again.";
      } else if (status === 409 || errorCode === "CONTACT_UNAVAILABLE") {
        nextStatusMessage = isIndo
          ? localizedErrors.phoneNumber
            ? "Nomor telepon ini sudah terdaftar pada akun lain. Gunakan nomor lain atau masuk ke akun Anda."
            : "Alamat email ini sudah terdaftar pada akun lain. Gunakan email lain atau masuk ke Admin Workspace."
          : error?.response?.data?.message ||
            "This email or phone number is already registered to another account.";
      }

      setStatusMessage(nextStatusMessage);
      setStatusTone("error");
      if (retryAfterSeconds > 0) setCooldownSeconds(retryAfterSeconds);
      if (!focusFirstError(localizedErrors)) focusStatus();
    } finally {
      setIsSubmitting(false);
    }
  };

  const visibleError = (key) =>
    touched[key] || firstFieldError(fieldErrors, key)
      ? firstFieldError(fieldErrors, key)
      : "";

  return (
    <main
      className={`admin-signup-2026${isDark ? " admin-signup-2026--dark" : ""}`}
    >
      <div className="admin-create-topbar">
        <button
          className="admin-create-icon-btn"
          type="button"
          onClick={() => setTheme(isDark ? "light" : "dark")}
          aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
          title={isDark ? "Switch to light mode" : "Switch to dark mode"}
        >
          {isDark ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}
        </button>
        <select
          className="admin-create-lang-select"
          value={i18n.language?.startsWith("id") ? "id" : "en"}
          onChange={(e) => i18n.changeLanguage(e.target.value)}
          aria-label="Select language"
        >
          <option value="en">English</option>
          <option value="id">Indonesia</option>
        </select>
      </div>

      <div className="admin-signup-2026__shell">
        <section className="admin-signup-2026__hero" aria-labelledby="admin-signup-hero-title">
          <AdminSignupBrand logoSrc={adminLogoSrc} brandName={brandDisplayName} />

          <div className="admin-signup-2026__hero-copy">
            <span className="admin-signup-2026__eyebrow">
              <ShieldCheck size={15} aria-hidden="true" />
              {t("signup.Staff Signup")}
            </span>
            <h1 id="admin-signup-hero-title">
              {t("signup.Build your")} <span>{t("signup.admin")}</span> {t("signup.team")}
            </h1>
            <p>{t("signup.Create secure admin accounts and get your team ready to manage the platform.")}</p>
          </div>

          <div className="admin-signup-2026__features">
            {getFeatures(t).map(({ title, description, Icon }) => (
              <article className="admin-signup-2026__feature" key={title}>
                <span aria-hidden="true"><Icon size={21} strokeWidth={2.2} /></span>
                <div>
                  <strong>{title}</strong>
                  <small>{description}</small>
                </div>
              </article>
            ))}
          </div>

          <div className="admin-signup-2026__art" aria-hidden="true">
            <span className="admin-signup-2026__art-orbit is-left" />
            <span className="admin-signup-2026__art-orbit is-right" />
            <div className="admin-signup-2026__art-sidebar">
              <Sparkles size={19} />
              <UsersRound size={19} />
              <BarChart3 size={19} />
            </div>
            <div className="admin-signup-2026__identity-card">
              <div className="admin-signup-2026__avatar">
                <span />
                <i />
              </div>
              <b />
              <b />
              <div className="admin-signup-2026__identity-dots"><i /><i /><i /></div>
              <span className="admin-signup-2026__add-user"><UserPlus size={31} /></span>
            </div>
            <div className="admin-signup-2026__credential-card">
              <LockKeyhole size={17} />
              <span>••••••••</span>
              <i />
            </div>
            <div className="admin-signup-2026__chart-card">
              <BarChart3 size={44} />
            </div>
            <div className="admin-signup-2026__shield-card">
              <ShieldCheck size={54} />
            </div>
          </div>
        </section>

        <section className="admin-signup-2026__form-panel" aria-labelledby="admin-signup-title">
          <div className="admin-signup-2026__mobile-brand">
            <AdminSignupBrand logoSrc={adminLogoSrc} brandName={brandDisplayName} compact />
          </div>

          <div className="admin-signup-2026__card">
            {hasActiveAdminSession ? (
              <div className="space-y-4">
                <div className="admin-signup-2026__card-heading">
                  <p className="admin-signup-2026__card-kicker">{t("signup.Admin onboarding")}</p>
                  <h2 id="admin-signup-title">{t("signup.Create account")}</h2>
                  <p className="admin-signup-2026__card-intro">
                    {isIndo
                      ? "Anda sedang masuk ke Admin Workspace di browser ini."
                      : "You are currently signed in to Admin Workspace in this browser."}
                  </p>
                </div>
                <ActivePortalSessionCard
                  portalLabel="Admin"
                  user={adminUser}
                  isIndo={isIndo}
                  continueLabel={isIndo ? "Lanjutkan ke Dashboard Admin" : "Continue to Admin Dashboard"}
                  onContinue={() => navigate("/admin/dashboard", { replace: true })}
                  onSwitchAccount={handleSwitchAdminAccount}
                  switching={isSwitchingAccount}
                  otherPortalNote={
                    isIndo
                      ? "Untuk mendaftarkan akun Staff baru, keluar terlebih dahulu dari sesi Admin ini. Sesi Pembeli atau Seller di tab lain tidak akan terpengaruh."
                      : "To register a new Staff account, sign out of this Admin session first. Any active Buyer or Seller sessions in other tabs stay untouched."
                  }
                />
              </div>
            ) : registrationComplete ? (
              <div className="admin-signup-2026__success">
                <span className="admin-signup-2026__success-icon" aria-hidden="true">
                  <CheckCircle2 size={36} />
                </span>
                <p className="admin-signup-2026__card-kicker">{t("signup.Verification required")}</p>
                <h2 id="admin-signup-title">{t("signup.Check your email")}</h2>
                <p className="admin-signup-2026__card-intro">
                  {t("signup.We sent the next step to")} <strong>{registeredEmail}</strong>.
                </p>
                <div
                  id="admin-create-account-status"
                  ref={statusRef}
                  className="admin-signup-2026__notice is-success"
                  tabIndex={-1}
                  role="status"
                >
                  <ShieldCheck size={18} aria-hidden="true" />
                  <span>{statusMessage}</span>
                </div>
                <Link className="admin-signup-2026__primary-link" to="/admin/login">
                  {t("signup.Continue to login")} <ArrowRight size={18} aria-hidden="true" />
                </Link>
                <Link
                  className="admin-signup-2026__secondary-link"
                  to={`/admin/resend-verification?email=${encodeURIComponent(registeredEmail)}`}
                >
                  {t("signup.Resend verification email")}
                </Link>
              </div>
            ) : (
              <>
                <div className="admin-signup-2026__card-heading">
                  <p className="admin-signup-2026__card-kicker">{t("signup.Admin onboarding")}</p>
                  <h2 id="admin-signup-title">{t("signup.Create account")}</h2>
                  <p className="admin-signup-2026__card-intro">
                    {t("signup.Request access to the admin workspace.")}
                  </p>
                </div>

                {statusMessage ? (
                  <div
                    id="admin-create-account-status"
                    ref={statusRef}
                    className={`admin-signup-2026__notice is-${statusTone}`}
                    tabIndex={-1}
                    role={statusTone === "error" ? "alert" : "status"}
                  >
                    <ShieldCheck size={18} aria-hidden="true" />
                    <div className="flex flex-col gap-1">
                      <span>{statusMessage}</span>
                      {isExistingAccountConflict ? (
                        <Link to="/admin/login" className="inline-flex items-center gap-1 font-semibold underline">
                          {isIndo ? "Masuk ke Admin Workspace" : "Sign in to Admin Workspace"}{" "}
                          <ArrowRight size={14} aria-hidden="true" />
                        </Link>
                      ) : null}
                    </div>
                  </div>
                ) : null}

                <form className="admin-signup-2026__form" onSubmit={handleSubmit} noValidate>
                  <div className="admin-signup-2026__honeypot" aria-hidden="true">
                    <label htmlFor="admin-create-account-company">{t("signup.Company", { defaultValue: "Company" })}</label>
                    <input
                      id="admin-create-account-company"
                      type="text"
                      tabIndex={-1}
                      autoComplete="off"
                      value={form.honeypot}
                      onChange={(event) => setField("honeypot", event.target.value)}
                    />
                  </div>

                  <div className="admin-signup-2026__row">
                    <div className="admin-signup-2026__field">
                      <label htmlFor="admin-create-account-name">{t("signup.Full name")}</label>
                      <div className={`admin-signup-2026__input${visibleError("name") ? " has-error" : ""}`}>
                        <UserPlus size={18} aria-hidden="true" />
                        <input
                          id="admin-create-account-name"
                          ref={(node) => { fieldRefs.current.name = node; }}
                          type="text"
                          value={form.name}
                          onChange={(event) => setField("name", event.target.value)}
                          onBlur={() => handleFieldBlur("name")}
                          placeholder={t("signup.Enter full name")}
                          autoComplete="name"
                          aria-invalid={Boolean(visibleError("name"))}
                          aria-describedby={visibleError("name") ? "admin-create-account-name-error" : undefined}
                          required
                        />
                      </div>
                      <FieldError id="admin-create-account-name-error" message={visibleError("name")} />
                    </div>

                    <div className="admin-signup-2026__field">
                      <label htmlFor="admin-create-account-email">{t("signup.Email")}</label>
                      <div className={`admin-signup-2026__input${visibleError("email") ? " has-error" : ""}`}>
                        <Mail size={18} aria-hidden="true" />
                        <input
                          id="admin-create-account-email"
                          ref={(node) => { fieldRefs.current.email = node; }}
                          type="email"
                          value={form.email}
                          onChange={(event) => setField("email", event.target.value)}
                          onBlur={() => handleFieldBlur("email")}
                          placeholder={t("signup.Enter email address")}
                          autoComplete="email"
                          aria-invalid={Boolean(visibleError("email"))}
                          aria-describedby={visibleError("email") ? "admin-create-account-email-error" : undefined}
                          required
                        />
                      </div>
                      <FieldError id="admin-create-account-email-error" message={visibleError("email")} />
                    </div>
                  </div>

                  <div className="admin-signup-2026__field">
                    <label htmlFor="admin-create-account-phone">{t("signup.WhatsApp / phone number")}</label>
                    <div className={`admin-signup-2026__phone${visibleError("phoneNumber") ? " has-error" : ""}`}>
                      <span className="admin-signup-2026__country" aria-label="Indonesia country code">
                        <i aria-hidden="true"><b /><b /></i>
                        <strong>+62</strong>
                      </span>
                      <input
                        id="admin-create-account-phone"
                        ref={(node) => { fieldRefs.current.phoneNumber = node; }}
                        type="tel"
                        inputMode="tel"
                        value={form.phoneNumber}
                        onChange={(event) => setField("phoneNumber", event.target.value)}
                        onBlur={() => handleFieldBlur("phoneNumber")}
                        placeholder="812 3456 7890"
                        autoComplete="tel"
                        aria-invalid={Boolean(visibleError("phoneNumber"))}
                        aria-describedby={visibleError("phoneNumber") ? "admin-create-account-phone-error" : undefined}
                        required
                      />
                      <Phone size={18} aria-hidden="true" />
                    </div>
                    <FieldError id="admin-create-account-phone-error" message={visibleError("phoneNumber")} />
                  </div>

                  <div className="admin-signup-2026__field">
                    <label htmlFor="admin-create-account-password">{t("signup.Password")}</label>
                    <div className={`admin-signup-2026__input${visibleError("password") ? " has-error" : ""}`}>
                      <LockKeyhole size={18} aria-hidden="true" />
                      <input
                        id="admin-create-account-password"
                        ref={(node) => { fieldRefs.current.password = node; }}
                        type={showPassword ? "text" : "password"}
                        value={form.password}
                        onChange={(event) => setField("password", event.target.value)}
                        onBlur={() => handleFieldBlur("password")}
                        placeholder={t("signup.Create a strong password")}
                        autoComplete="new-password"
                        aria-invalid={Boolean(visibleError("password"))}
                        aria-describedby={visibleError("password") ? "admin-create-account-password-error" : "admin-password-strength"}
                        required
                      />
                      <button
                        type="button"
                        className="admin-signup-2026__password-toggle"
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
                      >
                        {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                      </button>
                    </div>
                    <div
                      className={`admin-signup-2026__strength is-score-${passwordStrength.score}`}
                      id="admin-password-strength"
                      role="status"
                      aria-live="polite"
                    >
                      <div><span>{t("signup.Password strength")}</span><strong>{passwordStrength.label}</strong></div>
                      <div className="admin-signup-2026__strength-bars" aria-hidden="true">
                        {[1, 2, 3, 4].map((bar) => <i className={bar <= passwordStrength.score ? "is-active" : ""} key={bar} />)}
                      </div>
                      <small>{passwordStrength.helper}</small>
                    </div>
                    <FieldError id="admin-create-account-password-error" message={visibleError("password")} />
                  </div>

                  <div className="admin-signup-2026__field">
                    <label htmlFor="admin-create-account-password-confirm">{t("signup.Confirm password")}</label>
                    <div className={`admin-signup-2026__input${visibleError("passwordConfirm") ? " has-error" : ""}`}>
                      <LockKeyhole size={18} aria-hidden="true" />
                      <input
                        id="admin-create-account-password-confirm"
                        ref={(node) => { fieldRefs.current.passwordConfirm = node; }}
                        type={showPasswordConfirm ? "text" : "password"}
                        value={form.passwordConfirm}
                        onChange={(event) => setField("passwordConfirm", event.target.value)}
                        onBlur={() => handleFieldBlur("passwordConfirm")}
                        placeholder={t("signup.Repeat your password")}
                        autoComplete="new-password"
                        aria-invalid={Boolean(visibleError("passwordConfirm"))}
                        aria-describedby={visibleError("passwordConfirm") ? "admin-create-account-password-confirm-error" : undefined}
                        required
                      />
                      <button
                        type="button"
                        className="admin-signup-2026__password-toggle"
                        onClick={() => setShowPasswordConfirm((current) => !current)}
                        aria-label={
                          showPasswordConfirm
                            ? isIndo
                              ? "Sembunyikan konfirmasi sandi"
                              : "Hide password confirmation"
                            : isIndo
                              ? "Tampilkan konfirmasi sandi"
                              : "Show password confirmation"
                        }
                        aria-pressed={showPasswordConfirm}
                      >
                        {showPasswordConfirm ? <EyeOff size={18} /> : <Eye size={18} />}
                      </button>
                    </div>
                    <FieldError id="admin-create-account-password-confirm-error" message={visibleError("passwordConfirm")} />
                  </div>

                  <label className="admin-signup-2026__terms">
                    <input
                      ref={(node) => { fieldRefs.current.termsAccepted = node; }}
                      type="checkbox"
                      checked={termsAccepted}
                      onChange={handleTermsChange}
                      aria-invalid={Boolean(visibleError("termsAccepted"))}
                      aria-describedby={visibleError("termsAccepted") ? "admin-create-account-terms-error" : undefined}
                    />
                    <span aria-hidden="true"><Check size={13} strokeWidth={3} /></span>
                    <small>
                      {t("signup.I agree to the")}{" "}
                      <a href="/terms-and-conditions" target="_blank" rel="noopener noreferrer">
                        {t("signup.Terms of Service")}
                      </a>{" "}
                      {t("signup.and")}{" "}
                      <a href="/privacy-policy" target="_blank" rel="noopener noreferrer">
                        {t("signup.Privacy Policy")}
                      </a>.
                    </small>
                  </label>
                  <FieldError id="admin-create-account-terms-error" message={visibleError("termsAccepted")} />

                  <button
                    className="admin-signup-2026__submit"
                    type="submit"
                    disabled={isSubmitting || cooldownSeconds > 0}
                    aria-busy={isSubmitting}
                  >
                    <span>
                      {isSubmitting
                        ? t("signup.Creating account...")
                        : buildCooldownButtonLabel(cooldownSeconds, t("signup.Create account"))}
                    </span>
                    <ArrowRight size={19} aria-hidden="true" />
                  </button>
                </form>

                <div className="admin-signup-2026__card-footer">
                  <p>{t("signup.Already have an account?")} <Link to="/admin/login">{t("signup.Login")}</Link></p>
                  <Link to="/contact-us">
                    <Headphones size={16} aria-hidden="true" /> {t("signup.Need help? Contact support")}
                  </Link>
                </div>
              </>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
