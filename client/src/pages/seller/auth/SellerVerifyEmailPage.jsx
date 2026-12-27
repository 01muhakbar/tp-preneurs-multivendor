import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  ExternalLink,
  Headphones,
  Inbox,
  LinkIcon,
  Loader2,
  Mail,
  Moon,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Sun,
  UserRound,
  XCircle,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { api } from "../../../api/axios.ts";
import { useSellerAuth } from "../../../auth/authDomainHooks.js";
import { useTheme } from "../../../theme/ThemeProvider.jsx";
import useStoreBranding from "../../../hooks/useStoreBranding.js";
import { getWorkspaceLogoUrl, hasCustomBrandingLogo } from "../../../lib/branding.js";
import { getRetryAfterSeconds } from "../../../utils/authRateLimit.js";
import "./seller-verify-email-2026.css";

const STORE_APPLICATION_PATH = "/seller/store-application?from=seller-verify-email";
const LOGIN_THEN_APPLICATION_PATH =
  "/seller/login?next=/seller/store-application?from=seller-verify-email";

const LS_EMAIL_KEY = "seller_verify_email_address";
const LS_VERIFICATION_ID_KEY = "seller_verify_verification_id";
const RESEND_COOLDOWN_SECONDS = 60;

const maskEmail = (email) => {
  if (!email || typeof email !== "string") return "";
  const at = email.indexOf("@");
  if (at <= 1) return email;
  const local = email.slice(0, at);
  const domain = email.slice(at);
  const keep = Math.min(4, Math.floor(local.length / 2));
  return `${local.slice(0, keep)}${"*".repeat(Math.max(1, local.length - keep))}${domain}`;
};

const getEmailProvider = (email) => {
  if (!email) return null;
  const domain = email.split("@")[1]?.toLowerCase() || "";
  if (domain.includes("gmail") || domain.includes("googlemail"))
    return { label: "Gmail", url: "https://mail.google.com/mail/u/0/#inbox" };
  if (domain.includes("outlook") || domain.includes("hotmail") || domain.includes("live"))
    return { label: "Outlook", url: "https://outlook.live.com/mail/0/inbox" };
  if (domain.includes("yahoo"))
    return { label: "Yahoo Mail", url: "https://mail.yahoo.com/" };
  return null;
};

const readLocalStorage = (key) => {
  try {
    return localStorage.getItem(key) || "";
  } catch {
    return "";
  }
};

const writeLocalStorage = (key, value) => {
  try {
    if (value) localStorage.setItem(key, value);
    else localStorage.removeItem(key);
  } catch {
    /* storage unavailable */
  }
};

export default function SellerVerifyEmailPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { refreshSession } = useSellerAuth();
  const { resolvedTheme, setTheme } = useTheme();
  const { branding } = useStoreBranding();
  const { i18n } = useTranslation("seller");
  const isIndo = String(i18n.language || "").toLowerCase().startsWith("id");
  const cooldownRef = useRef(null);

  const [email] = useState(() => {
    const fromState = location.state?.email;
    const fromParam = searchParams.get("email");
    const fromStorage = readLocalStorage(LS_EMAIL_KEY);
    return (fromState || fromParam || fromStorage || "").trim().toLowerCase();
  });

  const [verificationId, setVerificationId] = useState(() => {
    const fromState =
      location.state?.verificationId ||
      location.state?.pendingRegistration?.verification?.verificationId ||
      location.state?.pendingRegistration?.verificationId;
    const fromStorage = readLocalStorage(LS_VERIFICATION_ID_KEY);
    return fromState || fromStorage || "";
  });

  const deliveryFailedInitial = Boolean(location.state?.deliveryFailed);

  const [otpCode, setOtpCode] = useState("");
  const [otpError, setOtpError] = useState("");
  const [status, setStatus] = useState(deliveryFailedInitial ? "failed" : "sent");
  const [message, setMessage] = useState(() =>
    deliveryFailedInitial
      ? ""
      : isIndo
        ? "Kode verifikasi telah dikirim ke email Anda!"
        : "Verification email sent successfully!"
  );
  const [error, setError] = useState(() =>
    deliveryFailedInitial
      ? isIndo
        ? "Pengiriman email OTP sebelumnya gagal. Klik Kirim Ulang untuk meminta kode baru."
        : "Previous OTP email delivery failed. Click Resend to request a new code."
      : ""
  );
  const [cooldown, setCooldown] = useState(0);
  const [isResending, setIsResending] = useState(false);
  const [isContinuing, setIsContinuing] = useState(false);

  const brandDisplayName = String(branding?.workspaceBrandName || "TP Preneurs").trim();

  const timelineSteps = isIndo
    ? [
        {
          Icon: Inbox,
          title: "Periksa kotak masuk email",
          text: `Cari email dari ${brandDisplayName} di kotak masuk atau folder spam Anda.`,
        },
        {
          Icon: LinkIcon,
          title: "Masukkan kode verifikasi 6 digit",
          text: "Ketik 6 digit kode OTP dari email untuk mengonfirmasi alamat Anda.",
        },
        {
          Icon: UserRound,
          title: "Lanjutkan pengajuan toko",
          text: "Setelah terverifikasi, Anda akan diarahkan ke formulir onboarding Seller.",
        },
      ]
    : [
        {
          Icon: Inbox,
          title: "Check your inbox",
          text: `Look for an email from ${brandDisplayName} in your inbox or spam folder.`,
        },
        {
          Icon: LinkIcon,
          title: "Enter the verification code",
          text: "Type the 6-digit code from the email to confirm your address.",
        },
        {
          Icon: UserRound,
          title: "Continue seller application",
          text: "Once verified, you'll be redirected to continue your seller onboarding.",
        },
      ];

  const continueToApplication = useCallback(async () => {
    try {
      const response = await api.get("/auth/seller/me", {
        withCredentials: true,
        headers: { "X-Auth-Scope": "seller" },
      });
      const user =
        response?.data?.data?.user || response?.data?.user || response?.data?.id;
      navigate(user ? STORE_APPLICATION_PATH : LOGIN_THEN_APPLICATION_PATH, {
        replace: true,
      });
    } catch {
      navigate(LOGIN_THEN_APPLICATION_PATH, { replace: true });
    }
  }, [navigate]);

  useEffect(() => {
    if (email) writeLocalStorage(LS_EMAIL_KEY, email);
  }, [email]);

  useEffect(() => {
    if (verificationId) writeLocalStorage(LS_VERIFICATION_ID_KEY, verificationId);
  }, [verificationId]);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    cooldownRef.current = window.setTimeout(() => {
      setCooldown((v) => Math.max(0, v - 1));
    }, 1000);
    return () => window.clearTimeout(cooldownRef.current);
  }, [cooldown]);

  const handleVerifyOtp = useCallback(async () => {
    if (!verificationId) {
      setOtpError(
        isIndo
          ? "Sesi kode verifikasi belum tersedia. Klik 'Kirim Ulang Email Verifikasi' di bawah untuk mendapatkan kode baru."
          : "Verification session not found. Click 'Resend Verification Email' below to receive a fresh code."
      );
      setStatus("failed");
      return;
    }
    const code = otpCode.trim();
    if (!/^\d{6}$/.test(code)) {
      setOtpError(
        isIndo
          ? "Masukkan 6 digit kode verifikasi yang valid."
          : "Please enter a valid 6-digit verification code."
      );
      return;
    }

    setOtpError("");
    setStatus("verifying");
    setMessage(isIndo ? "Memverifikasi kode Anda..." : "Verifying your code...");
    setError("");

    try {
      const response = await api.post(
        "/auth/register/verify-otp",
        { verificationId, otpCode: code, scope: "seller" },
        {
          withCredentials: true,
          headers: { "X-Auth-Scope": "seller" },
        }
      );
      await refreshSession({}, "seller");
      setStatus("verified");
      setMessage(
        isIndo
          ? "Email berhasil diverifikasi! Mengarahkan ke pengajuan toko..."
          : response?.data?.message || "Your email has been verified successfully!"
      );
      writeLocalStorage(LS_EMAIL_KEY, "");
      writeLocalStorage(LS_VERIFICATION_ID_KEY, "");

      window.setTimeout(() => {
        continueToApplication();
      }, 1500);
    } catch (err) {
      setStatus("failed");
      const codeErr = String(err?.response?.data?.code || "").trim();
      const serverMsg =
        codeErr === "OTP_ATTEMPTS_EXCEEDED"
          ? isIndo
            ? "Terlalu banyak percobaan salah. Silakan kirim ulang kode baru."
            : "Too many attempts. Please request a new code."
          : isIndo
            ? "Kode verifikasi tidak valid atau telah kedaluwarsa."
            : err?.response?.data?.message || "The verification code is invalid or expired.";
      setOtpError(serverMsg);
      setMessage("");
      setError(serverMsg);
    }
  }, [verificationId, otpCode, isIndo, refreshSession, continueToApplication]);

  const handleResend = useCallback(async () => {
    if (isResending || cooldown > 0 || (!verificationId && !email)) return;
    setIsResending(true);
    setError("");
    setOtpError("");

    try {
      const payload = verificationId ? { verificationId } : { email };
      const response = await api.post("/auth/register/resend-otp", payload, {
        withCredentials: true,
        headers: { "X-Auth-Scope": "seller" },
      });

      const pending = response?.data?.data?.pendingRegistration || null;
      const newVerificationId =
        pending?.verification?.verificationId || pending?.verificationId;
      if (newVerificationId) {
        setVerificationId(newVerificationId);
      }

      const nextCooldown =
        Number(pending?.verification?.resendAvailableInSeconds || 0) || RESEND_COOLDOWN_SECONDS;
      setStatus("sent");
      setMessage(
        isIndo
          ? "Kode verifikasi baru telah dikirim ke email Anda."
          : response?.data?.message || "A new verification code has been sent."
      );
      setCooldown(nextCooldown);
    } catch (err) {
      const retryAfter = getRetryAfterSeconds(err);
      const pending = err?.response?.data?.data?.pending || null;
      const recoveredId = pending?.verification?.verificationId || pending?.verificationId;
      if (recoveredId) {
        setVerificationId(recoveredId);
      }
      if (retryAfter > 0) {
        setCooldown(retryAfter);
      }
      setError(
        err?.response?.status === 409
          ? isIndo
            ? "Akun ini sudah aktif. Anda dapat langsung masuk ke Seller Center."
            : "This account is already active. You can sign in to Seller Center now."
          : err?.response?.status === 429
            ? isIndo
              ? `Mohon tunggu ${retryAfter || 60} detik sebelum meminta kode baru.`
              : `Please wait ${retryAfter || 60} seconds before requesting another code.`
            : isIndo
              ? "Gagal mengirim ulang email verifikasi. Silakan coba lagi."
              : err?.response?.data?.message ||
                "Unable to resend verification email. Please try again."
      );
    } finally {
      setIsResending(false);
    }
  }, [isResending, cooldown, verificationId, email, isIndo]);

  const handleContinue = useCallback(async () => {
    setIsContinuing(true);
    try {
      await continueToApplication();
    } finally {
      setIsContinuing(false);
    }
  }, [continueToApplication]);

  const emailProvider = getEmailProvider(email);
  const openEmailUrl = emailProvider?.url || (email ? `mailto:${email}` : "mailto:");
  const openEmailLabel = emailProvider
    ? isIndo
      ? `Buka ${emailProvider.label}`
      : `Open ${emailProvider.label}`
    : isIndo
      ? "Buka Aplikasi Email"
      : "Open Email App";

  const masked = maskEmail(email);
  const isVerified = status === "verified";
  const isVerifying = status === "verifying";

  const statusIcon =
    status === "verified" ? (
      <CheckCircle2 size={18} />
    ) : status === "failed" ? (
      <XCircle size={18} />
    ) : status === "verifying" ? (
      <Loader2 size={18} className="sv-spin" />
    ) : (
      <CheckCircle2 size={18} />
    );

  return (
    <main className="sv-page">
      <section className="sv-shell" aria-labelledby="sv-title">
        <aside className="sv-hero">
          <div className="sv-hero__glow" aria-hidden="true" />

          <div className="sv-brand">
            <span
              className="sv-brand__mark"
              aria-hidden="true"
              style={
                hasCustomBrandingLogo(branding?.sellerLogoUrl)
                  ? { background: "transparent", boxShadow: "none" }
                  : undefined
              }
            >
              {hasCustomBrandingLogo(branding?.sellerLogoUrl) ? (
                <img
                  src={getWorkspaceLogoUrl("seller", branding?.sellerLogoUrl)}
                  alt={`${brandDisplayName} Seller Workspace`}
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

          <div className="sv-hero__content">
            <span className="sv-pill">
              <ShieldCheck size={15} />
              {isIndo ? "Verifikasi Akun" : "Account Verification"}
            </span>

            <h1>
              {isIndo ? "Verifikasi email Anda." : "Verify your email."}
              <br />
              <em>{isIndo ? "Mulai perjalanan Seller Anda." : "Start your seller journey."}</em>
            </h1>

            <p>
              {isIndo
                ? "Kami telah mengirimkan kode verifikasi aman ke alamat email Anda. Periksa kotak masuk dan verifikasi akun Anda untuk melanjutkan onboarding Seller."
                : "We've sent a secure verification code to your email address. Please check your inbox and verify your account before continuing to your seller onboarding."}
            </p>

            <div className="sv-timeline">
              {timelineSteps.map(({ Icon, title, text }) => (
                <div className="sv-timeline__step" key={title}>
                  <span className="sv-timeline__icon" aria-hidden="true">
                    <Icon size={18} strokeWidth={2.2} />
                  </span>
                  <div className="sv-timeline__text">
                    <h3>{title}</h3>
                    <p>{text}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="sv-illustration" aria-hidden="true">
            <div className="sv-scene">
              <div className="sv-scene__platform" />
              <div className="sv-scene__store" />
              <div className="sv-scene__mail" />
              <div className="sv-scene__shield">
                <Check size={18} strokeWidth={3} />
              </div>
            </div>
          </div>

          <div className="sv-wrong-email">
            <span className="sv-wrong-email__icon" aria-hidden="true">
              <Mail size={20} />
            </span>
            <span>
              <strong>{isIndo ? "Salah alamat email?" : "Wrong email address?"}</strong>
              <small>
                {isIndo
                  ? "Perbarui email atau kembali ke pendaftaran akun."
                  : "Update your email or go back to create account."}
              </small>
            </span>
            <Link to="/seller/create-account">
              {isIndo ? "Ubah Email" : "Update Email"} <ArrowRight size={14} />
            </Link>
          </div>
        </aside>

        <section className="sv-form-panel">
          <div className="flex flex-wrap items-center justify-end gap-2">
            <div className="sv-theme" role="group" aria-label={isIndo ? "Pilih tema" : "Choose appearance"}>
              <button
                type="button"
                className={resolvedTheme === "light" ? "is-active" : ""}
                onClick={() => setTheme("light")}
                aria-label={isIndo ? "Tema terang" : "Use light theme"}
                aria-pressed={resolvedTheme === "light"}
              >
                <Sun size={16} aria-hidden="true" /> {isIndo ? "Terang" : "Light"}
              </button>
              <button
                type="button"
                className={resolvedTheme === "dark" ? "is-active" : ""}
                onClick={() => setTheme("dark")}
                aria-label={isIndo ? "Tema gelap" : "Use dark theme"}
                aria-pressed={resolvedTheme === "dark"}
              >
                <Moon size={16} aria-hidden="true" /> {isIndo ? "Gelap" : "Dark"}
              </button>
            </div>
            <select
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              value={isIndo ? "id" : "en"}
              onChange={(e) => i18n.changeLanguage(e.target.value)}
              aria-label={isIndo ? "Pilih bahasa" : "Select language"}
            >
              <option value="en">English</option>
              <option value="id">Indonesia</option>
            </select>
          </div>

          <div className="sv-card">
            <div className="sv-mail-hero" aria-hidden="true">
              <div className="sv-mail-hero__envelope" />
              <div className="sv-mail-hero__badge">
                <Check size={16} strokeWidth={3} />
              </div>
              <div className="sv-mail-hero__dot" />
              <div className="sv-mail-hero__dot" />
              <div className="sv-mail-hero__dot" />
            </div>

            <h2 id="sv-title">{isIndo ? "Verifikasi Email Anda" : "Verify Your Email"}</h2>
            <p>
              {isIndo
                ? "Masukkan kode 6 digit yang dikirim ke email Anda untuk mengaktifkan sesi Seller Workspace."
                : "We sent a verification code to your email address. Please verify your account to continue to Seller Workspace."}
            </p>

            {(message || error) && (
              <div
                className={`sv-status sv-status--${status}`}
                role={status === "failed" ? "alert" : "status"}
              >
                {statusIcon}
                <span>{error || message}</span>
              </div>
            )}

            {masked && (
              <div className="sv-email-card">
                <span className="sv-email-card__icon" aria-hidden="true">
                  <Mail size={20} />
                </span>
                <div className="sv-email-card__details">
                  <small>{isIndo ? "Alamat Email" : "Email Address"}</small>
                  <strong>{masked}</strong>
                </div>
              </div>
            )}

            {!isVerified && (
              <div className="sv-otp-section">
                <label htmlFor="sv-otp-code">
                  {isIndo ? "Masukkan kode verifikasi (6 digit)" : "Enter verification code"}
                </label>
                <input
                  id="sv-otp-code"
                  className={`sv-otp-input${otpError ? " has-error" : ""}`}
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={6}
                  value={otpCode}
                  onChange={(e) => {
                    const val = e.target.value.replace(/\D/g, "").slice(0, 6);
                    setOtpCode(val);
                    if (otpError) setOtpError("");
                    if (status === "failed") setStatus("sent");
                  }}
                  placeholder="000000"
                  autoComplete="one-time-code"
                  aria-invalid={Boolean(otpError)}
                  aria-describedby={otpError ? "sv-otp-error" : undefined}
                  disabled={isVerifying}
                />
                {otpError && (
                  <p className="sv-otp-error" id="sv-otp-error">
                    {otpError}
                  </p>
                )}
                <button
                  type="button"
                  className="sv-otp-submit"
                  onClick={handleVerifyOtp}
                  disabled={isVerifying || otpCode.length !== 6}
                >
                  {isVerifying ? (
                    <>
                      <Loader2 size={17} className="sv-spin" />{" "}
                      {isIndo ? "Memverifikasi..." : "Verifying..."}
                    </>
                  ) : (
                    <>
                      <Check size={17} /> {isIndo ? "Verifikasi Kode" : "Verify Code"}
                    </>
                  )}
                </button>
              </div>
            )}

            <a
              className="sv-btn-primary"
              href={openEmailUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              <Mail size={19} />
              {openEmailLabel}
              <ExternalLink size={14} />
            </a>

            <button
              type="button"
              className="sv-btn-secondary"
              onClick={handleResend}
              disabled={isResending || cooldown > 0 || isVerified || (!verificationId && !email)}
            >
              <RefreshCw size={17} />
              {isResending
                ? isIndo
                  ? "Mengirim..."
                  : "Sending..."
                : !verificationId && email
                  ? isIndo
                    ? "Kirim Kode Verifikasi ke Email Ini"
                    : "Send Verification Code to This Email"
                  : isIndo
                    ? "Kirim Ulang Email Verifikasi"
                    : "Resend Verification Email"}
            </button>

            {cooldown > 0 && (
              <p className="sv-cooldown">
                {isIndo ? "Anda dapat mengirim ulang dalam " : "You can resend again in "}
                <b>{cooldown}s</b>
              </p>
            )}

            <div className="sv-different-email">
              <Link to="/seller/create-account">
                {isIndo ? "Gunakan email lain" : "Use a different email"}
              </Link>
            </div>

            <button
              type="button"
              className="sv-btn-continue"
              onClick={handleContinue}
              disabled={isContinuing}
            >
              {isContinuing ? (
                <>
                  <Loader2 size={17} className="sv-spin" />{" "}
                  {isIndo ? "Memeriksa sesi..." : "Checking session..."}
                </>
              ) : (
                <>
                  {isIndo ? "Lanjutkan Pengajuan Toko" : "Continue Seller Application"}
                  <ArrowRight size={17} />
                </>
              )}
            </button>

            <div className="sv-secure">
              <ShieldCheck size={16} />
              {isIndo
                ? "Verifikasi aman diperlukan untuk onboarding Seller."
                : "Secure verification required for seller onboarding."}
            </div>
          </div>
        </section>
      </section>

      <section className="sv-support">
        <span aria-hidden="true">
          <Headphones size={25} />
        </span>
        <p>
          <strong>{isIndo ? "Butuh bantuan?" : "Need help?"}</strong>
          <small>
            {isIndo
              ? "Tim dukungan kami siap membantu jika Anda mengalami kendala verifikasi email."
              : "Our support team is here to help you with any issues related to email verification."}
          </small>
        </p>
        <Link to="/contact-us">
          <Headphones size={18} aria-hidden="true" />{" "}
          {isIndo ? "Hubungi Bantuan" : "Contact Support"}
        </Link>
      </section>

      <footer className="sv-footer">
        © 2026 {brandDisplayName}. {isIndo ? "Hak cipta dilindungi." : "All rights reserved."}
      </footer>
    </main>
  );
}
