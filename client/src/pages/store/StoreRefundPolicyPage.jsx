import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import {
  RotateCcw,
  ChevronRight,
  Clock,
  HelpCircle,
  Mail,
  MessageCircle,
  ShieldCheck,
  FileText,
  CircleHelp,
  PhoneCall,
} from "lucide-react";
import { getStoreCustomization } from "../../api/public/storeCustomizationPublic.ts";
import { UiEmptyState, UiErrorState } from "../../components/primitives/state/index.js";
import { autoDetectAndParseHtml } from "../../utils/autoDetectAndParseHtml.js";

const DEFAULT_LANG = "en";

const getStoreLang = (i18n) => {
  const activeLanguage = String(i18n?.resolvedLanguage || i18n?.language || "").toLowerCase();
  const storedLanguage =
    typeof window !== "undefined" ? String(localStorage.getItem("store_language") || "") : "";
  const normalizedStored = storedLanguage.toLowerCase();
  if (
    activeLanguage.startsWith("id") ||
    normalizedStored === "indonesia" ||
    normalizedStored === "bahasa indonesia" ||
    normalizedStored === "id"
  ) {
    return "id";
  }
  return "en";
};

// Official TP Preneurs Refund & Return Policy Templates (iPaymu Compliant)
export const TP_TEMPLATES_REFUND = {
  en: [
    "<h2>TP Preneurs Refund & Return Policy</h2>",
    "<p>At <strong>TP Preneurs</strong> (<strong>tppreneurs.com</strong>), we strive to ensure every transaction across our campus multi-vendor marketplace is safe, transparent, and satisfactory. This Refund & Return Policy outlines the eligibility, procedures, and timelines for order cancellations, product returns, and fund refunds.</p>",
    "<h3>1. Order Cancellation Before Shipment</h3>",
    "<ol>",
    "<li>Buyers may request an order cancellation before the seller processes, packs, or hands over the parcel to the logistics carrier.</li>",
    "<li>If payment has already been verified through our official payment gateway (such as iPaymu Virtual Account, QRIS, E-Wallet, or Retail Outlet), approved cancellations before dispatch are eligible for a <strong>100% refund</strong> of the paid order total.</li>",
    "</ol>",
    "<h3>2. Return & Refund Eligibility for Physical Products</h3>",
    "<p>Buyers may submit a return or refund claim within <strong>2x24 hours (48 hours)</strong> after the shipment status is marked as delivered by the courier if any of the following occurs:</p>",
    "<ul>",
    "<li>The product received is damaged, defective, or broken upon arrival.</li>",
    "<li>The product delivered does not match the ordered item, variant, size, or quantity.</li>",
    "<li>The package is lost in transit or never delivered within the courier's maximum SLA window.</li>",
    "</ul>",
    "<h3>3. Mandatory Evidence & Verification</h3>",
    "<ol>",
    "<li>Claims for damaged, incomplete, or incorrect physical items must include an <strong>uninterrupted unboxing video</strong> clearly showing the shipping label before the package is opened, along with clear product photos.</li>",
    "<li>Claims are submitted via the <strong>My Orders</strong> dashboard or by contacting TP Preneurs Customer Support with the Invoice Number and supporting proof.</li>",
    "<li>Our dispute resolution team reviews submitted evidence together with the seller within <strong>1–3 business days</strong>.</li>",
    "</ol>",
    "<h3>4. Digital Products & Learning Modules</h3>",
    "<p>Digital products (e-books, learning modules, templates, licensed creative assets) are generally <strong>non-refundable</strong> once download access or license keys have been unlocked, except in verified cases of corrupted/inaccessible files or duplicate payment charges.</p>",
    "<h3>5. Refund Method & Processing Timeline</h3>",
    "<ol>",
    "<li>Once a refund claim is approved (and returned goods are received by the seller, if applicable), refunds are processed within <strong>3–7 business days</strong>.</li>",
    "<li>Refunds are disbursed back to the buyer's original payment method or verified bank account/e-wallet under the buyer's name.</li>",
    "<li>Return shipping costs for seller error or defective items are borne by the seller/platform; non-defect returns (if mutually agreed) are borne by the buyer.</li>",
    "</ol>",
    "<h3>6. Contact for Refund Assistance</h3>",
    "<p>Need help with an order cancellation, return, or refund? Contact our support desk at <a href=\"mailto:tppreneurs@gmail.com\">tppreneurs@gmail.com</a> / <a href=\"mailto:support@tppreneurs.com\">support@tppreneurs.com</a> or WhatsApp <a href=\"https://wa.me/628218866824\" target=\"_blank\" rel=\"noreferrer\">+62 821-8866-824</a>.</p>",
  ].join(""),
  id: [
    "<h2>Kebijakan Pengembalian Dana (Refund) & Retur TP Preneurs</h2>",
    "<p>Di <strong>TP Preneurs</strong> (<strong>tppreneurs.com</strong>), kami berkomitmen menjaga kenyamanan, transparansi, dan keamanan setiap transaksi di marketplace multi-vendor kampus kami. Kebijakan Pengembalian Dana (Refund) & Retur ini mengatur syarat, tata cara pengajuan, serta estimasi waktu pemrosesan pembatalan, retur produk, dan pengembalian dana.</p>",
    "<h3>1. Pembatalan Pesanan Sebelum Pengiriman</h3>",
    "<ol>",
    "<li>Pembeli dapat mengajukan pembatalan pesanan selama penjual belum memproses, mengemas, atau menyerahkan paket ke jasa ekspedisi.</li>",
    "<li>Apabila pembayaran telah terverifikasi melalui saluran pembayaran resmi (termasuk payment gateway iPaymu melalui Virtual Account, QRIS, E-Wallet, atau Gerai Retail), pembatalan yang disetujui sebelum pengiriman berhak atas <strong>pengembalian dana penuh (100%)</strong>.</li>",
    "</ol>",
    "<h3>2. Syarat Retur & Pengembalian Dana Produk Fisik</h3>",
    "<p>Pembeli dapat mengajukan klaim retur atau refund maksimal <strong>2x24 jam (48 jam)</strong> sejak paket dinyatakan diterima oleh kurir apabila memenuhi salah satu kondisi berikut:</p>",
    "<ul>",
    "<li>Produk diterima dalam kondisi rusak, cacat produksi, atau pecah saat pengiriman.</li>",
    "<li>Produk yang diterima tidak sesuai dengan deskripsi, varian, ukuran, atau jumlah pesanan.</li>",
    "<li>Paket dinyatakan hilang oleh pihak ekspedisi atau melewati batas waktu pengiriman maksimal tanpa kejelasan.</li>",
    "</ul>",
    "<h3>3. Bukti Wajib & Prosedur Pengajuan</h3>",
    "<ol>",
    "<li>Pengajuan klaim produk fisik wajib melampirkan <strong>rekaman video unboxing utuh tanpa jeda</strong> mulai dari label resi terlihat jelas sebelum paket dibuka hingga kondisi barang diperlihatkan, disertai foto pendukung.</li>",
    "<li>Pengajuan dilakukan melalui menu <strong>Pesanan Saya</strong> di akun pembeli atau menghubungi Layanan Bantuan TP Preneurs dengan menyertakan Nomor Invoice dan bukti pendukung.</li>",
    "<li>Tim mediasi sengketa TP Preneurs akan memverifikasi laporan bersama penjual dalam waktu <strong>1–3 hari kerja</strong>.</li>",
    "</ol>",
    "<h3>4. Ketentuan Produk Digital & Modul Pembelajaran</h3>",
    "<p>Produk digital (e-book, modul belajar, template, aset kreatif terlisensi) pada dasarnya <strong>tidak dapat dibatalkan atau direfund</strong> setelah tautan unduh atau akses lisensi terbuka, kecuali terdapat kerusakan file yang tidak dapat diperbaiki oleh penjual atau terjadi pembayaran ganda (double charge) yang terverifikasi.</p>",
    "<h3>5. Metode & Estimasi Waktu Pengembalian Dana</h3>",
    "<ol>",
    "<li>Setelah klaim refund disetujui (dan barang retur diterima kembali oleh penjual jika diperlukan), pengembalian dana diproses dalam waktu <strong>3–7 hari kerja</strong>.</li>",
    "<li>Dana dikembalikan ke metode pembayaran awal pembeli atau melalui transfer ke rekening bank/e-wallet terverifikasi atas nama pembeli.</li>",
    "<li>Biaya ongkos kirim retur akibat kesalahan penjual atau cacat produk ditanggung oleh penjual/platform.</li>",
    "</ol>",
    "<h3>6. Kontak Bantuan Pengembalian Dana</h3>",
    "<p>Untuk bantuan pembatalan, retur, atau pelacakan status refund, silakan hubungi tim kami melalui email <a href=\"mailto:tppreneurs@gmail.com\">tppreneurs@gmail.com</a> / <a href=\"mailto:support@tppreneurs.com\">support@tppreneurs.com</a> atau WhatsApp resmi <a href=\"https://wa.me/628218866824\" target=\"_blank\" rel=\"noreferrer\">+62 821-8866-824</a>.</p>",
  ].join(""),
};

const toText = (value, fallback = "") => {
  const normalized = String(value ?? "").trim();
  return normalized || fallback;
};

const toBool = (value, fallback = false) => {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value !== 0;
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    if (["true", "1", "yes", "on"].includes(normalized)) return true;
    if (["false", "0", "no", "off"].includes(normalized)) return false;
  }
  return fallback;
};

const normalizeRefundPolicy = (raw, lang = DEFAULT_LANG) => {
  const isId = String(lang || "").toLowerCase().startsWith("id");
  const source = raw && typeof raw === "object" ? raw : {};
  const defaultTitle = isId ? "Kebijakan Refund" : "Refund Policy";
  const defaultHtml = isId ? TP_TEMPLATES_REFUND.id : TP_TEMPLATES_REFUND.en;

  return {
    enabled: toBool(source.enabled, true),
    pageHeaderBackgroundDataUrl: toText(
      source.pageHeaderBackgroundDataUrl ?? source.backgroundImageDataUrl ?? source.backgroundImage,
      ""
    ),
    pageTitle: toText(source.pageTitle, defaultTitle),
    pageTextHtml: toText(
      source.pageTextHtml ?? source.pageText ?? source.contentHtml ?? source.content ?? "",
      defaultHtml
    ),
  };
};

function RefundPageSkeleton() {
  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <div className="h-6 w-36 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
      <div className="h-44 animate-pulse rounded-3xl bg-slate-200 dark:bg-slate-800 sm:h-52" />
      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-8">
        <div className="h-6 w-48 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
        <div className="h-4 w-5/6 animate-pulse rounded bg-slate-100 dark:bg-slate-800/60" />
        <div className="h-4 w-3/4 animate-pulse rounded bg-slate-100 dark:bg-slate-800/60" />
        <div className="h-32 animate-pulse rounded bg-slate-100 dark:bg-slate-800/60" />
      </div>
    </div>
  );
}

export default function StoreRefundPolicyPage() {
  const { i18n } = useTranslation();
  const [activeLang, setActiveLang] = useState(() => getStoreLang(i18n));

  useEffect(() => {
    const syncLang = () => setActiveLang(getStoreLang(i18n));
    i18n?.on?.("languageChanged", syncLang);
    window.addEventListener("storage", syncLang);
    window.addEventListener("store_language_changed", syncLang);
    return () => {
      i18n?.off?.("languageChanged", syncLang);
      window.removeEventListener("storage", syncLang);
      window.removeEventListener("store_language_changed", syncLang);
    };
  }, [i18n]);

  const lang = activeLang;
  const isId = lang === "id";

  const refundQuery = useQuery({
    queryKey: ["store-customization", "refund-policy", lang],
    queryFn: () => getStoreCustomization({ lang, include: "policy" }),
    staleTime: 60_000,
  });

  const customization =
    refundQuery.data?.data?.customization ||
    refundQuery.data?.customization ||
    refundQuery.data;
  const pageRaw = customization?.refundPolicy;
  const page = useMemo(() => normalizeRefundPolicy(pageRaw, lang), [pageRaw, lang]);
  const safeHtml = useMemo(() => autoDetectAndParseHtml(page.pageTextHtml), [page.pageTextHtml]);

  if (refundQuery.isLoading) return <RefundPageSkeleton />;

  if (refundQuery.isError) {
    const errorMessage =
      refundQuery.error?.response?.data?.message ||
      refundQuery.error?.message ||
      (isId ? "Gagal memuat kebijakan pengembalian dana." : "Failed to load refund policy.");
    return (
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
        <UiErrorState
          title={isId ? "Gagal Memuat Kebijakan Refund" : "Failed to load Refund Policy"}
          message={errorMessage}
          onRetry={() => refundQuery.refetch()}
        />
      </div>
    );
  }

  if (!page.enabled) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
        <UiEmptyState
          title={isId ? "Halaman Sedang Dinonaktifkan" : "This page is disabled."}
          description={
            isId
              ? "Kebijakan pengembalian dana saat ini sedang tidak dapat diakses."
              : "Refund policy is currently disabled."
          }
        />
      </div>
    );
  }

  const hasBackground = Boolean(page.pageHeaderBackgroundDataUrl);

  return (
    <div className="min-h-screen bg-slate-50/50 pb-16 dark:bg-slate-950">
      <div className="mx-auto max-w-5xl space-y-6 px-4 pt-6 sm:px-6 lg:px-8">
        {/* Breadcrumb Navigation */}
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
          <Link to="/" className="transition hover:text-[#034c85] dark:hover:text-sky-400">
            {isId ? "Beranda" : "Home"}
          </Link>
          <ChevronRight className="h-3 w-3 text-slate-400" />
          <span className="font-semibold text-slate-800 dark:text-slate-200">
            {page.pageTitle}
          </span>
        </nav>

        {/* Hero Header Banner */}
        <header
          className="relative overflow-hidden rounded-3xl border border-slate-200/80 bg-gradient-to-br from-[#034c85] via-[#02335a] to-slate-950 px-6 py-10 text-white shadow-lg sm:px-10 sm:py-14 dark:border-slate-800"
          style={
            hasBackground
              ? {
                  backgroundImage: `linear-gradient(rgba(3, 76, 133, 0.88), rgba(2, 51, 90, 0.94)), url(${page.pageHeaderBackgroundDataUrl})`,
                  backgroundSize: "cover",
                  backgroundPosition: "center",
                }
              : undefined
          }
        >
          <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-[#fe6f05]/15 blur-3xl" />

          <div className="relative z-10 max-w-3xl space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-orange-400/30 bg-orange-500/10 px-3 py-1 text-xs font-bold text-orange-300 backdrop-blur-sm">
              <RotateCcw className="h-3.5 w-3.5 text-[#fe6f05]" />
              <span>TP PRENEURS REFUND POLICY</span>
            </div>

            <h1 className="text-2xl font-black tracking-tight sm:text-4xl text-white">
              {page.pageTitle}
            </h1>

            <p className="text-xs sm:text-sm text-slate-200/90 leading-relaxed max-w-2xl">
              {isId
                ? "Ketentuan transparan mengenai pembatalan pesanan, pengajuan retur barang, verifikasi bukti unboxing, serta prosedur dan estimasi pengembalian dana (refund) di TP Preneurs."
                : "Transparent guidelines for order cancellations, return claims, unboxing verification, and refund disbursement timelines across TP Preneurs."}
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2 text-xs text-slate-300">
              <div className="inline-flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-[#fe6f05]" />
                <span>{isId ? "Status: Kebijakan Resmi Berlaku" : "Status: Official Active Policy"}</span>
              </div>
            </div>
          </div>
        </header>

        {/* Legal Text Content Card */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-10">
          <div
            className="prose prose-slate max-w-none text-sm sm:text-base leading-relaxed dark:prose-invert
              prose-headings:font-bold prose-headings:tracking-tight prose-headings:text-[#034c85] dark:prose-headings:text-sky-300
              prose-h2:text-xl sm:prose-h2:text-2xl prose-h2:border-b prose-h2:border-slate-100 dark:prose-h2:border-slate-800 prose-h2:pb-3
              prose-h3:text-base sm:prose-h3:text-lg prose-h3:text-slate-800 dark:prose-h3:text-slate-200 prose-h3:mt-6
              prose-p:text-slate-600 dark:prose-p:text-slate-300
              prose-li:text-slate-600 dark:prose-li:text-slate-300
              prose-strong:text-slate-900 dark:prose-strong:text-white
              prose-a:font-semibold prose-a:text-[#034c85] dark:prose-a:text-[#fe6f05] hover:prose-a:text-[#fe6f05] transition-colors"
            dangerouslySetInnerHTML={{ __html: safeHtml }}
          />
        </section>

        {/* Related Policy Quick Links */}
        <nav
          aria-label={isId ? "Halaman Kebijakan Terkait" : "Related Policy Pages"}
          className="grid grid-cols-2 gap-3 sm:grid-cols-4"
        >
          <Link
            to="/faq"
            className="flex items-center gap-2.5 rounded-xl border border-slate-200/80 bg-white px-4 py-3 text-xs font-bold text-slate-700 shadow-sm transition hover:border-[#034c85]/40 hover:text-[#034c85] dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
          >
            <CircleHelp className="h-4 w-4 text-[#fe6f05]" />
            <span>{isId ? "Tanya Jawab (FAQ)" : "FAQs"}</span>
          </Link>
          <Link
            to="/terms-and-conditions"
            className="flex items-center gap-2.5 rounded-xl border border-slate-200/80 bg-white px-4 py-3 text-xs font-bold text-slate-700 shadow-sm transition hover:border-[#034c85]/40 hover:text-[#034c85] dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
          >
            <FileText className="h-4 w-4 text-[#fe6f05]" />
            <span>{isId ? "Syarat & Ketentuan" : "Terms & Conditions"}</span>
          </Link>
          <Link
            to="/privacy-policy"
            className="flex items-center gap-2.5 rounded-xl border border-slate-200/80 bg-white px-4 py-3 text-xs font-bold text-slate-700 shadow-sm transition hover:border-[#034c85]/40 hover:text-[#034c85] dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
          >
            <ShieldCheck className="h-4 w-4 text-[#fe6f05]" />
            <span>{isId ? "Kebijakan Privasi" : "Privacy Policy"}</span>
          </Link>
          <Link
            to="/contact-us"
            className="flex items-center gap-2.5 rounded-xl border border-slate-200/80 bg-white px-4 py-3 text-xs font-bold text-slate-700 shadow-sm transition hover:border-[#034c85]/40 hover:text-[#034c85] dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
          >
            <PhoneCall className="h-4 w-4 text-[#fe6f05]" />
            <span>{isId ? "Hubungi Kami" : "Contact Us"}</span>
          </Link>
        </nav>

        {/* Customer Support Direct Contact Card */}
        <aside className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-slate-100/70 p-5 dark:border-slate-800 dark:bg-slate-900/60">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#034c85] text-white shadow-sm">
              <HelpCircle className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100">
                {isId ? "Perlu Pengajuan Retur atau Status Refund?" : "Need Help With a Return or Refund?"}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isId
                  ? "Siapkan Nomor Invoice dan video unboxing Anda, tim layanan kami siap membantu."
                  : "Prepare your Invoice Number and unboxing video — our support team is ready to assist."}
              </p>
            </div>
          </div>

          <div className="flex w-full sm:w-auto items-center gap-2.5">
            <a
              href="mailto:tppreneurs@gmail.com"
              className="inline-flex flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Mail className="h-3.5 w-3.5 text-[#034c85]" />
              <span>Email</span>
            </a>
            <a
              href="https://wa.me/628218866824"
              target="_blank"
              rel="noreferrer"
              className="inline-flex flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-lg bg-[#fe6f05] px-3.5 py-2 text-xs font-bold text-white shadow transition hover:bg-[#e05f00]"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              <span>WhatsApp</span>
            </a>
          </div>
        </aside>
      </div>
    </div>
  );
}
