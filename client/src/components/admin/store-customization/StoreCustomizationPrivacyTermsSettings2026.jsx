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
  Plus,
  ArrowUp,
  ArrowDown,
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

const MAX_FAQ_ITEMS = 30;

// Official Real TP Preneurs Legal Templates (Bilingual ID & EN)
const TP_TEMPLATES = {
  privacy: {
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
  },
  terms: {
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
  },
  refund: {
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
  },
};

const TP_STANDARD_FAQS = {
  id: [
    {
      title: "Bagaimana cara berbelanja di TP Preneurs?",
      description:
        "Jelajahi produk fisik atau media pembelajaran digital di halaman Katalog (/shop), tambahkan ke keranjang belanja, lalu selesaikan checkout menggunakan metode pembayaran resmi yang tersedia.",
    },
    {
      title: "Metode pembayaran apa saja yang didukung?",
      description:
        "TP Preneurs mendukung Transfer Virtual Account (BCA, Mandiri, BNI, BRI, BSI, Permata, CIMB Niaga), QRIS (GoPay, OVO, DANA, ShopeePay), e-wallet, serta gerai retail (Indomaret & Alfamart) melalui Payment Gateway iPaymu.",
    },
    {
      title: "Bagaimana cara melacak pengiriman pesanan saya?",
      description:
        "Anda dapat memantau status pesanan dan nomor resi pengiriman kurir secara real-time melalui menu Pesanan Saya (/user/my-orders) di dasbor akun atau halaman Lacak Pesanan (/order/tracking).",
    },
    {
      title: "Apakah pesanan yang sudah dibayar bisa dibatalkan?",
      description:
        "Ya, pembatalan dapat diajukan sebelum penjual memproses atau mengirim paket. Pembatalan yang disetujui sebelum pengiriman berhak atas pengembalian dana penuh (100%) sesuai Kebijakan Refund (/refund-policy).",
    },
    {
      title: "Bagaimana cara mengajukan retur atau refund jika barang rusak atau tidak sesuai?",
      description:
        "Ajukan klaim maksimal 2×24 jam sejak paket diterima kurir dengan melampirkan video unboxing utuh tanpa jeda yang menampilkan label resi serta Nomor Invoice. Refund yang disetujui diproses dalam 3–7 hari kerja.",
    },
    {
      title: "Apakah produk digital (e-book, modul, aset belajar) dapat langsung diunduh?",
      description:
        "Ya. Setelah pembayaran terverifikasi otomatis oleh sistem, tautan unduhan e-book, modul pembelajaran, atau aset kreatif digital langsung aktif di halaman rincian pesanan Anda.",
    },
    {
      title: "Bagaimana cara mendaftar sebagai penjual (Edupreneur) di TP Preneurs?",
      description:
        "Daftar akun TP Preneurs lalu ajukan pembukaan toko melalui portal penjual (/seller/store-application) dengan melengkapi profil usaha, verifikasi identitas/kampus (KYC), dan rekening pencairan dana.",
    },
    {
      title: "Bagaimana cara menghubungi layanan bantuan TP Preneurs?",
      description:
        "Hubungi tim layanan resmi kami melalui WhatsApp +62 821-8866-824, email tppreneurs@gmail.com, atau formulir pesan di halaman Hubungi Kami (/contact-us) pada Senin–Jumat, 09.00–17.00 WITA.",
    },
  ],
  en: [
    {
      title: "How do I shop on TP Preneurs?",
      description:
        "Browse physical goods or digital learning media on our Shop page (/shop), add your chosen items to the cart, and complete checkout via our official payment channels.",
    },
    {
      title: "What payment methods are supported?",
      description:
        "TP Preneurs supports Virtual Accounts (BCA, Mandiri, BNI, BRI, BSI, Permata, CIMB Niaga), QRIS instant payments (GoPay, OVO, DANA, ShopeePay), e-wallets, and retail outlets (Indomaret & Alfamart) through iPaymu Payment Gateway.",
    },
    {
      title: "How can I track my shipment status?",
      description:
        "Monitor live order updates and courier tracking numbers directly from My Orders (/user/my-orders) in your account dashboard or via the Track Order page (/order/tracking).",
    },
    {
      title: "Can I cancel my order after payment?",
      description:
        "Yes, cancellations can be requested before the seller processes or ships the package. Approved pre-shipment cancellations receive a 100% refund in accordance with our Refund Policy (/refund-policy).",
    },
    {
      title: "How do I request a return or refund for damaged or wrong items?",
      description:
        "Submit a claim within 48 hours (2×24 hours) of courier delivery by providing an uninterrupted unboxing video showing the shipping label and your Invoice Number. Approved refunds are processed within 3–7 business days.",
    },
    {
      title: "Are digital learning products available for instant download?",
      description:
        "Yes. Once payment is verified by the system, download links and access to e-books, learning modules, or creative digital assets unlock automatically on your order detail page.",
    },
    {
      title: "How do I register as an Edupreneur seller on TP Preneurs?",
      description:
        "Create an account, submit a store onboarding application via the seller portal (/seller/store-application) with your identity/campus credentials and payout bank details, and our team will verify your store.",
    },
    {
      title: "How can I contact TP Preneurs customer support?",
      description:
        "Reach our official support desk via WhatsApp at +62 821-8866-824, email tppreneurs@gmail.com, or the Contact Us page (/contact-us) on Monday–Friday, 09:00–17:00 WITA.",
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
      text: "Senin–Jumat, 09.00–17.00 WITA",
    },
    addressBox: {
      title: "Alamat Operasional",
      address: "Jl. Tamalate No.1, Bonto Makkio, Kec. Rappocini, Kota Makassar, Sulawesi Selatan 90222",
    },
    contactForm: {
      title: "Kirim Pesan Langsung",
      description: "Butuh bantuan pesanan, retur, atau kerja sama? Kirimkan pesan Anda melalui formulir ini.",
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
      text: "Mon–Fri, 09:00–17:00 WITA",
    },
    addressBox: {
      title: "Office Address",
      address: "Jl. Tamalate No.1, Bonto Makkio, Kec. Rappocini, Kota Makassar, Sulawesi Selatan 90222",
    },
    contactForm: {
      title: "Send Us a Message",
      description: "Need help with orders, returns, or partnerships? Send us a message and our team will respond promptly.",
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
          onClick={() => applyCmd("formatBlock", "<p>")}
          className="pt26-tool-btn disabled:opacity-40 text-xs font-extrabold"
          title={isUiId ? "Paragraf Normal (<p>)" : "Normal Paragraph (<p>)"}
        >
          P
        </button>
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
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              const sel = window.getSelection?.();
              const anchor = sel?.anchorNode;
              const block = anchor?.nodeType === 3 ? anchor.parentElement : anchor;
              if (block && block.closest?.("h1,h2,h3")) {
                setTimeout(() => {
                  document.execCommand("formatBlock", false, "<p>");
                  if (editorRef.current) emitChange(editorRef.current.innerHTML);
                }, 0);
              }
            }
          }}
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
  const rawPageTitle = toText(activePolicyData?.pageTitle, "");
  const pageTitle = (() => {
    const lower = rawPageTitle.toLowerCase();
    if (!rawPageTitle) return defaultRichTitle;
    if (subDoc === "terms") {
      if (isContentId && (lower === "terms & conditions" || lower === "terms and conditions")) {
        return "Syarat & Ketentuan";
      }
      if (!isContentId && (lower === "syarat & ketentuan" || lower === "syarat dan ketentuan")) {
        return "Terms & Conditions";
      }
    }
    if (subDoc === "privacy") {
      if (isContentId && lower === "privacy policy") return "Kebijakan Privasi";
      if (!isContentId && lower === "kebijakan privasi") return "Privacy Policy";
    }
    if (subDoc === "refund") {
      if (isContentId && lower === "refund policy") return "Kebijakan Refund";
      if (!isContentId && (lower === "kebijakan refund" || lower === "kebijakan pengembalian")) {
        return "Refund Policy";
      }
    }
    return rawPageTitle;
  })();
  const headerBg = toText(activePolicyData?.pageHeaderBackgroundDataUrl, "");
  const pageHtml = toText(activePolicyData?.pageTextHtml, "");
  const safePreviewHtml = useMemo(() => autoDetectAndParseHtml(pageHtml), [pageHtml]);

  // Synced FAQ state (dynamic list supporting Add, Delete, and Reorder per language)
  const faqPageHeader = faqs?.pageHeader || {};
  const faqContent = faqs?.content || {};
  const faqItems = useMemo(() => {
    const rawItems = Array.isArray(faqContent?.items) ? faqContent.items : [];
    return rawItems.slice(0, MAX_FAQ_ITEMS).map((item) => ({
      title: String(item?.title ?? ""),
      description: String(item?.description ?? ""),
    }));
  }, [faqContent?.items]);
  const faqEnabled = Boolean(faqPageHeader?.enabled || faqContent?.enabled);
  const resolvedFaqPreviewTitle = (() => {
    const raw = toText(faqPageHeader?.pageTitle, "");
    const lower = raw.toLowerCase();
    if (!raw) {
      return isContentId ? "Tanya Jawab (FAQ)" : "Frequently Asked Questions";
    }
    if (isContentId && (lower === "faqs" || lower === "faq" || lower === "frequently asked questions")) {
      return "Tanya Jawab (FAQ)";
    }
    if (!isContentId && (lower === "tanya jawab (faq)" || lower === "tanya jawab")) {
      return "Frequently Asked Questions";
    }
    return raw;
  })();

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
      if (index < 0 || index >= currentItems.length) return prev;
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

  const handleAddFaqItem = () => {
    if (faqItems.length >= MAX_FAQ_ITEMS) return;
    const nextIndex = faqItems.length;
    onChangeFaqs?.((prev) => {
      const currentItems = Array.isArray(prev?.content?.items)
        ? [...prev.content.items]
        : [...faqItems];
      if (currentItems.length >= MAX_FAQ_ITEMS) return prev;
      currentItems.push({ title: "", description: "" });
      return {
        ...(prev || {}),
        content: {
          ...(prev?.content || {}),
          enabled: prev?.content?.enabled ?? true,
          items: currentItems,
        },
      };
    });
    setOpenFaqEditorIndex(nextIndex);
  };

  const handleDeleteFaqItem = (index) => {
    onChangeFaqs?.((prev) => {
      const currentItems = Array.isArray(prev?.content?.items)
        ? [...prev.content.items]
        : [...faqItems];
      const nextItems = currentItems.filter((_, itemIdx) => itemIdx !== index);
      return {
        ...(prev || {}),
        content: {
          ...(prev?.content || {}),
          enabled: prev?.content?.enabled ?? true,
          items: nextItems,
        },
      };
    });
    setOpenFaqEditorIndex((prevOpen) => {
      if (prevOpen === index) return -1;
      if (prevOpen > index) return prevOpen - 1;
      return prevOpen;
    });
    setPreviewFaqOpenIndex((prevOpen) => {
      if (prevOpen === index) return 0;
      if (prevOpen > index) return prevOpen - 1;
      return prevOpen;
    });
  };

  const handleMoveFaqItem = (index, direction) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= faqItems.length) return;
    onChangeFaqs?.((prev) => {
      const currentItems = Array.isArray(prev?.content?.items)
        ? [...prev.content.items]
        : [...faqItems];
      if (targetIndex < 0 || targetIndex >= currentItems.length) return prev;
      const [moved] = currentItems.splice(index, 1);
      currentItems.splice(targetIndex, 0, moved);
      return {
        ...(prev || {}),
        content: {
          ...(prev?.content || {}),
          enabled: prev?.content?.enabled ?? true,
          items: currentItems,
        },
      };
    });
    setOpenFaqEditorIndex((prevOpen) => {
      if (prevOpen === index) return targetIndex;
      if (prevOpen === targetIndex) return index;
      return prevOpen;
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
    setOpenFaqEditorIndex(0);
    setPreviewFaqOpenIndex(0);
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
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <h2 className="pt26-card-heading">
                      {isUiId
                        ? `Daftar Pertanyaan (${contentLang.toUpperCase()})`
                        : `Questions (${contentLang.toUpperCase()})`}
                    </h2>
                    <span className="rounded-full bg-[#034c85]/10 px-2 py-0.5 text-[11px] font-bold text-[#034c85] dark:bg-sky-900/40 dark:text-sky-300">
                      {faqItems.length} {isUiId ? "Item" : "Items"}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={handleAddFaqItem}
                    disabled={faqItems.length >= MAX_FAQ_ITEMS}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#034c85] px-3 py-1.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#023b68] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Plus className="h-3.5 w-3.5 text-[#fe6f05]" />
                    <span>{isUiId ? "Tambah Pertanyaan" : "Add Question"}</span>
                  </button>
                </div>

                {faqItems.length === 0 ? (
                  <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-slate-300 bg-slate-50/60 px-4 py-8 text-center dark:border-slate-700 dark:bg-slate-800/30">
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      {isUiId
                        ? `Belum ada pertanyaan FAQ untuk bahasa ${contentLang.toUpperCase()}.`
                        : `No FAQ questions yet for ${contentLang.toUpperCase()}.`}
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={handleAddFaqItem}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#034c85] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#023b68]"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>{isUiId ? "Tambah Pertanyaan" : "Add Question"}</span>
                      </button>
                      <button
                        type="button"
                        onClick={applyFaqStandardTemplate}
                        className="pt26-template-btn"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        <span>
                          {isUiId
                            ? `Muat Template (${contentLang.toUpperCase()})`
                            : `Load Template (${contentLang.toUpperCase()})`}
                        </span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {faqItems.map((item, idx) => {
                      const isOpen = openFaqEditorIndex === idx;
                      return (
                        <div
                          key={`sync-faq-${contentLang}-${idx}`}
                          className={`overflow-hidden rounded-xl border transition ${
                            isOpen
                              ? "border-[#034c85]/40 shadow-sm dark:border-sky-500/40"
                              : "border-slate-200 dark:border-slate-700"
                          }`}
                        >
                          <div className="flex items-center gap-1.5 bg-slate-50/90 px-3 py-2 dark:bg-slate-800/70">
                            <button
                              type="button"
                              onClick={() => setOpenFaqEditorIndex(isOpen ? -1 : idx)}
                              className="flex min-w-0 flex-1 items-center gap-2 text-left"
                            >
                              <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[#034c85]/10 text-[10px] font-extrabold text-[#034c85] dark:bg-sky-900/50 dark:text-sky-300">
                                {idx + 1}
                              </span>
                              <span className="truncate text-xs font-bold text-slate-800 dark:text-slate-100">
                                {item.title.trim() ||
                                  (isUiId
                                    ? "Pertanyaan baru (klik untuk isi)"
                                    : "New question (click to edit)")}
                              </span>
                            </button>

                            <div className="flex shrink-0 items-center gap-1">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleMoveFaqItem(idx, -1);
                                }}
                                disabled={idx === 0}
                                title={isUiId ? "Pindah ke atas" : "Move up"}
                                className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-200/70 hover:text-slate-700 disabled:opacity-30 dark:hover:bg-slate-700 dark:hover:text-slate-200"
                              >
                                <ArrowUp className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleMoveFaqItem(idx, 1);
                                }}
                                disabled={idx === faqItems.length - 1}
                                title={isUiId ? "Pindah ke bawah" : "Move down"}
                                className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-200/70 hover:text-slate-700 disabled:opacity-30 dark:hover:bg-slate-700 dark:hover:text-slate-200"
                              >
                                <ArrowDown className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDeleteFaqItem(idx);
                                }}
                                title={isUiId ? "Hapus pertanyaan" : "Delete question"}
                                className="rounded-lg p-1 text-rose-500 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setOpenFaqEditorIndex(isOpen ? -1 : idx)}
                                aria-label="Toggle question editor"
                                className="rounded-lg p-1 text-slate-400 transition hover:text-slate-700 dark:hover:text-slate-200"
                              >
                                <ChevronDown
                                  className={`h-4 w-4 transition-transform ${
                                    isOpen ? "rotate-180 text-[#fe6f05]" : ""
                                  }`}
                                />
                              </button>
                            </div>
                          </div>

                          {isOpen ? (
                            <div className="space-y-3 border-t border-slate-200/80 bg-white p-3.5 dark:border-slate-700/80 dark:bg-slate-900">
                              <div className="space-y-1">
                                <label className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                                  {isUiId
                                    ? `Pertanyaan (${contentLang.toUpperCase()})`
                                    : `Question (${contentLang.toUpperCase()})`}
                                </label>
                                <input
                                  type="text"
                                  value={item.title}
                                  onChange={(e) => updateFaqItem(idx, "title", e.target.value)}
                                  placeholder={
                                    isContentId
                                      ? "Tulis pertanyaan dalam Bahasa Indonesia..."
                                      : "Enter question in English..."
                                  }
                                  className="pt26-input"
                                />
                              </div>

                              <div className="space-y-1">
                                <label className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                                  {isUiId
                                    ? `Jawaban (${contentLang.toUpperCase()})`
                                    : `Answer (${contentLang.toUpperCase()})`}
                                </label>
                                <textarea
                                  rows={3}
                                  value={item.description}
                                  onChange={(e) => updateFaqItem(idx, "description", e.target.value)}
                                  placeholder={
                                    isContentId
                                      ? "Tulis jawaban yang singkat, jelas, dan akurat..."
                                      : "Enter a clear and concise answer..."
                                  }
                                  className="pt26-input min-h-[84px] leading-relaxed"
                                />
                              </div>

                              <div className="flex items-center justify-between pt-1">
                                <span className="text-[11px] text-slate-400">
                                  {isUiId
                                    ? `Tersinkron otomatis dengan /faq?lang=${contentLang}`
                                    : `Synced directly with /faq?lang=${contentLang}`}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteFaqItem(idx)}
                                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-bold text-rose-500 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                  <span>{isUiId ? "Hapus Pertanyaan" : "Delete Question"}</span>
                                </button>
                              </div>
                            </div>
                          ) : null}
                        </div>
                      );
                    })}

                    {faqItems.length < MAX_FAQ_ITEMS ? (
                      <button
                        type="button"
                        onClick={handleAddFaqItem}
                        className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-[#034c85]/35 bg-[#034c85]/5 px-3 py-2.5 text-xs font-bold text-[#034c85] transition hover:border-[#034c85] hover:bg-[#034c85]/10 dark:border-sky-500/40 dark:bg-sky-950/25 dark:text-sky-300 dark:hover:bg-sky-950/40"
                      >
                        <Plus className="h-3.5 w-3.5 text-[#fe6f05]" />
                        <span>
                          {isUiId
                            ? `Tambah Pertanyaan Baru (${faqItems.length}/${MAX_FAQ_ITEMS})`
                            : `Add New Question (${faqItems.length}/${MAX_FAQ_ITEMS})`}
                        </span>
                      </button>
                    ) : null}
                  </div>
                )}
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
                <div className="space-y-2.5 rounded-xl border border-slate-200 p-3.5 dark:border-slate-700">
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
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                      {isUiId ? "Judul Kartu" : "Card Title"}
                    </label>
                    <input
                      type="text"
                      value={contactEmail?.title ?? ""}
                      onChange={(e) => updateContactSection("emailBox", "title", e.target.value)}
                      placeholder={isContentId ? "Email Resmi" : "Official Email"}
                      className="pt26-input"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                      {isUiId ? "Alamat Email" : "Email Address"}
                    </label>
                    <input
                      type="email"
                      value={contactEmail?.email ?? ""}
                      onChange={(e) => updateContactSection("emailBox", "email", e.target.value)}
                      placeholder="tppreneurs@gmail.com"
                      className="pt26-input"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                      {isUiId ? "Keterangan Waktu Respon" : "Response Note"}
                    </label>
                    <input
                      type="text"
                      value={contactEmail?.text ?? ""}
                      onChange={(e) => updateContactSection("emailBox", "text", e.target.value)}
                      placeholder={
                        isContentId
                          ? "Respon cepat maks. 1×24 jam kerja"
                          : "Fast response within 24 business hours"
                      }
                      className="pt26-input"
                    />
                  </div>
                </div>

                <div className="space-y-2.5 rounded-xl border border-slate-200 p-3.5 dark:border-slate-700">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-slate-800 dark:text-slate-100">
                      <PhoneCall className="h-3.5 w-3.5 text-[#fe6f05]" />
                      <span>{isUiId ? "Telepon & WhatsApp" : "Phone & WhatsApp"}</span>
                    </span>
                    <Switch
                      checked={Boolean(contactCall?.enabled)}
                      onChange={(val) => updateContactSection("callBox", "enabled", val)}
                      ariaLabel="Toggle phone"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                      {isUiId ? "Judul Kartu" : "Card Title"}
                    </label>
                    <input
                      type="text"
                      value={contactCall?.title ?? ""}
                      onChange={(e) => updateContactSection("callBox", "title", e.target.value)}
                      placeholder={isContentId ? "Telepon & WhatsApp" : "Phone & WhatsApp"}
                      className="pt26-input"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                      {isUiId ? "Nomor Resmi" : "Phone / WhatsApp Number"}
                    </label>
                    <input
                      type="text"
                      value={contactCall?.phone ?? ""}
                      onChange={(e) => updateContactSection("callBox", "phone", e.target.value)}
                      placeholder="+62 821-8866-824"
                      className="pt26-input"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                      {isUiId ? "Jam Operasional" : "Operating Hours"}
                    </label>
                    <input
                      type="text"
                      value={contactCall?.text ?? ""}
                      onChange={(e) => updateContactSection("callBox", "text", e.target.value)}
                      placeholder={
                        isContentId
                          ? "Senin–Jumat, 09.00–17.00 WITA"
                          : "Mon–Fri, 09:00–17:00 WITA"
                      }
                      className="pt26-input"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-2.5 rounded-xl border border-slate-200 p-3.5 dark:border-slate-700">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-slate-800 dark:text-slate-100">
                    <MapPin className="h-3.5 w-3.5 text-[#fe6f05]" />
                    <span>{isUiId ? "Alamat Operasional" : "Office Address"}</span>
                  </span>
                  <Switch
                    checked={Boolean(contactAddress?.enabled)}
                    onChange={(val) => updateContactSection("addressBox", "enabled", val)}
                    ariaLabel="Toggle address"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                    {isUiId ? "Judul Kartu Alamat" : "Address Card Title"}
                  </label>
                  <input
                    type="text"
                    value={contactAddress?.title ?? ""}
                    onChange={(e) => updateContactSection("addressBox", "title", e.target.value)}
                    placeholder={isContentId ? "Alamat Operasional" : "Office Address"}
                    className="pt26-input"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                    {isUiId ? "Alamat Lengkap" : "Full Address"}
                  </label>
                  <textarea
                    rows={2}
                    value={contactAddress?.address ?? ""}
                    onChange={(e) => updateContactSection("addressBox", "address", e.target.value)}
                    placeholder="Jl. Tamalate No.1, Bonto Makkio, Kec. Rappocini, Kota Makassar, Sulawesi Selatan 90222"
                    className="pt26-input leading-relaxed"
                  />
                </div>
              </div>

              <div className="space-y-2.5 rounded-xl border border-slate-200 p-3.5 dark:border-slate-700">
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
                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                    {isUiId ? "Judul Formulir" : "Form Heading"}
                  </label>
                  <input
                    type="text"
                    value={contactForm?.title ?? ""}
                    onChange={(e) => updateContactSection("contactForm", "title", e.target.value)}
                    placeholder={isContentId ? "Kirim Pesan Langsung" : "Send Us a Message"}
                    className="pt26-input"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                    {isUiId ? "Deskripsi Formulir" : "Form Description"}
                  </label>
                  <textarea
                    rows={2}
                    value={contactForm?.description ?? ""}
                    onChange={(e) => updateContactSection("contactForm", "description", e.target.value)}
                    placeholder={
                      isContentId
                        ? "Butuh bantuan pesanan, retur, atau kerja sama? Kirimkan pesan Anda melalui formulir ini."
                        : "Need help with orders, returns, or partnerships? Send us a message and our team will respond promptly."
                    }
                    className="pt26-input leading-relaxed"
                  />
                </div>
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
                      {isContentId ? "PUSAT BANTUAN TP PRENEURS" : "TP PRENEURS HELP CENTER"}
                    </span>
                    <h1 className="pt26-storefront-title">{resolvedFaqPreviewTitle}</h1>
                  </div>
                </header>
                {!faqContent?.enabled ? (
                  <div className="pt26-storefront-disabled-banner">
                    {isUiId
                      ? "Daftar FAQ sedang disembunyikan dari publik."
                      : "FAQ list is currently hidden from the public storefront."}
                  </div>
                ) : (
                  <div className="space-y-2 p-4">
                    {faqItems.filter((item) => item.title.trim() || item.description.trim()).length === 0 ? (
                      <div className="rounded-xl border border-dashed border-slate-200 px-4 py-8 text-center text-xs text-slate-400 dark:border-slate-700">
                        {isContentId
                          ? "Belum ada pertanyaan FAQ yang ditampilkan."
                          : "No FAQ questions to display yet."}
                      </div>
                    ) : (
                      faqItems
                        .filter((item) => item.title.trim() || item.description.trim())
                        .map((item, idx) => {
                          const isOpen = previewFaqOpenIndex === idx;
                          return (
                            <div
                              key={`preview-faq-${idx}`}
                              className={`overflow-hidden rounded-xl border transition ${
                                isOpen
                                  ? "border-[#034c85]/45 bg-white shadow-sm dark:border-sky-500/45 dark:bg-slate-900"
                                  : "border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => setPreviewFaqOpenIndex(isOpen ? -1 : idx)}
                                className="flex w-full items-center justify-between gap-2.5 px-3.5 py-3 text-left"
                              >
                                <div className="flex min-w-0 items-center gap-2.5">
                                  <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[#034c85]/10 text-[10px] font-extrabold text-[#034c85] dark:bg-sky-900/45 dark:text-sky-300">
                                    {String(idx + 1).padStart(2, "0")}
                                  </span>
                                  <span className="text-xs font-bold leading-snug text-slate-900 dark:text-slate-100">
                                    {item.title}
                                  </span>
                                </div>
                                <ChevronDown
                                  className={`h-3.5 w-3.5 shrink-0 text-[#fe6f05] transition-transform ${
                                    isOpen ? "rotate-180" : ""
                                  }`}
                                />
                              </button>
                              {isOpen && item.description ? (
                                <p className="border-t border-slate-100 bg-slate-50/70 px-3.5 py-2.5 text-xs leading-relaxed text-slate-600 dark:border-slate-800 dark:bg-slate-950/40 dark:text-slate-300">
                                  {item.description}
                                </p>
                              ) : null}
                            </div>
                          );
                        })
                    )}
                  </div>
                )}
              </>
            ) : (
              <>
                <header className="pt26-storefront-header !py-6">
                  <div className="pt26-storefront-header-content">
                    <span className="pt26-storefront-badge">
                      {isContentId ? "PUSAT BANTUAN & KONTAK" : "OFFICIAL SUPPORT"}
                    </span>
                    <h1 className="pt26-storefront-title">
                      {toText(contactHeader?.pageTitle, isContentId ? "Hubungi Kami" : "Contact Us")}
                    </h1>
                  </div>
                </header>
                <div className="space-y-3.5 p-4">
                  <div className={`grid gap-2.5 ${previewDevice === "mobile" ? "grid-cols-1" : "sm:grid-cols-2"}`}>
                    {contactEmail?.enabled ? (
                      <div className="rounded-xl border border-slate-200 bg-white p-3.5 text-xs dark:border-slate-800 dark:bg-slate-900">
                        <div className="mb-2 flex items-center justify-between gap-2">
                          <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#034c85]/10 text-[#fe6f05] dark:bg-sky-900/40">
                            <Mail className="h-3.5 w-3.5" />
                          </span>
                          <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#fe6f05]">
                            {contactEmail.title}
                          </span>
                        </div>
                        <p className="break-all font-bold text-[#034c85] dark:text-sky-300">
                          {contactEmail.email}
                        </p>
                        <p className="mt-1 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                          {contactEmail.text}
                        </p>
                      </div>
                    ) : null}

                    {contactCall?.enabled ? (
                      <div className="rounded-xl border border-slate-200 bg-white p-3.5 text-xs dark:border-slate-800 dark:bg-slate-900">
                        <div className="mb-2 flex items-center justify-between gap-2">
                          <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#034c85]/10 text-[#fe6f05] dark:bg-sky-900/40">
                            <PhoneCall className="h-3.5 w-3.5" />
                          </span>
                          <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#fe6f05]">
                            {contactCall.title}
                          </span>
                        </div>
                        <p className="font-bold text-[#034c85] dark:text-sky-300">
                          {contactCall.phone}
                        </p>
                        <p className="mt-1 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                          {contactCall.text}
                        </p>
                      </div>
                    ) : null}

                    {contactAddress?.enabled ? (
                      <div
                        className={`rounded-xl border border-slate-200 bg-white p-3.5 text-xs dark:border-slate-800 dark:bg-slate-900 ${
                          previewDevice === "mobile" ? "" : "sm:col-span-2"
                        }`}
                      >
                        <div className="mb-2 flex items-center justify-between gap-2">
                          <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#034c85]/10 text-[#fe6f05] dark:bg-sky-900/40">
                            <MapPin className="h-3.5 w-3.5" />
                          </span>
                          <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#fe6f05]">
                            {contactAddress.title}
                          </span>
                        </div>
                        <p className="text-[11px] font-semibold leading-relaxed text-slate-700 dark:text-slate-200">
                          {contactAddress.address}
                        </p>
                      </div>
                    ) : null}
                  </div>

                  {contactForm?.enabled ? (
                    <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs dark:border-slate-800 dark:bg-slate-900">
                      <p className="text-sm font-extrabold text-slate-900 dark:text-slate-100">
                        {toText(
                          contactForm.title,
                          isContentId ? "Kirim Pesan Langsung" : "Send Us a Message"
                        )}
                      </p>
                      <p className="mt-1 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                        {contactForm.description}
                      </p>
                      <div className="mt-3 space-y-2">
                        <div className="h-7 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[10px] text-slate-400 dark:border-slate-700 dark:bg-slate-800/70">
                          {isContentId ? "Nama Lengkap" : "Full Name"}
                        </div>
                        <div className="h-7 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[10px] text-slate-400 dark:border-slate-700 dark:bg-slate-800/70">
                          {isContentId ? "Alamat Email" : "Email Address"}
                        </div>
                        <div className="h-12 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[10px] text-slate-400 dark:border-slate-700 dark:bg-slate-800/70">
                          {isContentId ? "Pesan atau Pertanyaan..." : "Write your message..."}
                        </div>
                        <div className="inline-flex items-center gap-1.5 rounded-lg bg-[#034c85] px-3 py-1.5 text-[11px] font-bold text-white">
                          <Send className="h-3 w-3 text-[#fe6f05]" />
                          <span>{isContentId ? "Kirim Pesan" : "Send Message"}</span>
                        </div>
                      </div>
                    </div>
                  ) : null}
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
