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
  CheckCircle2,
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
  RefreshCw,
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

// Official TP Preneurs Standard Legal Templates (Bilingual ID & EN)
const TP_TEMPLATES = {
  privacy: {
    en: [
      "<h2>TP Preneurs Privacy Policy</h2>",
      "<p>Welcome to TP Preneurs (<strong>tppreneurs.com</strong>). We are fully committed to respecting, protecting, and lawfully processing the personal data of our campus innovators, student edupreneurs, merchants, and buyers in compliance with Law of the Republic of Indonesia No. 27 of 2022 on Personal Data Protection (UU PDP) and relevant e-commerce standards.</p>",
      "<h3>1. Information We Collect</h3>",
      "<p>To enable multi-vendor campus marketplace transactions, educational tools, and support services, we collect:</p>",
      "<ul>",
      "<li><strong>Account Credentials:</strong> Full name, active email address, phone/WhatsApp number, profile avatar, and securely hashed passwords.</li>",
      "<li><strong>Vendor Verification Data (Seller KYC):</strong> National identity (KTP/Student Card), academic institution affiliation, payout bank account details, and merchant store profile.</li>",
      "<li><strong>Transaction & Logistics Data:</strong> Delivery destination address, purchased items, order receipts, shipping preferences, and payment confirmation metadata.</li>",
      "<li><strong>Device & Interaction Logs:</strong> IP address, browser type, operating system, unique device identifiers, and site interaction cookies.</li>",
      "</ul>",
      "<h3>2. Purpose & Lawful Processing</h3>",
      "<p>Your personal information is processed exclusively for legitimate purposes, including:</p>",
      "<ol>",
      "<li>Processing, fulfilling, and tracking multi-vendor orders for physical goods and verified digital products.</li>",
      "<li>Verifying buyer authenticity and validating academic innovation showcases submitted by student merchants.</li>",
      "<li>Delivering order notifications, invoices, shipping tracking status, and account security notices.</li>",
      "<li>Providing customer care, dispute mediation, and resolving order inquiries.</li>",
      "<li>Preventing fraudulent checkouts, payment abuse, and unauthorized workspace access.</li>",
      "<li>Complying with applicable Indonesian consumer protection, tax, and electronic commerce laws.</li>",
      "</ol>",
      "<h3>3. Data Disclosure & Third Parties</h3>",
      "<p>TP Preneurs <strong>never sells, rents, or trades your personal data</strong> to third parties for independent marketing. Information is shared strictly on a need-to-know operational basis with designated vendors for order packaging, integrated logistics carriers for package dispatch, and licensed payment gateways for transaction clearance.</p>",
      "<h3>4. Data Security & Retention</h3>",
      "<p>We deploy modern SSL/TLS encryption, granular role-based access controls, and robust infrastructure monitoring to prevent unauthorized access, alteration, or disclosure. Personal data is maintained as long as your account remains active or as required by regulatory audit requirements.</p>",
      "<h3>5. Your Rights as a Data Subject</h3>",
      "<p>Under Indonesian Personal Data Protection legislation, you hold the right to access, verify, request corrections to your records, or request complete account erasure and data deletion by contacting our official support desk at support@tppreneurs.com.</p>",
      "<h3>6. Contact & Support</h3>",
      "<p>For privacy inquiries or rights enforcement, contact our support team at <a href=\"mailto:support@tppreneurs.com\">support@tppreneurs.com</a> or via WhatsApp at <a href=\"https://wa.me/628218866824\" target=\"_blank\" rel=\"noreferrer\">+62 821-8866-824</a>.</p>",
    ].join(""),
    id: [
      "<h2>Kebijakan Privasi TP Preneurs</h2>",
      "<p>Selamat datang di TP Preneurs (<strong>tppreneurs.com</strong>). Kami berkomitmen penuh untuk menghormati, melindungi, dan memperlakukan data pribadi seluruh civitas akademika, mitra wirausaha kampus (edupreneur), penjual (seller), serta pembeli (buyer) dengan standar keamanan tertinggi sesuai Undang-Undang Republik Indonesia Nomor 27 Tahun 2022 tentang Perlindungan Data Pribadi (UU PDP).</p>",
      "<h3>1. Informasi yang Kami Kumpulkan</h3>",
      "<p>Untuk mendukung kelancaran ekosistem perdagangan elektronik multi-vendor dan media pembelajaran, kami mengumpulkan data yang mencakup:</p>",
      "<ul>",
      "<li><strong>Identitas Akun:</strong> Nama lengkap, alamat email aktif, nomor telepon/WhatsApp, foto profil, dan kata sandi yang terenkripsi.</li>",
      "<li><strong>Data Verifikasi Mitra Penjual (KYC Seller):</strong> Kartu Identitas (KTP/Kartu Mahasiswa/NIM), bukti afiliasi institusi kampus, rekening bank pencairan dana, dan profil toko.</li>",
      "<li><strong>Informasi Transaksi & Pengiriman:</strong> Alamat pengiriman, rincian produk yang dipesan, riwayat checkout, preferensi ekspedisi, dan metadata pembayaran.</li>",
      "<li><strong>Data Perangkat & Log Akses:</strong> Alamat IP, jenis peramban (browser), sistem operasi, pengidentifikasi perangkat unik, dan data cookie.</li>",
      "</ul>",
      "<h3>2. Tujuan Penggunaan Data Pribadi</h3>",
      "<p>Data pribadi yang dikumpulkan digunakan semata-mata untuk tujuan yang sah, antara lain:</p>",
      "<ol>",
      "<li>Memproses, mengonfirmasi, dan memfasilitasi pesanan produk fisik maupun akses modul digital antar-multi-vendor.</li>",
      "<li>Memverifikasi keabsahan identitas pembeli serta kelaikan etalase karya inovasi yang dijual oleh merchant kampus.</li>",
      "<li>Mengirimkan notifikasi pembaruan status transaksi, tanda terima pembayaran (invoice), dan informasi pengiriman pesanan.</li>",
      "<li>Menyediakan layanan bantuan pelanggan (customer service) dan penyelesaian kendala pesanan.</li>",
      "<li>Mendeteksi, mencegah kecurangan transaksi (fraud), dan melindungi keamanan akun dari akses tanpa hak.</li>",
      "<li>Memenuhi seluruh kewajiban hukum dan regulasi perdagangan elektronik yang berlaku di Indonesia.</li>",
      "</ol>",
      "<h3>3. Pengungkapan Informasi kepada Pihak Ketiga</h3>",
      "<p>TP Preneurs <strong>tidak pernah menjual, menyewakan, atau memperdagangkan data pribadi pengguna</strong> kepada pihak mana pun. Pengungkapan data hanya dilakukan secara terbatas untuk kebutuhan operasional: kepada Penjual terkait untuk pemenuhan pesanan, mitra logistik resmi untuk pengantaran paket, dan payment gateway resmi untuk verifikasi pembayaran.</p>",
      "<h3>4. Keamanan & Retensi Data</h3>",
      "<p>Kami menerapkan standar enkripsi Secure Sockets Layer (SSL/TLS), sistem autentikasi aman, serta protokol proteksi server untuk melindungi data dari kebocoran, kehilangan, atau manipulasi. Data disimpan selama akun aktif atau sesuai ketentuan regulasi transaksi komersial.</p>",
      "<h3>5. Hak-Hak Pemilik Data Pribadi</h3>",
      "<p>Sesuai UU PDP No. 27/2022, Anda memiliki hak penuh untuk mengakses, memperbaiki data yang tidak akurat, menarik persetujuan, atau mengajukan permohonan penutupan akun dan penghapusan data pribadi (right to erasure) dengan menghubungi tim bantuan resmi kami.</p>",
      "<h3>6. Kontak Pengendali Data & Bantuan</h3>",
      "<p>Untuk pertanyaan, konsultasi, atau permohonan terkait data pribadi, hubungi tim kami melalui email <a href=\"mailto:support@tppreneurs.com\">support@tppreneurs.com</a> atau WhatsApp resmi <a href=\"https://wa.me/628218866824\" target=\"_blank\" rel=\"noreferrer\">+62 821-8866-824</a>.</p>",
    ].join(""),
  },
  terms: {
    en: [
      "<h2>TP Preneurs Terms & Conditions of Service</h2>",
      "<p>Welcome to <strong>TP Preneurs</strong> (<strong>tppreneurs.com</strong>). Please review these Terms and Conditions carefully. By registering, browsing, or purchasing on TP Preneurs, you acknowledge that you have read, understood, and agreed to be bound by these platform terms.</p>",
      "<h3>1. Definitions & Platform Scope</h3>",
      "<ul>",
      "<li><strong>TP Preneurs:</strong> A multi-vendor digital marketplace designed to empower campus edupreneurs, student innovators, and verified businesses in showcasing and commercializing authentic products.</li>",
      "<li><strong>User:</strong> Any individual or entity accessing the platform, acting either as a Buyer or a Vendor/Seller.</li>",
      "<li><strong>Vendor/Seller:</strong> Verified campus students, faculty innovators, or affiliated business incubators authorized to operate storefronts.</li>",
      "<li><strong>Product:</strong> Physical merchandise, campus innovations, crafts, or digital goods (study modules, e-books, licensed creative assets).</li>",
      "</ul>",
      "<h3>2. Account Registration & Security</h3>",
      "<ol>",
      "<li>Users must supply accurate, complete, and verifiable details during account creation.</li>",
      "<li>You hold full responsibility for safeguarding your password credentials and for all actions performed under your account.</li>",
      "<li>TP Preneurs reserves the right to suspend accounts or revoke store privileges if fraudulent activity or policy violations are detected.</li>",
      "</ol>",
      "<h3>3. Orders, Pricing & Payment</h3>",
      "<ol>",
      "<li>All item prices are listed transparently in Indonesian Rupiah (IDR) prior to checkout confirmation.</li>",
      "<li>Buyers are expected to review product specifications, delivery fees, and terms prior to completing payment.</li>",
      "<li>Payments must be cleared through official payment channels (Licensed Payment Gateway or TP Preneurs Official Accounts). TP Preneurs assumes no liability for settlements made outside the platform.</li>",
      "<li>Orders are dispatched to vendors upon successful automated or audited payment clearance.</li>",
      "</ol>",
      "<h3>4. Shipping & Delivery Terms</h3>",
      "<ol>",
      "<li><strong>Physical Items:</strong> Sellers must securely pack products and transfer consignments to selected logistics carriers within platform deadlines.</li>",
      "<li><strong>Digital Downloads:</strong> Access to licensed learning media or digital assets is unlocked immediately upon order status confirmation.</li>",
      "<li>Vendors must provide valid courier tracking waybills to facilitate real-time delivery status updates.</li>",
      "</ol>",
      "<h3>5. Intellectual Property & Originality</h3>",
      "<ol>",
      "<li>Sellers warrant that all listed creations, designs, courseware, and photography are original works or backed by legitimate commercial licenses.</li>",
      "<li>Selling counterfeit items, pirated media, or material infringing on third-party trademarks/copyrights is strictly prohibited.</li>",
      "<li>All TP Preneurs brand identity assets, logos, interfaces, and proprietary code remain the exclusive property of TP Preneurs.</li>",
      "</ol>",
      "<h3>6. Cancellation, Return & Refund Policy</h3>",
      "<ol>",
      "<li>Buyers may cancel orders prior to vendor dispatch processing.</li>",
      "<li>Return claims for damaged or incorrect physical products must be submitted with an <strong>uninterrupted unboxing video recording</strong> within 48 hours of carrier delivery confirmation.</li>",
      "<li>Approved claims will be resolved through product replacement or refund to the buyer's original payment method within 3–7 business days.</li>",
      "<li>Digital downloads are non-refundable once accessed, except in cases of persistent file corruption verified by support.</li>",
      "</ol>",
      "<h3>7. Prohibited Conduct & Dispute Resolution</h3>",
      "<p>Users shall not utilize TP Preneurs for prohibited commercial items, fraudulent transactions, or system abuse. Disagreements between buyers and sellers are mediated internally in accordance with the laws of the Republic of Indonesia.</p>",
    ].join(""),
    id: [
      "<h2>Syarat & Ketentuan Layanan TP Preneurs</h2>",
      "<p>Selamat datang di <strong>TP Preneurs</strong> (<strong>tppreneurs.com</strong>). Harap membaca Syarat & Ketentuan ini dengan saksama. Dengan mendaftar, mengakses, atau bertransaksi di platform TP Preneurs, Anda menyatakan telah membaca, memahami, dan menyetujui seluruh ketentuan yang tercantum di bawah ini.</p>",
      "<h3>1. Definisi & Peran Platform</h3>",
      "<ul>",
      "<li><strong>TP Preneurs:</strong> Platform pasar daring (marketplace multi-vendor) yang memfasilitasi temu-bisnis, promosi, dan transaksi produk edukasi, karya inovasi mahasiswa, serta komoditas UMKM kampus.</li>",
      "<li><strong>Pengguna:</strong> Seluruh pihak yang mengakses dan memanfaatkan layanan TP Preneurs, baik sebagai Pembeli (Buyer) maupun Penjual (Seller/Vendor).</li>",
      "<li><strong>Penjual/Vendor:</strong> Mahasiswa, dosen, inkubator bisnis, atau civitas akademika yang telah terverifikasi untuk membuka etalase toko dan menjual produk.</li>",
      "<li><strong>Produk:</strong> Barang fisik (kerajinan, merchandise, olahan pangan terdaftar, prototipe) atau produk digital (modul belajar, buku elektronik, aset desain, karya terlisensi).</li>",
      "</ul>",
      "<h3>2. Pendaftaran Akun & Keamanan Kredensial</h3>",
      "<ol>",
      "<li>Pengguna wajib memberikan data yang jujur, akurat, dan terkini saat membuat akun di TP Preneurs.</li>",
      "<li>Pengguna bertanggung jawab penuh atas kerahasiaan kata sandi dan seluruh aktivitas yang terjadi di bawah akun terdaftarnya.</li>",
      "<li>TP Preneurs berhak menolak pendaftaran, menonaktifkan fitur toko, atau membekukan akun yang terindikasi memberikan data palsu atau melakukan tindakan yang merugikan ekosistem platform.</li>",
      "</ol>",
      "<h3>3. Transaksi, Harga & Pembayaran</h3>",
      "<ol>",
      "<li>Semua harga produk tertera dalam mata uang Rupiah (IDR) secara transparan sebelum proses checkout dilakukan.</li>",
      "<li>Pembeli wajib meneliti deskripsi, spesifikasi, dan estimasi biaya pengiriman sebelum melakukan konfirmasi pembelian.</li>",
      "<li>Pembayaran wajib diselesaikan melalui saluran resmi (Payment Gateway / Rekening Resmi TP Preneurs) sesuai instruksi invoice. TP Preneurs tidak bertanggung jawab atas transaksi di luar sistem resmi.</li>",
      "<li>Pesanan akan diteruskan kepada penjual setelah pembayaran diverifikasi oleh sistem.</li>",
      "</ol>",
      "<h3>4. Pengiriman & Pemenuhan Pesanan</h3>",
      "<ol>",
      "<li><strong>Produk Fisik:</strong> Penjual wajib mengemas produk dengan standar aman dan menyerahkan paket ke pihak ekspedisi yang dipilih pembeli selambat-lambatnya dalam batas waktu yang ditentukan sistem.</li>",
      "<li><strong>Produk Digital:</strong> Akses unduh atau lisensi modul digital akan aktif secara instan pada menu dashboard akun pembeli setelah status pesanan terkonfirmasi selesai.</li>",
      "<li>Nomor resi pengiriman yang sah wajib diinput oleh penjual untuk memungkinkan pelacakan pesanan secara real-time.</li>",
      "</ol>",
      "<h3>5. Hak Kekayaan Intelektual (HAKI) & Orisinalitas Produk</h3>",
      "<ol>",
      "<li>Penjual menjamin bahwa seluruh karya inovasi, modul, desain, dan foto produk yang dipajang adalah karya orisinal atau memiliki hak lisensi komersial yang sah.</li>",
      "<li>Dilarang keras menjual barang bajakan, plagiat karya orang lain, atau materi yang melanggar hak cipta, merek, atau paten pihak ketiga.</li>",
      "<li>Seluruh logo, merek dagang, desain antarmuka, dan kode sumber platform TP Preneurs adalah kekayaan intelektual milik TP Preneurs dan dilindungi oleh undang-undang.</li>",
      "</ol>",
      "<h3>6. Kebijakan Pembatalan, Retur & Pengembalian Dana (Refund)</h3>",
      "<ol>",
      "<li>Pembeli dapat membatalkan pesanan selama penjual belum memproses atau mengirimkan barang.</li>",
      "<li>Pengajuan komplain atau retur barang fisik wajib menyertakan <strong>bukti rekaman video unboxing utuh tanpa jeda</strong> maksimal 2x24 jam sejak paket berstatus diterima menurut kurir.</li>",
      "<li>Komplain yang disetujui akibat kerusakan barang, cacat produksi, atau ketidaksesuaian varian akan diselesaikan melalui penggantian barang atau pengembalian dana (refund) melalui dompet/rekening pembeli dalam 3–7 hari kerja.</li>",
      "<li>Produk digital yang telah diunduh tidak dapat dibatalkan atau direfund, kecuali terdapat kerusakan file yang tidak dapat diperbaiki oleh penjual.</li>",
      "</ol>",
      "<h3>7. Larangan Penggunaan & Penyelesaian Sengketa</h3>",
      "<p>Pengguna dilarang keras melakukan transaksi fiktif, ulasan palsu, atau penyalahgunaan platform. Perselisihan antara pembeli dan penjual difasilitasi melalui musyawarah internal dan tunduk pada yurisdiksi hukum Negara Republik Indonesia.</p>",
    ].join(""),
  },
  refund: {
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
  },
};

const TP_STANDARD_FAQS = {
  id: [
    {
      title: "Bagaimana cara berbelanja produk di TP Preneurs?",
      description:
        "Anda dapat menjelajahi katalog produk, memilih produk fisik atau media pembelajaran yang diinginkan, menambahkannya ke keranjang belanja, lalu menyelesaikan checkout dengan metode pembayaran resmi yang tersedia.",
    },
    {
      title: "Metode pembayaran apa saja yang didukung?",
      description:
        "TP Preneurs mendukung pembayaran melalui Transfer Bank Virtual Account (BCA, Mandiri, BNI, BRI, BSI, Permata, CIMB), QRIS (ShopeePay, GoPay, OVO, DANA), e-wallet, dan gerai retail melalui payment gateway resmi yang terintegrasi.",
    },
    {
      title: "Bagaimana cara melacak pengiriman pesanan saya?",
      description:
        "Anda dapat memantau status pesanan dan nomor resi pengiriman kurir secara langsung melalui menu Pesanan Saya di dasbor akun pelanggan atau halaman Lacak Pesanan.",
    },
    {
      title: "Apakah saya bisa membatalkan pesanan yang sudah dibayar?",
      description:
        "Pembatalan dapat diajukan sebelum pesanan diproses atau dikirim oleh penjual (merchant). Pembatalan yang disetujui sebelum pengiriman berhak atas pengembalian dana sesuai Kebijakan Refund kami.",
    },
    {
      title: "Bagaimana cara mendaftar sebagai penjual (Edupreneur) di TP Preneurs?",
      description:
        "Daftar akun di TP Preneurs, lengkapi formulir pengajuan toko beserta data verifikasi identitas/kampus dan rekening pencairan, lalu tunggu proses persetujuan tim admin.",
    },
    {
      title: "Apakah produk digital (e-book, modul, video tutorial) dapat langsung diunduh?",
      description:
        "Ya. Setelah pembayaran terverifikasi oleh sistem, tautan unduhan produk digital akan otomatis aktif dan dapat diakses di halaman rincian pesanan akun Anda.",
    },
    {
      title: "Bagaimana jika produk fisik yang diterima rusak atau tidak sesuai?",
      description:
        "Anda dapat mengajukan klaim penggantian atau pengembalian dana (refund) maksimal 2x24 jam sejak paket diterima dengan melampirkan bukti video unboxing utuh tanpa jeda. Dana refund yang disetujui diproses dalam 3–7 hari kerja.",
    },
    {
      title: "Bagaimana cara menghubungi pusat bantuan pelanggan TP Preneurs?",
      description:
        "Anda dapat menghubungi tim layanan pelanggan kami melalui WhatsApp resmi (+62 821-8866-824), email tppreneurs@gmail.com, atau formulir pesan pada halaman Kontak Kami.",
    },
  ],
  en: [
    {
      title: "How do I purchase products on TP Preneurs?",
      description:
        "Browse our catalog, select the educational tools, digital modules, or creative campus products you need, add them to your cart, and complete checkout using our official payment channels.",
    },
    {
      title: "What payment methods are supported?",
      description:
        "TP Preneurs supports Virtual Accounts (BCA, Mandiri, BNI, BRI, BSI, Permata, CIMB), QRIS instant payments (GoPay, OVO, ShopeePay, DANA), e-wallets, and retail outlets through our integrated payment gateway.",
    },
    {
      title: "How can I track my shipment status?",
      description:
        "You can monitor live order milestones and courier tracking numbers directly from the My Orders menu in your customer account dashboard or via the Track Order page.",
    },
    {
      title: "Can I cancel my order after payment?",
      description:
        "Order cancellations can be requested before the seller processes or ships the package. Approved cancellations before dispatch are eligible for a full refund in accordance with our Refund Policy.",
    },
    {
      title: "How do I register as an Edupreneur seller on TP Preneurs?",
      description:
        "Register an account, submit a store onboarding application with your identity/campus credentials and payout details, and our verification team will review your merchant store.",
    },
    {
      title: "Are digital learning resources available for instant download?",
      description:
        "Yes. Once your payment is verified by the system, download links and access to digital modules or e-books unlock automatically on your order detail page.",
    },
    {
      title: "What is the return or refund policy for damaged or incorrect goods?",
      description:
        "You may submit a replacement or refund claim within 48 hours of delivery by providing an uninterrupted unboxing video and order invoice. Approved refunds are processed within 3–7 business days.",
    },
    {
      title: "How can I contact TP Preneurs customer support?",
      description:
        "Reach out through our official WhatsApp (+62 821-8866-824), email us at tppreneurs@gmail.com, or submit a message on our Contact Us page.",
    },
  ],
};

const TP_CONTACT_PRESET = {
  id: {
    pageHeader: { pageTitle: "Hubungi Kami" },
    emailBox: {
      title: "Email Kami",
      email: "tppreneurs@gmail.com",
      text: "Respon cepat 1x24 jam",
    },
    callBox: {
      title: "Telepon & WhatsApp",
      phone: "+62 821-8866-824",
      text: "Senin - Jumat, 09:00 - 17:00 WITA",
    },
    addressBox: {
      title: "Alamat Operasional",
      address: "Jl. Tamalate No.1, Bonto Makkio, Kec. Rappocini, Kota Makassar, Sulawesi Selatan 90222",
    },
    contactForm: {
      title: "Kirim Pesan Langsung",
      description: "Tim layanan pelanggan kami siap membantu pertanyaan dan kebutuhan kerjasama Anda.",
    },
  },
  en: {
    pageHeader: { pageTitle: "Contact Us" },
    emailBox: {
      title: "Email Us",
      email: "tppreneurs@gmail.com",
      text: "Fast response within 24h",
    },
    callBox: {
      title: "Phone & WhatsApp",
      phone: "+62 821-8866-824",
      text: "Mon - Fri, 09:00 - 17:00 WITA",
    },
    addressBox: {
      title: "Office Address",
      address: "Jl. Tamalate No.1, Bonto Makkio, Kec. Rappocini, Kota Makassar, South Sulawesi 90222",
    },
    contactForm: {
      title: "Send Us a Message",
      description: "Our customer support team is ready to answer inquiries and collaboration requests.",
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
      alert(
        isId
          ? "Format file harus berupa gambar (JPG, PNG, WEBP)."
          : "Please select an image file (JPG, PNG, WEBP)."
      );
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      alert(
        isId
          ? "Ukuran gambar maksimal 5MB."
          : "Image size must not exceed 5MB."
      );
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      if (typeof e.target?.result === "string") {
        onChange(e.target.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    const file = e.dataTransfer?.files?.[0];
    handleFile(file);
  };

  return (
    <div className="pt26-field">
      <div className="flex items-center justify-between">
        <label htmlFor={id} className="pt26-label">
          {label}
        </label>
        <span className="pt26-dropzone-badge">
          {isId ? "1920x400 • Maks 5MB" : "1920x400 • Max 5MB"}
        </span>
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
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className="pt26-dropzone"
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
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#034c85]/10 text-[#034c85] dark:bg-[#034c85]/20 dark:text-blue-300">
            <Upload className="h-5 w-5" />
          </div>
          <div className="text-center">
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              {isId ? "Klik atau seret gambar banner ke sini" : "Click or drag header banner image here"}
            </p>
            <p className="text-[11px] text-slate-400">
              {isId ? "Mendukung format JPG, PNG, WEBP (Maksimal 5MB)" : "Supports JPG, PNG, WEBP (Max 5MB)"}
            </p>
          </div>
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
    const cleanHtml = autoDetectAndParseHtml(htmlContent);
    onChange(cleanHtml);
  };

  const applyCmd = (command, val = null) => {
    if (editorMode !== "visual") return;
    editorRef.current?.focus();
    document.execCommand(command, false, val);
    if (editorRef.current) {
      emitChange(editorRef.current.innerHTML);
    }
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
      const parsed = autoDetectAndParseHtml(textPlain);
      document.execCommand("insertHTML", false, parsed);
      if (editorRef.current) {
        emitChange(editorRef.current.innerHTML);
      }
      setFormatNotice(
        isUiId
          ? "✓ Tag HTML otomatis terdeteksi & diformat!"
          : "✓ HTML tags auto-detected & formatted!"
      );
      setTimeout(() => setFormatNotice(null), 3000);
      return;
    }

    if (textHtml && hasHtmlMarkup(textHtml)) {
      e.preventDefault();
      const parsed = autoDetectAndParseHtml(textHtml);
      document.execCommand("insertHTML", false, parsed);
      if (editorRef.current) {
        emitChange(editorRef.current.innerHTML);
      }
    }
  };

  const handleAutoDetectTags = () => {
    let currentRaw = "";
    if (editorMode === "visual" && editorRef.current) {
      const innerText = editorRef.current.innerText || "";
      const innerHtml = editorRef.current.innerHTML || "";
      currentRaw = hasHtmlMarkup(innerText) ? innerText : innerHtml;
      const formatted = autoDetectAndParseHtml(currentRaw);
      editorRef.current.innerHTML = formatted;
      emitChange(formatted);
    } else if (editorMode === "code" && codeAreaRef.current) {
      const codeVal = codeAreaRef.current.value || "";
      const formatted = autoDetectAndParseHtml(codeVal);
      codeAreaRef.current.value = formatHtmlForSourceView(formatted);
      emitChange(formatted);
    }
    setFormatNotice(
      isUiId
        ? "✓ Simbol HTML berhasil dideteksi & diformat!"
        : "✓ HTML symbols detected & formatted!"
    );
    setTimeout(() => setFormatNotice(null), 3000);
  };

  const handleToggleMode = (nextMode) => {
    if (nextMode === editorMode) return;
    if (nextMode === "code") {
      const currentHtml = editorRef.current ? editorRef.current.innerHTML : (value || "");
      const formattedCode = formatHtmlForSourceView(currentHtml);
      setEditorMode("code");
      setTimeout(() => {
        if (codeAreaRef.current) {
          codeAreaRef.current.value = formattedCode;
        }
      }, 0);
    } else {
      const codeVal = codeAreaRef.current ? codeAreaRef.current.value : (value || "");
      const parsedHtml = autoDetectAndParseHtml(codeVal);
      setEditorMode("visual");
      emitChange(parsedHtml);
      setTimeout(() => {
        if (editorRef.current) {
          editorRef.current.innerHTML = parsedHtml;
        }
      }, 0);
    }
  };

  const handleVisualBlur = () => {
    if (!editorRef.current) return;
    const innerText = editorRef.current.innerText || "";
    if (hasHtmlMarkup(innerText) || isEntityEncodedHtml(editorRef.current.innerHTML)) {
      const parsed = autoDetectAndParseHtml(
        hasHtmlMarkup(innerText) ? innerText : editorRef.current.innerHTML
      );
      if (parsed !== editorRef.current.innerHTML) {
        editorRef.current.innerHTML = parsed;
        emitChange(parsed);
      }
    }
  };

  const textSample = (value || "").replace(/<[^>]*>/g, " ").trim();
  const charCount = textSample.length;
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
            title={isUiId ? "Tampilan Visual (WYSIWYG)" : "Visual Mode"}
          >
            <Eye className="h-3.5 w-3.5" />
            <span>Visual</span>
          </button>
          <button
            type="button"
            onClick={() => handleToggleMode("code")}
            className={`pt26-mode-btn ${editorMode === "code" ? "is-active" : ""}`}
            title={isUiId ? "Kode Sumber HTML" : "HTML Source View"}
          >
            <Code className="h-3.5 w-3.5" />
            <span>{isUiId ? "Kode HTML" : "HTML Code"}</span>
          </button>
        </div>

        <span className="pt26-tool-divider" />

        <button
          type="button"
          disabled={editorMode !== "visual"}
          onClick={() => applyCmd("formatBlock", "<h2>")}
          className="pt26-tool-btn disabled:opacity-40"
          title="Heading 2 (<h2>)"
        >
          <Heading2 className="h-4 w-4" />
        </button>
        <button
          type="button"
          disabled={editorMode !== "visual"}
          onClick={() => applyCmd("formatBlock", "<h3>")}
          className="pt26-tool-btn disabled:opacity-40"
          title="Heading 3 (<h3>)"
        >
          <Heading3 className="h-4 w-4" />
        </button>
        <span className="pt26-tool-divider" />
        <button
          type="button"
          disabled={editorMode !== "visual"}
          onClick={() => applyCmd("bold")}
          className="pt26-tool-btn disabled:opacity-40"
          title="Bold (Ctrl+B)"
        >
          <Bold className="h-4 w-4" />
        </button>
        <button
          type="button"
          disabled={editorMode !== "visual"}
          onClick={() => applyCmd("italic")}
          className="pt26-tool-btn disabled:opacity-40"
          title="Italic (Ctrl+I)"
        >
          <Italic className="h-4 w-4" />
        </button>
        <button
          type="button"
          disabled={editorMode !== "visual"}
          onClick={() => applyCmd("underline")}
          className="pt26-tool-btn disabled:opacity-40"
          title="Underline (Ctrl+U)"
        >
          <Underline className="h-4 w-4" />
        </button>
        <span className="pt26-tool-divider" />
        <button
          type="button"
          disabled={editorMode !== "visual"}
          onClick={() => applyCmd("insertUnorderedList")}
          className="pt26-tool-btn disabled:opacity-40"
          title={isUiId ? "Daftar Poin" : "Bullet List"}
        >
          <List className="h-4 w-4" />
        </button>
        <button
          type="button"
          disabled={editorMode !== "visual"}
          onClick={() => applyCmd("insertOrderedList")}
          className="pt26-tool-btn disabled:opacity-40"
          title={isUiId ? "Daftar Nomor" : "Numbered List"}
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
          title={isUiId ? "Sisipkan Tautan" : "Insert Link"}
        >
          <LinkIcon className="h-4 w-4" />
        </button>
        <span className="pt26-tool-divider" />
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

        <span className="pt26-tool-divider" />

        <button
          type="button"
          onClick={handleAutoDetectTags}
          className="pt26-autodetect-btn"
          title={isUiId ? "Deteksi & Format Tag HTML" : "Auto-detect & Format HTML Tags"}
        >
          <Wand2 className="h-3.5 w-3.5 text-[#fe6f05]" />
          <span>{isUiId ? "Format Tag HTML" : "Auto-Detect HTML"}</span>
        </button>

        <button
          type="button"
          onClick={onApplyTemplate}
          className="pt26-template-btn"
          title={
            isUiId
              ? `Muat Template Resmi TP Preneurs (${langUpper})`
              : `Insert Official TP Preneurs Template (${langUpper})`
          }
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span>
            {isUiId ? `Muat Template (${langUpper})` : `Insert Template (${langUpper})`}
          </span>
        </button>
      </div>

      {showLinkBar && (
        <div className="pt26-link-bar">
          <input
            type="url"
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            placeholder="https://tppreneurs.com/page"
            className="pt26-link-input"
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleApplyLink();
              }
            }}
          />
          <button type="button" onClick={handleApplyLink} className="pt26-link-apply-btn">
            {isUiId ? "Terapkan" : "Apply Link"}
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
          onBlur={handleVisualBlur}
          className="pt26-editor-content focus:outline-none"
        />
      ) : (
        <textarea
          ref={codeAreaRef}
          defaultValue={formatHtmlForSourceView(value || "")}
          onChange={(e) => emitChange(e.target.value)}
          placeholder={
            isUiId
              ? "Ketik atau tempel kode HTML di sini..."
              : "Type or paste HTML code here..."
          }
          className="pt26-editor-codearea focus:outline-none"
          spellCheck={false}
        />
      )}

      <div className="pt26-editor-statusbar">
        <div className="flex items-center gap-2">
          <span className="pt26-editor-badge">
            {editorMode === "visual"
              ? isUiId
                ? `Mode Visual • Konten ${langUpper}`
                : `Visual Mode • ${langUpper} Content`
              : isUiId
              ? `Mode Kode HTML • Konten ${langUpper}`
              : `HTML Code • ${langUpper} Content`}
          </span>
          {formatNotice ? (
            <span className="pt26-editor-toast">
              <Check className="h-3.5 w-3.5" />
              <span>{formatNotice}</span>
            </span>
          ) : (
            <span className="text-slate-400">
              {isUiId
                ? "Simbol <h2>, <p>, <strong>, <ul>, <li> otomatis dideteksi"
                : "<h2>, <p>, <strong>, <ul>, <li> tags automatically detected"}
            </span>
          )}
        </div>

        <div className="flex items-center gap-3 text-slate-500">
          <span>
            {wordCount} {isUiId ? "kata" : "words"}
          </span>
          <span>•</span>
          <span>
            {charCount} {isUiId ? "karakter" : "chars"}
          </span>
        </div>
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

  // Separate Admin UI language from the Content language being edited!
  const isUiId = String(i18n?.language || "").toLowerCase().startsWith("id");
  const contentLang = String(language || "en").toLowerCase().startsWith("id") ? "id" : "en";
  const isContentId = contentLang === "id";

  // Sub-document switcher: "privacy" | "terms" | "refund" | "faq" | "contact"
  const [subDoc, setSubDoc] = useState("privacy");
  const [previewDevice, setPreviewDevice] = useState("desktop");
  const [copiedKey, setCopiedKey] = useState("");
  const [openFaqEditorIndex, setOpenFaqEditorIndex] = useState(0);
  const [previewFaqOpenIndex, setPreviewFaqOpenIndex] = useState(0);

  const isRichPolicyDoc = subDoc === "privacy" || subDoc === "terms" || subDoc === "refund";

  const policyKeyBySubDoc = {
    privacy: "privacyPolicy",
    terms: "termsAndConditions",
    refund: "refundPolicy",
  };
  const policyKey = policyKeyBySubDoc[subDoc] || "privacyPolicy";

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

  const safePreviewHtml = useMemo(() => {
    return autoDetectAndParseHtml(pageHtml);
  }, [pageHtml]);

  // Normalized FAQ data (synced with faqsState)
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
      pageHeader: {
        ...(prev?.pageHeader || {}),
        [field]: value,
      },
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
      currentItems[index] = {
        ...(currentItems[index] || {}),
        [field]: value,
      };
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
        pageTitle: isContentId ? "Tanya Jawab (FAQ)" : "Frequently Asked Questions (FAQ)",
      },
      content: {
        ...(prev?.content || {}),
        enabled: true,
        items: templateItems.map((item) => ({ ...item })),
      },
    }));
  };

  // Normalized Contact Us data (synced with contactUsState)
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
      [sectionKey]: {
        ...(prev?.[sectionKey] || {}),
        [fieldKey]: fieldValue,
      },
    }));
  };

  const applyContactOfficialPreset = () => {
    const preset = TP_CONTACT_PRESET[contentLang] || TP_CONTACT_PRESET.en;
    onChangeContactUs?.((prev) => ({
      ...(prev || {}),
      pageHeader: {
        ...(prev?.pageHeader || {}),
        enabled: true,
        pageTitle: preset.pageHeader.pageTitle,
      },
      emailBox: {
        ...(prev?.emailBox || {}),
        enabled: true,
        ...preset.emailBox,
      },
      callBox: {
        ...(prev?.callBox || {}),
        enabled: true,
        ...preset.callBox,
      },
      addressBox: {
        ...(prev?.addressBox || {}),
        enabled: true,
        ...preset.addressBox,
      },
      contactForm: {
        ...(prev?.contactForm || {}),
        enabled: true,
        ...preset.contactForm,
      },
    }));
  };

  const handleApplyRichTemplate = () => {
    const templateSet = TP_TEMPLATES[subDoc];
    if (!templateSet) return;
    const templateHtml = templateSet[contentLang] || templateSet.en;
    onChangePolicy(policyKey, "pageTitle", defaultRichTitle);
    onChangePolicy(policyKey, "pageTextHtml", templateHtml);
  };

  const publicOrigin =
    typeof window !== "undefined" && window.location?.origin && !window.location.origin.includes("localhost")
      ? window.location.origin
      : "https://tppreneurs.com";

  const ipaymuPolicyLinks = [
    {
      key: "faq",
      label: isUiId ? "Link Halaman FAQ" : "FAQ Page Link",
      path: "/faq",
      fullUrl: `${publicOrigin}/faq`,
      enabled: faqEnabled,
      requiredByIpaymu: true,
      icon: CircleHelp,
    },
    {
      key: "refund",
      label: isUiId ? "Link Kebijakan Refund" : "Refund Policy Link",
      path: "/refund-policy",
      fullUrl: `${publicOrigin}/refund-policy`,
      enabled: Boolean(refundPolicy?.enabled),
      requiredByIpaymu: true,
      icon: RotateCcw,
    },
    {
      key: "terms",
      label: isUiId ? "Link Syarat & Ketentuan" : "Terms & Conditions Link",
      path: "/terms-and-conditions",
      fullUrl: `${publicOrigin}/terms-and-conditions`,
      enabled: Boolean(termsAndConditions?.enabled),
      requiredByIpaymu: true,
      icon: FileText,
    },
    {
      key: "contact",
      label: isUiId ? "Link Halaman Kontak" : "Contact Page Link",
      path: "/contact-us",
      fullUrl: `${publicOrigin}/contact-us`,
      enabled: contactEnabled,
      requiredByIpaymu: true,
      icon: PhoneCall,
    },
    {
      key: "privacy",
      label: isUiId ? "Link Kebijakan Privasi" : "Privacy Policy Link",
      path: "/privacy-policy",
      fullUrl: `${publicOrigin}/privacy-policy`,
      enabled: Boolean(privacyPolicy?.enabled),
      requiredByIpaymu: false,
      icon: ShieldCheck,
    },
  ];

  const handleCopyUrl = async (key, url) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(""), 2000);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const statusLabel = isPublishing
    ? isUiId
      ? "Menerbitkan draf..."
      : "Publishing draft..."
    : isSaving
    ? isUiId
      ? "Menyimpan draf..."
      : "Saving draft..."
    : meta?.hasUnpublishedChanges
    ? isUiId
      ? "Draf Tersimpan (Belum Rilis)"
      : "Draft Saved (Unpublished)"
    : meta?.publishedAt
    ? isUiId
      ? "Telah Diterbitkan"
      : "Published"
    : isUiId
    ? "Siap"
    : "Ready";

  const livePathBySubDoc = {
    privacy: "/privacy-policy",
    terms: "/terms-and-conditions",
    refund: "/refund-policy",
    faq: "/faq",
    contact: "/contact-us",
  };

  return (
    <div className="pt26-wrap">
      {/* Top Header & Integrated Tab Navigation */}
      <div className="pt26-header-bar">
        <div className="pt26-header-top">
          <div className="pt26-title-group">
            <div className="pt26-title-icon">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div>
              <h1 className="pt26-title">
                {isUiId
                  ? "Pusat Kebijakan, FAQ, Refund & Kontak"
                  : "Policies, Refund, FAQ & Contact Hub"}
              </h1>
              <p className="pt26-subtitle">
                {isUiId
                  ? "Kelola & sinkronkan halaman Privasi, Syarat & Ketentuan, Kebijakan Refund, FAQ, dan Kontak dalam 2 bahasa (Indonesia & English)."
                  : "Manage & synchronize Privacy Policy, Terms & Conditions, Refund Policy, FAQ, and Contact Us in both Indonesian and English."}
              </p>
            </div>
          </div>

          {/* Explicit Dual-Language Content Switcher (ID / EN) */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 dark:text-slate-300">
                <Globe className="h-3.5 w-3.5 text-[#fe6f05]" />
                <span>{isUiId ? "Bahasa Konten:" : "Content Language:"}</span>
              </span>
              <div className="pt26-lang-switcher" role="group" aria-label="Content language">
                <button
                  type="button"
                  onClick={() => onLanguageChange?.("id")}
                  className={`pt26-lang-btn ${contentLang === "id" ? "is-active" : ""}`}
                >
                  <span>ID</span>
                  <span>Indonesia</span>
                </button>
                <button
                  type="button"
                  onClick={() => onLanguageChange?.("en")}
                  className={`pt26-lang-btn ${contentLang === "en" ? "is-active" : ""}`}
                >
                  <span>EN</span>
                  <span>English</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Sub-document Switcher Segmented Pills (All 5 Policy & Support Pages Synced!) */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="pt26-subnav">
            <button
              type="button"
              onClick={() => setSubDoc("privacy")}
              className={`pt26-subnav-btn ${subDoc === "privacy" ? "is-active" : ""}`}
            >
              <ShieldCheck className="h-4 w-4" />
              <span>{isUiId ? "Kebijakan Privasi" : "Privacy Policy"}</span>
              <span className="pt26-subnav-badge">
                {privacyPolicy?.enabled ? (isUiId ? "Aktif" : "Active") : isUiId ? "Nonaktif" : "Off"}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setSubDoc("terms")}
              className={`pt26-subnav-btn ${subDoc === "terms" ? "is-active" : ""}`}
            >
              <FileText className="h-4 w-4" />
              <span>{isUiId ? "Syarat & Ketentuan" : "Terms & Conditions"}</span>
              <span className="pt26-subnav-badge">
                {termsAndConditions?.enabled
                  ? isUiId
                    ? "Aktif"
                    : "Active"
                  : isUiId
                  ? "Nonaktif"
                  : "Off"}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setSubDoc("refund")}
              className={`pt26-subnav-btn ${subDoc === "refund" ? "is-active" : ""}`}
            >
              <RotateCcw className="h-4 w-4" />
              <span>{isUiId ? "Kebijakan Refund" : "Refund Policy"}</span>
              <span className="pt26-subnav-badge">
                {refundPolicy?.enabled ? (isUiId ? "Aktif" : "Active") : isUiId ? "Nonaktif" : "Off"}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setSubDoc("faq")}
              className={`pt26-subnav-btn ${subDoc === "faq" ? "is-active" : ""}`}
            >
              <CircleHelp className="h-4 w-4" />
              <span>{isUiId ? "FAQ" : "FAQs"}</span>
              <span className="pt26-subnav-badge">
                {faqEnabled ? (isUiId ? "Aktif" : "Active") : isUiId ? "Nonaktif" : "Off"}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setSubDoc("contact")}
              className={`pt26-subnav-btn ${subDoc === "contact" ? "is-active" : ""}`}
            >
              <PhoneCall className="h-4 w-4" />
              <span>{isUiId ? "Halaman Kontak" : "Contact Us"}</span>
              <span className="pt26-subnav-badge">
                {contactEnabled ? (isUiId ? "Aktif" : "Active") : isUiId ? "Nonaktif" : "Off"}
              </span>
            </button>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-200 bg-sky-50 px-3 py-1 text-[11px] font-bold text-[#034c85] dark:border-sky-800/60 dark:bg-sky-950/50 dark:text-sky-300">
            <RefreshCw className="h-3 w-3 text-[#fe6f05]" />
            <span>
              {isUiId
                ? `Mode Edit: ${isContentId ? "Bahasa Indonesia (ID)" : "English (EN)"} • Tersinkronisasi`
                : `Editing: ${isContentId ? "Indonesian (ID)" : "English (EN)"} • Synced`}
            </span>
          </span>
        </div>

        {/* Global Store Customization Tab Navigation */}
        <StoreCustomizationTabNav2026 activeTab={activeTab} onTabChange={onTabChange} />

        {/* iPaymu Verification Public Policy Links Strip */}
        <div className="pt26-card !p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                {isUiId
                  ? "Tautan Publik Halaman Kebijakan (Siap Verifikasi iPaymu)"
                  : "Public Policy URLs (iPaymu Verification Ready)"}
              </span>
            </div>
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              {isUiId
                ? "Klik kartu untuk mengedit konten • Salin URL untuk formulir verifikasi iPaymu"
                : "Click a card to edit content • Copy URL for iPaymu verification form"}
            </span>
          </div>

          <div className="pt26-ipaymu-strip">
            {ipaymuPolicyLinks.map((item) => {
              const Icon = item.icon;
              const isSelected = subDoc === item.key;
              return (
                <div
                  key={item.key}
                  onClick={() => setSubDoc(item.key)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setSubDoc(item.key);
                    }
                  }}
                  className={`pt26-ipaymu-card cursor-pointer ${isSelected ? "is-selected" : ""}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Icon className="h-4 w-4 shrink-0 text-[#fe6f05]" />
                      <span className="truncate text-xs font-bold text-slate-800 dark:text-slate-100">
                        {item.label}
                      </span>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                        item.enabled
                          ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                          : "bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                      }`}
                    >
                      {item.enabled ? (isUiId ? "Publik" : "Public") : isUiId ? "Off" : "Off"}
                    </span>
                  </div>

                  <code className="truncate rounded-md bg-slate-100 px-2 py-1 text-[11px] font-semibold text-[#034c85] dark:bg-slate-800 dark:text-sky-300">
                    {item.fullUrl}
                  </code>

                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleCopyUrl(item.key, item.fullUrl);
                      }}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-bold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      {copiedKey === item.key ? (
                        <>
                          <Check className="h-3 w-3 text-emerald-500" />
                          <span>{isUiId ? "Tersalin" : "Copied"}</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          <span>{isUiId ? "Salin URL" : "Copy URL"}</span>
                        </>
                      )}
                    </button>

                    <a
                      href={item.path}
                      target="_blank"
                      rel="noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-[#034c85] hover:text-[#fe6f05] dark:text-sky-400"
                    >
                      <span>{isUiId ? "Buka" : "Open"}</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Main Form & Preview Grid */}
      <div className="pt26-grid">
        {/* Left Column: Form Controls */}
        <div className="flex flex-col gap-5">
          {isRichPolicyDoc ? (
            <>
              {/* Header Banner & Status */}
              <div className="pt26-card">
                <div className="pt26-card-header">
                  <div className="pt26-card-title-group">
                    <div className="pt26-card-icon">
                      {subDoc === "privacy" ? (
                        <ShieldCheck className="h-5 w-5" />
                      ) : subDoc === "refund" ? (
                        <RotateCcw className="h-5 w-5" />
                      ) : (
                        <FileText className="h-5 w-5" />
                      )}
                    </div>
                    <div>
                      <h2 className="pt26-card-heading">
                        {subDoc === "privacy"
                          ? isUiId
                            ? "Header & Pengaturan Privasi"
                            : "Privacy Policy Header & Status"
                          : subDoc === "refund"
                          ? isUiId
                            ? "Header & Pengaturan Kebijakan Refund"
                            : "Refund Policy Header & Status"
                          : isUiId
                          ? "Header & Pengaturan Syarat Ketentuan"
                          : "Terms & Conditions Header & Status"}
                      </h2>
                      <p className="pt26-card-subheading">
                        {isUiId
                          ? `Atur visibilitas halaman, judul hero, dan latar belakang visual (${contentLang.toUpperCase()}).`
                          : `Configure page visibility, hero headline, and banner visual (${contentLang.toUpperCase()}).`}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                      {isBlockEnabled
                        ? isUiId
                          ? "Aktif"
                          : "Enabled"
                        : isUiId
                        ? "Nonaktif"
                        : "Disabled"}
                    </span>
                    <Switch
                      checked={isBlockEnabled}
                      onChange={(val) => onChangePolicy(policyKey, "enabled", val)}
                      ariaLabel="Toggle policy block"
                    />
                  </div>
                </div>

                <div className="pt26-field">
                  <label htmlFor="pt26-page-title" className="pt26-label">
                    {isUiId
                      ? `Judul Halaman (${contentLang.toUpperCase()})`
                      : `Page Title (${contentLang.toUpperCase()})`}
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
                  label={
                    isUiId
                      ? "Gambar Latar Banner Header (Opsional)"
                      : "Page Header Background Banner (Optional)"
                  }
                  value={headerBg}
                  onChange={(dataUrl) =>
                    onChangePolicy(policyKey, "pageHeaderBackgroundDataUrl", dataUrl)
                  }
                  onRemove={() =>
                    onChangePolicy(policyKey, "pageHeaderBackgroundDataUrl", "")
                  }
                  isId={isUiId}
                />
              </div>

              {/* Rich Text Content Editor */}
              <div className="pt26-card">
                <div className="pt26-card-header">
                  <div className="pt26-card-title-group">
                    <div className="pt26-card-icon">
                      <FileText className="h-5 w-5" />
                    </div>
                    <div>
                      <h2 className="pt26-card-heading">
                        {isUiId
                          ? `Isi Dokumen Kebijakan (${contentLang.toUpperCase()})`
                          : `Document Legal Content (${contentLang.toUpperCase()})`}
                      </h2>
                      <p className="pt26-card-subheading">
                        {isUiId
                          ? "Format teks isi dengan heading, poin daftar, dan tautan resmi."
                          : "Format body text with headings, structured bullet points, and hyperlinks."}
                      </p>
                    </div>
                  </div>

                  <a
                    href={livePathBySubDoc[subDoc]}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                  >
                    <span>{isUiId ? "Buka Halaman" : "Open Live Page"}</span>
                    <ExternalLink className="h-3.5 w-3.5 text-[#fe6f05]" />
                  </a>
                </div>

                <ModernPolicyEditor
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
              {/* Synced FAQ Editor */}
              <div className="pt26-card">
                <div className="pt26-card-header">
                  <div className="pt26-card-title-group">
                    <div className="pt26-card-icon">
                      <CircleHelp className="h-5 w-5" />
                    </div>
                    <div>
                      <h2 className="pt26-card-heading">
                        {isUiId
                          ? `Pengaturan Halaman FAQ (${contentLang.toUpperCase()})`
                          : `FAQ Page Settings (${contentLang.toUpperCase()})`}
                      </h2>
                      <p className="pt26-card-subheading">
                        {isUiId
                          ? "Tersinkronisasi langsung dengan tab Tanya Jawab (FAQ) & halaman /faq."
                          : "Directly synchronized with the FAQs tab and public /faq page."}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onTabChange?.("faqs")}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      <span>{isUiId ? "Buka Tab FAQ Penuh" : "Open Full FAQ Tab"}</span>
                    </button>
                    <a
                      href="/faq"
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      <span>{isUiId ? "Lihat /faq" : "View /faq"}</span>
                      <ExternalLink className="h-3.5 w-3.5 text-[#fe6f05]" />
                    </a>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-900/50">
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                      {isUiId ? "Header FAQ" : "FAQ Header"}
                    </span>
                    <Switch
                      checked={Boolean(faqPageHeader?.enabled)}
                      onChange={(val) => updateFaqHeader("enabled", val)}
                      ariaLabel="Toggle FAQ header"
                    />
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                      {isUiId ? "Daftar Pertanyaan" : "FAQ List"}
                    </span>
                    <Switch
                      checked={Boolean(faqContent?.enabled)}
                      onChange={updateFaqContentEnabled}
                      ariaLabel="Toggle FAQ list"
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
                        ? `Muat Template FAQ (${contentLang.toUpperCase()})`
                        : `Load FAQ Template (${contentLang.toUpperCase()})`}
                    </span>
                  </button>
                </div>

                <div className="pt26-field">
                  <label htmlFor="pt26-faq-title" className="pt26-label">
                    {isUiId
                      ? `Judul Halaman FAQ (${contentLang.toUpperCase()})`
                      : `FAQ Page Title (${contentLang.toUpperCase()})`}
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

                <ImageUploadDropzone
                  id="pt26-bg-faq"
                  label={
                    isUiId
                      ? "Gambar Latar Banner FAQ (Opsional)"
                      : "FAQ Header Background Banner (Optional)"
                  }
                  value={toText(faqPageHeader?.backgroundImageDataUrl, "")}
                  onChange={(dataUrl) => updateFaqHeader("backgroundImageDataUrl", dataUrl)}
                  onRemove={() => updateFaqHeader("backgroundImageDataUrl", "")}
                  isId={isUiId}
                />
              </div>

              {/* 8 Synced FAQ Items */}
              <div className="pt26-card">
                <div className="pt26-card-header">
                  <div className="pt26-card-title-group">
                    <div className="pt26-card-icon">
                      <CircleHelp className="h-5 w-5" />
                    </div>
                    <div>
                      <h2 className="pt26-card-heading">
                        {isUiId
                          ? `Daftar Pertanyaan & Jawaban (${contentLang.toUpperCase()})`
                          : `Questions & Answers (${contentLang.toUpperCase()})`}
                      </h2>
                      <p className="pt26-card-subheading">
                        {isUiId
                          ? "Perubahan di sini otomatis tersinkronisasi ke /faq dan tab Tanya Jawab (FAQ)."
                          : "Changes here sync directly to /faq and the FAQs tab."}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="space-y-2.5">
                  {faqItems.map((item, idx) => {
                    const isOpen = openFaqEditorIndex === idx;
                    return (
                      <div
                        key={`sync-faq-${idx}`}
                        className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700"
                      >
                        <button
                          type="button"
                          onClick={() => setOpenFaqEditorIndex(isOpen ? -1 : idx)}
                          className="flex w-full items-center justify-between gap-2 bg-slate-50/80 px-3.5 py-2.5 text-left dark:bg-slate-800/60"
                        >
                          <span className="truncate text-xs font-bold text-slate-800 dark:text-slate-100">
                            {idx + 1}. {item.title || (isUiId ? "Pertanyaan belum diisi" : "Empty question")}
                          </span>
                          <ChevronDown
                            className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${
                              isOpen ? "rotate-180 text-[#fe6f05]" : ""
                            }`}
                          />
                        </button>
                        {isOpen ? (
                          <div className="space-y-3 bg-white p-3.5 dark:bg-slate-900">
                            <div className="pt26-field">
                              <label className="pt26-label">
                                {isUiId ? `Pertanyaan #${idx + 1}` : `Question #${idx + 1}`}
                              </label>
                              <input
                                type="text"
                                value={item.title}
                                onChange={(e) => updateFaqItem(idx, "title", e.target.value)}
                                className="pt26-input"
                              />
                            </div>
                            <div className="pt26-field">
                              <label className="pt26-label">
                                {isUiId ? `Jawaban #${idx + 1}` : `Answer #${idx + 1}`}
                              </label>
                              <textarea
                                rows={3}
                                value={item.description}
                                onChange={(e) => updateFaqItem(idx, "description", e.target.value)}
                                className="pt26-input min-h-[84px]"
                              />
                            </div>
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          ) : (
            <>
              {/* Synced Contact Us Editor */}
              <div className="pt26-card">
                <div className="pt26-card-header">
                  <div className="pt26-card-title-group">
                    <div className="pt26-card-icon">
                      <PhoneCall className="h-5 w-5" />
                    </div>
                    <div>
                      <h2 className="pt26-card-heading">
                        {isUiId
                          ? `Pengaturan Halaman Kontak (${contentLang.toUpperCase()})`
                          : `Contact Us Page Settings (${contentLang.toUpperCase()})`}
                      </h2>
                      <p className="pt26-card-subheading">
                        {isUiId
                          ? "Tersinkronisasi langsung dengan tab Kontak Bantuan & halaman /contact-us."
                          : "Directly synchronized with the Contact tab and public /contact-us page."}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onTabChange?.("contactUs")}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      <span>{isUiId ? "Buka Tab Kontak Penuh" : "Open Full Contact Tab"}</span>
                    </button>
                    <a
                      href="/contact-us"
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      <span>{isUiId ? "Lihat /contact-us" : "View /contact-us"}</span>
                      <ExternalLink className="h-3.5 w-3.5 text-[#fe6f05]" />
                    </a>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-900/50">
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                      {isUiId ? "Header Kontak" : "Contact Header"}
                    </span>
                    <Switch
                      checked={Boolean(contactHeader?.enabled)}
                      onChange={(val) => updateContactSection("pageHeader", "enabled", val)}
                      ariaLabel="Toggle contact header"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={applyContactOfficialPreset}
                    className="pt26-template-btn"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>
                      {isUiId
                        ? `Muat Preset Resmi (${contentLang.toUpperCase()})`
                        : `Load Official Preset (${contentLang.toUpperCase()})`}
                    </span>
                  </button>
                </div>

                <div className="pt26-field">
                  <label htmlFor="pt26-contact-title" className="pt26-label">
                    {isUiId
                      ? `Judul Halaman Kontak (${contentLang.toUpperCase()})`
                      : `Contact Page Title (${contentLang.toUpperCase()})`}
                  </label>
                  <input
                    id="pt26-contact-title"
                    type="text"
                    value={contactHeader?.pageTitle ?? ""}
                    onChange={(e) =>
                      updateContactSection("pageHeader", "pageTitle", e.target.value)
                    }
                    placeholder={isContentId ? "Hubungi Kami" : "Contact Us"}
                    className="pt26-input"
                  />
                </div>
              </div>

              {/* Contact Channels: Email, Phone, Address, Form */}
              <div className="pt26-card space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  {/* Email Box */}
                  <div className="space-y-2.5 rounded-xl border border-slate-200 p-3.5 dark:border-slate-700">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-slate-800 dark:text-slate-100">
                        <Mail className="h-4 w-4 text-[#fe6f05]" />
                        <span>{isUiId ? "Kotak Email" : "Email Box"}</span>
                      </span>
                      <Switch
                        checked={Boolean(contactEmail?.enabled)}
                        onChange={(val) => updateContactSection("emailBox", "enabled", val)}
                        ariaLabel="Toggle email box"
                      />
                    </div>
                    <input
                      type="text"
                      value={contactEmail?.title ?? ""}
                      onChange={(e) => updateContactSection("emailBox", "title", e.target.value)}
                      placeholder={isContentId ? "Email Kami" : "Email Us"}
                      className="pt26-input"
                    />
                    <input
                      type="email"
                      value={contactEmail?.email ?? ""}
                      onChange={(e) => updateContactSection("emailBox", "email", e.target.value)}
                      placeholder="tppreneurs@gmail.com"
                      className="pt26-input"
                    />
                    <input
                      type="text"
                      value={contactEmail?.text ?? ""}
                      onChange={(e) => updateContactSection("emailBox", "text", e.target.value)}
                      placeholder={isContentId ? "Respon cepat 1x24 jam" : "Fast response within 24h"}
                      className="pt26-input"
                    />
                  </div>

                  {/* Call / WhatsApp Box */}
                  <div className="space-y-2.5 rounded-xl border border-slate-200 p-3.5 dark:border-slate-700">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-slate-800 dark:text-slate-100">
                        <PhoneCall className="h-4 w-4 text-[#fe6f05]" />
                        <span>{isUiId ? "Telepon & WhatsApp" : "Phone & WhatsApp"}</span>
                      </span>
                      <Switch
                        checked={Boolean(contactCall?.enabled)}
                        onChange={(val) => updateContactSection("callBox", "enabled", val)}
                        ariaLabel="Toggle call box"
                      />
                    </div>
                    <input
                      type="text"
                      value={contactCall?.title ?? ""}
                      onChange={(e) => updateContactSection("callBox", "title", e.target.value)}
                      placeholder={isContentId ? "Telepon & WhatsApp" : "Phone & WhatsApp"}
                      className="pt26-input"
                    />
                    <input
                      type="text"
                      value={contactCall?.phone ?? ""}
                      onChange={(e) => updateContactSection("callBox", "phone", e.target.value)}
                      placeholder="+62 821-8866-824"
                      className="pt26-input"
                    />
                    <input
                      type="text"
                      value={contactCall?.text ?? ""}
                      onChange={(e) => updateContactSection("callBox", "text", e.target.value)}
                      placeholder={
                        isContentId
                          ? "Senin - Jumat, 09:00 - 17:00 WITA"
                          : "Mon - Fri, 09:00 - 17:00 WITA"
                      }
                      className="pt26-input"
                    />
                  </div>
                </div>

                {/* Address Box */}
                <div className="space-y-2.5 rounded-xl border border-slate-200 p-3.5 dark:border-slate-700">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-slate-800 dark:text-slate-100">
                      <MapPin className="h-4 w-4 text-[#fe6f05]" />
                      <span>{isUiId ? "Alamat Operasional" : "Office Address"}</span>
                    </span>
                    <Switch
                      checked={Boolean(contactAddress?.enabled)}
                      onChange={(val) => updateContactSection("addressBox", "enabled", val)}
                      ariaLabel="Toggle address box"
                    />
                  </div>
                  <input
                    type="text"
                    value={contactAddress?.title ?? ""}
                    onChange={(e) => updateContactSection("addressBox", "title", e.target.value)}
                    placeholder={isContentId ? "Alamat Operasional" : "Office Address"}
                    className="pt26-input"
                  />
                  <textarea
                    rows={2}
                    value={contactAddress?.address ?? ""}
                    onChange={(e) =>
                      updateContactSection("addressBox", "address", e.target.value)
                    }
                    placeholder="Jl. Tamalate No.1, Bonto Makkio, Kec. Rappocini, Kota Makassar, Sulawesi Selatan 90222"
                    className="pt26-input"
                  />
                </div>

                {/* Contact Form Box */}
                <div className="space-y-2.5 rounded-xl border border-slate-200 p-3.5 dark:border-slate-700">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-slate-800 dark:text-slate-100">
                      <Send className="h-4 w-4 text-[#fe6f05]" />
                      <span>{isUiId ? "Formulir Kirim Pesan" : "Contact Form"}</span>
                    </span>
                    <Switch
                      checked={Boolean(contactForm?.enabled)}
                      onChange={(val) => updateContactSection("contactForm", "enabled", val)}
                      ariaLabel="Toggle contact form"
                    />
                  </div>
                  <input
                    type="text"
                    value={contactForm?.title ?? ""}
                    onChange={(e) => updateContactSection("contactForm", "title", e.target.value)}
                    placeholder={isContentId ? "Kirim Pesan" : "Send Us a Message"}
                    className="pt26-input"
                  />
                  <textarea
                    rows={2}
                    value={contactForm?.description ?? ""}
                    onChange={(e) =>
                      updateContactSection("contactForm", "description", e.target.value)
                    }
                    className="pt26-input"
                  />
                </div>
              </div>
            </>
          )}
        </div>

        {/* Right Column: 1:1 Live Storefront Preview */}
        <div className="pt26-preview-shell">
          <div className="pt26-preview-controls">
            <div className="flex items-center gap-2">
              <Eye className="h-4 w-4 text-[#fe6f05]" />
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                {isUiId
                  ? `Pratinjau Etalase (${contentLang.toUpperCase()})`
                  : `Live Storefront Preview (${contentLang.toUpperCase()})`}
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

          <div
            className={`pt26-preview-frame ${previewDevice === "mobile" ? "is-mobile" : ""}`}
          >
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
                        ? "TP PRENEURS REFUND POLICY"
                        : "TP PRENEURS TERMS"}
                    </span>
                    <h1 className="pt26-storefront-title">{pageTitle}</h1>
                  </div>
                </header>

                {!isBlockEnabled ? (
                  <div className="pt26-storefront-disabled-banner">
                    {isUiId
                      ? "Halaman ini saat ini sedang dinonaktifkan dari etalase publik."
                      : "This page is currently marked as disabled and hidden from public visitors."}
                  </div>
                ) : safePreviewHtml.trim() ? (
                  <div
                    className="pt26-storefront-body prose prose-slate max-w-none dark:prose-invert"
                    dangerouslySetInnerHTML={{ __html: safePreviewHtml }}
                  />
                ) : (
                  <div className="p-8 text-center text-xs text-slate-400">
                    {isUiId
                      ? "Belum ada teks isi yang ditulis."
                      : "No content entered yet."}
                  </div>
                )}
              </>
            ) : subDoc === "faq" ? (
              <>
                <header
                  className={`pt26-storefront-header ${
                    faqPageHeader?.backgroundImageDataUrl ? "has-bg" : ""
                  }`}
                  style={
                    faqPageHeader?.backgroundImageDataUrl
                      ? {
                          backgroundImage: `linear-gradient(rgba(15, 23, 42, 0.65), rgba(15, 23, 42, 0.65)), url(${faqPageHeader.backgroundImageDataUrl})`,
                        }
                      : undefined
                  }
                >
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

                <div className="space-y-2.5 p-5">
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
                            className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left"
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
                            <p className="border-t border-slate-100 px-4 py-3 text-xs leading-relaxed text-slate-600 dark:border-slate-800 dark:text-slate-300">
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
                <header className="pt26-storefront-header">
                  <div className="pt26-storefront-header-content">
                    <span className="pt26-storefront-badge">
                      {isContentId ? "KONTAK RESMI" : "OFFICIAL SUPPORT"}
                    </span>
                    <h1 className="pt26-storefront-title">
                      {toText(
                        contactHeader?.pageTitle,
                        isContentId ? "Hubungi Kami" : "Contact Us"
                      )}
                    </h1>
                  </div>
                </header>

                <div className="space-y-4 p-5">
                  <div className="grid gap-3 sm:grid-cols-3">
                    {contactEmail?.enabled ? (
                      <div className="rounded-xl border border-slate-200 bg-white p-3.5 text-xs dark:border-slate-800 dark:bg-slate-900">
                        <Mail className="mb-2 h-4 w-4 text-[#fe6f05]" />
                        <p className="font-bold text-slate-900 dark:text-slate-100">
                          {toText(contactEmail?.title, isContentId ? "Email Kami" : "Email Us")}
                        </p>
                        <p className="mt-0.5 truncate font-semibold text-[#034c85] dark:text-sky-400">
                          {toText(contactEmail?.email, "tppreneurs@gmail.com")}
                        </p>
                        <p className="mt-1 text-[11px] text-slate-500">{contactEmail?.text}</p>
                      </div>
                    ) : null}

                    {contactCall?.enabled ? (
                      <div className="rounded-xl border border-slate-200 bg-white p-3.5 text-xs dark:border-slate-800 dark:bg-slate-900">
                        <PhoneCall className="mb-2 h-4 w-4 text-[#fe6f05]" />
                        <p className="font-bold text-slate-900 dark:text-slate-100">
                          {toText(
                            contactCall?.title,
                            isContentId ? "Telepon & WhatsApp" : "Phone & WhatsApp"
                          )}
                        </p>
                        <p className="mt-0.5 font-semibold text-[#034c85] dark:text-sky-400">
                          {toText(contactCall?.phone, "+62 821-8866-824")}
                        </p>
                        <p className="mt-1 text-[11px] text-slate-500">{contactCall?.text}</p>
                      </div>
                    ) : null}

                    {contactAddress?.enabled ? (
                      <div className="rounded-xl border border-slate-200 bg-white p-3.5 text-xs dark:border-slate-800 dark:bg-slate-900">
                        <MapPin className="mb-2 h-4 w-4 text-[#fe6f05]" />
                        <p className="font-bold text-slate-900 dark:text-slate-100">
                          {toText(
                            contactAddress?.title,
                            isContentId ? "Alamat Operasional" : "Office Address"
                          )}
                        </p>
                        <p className="mt-1 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                          {contactAddress?.address}
                        </p>
                      </div>
                    ) : null}
                  </div>

                  {contactForm?.enabled ? (
                    <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                        {toText(
                          contactForm?.title,
                          isContentId ? "Kirim Pesan" : "Send Us a Message"
                        )}
                      </h3>
                      <p className="mt-1 text-xs text-slate-500">{contactForm?.description}</p>
                      <div className="mt-3 space-y-2 opacity-70">
                        <div className="h-8 rounded-lg border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800" />
                        <div className="h-8 rounded-lg border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800" />
                        <div className="h-16 rounded-lg border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800" />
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
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="pt26-status-pill">
              <span className="pt26-status-dot" />
              <span>{statusLabel}</span>
            </div>
            <span className="rounded-full bg-[#034c85]/10 px-2.5 py-1 text-[11px] font-extrabold text-[#034c85] dark:bg-sky-900/40 dark:text-sky-300">
              {isUiId
                ? `Bahasa Aktif: ${contentLang.toUpperCase()}`
                : `Active Language: ${contentLang.toUpperCase()}`}
            </span>
          </div>

          <div className="pt26-action-btns">
            <button
              type="button"
              onClick={onReset}
              disabled={isLoading || isSaving || isPublishing}
              className="pt26-btn-reset"
              title={isUiId ? "Atur ulang ke draf terakhir" : "Reset to last saved draft"}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{isUiId ? "Atur Ulang" : "Reset Draft"}</span>
            </button>

            <button
              type="button"
              onClick={() => onSave({ publish: false })}
              disabled={isLoading || isSaving || isPublishing}
              className="pt26-btn-save"
            >
              <Save className="h-3.5 w-3.5 text-[#fe6f05]" />
              <span>
                {isSaving && !isPublishing
                  ? isUiId
                    ? "Menyimpan..."
                    : "Saving..."
                  : isUiId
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
                {isPublishing
                  ? isUiId
                    ? "Menerbitkan..."
                    : "Publishing..."
                  : isUiId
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
