import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowRight, CheckCircle2, Loader2, Moon, ShieldAlert, Sun } from "lucide-react";
import { useTranslation } from "react-i18next";
import { verifyAdminStaffAccount } from "../../api/adminPublicAuth.ts";
import AuthNotice from "../../components/auth/AuthNotice.jsx";
import useStoreBranding from "../../hooks/useStoreBranding.js";
import { getWorkspaceLogoUrl } from "../../lib/branding.js";
import { useTheme } from "../../theme/ThemeProvider.jsx";

export default function AdminVerifyAccountPage() {
  const [searchParams] = useSearchParams();
  const statusRef = useRef(null);
  const requestCacheRef = useRef(new Map());
  const { branding } = useStoreBranding();
  const { resolvedTheme, setTheme } = useTheme();
  const { i18n } = useTranslation("admin");
  const isIndo = String(i18n.language || "").toLowerCase().startsWith("id");
  const isDark = resolvedTheme === "dark";

  const token = String(searchParams.get("token") || "").trim();
  const [statusMessage, setStatusMessage] = useState("");
  const [statusTone, setStatusTone] = useState("neutral");
  const [isVerifying, setIsVerifying] = useState(true);

  const adminLogoSrc = getWorkspaceLogoUrl("admin", branding?.adminLogoUrl);
  const brandDisplayName = String(branding?.workspaceBrandName || "TP Preneurs").trim();

  useEffect(() => {
    let cancelled = false;

    const run = async () => {
      if (!token) {
        setStatusMessage(
          isIndo
            ? "Tautan verifikasi ini tidak lengkap atau tidak valid. Buat akun Staff baru atau minta kirim ulang email verifikasi."
            : "This verification link is incomplete or invalid. Create a new Staff account or request another verification email."
        );
        setStatusTone("error");
        setIsVerifying(false);
        return;
      }

      try {
        let request = requestCacheRef.current.get(token);
        if (!request) {
          request = verifyAdminStaffAccount(token);
          requestCacheRef.current.set(token, request);
        }
        const result = await request;
        if (cancelled) return;
        setStatusMessage(
          isIndo
            ? "Email berhasil diverifikasi! Akun Staff Anda sekarang menunggu persetujuan Admin Workspace sebelum dapat digunakan untuk masuk."
            : result?.message ||
                "Email verified. Your Staff account is now waiting for Admin Workspace approval before you can sign in."
        );
        setStatusTone("warning");
      } catch (error) {
        if (cancelled) return;
        setStatusMessage(
          isIndo
            ? "Tautan verifikasi tidak valid atau telah kedaluwarsa. Silakan minta kirim ulang email verifikasi atau daftar ulang."
            : error?.response?.data?.message ||
                "This verification link is invalid or has expired. Create a new Staff account or request another verification email."
        );
        setStatusTone("error");
      } finally {
        if (!cancelled) {
          setIsVerifying(false);
        }
      }
    };

    run();
    return () => {
      cancelled = true;
    };
  }, [token, isIndo]);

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
        <div className="mb-4 flex items-center gap-3">
          <span
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white"
            style={{ backgroundColor: statusTone === "error" ? "#dc2626" : "#034c85" }}
            aria-hidden="true"
          >
            {isVerifying ? (
              <Loader2 size={20} className="animate-spin" />
            ) : statusTone === "error" ? (
              <ShieldAlert size={20} />
            ) : (
              <CheckCircle2 size={20} />
            )}
          </span>
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">
              {isIndo ? "Verifikasi Akun Staff" : "Verify Staff Account"}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isIndo
                ? "Aktivasi memerlukan verifikasi email & persetujuan Admin."
                : "Activation requires email verification & Admin review."}
            </p>
          </div>
        </div>

        <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          {isIndo
            ? "Akun Staff Admin Workspace hanya akan diaktifkan setelah email terverifikasi dan disetujui oleh Super Admin / Reviewer."
            : "We only activate Admin Workspace Staff accounts after email verification is completed and an Admin Workspace reviewer approves access."}
        </p>

        <AuthNotice
          id="admin-verify-account-status"
          tone={statusTone}
          live={statusTone === "error" ? "assertive" : "polite"}
          focusRef={statusRef}
          className="mt-4"
        >
          {isVerifying
            ? isIndo
              ? "Memverifikasi tautan email Anda..."
              : "Verifying your email..."
            : statusMessage}
        </AuthNotice>

        <div className="mt-6 flex flex-col gap-2.5">
          <Link
            to="/admin/login"
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:opacity-95"
            style={{ backgroundColor: "#034c85" }}
          >
            <span>{isIndo ? "Ke Halaman Login Admin" : "Back to Admin Login"}</span>
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
          <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
            <Link to="/admin/resend-verification" className="font-semibold hover:text-[#034c85] hover:underline dark:hover:text-sky-400">
              {isIndo ? "Kirim ulang email verifikasi" : "Resend verification email"}
            </Link>
            <Link to="/admin/create-account" className="font-semibold hover:text-[#034c85] hover:underline dark:hover:text-sky-400">
              {isIndo ? "Daftar akun Staff lain" : "Create another Staff account"}
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
