import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { adminResendVerificationSchema } from "@ecommerce/schemas";
import { Mail, Moon, Sun } from "lucide-react";
import { useTranslation } from "react-i18next";
import { resendAdminStaffVerification } from "../../api/adminPublicAuth.ts";
import AuthNotice from "../../components/auth/AuthNotice.jsx";
import useStoreBranding from "../../hooks/useStoreBranding.js";
import { getWorkspaceLogoUrl } from "../../lib/branding.js";
import { useTheme } from "../../theme/ThemeProvider.jsx";
import { getRetryAfterSeconds } from "../../utils/authRateLimit.js";
import { buildCooldownButtonLabel, buildRetryAfterMessage } from "../../utils/authUi.js";

const toFieldErrors = (error) => {
  const flattened =
    error?.flatten?.()?.fieldErrors ||
    error?.response?.data?.errors?.fieldErrors ||
    error?.fieldErrors ||
    {};
  return flattened && typeof flattened === "object" ? flattened : {};
};

const firstFieldError = (fieldErrors, key) =>
  Array.isArray(fieldErrors?.[key]) && fieldErrors[key].length > 0 ? fieldErrors[key][0] : "";

export default function AdminResendVerificationPage() {
  const [searchParams] = useSearchParams();
  const startedAtRef = useRef(Date.now());
  const emailRef = useRef(null);
  const statusRef = useRef(null);
  const { branding } = useStoreBranding();
  const { resolvedTheme, setTheme } = useTheme();
  const { i18n } = useTranslation("admin");
  const isIndo = String(i18n.language || "").toLowerCase().startsWith("id");
  const isDark = resolvedTheme === "dark";

  const [email, setEmail] = useState(String(searchParams.get("email") || "").trim());
  const [honeypot, setHoneypot] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [statusMessage, setStatusMessage] = useState("");
  const [statusTone, setStatusTone] = useState("neutral");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);

  const adminLogoSrc = getWorkspaceLogoUrl("admin", branding?.adminLogoUrl);
  const brandDisplayName = String(branding?.workspaceBrandName || "TP Preneurs").trim();

  useEffect(() => {
    if (cooldownSeconds <= 0) return undefined;
    const timer = window.setTimeout(() => {
      setCooldownSeconds((value) => Math.max(0, value - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [cooldownSeconds]);

  useEffect(() => {
    if (firstFieldError(fieldErrors, "email") && emailRef.current) {
      emailRef.current.focus();
      return;
    }
    if (statusMessage && statusRef.current) {
      statusRef.current.focus();
    }
  }, [fieldErrors, statusMessage]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFieldErrors({});
    setStatusMessage("");
    setStatusTone("neutral");

    const payload = {
      email: email.trim(),
      honeypot,
      startedAt: startedAtRef.current,
    };
    const parsed = adminResendVerificationSchema.safeParse(payload);
    if (!parsed.success) {
      const nextErrors = toFieldErrors(parsed.error);
      if (isIndo && nextErrors.email) {
        nextErrors.email = ["Masukkan alamat email yang valid."];
      }
      setFieldErrors(nextErrors);
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await resendAdminStaffVerification(parsed.data);
      setStatusMessage(
        isIndo
          ? "Jika akun Staff masih menunggu verifikasi email, kami telah mengirimkan tautan verifikasi baru ke kotak masuk Anda."
          : result?.message ||
              "If the account is pending verification, we have sent another verification email."
      );
      setStatusTone("success");
    } catch (error) {
      setFieldErrors(toFieldErrors(error));
      const code = String(error?.response?.data?.code || "").trim();
      const retryAfterSeconds = getRetryAfterSeconds(error);
      setStatusMessage(
        error?.response?.status === 429 && retryAfterSeconds > 0
          ? isIndo
            ? `Terlalu banyak permintaan. Mohon tunggu ${retryAfterSeconds} detik sebelum mencoba kembali.`
            : buildRetryAfterMessage(retryAfterSeconds)
          : code === "REQUEST_REJECTED"
            ? isIndo
              ? "Permintaan terlalu cepat. Mohon tunggu 2 detik lalu coba lagi."
              : "Request submitted too quickly. Please wait 2 seconds and try again."
            : isIndo
              ? "Kami tidak dapat memproses permintaan saat ini. Silakan coba lagi."
              : error?.response?.data?.message || "We couldn't process that request right now."
      );
      setStatusTone("error");
      if (retryAfterSeconds > 0) {
        setCooldownSeconds(retryAfterSeconds);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main
      className={`flex min-h-screen flex-col items-center justify-center px-4 py-10 transition-colors ${
        isDark ? "bg-slate-950 text-slate-100" : "bg-slate-100 text-slate-900"
      }`}
    >
      <div className="mb-4 flex w-full max-w-md items-center justify-between">
        <div className="flex items-center gap-2.5">
          <img
            src={adminLogoSrc}
            alt={brandDisplayName}
            className="h-9 w-auto max-w-[140px] object-contain"
          />
          <div className="leading-tight">
            <strong className="block text-sm font-bold">{brandDisplayName}</strong>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">Admin Workspace</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTheme(isDark ? "light" : "dark")}
            aria-label={isIndo ? "Ubah tema tampilan" : "Toggle theme"}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 shadow-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            {isDark ? <Sun size={16} /> : <Moon size={16} />}
          </button>
          <select
            value={isIndo ? "id" : "en"}
            onChange={(e) => i18n.changeLanguage(e.target.value)}
            aria-label={isIndo ? "Pilih bahasa" : "Select language"}
            className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 shadow-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <option value="en">English</option>
            <option value="id">Indonesia</option>
          </select>
        </div>
      </div>

      <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 shadow-lg dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-2 flex items-center gap-2.5">
          <span
            className="flex h-10 w-10 items-center justify-center rounded-xl text-white"
            style={{ backgroundColor: "#034c85" }}
            aria-hidden="true"
          >
            <Mail size={18} />
          </span>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">
            {isIndo ? "Kirim Ulang Email Verifikasi" : "Resend Verification Email"}
          </h1>
        </div>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
          {isIndo
            ? "Masukkan email pendaftaran Staff Admin Workspace Anda. Demi privasi, kami menampilkan pesan respons yang seragam."
            : "Enter the email used for your Admin Workspace Staff signup. For privacy, we return a generic response."}
        </p>

        <AuthNotice
          id="admin-resend-verification-status"
          tone={statusTone}
          live={statusTone === "error" ? "assertive" : "polite"}
          focusRef={statusRef}
          className="mt-4"
        >
          {statusMessage}
        </AuthNotice>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
          <div className="hidden" aria-hidden="true">
            <label htmlFor="admin-resend-verification-company">Company</label>
            <input
              id="admin-resend-verification-company"
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={honeypot}
              onChange={(event) => setHoneypot(event.target.value)}
            />
          </div>
          <div>
            <label
              htmlFor="admin-resend-verification-email"
              className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400"
            >
              Email
            </label>
            <input
              id="admin-resend-verification-email"
              ref={emailRef}
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 outline-none focus:border-[#034c85] dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              placeholder="staff@tppreneurs.com"
              autoComplete="email"
              required
            />
            {firstFieldError(fieldErrors, "email") ? (
              <p className="mt-2 text-xs text-rose-600 dark:text-rose-400">
                {firstFieldError(fieldErrors, "email")}
              </p>
            ) : (
              <p className="mt-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                {isIndo
                  ? "Pengiriman ulang hanya berlaku untuk akun Staff yang masih menunggu verifikasi email. Akun yang sudah aktif atau ditangguhkan tidak akan menerima email baru."
                  : "Resend only applies to self-signup Staff accounts that are still waiting for email verification. Inactive or already-approved accounts will not receive another verification email."}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting || cooldownSeconds > 0}
            className="w-full rounded-xl px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:opacity-95 disabled:opacity-60"
            style={{ backgroundColor: "#034c85" }}
          >
            {isSubmitting
              ? isIndo
                ? "Mengirim email verifikasi..."
                : "Sending verification email..."
              : buildCooldownButtonLabel(
                  cooldownSeconds,
                  isIndo ? "Kirim Ulang Email Verifikasi" : "Resend verification email"
                )}
          </button>
        </form>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
          <Link to="/admin/login" className="font-semibold hover:text-[#034c85] hover:underline dark:hover:text-sky-400">
            {isIndo ? "Kembali ke Login Admin" : "Back to admin login"}
          </Link>
          <Link to="/admin/create-account" className="font-semibold hover:text-[#034c85] hover:underline dark:hover:text-sky-400">
            {isIndo ? "Buat akun Staff baru" : "Create a new Staff account"}
          </Link>
        </div>
      </section>
    </main>
  );
}
