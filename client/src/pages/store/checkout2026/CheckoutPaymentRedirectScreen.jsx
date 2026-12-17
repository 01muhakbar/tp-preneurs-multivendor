import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Check,
  Copy,
  ExternalLink,
  Loader2,
  LockKeyhole,
  ShieldCheck,
  CreditCard,
  QrCode,
  WalletCards,
  ArrowRight,
  Sparkles,
} from "lucide-react";

export default function CheckoutPaymentRedirectScreen({
  redirectUrl,
  orderInfo = null,
  grandTotal = 0,
  formatMoney = (val) => `Rp ${Number(val || 0).toLocaleString("id-ID")}`,
  isIndo = true,
  duitkuMethod = "SP",
  duitkuMethods = [],
  paymentProvider = null,
  ipaymuChannel = "",
  ipaymuChannels = [],
}) {
  const navigate = useNavigate();
  const [countdown, setCountdown] = useState(1);
  const [isRedirecting, setIsRedirecting] = useState(false);
  const [returnedFromGateway, setReturnedFromGateway] = useState(false);
  const [copied, setCopied] = useState(false);
  const hasTriggeredRedirectRef = useRef(false);

  // Determine order reference & total
  const orderId = orderInfo?.orderId ? String(orderInfo.orderId).trim() : "";
  const orderDetailPath = orderId ? `/user/my-orders/${encodeURIComponent(orderId)}` : "/user/my-orders";
  const rawRef =
    orderInfo?.orderNumber ||
    orderInfo?.compactOrderNo ||
    orderInfo?.orderRef ||
    orderInfo?.orderId ||
    "";
  const cleanOrderRef = String(rawRef || "").trim();
  const displayOrderRef = cleanOrderRef.startsWith("#") ? cleanOrderRef.slice(1) : cleanOrderRef;
  const displayTotal = Number(orderInfo?.amount || grandTotal || 0);

  const resolvedProvider = String(
    orderInfo?.provider || paymentProvider || "DUITKU"
  )
    .trim()
    .toUpperCase();
  const isIpaymu = resolvedProvider === "IPAYMU";
  const providerName = isIpaymu ? "iPaymu" : "Duitku";

  // Resolve payment channel name & category
  const paymentDetails = useMemo(() => {
    if (isIpaymu) {
      const code = String(orderInfo?.ipaymuChannel || ipaymuChannel || "").trim().toLowerCase();
      const matched = Array.isArray(ipaymuChannels)
        ? ipaymuChannels.find((m) => m?.code === code || m?.paymentChannel === code)
        : null;
      const category = matched?.category || "Gateway";
      let icon = <CreditCard className="w-4 h-4 text-blue-400" />;
      let label = matched?.label || "iPaymu Checkout";
      if (category === "QRIS" || code.includes("qris")) {
        icon = <QrCode className="w-4 h-4 text-[#fe6f05]" />;
        label = matched?.label || "QRIS (iPaymu)";
      } else if (category === "E-Wallet") {
        icon = <WalletCards className="w-4 h-4 text-emerald-400" />;
      }
      return { code, label, category, icon };
    }

    const code = String(orderInfo?.paymentMethod || duitkuMethod || "SP").trim();
    const matched = Array.isArray(duitkuMethods)
      ? duitkuMethods.find((m) => m?.code === code)
      : null;

    let icon = <CreditCard className="w-4 h-4 text-blue-400" />;
    let label = matched?.label || "Duitku Payment";
    const category = matched?.category || "Gateway";

    if (category === "QRIS" || code === "SP" || code === "NQ" || code === "GQ") {
      icon = <QrCode className="w-4 h-4 text-[#fe6f05]" />;
      label = matched?.label || "QRIS Instant";
    } else if (category === "E-Wallet" || code === "DA" || code === "OV") {
      icon = <WalletCards className="w-4 h-4 text-emerald-400" />;
      label = matched?.label || "E-Wallet";
    } else if (category === "Virtual Account") {
      icon = <CreditCard className="w-4 h-4 text-blue-400" />;
      label = matched?.label || "Virtual Account";
    }

    return { code, label, category, icon };
  }, [isIpaymu, orderInfo?.ipaymuChannel, orderInfo?.paymentMethod, ipaymuChannel, ipaymuChannels, duitkuMethod, duitkuMethods]);

  // Execute redirection (replace /checkout in history with order detail so Back lands cleanly)
  const handleRedirect = useCallback(() => {
    if (!redirectUrl) return;
    hasTriggeredRedirectRef.current = true;
    setReturnedFromGateway(false);
    setIsRedirecting(true);
    try {
      if (typeof window !== "undefined" && window.history?.replaceState) {
        window.history.replaceState(window.history.state, "", orderDetailPath);
      }
    } catch {
      // Ignore history replace errors on restricted environments
    }
    try {
      window.location.assign(redirectUrl);
    } catch {
      window.location.href = redirectUrl;
    }
  }, [redirectUrl, orderDetailPath]);

  // Handle browser Back button (bfcache restore / returning from external gateway)
  useEffect(() => {
    if (typeof window === "undefined") return undefined;

    const handleReturnedToPage = () => {
      if (!hasTriggeredRedirectRef.current) return;
      setIsRedirecting(false);
      setReturnedFromGateway(true);
      navigate(orderDetailPath, { replace: true });
    };

    const handlePageShow = (event) => {
      if (event?.persisted || hasTriggeredRedirectRef.current) {
        handleReturnedToPage();
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible" && hasTriggeredRedirectRef.current) {
        handleReturnedToPage();
      }
    };

    window.addEventListener("pageshow", handlePageShow);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      window.removeEventListener("pageshow", handlePageShow);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [navigate, orderDetailPath]);

  // Auto countdown & auto redirect (only once on initial mount, never re-fire after Back)
  useEffect(() => {
    if (!redirectUrl || hasTriggeredRedirectRef.current) return undefined;
    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          handleRedirect();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [redirectUrl, handleRedirect]);

  // Copy invoice reference
  const handleCopy = () => {
    if (!displayOrderRef) return;
    try {
      navigator.clipboard.writeText(displayOrderRef);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  // Translations
  const T = isIndo
    ? {
        badge: returnedFromGateway ? "Menunggu Pembayaran" : "Pesanan Siap Dibayar",
        title: returnedFromGateway ? "Pembayaran Belum Selesai" : "Pesanan Berhasil Dibuat!",
        subtitle: returnedFromGateway
          ? `Anda kembali dari halaman ${providerName}. Lanjutkan pembayaran atau kelola pesanan Anda di Rincian Pesanan.`
          : `Sistem sedang menghubungkan Anda ke gateway pembayaran resmi ${providerName}...`,
        orderNo: "No. Pesanan",
        copied: "Disalin!",
        paymentMethod: "Metode Pembayaran",
        totalAmount: "Total Pembayaran",
        autoRedirect: (sec) =>
          returnedFromGateway
            ? `Menunggu pembayaran melalui ${providerName}`
            : sec <= 0
              ? `Mengalihkan ke gateway ${providerName}...`
              : "Mengalihkan otomatis dalam 1 detik...",
        btnContinue: `Lanjutkan ke Pembayaran ${providerName}`,
        btnConnecting: `Menghubungkan ke ${providerName}...`,
        fallbackHint: returnedFromGateway
          ? "Anda dapat melanjutkan pembayaran sekarang atau melihat detail & opsi pembatalan di Rincian Pesanan."
          : "Jika Anda tidak dialihkan secara otomatis, silakan klik tombol di atas.",
        duitkuCloseTip: isIpaymu
          ? "💡 Tips: Setelah transaksi sukses di halaman iPaymu, Anda akan kembali otomatis ke Rincian Pesanan TP Preneurs."
          : "💡 Tips: Setelah transaksi sukses di Duitku, tekan tombol \"Tutup\" untuk kembali otomatis ke Rincian Pesanan TP Preneurs.",
        viewOrderDetail: "Lihat Rincian Pesanan",
        viewOrders: "Daftar Pesanan",
        sslSecure: "Enkripsi SSL 256-Bit",
        duitkuCertified: `${providerName} Payment Gateway`,
        bankIndonesia: "Diawasi Bank Indonesia",
      }
    : {
        badge: returnedFromGateway ? "Awaiting Payment" : "Ready for Payment",
        title: returnedFromGateway ? "Payment Not Completed Yet" : "Order Created Successfully!",
        subtitle: returnedFromGateway
          ? `You returned from ${providerName}. Continue your payment or manage this order in Order Details.`
          : `Connecting you securely to the official ${providerName} payment gateway...`,
        orderNo: "Order No.",
        copied: "Copied!",
        paymentMethod: "Payment Method",
        totalAmount: "Total Amount",
        autoRedirect: (sec) =>
          returnedFromGateway
            ? `Awaiting payment via ${providerName}`
            : sec <= 0
              ? `Connecting to ${providerName} gateway...`
              : "Redirecting automatically in 1s...",
        btnContinue: `Continue to ${providerName} Payment`,
        btnConnecting: `Connecting to ${providerName}...`,
        fallbackHint: returnedFromGateway
          ? "You can resume payment now or inspect/cancel your order from Order Details."
          : "If you are not redirected automatically, please click the button above.",
        duitkuCloseTip: isIpaymu
          ? "💡 Tip: After completing payment on iPaymu, you will be redirected back to your TP Preneurs Order Details automatically."
          : "💡 Tip: After completing payment in Duitku, click the \"Tutup\" (Close) button to automatically return to your TP Preneurs Order Details.",
        viewOrderDetail: "View Order Details",
        viewOrders: "All Orders",
        sslSecure: "256-Bit SSL Encryption",
        duitkuCertified: `${providerName} Payment Gateway`,
        bankIndonesia: "Bank Indonesia Licensed",
      };

  return (
    <main className="min-h-[80vh] flex items-center justify-center p-4 sm:p-6 bg-[#f4f7fb] dark:bg-slate-950/40">
      <div className="w-full max-w-lg mx-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-xl dark:shadow-2xl text-slate-900 dark:text-slate-100 relative overflow-hidden">
        {/* Subtle decorative background gradient glows */}
        <div className="absolute -top-24 -left-24 w-48 h-48 bg-[#034c85]/10 dark:bg-[#034c85]/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -right-24 w-48 h-48 bg-[#fe6f05]/10 dark:bg-[#fe6f05]/15 rounded-full blur-3xl pointer-events-none" />

        {/* Content Container */}
        <div className="relative z-10 flex flex-col items-center text-center">
          {/* Animated Success Badge */}
          <div className="relative mb-5">
            <div className="w-20 h-20 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center animate-pulse">
              <div className="w-14 h-14 rounded-full bg-gradient-to-tr from-emerald-600 to-teal-400 text-white shadow-lg shadow-emerald-500/30 flex items-center justify-center">
                <Check className="w-8 h-8 stroke-[3]" />
              </div>
            </div>
            <div className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-[#034c85] border-2 border-white dark:border-slate-900 flex items-center justify-center text-white">
              <Sparkles className="w-3.5 h-3.5 text-[#fe6f05]" />
            </div>
          </div>

          {/* Status Badge */}
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 text-emerald-700 dark:text-emerald-400 text-xs font-semibold uppercase tracking-wider mb-3">
            <span className="w-2 h-2 rounded-full bg-emerald-500 dark:bg-emerald-400 animate-ping" />
            <span>{T.badge}</span>
          </div>

          {/* Title & Subtitle */}
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight mb-2">
            {T.title}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-sm mb-6 leading-relaxed">
            {T.subtitle}
          </p>

          {/* Order Details Card */}
          <div className="w-full bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800/80 rounded-2xl p-4 sm:p-5 mb-6 text-left space-y-3">
            {/* Order Ref */}
            {displayOrderRef ? (
              <div className="flex items-center justify-between text-xs sm:text-sm">
                <span className="text-slate-500 dark:text-slate-400">{T.orderNo}</span>
                <div className="flex items-center gap-1.5 font-mono font-bold text-slate-900 dark:text-slate-200">
                  <span>{displayOrderRef}</span>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="p-1 hover:bg-slate-200 dark:hover:bg-slate-800 rounded text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition"
                    title={copied ? T.copied : "Salin nomor pesanan"}
                  >
                    {copied ? (
                      <Check className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>
            ) : null}

            {/* Payment Method */}
            <div className="flex items-center justify-between text-xs sm:text-sm">
              <span className="text-slate-500 dark:text-slate-400">{T.paymentMethod}</span>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 font-medium">
                {paymentDetails.icon}
                <span>{paymentDetails.label}</span>
              </div>
            </div>

            {/* Total Amount */}
            <div className="pt-2 border-t border-slate-200 dark:border-slate-800/80 flex items-center justify-between">
              <span className="text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-300">
                {T.totalAmount}
              </span>
              <span className="text-xl sm:text-2xl font-black text-[#fe6f05] tracking-tight">
                {formatMoney(displayTotal)}
              </span>
            </div>
          </div>

          {/* Countdown & Animated Progress Bar (hide spinner when returned from gateway) */}
          {!returnedFromGateway ? (
            <div className="w-full mb-5">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-2">
                <span className="flex items-center gap-1.5">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#fe6f05]" />
                  <span>{T.autoRedirect(countdown)}</span>
                </span>
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  {countdown <= 0 ? "100%" : "65%"}
                </span>
              </div>
              <div className="w-full bg-slate-200 dark:bg-slate-800/80 rounded-full h-1.5 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#034c85] via-blue-500 to-[#fe6f05] rounded-full transition-all duration-700 ease-out"
                  style={{ width: countdown <= 0 ? "100%" : "65%" }}
                />
              </div>
            </div>
          ) : null}

          {/* Primary Action Button */}
          <button
            type="button"
            onClick={handleRedirect}
            disabled={isRedirecting}
            className="w-full py-4 px-6 rounded-2xl bg-gradient-to-r from-[#034c85] to-[#023660] hover:from-[#023660] hover:to-[#01223d] active:scale-[0.99] text-white font-bold text-base shadow-xl shadow-[#034c85]/30 border border-blue-400/20 flex items-center justify-center gap-2.5 transition-all group cursor-pointer disabled:opacity-85"
          >
            {isRedirecting ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin text-[#fe6f05]" />
                <span>{T.btnConnecting}</span>
              </>
            ) : (
              <>
                <LockKeyhole className="w-5 h-5 text-emerald-400 group-hover:scale-110 transition-transform" />
                <span>{T.btnContinue}</span>
                <ExternalLink className="w-4 h-4 text-blue-200 group-hover:translate-x-0.5 transition-transform" />
              </>
            )}
          </button>

          {/* Fallback Notice */}
          <p className="text-[11px] sm:text-xs text-slate-500 mt-3 max-w-xs leading-normal">
            {T.fallbackHint}
          </p>

          {/* Duitku / iPaymu Return Guidance Tip */}
          <div className="mt-3 px-3.5 py-2.5 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/30 text-[11px] text-blue-800 dark:text-blue-300 leading-relaxed text-center max-w-sm">
            {T.duitkuCloseTip}
          </div>

          {/* Secondary Links */}
          <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800/60 w-full flex items-center justify-center gap-5 flex-wrap">
            {orderId ? (
              <Link
                to={orderDetailPath}
                className="text-xs font-semibold text-[#fe6f05] hover:text-orange-600 dark:hover:text-orange-300 inline-flex items-center gap-1.5 transition"
              >
                <span>{T.viewOrderDetail}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            ) : null}
            <Link
              to="/user/my-orders"
              className="text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white inline-flex items-center gap-1.5 transition"
            >
              <span>{T.viewOrders}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {/* Security & Trust Badges */}
          <div className="mt-6 pt-4 border-t border-slate-200 dark:border-slate-800/50 w-full flex flex-wrap items-center justify-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>{T.sslSecure}</span>
            </span>
            <span className="text-slate-300 dark:text-slate-600">•</span>
            <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
              <LockKeyhole className="w-3.5 h-3.5 text-[#034c85] dark:text-blue-400" />
              <span>{T.duitkuCertified}</span>
            </span>
            <span className="text-slate-300 dark:text-slate-600">•</span>
            <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
              <span>{T.bankIndonesia}</span>
            </span>
          </div>
        </div>
      </div>
    </main>
  );
}

