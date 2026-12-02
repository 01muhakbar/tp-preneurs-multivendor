import { useEffect, useMemo, useState } from "react";
import {
  Clock3,
  Headphones,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Store,
  Wrench,
} from "lucide-react";
import useStoreBranding from "../../hooks/useStoreBranding.js";
import { getClientLogoUrl, getWorkspaceLogoUrl } from "../../lib/branding.js";

const formatEstimatedDate = (isoString) => {
  if (!isoString) return "";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
};

const formatRemaining = (targetMs, nowMs) => {
  const diff = Math.max(0, targetMs - nowMs);
  if (diff <= 0) return "";
  const totalSeconds = Math.floor(diff / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (n) => String(n).padStart(2, "0");
  if (days > 0) {
    return `${days} hari ${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  }
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
};

const resolveSupportHref = (contact) => {
  const raw = String(contact || "").trim();
  if (!raw) return "";
  if (/^https?:\/\//i.test(raw) || /^mailto:/i.test(raw) || /^tel:/i.test(raw)) {
    return raw;
  }
  if (raw.includes("@")) {
    return `mailto:${raw}`;
  }
  const digits = raw.replace(/[^0-9+]/g, "");
  if (digits.length >= 8) {
    const waNumber = digits.startsWith("+")
      ? digits.slice(1)
      : digits.startsWith("0")
        ? `62${digits.slice(1)}`
        : digits;
    return `https://wa.me/${waNumber}`;
  }
  return "";
};

export default function MaintenanceView({
  scope = "client",
  maintenance = {},
  onRetry,
  isRetrying = false,
  previewMode = false,
}) {
  const isSeller = scope === "seller";
  const { branding } = useStoreBranding({ enabled: !previewMode });
  const [nowMs, setNowMs] = useState(() => Date.now());

  const estimatedEndAt = String(maintenance?.estimatedEndAt || "").trim();
  const targetMs = useMemo(() => {
    if (!estimatedEndAt) return NaN;
    return Date.parse(estimatedEndAt);
  }, [estimatedEndAt]);

  const hasFutureEstimate = Number.isFinite(targetMs) && targetMs > nowMs;

  useEffect(() => {
    if (!Number.isFinite(targetMs)) return undefined;
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [targetMs]);

  const brandName = branding?.workspaceBrandName || "TP PRENEURS";
  const logoUrl = isSeller
    ? getWorkspaceLogoUrl("seller", branding?.sellerLogoUrl)
    : getClientLogoUrl(branding?.clientLogoUrl);

  const defaultTitle = isSeller
    ? "Portal Seller Sedang Dalam Pemeliharaan"
    : "Toko Sedang Dalam Pemeliharaan";
  const defaultMessage = isSeller
    ? "Kami sedang melakukan pemeliharaan sistem pada portal penjual. Operasional toko akan segera kembali normal."
    : "Kami sedang melakukan pembaruan sistem untuk meningkatkan pengalaman belanja Anda. Silakan kembali beberapa saat lagi.";

  const title = String(maintenance?.title || "").trim() || defaultTitle;
  const message = String(maintenance?.message || "").trim() || defaultMessage;
  const supportContact = String(maintenance?.supportContact || "").trim();
  const supportHref = resolveSupportHref(supportContact);
  const formattedEnd = formatEstimatedDate(estimatedEndAt);
  const countdownText = hasFutureEstimate ? formatRemaining(targetMs, nowMs) : "";

  const ScopeIcon = isSeller ? Store : ShoppingBag;
  const scopeLabel = isSeller ? "Portal Penjual (Seller)" : "Etalase Pembeli (Storefront)";

  return (
    <div
      className={`relative flex items-center justify-center overflow-hidden bg-slate-950 text-slate-100 ${
        previewMode ? "rounded-2xl border border-slate-800 p-5 sm:p-7" : "min-h-screen px-4 py-10 sm:px-6"
      }`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(254,111,5,0.16),transparent_42%),radial-gradient(circle_at_bottom_left,rgba(3,76,133,0.35),transparent_50%)]"
      />

      <div
        className={`relative z-10 w-full rounded-3xl border border-slate-800/90 bg-slate-900/90 shadow-2xl backdrop-blur ${
          previewMode ? "max-w-full p-5 sm:p-6" : "max-w-xl p-6 sm:p-9"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-5">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-xl border border-slate-700/80 bg-white p-1.5 shadow-sm">
              <img
                src={logoUrl}
                alt={brandName}
                className="h-full w-full object-contain"
              />
            </div>
            <div>
              <p className="text-sm font-extrabold tracking-wide text-white">{brandName}</p>
              <p className="text-[11px] font-medium text-slate-400">
                Pemeliharaan Sistem Terjadwal
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#fe6f05]/40 bg-[#fe6f05]/15 px-3 py-1 text-[11px] font-bold text-[#ff9547]">
            <ScopeIcon className="h-3.5 w-3.5" />
            <span>{scopeLabel}</span>
          </span>
        </div>

        <div className="mt-6 flex flex-col items-start">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-[#034c85]/60 bg-[#034c85]/25 text-[#64b5f6]">
            <Wrench className="h-6 w-6 text-[#fe6f05]" />
          </div>

          <h1 className="mt-4 text-xl font-extrabold leading-snug text-white sm:text-2xl">
            {title}
          </h1>
          <p className="mt-2.5 whitespace-pre-line text-sm leading-relaxed text-slate-300">
            {message}
          </p>
        </div>

        {formattedEnd ? (
          <div className="mt-6 rounded-2xl border border-slate-800 bg-slate-950/70 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-400">
                <Clock3 className="h-4 w-4 text-[#fe6f05]" />
                <span>Estimasi Selesai</span>
              </div>
              <span className="text-xs font-bold text-white">{formattedEnd}</span>
            </div>
            {countdownText ? (
              <div className="mt-2.5 flex items-center justify-between border-t border-slate-800/80 pt-2.5">
                <span className="text-[11px] font-medium text-slate-400">
                  Perkiraan hitung mundur
                </span>
                <span className="font-mono text-sm font-extrabold text-[#ff9547]">
                  {countdownText}
                </span>
              </div>
            ) : null}
          </div>
        ) : null}

        {supportContact ? (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-950/50 px-4 py-3 text-xs">
            <div className="flex items-center gap-2 text-slate-300">
              <Headphones className="h-4 w-4 shrink-0 text-emerald-400" />
              <span>Butuh bantuan mendesak?</span>
            </div>
            {supportHref && !previewMode ? (
              <a
                href={supportHref}
                target={supportHref.startsWith("http") ? "_blank" : undefined}
                rel={supportHref.startsWith("http") ? "noreferrer noopener" : undefined}
                className="font-bold text-emerald-300 underline decoration-emerald-500/40 underline-offset-4 hover:text-emerald-200"
              >
                {supportContact}
              </a>
            ) : (
              <span className="font-bold text-emerald-300">{supportContact}</span>
            )}
          </div>
        ) : null}

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-5">
          <div className="flex items-center gap-2 text-[11px] text-slate-400">
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
            <span>Data akun dan pesanan Anda tetap aman.</span>
          </div>

          <button
            type="button"
            disabled={previewMode || isRetrying}
            onClick={() => {
              if (previewMode) return;
              if (typeof onRetry === "function") {
                onRetry();
              } else {
                window.location.reload();
              }
            }}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-[#fe6f05] px-4 text-xs font-extrabold text-white shadow-md shadow-[#fe6f05]/20 transition hover:bg-[#e05e00] disabled:cursor-default disabled:opacity-80"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isRetrying ? "animate-spin" : ""}`} />
            <span>{isRetrying ? "Memeriksa..." : "Periksa Status"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
