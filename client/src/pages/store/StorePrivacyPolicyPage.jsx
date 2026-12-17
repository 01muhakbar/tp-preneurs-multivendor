import { useMemo } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ShieldCheck, ChevronRight, Clock, Mail, MessageCircle } from "lucide-react";
import { getStoreCustomization } from "../../api/public/storeCustomizationPublic.ts";
import { UiEmptyState, UiErrorState } from "../../components/primitives/state/index.js";
import { autoDetectAndParseHtml } from "../../utils/autoDetectAndParseHtml.js";
import { useStorePolicyLang } from "../../utils/storePolicyLang.js";

const DEFAULT_LANG = "en";

// Official Real TP Preneurs Privacy Policy Templates (Bilingual ID & EN)
const TP_TEMPLATES_PRIVACY = {
  en: [
    "<h2>TP Preneurs Privacy Policy</h2>",
    "<p>Welcome to <strong>TP Preneurs</strong> (<strong>tppreneurs.com</strong>). We are committed to respecting, protecting, and lawfully processing the personal data of our buyers, student edupreneurs, and verified sellers in compliance with Law of the Republic of Indonesia No. 27 of 2022 on Personal Data Protection (UU PDP).</p>",
    "<h3>1. Information We Collect</h3>",
    "<p>To operate our multi-vendor campus marketplace and digital learning ecosystem, we collect:</p>",
    "<ul>",
    "<li><strong>Account Credentials:</strong> Full name, active email address (verified via OTP), phone/WhatsApp number, profile photo, and securely hashed password.</li>",
    "<li><strong>Seller Verification Data (KYC):</strong> Identity card (KTP/Student ID), campus or business affiliation, store profile, and payout bank account details.</li>",
    "<li><strong>Order, Shipping & Payment Metadata:</strong> Shipping address, purchased items, courier tracking numbers, and payment verification status from licensed payment gateways such as <strong>iPaymu</strong>. TP Preneurs does not store your banking PINs or card secrets.</li>",
    "<li><strong>Technical & Session Data:</strong> IP address, browser/device information, secure session cookies, and language preferences (Indonesian/English).</li>",
    "</ul>",
    "<h3>2. How We Use Your Data</h3>",
    "<ol>",
    "<li>To process, fulfill, and track multi-vendor orders for physical goods and digital learning products.</li>",
    "<li>To verify user authenticity, complete Seller KYC audits, and prevent fraudulent transactions.</li>",
    "<li>To deliver order invoices, shipment status updates, customer support, and return/refund dispute mediation.</li>",
    "<li>To comply with Indonesian e-commerce, tax, and consumer protection laws.</li>",
    "</ol>",
    "<h3>3. Limited Disclosure to Third Parties</h3>",
    "<p>TP Preneurs <strong>never sells, rents, or trades your personal data</strong>. Operational information is shared strictly on a need-to-know basis with the relevant <strong>Seller/Vendor</strong> for order fulfillment, <strong>Logistics Couriers</strong> for package delivery, and licensed <strong>Payment Gateways (including iPaymu)</strong> for transaction clearance.</p>",
    "<h3>4. Data Security & Retention</h3>",
    "<p>We apply HTTPS/SSL-TLS encryption, secure password hashing, HttpOnly authentication cookies, and role-based access control to protect your records. Data is retained while your account remains active or as required by Indonesian transaction and regulatory audit obligations.</p>",
    "<h3>5. Your Rights Under UU PDP No. 27/2022</h3>",
    "<p>You have the right to access and update your profile or shipping address via <strong>My Account</strong>, withdraw consent, or request account closure and personal data deletion by contacting our official support desk.</p>",
    "<h3>6. Data Controller Contact</h3>",
    "<p>For privacy inquiries or data protection requests, contact TP Preneurs at <a href=\"mailto:tppreneurs@gmail.com\">tppreneurs@gmail.com</a>, WhatsApp <a href=\"https://wa.me/628218866824\" target=\"_blank\" rel=\"noreferrer\">+62 821-8866-824</a> (Mon–Fri, 09:00–17:00 WITA), or Jl. Tamalate No.1, Bonto Makkio, Kec. Rappocini, Kota Makassar, Sulawesi Selatan 90222.</p>",
  ].join(""),
  id: [
    "<h2>Kebijakan Privasi TP Preneurs</h2>",
    "<p>Selamat datang di <strong>TP Preneurs</strong> (<strong>tppreneurs.com</strong>). Kami berkomitmen penuh menghormati, melindungi, dan memproses data pribadi seluruh pembeli, mahasiswa edupreneur, dan penjual terverifikasi sesuai Undang-Undang Republik Indonesia Nomor 27 Tahun 2022 tentang Perlindungan Data Pribadi (UU PDP).</p>",
    "<h3>1. Informasi yang Kami Kumpulkan</h3>",
    "<p>Untuk menjalankan ekosistem marketplace multi-vendor kampus dan media pembelajaran digital, kami mengumpulkan:</p>",
    "<ul>",
    "<li><strong>Identitas Akun:</strong> Nama lengkap, alamat email aktif (terverifikasi OTP), nomor telepon/WhatsApp, foto profil, dan kata sandi terenkripsi.</li>",
    "<li><strong>Data Verifikasi Mitra Penjual (KYC):</strong> Kartu identitas (KTP/KTM), afiliasi kampus atau usaha, profil toko, serta rekening bank pencairan dana.</li>",
    "<li><strong>Data Pesanan, Pengiriman & Pembayaran:</strong> Alamat pengiriman, rincian produk yang dipesan, nomor resi ekspedisi, serta metadata status pembayaran dari payment gateway resmi seperti <strong>iPaymu</strong>. TP Preneurs tidak pernah menyimpan PIN m-banking maupun data rahasia kartu Anda.</li>",
    "<li><strong>Data Teknis & Sesi:</strong> Alamat IP, informasi perangkat/browser, cookie sesi aman, dan preferensi bahasa (Indonesia/English).</li>",
    "</ul>",
    "<h3>2. Tujuan Penggunaan Data Pribadi</h3>",
    "<ol>",
    "<li>Memproses, memenuhi, dan melacak pesanan multi-vendor untuk produk fisik maupun produk pembelajaran digital.</li>",
    "<li>Memverifikasi keabsahan pengguna, melakukan audit KYC penjual, serta mencegah penipuan atau penyalahgunaan transaksi.</li>",
    "<li>Mengirimkan invoice pembayaran, pembaruan status pengiriman, layanan bantuan, dan mediasi sengketa retur/refund.</li>",
    "<li>Memenuhi kewajiban hukum perdagangan elektronik, perpajakan, dan perlindungan konsumen di Indonesia.</li>",
    "</ol>",
    "<h3>3. Pengungkapan Terbatas kepada Pihak Ketiga</h3>",
    "<p>TP Preneurs <strong>tidak pernah menjual, menyewakan, atau memperdagangkan data pribadi pengguna</strong>. Informasi hanya dibagikan seperlunya kepada <strong>Penjual/Vendor terkait</strong> untuk pemenuhan pesanan, <strong>Jasa Ekspedisi</strong> untuk pengantaran paket, serta <strong>Payment Gateway Resmi (termasuk iPaymu)</strong> untuk verifikasi pembayaran.</p>",
    "<h3>4. Keamanan & Retensi Data</h3>",
    "<p>Kami menerapkan enkripsi HTTPS/SSL-TLS, hashing kata sandi aman, cookie autentikasi HttpOnly, dan kontrol akses berbasis peran untuk melindungi data Anda. Data disimpan selama akun aktif atau sesuai masa retensi audit transaksi berdasarkan peraturan yang berlaku.</p>",
    "<h3>5. Hak Pemilik Data Sesuai UU PDP No. 27/2022</h3>",
    "<p>Anda berhak mengakses dan memperbarui data profil maupun alamat melalui menu <strong>Akun Saya</strong>, menarik persetujuan, atau mengajukan penutupan akun serta penghapusan data pribadi dengan menghubungi tim dukungan resmi kami.</p>",
    "<h3>6. Kontak Pengendali Data</h3>",
    "<p>Untuk pertanyaan atau permohonan terkait privasi data, hubungi TP Preneurs melalui email <a href=\"mailto:tppreneurs@gmail.com\">tppreneurs@gmail.com</a>, WhatsApp <a href=\"https://wa.me/628218866824\" target=\"_blank\" rel=\"noreferrer\">+62 821-8866-824</a> (Senin–Jumat, 09.00–17.00 WITA), atau alamat Jl. Tamalate No.1, Bonto Makkio, Kec. Rappocini, Kota Makassar, Sulawesi Selatan 90222.</p>",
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

const normalizePolicy = (raw, lang = DEFAULT_LANG) => {
  const isId = String(lang || "").toLowerCase().startsWith("id");
  const source = raw && typeof raw === "object" ? raw : {};
  const defaultTitle = isId ? "Kebijakan Privasi" : "Privacy Policy";
  const defaultHtml = isId ? TP_TEMPLATES_PRIVACY.id : TP_TEMPLATES_PRIVACY.en;
  const rawTitle = toText(source.pageTitle, "");
  const lowerTitle = rawTitle.toLowerCase();
  const pageTitle =
    !rawTitle ||
    (isId && (lowerTitle === "privacy policy" || lowerTitle === "privacy")) ||
    (!isId && lowerTitle === "kebijakan privasi")
      ? defaultTitle
      : rawTitle;

  return {
    enabled: toBool(source.enabled, true),
    pageHeaderBackgroundDataUrl: toText(
      source.pageHeaderBackgroundDataUrl ?? source.backgroundImageDataUrl ?? source.backgroundImage,
      ""
    ),
    pageTitle,
    pageTextHtml: toText(
      source.pageTextHtml ?? source.pageText ?? source.contentHtml ?? source.content ?? "",
      defaultHtml
    ),
  };
};

function PolicyPageSkeleton() {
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

export default function StorePrivacyPolicyPage() {
  const { lang, isId, setStoreLang } = useStorePolicyLang();

  const policyQuery = useQuery({
    queryKey: ["store-customization", "privacy-policy", lang],
    queryFn: () => getStoreCustomization({ lang, include: "policy" }),
    staleTime: 30_000,
  });

  const customization =
    policyQuery.data?.data?.customization ||
    policyQuery.data?.customization ||
    policyQuery.data;
  const pageRaw = customization?.privacyPolicy;
  const page = useMemo(() => normalizePolicy(pageRaw, lang), [pageRaw, lang]);
  const safeHtml = useMemo(() => autoDetectAndParseHtml(page.pageTextHtml), [page.pageTextHtml]);

  if (policyQuery.isLoading) return <PolicyPageSkeleton />;

  if (policyQuery.isError) {
    const errorMessage =
      policyQuery.error?.response?.data?.message ||
      policyQuery.error?.message ||
      (isId ? "Gagal memuat kebijakan privasi." : "Failed to load privacy policy.");
    return (
      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <UiErrorState
          title={isId ? "Gagal Memuat Kebijakan Privasi" : "Failed to load Privacy Policy"}
          message={errorMessage}
          onRetry={() => policyQuery.refetch()}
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
              ? "Kebijakan privasi saat ini sedang tidak dapat diakses."
              : "Privacy policy is currently disabled."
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
              <ShieldCheck className="h-3.5 w-3.5 text-[#fe6f05]" />
              <span>{isId ? "Perlindungan Data TP Preneurs" : "TP Preneurs Data Protection"}</span>
            </div>

            <h1 className="text-2xl font-black tracking-tight sm:text-3xl text-white">
              {page.pageTitle}
            </h1>

            <p className="text-xs sm:text-sm text-slate-200/90 leading-relaxed">
              {isId
                ? "Standar pengelolaan, keamanan, dan hak perlindungan data pribadi pembeli & penjual sesuai UU PDP No. 27 Tahun 2022."
                : "How TP Preneurs collects, secures, and protects personal data for buyers & sellers under Law No. 27/2022 (UU PDP)."}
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
            <Link to="/terms-and-conditions" className="hover:text-[#fe6f05]">
              {isId ? "Syarat & Ketentuan" : "Terms & Conditions"}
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
