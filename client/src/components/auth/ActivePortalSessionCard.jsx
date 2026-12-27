import { ArrowRight, LogOut, ShieldCheck, UserRound } from "lucide-react";

const getInitials = (name, email) => {
  const source = String(name || email || "U").trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
};

export default function ActivePortalSessionCard({
  portalLabel,
  user,
  isIndo = false,
  continueLabel,
  onContinue,
  onSwitchAccount,
  switching = false,
  otherPortalNote,
}) {
  const displayName = String(user?.name || "").trim() || (isIndo ? "Pengguna Aktif" : "Active User");
  const displayEmail = String(user?.email || "").trim();
  const displayRole = String(user?.role || "").trim().replace(/_/g, " ");
  const initials = getInitials(displayName, displayEmail);

  return (
    <div
      className="rounded-2xl border border-sky-200/80 bg-sky-50/70 p-4 text-slate-900 shadow-sm dark:border-sky-500/30 dark:bg-slate-900/80 dark:text-slate-100"
      role="region"
      aria-label={isIndo ? "Sesi aktif saat ini" : "Current active session"}
    >
      <div className="flex items-start gap-3">
        <div
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-sm font-bold text-white shadow-sm"
          style={{ background: "linear-gradient(135deg, #034c85 0%, #fe6f05 100%)" }}
          aria-hidden="true"
        >
          {initials || <UserRound size={18} />}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300">
              <ShieldCheck size={12} aria-hidden="true" />
              {isIndo ? `Sesi ${portalLabel} Aktif` : `Active ${portalLabel} Session`}
            </span>
            {displayRole ? (
              <span className="rounded-full bg-slate-200/80 px-2 py-0.5 text-[11px] font-medium capitalize text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                {displayRole}
              </span>
            ) : null}
          </div>
          <p className="mt-1.5 truncate text-sm font-bold text-slate-900 dark:text-white">
            {displayName}
          </p>
          {displayEmail ? (
            <p className="truncate text-xs text-slate-600 dark:text-slate-300">{displayEmail}</p>
          ) : null}
        </div>
      </div>

      <p className="mt-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
        {otherPortalNote ||
          (isIndo
            ? "Anda sudah masuk di portal ini. Lanjutkan ke dashboard atau keluar untuk masuk dengan akun lain tanpa mengganggu sesi portal lain di browser ini."
            : "You are already signed in to this portal. Continue to your dashboard or sign out to switch accounts without affecting other portals in this browser.")}
      </p>

      <div className="mt-4 flex flex-col gap-2.5">
        <button
          type="button"
          onClick={onContinue}
          disabled={switching}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:opacity-95 disabled:opacity-60"
          style={{ backgroundColor: "#034c85" }}
        >
          <span>{continueLabel || (isIndo ? "Lanjutkan ke Dashboard" : "Continue to Dashboard")}</span>
          <ArrowRight size={16} aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={onSwitchAccount}
          disabled={switching}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-orange-400 hover:text-orange-600 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-orange-500 dark:hover:text-orange-400"
        >
          <LogOut size={15} aria-hidden="true" />
          <span>
            {switching
              ? isIndo
                ? "Mengeluarkan sesi..."
                : "Signing out..."
              : isIndo
                ? "Keluar & Masuk dengan Akun Lain"
                : "Sign Out & Switch Account"}
          </span>
        </button>
      </div>
    </div>
  );
}
