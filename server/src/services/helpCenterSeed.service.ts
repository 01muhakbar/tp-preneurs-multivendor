import { HelpCategory, HelpArticle } from "../models/index.js";

interface SeedCategoryInput {
  slug: string;
  nameId: string;
  nameEn: string;
  descriptionId: string;
  descriptionEn: string;
  icon: string;
  sortOrder: number;
}

interface SeedArticleInput {
  categorySlug: string;
  slug: string;
  tagId: string;
  tagEn: string;
  titleId: string;
  titleEn: string;
  summaryId: string;
  summaryEn: string;
  contentHtmlId: string;
  contentHtmlEn: string;
  keywords: string;
  ctaLabelId?: string;
  ctaLabelEn?: string;
  ctaUrl?: string;
  sortOrder: number;
  isFeatured?: boolean;
}

export const HELP_CENTER_SEED_CATEGORIES: SeedCategoryInput[] = [
  {
    slug: "akun-dan-keamanan",
    nameId: "Akun & Keamanan",
    nameEn: "Account & Security",
    descriptionId: "Panduan pendaftaran akun, verifikasi OTP, login, ubah sandi, dan pengelolaan profil.",
    descriptionEn: "Account registration, OTP verification, login, password updates, and profile management.",
    icon: "UserCheck",
    sortOrder: 1,
  },
  {
    slug: "belanja-di-tp-preneurs",
    nameId: "Belanja di TP Preneurs",
    nameEn: "Shopping on TP Preneurs",
    descriptionId: "Cara mencari produk, belanja multi-toko, unduh produk digital, dan menulis ulasan.",
    descriptionEn: "Finding products, multi-store checkout, downloading digital learning items, and leaving reviews.",
    icon: "ShoppingBag",
    sortOrder: 2,
  },
  {
    slug: "promo-dan-kupon",
    nameId: "Promo & Kupon",
    nameEn: "Promotions & Coupons",
    descriptionId: "Informasi penawaran aktif, penggunaan kupon toko, dan kupon platform saat checkout.",
    descriptionEn: "Active offers, applying store coupons, and platform voucher terms at checkout.",
    icon: "TicketPercent",
    sortOrder: 3,
  },
  {
    slug: "pembayaran",
    nameId: "Pembayaran",
    nameEn: "Payments",
    descriptionId: "Metode pembayaran resmi via iPaymu (VA, QRIS, gerai retail) dan solusi kendala transaksi.",
    descriptionEn: "Official iPaymu payment methods (Virtual Account, QRIS, retail outlets) and payment troubleshooting.",
    icon: "CreditCard",
    sortOrder: 4,
  },
  {
    slug: "pesanan-dan-pengiriman",
    nameId: "Pesanan & Pengiriman",
    nameEn: "Orders & Shipping",
    descriptionId: "Status pesanan multi-toko, pelacakan resi real-time, dan pembatalan sebelum kirim.",
    descriptionEn: "Multi-store order statuses, real-time shipment tracking, and pre-shipment cancellations.",
    icon: "Truck",
    sortOrder: 5,
  },
  {
    slug: "pengembalian-barang-dan-dana",
    nameId: "Pengembalian Barang & Dana",
    nameEn: "Returns & Refunds",
    descriptionId: "Syarat retur 2×24 jam, panduan video unboxing wajib, dan estimasi pencairan refund.",
    descriptionEn: "48-hour return eligibility, mandatory unboxing video guide, and refund timelines.",
    icon: "RotateCcw",
    sortOrder: 6,
  },
  {
    slug: "berjualan-di-tp-preneurs",
    nameId: "Berjualan di TP Preneurs (Edupreneur)",
    nameEn: "Selling on TP Preneurs (Edupreneur)",
    descriptionId: "Cara daftar akun penjual, buka toko, verifikasi KYC, kelola produk, dan tarik saldo.",
    descriptionEn: "Seller registration, store application, KYC verification, catalog management, and withdrawals.",
    icon: "Store",
    sortOrder: 7,
  },
  {
    slug: "kebijakan-dan-informasi-umum",
    nameId: "Kebijakan & Informasi Umum",
    nameEn: "Policies & General Info",
    descriptionId: "Syarat & ketentuan, kebijakan privasi, kebijakan refund, serta kontak resmi TP Preneurs.",
    descriptionEn: "Terms & conditions, privacy policy, refund policy, and official TP Preneurs support channels.",
    icon: "ShieldCheck",
    sortOrder: 8,
  },
];

export const HELP_CENTER_SEED_ARTICLES: SeedArticleInput[] = [
  // 1. Akun & Keamanan
  {
    categorySlug: "akun-dan-keamanan",
    slug: "cara-membuat-akun-tp-preneurs",
    tagId: "Akun Saya",
    tagEn: "My Account",
    titleId: "Bagaimana cara membuat akun TP Preneurs?",
    titleEn: "How do I create a TP Preneurs account?",
    summaryId:
      "Panduan lengkap mendaftar akun Pembeli (Member) dengan verifikasi OTP maupun akun Penjual (Edupreneur) di situs resmi TP Preneurs.",
    summaryEn:
      "Step-by-step guide to registering a Buyer (Member) account with OTP verification or a Seller (Edupreneur) account on TP Preneurs.",
    keywords: "daftar, register, buat akun, akun baru, otp, verifikasi, pembeli, penjual, edupreneur",
    ctaLabelId: "Daftar Akun Pembeli",
    ctaLabelEn: "Create Buyer Account",
    ctaUrl: "/auth/register",
    sortOrder: 1,
    isFeatured: true,
    contentHtmlId: [
      "<p>Sebelum Anda membuat akun, baca terlebih dahulu <a href=\"/terms-and-conditions\">Syarat &amp; Ketentuan</a> dan <a href=\"/privacy-policy\">Kebijakan Privasi</a> TP Preneurs.</p>",
      "<p>Setelah menyetujui ketentuan dan kebijakan tersebut, Anda dapat mendaftarkan akun melalui situs resmi TP Preneurs sesuai kebutuhan Anda sebagai <strong>Pembeli (Member)</strong> atau <strong>Penjual (Edupreneur)</strong>.</p>",
      "<h3>1. Daftar Akun Pembeli melalui Website TP Preneurs</h3>",
      "<ol>",
      "<li>Buka situs resmi <strong>TP Preneurs</strong> &gt; pilih menu <strong>Daftar</strong> (atau akses halaman <a href=\"/auth/register\">/auth/register</a>).</li>",
      "<li>Isi <strong>Nama Lengkap</strong> (minimal 3 karakter) dan alamat <strong>Email</strong> yang aktif.</li>",
      "<li>Masukkan <strong>Nomor Telepon Indonesia</strong> aktif (diawali <code>+62</code> atau <code>08xxxxxxxxxx</code>).</li>",
      "<li>Buat <strong>Kata Sandi</strong> (minimal 8 karakter, mencakup huruf dan angka) lalu isi kolom <strong>Konfirmasi Kata Sandi</strong>.</li>",
      "<li>Centang kotak persetujuan <strong>Syarat &amp; Ketentuan</strong> dan <strong>Kebijakan Privasi</strong>, lalu klik <strong>Daftar</strong>.</li>",
      "<li>Masukkan <strong>Kode Verifikasi (OTP)</strong> yang dikirimkan oleh sistem &gt; pilih <strong>Verifikasi</strong> untuk mengaktifkan akun.</li>",
      "<li>Akun aktif dan Anda akan langsung diarahkan ke <strong>Dasbor Akun</strong> (<a href=\"/user/dashboard\">/user/dashboard</a>).</li>",
      "</ol>",
      "<h3>2. Daftar Akun Penjual / Edupreneur</h3>",
      "<ol>",
      "<li>Buka halaman pendaftaran penjual di <a href=\"/seller/create-account\">/seller/create-account</a>.</li>",
      "<li>Lengkapi <strong>Nama Lengkap</strong>, <strong>Email</strong>, dan <strong>Nomor Telepon Indonesia</strong>.</li>",
      "<li>Atur <strong>Kata Sandi</strong> minimal 8 karakter dengan kombinasi minimal 1 huruf besar serta 1 angka atau simbol, lalu konfirmasi kata sandi.</li>",
      "<li>Centang persetujuan kebijakan &gt; klik <strong>Buat Akun</strong>.</li>",
      "<li>Selesaikan <strong>Verifikasi Email</strong> melalui tautan atau kode yang dikirim ke email Anda (<a href=\"/seller/verify-email\">/seller/verify-email</a>).</li>",
      "<li>Masuk ke akun lalu ajukan pembukaan toko melalui formulir <a href=\"/seller/store-application\">Pengajuan Toko</a>.</li>",
      "</ol>",
      "<blockquote><strong>Catatan Penting:</strong><ul><li>Satu alamat email dan satu nomor telepon hanya dapat didaftarkan untuk <strong>1 akun TP Preneurs</strong>.</li><li>Gunakan kata sandi yang kuat dan jangan pernah membagikan kata sandi atau kode OTP Anda kepada pihak mana pun.</li><li>Jika kode OTP atau email verifikasi belum diterima, periksa folder <em>Spam/Promosi</em> dan gunakan tombol <strong>Kirim Ulang</strong> setelah jeda waktu selesai.</li></ul></blockquote>",
    ].join(""),
    contentHtmlEn: [
      "<p>Before creating an account, please read the TP Preneurs <a href=\"/terms-and-conditions\">Terms &amp; Conditions</a> and <a href=\"/privacy-policy\">Privacy Policy</a>.</p>",
      "<p>Once you agree to the terms and policies, you can register on the official TP Preneurs website either as a <strong>Buyer (Member)</strong> or as a <strong>Seller (Edupreneur)</strong>.</p>",
      "<h3>1. Register a Buyer Account on the TP Preneurs Website</h3>",
      "<ol>",
      "<li>Visit <strong>TP Preneurs</strong> &gt; click <strong>Register</strong> (or open <a href=\"/auth/register\">/auth/register</a>).</li>",
      "<li>Enter your <strong>Full Name</strong> (minimum 3 characters) and an active <strong>Email</strong> address.</li>",
      "<li>Provide an active <strong>Indonesian Phone Number</strong> (starting with <code>+62</code> or <code>08xxxxxxxxxx</code>).</li>",
      "<li>Create a <strong>Password</strong> (at least 8 characters including letters and numbers) and fill in <strong>Confirm Password</strong>.</li>",
      "<li>Check the box to accept the <strong>Terms &amp; Conditions</strong> and <strong>Privacy Policy</strong>, then click <strong>Register</strong>.</li>",
      "<li>Enter the <strong>Verification Code (OTP)</strong> sent by the system &gt; click <strong>Verify</strong> to activate your account.</li>",
      "<li>Once verified, you will be signed in and directed to your <strong>Account Dashboard</strong> (<a href=\"/user/dashboard\">/user/dashboard</a>).</li>",
      "</ol>",
      "<h3>2. Register a Seller / Edupreneur Account</h3>",
      "<ol>",
      "<li>Open the seller signup page at <a href=\"/seller/create-account\">/seller/create-account</a>.</li>",
      "<li>Fill in your <strong>Full Name</strong>, <strong>Email</strong>, and <strong>Indonesian Phone Number</strong>.</li>",
      "<li>Create a <strong>Password</strong> with at least 8 characters, including 1 uppercase letter and 1 number or symbol, then confirm it.</li>",
      "<li>Accept the terms &gt; submit the registration form.</li>",
      "<li>Complete <strong>Email Verification</strong> via the instructions sent to your inbox (<a href=\"/seller/verify-email\">/seller/verify-email</a>).</li>",
      "<li>Sign in and submit your <a href=\"/seller/store-application\">Store Application</a> to launch your store.</li>",
      "</ol>",
      "<blockquote><strong>Important Notes:</strong><ul><li>Each email address and phone number can only be linked to <strong>one TP Preneurs account</strong>.</li><li>Use a strong password and never share your password or OTP code with anyone.</li><li>If the OTP or verification email does not arrive, check your <em>Spam/Promotions</em> folder and use the <strong>Resend</strong> button once the cooldown timer finishes.</li></ul></blockquote>",
    ].join(""),
  },
  {
    categorySlug: "akun-dan-keamanan",
    slug: "cara-mengatasi-lupa-kata-sandi",
    tagId: "Akun Saya",
    tagEn: "My Account",
    titleId: "Bagaimana cara masuk & mengatur ulang kata sandi yang lupa?",
    titleEn: "How do I sign in or reset a forgotten password?",
    summaryId: "Langkah cepat memulihkan akses akun pembeli maupun penjual saat lupa kata sandi atau gagal login.",
    summaryEn: "Quick steps to recover your buyer or seller account when you forget your password or cannot sign in.",
    keywords: "login, masuk, lupa password, lupa kata sandi, reset password, gagal masuk",
    ctaLabelId: "Reset Kata Sandi",
    ctaLabelEn: "Reset Password",
    ctaUrl: "/auth/forgot-password",
    sortOrder: 2,
    isFeatured: false,
    contentHtmlId: [
      "<p>Jika Anda lupa kata sandi atau mengalami kendala saat masuk ke akun TP Preneurs, ikuti langkah pemulihan berikut:</p>",
      "<h3>Reset Kata Sandi Akun Pembeli</h3>",
      "<ol>",
      "<li>Buka halaman <a href=\"/auth/login\">Masuk</a> &gt; klik <strong>Lupa kata sandi?</strong> (atau langsung ke <a href=\"/auth/forgot-password\">/auth/forgot-password</a>).</li>",
      "<li>Masukkan alamat <strong>Email</strong> yang terdaftar pada akun Anda &gt; klik <strong>Kirim Tautan Reset</strong>.</li>",
      "<li>Buka inbox email Anda dan klik tautan pengaturan ulang kata sandi.</li>",
      "<li>Buat <strong>Kata Sandi Baru</strong> minimal 8 karakter (huruf dan angka), konfirmasi, lalu simpan.</li>",
      "</ol>",
      "<h3>Reset Kata Sandi Portal Penjual</h3>",
      "<p>Untuk akun penjual, Anda dapat memulihkan sandi melalui <a href=\"/seller/forgot-password\">/seller/forgot-password</a> dengan langkah serupa.</p>",
      "<blockquote><strong>Tips Keamanan:</strong> Jika muncul peringatan <em>Terlalu Banyak Percobaan</em>, tunggu selama 60 detik sebelum mencoba login kembali atau langsung gunakan fitur reset kata sandi.</blockquote>",
    ].join(""),
    contentHtmlEn: [
      "<p>If you forgot your password or are unable to sign in to TP Preneurs, follow these recovery steps:</p>",
      "<h3>Reset Buyer Account Password</h3>",
      "<ol>",
      "<li>Open the <a href=\"/auth/login\">Sign In</a> page &gt; click <strong>Forgot password?</strong> (or visit <a href=\"/auth/forgot-password\">/auth/forgot-password</a>).</li>",
      "<li>Enter your registered <strong>Email</strong> address &gt; click <strong>Send Reset Link</strong>.</li>",
      "<li>Check your inbox and follow the password reset link.</li>",
      "<li>Set a <strong>New Password</strong> (at least 8 characters with letters and numbers), confirm, and save.</li>",
      "</ol>",
      "<h3>Reset Seller Portal Password</h3>",
      "<p>Sellers can recover portal credentials via <a href=\"/seller/forgot-password\">/seller/forgot-password</a> using the same flow.</p>",
      "<blockquote><strong>Security Tip:</strong> If you see a <em>Too Many Attempts</em> alert, wait 60 seconds before retrying or use the password reset flow immediately.</blockquote>",
    ].join(""),
  },
  {
    categorySlug: "akun-dan-keamanan",
    slug: "cara-mengatur-profil-dan-alamat-pengiriman",
    tagId: "Akun Saya",
    tagEn: "My Account",
    titleId: "Cara mengubah profil, kata sandi, dan alamat pengiriman",
    titleEn: "How to update your profile, password, and shipping address",
    summaryId: "Kelola data diri, ubah kata sandi berkala, dan simpan alamat pengiriman utama untuk checkout lebih cepat.",
    summaryEn: "Manage your personal details, change your password regularly, and save default shipping addresses for faster checkout.",
    keywords: "profil, ubah profil, alamat pengiriman, shipping address, ganti password, ubah sandi",
    ctaLabelId: "Kelola Alamat Pengiriman",
    ctaLabelEn: "Manage Shipping Address",
    ctaUrl: "/user/shipping-address",
    sortOrder: 3,
    isFeatured: false,
    contentHtmlId: [
      "<p>Anda dapat memperbarui informasi akun kapan saja melalui menu <strong>Dasbor Akun</strong> setelah masuk ke TP Preneurs.</p>",
      "<ul>",
      "<li><strong>Ubah Profil (<a href=\"/user/update-profile\">/user/update-profile</a>):</strong> Perbarui nama lengkap, foto profil, dan nomor telepon aktif.</li>",
      "<li><strong>Alamat Pengiriman (<a href=\"/user/shipping-address\">/user/shipping-address</a>):</strong> Tambahkan beberapa alamat (kos, kampus, rumah), tandai titik lokasi bila tersedia, dan tetapkan satu alamat sebagai <strong>Alamat Utama</strong>.</li>",
      "<li><strong>Ubah Kata Sandi (<a href=\"/user/change-password\">/user/change-password</a>):</strong> Masukkan kata sandi saat ini, buat kata sandi baru yang kuat, lalu simpan perubahan.</li>",
      "</ul>",
    ].join(""),
    contentHtmlEn: [
      "<p>You can update your personal account information anytime from the <strong>Account Dashboard</strong> after signing in.</p>",
      "<ul>",
      "<li><strong>Update Profile (<a href=\"/user/update-profile\">/user/update-profile</a>):</strong> Edit your full name, profile picture, and active phone number.</li>",
      "<li><strong>Shipping Addresses (<a href=\"/user/shipping-address\">/user/shipping-address</a>):</strong> Add multiple addresses (dorm, campus, home) and set one as your <strong>Default Address</strong>.</li>",
      "<li><strong>Change Password (<a href=\"/user/change-password\">/user/change-password</a>):</strong> Enter your current password, choose a strong new password, and save changes.</li>",
      "</ul>",
    ].join(""),
  },

  // 2. Belanja di TP Preneurs
  {
    categorySlug: "belanja-di-tp-preneurs",
    slug: "cara-berbelanja-di-tp-preneurs",
    tagId: "Belanja",
    tagEn: "Shopping",
    titleId: "Bagaimana cara berbelanja produk fisik & multi-toko di TP Preneurs?",
    titleEn: "How do I shop for physical and multi-store items on TP Preneurs?",
    summaryId: "Panduan memilih produk, mengelola keranjang dari beberapa toko sekaligus, memilih kurir, hingga checkout.",
    summaryEn: "Guide to browsing catalog items, managing a multi-store cart, selecting shipping, and completing checkout.",
    keywords: "cara belanja, beli produk, keranjang, cart, checkout, wishlist, katalog",
    ctaLabelId: "Mulai Belanja",
    ctaLabelEn: "Start Shopping",
    ctaUrl: "/shop",
    sortOrder: 1,
    isFeatured: true,
    contentHtmlId: [
      "<p>TP Preneurs memudahkan Anda berbelanja produk fisik maupun karya kreatif dari berbagai toko Edupreneur dalam satu transaksi.</p>",
      "<ol>",
      "<li>Jelajahi katalog di halaman <a href=\"/shop\">Toko (/shop)</a> atau telusuri berdasarkan <a href=\"/categories\">Kategori</a>.</li>",
      "<li>Klik produk untuk melihat detail deskripsi, varian (ukuran/warna), stok, dan profil toko penjual.</li>",
      "<li>Klik <strong>Tambah ke Keranjang</strong> atau simpan dulu ke <a href=\"/wishlist\">Wishlist</a>.</li>",
      "<li>Buka <a href=\"/cart\">Keranjang Belanja (/cart)</a>, periksa produk per toko, dan pasang kupon toko/platform jika tersedia.</li>",
      "<li>Klik <strong>Checkout</strong> (<a href=\"/checkout\">/checkout</a>), pilih <strong>Alamat Pengiriman</strong> dan layanan <strong>Kurir</strong> untuk tiap toko.</li>",
      "<li>Pilih metode pembayaran resmi lalu selesaikan pembayaran sebelum batas waktu berakhir.</li>",
      "</ol>",
    ].join(""),
    contentHtmlEn: [
      "<p>TP Preneurs lets you buy physical products and creative items from multiple Edupreneur stores in a single streamlined checkout.</p>",
      "<ol>",
      "<li>Explore products on the <a href=\"/shop\">Shop (/shop)</a> page or browse by <a href=\"/categories\">Categories</a>.</li>",
      "<li>Open a product page to inspect descriptions, variants (size/color), stock availability, and seller details.</li>",
      "<li>Click <strong>Add to Cart</strong> or save items to your <a href=\"/wishlist\">Wishlist</a>.</li>",
      "<li>Open your <a href=\"/cart\">Cart (/cart)</a>, review items grouped by store, and apply store or platform coupons if eligible.</li>",
      "<li>Proceed to <a href=\"/checkout\">Checkout (/checkout)</a>, choose your <strong>Shipping Address</strong> and <strong>Courier Service</strong> for each store.</li>",
      "<li>Select an official payment method and complete payment before the deadline expires.</li>",
      "</ol>",
    ].join(""),
  },
  {
    categorySlug: "belanja-di-tp-preneurs",
    slug: "cara-membeli-dan-mengunduh-produk-digital",
    tagId: "Produk Digital",
    tagEn: "Digital Products",
    titleId: "Bagaimana cara membeli dan mengunduh produk digital (e-book & modul)?",
    titleEn: "How do I purchase and download digital products (e-books & modules)?",
    summaryId: "Produk digital seperti e-book, modul pembelajaran, dan template langsung dapat diunduh setelah pembayaran terverifikasi.",
    summaryEn: "Digital items such as e-books, study modules, and templates unlock immediately after payment confirmation.",
    keywords: "produk digital, ebook, modul, download, unduh, template, media pembelajaran",
    ctaLabelId: "Lihat Pesanan Saya",
    ctaLabelEn: "View My Orders",
    ctaUrl: "/user/my-orders",
    sortOrder: 2,
    isFeatured: true,
    contentHtmlId: [
      "<p>Selain barang fisik, TP Preneurs menyediakan berbagai <strong>media pembelajaran dan produk digital</strong> seperti e-book, modul kuliah, template presentasi, serta aset desain.</p>",
      "<h3>Langkah Membeli &amp; Mengunduh</h3>",
      "<ol>",
      "<li>Pilih produk digital di katalog &gt; klik <strong>Tambah ke Keranjang</strong> &gt; lanjutkan ke <strong>Checkout</strong>.</li>",
      "<li>Produk digital tidak memerlukan ongkos kirim fisik.</li>",
      "<li>Selesaikan pembayaran melalui metode resmi yang tersedia.</li>",
      "<li>Setelah status pembayaran <strong>Lunas (Paid)</strong>, buka <a href=\"/user/my-orders\">Pesanan Saya</a> &gt; pilih rincian pesanan Anda.</li>",
      "<li>Klik tombol <strong>Unduh / Akses Produk Digital</strong> yang langsung aktif di halaman detail pesanan.</li>",
      "</ol>",
      "<blockquote><strong>Catatan:</strong> Sesuai <a href=\"/refund-policy\">Kebijakan Refund</a>, produk digital yang tautan unduhnya sudah terbuka tidak dapat dibatalkan, kecuali file rusak terverifikasi atau terjadi pembayaran ganda.</blockquote>",
    ].join(""),
    contentHtmlEn: [
      "<p>In addition to physical goods, TP Preneurs offers <strong>digital learning media and assets</strong> such as e-books, study modules, presentation templates, and creative kits.</p>",
      "<h3>How to Buy &amp; Download</h3>",
      "<ol>",
      "<li>Select a digital item from the catalog &gt; click <strong>Add to Cart</strong> &gt; proceed to <strong>Checkout</strong>.</li>",
      "<li>Digital products do not incur physical shipping fees.</li>",
      "<li>Complete payment using any official payment channel.</li>",
      "<li>Once payment is confirmed as <strong>Paid</strong>, open <a href=\"/user/my-orders\">My Orders</a> and open your order details.</li>",
      "<li>Click the <strong>Download / Access Digital Product</strong> link unlocked directly inside the order detail page.</li>",
      "</ol>",
      "<blockquote><strong>Note:</strong> Per our <a href=\"/refund-policy\">Refund Policy</a>, digital products are non-refundable once download links are unlocked, except for verified corrupted files or duplicate charges.</blockquote>",
    ].join(""),
  },

  // 3. Promo & Kupon
  {
    categorySlug: "promo-dan-kupon",
    slug: "cara-menggunakan-kupon-dan-promo",
    tagId: "Promo & Kupon",
    tagEn: "Promotions",
    titleId: "Bagaimana cara menggunakan kupon toko dan kupon platform?",
    titleEn: "How do I apply store coupons and platform vouchers?",
    summaryId: "Pelajari cara menemukan kode promo aktif dan memasangnya di halaman Keranjang atau Checkout.",
    summaryEn: "Learn how to find active deals and apply store or platform coupon codes in your Cart or Checkout.",
    keywords: "kupon, voucher, promo, diskon, kode promo, penawaran, offers",
    ctaLabelId: "Lihat Penawaran Aktif",
    ctaLabelEn: "View Active Offers",
    ctaUrl: "/offers",
    sortOrder: 1,
    isFeatured: false,
    contentHtmlId: [
      "<p>TP Preneurs mendukung dua jenis kupon diskon: <strong>Kupon Toko</strong> (dibuat masing-masing penjual) dan <strong>Kupon Platform</strong> (promo resmi TP Preneurs).</p>",
      "<ol>",
      "<li>Cek daftar promo yang sedang berlangsung di halaman <a href=\"/offers\">Penawaran (/offers)</a>.</li>",
      "<li>Tambahkan produk yang memenuhi syarat ke <a href=\"/cart\">Keranjang Belanja</a>.</li>",
      "<li>Pilih atau masukkan kode <strong>Kupon Toko</strong> pada bagian toko terkait, atau pilih <strong>Kupon Platform</strong> di ringkasan keranjang.</li>",
      "<li>Pastikan potongan harga sudah otomatis mengurangi total belanja sebelum klik <strong>Checkout</strong>.</li>",
      "</ol>",
      "<blockquote><strong>Kupon tidak bisa dipakai?</strong> Periksa syarat minimal transaksi, masa berlaku kupon, batas kuota penggunaan, dan apakah produk termasuk kategori yang memenuhi syarat.</blockquote>",
    ].join(""),
    contentHtmlEn: [
      "<p>TP Preneurs supports two coupon types: <strong>Store Coupons</strong> (issued by individual sellers) and <strong>Platform Coupons</strong> (official TP Preneurs promotions).</p>",
      "<ol>",
      "<li>Browse active promotions on the <a href=\"/offers\">Offers (/offers)</a> page.</li>",
      "<li>Add eligible items to your <a href=\"/cart\">Shopping Cart</a>.</li>",
      "<li>Select or enter a <strong>Store Coupon</strong> under the matching store card, or apply a <strong>Platform Coupon</strong> in the order summary.</li>",
      "<li>Confirm that the discount is reflected in your subtotal before clicking <strong>Checkout</strong>.</li>",
      "</ol>",
      "<blockquote><strong>Coupon not applying?</strong> Check minimum spend requirements, expiration dates, usage limits, and whether your items belong to eligible stores/products.</blockquote>",
    ].join(""),
  },

  // 4. Pembayaran
  {
    categorySlug: "pembayaran",
    slug: "metode-pembayaran-resmi-tp-preneurs",
    tagId: "Pembayaran",
    tagEn: "Payments",
    titleId: "Metode pembayaran apa saja yang didukung di TP Preneurs?",
    titleEn: "What payment methods are supported on TP Preneurs?",
    summaryId: "Daftar kanal pembayaran resmi via iPaymu (Virtual Account, QRIS, e-wallet, Indomaret & Alfamart) serta verifikasi otomatis.",
    summaryEn: "Supported official payment channels via iPaymu (Virtual Accounts, QRIS, e-wallets, Indomaret & Alfamart) with automatic confirmation.",
    keywords: "pembayaran, payment, ipaymu, virtual account, qris, bca, mandiri, bni, bri, bsi, gopay, ovo, dana, indomaret, alfamart",
    ctaLabelId: "Cek Tagihan Pesanan",
    ctaLabelEn: "Check Order Payments",
    ctaUrl: "/user/my-orders",
    sortOrder: 1,
    isFeatured: true,
    contentHtmlId: [
      "<p>Seluruh transaksi di TP Preneurs diproses melalui kanal pembayaran resmi <strong>Payment Gateway iPaymu</strong> yang terverifikasi otomatis dan aman.</p>",
      "<h3>Kanal Pembayaran yang Tersedia</h3>",
      "<ul>",
      "<li><strong>Transfer Virtual Account (VA):</strong> BCA, Mandiri, BNI, BRI, BSI, Permata, dan CIMB Niaga.</li>",
      "<li><strong>QRIS Instan &amp; E-Wallet:</strong> Dapat dipindai melalui GoPay, OVO, DANA, ShopeePay, LinkAja, serta aplikasi mobile banking yang mendukung QRIS.</li>",
      "<li><strong>Gerai Retail:</strong> Pembayaran tunai melalui kasir <strong>Indomaret</strong> dan <strong>Alfamart</strong> menggunakan kode pembayaran yang tertera pada tagihan.</li>",
      "</ul>",
      "<h3>Cara Menyelesaikan Pembayaran Tertunda</h3>",
      "<ol>",
      "<li>Buka <a href=\"/user/my-orders\">Pesanan Saya</a> &gt; pilih pesanan berstatus <strong>Menunggu Pembayaran</strong>.</li>",
      "<li>Klik <strong>Bayar Sekarang</strong> untuk melihat nomor VA, kode QRIS, atau kode pembayaran retail.</li>",
      "<li>Selesaikan transfer sesuai nominal tepat hingga digit terakhir sebelum batas waktu kadaluarsa.</li>",
      "</ol>",
      "<blockquote><strong>Penting:</strong> Jangan mentransfer dana ke rekening pribadi di luar instruksi resmi TP Preneurs. Jika terjadi kendala pembayaran ganda (<em>double charge</em>), segera hubungi tim bantuan dengan menyertakan Nomor Invoice dan bukti transfer.</blockquote>",
    ].join(""),
    contentHtmlEn: [
      "<p>All transactions on TP Preneurs are processed securely via our official <strong>iPaymu Payment Gateway</strong> with automatic real-time verification.</p>",
      "<h3>Supported Payment Channels</h3>",
      "<ul>",
      "<li><strong>Bank Virtual Accounts (VA):</strong> BCA, Mandiri, BNI, BRI, BSI, Permata, and CIMB Niaga.</li>",
      "<li><strong>Instant QRIS &amp; E-Wallets:</strong> Pay instantly by scanning QRIS using GoPay, OVO, DANA, ShopeePay, LinkAja, or QRIS-enabled mobile banking apps.</li>",
      "<li><strong>Retail Outlets:</strong> Pay in cash at <strong>Indomaret</strong> and <strong>Alfamart</strong> counters using the generated payment code.</li>",
      "</ul>",
      "<h3>Completing a Pending Payment</h3>",
      "<ol>",
      "<li>Open <a href=\"/user/my-orders\">My Orders</a> &gt; select the order marked <strong>Awaiting Payment</strong>.</li>",
      "<li>Click <strong>Pay Now</strong> to display your Virtual Account number, QRIS code, or retail payment code.</li>",
      "<li>Complete payment for the exact amount before the payment deadline expires.</li>",
      "</ol>",
      "<blockquote><strong>Important:</strong> Never transfer funds to personal accounts outside official TP Preneurs payment instructions. For duplicate charges or failed settlements, contact Support with your Invoice Number and payment receipt.</blockquote>",
    ].join(""),
  },

  // 5. Pesanan & Pengiriman
  {
    categorySlug: "pesanan-dan-pengiriman",
    slug: "cara-melacak-pesanan-dan-pengiriman",
    tagId: "Pesanan & Pengiriman",
    tagEn: "Orders & Shipping",
    titleId: "Bagaimana cara melacak status pesanan dan nomor resi pengiriman?",
    titleEn: "How can I track my order status and courier tracking number?",
    summaryId: "Pantau pergerakan paket secara real-time melalui menu Pesanan Saya atau halaman Lacak Pesanan.",
    summaryEn: "Track live parcel movement and courier updates from My Orders or the Track Order page.",
    keywords: "lacak pesanan, tracking, resi, pengiriman, kurir, ekspedisi, status pesanan",
    ctaLabelId: "Lacak Pesanan Sekarang",
    ctaLabelEn: "Track Order Now",
    ctaUrl: "/order/tracking",
    sortOrder: 1,
    isFeatured: true,
    contentHtmlId: [
      "<p>Anda dapat memantau proses pengemasan hingga pengiriman paket secara transparan di TP Preneurs.</p>",
      "<h3>Cara 1: Melalui Menu Pesanan Saya (Sudah Login)</h3>",
      "<ol>",
      "<li>Buka <a href=\"/user/my-orders\">Pesanan Saya (/user/my-orders)</a> di dasbor akun Anda.</li>",
      "<li>Pilih pesanan yang ingin diperiksa untuk melihat detail sub-pesanan per toko.</li>",
      "<li>Nomor resi dan riwayat perpindahan kurir muncul otomatis begitu penjual menyerahkan paket ke jasa kirim.</li>",
      "</ol>",
      "<h3>Cara 2: Melalui Halaman Lacak Pesanan</h3>",
      "<p>Buka halaman <a href=\"/order/tracking\">Lacak Pesanan (/order/tracking)</a> lalu masukkan <strong>Nomor Invoice / Referensi Pesanan</strong> Anda.</p>",
      "<h3>Cara Membatalkan Pesanan</h3>",
      "<p>Pembatalan hanya dapat diajukan <strong>sebelum penjual memproses atau mengirim paket</strong>. Pembatalan yang disetujui sebelum pengiriman mendapatkan pengembalian dana penuh (100%).</p>",
    ].join(""),
    contentHtmlEn: [
      "<p>You can monitor every stage from packing to courier delivery directly on TP Preneurs.</p>",
      "<h3>Option 1: Via My Orders (Signed In)</h3>",
      "<ol>",
      "<li>Open <a href=\"/user/my-orders\">My Orders (/user/my-orders)</a> from your account dashboard.</li>",
      "<li>Select the order to view per-store suborder progress.</li>",
      "<li>The courier tracking number and live delivery timeline appear as soon as the seller dispatches the parcel.</li>",
      "</ol>",
      "<h3>Option 2: Via the Track Order Page</h3>",
      "<p>Visit <a href=\"/order/tracking\">Track Order (/order/tracking)</a> and enter your <strong>Invoice / Order Reference Number</strong>.</p>",
      "<h3>Cancelling an Order</h3>",
      "<p>Cancellations can be requested <strong>before the seller packs or ships the parcel</strong>. Approved pre-shipment cancellations receive a 100% full refund.</p>",
    ].join(""),
  },

  // 6. Pengembalian Barang & Dana
  {
    categorySlug: "pengembalian-barang-dan-dana",
    slug: "cara-mengajukan-retur-dan-pengembalian-dana",
    tagId: "Retur & Refund",
    tagEn: "Returns & Refunds",
    titleId: "Bagaimana cara mengajukan retur barang atau pengembalian dana (refund)?",
    titleEn: "How do I request a product return or refund?",
    summaryId: "Ketentuan klaim maksimal 2×24 jam, syarat wajib video unboxing tanpa jeda, verifikasi 1–3 hari kerja, dan pencairan 3–7 hari kerja.",
    summaryEn: "48-hour claim window, mandatory uninterrupted unboxing video rules, 1–3 business day review, and 3–7 business day disbursement.",
    keywords: "retur, refund, komplain, barang rusak, tidak sesuai, video unboxing, pengembalian dana",
    ctaLabelId: "Baca Kebijakan Refund",
    ctaLabelEn: "Read Refund Policy",
    ctaUrl: "/refund-policy",
    sortOrder: 1,
    isFeatured: true,
    contentHtmlId: [
      "<p>Jika produk fisik yang Anda terima rusak, cacat, salah varian, atau kurang jumlah, Anda berhak mengajukan klaim retur atau pengembalian dana sesuai <a href=\"/refund-policy\">Kebijakan Refund TP Preneurs</a>.</p>",
      "<h3>Syarat &amp; Batas Waktu Pengajuan</h3>",
      "<ul>",
      "<li>Pengajuan klaim dilakukan maksimal <strong>2×24 jam (48 jam)</strong> sejak paket dinyatakan diterima oleh kurir.</li>",
      "<li>Wajib melampirkan <strong>rekaman video unboxing utuh tanpa jeda</strong> yang memperlihatkan label resi sebelum paket dibuka hingga kondisi barang terlihat jelas, beserta foto pendukung dan <strong>Nomor Invoice</strong>.</li>",
      "</ul>",
      "<h3>Langkah Mengajukan Klaim</h3>",
      "<ol>",
      "<li>Buka <a href=\"/user/my-orders\">Pesanan Saya</a> &gt; buka detail pesanan terkait &gt; pilih opsi pengajuan retur/komplain (atau hubungi tim bantuan melalui <a href=\"/contact-us\">Hubungi Kami</a>).</li>",
      "<li>Pilih alasan kendala, tulis kronologi singkat, dan unggah video unboxing serta foto bukti.</li>",
      "<li>Tim mediasi sengketa TP Preneurs akan memverifikasi laporan bersama penjual dalam <strong>1–3 hari kerja</strong>.</li>",
      "<li>Setelah disetujui (dan barang retur diterima kembali oleh penjual bila diperlukan), dana refund dicairkan dalam <strong>3–7 hari kerja</strong> ke metode pembayaran asal atau rekening/e-wallet terverifikasi atas nama pembeli.</li>",
      "</ol>",
    ].join(""),
    contentHtmlEn: [
      "<p>If your physical item arrives damaged, defective, incorrect, or incomplete, you may file a return or refund claim under the <a href=\"/refund-policy\">TP Preneurs Refund Policy</a>.</p>",
      "<h3>Eligibility &amp; Claim Window</h3>",
      "<ul>",
      "<li>Submit claims within <strong>48 hours (2×24 hours)</strong> after courier delivery confirmation.</li>",
      "<li>You must attach an <strong>uninterrupted unboxing video</strong> clearly showing the shipping label before opening through item inspection, along with clear photos and your <strong>Invoice Number</strong>.</li>",
      "</ul>",
      "<h3>How to Submit a Claim</h3>",
      "<ol>",
      "<li>Go to <a href=\"/user/my-orders\">My Orders</a> &gt; open the affected order &gt; submit a return/dispute request (or reach out via <a href=\"/contact-us\">Contact Us</a>).</li>",
      "<li>Select the issue reason, describe the problem briefly, and upload your unboxing video and photos.</li>",
      "<li>Our dispute mediation team verifies the claim with the seller within <strong>1–3 business days</strong>.</li>",
      "<li>Once approved (and returned goods are received by the seller if applicable), refunds are disbursed within <strong>3–7 business days</strong> to your original payment method or verified bank/e-wallet account.</li>",
      "</ol>",
    ].join(""),
  },

  // 7. Berjualan di TP Preneurs (Edupreneur)
  {
    categorySlug: "berjualan-di-tp-preneurs",
    slug: "cara-mendaftar-menjadi-penjual-edupreneur",
    tagId: "Penjual",
    tagEn: "Seller",
    titleId: "Bagaimana cara mendaftar sebagai penjual (Edupreneur) dan membuka toko?",
    titleEn: "How do I register as an Edupreneur seller and open a store?",
    summaryId: "Langkah lengkap pendaftaran akun penjual, pengajuan toko, verifikasi identitas/kampus (KYC), hingga toko siap berjualan.",
    summaryEn: "Complete onboarding guide: seller signup, store application, campus/identity KYC verification, and launching your storefront.",
    keywords: "jual, penjual, seller, edupreneur, buka toko, store application, kyc, rekening pencairan",
    ctaLabelId: "Ajukan Buka Toko",
    ctaLabelEn: "Apply to Open Store",
    ctaUrl: "/seller/store-application",
    sortOrder: 1,
    isFeatured: true,
    contentHtmlId: [
      "<p>TP Preneurs membuka kesempatan bagi mahasiswa, dosen, kreator, dan pelaku usaha kampus (<strong>Edupreneur</strong>) untuk menjual produk fisik maupun media pembelajaran digital.</p>",
      "<h3>Langkah Membuka Toko di TP Preneurs</h3>",
      "<ol>",
      "<li>Buat akun penjual melalui <a href=\"/seller/create-account\">/seller/create-account</a> (atau masuk dengan akun TP Preneurs yang sudah ada).</li>",
      "<li>Selesaikan verifikasi email Anda agar akses portal penjual aktif.</li>",
      "<li>Buka formulir <a href=\"/seller/store-application\">Pengajuan Toko (/seller/store-application)</a> dan lengkapi informasi profil toko, deskripsi usaha, dan kategori produk.</li>",
      "<li>Unggah dokumen verifikasi identitas/kampus (<strong>KYC / Legal &amp; Pajak</strong>) serta daftarkan <strong>Rekening Pencairan Dana</strong> yang valid atas nama penanggung jawab toko.</li>",
      "<li>Tim admin TP Preneurs akan meninjau aplikasi Anda. Setelah disetujui, toko Anda otomatis aktif dan Anda dapat mengelola katalog melalui <strong>Workspace Penjual</strong>.</li>",
      "</ol>",
      "<h3>Fitur Utama Workspace Penjual</h3>",
      "<ul>",
      "<li><strong>Katalog &amp; Varian Produk:</strong> Tambah produk fisik/digital, atur kategori, atribut, stok, dan kupon toko.</li>",
      "<li><strong>Manajemen Pesanan:</strong> Pantau pesanan masuk, input nomor resi, dan tanggapi ulasan pembeli.</li>",
      "<li><strong>Pencairan Dana (Withdrawals):</strong> Ajukan penarikan saldo penjualan ke rekening bank terdaftar secara transparan.</li>",
      "<li><strong>Tim Toko:</strong> Undang anggota tim untuk membantu operasional toko dengan peran &amp; hak akses terpisah.</li>",
      "</ul>",
    ].join(""),
    contentHtmlEn: [
      "<p>TP Preneurs welcomes students, educators, creators, and campus entrepreneurs (<strong>Edupreneurs</strong>) to sell physical products and digital learning media.</p>",
      "<h3>Steps to Launch Your Store</h3>",
      "<ol>",
      "<li>Create a seller account at <a href=\"/seller/create-account\">/seller/create-account</a> (or sign in with an existing TP Preneurs account).</li>",
      "<li>Complete email verification to unlock seller onboarding.</li>",
      "<li>Fill out the <a href=\"/seller/store-application\">Store Application (/seller/store-application)</a> with your store profile, business description, and product focus.</li>",
      "<li>Submit your identity/campus verification documents (<strong>KYC / Legal &amp; Tax</strong>) and configure a valid <strong>Payout Bank Account</strong>.</li>",
      "<li>Once our admin team approves your application, your storefront goes live and you can manage everything from your <strong>Seller Workspace</strong>.</li>",
      "</ol>",
      "<h3>Key Seller Workspace Features</h3>",
      "<ul>",
      "<li><strong>Catalog &amp; Variants:</strong> Publish physical or digital products, manage categories, attributes, stock, and store coupons.</li>",
      "<li><strong>Order Fulfillment:</strong> Process incoming suborders, submit courier tracking numbers, and reply to buyer reviews.</li>",
      "<li><strong>Withdrawals:</strong> Request payouts of completed sales balances directly to your verified bank account.</li>",
      "<li><strong>Store Team:</strong> Invite team members with role-based permissions to collaborate on store operations.</li>",
      "</ul>",
    ].join(""),
  },
  {
    categorySlug: "berjualan-di-tp-preneurs",
    slug: "cara-menarik-saldo-penjualan-withdrawals",
    tagId: "Penjual",
    tagEn: "Seller",
    titleId: "Bagaimana cara mengatur rekening bank dan menarik saldo penjualan?",
    titleEn: "How do I set up payout banking and withdraw store earnings?",
    summaryId: "Panduan melengkapi profil pembayaran toko dan mengajukan pencairan dana dari menu Payment Center / Withdrawals.",
    summaryEn: "Guide to configuring your store payment profile and requesting payouts from the Seller Payment Center.",
    keywords: "pencairan dana, withdrawal, tarik saldo, rekening bank, payout, seller",
    ctaLabelId: "Masuk Portal Penjual",
    ctaLabelEn: "Open Seller Portal",
    ctaUrl: "/seller/login",
    sortOrder: 2,
    isFeatured: false,
    contentHtmlId: [
      "<p>Saldo dari pesanan yang telah selesai dapat dicairkan langsung ke rekening bank terdaftar toko Anda.</p>",
      "<ol>",
      "<li>Masuk ke <strong>Portal Penjual</strong> (<a href=\"/seller/login\">/seller/login</a>).</li>",
      "<li>Buka menu <strong>Payment Setup</strong> untuk melengkapi nama bank, nomor rekening, dan nama pemilik rekening, lalu tunggu verifikasi admin.</li>",
      "<li>Setelah rekening terverifikasi, buka menu <strong>Payment Center / Withdrawals</strong>.</li>",
      "<li>Masukkan nominal penarikan yang tersedia &gt; kirim permintaan pencairan.</li>",
      "<li>Pantau status pengajuan (<em>Menunggu &gt; Diproses &gt; Selesai</em>) beserta bukti transfer yang diunggah admin.</li>",
      "</ol>",
    ].join(""),
    contentHtmlEn: [
      "<p>Balances from completed orders can be withdrawn directly to your store's verified bank account.</p>",
      "<ol>",
      "<li>Sign in to the <strong>Seller Portal</strong> (<a href=\"/seller/login\">/seller/login</a>).</li>",
      "<li>Open <strong>Payment Setup</strong> to register your bank name, account number, and account holder name for admin verification.</li>",
      "<li>Once approved, navigate to <strong>Payment Center / Withdrawals</strong>.</li>",
      "<li>Enter your desired payout amount within your available balance and submit the withdrawal request.</li>",
      "<li>Track request status (<em>Pending &gt; Processing &gt; Completed</em>) and view the transfer receipt uploaded by admin.</li>",
      "</ol>",
    ].join(""),
  },

  // 8. Kebijakan & Informasi Umum
  {
    categorySlug: "kebijakan-dan-informasi-umum",
    slug: "kontak-layanan-bantuan-resmi-tp-preneurs",
    tagId: "Informasi Umum",
    tagEn: "General Info",
    titleId: "Bagaimana cara menghubungi layanan pelanggan resmi TP Preneurs?",
    titleEn: "How can I contact official TP Preneurs customer support?",
    summaryId: "Daftar kanal bantuan resmi TP Preneurs (WhatsApp, Email, Formulir Kontak, dan alamat operasional) beserta jam layanan.",
    summaryEn: "Official TP Preneurs support channels (WhatsApp, Email, Contact Form, and office address) with operating hours.",
    keywords: "kontak, hubungi kami, customer service, cs, whatsapp, email, alamat, jam operasional",
    ctaLabelId: "Buka Halaman Hubungi Kami",
    ctaLabelEn: "Open Contact Us Page",
    ctaUrl: "/contact-us",
    sortOrder: 1,
    isFeatured: false,
    contentHtmlId: [
      "<p>Jika pertanyaan Anda belum terjawab melalui artikel Pusat Bantuan, tim layanan pelanggan resmi <strong>TP Preneurs</strong> siap membantu Anda melalui kanal berikut:</p>",
      "<ul>",
      "<li><strong>WhatsApp Resmi:</strong> <a href=\"https://wa.me/628218866824\">+62 821-8866-824</a></li>",
      "<li><strong>Email Resmi:</strong> <a href=\"mailto:tppreneurs@gmail.com\">tppreneurs@gmail.com</a> (respon maks. 1×24 jam kerja)</li>",
      "<li><strong>Formulir Pesan Online:</strong> <a href=\"/contact-us\">Halaman Hubungi Kami (/contact-us)</a></li>",
      "<li><strong>Jam Operasional:</strong> Senin–Jumat, 09.00–17.00 WITA</li>",
      "<li><strong>Alamat:</strong> Jl. Tamalate No.1, Bonto Makkio, Kec. Rappocini, Kota Makassar, Sulawesi Selatan 90222</li>",
      "</ul>",
      "<h3>Dokumen Kebijakan Resmi</h3>",
      "<ul>",
      "<li><a href=\"/terms-and-conditions\">Syarat &amp; Ketentuan TP Preneurs</a></li>",
      "<li><a href=\"/privacy-policy\">Kebijakan Privasi TP Preneurs</a></li>",
      "<li><a href=\"/refund-policy\">Kebijakan Pengembalian Dana (Refund) &amp; Retur</a></li>",
      "</ul>",
    ].join(""),
    contentHtmlEn: [
      "<p>If you still need assistance after reading our Help Center articles, the official <strong>TP Preneurs</strong> support team is ready to help via these channels:</p>",
      "<ul>",
      "<li><strong>Official WhatsApp:</strong> <a href=\"https://wa.me/628218866824\">+62 821-8866-824</a></li>",
      "<li><strong>Official Email:</strong> <a href=\"mailto:tppreneurs@gmail.com\">tppreneurs@gmail.com</a> (response within 24 business hours)</li>",
      "<li><strong>Online Message Form:</strong> <a href=\"/contact-us\">Contact Us Page (/contact-us)</a></li>",
      "<li><strong>Operating Hours:</strong> Monday–Friday, 09:00–17:00 WITA</li>",
      "<li><strong>Address:</strong> Jl. Tamalate No.1, Bonto Makkio, Kec. Rappocini, Kota Makassar, Sulawesi Selatan 90222</li>",
      "</ul>",
      "<h3>Official Policy Documents</h3>",
      "<ul>",
      "<li><a href=\"/terms-and-conditions\">TP Preneurs Terms &amp; Conditions</a></li>",
      "<li><a href=\"/privacy-policy\">TP Preneurs Privacy Policy</a></li>",
      "<li><a href=\"/refund-policy\">TP Preneurs Refund &amp; Return Policy</a></li>",
      "</ul>",
    ].join(""),
  },
];

let seedInFlight: Promise<{ categoriesCreated: number; articlesCreated: number }> | null = null;

export async function seedHelpCenterData({ forceUpsert = false } = {}): Promise<{
  categoriesCreated: number;
  articlesCreated: number;
}> {
  let categoriesCreated = 0;
  let articlesCreated = 0;

  const categoryMap = new Map<string, HelpCategory>();

  for (const catInput of HELP_CENTER_SEED_CATEGORIES) {
    const existing = await HelpCategory.findOne({ where: { slug: catInput.slug } });
    if (existing) {
      if (forceUpsert) {
        await existing.update({
          nameId: catInput.nameId,
          nameEn: catInput.nameEn,
          descriptionId: catInput.descriptionId,
          descriptionEn: catInput.descriptionEn,
          icon: catInput.icon,
          sortOrder: catInput.sortOrder,
        });
      }
      categoryMap.set(catInput.slug, existing);
    } else {
      const created = await HelpCategory.create({
        ...catInput,
        isActive: true,
      });
      categoryMap.set(catInput.slug, created);
      categoriesCreated += 1;
    }
  }

  for (const articleInput of HELP_CENTER_SEED_ARTICLES) {
    const category = categoryMap.get(articleInput.categorySlug);
    if (!category) continue;

    const existing = await HelpArticle.findOne({ where: { slug: articleInput.slug } });
    if (existing) {
      if (forceUpsert) {
        await existing.update({
          categoryId: category.id,
          tagId: articleInput.tagId,
          tagEn: articleInput.tagEn,
          titleId: articleInput.titleId,
          titleEn: articleInput.titleEn,
          summaryId: articleInput.summaryId,
          summaryEn: articleInput.summaryEn,
          contentHtmlId: articleInput.contentHtmlId,
          contentHtmlEn: articleInput.contentHtmlEn,
          keywords: articleInput.keywords,
          ctaLabelId: articleInput.ctaLabelId ?? null,
          ctaLabelEn: articleInput.ctaLabelEn ?? null,
          ctaUrl: articleInput.ctaUrl ?? null,
          sortOrder: articleInput.sortOrder,
          isFeatured: Boolean(articleInput.isFeatured),
        });
      }
    } else {
      await HelpArticle.create({
        categoryId: category.id,
        slug: articleInput.slug,
        tagId: articleInput.tagId,
        tagEn: articleInput.tagEn,
        titleId: articleInput.titleId,
        titleEn: articleInput.titleEn,
        summaryId: articleInput.summaryId,
        summaryEn: articleInput.summaryEn,
        contentHtmlId: articleInput.contentHtmlId,
        contentHtmlEn: articleInput.contentHtmlEn,
        keywords: articleInput.keywords,
        ctaLabelId: articleInput.ctaLabelId ?? null,
        ctaLabelEn: articleInput.ctaLabelEn ?? null,
        ctaUrl: articleInput.ctaUrl ?? null,
        sortOrder: articleInput.sortOrder,
        isFeatured: Boolean(articleInput.isFeatured),
        status: "PUBLISHED",
        publishedAt: new Date(),
      });
      articlesCreated += 1;
    }
  }

  return { categoriesCreated, articlesCreated };
}

export async function ensureHelpCenterSeeded(): Promise<void> {
  const existingCount = await HelpCategory.count();
  if (existingCount > 0) return;

  if (!seedInFlight) {
    seedInFlight = seedHelpCenterData({ forceUpsert: false }).finally(() => {
      seedInFlight = null;
    });
  }
  await seedInFlight;
}
