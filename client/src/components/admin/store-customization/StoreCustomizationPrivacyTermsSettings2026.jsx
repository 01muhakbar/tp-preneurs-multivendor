import { useState, useRef, useEffect, useMemo } from "react";
import { useTranslation } from "react-i18next";
import {
  ShieldCheck,
  FileText,
  RotateCcw,
  RotateCw,
  Upload,
  Trash2,
  Bold,
  Italic,
  Underline,
  List,
  ListOrdered,
  Link as LinkIcon,
  Sparkles,
  Monitor,
  Smartphone,
  Eye,
  Save,
  Rocket,
  ExternalLink,
  Heading2,
  Heading3,
  Code,
  Wand2,
  Check,
  CircleHelp,
  PhoneCall,
  Mail,
  MapPin,
  Copy,
  Globe,
  ChevronDown,
  Send,
} from "lucide-react";
import StoreCustomizationTabNav2026 from "./StoreCustomizationTabNav2026.jsx";
import {
  autoDetectAndParseHtml,
  formatHtmlForSourceView,
  hasHtmlMarkup,
  isEntityEncodedHtml,
} from "../../../utils/autoDetectAndParseHtml.js";
import "./StoreCustomizationPrivacyTermsSettings2026.css";

const toText = (value, fallback = "") => {
  const normalized = String(value ?? "").trim();
  return normalized || fallback;
};

const FAQ_ITEMS_COUNT = 8;

// Official Real TP Preneurs Legal Templates (Bilingual ID & EN)
const TP_TEMPLATES = {
  privacy: {
    en: [
      "<h2>TP Preneurs Privacy Policy</h2>",
      "<p>Welcome to <strong>TP Preneurs</strong> (<strong>tppreneurs.com</strong>). We are committed to protecting and lawfully processing the personal data of our buyers, student edupreneurs, and verified merchants in compliance with Indonesian Law No. 27 of 2022 on Personal Data Protection (UU PDP).</p>",
      "<h3>1. Information We Collect</h3>",
      "<ul>",
      "<li><strong>Account Credentials:</strong> Full name, email address, phone/WhatsApp number, and encrypted password.</li>",
      "<li><strong>Seller Verification (KYC):</strong> National/Student ID, campus affiliation, store profile, and payout bank details.</li>",
      "<li><strong>Orders & Shipping:</strong> Delivery address, purchased items, courier tracking, and payment status metadata.</li>",
      "<li><strong>Technical Logs:</strong> IP address, device/browser information, and essential session cookies.</li>",
      "</ul>",
      "<h3>2. How We Use Your Data</h3>",
      "<ol>",
      "<li>To process, fulfill, and track physical and digital orders across multi-vendor stores.</li>",
      "<li>To verify user and merchant authenticity and prevent payment fraud.</li>",
      "<li>To send invoices, shipping updates, and provide customer support or dispute mediation.</li>",
      "<li>To comply with applicable Indonesian e-commerce and consumer protection regulations.</li>",
      "</ol>",
      "<h3>3. Data Sharing & Security</h3>",
      "<p>TP Preneurs <strong>never sells or rents your personal data</strong>. Operational data is shared strictly with the relevant seller, logistics courier, and licensed payment gateway (including iPaymu) to complete your transaction under SSL/TLS encryption.</p>",
      "<h3>4. Your Rights & Contact</h3>",
      "<p>You may request access, correction, or deletion of your personal data by emailing <a href=\"mailto:tppreneurs@gmail.com\">tppreneurs@gmail.com</a> or via WhatsApp at <a href=\"https://wa.me/628218866824\" target=\"_blank\" rel=\"noreferrer\">+62 821-8866-824</a>.</p>",
    ].join(""),
    id: [
      "<h2>Kebijakan Privasi TP Preneurs</h2>",
      "<p>Selamat datang di <strong>TP Preneurs</strong> (<strong>tppreneurs.com</strong>). Kami berkomitmen melindungi dan memproses data pribadi pembeli, mahasiswa edupreneur, dan penjual terverifikasi sesuai Undang-Undang Nomor 27 Tahun 2022 tentang Perlindungan Data Pribadi (UU PDP).</p>",
      "<h3>1. Informasi yang Kami Kumpulkan</h3>",
      "<ul>",
      "<li><strong>Identitas Akun:</strong> Nama lengkap, alamat email, nomor telepon/WhatsApp, dan kata sandi terenkripsi.</li>",
      "<li><strong>Verifikasi Penjual (KYC):</strong> Identitas diri (KTP/KTM), afiliasi kampus, profil toko, dan rekening pencairan dana.</li>",
      "<li><strong>Transaksi & Pengiriman:</strong> Alamat pengiriman, daftar pesanan, resi ekspedisi, dan metadata status pembayaran.</li>",
      "<li><strong>Log Teknis:</strong> Alamat IP, informasi perangkat/browser, dan cookie sesi untuk keamanan akun.</li>",
      "</ul>",
      "<h3>2. Tujuan Penggunaan Data</h3>",
      "<ol>",
      "<li>Memproses, mengonfirmasi, dan melacak pesanan produk fisik maupun digital di berbagai toko penjual.</li>",
      "<li>Memverifikasi keabsahan pengguna dan penjual serta mencegah penyalahgunaan transaksi.</li>",
      "<li>Mengirimkan invoice, pembaruan pengiriman, layanan bantuan, dan mediasi sengketa.</li>",
      "<li>Memenuhi kewajiban regulasi perdagangan elektronik dan perlindungan konsumen di Indonesia.</li>",
      "</ol>",
      "<h3>3. Berbagi Data & Keamanan</h3>",
      "<p>TP Preneurs <strong>tidak pernah menjual atau menyewakan data pribadi Anda</strong>. Data hanya dibagikan secara terbatas kepada penjual terkait, jasa ekspedisi, dan payment gateway resmi (termasuk iPaymu) guna menyelesaikan pesanan dengan proteksi enkripsi SSL/TLS.</p>",
      "<h3>4. Hak Pengguna & Kontak</h3>",
      "<p>Anda berhak mengakses, memperbaiki, atau meminta penghapusan data pribadi dengan menghubungi <a href=\"mailto:tppreneurs@gmail.com\">tppreneurs@gmail.com</a> atau WhatsApp resmi <a href=\"https://wa.me/628218866824\" target=\"_blank\" rel=\"noreferrer\">+62 821-8866-824</a>.</p>",
    ].join(""),
  },
  terms: {
    en: [
      "<h2>TP Preneurs Terms & Conditions</h2>",
      "<p>Welcome to <strong>TP Preneurs</strong> (<strong>tppreneurs.com</strong>). By creating an account, browsing, or transacting on TP Preneurs, you agree to the following platform terms.</p>",
      "<h3>1. Platform Role & Definitions</h3>",
      "<ul>",
      "<li><strong>TP Preneurs:</strong> A multi-vendor marketplace developed by Educational Technology innovators to market digital learning media, student creations, and campus MSME products.</li>",
      "<li><strong>User:</strong> Any registered Buyer or verified Vendor/Seller accessing the platform.</li>",
      "<li><strong>Products:</strong> Verified physical goods and digital learning materials (e-books, modules, interactive media).</li>",
      "</ul>",
      "<h3>2. Account Security</h3>",
      "<ol>",
      "<li>Users must provide accurate, valid registration information.</li>",
      "<li>You are responsible for keeping your password confidential and for all activity under your account.</li>",
      "<li>TP Preneurs may suspend accounts involved in fraud, counterfeit listings, or policy violations.</li>",
      "</ol>",
      "<h3>3. Orders, Pricing & Official Payments</h3>",
      "<ol>",
      "<li>All product prices and shipping costs are displayed transparently in Indonesian Rupiah (IDR) prior to checkout.</li>",
      "<li>Payments must be completed through official checkout channels, including <strong>iPaymu Payment Gateway</strong> (Virtual Account, QRIS, E-Wallet, Retail Outlets). TP Preneurs is not liable for off-platform transfers.</li>",
      "<li>Orders are forwarded to vendors automatically upon payment verification.</li>",
      "</ol>",
      "<h3>4. Shipping & Digital Access</h3>",
      "<ol>",
      "<li><strong>Physical Products:</strong> Vendors ship orders via selected couriers and update valid tracking numbers in the system.</li>",
      "<li><strong>Digital Products:</strong> Download links or access unlock automatically under <strong>My Orders</strong> once payment is confirmed.</li>",
      "</ol>",
      "<h3>5. Intellectual Property</h3>",
      "<p>Vendors guarantee that all products, modules, and images are original or properly licensed. Counterfeit or copyright-infringing products are strictly prohibited.</p>",
      "<h3>6. Cancellation, Return & Refund</h3>",
      "<p>Order cancellations before shipment and return/refund claims for damaged or incorrect items (within 48 hours of delivery with uninterrupted unboxing video) are governed by our <a href=\"/refund-policy\">Refund Policy</a>.</p>",
      "<h3>7. Governing Law & Contact</h3>",
      "<p>These Terms are governed by the laws of the Republic of Indonesia. For inquiries, contact <a href=\"mailto:tppreneurs@gmail.com\">tppreneurs@gmail.com</a> or WhatsApp <a href=\"https://wa.me/628218866824\" target=\"_blank\" rel=\"noreferrer\">+62 821-8866-824</a>.</p>",
    ].join(""),
    id: [
      "<h2>Syarat & Ketentuan Layanan TP Preneurs</h2>",
      "<p>Selamat datang di <strong>TP Preneurs</strong> (<strong>tppreneurs.com</strong>). Dengan mendaftar, mengakses, atau bertransaksi di TP Preneurs, Anda menyetujui ketentuan layanan berikut.</p>",
      "<h3>1. Peran Platform & Definisi</h3>",
      "<ul>",
      "<li><strong>TP Preneurs:</strong> Marketplace multi-vendor yang dikembangkan oleh inovator Teknologi Pendidikan untuk memasarkan media pembelajaran digital, karya inovasi mahasiswa, dan produk UMKM kampus.</li>",
      "<li><strong>Pengguna:</strong> Seluruh Pembeli (Buyer) maupun Penjual (Seller/Vendor) terverifikasi yang menggunakan layanan.</li>",
      "<li><strong>Produk:</strong> Barang fisik terdaftar dan produk digital (e-book, modul ajar, media interaktif).</li>",
      "</ul>",
      "<h3>2. Keamanan Akun</h3>",
      "<ol>",
      "<li>Pengguna wajib memberikan data pendaftaran yang benar dan akurat.</li>",
      "<li>Pengguna bertanggung jawab penuh atas kerahasiaan kata sandi dan seluruh aktivitas pada akunnya.</li>",
      "<li>TP Preneurs berhak menonaktifkan akun yang terindikasi melakukan kecurangan, transaksi fiktif, atau pelanggaran aturan.</li>",
      "</ol>",
      "<h3>3. Pemesanan, Harga & Pembayaran Resmi</h3>",
      "<ol>",
      "<li>Seluruh harga produk dan ongkos kirim ditampilkan transparan dalam Rupiah (IDR) sebelum konfirmasi checkout.</li>",
      "<li>Pembayaran wajib dilakukan melalui kanal resmi di halaman checkout, termasuk <strong>Payment Gateway iPaymu</strong> (Virtual Account, QRIS, E-Wallet, Gerai Retail). TP Preneurs tidak bertanggung jawab atas transaksi di luar sistem.</li>",
      "<li>Pesanan otomatis diteruskan ke penjual setelah pembayaran terverifikasi sistem.</li>",
      "</ol>",
      "<h3>4. Pengiriman & Akses Produk Digital</h3>",
      "<ol>",
      "<li><strong>Produk Fisik:</strong> Penjual wajib mengemas barang dengan aman dan menginput nomor resi pengiriman yang sah.</li>",
      "<li><strong>Produk Digital:</strong> Tautan unduh atau akses materi terbuka otomatis di menu <strong>Pesanan Saya</strong> setelah pembayaran terkonfirmasi.</li>",
      "</ol>",
      "<h3>5. Hak Kekayaan Intelektual (HAKI)</h3>",
      "<p>Penjual menjamin seluruh produk, modul, dan media yang dijual merupakan karya orisinal atau memiliki lisensi resmi. Dilarang menjual barang bajakan atau melanggar hak cipta.</p>",
      "<h3>6. Pembatalan, Retur & Pengembalian Dana</h3>",
      "<p>Pembatalan sebelum pengiriman serta klaim retur/refund untuk barang rusak atau tidak sesuai (maksimal 2×24 jam sejak diterima dengan video unboxing utuh) diatur lengkap pada <a href=\"/refund-policy\">Kebijakan Refund</a>.</p>",
      "<h3>7. Hukum yang Berlaku & Kontak</h3>",
      "<p>Ketentuan ini tunduk pada hukum Negara Republik Indonesia. Hubungi kami melalui <a href=\"mailto:tppreneurs@gmail.com\">tppreneurs@gmail.com</a> atau WhatsApp <a href=\"https://wa.me/628218866824\" target=\"_blank\" rel=\"noreferrer\">+62 821-8866-824</a>.</p>",
    ].join(""),
  },
  refund: {
    en: [
      "<h2>TP Preneurs Refund & Return Policy</h2>",
      "<p>At <strong>TP Preneurs</strong> (<strong>tppreneurs.com</strong>), we ensure every marketplace transaction is safe and fair. This policy explains order cancellations, return requirements, and refund processing timelines.</p>",
      "<h3>1. Cancellation Before Shipment</h3>",
      "<ol>",
      "<li>Buyers may cancel an order before the seller packs or hands the parcel to the courier.</li>",
      "<li>Approved cancellations for paid orders (via iPaymu Virtual Account, QRIS, E-Wallet, or Retail) receive a <strong>100% full refund</strong>.</li>",
      "</ol>",
      "<h3>2. Physical Product Return & Refund Eligibility</h3>",
      "<p>Claims must be submitted within <strong>48 hours (2×24 hours)</strong> after courier delivery confirmation for:</p>",
      "<ul>",
      "<li>Damaged, broken, or defective items upon arrival.</li>",
      "<li>Wrong item, variant, size, or missing quantity.</li>",
      "<li>Parcels confirmed lost in transit by the courier.</li>",
      "</ul>",
      "<h3>3. Proof & Verification Process</h3>",
      "<ol>",
      "<li>Attach an <strong>uninterrupted unboxing video</strong> clearly showing the shipping label before opening, plus product photos.</li>",
      "<li>Submit claims via <strong>My Orders</strong> or contact support with your Invoice Number.</li>",
      "<li>Our team reviews claims with the seller within <strong>1–3 business days</strong>.</li>",
      "</ol>",
      "<h3>4. Digital Products</h3>",
      "<p>Digital products (e-books, modules, templates) are <strong>non-refundable</strong> once download access is unlocked, except for verified corrupted files or duplicate charges.</p>",
      "<h3>5. Refund Disbursement Timeline</h3>",
      "<ol>",
      "<li>Approved refunds are processed within <strong>3–7 business days</strong> to your original payment method or verified bank/e-wallet account.</li>",
      "<li>Return shipping due to seller error or defects is covered by the seller/platform.</li>",
      "</ol>",
      "<h3>6. Refund Support Contact</h3>",
      "<p>Email <a href=\"mailto:tppreneurs@gmail.com\">tppreneurs@gmail.com</a> or WhatsApp <a href=\"https://wa.me/628218866824\" target=\"_blank\" rel=\"noreferrer\">+62 821-8866-824</a> (Mon–Fri, 09:00–17:00 WITA).</p>",
    ].join(""),
    id: [
      "<h2>Kebijakan Pengembalian Dana (Refund) & Retur TP Preneurs</h2>",
      "<p>Di <strong>TP Preneurs</strong> (<strong>tppreneurs.com</strong>), kami menjaga keamanan dan keadilan setiap transaksi. Kebijakan ini mengatur ketentuan pembatalan pesanan, syarat retur, dan estimasi pengembalian dana.</p>",
      "<h3>1. Pembatalan Sebelum Pengiriman</h3>",
      "<ol>",
      "<li>Pembeli dapat membatalkan pesanan selama penjual belum mengemas atau menyerahkan paket ke ekspedisi.</li>",
      "<li>Pembatalan yang disetujui untuk pesanan terbayar (melalui iPaymu Virtual Account, QRIS, E-Wallet, atau Retail) berhak atas <strong>pengembalian dana penuh (100%)</strong>.</li>",
      "</ol>",
      "<h3>2. Syarat Retur & Refund Produk Fisik</h3>",
      "<p>Pengajuan klaim wajib dilakukan maksimal <strong>2×24 jam (48 jam)</strong> sejak paket diterima kurir untuk kondisi:</p>",
      "<ul>",
      "<li>Produk diterima dalam kondisi rusak, pecah, atau cacat produksi.</li>",
      "<li>Produk, varian, ukuran, atau jumlah tidak sesuai dengan pesanan.</li>",
      "<li>Paket dinyatakan hilang selama pengiriman oleh pihak ekspedisi.</li>",
      "</ul>",
      "<h3>3. Bukti Wajib & Verifikasi</h3>",
      "<ol>",
      "<li>Lampirkan <strong>video unboxing utuh tanpa jeda</strong> mulai dari label resi terlihat jelas sebelum paket dibuka, beserta foto produk.</li>",
      "<li>Ajukan melalui menu <strong>Pesanan Saya</strong> atau hubungi layanan bantuan dengan Nomor Invoice.</li>",
      "<li>Tim kami memverifikasi klaim bersama penjual dalam <strong>1–3 hari kerja</strong>.</li>",
      "</ol>",
      "<h3>4. Produk Digital</h3>",
      "<p>Produk digital (e-book, modul belajar, template) <strong>tidak dapat direfund</strong> setelah tautan unduh terbuka, kecuali file rusak terverifikasi atau terjadi pembayaran ganda.</p>",
      "<h3>5. Metode & Estimasi Pengembalian Dana</h3>",
      "<ol>",
      "<li>Refund yang disetujui diproses dalam <strong>3–7 hari kerja</strong> ke metode pembayaran asal atau rekening bank/e-wallet atas nama pembeli.</li>",
      "<li>Ongkos kirim retur akibat kesalahan penjual atau cacat produk ditanggung oleh penjual/platform.</li>",
      "</ol>",
      "<h3>6. Kontak Bantuan Refund</h3>",
      "<p>Email <a href=\"mailto:tppreneurs@gmail.com\">tppreneurs@gmail.com</a> atau WhatsApp <a href=\"https://wa.me/628218866824\" target=\"_blank\" rel=\"noreferrer\">+62 821-8866-824</a> (Senin–Jumat, 09.00–17.00 WITA).</p>",
    ].join(""),
  },
};

const TP_STANDARD_FAQS = {
  id: [
    {
      title: "Bagaimana cara berbelanja di TP Preneurs?",
      description:
        "Pilih produk fisik atau media pembelajaran di halaman Katalog (/shop), masukkan ke keranjang, lalu selesaikan checkout menggunakan metode pembayaran resmi yang tersedia.",
    },
    {
      title: "Metode pembayaran apa saja yang tersedia?",
      description:
        "TP Preneurs mendukung Virtual Account (BCA, Mandiri, BNI, BRI, BSI, Permata, CIMB), QRIS (GoPay, OVO, DANA, ShopeePay), e-wallet, dan gerai retail melalui payment gateway iPaymu.",
    },
    {
      title: "Bagaimana cara melacak status pengiriman pesanan?",
      description:
        "Pantau status pesanan dan nomor resi kurir secara real-time melalui menu Pesanan Saya (/user/my-orders) atau halaman Lacak Pesanan (/order/tracking).",
    },
    {
      title: "Apakah pesanan yang sudah dibayar bisa dibatalkan?",
      description:
        "Ya, selama penjual belum memproses atau mengirim barang. Pembatalan sebelum pengiriman berhak atas pengembalian dana penuh (100%) sesuai Kebijakan Refund.",
    },
    {
      title: "Bagaimana cara mengajukan retur atau refund jika barang rusak?",
      description:
        "Ajukan klaim maksimal 2×24 jam setelah paket diterima dengan melampirkan video unboxing utuh tanpa jeda dan Nomor Invoice. Refund yang disetujui diproses dalam 3–7 hari kerja.",
    },
    {
      title: "Apakah produk digital bisa langsung diunduh setelah bayar?",
      description:
        "Ya. Setelah pembayaran terverifikasi otomatis oleh sistem, tautan unduhan e-book, modul, atau aset digital langsung aktif di halaman detail pesanan Anda.",
    },
    {
      title: "Bagaimana cara mendaftar menjadi penjual (Edupreneur)?",
      description:
        "Daftar akun di TP Preneurs lalu ajukan pembukaan toko melalui portal penjual (/seller/store-application) dengan melengkapi data profil usaha dan rekening pencairan.",
    },
    {
      title: "Bagaimana cara menghubungi layanan bantuan TP Preneurs?",
      description:
        "Hubungi kami melalui WhatsApp +62 821-8866-824, email tppreneurs@gmail.com, atau formulir pesan di halaman Hubungi Kami (/contact-us) pada hari Senin–Jumat, 09.00–17.00 WITA.",
    },
  ],
  en: [
    {
      title: "How do I shop on TP Preneurs?",
      description:
        "Browse physical goods or digital learning media on our Shop page (/shop), add items to your cart, and complete checkout via our official payment channels.",
    },
    {
      title: "What payment methods are supported?",
      description:
        "We support Virtual Accounts (BCA, Mandiri, BNI, BRI, BSI, Permata, CIMB), QRIS (GoPay, OVO, DANA, ShopeePay), e-wallets, and retail outlets through iPaymu Payment Gateway.",
    },
    {
      title: "How can I track my shipment?",
      description:
        "Monitor live order updates and courier tracking numbers from My Orders (/user/my-orders) or the Track Order page (/order/tracking).",
    },
    {
      title: "Can I cancel an order after payment?",
      description:
        "Yes, before the seller processes or dispatches the parcel. Approved pre-shipment cancellations receive a 100% refund per our Refund Policy.",
    },
    {
      title: "How do I request a return or refund for damaged items?",
      description:
        "Submit a claim within 48 hours of delivery with an uninterrupted unboxing video and Invoice Number. Approved refunds are processed within 3–7 business days.",
    },
    {
      title: "Are digital products available for instant download?",
      description:
        "Yes. Once payment is automatically verified, download links for e-books, modules, or digital assets unlock immediately on your order detail page.",
    },
    {
      title: "How do I register as an Edupreneur seller?",
      description:
        "Create an account and submit a store application via the seller portal (/seller/store-application) with your merchant profile and payout bank details.",
    },
    {
      title: "How do I contact TP Preneurs customer support?",
      description:
        "Reach us via WhatsApp at +62 821-8866-824, email tppreneurs@gmail.com, or the Contact Us page (/contact-us), Monday–Friday, 09:00–17:00 WITA.",
    },
  ],
};

const TP_CONTACT_PRESET = {
  id: {
    pageHeader: { pageTitle: "Hubungi Kami" },
    emailBox: {
      title: "Email Resmi",
      email: "tppreneurs@gmail.com",
      text: "Respon cepat maks. 1×24 jam kerja",
    },
    callBox: {
      title: "Telepon & WhatsApp",
      phone: "+62 821-8866-824",
      text: "Senin – Jumat, 09.00 – 17.00 WITA",
    },
    addressBox: {
      title: "Alamat Operasional",
      address: "Jl. Tamalate No.1, Bonto Makkio, Kec. Rappocini, Kota Makassar, Sulawesi Selatan 90222",
    },
    contactForm: {
      title: "Kirim Pesan Langsung",
      description: "Butuh bantuan transaksi, retur, atau kerjasama? Kirim pesan Anda melalui formulir ini.",
    },
  },
  en: {
    pageHeader: { pageTitle: "Contact Us" },
    emailBox: {
      title: "Official Email",
      email: "tppreneurs@gmail.com",
      text: "Fast response within 24 business hours",
    },
    callBox: {
      title: "Phone & WhatsApp",
      phone: "+62 821-8866-824",
      text: "Mon – Fri, 09:00 – 17:00 WITA",
    },
    addressBox: {
      title: "Office Address",
      address: "Jl. Tamalate No.1, Bonto Makkio, Kec. Rappocini, Kota Makassar, South Sulawesi 90222",
    },
    contactForm: {
      title: "Send Us a Message",
      description: "Need help with orders, refunds, or partnerships? Send us a message using this form.",
    },
  },
};

function Switch({ checked, onChange, ariaLabel }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={Boolean(checked)}
      aria-label={ariaLabel}
      onClick={() => onChange?.(!checked)}
      className={`pt26-toggle-btn ${checked ? "is-active" : "is-inactive"}`}
    >
      <span className="pt26-toggle-knob" />
    </button>
  );
}

function ImageUploadDropzone({ id, label, value, onChange, onRemove, isId }) {
  const fileInputRef = useRef(null);

  const handleFile = (file) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      alert(isId ? "Format harus gambar (JPG, PNG, WEBP)." : "Select an image file (JPG, PNG, WEBP).");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      alert(isId ? "Ukuran maksimal 5MB." : "Max file size is 5MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      if (typeof e.target?.result === "string") onChange(e.target.result);
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="pt26-field">
      <div className="flex items-center justify-between">
        <label htmlFor={id} className="pt26-label">
          {label}
        </label>
        <span className="pt26-dropzone-badge">1920×400 • Max 5MB</span>
      </div>

      {value ? (
        <div className="pt26-img-preview-box">
          <img src={value} alt="Banner Preview" />
          <button
            type="button"
            onClick={onRemove}
            className="pt26-img-remove-btn"
            title={isId ? "Hapus gambar" : "Remove image"}
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            handleFile(e.dataTransfer?.files?.[0]);
          }}
          onClick={() => fileInputRef.current?.click()}
          className="pt26-dropzone !py-4"
        >
          <input
            ref={fileInputRef}
            id={id}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(e) => {
              handleFile(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <Upload className="h-4 w-4 text-[#034c85] dark:text-blue-300" />
          <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            {isId ? "Klik atau seret banner (opsional)" : "Click or drag banner (optional)"}
          </p>
        </div>
      )}
    </div>
  );
}

function ModernPolicyEditor({ value, onChange, onApplyTemplate, isUiId, contentLang }) {
  const editorRef = useRef(null);
  const codeAreaRef = useRef(null);
  const [editorMode, setEditorMode] = useState("visual");
  const [showLinkBar, setShowLinkBar] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");
  const [formatNotice, setFormatNotice] = useState(null);

  useEffect(() => {
    const cleanHtml = autoDetectAndParseHtml(value || "<p></p>");
    if (editorMode === "visual" && editorRef.current) {
      if (
        editorRef.current.innerHTML !== cleanHtml &&
        document.activeElement !== editorRef.current
      ) {
        editorRef.current.innerHTML = cleanHtml;
      }
    } else if (editorMode === "code" && codeAreaRef.current) {
      const formatted = formatHtmlForSourceView(value || "");
      if (
        codeAreaRef.current.value !== formatted &&
        document.activeElement !== codeAreaRef.current
      ) {
        codeAreaRef.current.value = formatted;
      }
    }
  }, [value, editorMode]);

  const emitChange = (htmlContent) => {
    onChange(autoDetectAndParseHtml(htmlContent));
  };

  const applyCmd = (command, val = null) => {
    if (editorMode !== "visual") return;
    editorRef.current?.focus();
    document.execCommand(command, false, val);
    if (editorRef.current) emitChange(editorRef.current.innerHTML);
  };

  const handleApplyLink = () => {
    if (!linkUrl.trim()) return;
    applyCmd("createLink", linkUrl.trim());
    setLinkUrl("");
    setShowLinkBar(false);
  };

  const handlePaste = (e) => {
    const clipboardData = e.clipboardData;
    if (!clipboardData) return;
    const textPlain = clipboardData.getData("text/plain") || "";
    const textHtml = clipboardData.getData("text/html") || "";

    if (textPlain && (hasHtmlMarkup(textPlain) || isEntityEncodedHtml(textPlain))) {
      e.preventDefault();
      document.execCommand("insertHTML", false, autoDetectAndParseHtml(textPlain));
      if (editorRef.current) emitChange(editorRef.current.innerHTML);
      setFormatNotice(isUiId ? "HTML otomatis diformat" : "HTML auto-formatted");
      setTimeout(() => setFormatNotice(null), 2500);
      return;
    }

    if (textHtml && hasHtmlMarkup(textHtml)) {
      e.preventDefault();
      document.execCommand("insertHTML", false, autoDetectAndParseHtml(textHtml));
      if (editorRef.current) emitChange(editorRef.current.innerHTML);
    }
  };

  const handleAutoDetectTags = () => {
    if (editorMode === "visual" && editorRef.current) {
      const innerText = editorRef.current.innerText || "";
      const innerHtml = editorRef.current.innerHTML || "";
      const formatted = autoDetectAndParseHtml(hasHtmlMarkup(innerText) ? innerText : innerHtml);
      editorRef.current.innerHTML = formatted;
      emitChange(formatted);
    } else if (editorMode === "code" && codeAreaRef.current) {
      const formatted = autoDetectAndParseHtml(codeAreaRef.current.value || "");
      codeAreaRef.current.value = formatHtmlForSourceView(formatted);
      emitChange(formatted);
    }
    setFormatNotice(isUiId ? "HTML berhasil dirapikan" : "HTML formatted");
    setTimeout(() => setFormatNotice(null), 2500);
  };

  const handleToggleMode = (nextMode) => {
    if (nextMode === editorMode) return;
    if (nextMode === "code") {
      const currentHtml = editorRef.current ? editorRef.current.innerHTML : value || "";
      const formattedCode = formatHtmlForSourceView(currentHtml);
      setEditorMode("code");
      setTimeout(() => {
        if (codeAreaRef.current) codeAreaRef.current.value = formattedCode;
      }, 0);
    } else {
      const parsedHtml = autoDetectAndParseHtml(
        codeAreaRef.current ? codeAreaRef.current.value : value || ""
      );
      setEditorMode("visual");
      emitChange(parsedHtml);
      setTimeout(() => {
        if (editorRef.current) editorRef.current.innerHTML = parsedHtml;
      }, 0);
    }
  };

  const textSample = (value || "").replace(/<[^>]*>/g, " ").trim();
  const wordCount = textSample ? textSample.split(/\s+/).filter(Boolean).length : 0;
  const langUpper = contentLang === "id" ? "ID" : "EN";

  return (
    <div className="pt26-editor-container">
      <div className="pt26-editor-toolbar">
        <div className="pt26-mode-switcher mr-1">
          <button
            type="button"
            onClick={() => handleToggleMode("visual")}
            className={`pt26-mode-btn ${editorMode === "visual" ? "is-active" : ""}`}
          >
            <Eye className="h-3.5 w-3.5" />
            <span>Visual</span>
          </button>
          <button
            type="button"
            onClick={() => handleToggleMode("code")}
            className={`pt26-mode-btn ${editorMode === "code" ? "is-active" : ""}`}
          >
            <Code className="h-3.5 w-3.5" />
            <span>HTML</span>
          </button>
        </div>

        <button
          type="button"
          disabled={editorMode !== "visual"}
          onClick={() => applyCmd("formatBlock", "<h2>")}
          className="pt26-tool-btn disabled:opacity-40"
          title="Heading 2"
        >
          <Heading2 className="h-4 w-4" />
        </button>
        <button
          type="button"
          disabled={editorMode !== "visual"}
          onClick={() => applyCmd("formatBlock", "<h3>")}
          className="pt26-tool-btn disabled:opacity-40"
          title="Heading 3"
        >
          <Heading3 className="h-4 w-4" />
        </button>
        <button
          type="button"
          disabled={editorMode !== "visual"}
          onClick={() => applyCmd("bold")}
          className="pt26-tool-btn disabled:opacity-40"
          title="Bold"
        >
          <Bold className="h-4 w-4" />
        </button>
        <button
          type="button"
          disabled={editorMode !== "visual"}
          onClick={() => applyCmd("italic")}
          className="pt26-tool-btn disabled:opacity-40"
          title="Italic"
        >
          <Italic className="h-4 w-4" />
        </button>
        <button
          type="button"
          disabled={editorMode !== "visual"}
          onClick={() => applyCmd("underline")}
          className="pt26-tool-btn disabled:opacity-40"
          title="Underline"
        >
          <Underline className="h-4 w-4" />
        </button>
        <button
          type="button"
          disabled={editorMode !== "visual"}
          onClick={() => applyCmd("insertUnorderedList")}
          className="pt26-tool-btn disabled:opacity-40"
          title="Bullet List"
        >
          <List className="h-4 w-4" />
        </button>
        <button
          type="button"
          disabled={editorMode !== "visual"}
          onClick={() => applyCmd("insertOrderedList")}
          className="pt26-tool-btn disabled:opacity-40"
          title="Numbered List"
        >
          <ListOrdered className="h-4 w-4" />
        </button>
        <button
          type="button"
          disabled={editorMode !== "visual"}
          onClick={() => setShowLinkBar(!showLinkBar)}
          className={`pt26-tool-btn disabled:opacity-40 ${
            showLinkBar ? "bg-slate-200 dark:bg-slate-700" : ""
          }`}
          title="Link"
        >
          <LinkIcon className="h-4 w-4" />
        </button>
        <button
          type="button"
          disabled={editorMode !== "visual"}
          onClick={() => applyCmd("undo")}
          className="pt26-tool-btn disabled:opacity-40"
          title="Undo"
        >
          <RotateCcw className="h-4 w-4" />
        </button>
        <button
          type="button"
          disabled={editorMode !== "visual"}
          onClick={() => applyCmd("redo")}
          className="pt26-tool-btn disabled:opacity-40"
          title="Redo"
        >
          <RotateCw className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={handleAutoDetectTags}
          className="pt26-autodetect-btn"
          title={isUiId ? "Rapikan Tag HTML" : "Format HTML"}
        >
          <Wand2 className="h-3.5 w-3.5 text-[#fe6f05]" />
          <span>{isUiId ? "Format HTML" : "Format"}</span>
        </button>

        <button
          type="button"
          onClick={onApplyTemplate}
          className="pt26-template-btn"
          title={
            isUiId
              ? `Muat Template Resmi TP Preneurs (${langUpper})`
              : `Load Official TP Preneurs Template (${langUpper})`
          }
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span>{isUiId ? `Template (${langUpper})` : `Template (${langUpper})`}</span>
        </button>
      </div>

      {showLinkBar && (
        <div className="pt26-link-bar">
          <input
            type="url"
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            placeholder="https://tppreneurs.com/..."
            className="pt26-link-input"
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleApplyLink();
              }
            }}
          />
          <button type="button" onClick={handleApplyLink} className="pt26-link-apply-btn">
            {isUiId ? "Terapkan" : "Apply"}
          </button>
          <button
            type="button"
            onClick={() => setShowLinkBar(false)}
            className="text-xs text-slate-500 hover:text-slate-800 dark:text-slate-400"
          >
            ✕
          </button>
        </div>
      )}

      {editorMode === "visual" ? (
        <div
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          onInput={() => editorRef.current && emitChange(editorRef.current.innerHTML)}
          onPaste={handlePaste}
          className="pt26-editor-content focus:outline-none"
        />
      ) : (
        <textarea
          ref={codeAreaRef}
          defaultValue={formatHtmlForSourceView(value || "")}
          onChange={(e) => emitChange(e.target.value)}
          className="pt26-editor-codearea focus:outline-none"
          spellCheck={false}
        />
      )}

      <div className="pt26-editor-statusbar">
        <div className="flex items-center gap-2">
          <span className="pt26-editor-badge">
            {editorMode === "visual" ? `Visual • ${langUpper}` : `HTML • ${langUpper}`}
          </span>
          {formatNotice ? (
            <span className="pt26-editor-toast">
              <Check className="h-3.5 w-3.5" />
              <span>{formatNotice}</span>
            </span>
          ) : null}
        </div>
        <span className="text-slate-500">
          {wordCount} {isUiId ? "kata" : "words"}
        </span>
      </div>
    </div>
  );
}

export default function StoreCustomizationPrivacyTermsSettings2026({
  privacyPolicy,
  termsAndConditions,
  refundPolicy,
  faqs,
  onChangeFaqs,
  contactUs,
  onChangeContactUs,
  activeTab,
  onTabChange,
  onChangePolicy,
  onSave,
  onPublish,
  onReset,
  isSaving = false,
  isPublishing = false,
  meta = {},
  language = "en",
  onLanguageChange,
  isLoading = false,
}) {
  const { i18n } = useTranslation();

  // Separate Admin UI language from the Content language being edited
  const isUiId = String(i18n?.language || "").toLowerCase().startsWith("id");
  const contentLang = String(language || "en").toLowerCase().startsWith("id") ? "id" : "en";
  const isContentId = contentLang === "id";

  // Default to "faq" or "privacy" — ordered with the 4 iPaymu pages first
  const [subDoc, setSubDoc] = useState("faq");
  const [previewDevice, setPreviewDevice] = useState("desktop");
  const [copiedKey, setCopiedKey] = useState("");
  const [openFaqEditorIndex, setOpenFaqEditorIndex] = useState(0);
  const [previewFaqOpenIndex, setPreviewFaqOpenIndex] = useState(0);

  const isRichPolicyDoc = subDoc === "privacy" || subDoc === "terms" || subDoc === "refund";
  const policyKey =
    subDoc === "privacy"
      ? "privacyPolicy"
      : subDoc === "terms"
      ? "termsAndConditions"
      : "refundPolicy";

  const activePolicyData =
    subDoc === "privacy"
      ? privacyPolicy
      : subDoc === "terms"
      ? termsAndConditions
      : refundPolicy;

  const defaultRichTitle =
    subDoc === "privacy"
      ? isContentId
        ? "Kebijakan Privasi"
        : "Privacy Policy"
      : subDoc === "terms"
      ? isContentId
        ? "Syarat & Ketentuan"
        : "Terms & Conditions"
      : isContentId
      ? "Kebijakan Refund"
      : "Refund Policy";

  const isBlockEnabled = Boolean(activePolicyData?.enabled);
  const pageTitle = toText(activePolicyData?.pageTitle, defaultRichTitle);
  const headerBg = toText(activePolicyData?.pageHeaderBackgroundDataUrl, "");
  const pageHtml = toText(activePolicyData?.pageTextHtml, "");
  const safePreviewHtml = useMemo(() => autoDetectAndParseHtml(pageHtml), [pageHtml]);

  // Synced FAQ state
  const faqPageHeader = faqs?.pageHeader || {};
  const faqContent = faqs?.content || {};
  const faqItems = useMemo(() => {
    const rawItems = Array.isArray(faqContent?.items) ? faqContent.items : [];
    return Array.from({ length: FAQ_ITEMS_COUNT }, (_, index) => {
      const item = rawItems[index] || {};
      return {
        title: toText(item.title, ""),
        description: toText(item.description, ""),
      };
    });
  }, [faqContent?.items]);
  const faqEnabled = Boolean(faqPageHeader?.enabled || faqContent?.enabled);

  const updateFaqHeader = (field, value) => {
    onChangeFaqs?.((prev) => ({
      ...(prev || {}),
      pageHeader: { ...(prev?.pageHeader || {}), [field]: value },
    }));
  };

  const updateFaqContentEnabled = (enabled) => {
    onChangeFaqs?.((prev) => ({
      ...(prev || {}),
      content: {
        ...(prev?.content || {}),
        enabled: Boolean(enabled),
        items: Array.isArray(prev?.content?.items) ? prev.content.items : faqItems,
      },
    }));
  };

  const updateFaqItem = (index, field, value) => {
    onChangeFaqs?.((prev) => {
      const currentItems = Array.isArray(prev?.content?.items)
        ? [...prev.content.items]
        : [...faqItems];
      while (currentItems.length < FAQ_ITEMS_COUNT) {
        currentItems.push({ title: "", description: "" });
      }
      currentItems[index] = { ...(currentItems[index] || {}), [field]: value };
      return {
        ...(prev || {}),
        content: {
          ...(prev?.content || {}),
          enabled: prev?.content?.enabled ?? true,
          items: currentItems,
        },
      };
    });
  };

  const applyFaqStandardTemplate = () => {
    const templateItems = TP_STANDARD_FAQS[contentLang] || TP_STANDARD_FAQS.en;
    onChangeFaqs?.((prev) => ({
      ...(prev || {}),
      pageHeader: {
        ...(prev?.pageHeader || {}),
        enabled: true,
        pageTitle: isContentId ? "Tanya Jawab (FAQ)" : "Frequently Asked Questions",
      },
      content: {
        ...(prev?.content || {}),
        enabled: true,
        items: templateItems.map((item) => ({ ...item })),
      },
    }));
  };

  // Synced Contact Us state
  const contactHeader = contactUs?.pageHeader || {};
  const contactEmail = contactUs?.emailBox || {};
  const contactCall = contactUs?.callBox || {};
  const contactAddress = contactUs?.addressBox || {};
  const contactForm = contactUs?.contactForm || {};
  const contactEnabled = Boolean(
    contactHeader?.enabled || contactEmail?.enabled || contactCall?.enabled || contactForm?.enabled
  );

  const updateContactSection = (sectionKey, fieldKey, fieldValue) => {
    onChangeContactUs?.((prev) => ({
      ...(prev || {}),
      [sectionKey]: { ...(prev?.[sectionKey] || {}), [fieldKey]: fieldValue },
    }));
  };

  const applyContactOfficialPreset = () => {
    const preset = TP_CONTACT_PRESET[contentLang] || TP_CONTACT_PRESET.en;
    onChangeContactUs?.((prev) => ({
      ...(prev || {}),
      pageHeader: { ...(prev?.pageHeader || {}), enabled: true, pageTitle: preset.pageHeader.pageTitle },
      emailBox: { ...(prev?.emailBox || {}), enabled: true, ...preset.emailBox },
      callBox: { ...(prev?.callBox || {}), enabled: true, ...preset.callBox },
      addressBox: { ...(prev?.addressBox || {}), enabled: true, ...preset.addressBox },
      contactForm: { ...(prev?.contactForm || {}), enabled: true, ...preset.contactForm },
    }));
  };

  const handleApplyRichTemplate = () => {
    const templateSet = TP_TEMPLATES[subDoc];
    if (!templateSet) return;
    onChangePolicy(policyKey, "pageTitle", defaultRichTitle);
    onChangePolicy(policyKey, "pageTextHtml", templateSet[contentLang] || templateSet.en);
  };

  const publicOrigin =
    typeof window !== "undefined" &&
    window.location?.origin &&
    !window.location.origin.includes("localhost")
      ? window.location.origin
      : "https://tppreneurs.com";

  const subDocsMeta = [
    {
      key: "faq",
      label: isUiId ? "FAQ" : "FAQs",
      path: "/faq",
      enabled: faqEnabled,
      icon: CircleHelp,
    },
    {
      key: "refund",
      label: isUiId ? "Kebijakan Refund" : "Refund Policy",
      path: "/refund-policy",
      enabled: Boolean(refundPolicy?.enabled),
      icon: RotateCcw,
    },
    {
      key: "terms",
      label: isUiId ? "Syarat & Ketentuan" : "Terms & Conditions",
      path: "/terms-and-conditions",
      enabled: Boolean(termsAndConditions?.enabled),
      icon: FileText,
    },
    {
      key: "contact",
      label: isUiId ? "Kontak" : "Contact Us",
      path: "/contact-us",
      enabled: contactEnabled,
      icon: PhoneCall,
    },
    {
      key: "privacy",
      label: isUiId ? "Privasi" : "Privacy Policy",
      path: "/privacy-policy",
      enabled: Boolean(privacyPolicy?.enabled),
      icon: ShieldCheck,
    },
  ];

  const activeDocMeta = subDocsMeta.find((item) => item.key === subDoc) || subDocsMeta[0];
  const activeCanonicalUrl = `${publicOrigin}${activeDocMeta.path}`;
  const activeSyncedHref = `${activeDocMeta.path}?lang=${contentLang}`;

  const handleCopyText = async (key, text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(""), 2000);
    } catch {
      // ignore
    }
  };

  const handleCopyAllIpaymuLinks = () => {
    const bundle = [
      `FAQ: ${publicOrigin}/faq`,
      `Kebijakan Refund: ${publicOrigin}/refund-policy`,
      `Syarat & Ketentuan: ${publicOrigin}/terms-and-conditions`,
      `Halaman Kontak: ${publicOrigin}/contact-us`,
    ].join("\n");
    handleCopyText("all-ipaymu", bundle);
  };

  const statusLabel = isPublishing
    ? isUiId
      ? "Menerbitkan..."
      : "Publishing..."
    : isSaving
    ? isUiId
      ? "Menyimpan..."
      : "Saving..."
    : meta?.hasUnpublishedChanges
    ? isUiId
      ? "Draf Tersimpan"
      : "Draft Saved"
    : meta?.publishedAt
    ? isUiId
      ? "Diterbitkan"
      : "Published"
    : isUiId
    ? "Siap"
    : "Ready";

  return (
    <div className="pt26-wrap">
      {/* Compact Header + Content Language Switcher */}
      <div className="pt26-header-bar">
        <div className="pt26-header-top !py-4 !px-5">
          <div className="pt26-title-group">
            <div className="pt26-title-icon">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h1 className="pt26-title !text-lg">
                {isUiId ? "Kebijakan & Halaman Publik" : "Policies & Public Pages"}
              </h1>
              <p className="pt26-subtitle">
                {isUiId
                  ? "Kelola FAQ, Refund, Syarat & Ketentuan, Kontak, dan Privasi dalam 2 bahasa (ID & EN)."
                  : "Manage FAQ, Refund, Terms, Contact, and Privacy in both Indonesian & English."}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleCopyAllIpaymuLinks}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              {copiedKey === "all-ipaymu" ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-500" />
                  <span>{isUiId ? "4 Link Tersalin" : "4 URLs Copied"}</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5 text-[#fe6f05]" />
                  <span>{isUiId ? "Salin 4 Link iPaymu" : "Copy 4 iPaymu URLs"}</span>
                </>
              )}
            </button>

            <div className="pt26-lang-switcher" role="group" aria-label="Content language">
              <Globe className="ml-1.5 mr-0.5 h-3.5 w-3.5 text-[#fe6f05]" />
              <button
                type="button"
                onClick={() => onLanguageChange?.("id")}
                className={`pt26-lang-btn ${contentLang === "id" ? "is-active" : ""}`}
              >
                ID Indonesia
              </button>
              <button
                type="button"
                onClick={() => onLanguageChange?.("en")}
                className={`pt26-lang-btn ${contentLang === "en" ? "is-active" : ""}`}
              >
                EN English
              </button>
            </div>
          </div>
        </div>

        {/* Global Store Customization Tab Nav */}
        <StoreCustomizationTabNav2026 activeTab={activeTab} onTabChange={onTabChange} />

        {/* Single Clean Row: 5 Synced Policy Sub-Tabs + Active URL Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white p-2.5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center gap-1.5">
            {subDocsMeta.map((item) => {
              const Icon = item.icon;
              const active = subDoc === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setSubDoc(item.key)}
                  className={`inline-flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold transition ${
                    active
                      ? "bg-[#034c85] text-white shadow-sm"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                  }`}
                >
                  <Icon className={`h-3.5 w-3.5 ${active ? "text-[#fe6f05]" : "text-slate-400"}`} />
                  <span>{item.label}</span>
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      item.enabled ? "bg-emerald-400" : "bg-slate-400"
                    }`}
                  />
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <code className="rounded-lg bg-slate-100 px-2.5 py-1.5 text-[11px] font-semibold text-[#034c85] dark:bg-slate-800 dark:text-sky-300">
              {activeCanonicalUrl}
            </code>
            <button
              type="button"
              onClick={() => handleCopyText(activeDocMeta.key, activeCanonicalUrl)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              {copiedKey === activeDocMeta.key ? (
                <Check className="h-3 w-3 text-emerald-500" />
              ) : (
                <Copy className="h-3 w-3" />
              )}
              <span>{copiedKey === activeDocMeta.key ? (isUiId ? "Tersalin" : "Copied") : isUiId ? "Salin" : "Copy"}</span>
            </button>
            <a
              href={activeSyncedHref}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-lg bg-[#fe6f05]/10 px-2.5 py-1.5 text-[11px] font-bold text-[#fe6f05] hover:bg-[#fe6f05]/20"
            >
              <span>
                {isUiId ? `Buka (${contentLang.toUpperCase()})` : `Open (${contentLang.toUpperCase()})`}
              </span>
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>
      </div>

      {/* Main 2-Column Workspace: Left Compact Editor / Right Crisp Preview */}
      <div className="pt26-grid">
        <div className="flex flex-col gap-4">
          {isRichPolicyDoc ? (
            <>
              <div className="pt26-card !p-5">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="pt26-card-heading">
                    {activeDocMeta.label} ({contentLang.toUpperCase()})
                  </h2>
                  <div className="flex items-center gap-2.5">
                    <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                      {isBlockEnabled ? (isUiId ? "Aktif" : "Active") : isUiId ? "Nonaktif" : "Off"}
                    </span>
                    <Switch
                      checked={isBlockEnabled}
                      onChange={(val) => onChangePolicy(policyKey, "enabled", val)}
                      ariaLabel="Toggle page visibility"
                    />
                  </div>
                </div>

                <div className="pt26-field">
                  <label htmlFor="pt26-page-title" className="pt26-label">
                    {isUiId ? "Judul Halaman" : "Page Title"}
                  </label>
                  <input
                    id="pt26-page-title"
                    type="text"
                    value={activePolicyData?.pageTitle ?? ""}
                    onChange={(e) => onChangePolicy(policyKey, "pageTitle", e.target.value)}
                    placeholder={defaultRichTitle}
                    className="pt26-input"
                  />
                </div>

                <ImageUploadDropzone
                  id={`pt26-bg-${subDoc}`}
                  label={isUiId ? "Banner Header (Opsional)" : "Header Banner (Optional)"}
                  value={headerBg}
                  onChange={(dataUrl) =>
                    onChangePolicy(policyKey, "pageHeaderBackgroundDataUrl", dataUrl)
                  }
                  onRemove={() => onChangePolicy(policyKey, "pageHeaderBackgroundDataUrl", "")}
                  isId={isUiId}
                />
              </div>

              <div className="pt26-card !p-5">
                <div className="flex items-center justify-between">
                  <h2 className="pt26-card-heading">
                    {isUiId ? `Konten Dokumen (${contentLang.toUpperCase()})` : `Document Content (${contentLang.toUpperCase()})`}
                  </h2>
                </div>
                <ModernPolicyEditor
                  key={`${subDoc}-${contentLang}`}
                  value={pageHtml}
                  onChange={(nextHtml) => onChangePolicy(policyKey, "pageTextHtml", nextHtml)}
                  onApplyTemplate={handleApplyRichTemplate}
                  isUiId={isUiId}
                  contentLang={contentLang}
                />
              </div>
            </>
          ) : subDoc === "faq" ? (
            <>
              <div className="pt26-card !p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="pt26-card-heading">
                    {isUiId ? `Pengaturan FAQ (${contentLang.toUpperCase()})` : `FAQ Settings (${contentLang.toUpperCase()})`}
                  </h2>
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-slate-500">
                        {isUiId ? "Tampilkan" : "Visible"}
                      </span>
                      <Switch
                        checked={Boolean(faqContent?.enabled)}
                        onChange={(val) => {
                          updateFaqHeader("enabled", val);
                          updateFaqContentEnabled(val);
                        }}
                        ariaLabel="Toggle FAQ"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={applyFaqStandardTemplate}
                      className="pt26-template-btn"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>
                        {isUiId
                          ? `Template TP Preneurs (${contentLang.toUpperCase()})`
                          : `TP Preneurs Template (${contentLang.toUpperCase()})`}
                      </span>
                    </button>
                  </div>
                </div>

                <div className="pt26-field">
                  <label htmlFor="pt26-faq-title" className="pt26-label">
                    {isUiId ? "Judul Halaman FAQ" : "FAQ Page Title"}
                  </label>
                  <input
                    id="pt26-faq-title"
                    type="text"
                    value={faqPageHeader?.pageTitle ?? ""}
                    onChange={(e) => updateFaqHeader("pageTitle", e.target.value)}
                    placeholder={isContentId ? "Tanya Jawab (FAQ)" : "Frequently Asked Questions"}
                    className="pt26-input"
                  />
                </div>
              </div>

              <div className="pt26-card !p-5">
                <div className="flex items-center justify-between">
                  <h2 className="pt26-card-heading">
                    {isUiId ? `Daftar Pertanyaan (${contentLang.toUpperCase()})` : `Questions (${contentLang.toUpperCase()})`}
                  </h2>
                  <span className="text-[11px] font-semibold text-slate-400">
                    {faqItems.filter((i) => i.title).length}/{FAQ_ITEMS_COUNT}
                  </span>
                </div>

                <div className="space-y-2">
                  {faqItems.map((item, idx) => {
                    const isOpen = openFaqEditorIndex === idx;
                    return (
                      <div
                        key={`sync-faq-${contentLang}-${idx}`}
                        className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700"
                      >
                        <button
                          type="button"
                          onClick={() => setOpenFaqEditorIndex(isOpen ? -1 : idx)}
                          className="flex w-full items-center justify-between gap-2 bg-slate-50/80 px-3.5 py-2.5 text-left dark:bg-slate-800/60"
                        >
                          <span className="truncate text-xs font-bold text-slate-800 dark:text-slate-100">
                            {idx + 1}. {item.title || (isUiId ? "Pertanyaan kosong" : "Empty question")}
                          </span>
                          <ChevronDown
                            className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${
                              isOpen ? "rotate-180 text-[#fe6f05]" : ""
                            }`}
                          />
                        </button>
                        {isOpen ? (
                          <div className="space-y-2.5 bg-white p-3.5 dark:bg-slate-900">
                            <input
                              type="text"
                              value={item.title}
                              onChange={(e) => updateFaqItem(idx, "title", e.target.value)}
                              placeholder={isUiId ? "Tulis pertanyaan..." : "Enter question..."}
                              className="pt26-input"
                            />
                            <textarea
                              rows={2}
                              value={item.description}
                              onChange={(e) => updateFaqItem(idx, "description", e.target.value)}
                              placeholder={isUiId ? "Tulis jawaban singkat & jelas..." : "Enter concise answer..."}
                              className="pt26-input min-h-[72px]"
                            />
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          ) : (
            <div className="pt26-card !p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="pt26-card-heading">
                  {isUiId ? `Halaman Kontak (${contentLang.toUpperCase()})` : `Contact Page (${contentLang.toUpperCase()})`}
                </h2>
                <button
                  type="button"
                  onClick={applyContactOfficialPreset}
                  className="pt26-template-btn"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>
                    {isUiId
                      ? `Preset Resmi (${contentLang.toUpperCase()})`
                      : `Official Preset (${contentLang.toUpperCase()})`}
                  </span>
                </button>
              </div>

              <div className="pt26-field">
                <label htmlFor="pt26-contact-title" className="pt26-label">
                  {isUiId ? "Judul Halaman Kontak" : "Contact Page Title"}
                </label>
                <input
                  id="pt26-contact-title"
                  type="text"
                  value={contactHeader?.pageTitle ?? ""}
                  onChange={(e) => updateContactSection("pageHeader", "pageTitle", e.target.value)}
                  className="pt26-input"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-2 rounded-xl border border-slate-200 p-3 dark:border-slate-700">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-slate-800 dark:text-slate-100">
                      <Mail className="h-3.5 w-3.5 text-[#fe6f05]" />
                      <span>Email</span>
                    </span>
                    <Switch
                      checked={Boolean(contactEmail?.enabled)}
                      onChange={(val) => updateContactSection("emailBox", "enabled", val)}
                      ariaLabel="Toggle email"
                    />
                  </div>
                  <input
                    type="text"
                    value={contactEmail?.title ?? ""}
                    onChange={(e) => updateContactSection("emailBox", "title", e.target.value)}
                    className="pt26-input"
                  />
                  <input
                    type="email"
                    value={contactEmail?.email ?? ""}
                    onChange={(e) => updateContactSection("emailBox", "email", e.target.value)}
                    className="pt26-input"
                  />
                  <input
                    type="text"
                    value={contactEmail?.text ?? ""}
                    onChange={(e) => updateContactSection("emailBox", "text", e.target.value)}
                    className="pt26-input"
                  />
                </div>

                <div className="space-y-2 rounded-xl border border-slate-200 p-3 dark:border-slate-700">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-slate-800 dark:text-slate-100">
                      <PhoneCall className="h-3.5 w-3.5 text-[#fe6f05]" />
                      <span>WhatsApp</span>
                    </span>
                    <Switch
                      checked={Boolean(contactCall?.enabled)}
                      onChange={(val) => updateContactSection("callBox", "enabled", val)}
                      ariaLabel="Toggle phone"
                    />
                  </div>
                  <input
                    type="text"
                    value={contactCall?.title ?? ""}
                    onChange={(e) => updateContactSection("callBox", "title", e.target.value)}
                    className="pt26-input"
                  />
                  <input
                    type="text"
                    value={contactCall?.phone ?? ""}
                    onChange={(e) => updateContactSection("callBox", "phone", e.target.value)}
                    className="pt26-input"
                  />
                  <input
                    type="text"
                    value={contactCall?.text ?? ""}
                    onChange={(e) => updateContactSection("callBox", "text", e.target.value)}
                    className="pt26-input"
                  />
                </div>
              </div>

              <div className="space-y-2 rounded-xl border border-slate-200 p-3 dark:border-slate-700">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-slate-800 dark:text-slate-100">
                    <MapPin className="h-3.5 w-3.5 text-[#fe6f05]" />
                    <span>{isUiId ? "Alamat" : "Address"}</span>
                  </span>
                  <Switch
                    checked={Boolean(contactAddress?.enabled)}
                    onChange={(val) => updateContactSection("addressBox", "enabled", val)}
                    ariaLabel="Toggle address"
                  />
                </div>
                <input
                  type="text"
                  value={contactAddress?.title ?? ""}
                  onChange={(e) => updateContactSection("addressBox", "title", e.target.value)}
                  className="pt26-input"
                />
                <textarea
                  rows={2}
                  value={contactAddress?.address ?? ""}
                  onChange={(e) => updateContactSection("addressBox", "address", e.target.value)}
                  className="pt26-input"
                />
              </div>

              <div className="space-y-2 rounded-xl border border-slate-200 p-3 dark:border-slate-700">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-slate-800 dark:text-slate-100">
                    <Send className="h-3.5 w-3.5 text-[#fe6f05]" />
                    <span>{isUiId ? "Formulir Pesan" : "Message Form"}</span>
                  </span>
                  <Switch
                    checked={Boolean(contactForm?.enabled)}
                    onChange={(val) => updateContactSection("contactForm", "enabled", val)}
                    ariaLabel="Toggle form"
                  />
                </div>
                <input
                  type="text"
                  value={contactForm?.title ?? ""}
                  onChange={(e) => updateContactSection("contactForm", "title", e.target.value)}
                  className="pt26-input"
                />
                <textarea
                  rows={2}
                  value={contactForm?.description ?? ""}
                  onChange={(e) => updateContactSection("contactForm", "description", e.target.value)}
                  className="pt26-input"
                />
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Clean 1:1 Live Storefront Preview */}
        <div className="pt26-preview-shell">
          <div className="pt26-preview-controls">
            <div className="flex items-center gap-2">
              <Eye className="h-4 w-4 text-[#fe6f05]" />
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                {isUiId
                  ? `Pratinjau (${contentLang.toUpperCase()})`
                  : `Live Preview (${contentLang.toUpperCase()})`}
              </span>
            </div>

            <div className="pt26-device-selector">
              <button
                type="button"
                onClick={() => setPreviewDevice("desktop")}
                className={`pt26-device-btn ${previewDevice === "desktop" ? "is-active" : ""}`}
              >
                <Monitor className="h-3.5 w-3.5" />
                <span>Desktop</span>
              </button>
              <button
                type="button"
                onClick={() => setPreviewDevice("mobile")}
                className={`pt26-device-btn ${previewDevice === "mobile" ? "is-active" : ""}`}
              >
                <Smartphone className="h-3.5 w-3.5" />
                <span>Mobile</span>
              </button>
            </div>
          </div>

          <div className={`pt26-preview-frame ${previewDevice === "mobile" ? "is-mobile" : ""}`}>
            {isRichPolicyDoc ? (
              <>
                <header
                  className={`pt26-storefront-header ${headerBg ? "has-bg" : ""}`}
                  style={
                    headerBg
                      ? {
                          backgroundImage: `linear-gradient(rgba(15, 23, 42, 0.65), rgba(15, 23, 42, 0.65)), url(${headerBg})`,
                        }
                      : undefined
                  }
                >
                  <div className="pt26-storefront-header-content">
                    <span className="pt26-storefront-badge">
                      {subDoc === "privacy"
                        ? "TP PRENEURS PRIVACY"
                        : subDoc === "refund"
                        ? "TP PRENEURS REFUND"
                        : "TP PRENEURS TERMS"}
                    </span>
                    <h1 className="pt26-storefront-title">{pageTitle}</h1>
                  </div>
                </header>

                {!isBlockEnabled ? (
                  <div className="pt26-storefront-disabled-banner">
                    {isUiId
                      ? "Halaman ini sedang dinonaktifkan."
                      : "This page is currently disabled."}
                  </div>
                ) : (
                  <div
                    className="pt26-storefront-body"
                    dangerouslySetInnerHTML={{ __html: safePreviewHtml }}
                  />
                )}
              </>
            ) : subDoc === "faq" ? (
              <>
                <header className="pt26-storefront-header !py-6">
                  <div className="pt26-storefront-header-content">
                    <span className="pt26-storefront-badge">
                      {isContentId ? "PUSAT BANTUAN" : "HELP CENTER"}
                    </span>
                    <h1 className="pt26-storefront-title">
                      {toText(
                        faqPageHeader?.pageTitle,
                        isContentId ? "Tanya Jawab (FAQ)" : "Frequently Asked Questions"
                      )}
                    </h1>
                  </div>
                </header>
                <div className="space-y-2 p-4">
                  {faqItems
                    .filter((item) => item.title || item.description)
                    .map((item, idx) => {
                      const isOpen = previewFaqOpenIndex === idx;
                      return (
                        <div
                          key={`preview-faq-${idx}`}
                          className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
                        >
                          <button
                            type="button"
                            onClick={() => setPreviewFaqOpenIndex(isOpen ? -1 : idx)}
                            className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left"
                          >
                            <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                              {item.title}
                            </span>
                            <ChevronDown
                              className={`h-3.5 w-3.5 shrink-0 text-[#fe6f05] transition-transform ${
                                isOpen ? "rotate-180" : ""
                              }`}
                            />
                          </button>
                          {isOpen && item.description ? (
                            <p className="border-t border-slate-100 px-3.5 py-2.5 text-xs leading-relaxed text-slate-600 dark:border-slate-800 dark:text-slate-300">
                              {item.description}
                            </p>
                          ) : null}
                        </div>
                      );
                    })}
                </div>
              </>
            ) : (
              <>
                <header className="pt26-storefront-header !py-6">
                  <div className="pt26-storefront-header-content">
                    <span className="pt26-storefront-badge">
                      {isContentId ? "KONTAK RESMI" : "OFFICIAL SUPPORT"}
                    </span>
                    <h1 className="pt26-storefront-title">
                      {toText(contactHeader?.pageTitle, isContentId ? "Hubungi Kami" : "Contact Us")}
                    </h1>
                  </div>
                </header>
                <div className="space-y-3 p-4">
                  <div className="grid gap-2.5 sm:grid-cols-3">
                    {contactEmail?.enabled ? (
                      <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs dark:border-slate-800 dark:bg-slate-900">
                        <Mail className="mb-1.5 h-4 w-4 text-[#fe6f05]" />
                        <p className="font-bold text-slate-900 dark:text-slate-100">{contactEmail.title}</p>
                        <p className="truncate font-semibold text-[#034c85] dark:text-sky-400">
                          {contactEmail.email}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-500">{contactEmail.text}</p>
                      </div>
                    ) : null}
                    {contactCall?.enabled ? (
                      <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs dark:border-slate-800 dark:bg-slate-900">
                        <PhoneCall className="mb-1.5 h-4 w-4 text-[#fe6f05]" />
                        <p className="font-bold text-slate-900 dark:text-slate-100">{contactCall.title}</p>
                        <p className="font-semibold text-[#034c85] dark:text-sky-400">{contactCall.phone}</p>
                        <p className="mt-0.5 text-[11px] text-slate-500">{contactCall.text}</p>
                      </div>
                    ) : null}
                    {contactAddress?.enabled ? (
                      <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs dark:border-slate-800 dark:bg-slate-900">
                        <MapPin className="mb-1.5 h-4 w-4 text-[#fe6f05]" />
                        <p className="font-bold text-slate-900 dark:text-slate-100">{contactAddress.title}</p>
                        <p className="mt-0.5 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                          {contactAddress.address}
                        </p>
                      </div>
                    ) : null}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Sticky Bottom Action Bar */}
      <div className="pt26-sticky-bar">
        <div className="pt26-sticky-inner">
          <div className="flex flex-wrap items-center gap-2">
            <div className="pt26-status-pill">
              <span className="pt26-status-dot" />
              <span>{statusLabel}</span>
            </div>
            <span className="rounded-full bg-[#034c85]/10 px-2.5 py-1 text-[11px] font-extrabold text-[#034c85] dark:bg-sky-900/40 dark:text-sky-300">
              {contentLang.toUpperCase()}
            </span>
          </div>

          <div className="pt26-action-btns">
            <button
              type="button"
              onClick={onReset}
              disabled={isLoading || isSaving || isPublishing}
              className="pt26-btn-reset"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{isUiId ? "Atur Ulang" : "Reset"}</span>
            </button>

            <button
              type="button"
              onClick={() => onSave({ publish: false })}
              disabled={isLoading || isSaving || isPublishing}
              className="pt26-btn-save"
            >
              <Save className="h-3.5 w-3.5 text-[#fe6f05]" />
              <span>
                {isUiId
                  ? `Simpan Draf (${contentLang.toUpperCase()})`
                  : `Save Draft (${contentLang.toUpperCase()})`}
              </span>
            </button>

            <button
              type="button"
              onClick={onPublish}
              disabled={isLoading || isSaving || isPublishing}
              className="pt26-btn-publish"
            >
              <Rocket className="h-3.5 w-3.5" />
              <span>
                {isUiId
                  ? `Publikasikan (${contentLang.toUpperCase()})`
                  : `Publish (${contentLang.toUpperCase()})`}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
