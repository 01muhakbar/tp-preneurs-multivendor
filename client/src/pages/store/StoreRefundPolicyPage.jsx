import { useMemo } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  RotateCcw,
  ChevronRight,
  Clock,
  Mail,
  MessageCircle,
  ShieldCheck,
  Video,
  Timer,
} from "lucide-react";
import { getStoreCustomization } from "../../api/public/storeCustomizationPublic.ts";
import { UiEmptyState, UiErrorState } from "../../components/primitives/state/index.js";
import { autoDetectAndParseHtml } from "../../utils/autoDetectAndParseHtml.js";
import { useStorePolicyLang } from "../../utils/storePolicyLang.js";

const DEFAULT_LANG = "en";

// Official Real TP Preneurs Refund & Return Policy Templates (Bilingual ID & EN)
export const TP_TEMPLATES_REFUND = {
  en: [
    "<h2>TP Preneurs Refund & Return Policy</h2>",
    "<p>At <strong>TP Preneurs</strong> (<strong>tppreneurs.com</strong>), we strive to ensure every transaction across our campus multi-vendor marketplace is safe, transparent, and fair. This Refund & Return Policy sets out the eligibility, procedures, and timelines for order cancellations, product returns, and fund refunds.</p>",
    "<h3>1. Order Cancellation Before Shipment</h3>",
    "<ol>",
    "<li>Buyers may request an order cancellation before the seller processes, packs, or hands over the parcel to the logistics carrier.</li>",
    "<li>For paid orders verified through our official payment channels — including <strong>iPaymu Payment Gateway</strong> (Virtual Account BCA, BNI, BRI, Mandiri, BSI, Permata, CIMB Niaga; QRIS for GoPay, OVO, DANA, ShopeePay; and Indomaret/Alfamart retail outlets) — approved cancellations prior to shipment are eligible for a <strong>100% full refund</strong>.</li>",
    "</ol>",
    "<h3>2. Return & Refund Eligibility for Physical Products</h3>",
    "<p>Buyers may submit a return or refund claim within <strong>48 hours (2×24 hours)</strong> after the courier marks the shipment as delivered if any of the following occurs:</p>",
    "<ul>",
    "<li>The product received is damaged, defective, or broken upon arrival.</li>",
    "<li>The product delivered does not match the ordered item, variant, size, or quantity.</li>",
    "<li>The package is confirmed lost in transit by the courier or exceeds the maximum delivery SLA without resolution.</li>",
    "</ul>",
    "<h3>3. Mandatory Evidence & Verification Process</h3>",
    "<ol>",
    "<li>Claims for damaged, incomplete, or incorrect physical items must include an <strong>uninterrupted unboxing video</strong> clearly showing the shipping label before opening, accompanied by clear product photos.</li>",
    "<li>Submit your claim via <strong>My Orders</strong> (<a href=\"/user/my-orders\">/user/my-orders</a>) or by contacting TP Preneurs Customer Support with your Invoice Number and supporting evidence.</li>",
    "<li>Our dispute mediation team verifies the claim together with the seller within <strong>1–3 business days</strong>.</li>",
    "</ol>",
    "<h3>4. Digital Products & Learning Modules</h3>",
    "<p>Digital products (e-books, learning modules, templates, licensed creative assets) are <strong>non-refundable</strong> once download links or license access have been unlocked, except in verified cases of corrupted/unusable files or duplicate payment charges (double charge).</p>",
    "<h3>5. Refund Method, Shipping Costs & Processing Timeline</h3>",
    "<ol>",
    "<li>Once a refund claim is approved (and returned goods are received by the seller, if applicable), refunds are disbursed within <strong>3–7 business days</strong>.</li>",
    "<li>Funds are returned to the buyer's original payment method or transferred to a verified bank account/e-wallet registered under the buyer's name.</li>",
    "<li>Return shipping fees caused by seller error or defective products are borne by the seller/platform; non-defect returns (only if mutually agreed) are borne by the buyer.</li>",
    "</ol>",
    "<h3>6. Official Contact for Refund Assistance</h3>",
    "<p>Need help with an order cancellation, return, or refund status? Contact TP Preneurs Support via email <a href=\"mailto:tppreneurs@gmail.com\">tppreneurs@gmail.com</a>, WhatsApp <a href=\"https://wa.me/628218866824\" target=\"_blank\" rel=\"noreferrer\">+62 821-8866-824</a> (Mon–Fri, 09:00–17:00 WITA), or Jl. Tamalate No.1, Bonto Makkio, Kec. Rappocini, Kota Makassar, Sulawesi Selatan 90222.</p>",
  ].join(""),
  id: [
    "<h2>Kebijakan Pengembalian Dana (Refund) & Retur TP Preneurs</h2>",
    "<p>Di <strong>TP Preneurs</strong> (<strong>tppreneurs.com</strong>), kami berkomitmen menjaga kenyamanan, transparansi, dan keadilan setiap transaksi di marketplace multi-vendor kampus kami. Kebijakan Pengembalian Dana (Refund) & Retur ini mengatur syarat, prosedur pengajuan, serta estimasi waktu pemrosesan pembatalan, retur produk, dan pengembalian dana.</p>",
    "<h3>1. Pembatalan Pesanan Sebelum Pengiriman</h3>",
    "<ol>",
    "<li>Pembeli dapat mengajukan pembatalan pesanan selama penjual belum memproses, mengemas, atau menyerahkan paket ke jasa ekspedisi.</li>",
    "<li>Untuk pesanan yang telah dibayar melalui kanal pembayaran resmi — termasuk <strong>Payment Gateway iPaymu</strong> (Virtual Account BCA, BNI, BRI, Mandiri, BSI, Permata, CIMB Niaga; QRIS untuk GoPay, OVO, DANA, ShopeePay; serta Gerai Retail Indomaret & Alfamart) — pembatalan yang disetujui sebelum pengiriman berhak atas <strong>pengembalian dana penuh (100%)</strong>.</li>",
    "</ol>",
    "<h3>2. Syarat Retur & Pengembalian Dana Produk Fisik</h3>",
    "<p>Pembeli dapat mengajukan klaim retur atau refund maksimal <strong>2×24 jam (48 jam)</strong> sejak paket dinyatakan diterima oleh kurir apabila memenuhi salah satu kondisi berikut:</p>",
    "<ul>",
    "<li>Produk diterima dalam kondisi rusak, pecah, atau cacat produksi saat pengiriman.</li>",
    "<li>Produk yang diterima tidak sesuai dengan deskripsi, varian, ukuran, atau jumlah pesanan.</li>",
    "<li>Paket dinyatakan hilang oleh pihak ekspedisi atau melewati batas waktu pengiriman maksimal tanpa kejelasan.</li>",
    "</ul>",
    "<h3>3. Bukti Wajib & Prosedur Pengajuan</h3>",
    "<ol>",
    "<li>Pengajuan klaim produk fisik wajib melampirkan <strong>rekaman video unboxing utuh tanpa jeda</strong> mulai dari label resi terlihat jelas sebelum paket dibuka hingga kondisi barang diperlihatkan, disertai foto pendukung.</li>",
    "<li>Pengajuan dilakukan melalui menu <strong>Pesanan Saya</strong> (<a href=\"/user/my-orders\">/user/my-orders</a>) atau dengan menghubungi Layanan Bantuan TP Preneurs sambil menyertakan Nomor Invoice dan bukti pendukung.</li>",
    "<li>Tim mediasi sengketa TP Preneurs akan memverifikasi laporan bersama penjual dalam waktu <strong>1–3 hari kerja</strong>.</li>",
    "</ol>",
    "<h3>4. Ketentuan Produk Digital & Modul Pembelajaran</h3>",
    "<p>Produk digital (e-book, modul belajar, template, aset kreatif terlisensi) <strong>tidak dapat dibatalkan atau direfund</strong> setelah tautan unduh atau akses lisensi terbuka, kecuali terdapat kerusakan file terverifikasi yang tidak dapat diperbaiki penjual atau terjadi pembayaran ganda (double charge).</p>",
    "<h3>5. Metode, Ongkos Kirim Retur & Estimasi Pengembalian Dana</h3>",
    "<ol>",
    "<li>Setelah klaim refund disetujui (dan barang retur diterima kembali oleh penjual apabila diperlukan), pengembalian dana diproses dalam waktu <strong>3–7 hari kerja</strong>.</li>",
    "<li>Dana dikembalikan ke metode pembayaran awal pembeli atau melalui transfer ke rekening bank/e-wallet terverifikasi atas nama pembeli.</li>",
    "<li>Biaya ongkos kirim retur akibat kesalahan penjual atau cacat produk ditanggung oleh penjual/platform; retur di luar cacat produk (jika disepakati bersama) ditanggung oleh pembeli.</li>",
    "</ol>",
    "<h3>6. Kontak Resmi Bantuan Pengembalian Dana</h3>",
    "<p>Untuk bantuan pembatalan, retur, atau pelacakan status refund, hubungi tim layanan TP Preneurs melalui email <a href=\"mailto:tppreneurs@gmail.com\">tppreneurs@gmail.com</a>, WhatsApp resmi <a href=\"https://wa.me/628218866824\" target=\"_blank\" rel=\"noreferrer\">+62 821-8866-824</a> (Senin–Jumat, 09.00–17.00 WITA), atau alamat Jl. Tamalate No.1, Bonto Makkio, Kec. Rappocini, Kota Makassar, Sulawesi Selatan 90222.</p>",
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
  const rawTitle = toText(source.pageTitle, "");
  const lowerTitle = rawTitle.toLowerCase();
  const pageTitle =
    !rawTitle ||
    (isId && (lowerTitle === "refund policy" || lowerTitle === "return & refund policy")) ||
    (!isId &&
      (lowerTitle === "kebijakan refund" ||
        lowerTitle === "kebijakan pengembalian" ||
        lowerTitle === "kebijakan pengembalian dana"))
      ? defaultTitle
      : rawTitle;

  const rawHtml = toText(
    source.pageTextHtml ?? source.pageText ?? source.contentHtml ?? source.content ?? "",
    defaultHtml
  ).replace(/support@tppreneurs\.com/gi, "tppreneurs@gmail.com");

  return {
    enabled: toBool(source.enabled, true),
    pageHeaderBackgroundDataUrl: toText(
      source.pageHeaderBackgroundDataUrl ?? source.backgroundImageDataUrl ?? source.backgroundImage,
      ""
    ),
    pageTitle,
    pageTextHtml: rawHtml,
  };
};

function RefundPageSkeleton() {
  return (
    <div className="mx-auto max-w-4xl space-y-5 px-4 py-8 sm:px-6">
      <div className="h-5 w-36 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
      <div className="h-44 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
      <div className="grid gap-3 sm:grid-cols-3">
        {Array.from({ length: 3 }).map((_, idx) => (
          <div key={idx} className="h-20 animate-pulse rounded-xl bg-slate-200/70 dark:bg-slate-800/70" />
        ))}
      </div>
      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-8">
        <div className="h-6 w-56 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
        <div className="h-4 w-5/6 animate-pulse rounded bg-slate-100 dark:bg-slate-800/60" />
        <div className="h-4 w-3/4 animate-pulse rounded bg-slate-100 dark:bg-slate-800/60" />
        <div className="h-32 animate-pulse rounded bg-slate-100 dark:bg-slate-800/60" />
      </div>
    </div>
  );
}

export default function StoreRefundPolicyPage() {
  const { lang, isId, setStoreLang } = useStorePolicyLang();

  const refundQuery = useQuery({
    queryKey: ["store-customization", "refund-policy", lang],
    queryFn: () => getStoreCustomization({ lang, include: "policy" }),
    staleTime: 30_000,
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
      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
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
      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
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
  const highlights = isId
    ? [
        {
          icon: Timer,
          label: "Batas Pengajuan Klaim",
          value: "2×24 Jam (48 Jam)",
          note: "Sejak paket diterima kurir",
        },
        {
          icon: Video,
          label: "Syarat Bukti Fisik",
          value: "Video Unboxing Utuh",
          note: "Label resi terlihat tanpa jeda",
        },
        {
          icon: ShieldCheck,
          label: "Estimasi Pencairan",
          value: "3–7 Hari Kerja",
          note: "100% jika batal sebelum kirim",
        },
      ]
    : [
        {
          icon: Timer,
          label: "Claim Window",
          value: "48 Hours (2×24h)",
          note: "After courier delivery",
        },
        {
          icon: Video,
          label: "Required Evidence",
          value: "Uninterrupted Video",
          note: "Shipping label clearly visible",
        },
        {
          icon: ShieldCheck,
          label: "Refund Processing",
          value: "3–7 Business Days",
          note: "100% if cancelled pre-shipment",
        },
      ];

  return (
    <div className="min-h-screen bg-slate-50/70 pb-16 dark:bg-slate-950">
      <div className="mx-auto max-w-4xl space-y-5 px-4 pt-6 sm:px-6">
        {/* Breadcrumb Navigation + Inline Language Switcher */}
        <div className="flex items-center justify-between gap-3">
          <nav
            aria-label="Breadcrumb"
            className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400"
          >
            <Link to="/" className="transition hover:text-[#034c85] dark:hover:text-sky-400">
              {isId ? "Beranda" : "Home"}
            </Link>
            <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
            <span className="font-semibold text-slate-800 dark:text-slate-200">
              {page.pageTitle}
            </span>
          </nav>

          <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white p-0.5 text-[11px] font-bold shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setStoreLang("id")}
              className={`rounded-md px-2.5 py-1 transition ${
                isId
                  ? "bg-[#034c85] text-white"
                  : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
              }`}
            >
              ID
            </button>
            <button
              type="button"
              onClick={() => setStoreLang("en")}
              className={`rounded-md px-2.5 py-1 transition ${
                !isId
                  ? "bg-[#034c85] text-white"
                  : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
              }`}
            >
              EN
            </button>
          </div>
        </div>

        {/* Clean Compact Hero Header */}
        <header
          className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#034c85] via-[#023b68] to-[#012645] px-6 py-7 text-white shadow-sm sm:px-8 sm:py-9"
          style={
            hasBackground
              ? {
                  backgroundImage: `linear-gradient(rgba(3, 76, 133, 0.88), rgba(2, 45, 82, 0.94)), url(${page.pageHeaderBackgroundDataUrl})`,
                  backgroundSize: "cover",
                  backgroundPosition: "center",
                }
              : undefined
          }
        >
          <div className="relative z-10 max-w-2xl space-y-2">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-orange-300">
              <RotateCcw className="h-3.5 w-3.5 text-[#fe6f05]" />
              <span>{isId ? "Kebijakan Refund TP Preneurs" : "TP Preneurs Refund Policy"}</span>
            </div>

            <h1 className="text-2xl font-black tracking-tight text-white sm:text-3xl">
              {page.pageTitle}
            </h1>

            <p className="text-xs leading-relaxed text-slate-200/90 sm:text-sm">
              {isId
                ? "Ketentuan pembatalan pesanan, pengajuan retur barang fisik 2×24 jam dengan video unboxing, serta estimasi pengembalian dana 3–7 hari kerja."
                : "Guidelines for order cancellations, 48-hour return claims with unboxing video, and 3–7 business day refund disbursement."}
            </p>

            <div className="inline-flex items-center gap-1.5 pt-1 text-[11px] font-medium text-slate-300">
              <Clock className="h-3.5 w-3.5 text-[#fe6f05]" />
              <span>
                {isId
                  ? "Berlaku efektif untuk seluruh transaksi tppreneurs.com"
                  : "Effective for all tppreneurs.com orders"}
              </span>
            </div>
          </div>
        </header>

        {/* Scannable Key Refund Highlights */}
        <section className="grid gap-3 sm:grid-cols-3" aria-label={isId ? "Ringkasan Kebijakan Refund" : "Refund Policy Highlights"}>
          {highlights.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.label}
                className="flex items-start gap-3 rounded-xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900"
              >
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#034c85]/10 text-[#034c85] dark:bg-sky-900/40 dark:text-sky-300">
                  <Icon className="h-4 w-4 text-[#fe6f05]" />
                </span>
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    {item.label}
                  </p>
                  <p className="text-sm font-extrabold text-slate-900 dark:text-slate-100">
                    {item.value}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {item.note}
                  </p>
                </div>
              </div>
            );
          })}
        </section>

        {/* Clean Readable Legal Document Card */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-9">
          <div
            className="tp-policy-prose max-w-none"
            dangerouslySetInnerHTML={{ __html: safeHtml }}
          />
        </section>

        {/* Compact Policy Links & Support Strip */}
        <footer className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white px-5 py-4 text-xs dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 font-semibold text-slate-600 dark:text-slate-300">
            <Link to={`/faq?lang=${lang}`} className="hover:text-[#fe6f05]">
              FAQ
            </Link>
            <Link to={`/terms-and-conditions?lang=${lang}`} className="hover:text-[#fe6f05]">
              {isId ? "Syarat & Ketentuan" : "Terms & Conditions"}
            </Link>
            <Link to={`/privacy-policy?lang=${lang}`} className="hover:text-[#fe6f05]">
              {isId ? "Kebijakan Privasi" : "Privacy Policy"}
            </Link>
            <Link to={`/contact-us?lang=${lang}`} className="hover:text-[#fe6f05]">
              {isId ? "Hubungi Kami" : "Contact Us"}
            </Link>
          </div>

          <div className="flex items-center gap-2">
            <a
              href="mailto:tppreneurs@gmail.com"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Mail className="h-3.5 w-3.5 text-[#034c85] dark:text-sky-400" />
              <span>Email</span>
            </a>
            <a
              href="https://wa.me/628218866824"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#fe6f05] px-3 py-1.5 font-bold text-white hover:bg-[#e05f00]"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              <span>WhatsApp</span>
            </a>
          </div>
        </footer>
      </div>
    </div>
  );
}
