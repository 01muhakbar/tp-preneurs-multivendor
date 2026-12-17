import { useMemo } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  FileText,
  ChevronRight,
  Clock,
  Mail,
  MessageCircle,
} from "lucide-react";
import { getStoreCustomization } from "../../api/public/storeCustomizationPublic.ts";
import { UiEmptyState, UiErrorState } from "../../components/primitives/state/index.js";
import { autoDetectAndParseHtml } from "../../utils/autoDetectAndParseHtml.js";
import { useStorePolicyLang } from "../../utils/storePolicyLang.js";

const DEFAULT_LANG = "en";

// Official Real TP Preneurs Terms & Conditions Templates (Bilingual ID & EN)
const TP_TEMPLATES_TERMS = {
  en: [
    "<h2>TP Preneurs Terms & Conditions</h2>",
    "<p>Welcome to <strong>TP Preneurs</strong> (<strong>tppreneurs.com</strong>). Please read these Terms and Conditions carefully. By creating an account, browsing, or transacting on TP Preneurs, you agree to be bound by the terms below.</p>",
    "<h3>1. Platform Role & Definitions</h3>",
    "<ul>",
    "<li><strong>TP Preneurs:</strong> A multi-vendor digital marketplace developed by Educational Technology innovators to market digital learning media, student creations, and verified campus MSME products.</li>",
    "<li><strong>User:</strong> Any registered Buyer or verified Seller/Vendor accessing the TP Preneurs platform.</li>",
    "<li><strong>Seller/Vendor:</strong> Verified students, lecturers, business incubators, or campus partners who passed store onboarding and KYC verification to operate storefronts.</li>",
    "<li><strong>Product:</strong> Physical merchandise (books, learning kits, crafts, campus products) or digital products (e-books, learning modules, interactive media, licensed creative assets).</li>",
    "</ul>",
    "<h3>2. Account Registration & Security</h3>",
    "<ol>",
    "<li>Buyers register via the official registration page with accurate, active email and contact information.</li>",
    "<li>Sellers must complete the store onboarding application and KYC verification before publishing products.</li>",
    "<li>You are fully responsible for safeguarding your account password and for all activities performed under your account.</li>",
    "<li>TP Preneurs reserves the right to restrict or suspend accounts involved in false data, fraud, or policy violations.</li>",
    "</ol>",
    "<h3>3. Orders, Pricing & Official Payments</h3>",
    "<ol>",
    "<li>All product prices and per-store shipping fees are displayed transparently in Indonesian Rupiah (IDR) prior to checkout confirmation.</li>",
    "<li>Buyers are responsible for reviewing product descriptions, variants, quantities, and delivery details before completing payment.</li>",
    "<li>Payments must be completed through official checkout channels on TP Preneurs, including <strong>iPaymu Payment Gateway</strong> (Virtual Account BCA, BNI, BRI, Mandiri, BSI, Permata, CIMB Niaga; QRIS for GoPay, OVO, DANA, ShopeePay; and Indomaret/Alfamart retail outlets) or official verified channels. TP Preneurs is not liable for transactions conducted outside the platform.</li>",
    "<li>Orders are automatically forwarded to each vendor upon payment verification. Unpaid orders expire automatically after the invoice deadline.</li>",
    "</ol>",
    "<h3>4. Shipping & Digital Product Fulfillment</h3>",
    "<ol>",
    "<li><strong>Physical Products:</strong> Vendors must pack items securely, ship via the selected courier, and input valid tracking numbers so buyers can track shipments in real time via <strong>My Orders</strong> or <strong>Track Order</strong>.</li>",
    "<li><strong>Digital Products:</strong> Download links or access to digital learning modules unlock automatically in the buyer's order detail page once payment is confirmed.</li>",
    "</ol>",
    "<h3>5. Intellectual Property & Product Originality</h3>",
    "<ol>",
    "<li>Sellers warrant that all listed products, learning modules, designs, and product photos are original works or backed by valid commercial licenses.</li>",
    "<li>Counterfeit goods, pirated media, illegal items, or content infringing third-party intellectual property are strictly prohibited.</li>",
    "<li>All TP Preneurs brand assets, logos, interfaces, and platform code remain the exclusive intellectual property of TP Preneurs.</li>",
    "</ol>",
    "<h3>6. Cancellation, Return & Refund Policy</h3>",
    "<ol>",
    "<li>Buyers may cancel orders before the seller processes or ships the parcel. Approved pre-shipment cancellations for paid orders receive a <strong>100% refund</strong>.</li>",
    "<li>Return or refund claims for damaged, defective, or incorrect physical items must be submitted within <strong>48 hours (2×24 hours)</strong> of delivery with an <strong>uninterrupted unboxing video</strong> clearly showing the shipping label before opening.</li>",
    "<li>Approved refunds are disbursed within <strong>3–7 business days</strong> to the buyer's original payment method or verified bank/e-wallet account. Full details are set out in our <a href=\"/refund-policy\">Refund Policy</a>.</li>",
    "<li>Digital products are non-refundable once accessed or downloaded, except for verified file corruption or duplicate charges.</li>",
    "</ol>",
    "<h3>7. Prohibited Conduct, Privacy & Governing Law</h3>",
    "<p>Users are prohibited from conducting fictitious transactions, fake reviews, or system abuse. Personal data processing is governed by our <a href=\"/privacy-policy\">Privacy Policy</a> under Indonesian Law No. 27 of 2022 (UU PDP). These Terms are governed by the laws of the Republic of Indonesia.</p>",
    "<h3>8. Official Contact & Support</h3>",
    "<p>For assistance regarding orders, terms, or partnerships, contact TP Preneurs at <a href=\"mailto:tppreneurs@gmail.com\">tppreneurs@gmail.com</a>, WhatsApp <a href=\"https://wa.me/628218866824\" target=\"_blank\" rel=\"noreferrer\">+62 821-8866-824</a> (Mon–Fri, 09:00–17:00 WITA), or Jl. Tamalate No.1, Bonto Makkio, Kec. Rappocini, Kota Makassar, Sulawesi Selatan 90222.</p>",
  ].join(""),
  id: [
    "<h2>Syarat & Ketentuan Layanan TP Preneurs</h2>",
    "<p>Selamat datang di <strong>TP Preneurs</strong> (<strong>tppreneurs.com</strong>). Harap membaca Syarat & Ketentuan ini dengan saksama. Dengan mendaftar, mengakses, atau bertransaksi di platform TP Preneurs, Anda menyatakan telah membaca, memahami, dan menyetujui seluruh ketentuan berikut.</p>",
    "<h3>1. Peran Platform & Definisi</h3>",
    "<ul>",
    "<li><strong>TP Preneurs:</strong> Platform marketplace multi-vendor yang dikembangkan oleh civitas akademika Teknologi Pendidikan untuk memasarkan media pembelajaran digital, karya inovasi mahasiswa, serta produk kreatif UMKM kampus terverifikasi.</li>",
    "<li><strong>Pengguna:</strong> Seluruh pihak terdaftar yang mengakses TP Preneurs, baik sebagai Pembeli (Buyer) maupun Penjual (Seller/Vendor).</li>",
    "<li><strong>Penjual/Vendor:</strong> Mahasiswa, dosen, inkubator bisnis, atau mitra kampus yang telah lulus proses pendaftaran toko dan verifikasi KYC untuk membuka etalase.</li>",
    "<li><strong>Produk:</strong> Barang fisik (buku cetak, alat peraga/media belajar, kerajinan, merchandise, produk UMKM kampus) atau produk digital (e-book, modul pembelajaran, media interaktif, aset kreatif terlisensi).</li>",
    "</ul>",
    "<h3>2. Pendaftaran Akun & Keamanan</h3>",
    "<ol>",
    "<li>Pembeli mendaftar melalui halaman registrasi resmi dengan alamat email aktif dan data kontak yang benar.</li>",
    "<li>Penjual wajib melengkapi pengajuan pembukaan toko dan verifikasi KYC sebelum menayangkan produk.</li>",
    "<li>Pengguna bertanggung jawab penuh atas kerahasiaan kata sandi serta seluruh aktivitas yang terjadi pada akunnya.</li>",
    "<li>TP Preneurs berhak membatasi atau membekukan akun yang terindikasi memberikan data palsu, melakukan penipuan, atau melanggar ketentuan platform.</li>",
    "</ol>",
    "<h3>3. Pemesanan, Harga & Pembayaran Resmi</h3>",
    "<ol>",
    "<li>Seluruh harga produk dan ongkos kirim per toko ditampilkan transparan dalam mata uang Rupiah (IDR) sebelum konfirmasi checkout.</li>",
    "<li>Pembeli wajib memeriksa deskripsi produk, varian, jumlah, dan alamat pengiriman sebelum menyelesaikan pembayaran.</li>",
    "<li>Pembayaran wajib diselesaikan melalui kanal resmi di halaman checkout TP Preneurs, termasuk <strong>Payment Gateway iPaymu</strong> (Virtual Account BCA, BNI, BRI, Mandiri, BSI, Permata, CIMB Niaga; QRIS untuk GoPay, OVO, DANA, ShopeePay; serta Gerai Retail Indomaret & Alfamart) atau kanal resmi terverifikasi. TP Preneurs tidak bertanggung jawab atas transaksi di luar sistem resmi.</li>",
    "<li>Pesanan diteruskan otomatis ke penjual setelah pembayaran terverifikasi sistem. Pesanan yang melewati batas waktu pembayaran akan dibatalkan otomatis.</li>",
    "</ol>",
    "<h3>4. Pengiriman & Pemenuhan Produk Digital</h3>",
    "<ol>",
    "<li><strong>Produk Fisik:</strong> Penjual wajib mengemas produk secara aman, mengirim melalui ekspedisi yang dipilih, dan menginput nomor resi sah agar pembeli dapat melacak pengiriman secara real-time di menu <strong>Pesanan Saya</strong> atau <strong>Lacak Pesanan</strong>.</li>",
    "<li><strong>Produk Digital:</strong> Tautan unduh atau akses modul pembelajaran digital aktif secara otomatis di halaman rincian pesanan pembeli setelah pembayaran terkonfirmasi.</li>",
    "</ol>",
    "<h3>5. Hak Kekayaan Intelektual (HAKI) & Orisinalitas</h3>",
    "<ol>",
    "<li>Penjual menjamin seluruh produk, modul ajar, desain, dan foto yang ditayangkan merupakan karya orisinal atau memiliki lisensi komersial yang sah.</li>",
    "<li>Dilarang keras menjual barang bajakan, produk ilegal, atau materi yang melanggar hak cipta, merek, maupun paten pihak ketiga.</li>",
    "<li>Seluruh logo, merek dagang, desain antarmuka, dan kode platform TP Preneurs merupakan kekayaan intelektual milik TP Preneurs.</li>",
    "</ol>",
    "<h3>6. Pembatalan, Retur & Pengembalian Dana (Refund)</h3>",
    "<ol>",
    "<li>Pembeli dapat membatalkan pesanan selama penjual belum memproses atau mengirim paket. Pembatalan terbayar sebelum pengiriman berhak atas <strong>pengembalian dana penuh (100%)</strong>.</li>",
    "<li>Klaim retur atau refund untuk produk fisik yang rusak, cacat, atau tidak sesuai diajukan maksimal <strong>2×24 jam (48 jam)</strong> sejak paket diterima kurir dengan melampirkan <strong>video unboxing utuh tanpa jeda</strong> yang memperlihatkan label resi sebelum paket dibuka.</li>",
    "<li>Refund yang disetujui diproses dalam <strong>3–7 hari kerja</strong> ke metode pembayaran asal atau rekening bank/e-wallet terverifikasi atas nama pembeli. Ketentuan selengkapnya tercantum pada <a href=\"/refund-policy\">Kebijakan Refund</a>.</li>",
    "<li>Produk digital tidak dapat dibatalkan atau direfund setelah diakses/diunduh, kecuali terdapat kerusakan file terverifikasi atau pembayaran ganda.</li>",
    "</ol>",
    "<h3>7. Larangan Penggunaan, Privasi & Hukum yang Berlaku</h3>",
    "<p>Pengguna dilarang melakukan transaksi fiktif, ulasan palsu, atau penyalahgunaan sistem. Perlindungan data pribadi mengacu pada <a href=\"/privacy-policy\">Kebijakan Privasi</a> sesuai UU PDP No. 27 Tahun 2022. Syarat & Ketentuan ini tunduk pada hukum Negara Republik Indonesia.</p>",
    "<h3>8. Kontak Resmi & Bantuan</h3>",
    "<p>Untuk bantuan terkait pesanan, syarat layanan, atau kemitraan, hubungi TP Preneurs melalui email <a href=\"mailto:tppreneurs@gmail.com\">tppreneurs@gmail.com</a>, WhatsApp <a href=\"https://wa.me/628218866824\" target=\"_blank\" rel=\"noreferrer\">+62 821-8866-824</a> (Senin–Jumat, 09.00–17.00 WITA), atau alamat Jl. Tamalate No.1, Bonto Makkio, Kec. Rappocini, Kota Makassar, Sulawesi Selatan 90222.</p>",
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

const normalizeTermsTitle = (rawTitle, isId) => {
  const title = toText(rawTitle, "");
  const lower = title.toLowerCase();
  if (!title) return isId ? "Syarat & Ketentuan" : "Terms & Conditions";
  if (isId && (lower === "terms & conditions" || lower === "terms and conditions" || lower === "terms")) {
    return "Syarat & Ketentuan";
  }
  if (!isId && (lower === "syarat & ketentuan" || lower === "syarat dan ketentuan")) {
    return "Terms & Conditions";
  }
  return title;
};

const normalizeTerms = (raw, lang = DEFAULT_LANG) => {
  const isId = String(lang || "").toLowerCase().startsWith("id");
  const source = raw && typeof raw === "object" ? raw : {};
  const defaultHtml = isId ? TP_TEMPLATES_TERMS.id : TP_TEMPLATES_TERMS.en;

  return {
    enabled: toBool(source.enabled, true),
    pageHeaderBackgroundDataUrl: toText(
      source.pageHeaderBackgroundDataUrl ?? source.backgroundImageDataUrl ?? source.backgroundImage,
      ""
    ),
    pageTitle: normalizeTermsTitle(source.pageTitle, isId),
    pageTextHtml: toText(
      source.pageTextHtml ?? source.pageText ?? source.contentHtml ?? source.content ?? "",
      defaultHtml
    ),
  };
};

function TermsPageSkeleton() {
  return (
    <div className="mx-auto max-w-4xl space-y-5 px-4 py-8 sm:px-6">
      <div className="h-5 w-32 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
      <div className="h-36 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="h-6 w-48 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
        <div className="h-4 w-5/6 animate-pulse rounded bg-slate-100 dark:bg-slate-800/60" />
        <div className="h-4 w-3/4 animate-pulse rounded bg-slate-100 dark:bg-slate-800/60" />
      </div>
    </div>
  );
}

export default function StoreTermsAndConditionsPage() {
  const { lang, isId, setStoreLang } = useStorePolicyLang();

  const termsQuery = useQuery({
    queryKey: ["store-customization", "terms-and-conditions", lang],
    queryFn: () => getStoreCustomization({ lang, include: "policy" }),
    staleTime: 30_000,
  });

  const customization =
    termsQuery.data?.data?.customization ||
    termsQuery.data?.customization ||
    termsQuery.data;
  const pageRaw = customization?.termsAndConditions;
  const page = useMemo(() => normalizeTerms(pageRaw, lang), [pageRaw, lang]);
  const safeHtml = useMemo(() => autoDetectAndParseHtml(page.pageTextHtml), [page.pageTextHtml]);

  if (termsQuery.isLoading) return <TermsPageSkeleton />;

  if (termsQuery.isError) {
    const errorMessage =
      termsQuery.error?.response?.data?.message ||
      termsQuery.error?.message ||
      (isId ? "Gagal memuat syarat & ketentuan." : "Failed to load terms and conditions.");
    return (
      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <UiErrorState
          title={isId ? "Gagal Memuat Syarat & Ketentuan" : "Failed to load Terms & Conditions"}
          message={errorMessage}
          onRetry={() => termsQuery.refetch()}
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
              ? "Syarat & ketentuan saat ini sedang tidak dapat diakses."
              : "Terms & conditions is currently disabled."
          }
        />
      </div>
    );
  }

  const hasBackground = Boolean(page.pageHeaderBackgroundDataUrl);

  return (
    <div className="min-h-screen bg-slate-50/50 pb-14 dark:bg-slate-950">
      <div className="mx-auto max-w-4xl space-y-5 px-4 pt-6 sm:px-6">
        {/* Breadcrumb + Inline Language Switcher */}
        <div className="flex items-center justify-between gap-3">
          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
            <Link to="/" className="transition hover:text-[#034c85] dark:hover:text-sky-400">
              {isId ? "Beranda" : "Home"}
            </Link>
            <ChevronRight className="h-3 w-3 text-slate-400" />
            <span className="font-semibold text-slate-800 dark:text-slate-200">
              {page.pageTitle}
            </span>
          </nav>

          <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white p-0.5 text-[11px] font-bold dark:border-slate-800 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setStoreLang("id")}
              className={`rounded-md px-2.5 py-1 transition ${
                isId ? "bg-[#034c85] text-white" : "text-slate-500 hover:text-slate-800 dark:text-slate-400"
              }`}
            >
              ID
            </button>
            <button
              type="button"
              onClick={() => setStoreLang("en")}
              className={`rounded-md px-2.5 py-1 transition ${
                !isId ? "bg-[#034c85] text-white" : "text-slate-500 hover:text-slate-800 dark:text-slate-400"
              }`}
            >
              EN
            </button>
          </div>
        </div>

        {/* Clean Compact Hero Header */}
        <header
          className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#034c85] to-[#022d52] px-6 py-7 text-white shadow-sm sm:px-8 sm:py-9"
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
              <FileText className="h-3.5 w-3.5 text-[#fe6f05]" />
              <span>{isId ? "Ketentuan Resmi TP Preneurs" : "TP Preneurs Official Terms"}</span>
            </div>

            <h1 className="text-2xl font-black tracking-tight sm:text-3xl text-white">
              {page.pageTitle}
            </h1>

            <p className="text-xs sm:text-sm text-slate-200/90 leading-relaxed">
              {isId
                ? "Ketentuan penggunaan akun, transaksi multi-vendor, pembayaran resmi iPaymu, pengiriman, HAKI, dan retur di TP Preneurs."
                : "Account terms, multi-vendor orders, official iPaymu payments, shipping, intellectual property, and returns on TP Preneurs."}
            </p>

            <div className="inline-flex items-center gap-1.5 pt-1 text-[11px] font-medium text-slate-300">
              <Clock className="h-3.5 w-3.5 text-[#fe6f05]" />
              <span>{isId ? "Berlaku efektif untuk seluruh pengguna tppreneurs.com" : "Effective for all tppreneurs.com users"}</span>
            </div>
          </div>
        </header>

        {/* Clean Readable Legal Document Card */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-9">
          <div
            className="tp-policy-prose max-w-none"
            dangerouslySetInnerHTML={{ __html: safeHtml }}
          />
        </section>

        {/* Compact Policy Links & Support Strip */}
        <footer className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5 text-xs dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 font-semibold text-slate-600 dark:text-slate-300">
            <Link to="/faq" className="hover:text-[#fe6f05]">
              FAQ
            </Link>
            <Link to="/refund-policy" className="hover:text-[#fe6f05]">
              {isId ? "Kebijakan Refund" : "Refund Policy"}
            </Link>
            <Link to="/privacy-policy" className="hover:text-[#fe6f05]">
              {isId ? "Kebijakan Privasi" : "Privacy Policy"}
            </Link>
            <Link to="/contact-us" className="hover:text-[#fe6f05]">
              {isId ? "Hubungi Kami" : "Contact Us"}
            </Link>
          </div>

          <div className="flex items-center gap-2">
            <a
              href="mailto:tppreneurs@gmail.com"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
            >
              <Mail className="h-3.5 w-3.5 text-[#034c85]" />
              <span>Email</span>
            </a>
            <a
              href="https://wa.me/628218866824"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-lg bg-[#fe6f05] px-2.5 py-1.5 font-bold text-white hover:bg-[#e05f00]"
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
