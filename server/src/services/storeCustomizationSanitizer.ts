import { toPreferredWhatsAppLink } from "./sharedContracts/publicStoreIdentity.js";

const DEFAULT_PRIVACY_POLICY_HTML_EN = [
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
].join("");

const DEFAULT_PRIVACY_POLICY_HTML_ID = [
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
].join("");

const DEFAULT_PRIVACY_POLICY_HTML = DEFAULT_PRIVACY_POLICY_HTML_EN;

const DEFAULT_TERMS_AND_CONDITIONS_HTML_EN = [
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
].join("");

const DEFAULT_TERMS_AND_CONDITIONS_HTML_ID = [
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
].join("");

const DEFAULT_TERMS_AND_CONDITIONS_HTML = DEFAULT_TERMS_AND_CONDITIONS_HTML_EN;

const DEFAULT_REFUND_POLICY_HTML_EN = [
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
].join("");

const DEFAULT_REFUND_POLICY_HTML_ID = [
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
].join("");

const DEFAULT_REFUND_POLICY_HTML = DEFAULT_REFUND_POLICY_HTML_EN;

const MAX_FAQ_ITEMS = 30;
const DEFAULT_FAQS_ITEMS_EN = [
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
];

const DEFAULT_FAQS_ITEMS_ID = [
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
];

const DEFAULT_FAQS_ITEMS = DEFAULT_FAQS_ITEMS_EN;

const DEFAULT_CUSTOMIZATION = {
  home: {
    header: {
      headerText: "Layanan Konsumen & Bantuan",
      phoneNumber: "+62 821-8866-824",
      whatsAppLink: "https://wa.me/628218866824",
      headerLogoUrl: "",
      logoDataUrl: "",
    },
    mainSlider: {
      sliders: Array.from({ length: 5 }, () => ({
        imageDataUrl: "",
        title: "",
        description: "",
        buttonName: "",
        buttonLink: "",
        imageFocus: "right",
      })),
      options: {
        showArrows: false,
        showDots: true,
        showBoth: false,
        autoplayEnabled: false,
        autoplayDelaySeconds: 5,
      },
    },
    discountCouponBox: {
      enabled: true,
      title: "Latest Super Discount Active Coupon Code",
      activeCouponCodes: [],
    },
    promotionBanner: {
      enabled: true,
      title: "Karya Inovatif Mahasiswa & Edupreneur",
      subtitle: "Koleksi Eksklusif TP Preneurs",
      description:
        "Dukung karya technopreneur muda dengan produk kreatif dan solusi terbaik.",
      buttonName: "Jelajahi Produk",
      buttonLink: "/shop",
      imageDataUrl: "",
      displayOn: "Desktop & Mobile",
      status: "ready",
    },
    featuredCategories: {
      enabled: true,
      title: "Featured Categories",
      subtitle: "",
      description: "Choose your favorite products from these featured categories.",
      source: "Newest",
      productsLimit: 12,
      buttonName: "View all categories",
      buttonLink: "/categories",
      displayStyle: "Grid",
      status: "ready",
    },
    popularProducts: {
      enabled: true,
      title: "Popular Products",
      subtitle: "",
      description:
        "See all our popular products in this week. You can choose your daily needs products from this list and get some special offer with free shipping.",
      source: "Best Selling",
      productsLimit: 18,
      filterBy: "All Categories",
      sortBy: "Best Selling",
      buttonName: "View all",
      buttonLink: "/shop",
      status: "ready",
    },
    quickDelivery: {
      enabled: true,
      subTitle: "Digital & Innovation Products",
      title: "Shop Online with Ease",
      description:
        "Instant access to curated student digital creations, learning media, and research tools.",
      buttonName: "Start Shopping",
      buttonLink: "/shop",
      imageDataUrl: "",
      displayOn: "Desktop & Mobile",
      status: "ready",
    },
    latestDiscountedProducts: {
      enabled: true,
      title: "Latest Discounted Products",
      description:
        "See Our latest discounted products below. Choose your daily needs from here and get a special discount with free shipping.",
      productsLimit: 18,
    },
    getYourDailyNeeds: {
      enabled: true,
      title: "Get Your Daily Needs From Our KachaBazar Store",
      description:
        "There are many products you will find in our shop, Choose your daily necessary product from our KachaBazar shop and get some special offers.",
      imageLeftDataUrl: "",
      imageRightDataUrl: "",
      button1: {
        imageDataUrl: "",
        link: "https://www.apple.com/app-store/",
      },
      button2: {
        imageDataUrl: "",
        link: "https://play.google.com/store/games",
      },
    },
    featurePromoSection: {
      enabled: true,
      eyebrow: "VISION-MISSION COMMITMENTS",
      title: "Built for meaningful digital learning impact",
      description: "A practical snapshot of TP Preneurs' vision and mission: create, improve, grow, and make learning easier to access.",
      imageDataUrl: "",
      item1Title: "Ruang Kolaborasi Cipta Karya",
      item1Text: "Wadah mahasiswa mewujudkan ide kreatif menjadi produk edukasi nyata.",
      item2Title: "Mengutamakan Kualitas Edukasi",
      item2Text: "Menjamin efektivitas belajar dengan pemanfaatan teknologi tepat sasaran.",
      item3Title: "Membangun Jiwa Edupreneurship",
      item3Text: "Membimbing mahasiswa mengelola dan memasarkan karya secara profesional.",
      item4Title: "Menghadirkan Solusi Belajar",
      item4Text: "Media belajar interaktif menjawab tantangan pendidikan masa kini.",
      freeShippingText: "Free Shipping From €500.00",
      supportText: "Support 24/7 At Anytime",
      securePaymentText: "Secure Payment Totally Safe",
      latestOfferText: "Latest Offer Upto 20% Off",
    },
    footer: {
      block1: {
        enabled: true,
        title: "Company",
        links: [
          { label: "About Us", href: "/about-us" },
          { label: "Contact Us", href: "/contact-us" },
          { label: "Products", href: "/shop" },
          { label: "Offers", href: "/offers" },
        ],
      },
      block2: {
        enabled: true,
        title: "Categories",
        links: [
          { label: "Electronics", href: "/search?category=electronics" },
          { label: "Fashion", href: "/search?category=fashion" },
          { label: "Books", href: "/search?category=books" },
          { label: "Office", href: "/search?category=office" },
        ],
      },
      block3: {
        enabled: true,
        title: "My Account",
        links: [
          { label: "Overview", href: "/user/overview" },
          { label: "My Orders", href: "/user/my-orders" },
          { label: "Wishlist", href: "/wishlist" },
          { label: "Update Profile", href: "/user/update-profile" },
        ],
      },
      block4: {
        enabled: true,
        footerLogoDataUrl: "",
        address: "Jl. Tamalate No.1, Bonto Makkio, Kec. Rappocini, Kota Makassar, Sulawesi Selatan 90222",
        phone: "+62 821-8866-824",
        email: "tppreneurs@gmail.com",
      },
      socialLinks: {
        enabled: true,
        facebook: "https://www.facebook.com/",
        twitter: "https://twitter.com/",
        instagram: "https://www.instagram.com/",
        youtube: "https://www.youtube.com/",
        whatsapp: "https://wa.me/628218866824",
      },
      paymentMethod: {
        enabled: true,
        imageDataUrl: "",
      },
      bottomContact: {
        enabled: true,
        contactNumber: "+62 821-8866-824",
      },
      newsletter: {
        enabled: true,
        title: "Berlangganan Newsletter & Info Inovasi",
        subtitle: "Dapatkan update katalog karya inovatif mahasiswa dan penawaran spesial.",
        productStatTitle: "Karya Inovatif Mahasiswa & Edupreneur",
        productStatSubtitle: "Katalog Produk Asli & Terverifikasi",
        buttonText: "Berlangganan",
      },
    },
    menuEditor: {
      labels: {
        categories: "Categories",
        aboutUs: "About Us",
        contactUs: "Contact Us",
        offers: "Offers",
        faq: "FAQ",
        privacyPolicy: "Privacy Policy",
        termsAndConditions: "Terms & Conditions",
        pages: "Pages",
        myAccount: "My Account",
        login: "Login",
        logout: "Logout",
        checkout: "Checkout",
      },
      enabled: {
        showCategories: true,
        showAboutUs: true,
        showContactUs: true,
        showOffers: true,
        showFaq: true,
        showPrivacyPolicy: true,
        showTermsAndConditions: true,
      },
    },
  },
  productSlugPage: {
    rightBox: {
      enabled: true,
      descriptions: [
        "Free shipping applies to all orders over shipping €100",
        "Home Delivery within 1 Hour",
        "Cash on Delivery Available",
        "7 Days returns money back guarantee",
        "Warranty not available for this item",
        "Guaranteed 100% organic from natural products.",
        "Delivery from our pick point Boho One, Bridge Street West, Middlesbrough, North Yorkshire, TS2 1AE.",
      ],
    },
  },
  aboutUs: {
    pageHeader: {
      enabled: true,
      backgroundImageDataUrl: "",
      pageTitle: "About TP Preneurs",
    },
    topContentLeft: {
      enabled: true,
      topTitle: "Turning learning challenges into EdTech opportunities",
      topDescription:
        "Behind TP Preneur is a team driven by a shared passion: transforming challenges into valuable business opportunities. We come from diverse backgrounds and expertise, yet unite to create impactful work, build an inclusive entrepreneurial ecosystem, and inspire one another to keep growing.",
      boxOne: {
        title: "Pedagogically Sound",
        subtitle: "Learning-first design",
        description:
          "Every product, media, and service is developed on learning theory, curriculum alignment, and instructional design.",
      },
      boxTwo: {
        title: "Young EdTech Builders",
        subtitle: "Student-crafted innovation",
        description:
          "A collaborative innovation developed by Educational Technology faculty and students, equipped with an understanding of e-learning trends, the latest curriculum, and digital media integration.",
      },
      boxThree: {
        title: "Innovation to Industry",
        subtitle: "Adaptive solutions",
        description:
          "Flexible multimedia, LMS, and digital teaching materials that connect campus work with the EdTech industry.",
      },
    },
    topContentRight: {
      enabled: true,
      imageDataUrl: "",
    },
    contentSection: {
      enabled: true,
      firstParagraph:
        "Our Vision is to become a center of innovation and entrepreneurship for Educational Technology students, producing high-quality, practical, and competitive digital learning media solutions for the community.",
      secondParagraph:
        "Our mission focuses on collaborative creation, educational quality, edupreneurial growth, and accessible interactive learning solutions for contemporary education.",
      contentImageDataUrl: "",
    },
    ourTeam: {
      enabled: true,
      title: "Mission in Action",
      description:
        "Four operating commitments that keep TP Preneurs relevant, useful, and ready to grow.",
      members: [
        {
          imageDataUrl: "",
          title: "Collaborative Creation Space",
          subTitle:
            "Providing a platform for students to develop creative ideas into tangible educational products.",
        },
        {
          imageDataUrl: "",
          title: "Educational Quality First",
          subTitle:
            "Ensuring every product prioritizes learning effectiveness and targeted technology use.",
        },
        {
          imageDataUrl: "",
          title: "Edupreneurial Spirit",
          subTitle: "Helping students manage, package, and market their work professionally.",
        },
        {
          imageDataUrl: "",
          title: "Learning Solutions",
          subTitle:
            "Providing accessible interactive media that answers contemporary education challenges.",
        },
        { imageDataUrl: "", title: "", subTitle: "" },
        { imageDataUrl: "", title: "", subTitle: "" },
      ],
    },
  },
  privacyPolicy: {
    enabled: true,
    pageHeaderBackgroundDataUrl: "",
    pageTitle: "Privacy Policy",
    pageTextHtml: DEFAULT_PRIVACY_POLICY_HTML,
  },
  termsAndConditions: {
    enabled: true,
    pageHeaderBackgroundDataUrl: "",
    pageTitle: "Terms & Conditions",
    pageTextHtml: DEFAULT_TERMS_AND_CONDITIONS_HTML,
  },
  refundPolicy: {
    enabled: true,
    pageHeaderBackgroundDataUrl: "",
    pageTitle: "Refund Policy",
    pageTextHtml: DEFAULT_REFUND_POLICY_HTML,
  },
  faqs: {
    pageHeader: {
      enabled: true,
      backgroundImageDataUrl: "",
      pageTitle: "Frequently Asked Questions",
    },
    leftColumn: {
      enabled: true,
      leftImageDataUrl: "",
    },
    content: {
      enabled: true,
      items: DEFAULT_FAQS_ITEMS,
    },
  },
  offers: {
    pageHeader: {
      enabled: true,
      eyebrow: "FLASH SALE & SPECIAL OFFERS",
      pageTitle: "Flash Sale",
      description: "Enjoy limited-time deals on creative products and student innovation works.",
      backgroundImageDataUrl: "",
      backgroundImageCleared: false,
    },
    superDiscount: {
      enabled: true,
      activeCouponCode: "ALL",
    },
    dealsSection: {
      enabled: true,
      title: "Flash Sale Products",
      description: "Curated student innovation works and edupreneur products with limited-time discounts.",
    },
    flashSale: {
      enabled: true,
      startsAt: "",
      endsAt: "",
      showCountdown: true,
      selectionMode: "auto_discounted",
      productIds: [] as number[],
      maxProducts: 12,
    },
  },
  contactUs: {
    pageHeader: {
      enabled: true,
      backgroundImageDataUrl: "",
      pageTitle: "Contact Us",
    },
    emailBox: {
      enabled: true,
      title: "Official Email",
      email: "tppreneurs@gmail.com",
      text: "Fast response within 24 business hours",
    },
    callBox: {
      enabled: true,
      title: "Phone & WhatsApp",
      phone: "+62 821-8866-824",
      text: "Mon–Fri, 09:00–17:00 WITA",
    },
    addressBox: {
      enabled: true,
      title: "Office Address",
      address: "Jl. Tamalate No.1, Bonto Makkio, Kec. Rappocini, Kota Makassar, Sulawesi Selatan 90222",
    },
    middleLeftColumn: {
      enabled: true,
      imageDataUrl: "",
    },
    contactForm: {
      enabled: true,
      title: "Send Us a Message",
      description: "Need help with orders, returns, or partnerships? Send us a message and our team will respond promptly.",
    },
  },
  checkout: {
    personalDetails: {
      sectionTitle: "Personal Details",
      sectionHint: "Enter your contact details.",
      firstNameLabel: "First Name",
      lastNameLabel: "Last Name",
      emailLabel: "Email Address",
      phoneLabel: "Phone Number",
      firstNamePlaceholder: "First Name",
      lastNamePlaceholder: "Last Name",
      emailPlaceholder: "Email Address",
      phonePlaceholder: "Phone Number",
    },
    shippingDetails: {
      sectionTitle: "Shipping Details",
      sectionHint: "Confirm the delivery destination.",
      provinceLabel: "Province",
      cityLabel: "City/Regency",
      districtLabel: "Subdistrict",
      postalCodeLabel: "Postal Code",
      streetNameLabel: "Street Name",
      houseNumberLabel: "House Number",
      buildingLabel: "Building",
      otherDetailsLabel: "Other Details",
      provincePlaceholder: "Select Province",
      cityPlaceholder: "Select City/Regency",
      districtPlaceholder: "Select Subdistrict",
      postalCodePlaceholder: "Postal Code",
      streetNamePlaceholder: "Street Name",
      houseNumberPlaceholder: "House Number",
      buildingPlaceholder: "Building",
      otherDetailsPlaceholder: "Block / Unit / Reference",
      defaultShippingToggleLabel: "Use Default Shipping Address",
      defaultShippingToggleEnabledLabel: "Yes",
      defaultShippingToggleDisabledLabel: "No",
      defaultShippingLoadingLabel: "Loading your default shipping address...",
      paymentMethodLabel: "Payment Method",
      paymentMethodPlaceholder: "Select a preferred payment option.",
    },
    buttons: {
      continueButtonLabel: "Back to Cart",
      confirmButtonLabel: "Place an Order",
      processingButtonLabel: "Processing...",
    },
    cartItemSection: {
      sectionTitle: "Checkout Summary",
      orderSummaryLabel: "Order Summary",
      sectionDescription:
        "Review items, coupon impact, and the final amount before you submit.",
      estimatedTotalLabel: "Estimated Total",
      itemCountSuffix: "Items",
      applyButtonLabel: "Apply",
      applyingButtonLabel: "Applying...",
      couponCodeLabel: "Coupon Code",
      couponCodePlaceholder: "Coupon Code",
      couponHelperText:
        "Use this single field for either a platform coupon or the linked store coupon.",
      itemPriceLabel: "Item Price",
      subTotalLabel: "Subtotal",
      shippingLabel: "Shipping",
      discountLabel: "Discount",
      taxLabel: "Tax",
      totalCostLabel: "TOTAL COST",
      postSubmitNotice:
        "After placing the order, you will be redirected to the payment page with a trackable order reference.",
      confirmationHelperText:
        "By placing this order, you confirm the contact and shipping details above.",
      summaryReadyHint: "Discounts and store settings are reflected live in this summary.",
      submitNextLabel: "Submit Next",
      previewFirstLabel: "Preview First",
    },
  },
  shoppingCart: {
    pageHeader: {
      enabled: true,
      eyebrow: "KERANJANG ANDA",
      pageTitle: "Keranjang Belanja",
      description: "Tinjau produk pilihan Anda dan lanjutkan ke pembayaran.",
      headerImageDataUrl: "",
    },
    orderSummary: {
      enabled: true,
      orderSummaryTitle: "Ringkasan Pesanan",
      checkoutButtonText: "Lanjut ke Pembayaran",
      continueShoppingText: "Lanjut Belanja",
      emptyCartTitle: "Keranjang Belanja Kosong",
      emptyCartDescription: "Temukan karya inovasi dan produk edupreneur kampus pilihan Anda.",
      emptyCartButtonText: "Mulai Belanja",
      trustBadgeText: "Transaksi Aman & Terverifikasi",
    },
  },
  categories: {
    hero: {
      enabled: true,
      eyebrow: "JELAJAHI KATALOG",
      title: "Kategori Produk",
      subtitle: "Temukan ragam karya inovasi, produk edupreneur, dan solusi kreatif kampus.",
      searchPlaceholder: "Cari produk, kategori, atau toko...",
      chip1: "Kategori Terverifikasi",
      chip2: "Penjual Terpercaya",
      chip3: "Akses Cepat",
      primaryButtonLabel: "Semua Kategori",
      primaryButtonLink: "/shop",
      secondaryButtonLabel: "Penawaran Terbaik",
      secondaryButtonLink: "/offers",
      heroImageDataUrl: "",
    },
    sections: {
      shopByCategoryTitle: "Pilihan Berdasarkan Kategori",
      shopByCategorySubtitle: "Pilihan produk berdasarkan rumpun karya dan inovasi kampus.",
      featuredCollectionsTitle: "Koleksi Unggulan",
      featuredCollectionsSubtitle: "Pilihan kurasi produk untuk momen dan kebutuhan terbaik Anda.",
      topStoresTitle: "Toko & Penjual Terverifikasi",
      topStoresSubtitle: "Daftar toko edupreneur kampus dengan reputasi dan produk terpercaya.",
    },
  },
  dashboardSetting: {
    dashboard: {
      sectionTitle: "Dashboard",
      invoiceMessageFirstPartLabel: "Invoice Message First Part",
      invoiceMessageFirstPartValue: "Thank You",
      invoiceMessageLastPartLabel: "Invoice Message Last Part",
      invoiceMessageLastPartValue: "Your order have been received !",
      printButtonLabel: "Print Button",
      printButtonValue: "Print Invoice",
      downloadButtonLabel: "Download Button",
      downloadButtonValue: "Download Invoice",
      dashboardLabel: "Dashboard",
      totalOrdersLabel: "Total Orders",
      pendingOrderLabel: "Pending Order",
      pendingOrderValue: "Pending Orders",
      processingOrderLabel: "Processing Order",
      processingOrderValue: "Processing Order",
      completeOrderLabel: "Complete Order",
      completeOrderValue: "Complete Orders",
      recentOrderLabel: "Recent Order",
      recentOrderValue: "Recent Orders",
      myOrderLabel: "My Order",
      myOrderValue: "My Orders",
    },
    updateProfile: {
      sectionTitleLabel: "Update Profile",
      sectionTitleValue: "Update Profile",
      fullNameLabel: "Full Name",
      addressLabel: "Address",
      phoneMobileLabel: "Phone/Mobile",
      emailAddressLabel: "Email Address",
      updateButtonLabel: "Update Button",
      updateButtonValue: "Update Profile",
      currentPasswordLabel: "Current Password",
      newPasswordLabel: "New Password",
      changePasswordLabel: "Change Password",
    },
  },
  seoSettings: {
    faviconDataUrl: "",
    metaTitle: "",
    metaDescription: "",
    metaUrl: "",
    metaKeywords: "",
    metaImageDataUrl: "",
  },
  shop: {
    header: {
      enabled: true,
      eyebrow: "CAMPUS EDUPRENEUR CATALOG",
      title: "Products & Innovation Catalog,",
      titleAccent: "Campus Edupreneur",
      description: "Discover digital learning media, books, and creative student products.",
      searchPlaceholder: "Search digital products, innovation works & books...",
      popularSearches: "",
      imageDataUrl: "",
    },
  },
};

const isPlainObject = (value: unknown): value is Record<string, any> =>
  !!value && typeof value === "object" && !Array.isArray(value);

const normalizeLang = (value: unknown) => {
  const normalized = String(value || "en")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "");
  return normalized || "en";
};

const normalizeStoreSlug = (value: unknown) =>
  String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "");

export const cloneStoreCustomizationDefaults = (lang?: string) => {
  const cloned = JSON.parse(JSON.stringify(DEFAULT_CUSTOMIZATION));
  const isId = String(lang || "").toLowerCase().startsWith("id");
  if (isId) {
    if (cloned.privacyPolicy) {
      cloned.privacyPolicy.pageTitle = "Kebijakan Privasi";
      cloned.privacyPolicy.pageTextHtml = DEFAULT_PRIVACY_POLICY_HTML_ID;
    }
    if (cloned.termsAndConditions) {
      cloned.termsAndConditions.pageTitle = "Syarat & Ketentuan";
      cloned.termsAndConditions.pageTextHtml = DEFAULT_TERMS_AND_CONDITIONS_HTML_ID;
    }
    if (cloned.refundPolicy) {
      cloned.refundPolicy.pageTitle = "Kebijakan Refund";
      cloned.refundPolicy.pageTextHtml = DEFAULT_REFUND_POLICY_HTML_ID;
    }
    if (cloned.faqs) {
      if (cloned.faqs.pageHeader) {
        cloned.faqs.pageHeader.pageTitle = "Tanya Jawab (FAQ)";
      }
      if (cloned.faqs.content) {
        cloned.faqs.content.items = JSON.parse(JSON.stringify(DEFAULT_FAQS_ITEMS_ID));
      }
    }
    if (cloned.contactUs) {
      if (cloned.contactUs.pageHeader) {
        cloned.contactUs.pageHeader.pageTitle = "Hubungi Kami";
      }
      if (cloned.contactUs.emailBox) {
        cloned.contactUs.emailBox.title = "Email Resmi";
        cloned.contactUs.emailBox.text = "Respon cepat maks. 1×24 jam kerja";
      }
      if (cloned.contactUs.callBox) {
        cloned.contactUs.callBox.title = "Telepon & WhatsApp";
        cloned.contactUs.callBox.text = "Senin–Jumat, 09.00–17.00 WITA";
      }
      if (cloned.contactUs.addressBox) {
        cloned.contactUs.addressBox.title = "Alamat Operasional";
      }
      if (cloned.contactUs.contactForm) {
        cloned.contactUs.contactForm.title = "Kirim Pesan Langsung";
        cloned.contactUs.contactForm.description =
          "Butuh bantuan pesanan, retur, atau kerja sama? Kirimkan pesan Anda melalui formulir ini.";
      }
    }
    if (cloned.shop?.header) {
      cloned.shop.header.eyebrow = "KATALOG EDUPRENEUR KAMPUS";
      cloned.shop.header.title = "Katalog Produk & Karya Inovasi,";
      cloned.shop.header.titleAccent = "Edupreneur Kampus";
      cloned.shop.header.description = "Temukan media belajar digital, buku, dan produk kreatif unggulan mahasiswa.";
      cloned.shop.header.searchPlaceholder = "Cari produk, kategori, atau karya mahasiswa...";
    }
  }
  return cloned;
};

export const mergeStoreCustomizationDeep = (base: any, source: any): any => {
  if (!isPlainObject(base)) return source;
  const output: Record<string, any> = { ...base };
  if (!isPlainObject(source)) return output;

  for (const [key, sourceValue] of Object.entries(source)) {
    const baseValue = output[key];
    if (isPlainObject(baseValue) && isPlainObject(sourceValue)) {
      output[key] = mergeStoreCustomizationDeep(baseValue, sourceValue);
    } else {
      output[key] = sourceValue;
    }
  }

  return output;
};

const toText = (value: unknown, fallback = "") => {
  const normalized = String(value ?? "").trim();
  return normalized || fallback;
};

const firstText = (...values: unknown[]) => {
  for (const value of values) {
    const normalized = String(value ?? "").trim();
    if (normalized) return normalized;
  }
  return "";
};

const hasOwnValue = (source: Record<string, unknown>, key: string) =>
  source && Object.prototype.hasOwnProperty.call(source, key);

const toExplicitTextField = (
  source: Record<string, unknown>,
  key: string,
  fallback = ""
) => {
  if (hasOwnValue(source, key)) return String(source?.[key] ?? "").trim();
  return toText(source?.[key], fallback);
};

const toSliderText = (value: unknown, fallback = "", preserveEmpty = false) => {
  if (preserveEmpty && value != null) return String(value).trim();
  return toText(value, fallback);
};

export const normalizeStoreCustomizationRichAboutPayload = (raw: unknown) => {
  const source = isPlainObject(raw) ? raw : {};
  const title = toText(
    source.title ?? source.heading ?? source.label,
    ""
  );
  const body = toText(
    source.body ?? source.content ?? source.text ?? source.description,
    ""
  );

  return {
    title,
    body,
    hasContent: Boolean(title || body),
  };
};

export const WHATSAPP_LINK_ERROR_MESSAGE =
  "Invalid WhatsApp link. Use https://wa.me/... or https://api.whatsapp.com/...";

export const isSafeWhatsAppLink = (value: unknown) => {
  const normalized = toText(value);
  if (!normalized) return true;
  const lowered = normalized.toLowerCase();
  return (
    lowered.startsWith("https://wa.me/") ||
    lowered.startsWith("https://api.whatsapp.com/send")
  );
};

const toBool = (value: unknown, fallback = false) => {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value !== 0;
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    if (["true", "1", "yes", "on"].includes(normalized)) return true;
    if (["false", "0", "no", "off"].includes(normalized)) return false;
  }
  return fallback;
};

const normalizeMainSliderImageFocus = (value: unknown, fallback = "right") => {
  const normalized = toText(value, fallback).toLowerCase();
  if (normalized === "left" || normalized === "center" || normalized === "right") {
    return normalized;
  }
  return fallback;
};

const normalizeMainSliderAutoplayDelaySeconds = (
  value: unknown,
  fallback = 5
) => {
  const parsed = Number.parseInt(String(value ?? ""), 10);
  if ([3, 5, 8, 10, 15].includes(parsed)) {
    return parsed;
  }
  return [3, 5, 8, 10, 15].includes(fallback) ? fallback : 5;
};

const toPositiveInt = (value: unknown, fallback: number) => {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  const rounded = Math.round(parsed);
  return rounded > 0 ? rounded : fallback;
};

const normalizeCouponCodes = (value: unknown, fallback: string[] = []) => {
  if (value === undefined || value === null) {
    return [...fallback];
  }
  const rawItems = Array.isArray(value)
    ? value
    : typeof value === "string"
      ? value.split(",")
      : [];
  const normalized = rawItems
    .map((item) => String(item ?? "").trim().toUpperCase())
    .filter(Boolean);
  return [...new Set(normalized)];
};

const normalizeFooterLinks = (
  value: unknown,
  fallback: Array<{ label: string; href: string }>
) => {
  if (!Array.isArray(value)) {
    return fallback.map((item) => ({ ...item }));
  }
  return value
    .slice(0, 12)
    .map((rawItem) => {
      const sourceItem = isPlainObject(rawItem) ? rawItem : {};
      return {
        label: toText(sourceItem.label, ""),
        href: toText(sourceItem.href, ""),
      };
    })
    .filter((item) => Boolean(item.label || item.href));
};

const PRODUCT_SLUG_DESCRIPTION_KEYS = [
  "descriptionOne",
  "descriptionTwo",
  "descriptionThree",
  "descriptionFour",
  "descriptionFive",
  "descriptionSix",
  "descriptionSeven",
] as const;

const normalizeRightBoxDescriptions = (
  value: unknown,
  fallback: string[],
  legacySource: Record<string, unknown> = {}
) => {
  const rawArray = Array.isArray(value) ? value : [];
  return fallback.map((fallbackValue, index) => {
    const fromArray =
      index < rawArray.length ? toText(rawArray[index], "") : "";
    const legacyKey = PRODUCT_SLUG_DESCRIPTION_KEYS[index];
    const fromLegacy = toText(legacySource[legacyKey], "");
    return toText(fromArray || fromLegacy, fallbackValue);
  });
};

const normalizeHome = (root: Record<string, any>) => {
  const defaults = cloneStoreCustomizationDefaults().home;
  const homeCandidate = isPlainObject(root.home) ? root.home : {};
  const legacyHomeCandidate = isPlainObject(root.homePage) ? root.homePage : {};

  const headerSource = isPlainObject(homeCandidate.header)
    ? homeCandidate.header
    : isPlainObject(legacyHomeCandidate.headerContacts)
      ? legacyHomeCandidate.headerContacts
      : {};

  const menuSource = isPlainObject(homeCandidate.menuEditor)
    ? homeCandidate.menuEditor
    : isPlainObject(legacyHomeCandidate.menuEditor)
      ? legacyHomeCandidate.menuEditor
      : {};

  const labelsSource = isPlainObject(menuSource.labels) ? menuSource.labels : {};
  const enabledSource = isPlainObject(menuSource.enabled)
    ? menuSource.enabled
    : isPlainObject(menuSource.visibility)
      ? menuSource.visibility
      : {};

  const labels = mergeStoreCustomizationDeep(defaults.menuEditor.labels, labelsSource);
  const enabledDefaults = defaults.menuEditor.enabled;
  const mainSliderDefaults = defaults.mainSlider;
  const sliderFallbacks = mainSliderDefaults.sliders as Array<{
    imageDataUrl: string;
    title: string;
    description: string;
    buttonName: string;
    buttonLink: string;
    imageFocus: string;
  }>;

  const mainSliderSource = isPlainObject(homeCandidate.mainSlider)
    ? homeCandidate.mainSlider
    : isPlainObject(legacyHomeCandidate.mainSlider)
      ? legacyHomeCandidate.mainSlider
      : {};
  const sliderArray = Array.isArray(mainSliderSource.sliders)
    ? mainSliderSource.sliders
    : [];

  const sliders = sliderFallbacks.map((fallback, index: number) => {
    const order = index + 1;
    const nested = isPlainObject(sliderArray[index]) ? sliderArray[index] : {};
    const legacyNested = isPlainObject(mainSliderSource[`slider${order}`])
      ? mainSliderSource[`slider${order}`]
      : {};
    const hasExplicitSlide =
      Object.keys(nested).length > 0 ||
      Object.keys(legacyNested).length > 0 ||
      hasOwnValue(mainSliderSource, `slider${order}ImageDataUrl`) ||
      hasOwnValue(mainSliderSource, `slider${order}Image`) ||
      hasOwnValue(mainSliderSource, `slider${order}Title`) ||
      hasOwnValue(mainSliderSource, `slider${order}Description`) ||
      hasOwnValue(mainSliderSource, `slider${order}ButtonName`) ||
      hasOwnValue(mainSliderSource, `slider${order}ButtonLink`);
    const titleFallback = hasExplicitSlide ? "" : fallback.title;
    const descriptionFallback = hasExplicitSlide ? "" : fallback.description;
    const buttonFallback = hasExplicitSlide ? "" : fallback.buttonName;
    const linkFallback = hasExplicitSlide ? "" : fallback.buttonLink;

    return {
      imageDataUrl: toText(
        nested.imageDataUrl ??
          nested.image ??
          legacyNested.imageDataUrl ??
          legacyNested.image ??
          mainSliderSource[`slider${order}ImageDataUrl`] ??
          mainSliderSource[`slider${order}Image`] ??
          "",
        fallback.imageDataUrl
      ),
      title: toSliderText(
        nested.title ??
          legacyNested.title ??
          mainSliderSource[`slider${order}Title`] ??
          "",
        titleFallback,
        hasExplicitSlide
      ),
      description: toSliderText(
        nested.description ??
          legacyNested.description ??
          mainSliderSource[`slider${order}Description`] ??
          "",
        descriptionFallback,
        hasExplicitSlide
      ),
      buttonName: toSliderText(
        nested.buttonName ??
          legacyNested.buttonName ??
          mainSliderSource[`slider${order}ButtonName`] ??
          "",
        buttonFallback,
        hasExplicitSlide
      ),
      buttonLink: toSliderText(
        nested.buttonLink ??
          legacyNested.buttonLink ??
          mainSliderSource[`slider${order}ButtonLink`] ??
          "",
        linkFallback,
        hasExplicitSlide
      ),
      imageFocus: normalizeMainSliderImageFocus(
        nested.imageFocus ??
          legacyNested.imageFocus ??
          mainSliderSource[`slider${order}ImageFocus`],
        fallback.imageFocus
      ),
    };
  });

  const optionsSource = isPlainObject(mainSliderSource.options)
    ? mainSliderSource.options
    : {};
  const showArrows = toBool(
    optionsSource.showArrows ??
      mainSliderSource.showArrows ??
      mainSliderSource.leftAndRightArrows,
    mainSliderDefaults.options.showArrows
  );
  const showDots = toBool(
    optionsSource.showDots ??
      mainSliderSource.showDots ??
      mainSliderSource.bottomDots,
    mainSliderDefaults.options.showDots
  );
  const showBoth = toBool(
    optionsSource.showBoth ?? mainSliderSource.showBoth ?? mainSliderSource.both,
    showArrows && showDots
  );
  const autoplayEnabled = toBool(
    optionsSource.autoplayEnabled ??
      optionsSource.autoPlay ??
      mainSliderSource.autoplayEnabled ??
      mainSliderSource.autoPlay,
    mainSliderDefaults.options.autoplayEnabled
  );
  const autoplayDelaySeconds = normalizeMainSliderAutoplayDelaySeconds(
    optionsSource.autoplayDelaySeconds ??
      optionsSource.autoPlayDelaySeconds ??
      mainSliderSource.autoplayDelaySeconds ??
      mainSliderSource.autoPlayDelaySeconds ??
      mainSliderSource.slideDurationSeconds,
    mainSliderDefaults.options.autoplayDelaySeconds
  );
  const normalizedMainSliderOptions = showBoth
    ? {
        showArrows: true,
        showDots: true,
        showBoth: true,
        autoplayEnabled,
        autoplayDelaySeconds,
      }
    : {
        showArrows,
        showDots,
        showBoth: false,
        autoplayEnabled,
        autoplayDelaySeconds,
      };

  const discountCouponBoxSource = isPlainObject(homeCandidate.discountCouponBox)
    ? homeCandidate.discountCouponBox
    : {};
  const promotionBannerSource = isPlainObject(homeCandidate.promotionBanner)
    ? homeCandidate.promotionBanner
    : {};
  const featuredCategoriesSource = isPlainObject(homeCandidate.featuredCategories)
    ? homeCandidate.featuredCategories
    : {};
  const popularProductsSource = isPlainObject(homeCandidate.popularProducts)
    ? homeCandidate.popularProducts
    : {};
  const quickDeliverySource = isPlainObject(homeCandidate.quickDelivery)
    ? homeCandidate.quickDelivery
    : {};
  const latestDiscountedProductsSource = isPlainObject(
    homeCandidate.latestDiscountedProducts
  )
    ? homeCandidate.latestDiscountedProducts
    : {};
  const getYourDailyNeedsSource = isPlainObject(homeCandidate.getYourDailyNeeds)
    ? homeCandidate.getYourDailyNeeds
    : {};
  const featurePromoSectionSource = isPlainObject(homeCandidate.featurePromoSection)
    ? homeCandidate.featurePromoSection
    : {};
  const footerSource = isPlainObject(homeCandidate.footer) ? homeCandidate.footer : {};
  const getYourDailyNeedsButton1Source = isPlainObject(getYourDailyNeedsSource.button1)
    ? getYourDailyNeedsSource.button1
    : {};
  const getYourDailyNeedsButton2Source = isPlainObject(getYourDailyNeedsSource.button2)
    ? getYourDailyNeedsSource.button2
    : {};
  const footerBlock1Source = isPlainObject(footerSource.block1) ? footerSource.block1 : {};
  const footerBlock2Source = isPlainObject(footerSource.block2) ? footerSource.block2 : {};
  const footerBlock3Source = isPlainObject(footerSource.block3) ? footerSource.block3 : {};
  const footerBlock4Source = isPlainObject(footerSource.block4) ? footerSource.block4 : {};
  const footerSocialLinksSource = isPlainObject(footerSource.socialLinks)
    ? footerSource.socialLinks
    : {};
  const footerPaymentMethodSource = isPlainObject(footerSource.paymentMethod)
    ? footerSource.paymentMethod
    : {};
  const footerBottomContactSource = isPlainObject(footerSource.bottomContact)
    ? footerSource.bottomContact
    : {};
  const footerNewsletterSource = isPlainObject(footerSource.newsletter)
    ? footerSource.newsletter
    : isPlainObject(homeCandidate.newsletter)
      ? homeCandidate.newsletter
      : {};

  const enabled = {
    showCategories: toBool(enabledSource.showCategories, enabledDefaults.showCategories),
    showAboutUs: toBool(enabledSource.showAboutUs, enabledDefaults.showAboutUs),
    showContactUs: toBool(enabledSource.showContactUs, enabledDefaults.showContactUs),
    showOffers: toBool(enabledSource.showOffers, enabledDefaults.showOffers),
    showFaq: toBool(enabledSource.showFaq, enabledDefaults.showFaq),
    showPrivacyPolicy: toBool(
      enabledSource.showPrivacyPolicy,
      enabledDefaults.showPrivacyPolicy
    ),
    showTermsAndConditions: toBool(
      enabledSource.showTermsAndConditions,
      enabledDefaults.showTermsAndConditions
    ),
  };

  return {
    ...mergeStoreCustomizationDeep(defaults, homeCandidate),
    header: {
      ...defaults.header,
      headerText: toText(headerSource.headerText, defaults.header.headerText),
      phoneNumber: toText(headerSource.phoneNumber, defaults.header.phoneNumber),
      whatsAppLink: toText(headerSource.whatsAppLink, defaults.header.whatsAppLink),
      headerLogoUrl: toText(
        headerSource.headerLogoUrl ?? headerSource.logoDataUrl,
        defaults.header.headerLogoUrl
      ),
      logoDataUrl: toText(
        headerSource.logoDataUrl ?? headerSource.headerLogoUrl,
        defaults.header.logoDataUrl
      ),
    },
    menuEditor: {
      ...defaults.menuEditor,
      labels,
      enabled,
    },
    mainSlider: {
      ...mainSliderDefaults,
      sliders,
      options: normalizedMainSliderOptions,
    },
    discountCouponBox: {
      ...defaults.discountCouponBox,
      enabled: toBool(
        discountCouponBoxSource.enabled,
        defaults.discountCouponBox.enabled
      ),
      title: toText(discountCouponBoxSource.title, defaults.discountCouponBox.title),
      activeCouponCodes: normalizeCouponCodes(
        discountCouponBoxSource.activeCouponCodes,
        defaults.discountCouponBox.activeCouponCodes
      ),
    },
    promotionBanner: {
      ...defaults.promotionBanner,
      enabled: toBool(
        promotionBannerSource.enabled,
        defaults.promotionBanner.enabled
      ),
      title: (() => {
        const val = toText(promotionBannerSource.title, defaults.promotionBanner.title);
        return val.toLowerCase() === "100% natural quality organic product"
          ? defaults.promotionBanner.title
          : val;
      })(),
      subtitle: toText(
        promotionBannerSource.subtitle,
        defaults.promotionBanner.subtitle
      ),
      description: (() => {
        const val = toText(
          promotionBannerSource.description,
          defaults.promotionBanner.description
        );
        return val.toLowerCase().includes("see our latest discounted products from here")
          ? defaults.promotionBanner.description
          : val;
      })(),
      buttonName: (() => {
        const val = toText(
          promotionBannerSource.buttonName,
          defaults.promotionBanner.buttonName
        );
        return val.toLowerCase() === "buy now" &&
          toText(promotionBannerSource.title).toLowerCase() === "100% natural quality organic product"
          ? defaults.promotionBanner.buttonName
          : val;
      })(),
      buttonLink: (() => {
        const val = toText(
          promotionBannerSource.buttonLink,
          defaults.promotionBanner.buttonLink
        );
        return val.toLowerCase() === "/search?category=breakfast"
          ? defaults.promotionBanner.buttonLink
          : val;
      })(),
      imageDataUrl: toText(promotionBannerSource.imageDataUrl, ""),
      displayOn: toText(
        promotionBannerSource.displayOn,
        defaults.promotionBanner.displayOn
      ),
      status: toText(promotionBannerSource.status, defaults.promotionBanner.status),
    },
    featuredCategories: {
      ...defaults.featuredCategories,
      enabled: toBool(
        featuredCategoriesSource.enabled,
        defaults.featuredCategories.enabled
      ),
      title: toText(featuredCategoriesSource.title, defaults.featuredCategories.title),
      subtitle: toText(
        featuredCategoriesSource.subtitle,
        defaults.featuredCategories.subtitle
      ),
      description: toText(
        featuredCategoriesSource.description,
        defaults.featuredCategories.description
      ),
      source: toText(
        featuredCategoriesSource.source,
        defaults.featuredCategories.source
      ),
      productsLimit: toPositiveInt(
        featuredCategoriesSource.productsLimit,
        defaults.featuredCategories.productsLimit
      ),
      buttonName: toText(
        featuredCategoriesSource.buttonName,
        defaults.featuredCategories.buttonName
      ),
      buttonLink: toText(
        featuredCategoriesSource.buttonLink,
        defaults.featuredCategories.buttonLink
      ),
      displayStyle: toText(
        featuredCategoriesSource.displayStyle,
        defaults.featuredCategories.displayStyle
      ),
      status: toText(
        featuredCategoriesSource.status,
        defaults.featuredCategories.status
      ),
    },
    popularProducts: {
      ...defaults.popularProducts,
      enabled: toBool(popularProductsSource.enabled, defaults.popularProducts.enabled),
      title: toText(popularProductsSource.title, defaults.popularProducts.title),
      subtitle: toText(
        popularProductsSource.subtitle,
        defaults.popularProducts.subtitle
      ),
      description: toText(
        popularProductsSource.description,
        defaults.popularProducts.description
      ),
      source: toText(popularProductsSource.source, defaults.popularProducts.source),
      productsLimit: toPositiveInt(
        popularProductsSource.productsLimit,
        defaults.popularProducts.productsLimit
      ),
      filterBy: toText(popularProductsSource.filterBy, defaults.popularProducts.filterBy),
      sortBy: toText(popularProductsSource.sortBy, defaults.popularProducts.sortBy),
      buttonName: toText(
        popularProductsSource.buttonName,
        defaults.popularProducts.buttonName
      ),
      buttonLink: toText(
        popularProductsSource.buttonLink,
        defaults.popularProducts.buttonLink
      ),
      status: toText(popularProductsSource.status, defaults.popularProducts.status),
    },
    quickDelivery: {
      ...defaults.quickDelivery,
      enabled: toBool(quickDeliverySource.enabled, defaults.quickDelivery.enabled),
      subTitle: (() => {
        const val = toText(quickDeliverySource.subTitle, defaults.quickDelivery.subTitle);
        return val.toLowerCase() === "organic products and food" ? defaults.quickDelivery.subTitle : val;
      })(),
      title: (() => {
        const val = toText(quickDeliverySource.title, defaults.quickDelivery.title);
        return val.toLowerCase() === "quick delivery to your home" ? defaults.quickDelivery.title : val;
      })(),
      description: (() => {
        const val = toText(
          quickDeliverySource.description,
          defaults.quickDelivery.description
        );
        return val.toLowerCase().includes("choose your daily necessary product from our kachabazar shop")
          ? defaults.quickDelivery.description
          : val;
      })(),
      buttonName: (() => {
        const val = toText(
          quickDeliverySource.buttonName,
          defaults.quickDelivery.buttonName
        );
        return val.toLowerCase() === "download app" ? defaults.quickDelivery.buttonName : val;
      })(),
      buttonLink: (() => {
        const val = toText(
          quickDeliverySource.buttonLink,
          defaults.quickDelivery.buttonLink
        );
        return val === "#" ? defaults.quickDelivery.buttonLink : val;
      })(),
      imageDataUrl: toText(quickDeliverySource.imageDataUrl, ""),
      displayOn: toText(quickDeliverySource.displayOn, "Desktop & Mobile"),
      status: toText(quickDeliverySource.status, defaults.quickDelivery.status || "ready"),
    },
    latestDiscountedProducts: {
      ...defaults.latestDiscountedProducts,
      enabled: toBool(
        latestDiscountedProductsSource.enabled,
        defaults.latestDiscountedProducts.enabled
      ),
      title: toText(
        latestDiscountedProductsSource.title,
        defaults.latestDiscountedProducts.title
      ),
      description: toText(
        latestDiscountedProductsSource.description,
        defaults.latestDiscountedProducts.description
      ),
      productsLimit: toPositiveInt(
        latestDiscountedProductsSource.productsLimit,
        defaults.latestDiscountedProducts.productsLimit
      ),
    },
    getYourDailyNeeds: {
      ...defaults.getYourDailyNeeds,
      enabled: toBool(
        getYourDailyNeedsSource.enabled,
        defaults.getYourDailyNeeds.enabled
      ),
      title: toText(getYourDailyNeedsSource.title, defaults.getYourDailyNeeds.title),
      description: toText(
        getYourDailyNeedsSource.description,
        defaults.getYourDailyNeeds.description
      ),
      imageLeftDataUrl: toText(getYourDailyNeedsSource.imageLeftDataUrl, ""),
      imageRightDataUrl: toText(getYourDailyNeedsSource.imageRightDataUrl, ""),
      button1: {
        ...defaults.getYourDailyNeeds.button1,
        imageDataUrl: toText(getYourDailyNeedsButton1Source.imageDataUrl, ""),
        link: toText(
          getYourDailyNeedsButton1Source.link,
          defaults.getYourDailyNeeds.button1.link
        ),
      },
      button2: {
        ...defaults.getYourDailyNeeds.button2,
        imageDataUrl: toText(getYourDailyNeedsButton2Source.imageDataUrl, ""),
        link: toText(
          getYourDailyNeedsButton2Source.link,
          defaults.getYourDailyNeeds.button2.link
        ),
      },
    },
    featurePromoSection: {
      ...defaults.featurePromoSection,
      enabled: toBool(
        featurePromoSectionSource.enabled,
        defaults.featurePromoSection.enabled
      ),
      eyebrow: toText(
        featurePromoSectionSource.eyebrow,
        defaults.featurePromoSection.eyebrow
      ),
      title: toText(
        featurePromoSectionSource.title,
        defaults.featurePromoSection.title
      ),
      description: toText(
        featurePromoSectionSource.description,
        defaults.featurePromoSection.description
      ),
      imageDataUrl: toText(featurePromoSectionSource.imageDataUrl, ""),
      item1Title: toText(
        featurePromoSectionSource.item1Title,
        defaults.featurePromoSection.item1Title
      ),
      item1Text: toText(
        featurePromoSectionSource.item1Text,
        defaults.featurePromoSection.item1Text
      ),
      item2Title: toText(
        featurePromoSectionSource.item2Title,
        defaults.featurePromoSection.item2Title
      ),
      item2Text: toText(
        featurePromoSectionSource.item2Text,
        defaults.featurePromoSection.item2Text
      ),
      item3Title: toText(
        featurePromoSectionSource.item3Title,
        defaults.featurePromoSection.item3Title
      ),
      item3Text: toText(
        featurePromoSectionSource.item3Text,
        defaults.featurePromoSection.item3Text
      ),
      item4Title: toText(
        featurePromoSectionSource.item4Title,
        defaults.featurePromoSection.item4Title
      ),
      item4Text: toText(
        featurePromoSectionSource.item4Text,
        defaults.featurePromoSection.item4Text
      ),
      freeShippingText: toText(
        featurePromoSectionSource.freeShippingText,
        defaults.featurePromoSection.freeShippingText
      ),
      supportText: toText(
        featurePromoSectionSource.supportText,
        defaults.featurePromoSection.supportText
      ),
      securePaymentText: toText(
        featurePromoSectionSource.securePaymentText,
        defaults.featurePromoSection.securePaymentText
      ),
      latestOfferText: toText(
        featurePromoSectionSource.latestOfferText,
        defaults.featurePromoSection.latestOfferText
      ),
    },
    footer: {
      ...defaults.footer,
      block1: {
        ...defaults.footer.block1,
        enabled: toBool(footerBlock1Source.enabled, defaults.footer.block1.enabled),
        title: toText(footerBlock1Source.title, defaults.footer.block1.title),
        links: normalizeFooterLinks(
          footerBlock1Source.links,
          defaults.footer.block1.links
        ),
      },
      block2: {
        ...defaults.footer.block2,
        enabled: toBool(footerBlock2Source.enabled, defaults.footer.block2.enabled),
        title: toText(footerBlock2Source.title, defaults.footer.block2.title),
        links: normalizeFooterLinks(
          footerBlock2Source.links,
          defaults.footer.block2.links
        ),
      },
      block3: {
        ...defaults.footer.block3,
        enabled: toBool(footerBlock3Source.enabled, defaults.footer.block3.enabled),
        title: toText(footerBlock3Source.title, defaults.footer.block3.title),
        links: normalizeFooterLinks(
          footerBlock3Source.links,
          defaults.footer.block3.links
        ),
      },
      block4: {
        ...defaults.footer.block4,
        enabled: toBool(footerBlock4Source.enabled, defaults.footer.block4.enabled),
        footerLogoDataUrl: toText(footerBlock4Source.footerLogoDataUrl, ""),
        address: toText(footerBlock4Source.address, defaults.footer.block4.address),
        phone: toText(footerBlock4Source.phone, defaults.footer.block4.phone),
        email: toText(footerBlock4Source.email, defaults.footer.block4.email),
      },
      socialLinks: {
        ...defaults.footer.socialLinks,
        enabled: toBool(
          footerSocialLinksSource.enabled,
          defaults.footer.socialLinks.enabled
        ),
        facebook: toExplicitTextField(
          footerSocialLinksSource,
          "facebook",
          defaults.footer.socialLinks.facebook
        ),
        twitter: toExplicitTextField(
          footerSocialLinksSource,
          "twitter",
          defaults.footer.socialLinks.twitter
        ),
        instagram: toExplicitTextField(
          footerSocialLinksSource,
          "instagram",
          defaults.footer.socialLinks.instagram
        ),
        youtube: toExplicitTextField(
          footerSocialLinksSource,
          "youtube",
          defaults.footer.socialLinks.youtube
        ),
        pinterest: toExplicitTextField(
          footerSocialLinksSource,
          "pinterest",
          ""
        ),
        linkedin: toExplicitTextField(
          footerSocialLinksSource,
          "linkedin",
          ""
        ),
        whatsapp: toExplicitTextField(
          footerSocialLinksSource,
          "whatsapp",
          defaults.footer.socialLinks.whatsapp
        ),
      },
      paymentMethod: {
        ...defaults.footer.paymentMethod,
        enabled: toBool(
          footerPaymentMethodSource.enabled,
          defaults.footer.paymentMethod.enabled
        ),
        imageDataUrl: toText(footerPaymentMethodSource.imageDataUrl, ""),
      },
      bottomContact: {
        ...defaults.footer.bottomContact,
        enabled: toBool(
          footerBottomContactSource.enabled,
          defaults.footer.bottomContact.enabled
        ),
        contactNumber: toText(
          footerBottomContactSource.contactNumber,
          defaults.footer.bottomContact.contactNumber
        ),
      },
      newsletter: {
        ...defaults.footer?.newsletter,
        enabled: toBool(
          footerNewsletterSource.enabled,
          defaults.footer?.newsletter?.enabled ?? true
        ),
        title: toText(
          footerNewsletterSource.title,
          defaults.footer?.newsletter?.title || "Berlangganan Newsletter & Info Inovasi"
        ),
        subtitle: toText(
          footerNewsletterSource.subtitle,
          defaults.footer?.newsletter?.subtitle || "Dapatkan update katalog produk kreatif mahasiswa dan penawaran spesial."
        ),
        productStatTitle: toText(
          footerNewsletterSource.productStatTitle,
          defaults.footer?.newsletter?.productStatTitle || "Karya Inovatif Mahasiswa & Edupreneur"
        ),
        productStatSubtitle: toText(
          footerNewsletterSource.productStatSubtitle,
          defaults.footer?.newsletter?.productStatSubtitle || "Katalog Produk Asli & Terverifikasi"
        ),
        buttonText: toText(
          footerNewsletterSource.buttonText,
          defaults.footer?.newsletter?.buttonText || "Berlangganan"
        ),
      },
    },
  };
};

const normalizeProductSlugPage = (root: Record<string, any>) => {
  const defaults = cloneStoreCustomizationDefaults().productSlugPage;
  const source = isPlainObject(root.productSlugPage) ? root.productSlugPage : {};
  const rightBoxSource = isPlainObject(source.rightBox) ? source.rightBox : {};
  const rightBoxDefaults = defaults.rightBox;

  return {
    ...defaults,
    ...source,
    rightBox: {
      ...rightBoxDefaults,
      ...rightBoxSource,
      enabled: toBool(rightBoxSource.enabled, rightBoxDefaults.enabled),
      descriptions: normalizeRightBoxDescriptions(
        rightBoxSource.descriptions,
        rightBoxDefaults.descriptions,
        rightBoxSource
      ),
    },
  };
};

const normalizeSeoSettings = (root: Record<string, any>) => {
  const defaults = cloneStoreCustomizationDefaults().seoSettings;
  const source = isPlainObject(root.seoSettings)
    ? root.seoSettings
    : isPlainObject(root.seo)
      ? root.seo
      : {};

  return {
    ...defaults,
    ...source,
    faviconDataUrl: toText(
      firstText(source.faviconDataUrl, source.favicon, source.faviconImage),
      ""
    ),
    metaTitle: toText(source.metaTitle, defaults.metaTitle),
    metaDescription: toText(source.metaDescription, defaults.metaDescription),
    metaUrl: toText(source.metaUrl, defaults.metaUrl),
    metaKeywords: toText(source.metaKeywords, defaults.metaKeywords),
    metaImageDataUrl: toText(
      firstText(source.metaImageDataUrl, source.metaImage, source.image),
      ""
    ),
  };
};

const normalizeShop = (root: Record<string, any>) => {
  const defaults = cloneStoreCustomizationDefaults().shop;
  const source = isPlainObject(root.shop)
    ? root.shop
    : isPlainObject(root.shopPage)
      ? root.shopPage
      : {};
  const headerDefaults = defaults.header;
  const headerSource = isPlainObject(source.header) ? source.header : {};

  return {
    ...defaults,
    ...source,
    header: {
      ...headerDefaults,
      ...headerSource,
      enabled: toBool(headerSource.enabled, headerDefaults.enabled),
      eyebrow: toText(headerSource.eyebrow, headerDefaults.eyebrow),
      title: toText(headerSource.title, headerDefaults.title),
      titleAccent: toText(headerSource.titleAccent, headerDefaults.titleAccent),
      description: toText(headerSource.description, headerDefaults.description),
      searchPlaceholder: toText(
        headerSource.searchPlaceholder,
        headerDefaults.searchPlaceholder
      ),
      popularSearches: toText(
        headerSource.popularSearches,
        headerDefaults.popularSearches
      ),
      imageDataUrl: toText(
        firstText(headerSource.imageDataUrl, headerSource.image, headerSource.bannerImage),
        ""
      ),
    },
  };
};

const normalizeAboutUs = (root: Record<string, any>) => {
  const defaults = cloneStoreCustomizationDefaults().aboutUs;
  const source = isPlainObject(root.aboutUs) ? root.aboutUs : {};
  const pageHeaderSource = isPlainObject(source.pageHeader) ? source.pageHeader : {};
  const topContentLeftSource = isPlainObject(source.topContentLeft)
    ? source.topContentLeft
    : {};
  const topContentRightSource = isPlainObject(source.topContentRight)
    ? source.topContentRight
    : {};
  const contentSectionSource = isPlainObject(source.contentSection)
    ? source.contentSection
    : {};
  const ourTeamSource = isPlainObject(source.ourTeam) ? source.ourTeam : {};
  const boxOneSource = isPlainObject(topContentLeftSource.boxOne)
    ? topContentLeftSource.boxOne
    : {};
  const boxTwoSource = isPlainObject(topContentLeftSource.boxTwo)
    ? topContentLeftSource.boxTwo
    : {};
  const boxThreeSource = isPlainObject(topContentLeftSource.boxThree)
    ? topContentLeftSource.boxThree
    : {};
  const teamMembersSource = Array.isArray(ourTeamSource.members)
    ? ourTeamSource.members
    : [];
  const hasExplicitTeamMembers = Array.isArray(ourTeamSource.members);

  return {
    ...defaults,
    ...source,
    pageHeader: {
      ...defaults.pageHeader,
      ...pageHeaderSource,
      enabled: toBool(pageHeaderSource.enabled, defaults.pageHeader.enabled),
      backgroundImageDataUrl: toText(
        pageHeaderSource.backgroundImageDataUrl ?? pageHeaderSource.backgroundImage ?? "",
        ""
      ),
      pageTitle: toExplicitTextField(pageHeaderSource, "pageTitle", defaults.pageHeader.pageTitle),
    },
    topContentLeft: {
      ...defaults.topContentLeft,
      ...topContentLeftSource,
      enabled: toBool(topContentLeftSource.enabled, defaults.topContentLeft.enabled),
      topTitle: toExplicitTextField(topContentLeftSource, "topTitle", defaults.topContentLeft.topTitle),
      topDescription: toExplicitTextField(
        topContentLeftSource,
        "topDescription",
        defaults.topContentLeft.topDescription
      ),
      boxOne: {
        ...defaults.topContentLeft.boxOne,
        ...boxOneSource,
        title: toExplicitTextField(boxOneSource, "title", defaults.topContentLeft.boxOne.title),
        subtitle: toExplicitTextField(boxOneSource, "subtitle", defaults.topContentLeft.boxOne.subtitle),
        description: toExplicitTextField(
          boxOneSource,
          "description",
          defaults.topContentLeft.boxOne.description
        ),
      },
      boxTwo: {
        ...defaults.topContentLeft.boxTwo,
        ...boxTwoSource,
        title: toExplicitTextField(boxTwoSource, "title", defaults.topContentLeft.boxTwo.title),
        subtitle: toExplicitTextField(boxTwoSource, "subtitle", defaults.topContentLeft.boxTwo.subtitle),
        description: toExplicitTextField(
          boxTwoSource,
          "description",
          defaults.topContentLeft.boxTwo.description
        ),
      },
      boxThree: {
        ...defaults.topContentLeft.boxThree,
        ...boxThreeSource,
        title: toExplicitTextField(boxThreeSource, "title", defaults.topContentLeft.boxThree.title),
        subtitle: toExplicitTextField(
          boxThreeSource,
          "subtitle",
          defaults.topContentLeft.boxThree.subtitle
        ),
        description: toExplicitTextField(
          boxThreeSource,
          "description",
          defaults.topContentLeft.boxThree.description
        ),
      },
    },
    topContentRight: {
      ...defaults.topContentRight,
      ...topContentRightSource,
      enabled: toBool(topContentRightSource.enabled, defaults.topContentRight.enabled),
      imageDataUrl: toText(topContentRightSource.imageDataUrl ?? topContentRightSource.image ?? "", ""),
    },
    contentSection: {
      ...defaults.contentSection,
      ...contentSectionSource,
      enabled: toBool(contentSectionSource.enabled, defaults.contentSection.enabled),
      firstParagraph: toExplicitTextField(
        contentSectionSource,
        "firstParagraph",
        defaults.contentSection.firstParagraph
      ),
      secondParagraph: toExplicitTextField(
        contentSectionSource,
        "secondParagraph",
        defaults.contentSection.secondParagraph
      ),
      contentImageDataUrl: toText(
        contentSectionSource.contentImageDataUrl ?? contentSectionSource.imageDataUrl ?? "",
        ""
      ),
    },
    ourTeam: {
      ...defaults.ourTeam,
      ...ourTeamSource,
      enabled: toBool(ourTeamSource.enabled, defaults.ourTeam.enabled),
      title: toExplicitTextField(ourTeamSource, "title", defaults.ourTeam.title),
      description: toExplicitTextField(ourTeamSource, "description", defaults.ourTeam.description),
      members: defaults.ourTeam.members.map(
        (fallbackMember: Record<string, any>, index: number) => {
        const sourceMember =
          index < teamMembersSource.length && isPlainObject(teamMembersSource[index])
            ? teamMembersSource[index]
            : {};
        const baseMember = hasExplicitTeamMembers
          ? { imageDataUrl: "", title: "", subTitle: "" }
          : fallbackMember;
        return {
          ...baseMember,
          ...sourceMember,
          imageDataUrl: toText(
            sourceMember.imageDataUrl ?? sourceMember.image ?? "",
            ""
          ),
          title: toText(sourceMember.title, baseMember.title),
          subTitle: toText(
            sourceMember.subTitle ?? sourceMember.subtitle,
            baseMember.subTitle
          ),
        };
      }
      ),
    },
  };
};

const decodeHtmlEntitiesIfNeeded = (raw: unknown): string => {
  const str = String(raw ?? "").trim();
  if (!str) return "";
  if (/&lt;\/?(?:h[1-6]|p|strong|b|em|i|u|ul|ol|li|a|br|div|span|blockquote|hr)\b/i.test(str)) {
    return str
      .replace(/&lt;/gi, "<")
      .replace(/&gt;/gi, ">")
      .replace(/&quot;/gi, '"')
      .replace(/&#39;/gi, "'")
      .replace(/&amp;/gi, "&");
  }
  return str;
};

const cleanPolicyRichHtml = (raw: unknown): string => {
  let html = decodeHtmlEntitiesIfNeeded(raw);
  if (!html) return "";

  // Strip inline style/class attributes from contentEditable pastes so light/dark theme stays clean
  html = html.replace(
    /<(h[1-6]|p|div|span|ul|ol|li|strong|b|em|i|u)\b[^>]*>/gi,
    (_m, tag) => `<${String(tag).toLowerCase()}>`
  );

  // Remove empty headings, empty paragraphs, empty divs (prevents double horizontal lines & giant gaps)
  html = html
    .replace(/<h[1-6]>(?:\s|&nbsp;|<br\s*\/?>)*<\/h[1-6]>/gi, "")
    .replace(/<p>(?:\s|&nbsp;|<br\s*\/?>)*<\/p>/gi, "")
    .replace(/<div>(?:\s|&nbsp;|<br\s*\/?>)*<\/div>/gi, "")
    .replace(/(<br\s*\/?>\s*){2,}/gi, "<br/>");

  // Auto-repair body paragraphs accidentally wrapped inside <h1>/<h2>/<h3>/<h4> by contentEditable
  html = html.replace(
    /<(h[1-4])>([\s\S]*?)<\/\1>/gi,
    (fullMatch, _tag, innerHtml) => {
      const plain = String(innerHtml)
        .replace(/<[^>]*>/g, " ")
        .replace(/&nbsp;/gi, " ")
        .replace(/\s+/g, " ")
        .trim();
      if (!plain) return "";
      const sentenceCount = plain.split(/[.!?]+/).filter((part) => part.trim().length > 4).length;
      if (plain.length > 90 || sentenceCount >= 2 || /:\s*$/.test(plain)) {
        return `<p>${innerHtml}</p>`;
      }
      return fullMatch;
    }
  );

  // Unwrap whole-paragraph <strong> or <b> tags (e.g. <p><strong>entire long paragraph...</strong></p>)
  html = html.replace(
    /<p>\s*<(strong|b)>([\s\S]*?)<\/\1>\s*<\/p>/gi,
    (fullMatch, _tag, innerHtml) => {
      const plain = String(innerHtml).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
      if (plain.length > 55) {
        return `<p>${innerHtml}</p>`;
      }
      return fullMatch;
    }
  );

  // Unwrap whole-item <li><strong>Label: long description</strong></li> into <li><strong>Label:</strong> long description</li>
  html = html.replace(
    /<li>\s*<(strong|b)>([\s\S]*?)<\/\1>\s*<\/li>/gi,
    (fullMatch, _tag, innerHtml) => {
      const plain = String(innerHtml).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
      if (plain.length <= 55) return fullMatch;
      const colonIdx = String(innerHtml).indexOf(":");
      if (colonIdx > 0 && colonIdx < 60 && !String(innerHtml).slice(0, colonIdx).includes("<")) {
        const label = String(innerHtml).slice(0, colonIdx + 1);
        const rest = String(innerHtml).slice(colonIdx + 1).trim();
        return `<li><strong>${label}</strong> ${rest}</li>`;
      }
      return `<li>${innerHtml}</li>`;
    }
  );

  // Remove stray <strong>/<b> that mistakenly wraps across block-level elements
  html = html.replace(/<(strong|b)>(?=\s*<(?:p|h[1-6]|ul|ol|li|div)\b)/gi, "");
  html = html.replace(/(<\/(?:p|h[1-6]|ul|ol|li|div)>)\s*<\/(?:strong|b)>/gi, "$1");

  // Upgrade legacy support@tppreneurs.com to real tppreneurs@gmail.com inside policy copy
  html = html.replace(/support@tppreneurs\.com/gi, "tppreneurs@gmail.com");

  return html.trim();
};

const normalizeLocalizedPolicyTitle = (
  rawTitle: unknown,
  key: "privacyPolicy" | "termsAndConditions" | "refundPolicy",
  lang?: string
) => {
  const isId = String(lang || "").toLowerCase().startsWith("id");
  const title = toText(rawTitle, "");
  const lower = title.toLowerCase();

  if (key === "termsAndConditions") {
    if (!title) return isId ? "Syarat & Ketentuan" : "Terms & Conditions";
    if (isId && (lower === "terms & conditions" || lower === "terms and conditions" || lower === "terms")) {
      return "Syarat & Ketentuan";
    }
    if (!isId && (lower === "syarat & ketentuan" || lower === "syarat dan ketentuan")) {
      return "Terms & Conditions";
    }
    return title;
  }

  if (key === "privacyPolicy") {
    if (!title) return isId ? "Kebijakan Privasi" : "Privacy Policy";
    if (isId && (lower === "privacy policy" || lower === "privacy")) {
      return "Kebijakan Privasi";
    }
    if (!isId && lower === "kebijakan privasi") {
      return "Privacy Policy";
    }
    return title;
  }

  if (!title) return isId ? "Kebijakan Refund" : "Refund Policy";
  if (isId && (lower === "refund policy" || lower === "return & refund policy")) {
    return "Kebijakan Refund";
  }
  if (!isId && (lower === "kebijakan refund" || lower === "kebijakan pengembalian" || lower === "kebijakan pengembalian dana")) {
    return "Refund Policy";
  }
  return title;
};

const normalizePolicyPage = (
  root: Record<string, any>,
  key: "privacyPolicy" | "termsAndConditions" | "refundPolicy",
  lang?: string
) => {
  const defaults = cloneStoreCustomizationDefaults(lang)[key];
  const source = isPlainObject(root[key]) ? root[key] : {};

  return {
    ...defaults,
    ...source,
    enabled: toBool(source.enabled, defaults.enabled),
    pageHeaderBackgroundDataUrl: toText(
      source.pageHeaderBackgroundDataUrl ??
        source.backgroundImageDataUrl ??
        source.backgroundImage ??
        "",
      ""
    ),
    pageTitle: normalizeLocalizedPolicyTitle(source.pageTitle, key, lang),
    pageTextHtml: cleanPolicyRichHtml(
      toText(
        source.pageTextHtml ?? source.pageText ?? source.contentHtml ?? source.content ?? "",
        defaults.pageTextHtml
      )
    ),
  };
};

const isLegacyKachaFaqText = (value: unknown) => {
  const lower = String(value ?? "").trim().toLowerCase();
  if (!lower) return false;
  return (
    lower.includes("kachabazar") ||
    lower.includes("cancel my subscription anytime") ||
    lower.includes("whice payment method") ||
    lower.includes("ec2 auto scaling") ||
    lower.includes("affiliates product configuration") ||
    lower.includes("fleet management") ||
    /^faq (title|description)\s+\d+$/i.test(lower)
  );
};

const normalizeFaqs = (root: Record<string, any>, lang?: string) => {
  const isId = String(lang || "").toLowerCase().startsWith("id");
  const defaults = cloneStoreCustomizationDefaults(lang).faqs;
  const source = isPlainObject(root.faqs)
    ? root.faqs
    : isPlainObject(root.faqPage)
      ? root.faqPage
      : {};
  const pageHeaderSource = isPlainObject(source.pageHeader) ? source.pageHeader : {};
  const leftColumnSource = isPlainObject(source.leftColumn) ? source.leftColumn : {};
  const contentSource = isPlainObject(source.content) ? source.content : {};
  const hasExplicitItemsArray = Array.isArray(contentSource.items);
  const itemsSource = hasExplicitItemsArray ? contentSource.items : [];
  const rawPageTitle = toText(pageHeaderSource.pageTitle, "");
  const lowerPageTitle = rawPageTitle.toLowerCase();
  const resolvedPageTitle =
    !rawPageTitle ||
    (isId &&
      (lowerPageTitle === "faqs" ||
        lowerPageTitle === "faq" ||
        lowerPageTitle === "frequently asked questions")) ||
    (!isId &&
      (lowerPageTitle === "tanya jawab (faq)" || lowerPageTitle === "tanya jawab"))
      ? defaults.pageHeader.pageTitle
      : rawPageTitle;

  const normalizedItems = hasExplicitItemsArray
    ? itemsSource
        .slice(0, MAX_FAQ_ITEMS)
        .map((rawItem: unknown, index: number) => {
          const sourceItem = isPlainObject(rawItem) ? rawItem : {};
          const rawTitle = toText(sourceItem.title ?? sourceItem.question, "").replace(
            /support@tppreneurs\.com/gi,
            "tppreneurs@gmail.com"
          );
          const rawDescription = toText(
            sourceItem.description ?? sourceItem.answer,
            ""
          ).replace(/support@tppreneurs\.com/gi, "tppreneurs@gmail.com");
          const isLegacy =
            isLegacyKachaFaqText(rawTitle) || isLegacyKachaFaqText(rawDescription);
          if (isLegacy) {
            const fallbackItem = defaults.content.items[index];
            return fallbackItem ? { ...fallbackItem } : null;
          }
          if (!rawTitle && !rawDescription) {
            return null;
          }
          return {
            title: rawTitle,
            description: rawDescription,
          };
        })
        .filter(
          (item: { title: string; description: string } | null): item is {
            title: string;
            description: string;
          } => Boolean(item)
        )
    : defaults.content.items.map((item: { title: string; description: string }) => ({
        ...item,
      }));

  return {
    ...defaults,
    ...source,
    pageHeader: {
      ...defaults.pageHeader,
      ...pageHeaderSource,
      enabled: toBool(pageHeaderSource.enabled, defaults.pageHeader.enabled),
      backgroundImageDataUrl: toText(
        pageHeaderSource.backgroundImageDataUrl ??
          pageHeaderSource.backgroundImage ??
          pageHeaderSource.imageDataUrl ??
          "",
        ""
      ),
      pageTitle: resolvedPageTitle,
    },
    leftColumn: {
      ...defaults.leftColumn,
      ...leftColumnSource,
      enabled: toBool(leftColumnSource.enabled, defaults.leftColumn.enabled),
      leftImageDataUrl: toText(
        leftColumnSource.leftImageDataUrl ??
          leftColumnSource.imageDataUrl ??
          leftColumnSource.leftImage ??
          leftColumnSource.image ??
          "",
        ""
      ),
    },
    content: {
      ...defaults.content,
      ...contentSource,
      enabled: toBool(contentSource.enabled, defaults.content.enabled),
      items: normalizedItems,
    },
  };
};

const getLocalizedOffersDefaults = (lang?: string) => {
  const isId = String(lang || "").trim().toLowerCase().startsWith("id");
  const base = cloneStoreCustomizationDefaults().offers;
  if (!isId) return base;
  return {
    ...base,
    pageHeader: {
      ...base.pageHeader,
      eyebrow: "FLASH SALE & PROMO SPESIAL",
      pageTitle: "Flash Sale",
      description:
        "Nikmati penawaran terbatas untuk produk kreatif dan karya inovasi mahasiswa.",
    },
    dealsSection: {
      ...base.dealsSection,
      title: "Produk Flash Sale Pilihan",
      description: "Karya inovasi dan produk edupreneur dengan diskon spesial terbatas.",
    },
  };
};

const normalizeOfferDateIso = (value: unknown) => {
  const raw = toText(value);
  if (!raw) return "";
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? "" : parsed.toISOString();
};

const normalizeOfferProductIds = (value: unknown, maxCount = 48): number[] => {
  if (!Array.isArray(value)) return [];
  const seen = new Set<number>();
  const out: number[] = [];
  for (const entry of value) {
    const num = Number(entry);
    if (Number.isInteger(num) && num > 0 && !seen.has(num)) {
      seen.add(num);
      out.push(num);
      if (out.length >= maxCount) break;
    }
  }
  return out;
};

const normalizeOffers = (root: Record<string, any>, lang?: string) => {
  const defaults = getLocalizedOffersDefaults(lang);
  const source = isPlainObject(root.offers) ? root.offers : {};
  const pageHeaderSource = isPlainObject(source.pageHeader) ? source.pageHeader : {};
  const superDiscountSource = isPlainObject(source.superDiscount)
    ? source.superDiscount
    : {};
  const dealsSectionSource = isPlainObject(source.dealsSection)
    ? source.dealsSection
    : {};
  const flashSaleSource = isPlainObject(source.flashSale) ? source.flashSale : {};

  const backgroundImageDataUrl = toText(
    firstText(
      pageHeaderSource.backgroundImageDataUrl,
      pageHeaderSource.backgroundImage,
      pageHeaderSource.imageDataUrl,
      pageHeaderSource.image
    ),
    ""
  );
  const backgroundImageCleared = backgroundImageDataUrl
    ? false
    : toBool(pageHeaderSource.backgroundImageCleared, false);

  const rawMaxProducts = Number(flashSaleSource.maxProducts);
  const maxProducts =
    Number.isFinite(rawMaxProducts) && rawMaxProducts >= 4
      ? Math.min(48, Math.round(rawMaxProducts))
      : defaults.flashSale.maxProducts;

  return {
    ...defaults,
    ...source,
    pageHeader: {
      ...defaults.pageHeader,
      ...pageHeaderSource,
      enabled: toBool(pageHeaderSource.enabled, defaults.pageHeader.enabled),
      eyebrow: toText(pageHeaderSource.eyebrow, defaults.pageHeader.eyebrow),
      pageTitle: toText(pageHeaderSource.pageTitle, defaults.pageHeader.pageTitle),
      description: toText(pageHeaderSource.description, defaults.pageHeader.description),
      backgroundImageDataUrl,
      backgroundImageCleared,
    },
    superDiscount: {
      ...defaults.superDiscount,
      ...superDiscountSource,
      enabled: toBool(superDiscountSource.enabled, defaults.superDiscount.enabled),
      activeCouponCode: toText(
        superDiscountSource.activeCouponCode ?? superDiscountSource.couponCode ?? "",
        defaults.superDiscount.activeCouponCode
      ).toUpperCase(),
    },
    dealsSection: {
      ...defaults.dealsSection,
      ...dealsSectionSource,
      enabled: toBool(dealsSectionSource.enabled, defaults.dealsSection.enabled),
      title: toText(dealsSectionSource.title, defaults.dealsSection.title),
      description: toText(dealsSectionSource.description, defaults.dealsSection.description),
    },
    flashSale: {
      ...defaults.flashSale,
      ...flashSaleSource,
      enabled: toBool(flashSaleSource.enabled, defaults.flashSale.enabled),
      startsAt: normalizeOfferDateIso(flashSaleSource.startsAt),
      endsAt: normalizeOfferDateIso(flashSaleSource.endsAt),
      showCountdown: toBool(flashSaleSource.showCountdown, defaults.flashSale.showCountdown),
      selectionMode:
        toText(flashSaleSource.selectionMode).toLowerCase() === "curated"
          ? "curated"
          : "auto_discounted",
      productIds: normalizeOfferProductIds(flashSaleSource.productIds, 48),
      maxProducts,
    },
  };
};

const isLegacyContactText = (value: unknown) => {
  const lower = String(value ?? "").trim().toLowerCase();
  if (!lower) return false;
  return (
    lower.includes("kachabazar") ||
    lower.includes("boho one") ||
    lower.includes("029-00124667") ||
    lower.includes("811-444-2026") ||
    lower.includes("process-centric") ||
    lower.includes("clicks-and-mortar") ||
    lower.includes("plagiarized strategic") ||
    lower === "for any support just send your query"
  );
};

const normalizeContactUs = (root: Record<string, any>, lang?: string) => {
  const isId = String(lang || "").toLowerCase().startsWith("id");
  const defaults = cloneStoreCustomizationDefaults(lang).contactUs;
  const source = isPlainObject(root.contactUs) ? root.contactUs : {};
  const pageHeaderSource = isPlainObject(source.pageHeader) ? source.pageHeader : {};
  const emailBoxSource = isPlainObject(source.emailBox) ? source.emailBox : {};
  const callBoxSource = isPlainObject(source.callBox) ? source.callBox : {};
  const addressBoxSource = isPlainObject(source.addressBox) ? source.addressBox : {};
  const middleLeftColumnSource = isPlainObject(source.middleLeftColumn)
    ? source.middleLeftColumn
    : {};
  const contactFormSource = isPlainObject(source.contactForm) ? source.contactForm : {};

  const cleanText = (val: unknown, fallback: string) => {
    const text = toText(val, "");
    if (!text || isLegacyContactText(text)) return fallback;
    return text;
  };

  const localizeContactField = (
    val: unknown,
    fallback: string,
    idAliases: string[],
    enAliases: string[]
  ) => {
    const text = cleanText(val, "");
    if (!text) return fallback;
    const lower = text.toLowerCase();
    if (isId && enAliases.includes(lower)) return fallback;
    if (!isId && idAliases.includes(lower)) return fallback;
    return text;
  };

  const rawEmail = toText(emailBoxSource.email, "");
  const cleanEmail =
    !rawEmail ||
    rawEmail.toLowerCase().includes("kachabazar") ||
    rawEmail.toLowerCase() === "support@tppreneurs.com"
      ? defaults.emailBox.email
      : rawEmail;

  const rawPhone = cleanText(callBoxSource.phone, defaults.callBox.phone);
  const cleanPhone = rawPhone === "+62821-8866-824" ? "+62 821-8866-824" : rawPhone;

  const rawEmailText = cleanText(emailBoxSource.text, "");
  const cleanEmailText = !rawEmailText
    ? defaults.emailBox.text
    : isId && rawEmailText.toLowerCase().includes("fast response")
      ? defaults.emailBox.text
      : !isId && rawEmailText.toLowerCase().includes("respon cepat")
        ? defaults.emailBox.text
        : rawEmailText;

  const rawCallText = cleanText(callBoxSource.text, "");
  const cleanCallText = !rawCallText
    ? defaults.callBox.text
    : isId &&
        (rawCallText.toLowerCase().includes("mon - fri") ||
          rawCallText.toLowerCase().includes("mon–fri"))
      ? defaults.callBox.text
      : !isId &&
          (rawCallText.toLowerCase().includes("senin - jumat") ||
            rawCallText.toLowerCase().includes("senin–jumat"))
        ? defaults.callBox.text
        : rawCallText;

  const rawFormDesc = cleanText(contactFormSource.description, "");
  const cleanFormDesc = !rawFormDesc
    ? defaults.contactForm.description
    : isId &&
        (rawFormDesc.toLowerCase().includes("have questions or need assistance") ||
          rawFormDesc.toLowerCase().includes("need help with orders") ||
          rawFormDesc.toLowerCase().includes("our customer support team"))
      ? defaults.contactForm.description
      : !isId &&
          (rawFormDesc.toLowerCase().includes("ada pertanyaan atau butuh bantuan") ||
            rawFormDesc.toLowerCase().includes("butuh bantuan transaksi") ||
            rawFormDesc.toLowerCase().includes("butuh bantuan pesanan") ||
            rawFormDesc.toLowerCase().includes("tim layanan pelanggan kami"))
        ? defaults.contactForm.description
        : rawFormDesc;

  return {
    ...defaults,
    ...source,
    pageHeader: {
      ...defaults.pageHeader,
      ...pageHeaderSource,
      enabled: toBool(pageHeaderSource.enabled, defaults.pageHeader.enabled),
      backgroundImageDataUrl: toText(
        pageHeaderSource.backgroundImageDataUrl ??
          pageHeaderSource.backgroundImage ??
          pageHeaderSource.imageDataUrl ??
          "",
        ""
      ),
      pageTitle: localizeContactField(
        pageHeaderSource.pageTitle,
        defaults.pageHeader.pageTitle,
        ["hubungi kami", "hubungi kami.", "kontak kami", "kontak"],
        ["contact us", "contact us.", "contact"]
      ),
    },
    emailBox: {
      ...defaults.emailBox,
      ...emailBoxSource,
      enabled: toBool(emailBoxSource.enabled, defaults.emailBox.enabled),
      title: localizeContactField(
        emailBoxSource.title,
        defaults.emailBox.title,
        ["email kami", "email resmi", "alamat email"],
        ["email us", "official email", "email"]
      ),
      email: cleanEmail,
      text: cleanEmailText,
    },
    callBox: {
      ...defaults.callBox,
      ...callBoxSource,
      enabled: toBool(callBoxSource.enabled, defaults.callBox.enabled),
      title: localizeContactField(
        callBoxSource.title,
        defaults.callBox.title,
        ["telepon kami", "telepon & whatsapp", "telepon", "hubungi kami"],
        ["call us", "phone & whatsapp", "phone", "whatsapp"]
      ),
      phone: cleanPhone,
      text: cleanCallText,
    },
    addressBox: {
      ...defaults.addressBox,
      ...addressBoxSource,
      enabled: toBool(addressBoxSource.enabled, defaults.addressBox.enabled),
      title: localizeContactField(
        addressBoxSource.title,
        defaults.addressBox.title,
        ["lokasi", "lokasi kantor", "alamat operasional", "alamat kantor", "alamat"],
        ["location", "office address", "address"]
      ),
      address: cleanText(addressBoxSource.address, defaults.addressBox.address),
    },
    middleLeftColumn: {
      ...defaults.middleLeftColumn,
      ...middleLeftColumnSource,
      enabled: toBool(
        middleLeftColumnSource.enabled,
        defaults.middleLeftColumn.enabled
      ),
      imageDataUrl: toText(
        middleLeftColumnSource.imageDataUrl ?? middleLeftColumnSource.image ?? "",
        ""
      ),
    },
    contactForm: {
      ...defaults.contactForm,
      ...contactFormSource,
      enabled: toBool(contactFormSource.enabled, defaults.contactForm.enabled),
      title: localizeContactField(
        contactFormSource.title,
        defaults.contactForm.title,
        ["kirim pesan", "kirim pesan langsung", "formulir pesan"],
        [
          "for any support just send your query",
          "send us a message",
          "send a message",
          "send message",
        ]
      ),
      description: cleanFormDesc,
    },
  };
};

const normalizeCheckout = (root: Record<string, any>) => {
  const defaults = cloneStoreCustomizationDefaults().checkout;
  const source = isPlainObject(root.checkout) ? root.checkout : {};
  const personalDetailsSource = isPlainObject(source.personalDetails)
    ? source.personalDetails
    : {};
  const shippingDetailsSource = isPlainObject(source.shippingDetails)
    ? source.shippingDetails
    : {};
  const buttonsSource = isPlainObject(source.buttons) ? source.buttons : {};
  const cartItemSectionSource = isPlainObject(source.cartItemSection)
    ? source.cartItemSection
    : {};
  const normalizeCheckoutButtonLabel = (value: unknown, fallback: string) => {
    const normalized = toText(value, fallback);
    const lowered = normalized.toLowerCase();
    if (lowered === "continue shipping") return defaults.buttons.continueButtonLabel;
    if (lowered === "confirm order") return defaults.buttons.confirmButtonLabel;
    return normalized;
  };
  const normalizeCheckoutSectionTitle = (value: unknown, fallback: string) => {
    const normalized = toText(value, fallback);
    return normalized.toLowerCase() === "cart item section"
      ? defaults.cartItemSection.sectionTitle
      : normalized;
  };
  const normalizeCheckoutSubtotalLabel = (value: unknown, fallback: string) => {
    const normalized = toText(value, fallback);
    return normalized.toLowerCase() === "sub total"
      ? defaults.cartItemSection.subTotalLabel
      : normalized;
  };
  const normalizeCheckoutTotalLabel = (value: unknown, fallback: string) => {
    const normalized = toText(value, fallback);
    return normalized.toLowerCase() === "total cost"
      ? defaults.cartItemSection.totalCostLabel
      : normalized;
  };

  return {
    ...defaults,
    ...source,
    personalDetails: {
      ...defaults.personalDetails,
      ...personalDetailsSource,
      sectionTitle: toText(
        personalDetailsSource.sectionTitle,
        defaults.personalDetails.sectionTitle
      ),
      sectionHint: toText(
        personalDetailsSource.sectionHint,
        defaults.personalDetails.sectionHint
      ),
      firstNameLabel: toText(
        personalDetailsSource.firstNameLabel,
        defaults.personalDetails.firstNameLabel
      ),
      lastNameLabel: toText(
        personalDetailsSource.lastNameLabel,
        defaults.personalDetails.lastNameLabel
      ),
      emailLabel: toText(
        personalDetailsSource.emailLabel,
        defaults.personalDetails.emailLabel
      ),
      phoneLabel: toText(
        personalDetailsSource.phoneLabel,
        defaults.personalDetails.phoneLabel
      ),
      firstNamePlaceholder: toText(
        personalDetailsSource.firstNamePlaceholder,
        defaults.personalDetails.firstNamePlaceholder
      ),
      lastNamePlaceholder: toText(
        personalDetailsSource.lastNamePlaceholder,
        defaults.personalDetails.lastNamePlaceholder
      ),
      emailPlaceholder: toText(
        personalDetailsSource.emailPlaceholder,
        defaults.personalDetails.emailPlaceholder
      ),
      phonePlaceholder: toText(
        personalDetailsSource.phonePlaceholder,
        defaults.personalDetails.phonePlaceholder
      ),
    },
    shippingDetails: {
      ...defaults.shippingDetails,
      ...shippingDetailsSource,
      sectionTitle: toText(
        shippingDetailsSource.sectionTitle,
        defaults.shippingDetails.sectionTitle
      ),
      sectionHint: toText(
        shippingDetailsSource.sectionHint,
        defaults.shippingDetails.sectionHint
      ),
      provinceLabel: toText(
        shippingDetailsSource.provinceLabel ?? shippingDetailsSource.countryLabel,
        defaults.shippingDetails.provinceLabel
      ),
      cityLabel: toText(
        shippingDetailsSource.cityLabel,
        defaults.shippingDetails.cityLabel
      ),
      districtLabel: toText(
        shippingDetailsSource.districtLabel,
        defaults.shippingDetails.districtLabel
      ),
      postalCodeLabel: toText(
        shippingDetailsSource.postalCodeLabel ?? shippingDetailsSource.zipLabel,
        defaults.shippingDetails.postalCodeLabel
      ),
      streetNameLabel: toText(
        shippingDetailsSource.streetNameLabel ?? shippingDetailsSource.streetAddressLabel,
        defaults.shippingDetails.streetNameLabel
      ),
      houseNumberLabel: toText(
        shippingDetailsSource.houseNumberLabel,
        defaults.shippingDetails.houseNumberLabel
      ),
      buildingLabel: toText(
        shippingDetailsSource.buildingLabel,
        defaults.shippingDetails.buildingLabel
      ),
      otherDetailsLabel: toText(
        shippingDetailsSource.otherDetailsLabel,
        defaults.shippingDetails.otherDetailsLabel
      ),
      provincePlaceholder: toText(
        shippingDetailsSource.provincePlaceholder ??
          shippingDetailsSource.countryPlaceholder,
        defaults.shippingDetails.provincePlaceholder
      ),
      cityPlaceholder: toText(
        shippingDetailsSource.cityPlaceholder,
        defaults.shippingDetails.cityPlaceholder
      ),
      districtPlaceholder: toText(
        shippingDetailsSource.districtPlaceholder,
        defaults.shippingDetails.districtPlaceholder
      ),
      postalCodePlaceholder: toText(
        shippingDetailsSource.postalCodePlaceholder ??
          shippingDetailsSource.zipPlaceholder,
        defaults.shippingDetails.postalCodePlaceholder
      ),
      streetNamePlaceholder: toText(
        shippingDetailsSource.streetNamePlaceholder ??
          shippingDetailsSource.streetAddressPlaceholder,
        defaults.shippingDetails.streetNamePlaceholder
      ),
      houseNumberPlaceholder: toText(
        shippingDetailsSource.houseNumberPlaceholder,
        defaults.shippingDetails.houseNumberPlaceholder
      ),
      buildingPlaceholder: toText(
        shippingDetailsSource.buildingPlaceholder,
        defaults.shippingDetails.buildingPlaceholder
      ),
      otherDetailsPlaceholder: toText(
        shippingDetailsSource.otherDetailsPlaceholder,
        defaults.shippingDetails.otherDetailsPlaceholder
      ),
      defaultShippingToggleLabel: toText(
        shippingDetailsSource.defaultShippingToggleLabel,
        defaults.shippingDetails.defaultShippingToggleLabel
      ),
      defaultShippingToggleEnabledLabel: toText(
        shippingDetailsSource.defaultShippingToggleEnabledLabel,
        defaults.shippingDetails.defaultShippingToggleEnabledLabel
      ),
      defaultShippingToggleDisabledLabel: toText(
        shippingDetailsSource.defaultShippingToggleDisabledLabel,
        defaults.shippingDetails.defaultShippingToggleDisabledLabel
      ),
      defaultShippingLoadingLabel: toText(
        shippingDetailsSource.defaultShippingLoadingLabel,
        defaults.shippingDetails.defaultShippingLoadingLabel
      ),
      paymentMethodLabel: toText(
        shippingDetailsSource.paymentMethodLabel,
        defaults.shippingDetails.paymentMethodLabel
      ),
      paymentMethodPlaceholder: toText(
        shippingDetailsSource.paymentMethodPlaceholder,
        defaults.shippingDetails.paymentMethodPlaceholder
      ),
    },
    buttons: {
      ...defaults.buttons,
      ...buttonsSource,
      continueButtonLabel: normalizeCheckoutButtonLabel(
        buttonsSource.continueButtonLabel,
        defaults.buttons.continueButtonLabel
      ),
      confirmButtonLabel: normalizeCheckoutButtonLabel(
        buttonsSource.confirmButtonLabel,
        defaults.buttons.confirmButtonLabel
      ),
      processingButtonLabel: toText(
        buttonsSource.processingButtonLabel,
        defaults.buttons.processingButtonLabel
      ),
    },
    cartItemSection: {
      ...defaults.cartItemSection,
      ...cartItemSectionSource,
      sectionTitle: normalizeCheckoutSectionTitle(
        cartItemSectionSource.sectionTitle,
        defaults.cartItemSection.sectionTitle
      ),
      orderSummaryLabel: toText(
        cartItemSectionSource.orderSummaryLabel,
        defaults.cartItemSection.orderSummaryLabel
      ),
      sectionDescription: toText(
        cartItemSectionSource.sectionDescription,
        defaults.cartItemSection.sectionDescription
      ),
      estimatedTotalLabel: toText(
        cartItemSectionSource.estimatedTotalLabel,
        defaults.cartItemSection.estimatedTotalLabel
      ),
      itemCountSuffix: toText(
        cartItemSectionSource.itemCountSuffix,
        defaults.cartItemSection.itemCountSuffix
      ),
      applyButtonLabel: toText(
        cartItemSectionSource.applyButtonLabel,
        defaults.cartItemSection.applyButtonLabel
      ),
      applyingButtonLabel: toText(
        cartItemSectionSource.applyingButtonLabel,
        defaults.cartItemSection.applyingButtonLabel
      ),
      couponCodeLabel: toText(
        cartItemSectionSource.couponCodeLabel,
        defaults.cartItemSection.couponCodeLabel
      ),
      couponCodePlaceholder: toText(
        cartItemSectionSource.couponCodePlaceholder,
        defaults.cartItemSection.couponCodePlaceholder
      ),
      couponHelperText: toText(
        cartItemSectionSource.couponHelperText,
        defaults.cartItemSection.couponHelperText
      ),
      itemPriceLabel: toText(
        cartItemSectionSource.itemPriceLabel,
        defaults.cartItemSection.itemPriceLabel
      ),
      subTotalLabel: normalizeCheckoutSubtotalLabel(
        cartItemSectionSource.subTotalLabel,
        defaults.cartItemSection.subTotalLabel
      ),
      shippingLabel: toText(
        cartItemSectionSource.shippingLabel,
        defaults.cartItemSection.shippingLabel
      ),
      discountLabel: toText(
        cartItemSectionSource.discountLabel,
        defaults.cartItemSection.discountLabel
      ),
      taxLabel: toText(
        cartItemSectionSource.taxLabel,
        defaults.cartItemSection.taxLabel
      ),
      totalCostLabel: normalizeCheckoutTotalLabel(
        cartItemSectionSource.totalCostLabel,
        defaults.cartItemSection.totalCostLabel
      ),
      postSubmitNotice: toText(
        cartItemSectionSource.postSubmitNotice,
        defaults.cartItemSection.postSubmitNotice
      ),
      confirmationHelperText: toText(
        cartItemSectionSource.confirmationHelperText,
        defaults.cartItemSection.confirmationHelperText
      ),
      summaryReadyHint: toText(
        cartItemSectionSource.summaryReadyHint,
        defaults.cartItemSection.summaryReadyHint
      ),
      submitNextLabel: toText(
        cartItemSectionSource.submitNextLabel,
        defaults.cartItemSection.submitNextLabel
      ),
      previewFirstLabel: toText(
        cartItemSectionSource.previewFirstLabel,
        defaults.cartItemSection.previewFirstLabel
      ),
    },
  };
};

const normalizeShoppingCart = (root: Record<string, any>) => {
  const defaults = cloneStoreCustomizationDefaults().shoppingCart;
  const source = isPlainObject(root.shoppingCart) ? root.shoppingCart : {};
  const pageHeaderSource = isPlainObject(source.pageHeader) ? source.pageHeader : {};
  const orderSummarySource = isPlainObject(source.orderSummary) ? source.orderSummary : {};

  return {
    ...defaults,
    ...source,
    pageHeader: {
      ...defaults.pageHeader,
      ...pageHeaderSource,
      enabled: toBool(pageHeaderSource.enabled, defaults.pageHeader.enabled),
      eyebrow: toText(pageHeaderSource.eyebrow, defaults.pageHeader.eyebrow),
      pageTitle: toText(pageHeaderSource.pageTitle, defaults.pageHeader.pageTitle),
      description: toText(pageHeaderSource.description, defaults.pageHeader.description),
      headerImageDataUrl: toText(
        firstText(
          pageHeaderSource.headerImageDataUrl,
          pageHeaderSource.backgroundImageDataUrl,
          pageHeaderSource.imageDataUrl,
          pageHeaderSource.image
        ),
        ""
      ),
    },
    orderSummary: {
      ...defaults.orderSummary,
      ...orderSummarySource,
      enabled: toBool(orderSummarySource.enabled, defaults.orderSummary.enabled),
      orderSummaryTitle: toText(
        orderSummarySource.orderSummaryTitle,
        defaults.orderSummary.orderSummaryTitle
      ),
      checkoutButtonText: toText(
        orderSummarySource.checkoutButtonText,
        defaults.orderSummary.checkoutButtonText
      ),
      continueShoppingText: toText(
        orderSummarySource.continueShoppingText,
        defaults.orderSummary.continueShoppingText
      ),
      emptyCartTitle: toText(
        orderSummarySource.emptyCartTitle,
        defaults.orderSummary.emptyCartTitle
      ),
      emptyCartDescription: toText(
        orderSummarySource.emptyCartDescription,
        defaults.orderSummary.emptyCartDescription
      ),
      emptyCartButtonText: toText(
        orderSummarySource.emptyCartButtonText,
        defaults.orderSummary.emptyCartButtonText
      ),
      trustBadgeText: toText(
        orderSummarySource.trustBadgeText,
        defaults.orderSummary.trustBadgeText
      ),
    },
  };
};

const normalizeCategories = (root: Record<string, any>) => {
  const defaults = cloneStoreCustomizationDefaults().categories;
  const source = isPlainObject(root.categories) ? root.categories : {};
  const heroSource = isPlainObject(source.hero) ? source.hero : {};
  const sectionsSource = isPlainObject(source.sections) ? source.sections : {};

  return {
    ...defaults,
    ...source,
    hero: {
      ...defaults.hero,
      ...heroSource,
      enabled: toBool(heroSource.enabled, defaults.hero.enabled),
      eyebrow: toText(heroSource.eyebrow, defaults.hero.eyebrow),
      title: toText(heroSource.title, defaults.hero.title),
      subtitle: toText(heroSource.subtitle, defaults.hero.subtitle),
      searchPlaceholder: toText(heroSource.searchPlaceholder, defaults.hero.searchPlaceholder),
      chip1: toText(heroSource.chip1, defaults.hero.chip1),
      chip2: toText(heroSource.chip2, defaults.hero.chip2),
      chip3: toText(heroSource.chip3, defaults.hero.chip3),
      primaryButtonLabel: toText(heroSource.primaryButtonLabel, defaults.hero.primaryButtonLabel),
      primaryButtonLink: toText(heroSource.primaryButtonLink, defaults.hero.primaryButtonLink),
      secondaryButtonLabel: toText(heroSource.secondaryButtonLabel, defaults.hero.secondaryButtonLabel),
      secondaryButtonLink: toText(heroSource.secondaryButtonLink, defaults.hero.secondaryButtonLink),
      heroImageDataUrl: toText(
        firstText(
          heroSource.heroImageDataUrl,
          heroSource.backgroundImageDataUrl,
          heroSource.imageDataUrl,
          heroSource.image
        ),
        ""
      ),
    },
    sections: {
      ...defaults.sections,
      ...sectionsSource,
      shopByCategoryTitle: toText(
        sectionsSource.shopByCategoryTitle,
        defaults.sections.shopByCategoryTitle
      ),
      shopByCategorySubtitle: toText(
        sectionsSource.shopByCategorySubtitle,
        defaults.sections.shopByCategorySubtitle
      ),
      featuredCollectionsTitle: toText(
        sectionsSource.featuredCollectionsTitle,
        defaults.sections.featuredCollectionsTitle
      ),
      featuredCollectionsSubtitle: toText(
        sectionsSource.featuredCollectionsSubtitle,
        defaults.sections.featuredCollectionsSubtitle
      ),
      topStoresTitle: toText(
        sectionsSource.topStoresTitle,
        defaults.sections.topStoresTitle
      ),
      topStoresSubtitle: toText(
        sectionsSource.topStoresSubtitle,
        defaults.sections.topStoresSubtitle
      ),
    },
  };
};

const normalizeDashboardSetting = (root: Record<string, any>) => {
  const defaults = cloneStoreCustomizationDefaults().dashboardSetting;
  const source = isPlainObject(root.dashboardSetting) ? root.dashboardSetting : {};
  const dashboardSource = isPlainObject(source.dashboard) ? source.dashboard : {};
  const updateProfileSource = isPlainObject(source.updateProfile)
    ? source.updateProfile
    : {};

  return {
    ...defaults,
    ...source,
    dashboard: {
      ...defaults.dashboard,
      ...dashboardSource,
      sectionTitle: toText(
        dashboardSource.sectionTitle,
        defaults.dashboard.sectionTitle
      ),
      invoiceMessageFirstPartLabel: toText(
        dashboardSource.invoiceMessageFirstPartLabel,
        defaults.dashboard.invoiceMessageFirstPartLabel
      ),
      invoiceMessageFirstPartValue: toText(
        dashboardSource.invoiceMessageFirstPartValue,
        defaults.dashboard.invoiceMessageFirstPartValue
      ),
      invoiceMessageLastPartLabel: toText(
        dashboardSource.invoiceMessageLastPartLabel,
        defaults.dashboard.invoiceMessageLastPartLabel
      ),
      invoiceMessageLastPartValue: toText(
        dashboardSource.invoiceMessageLastPartValue,
        defaults.dashboard.invoiceMessageLastPartValue
      ),
      printButtonLabel: toText(
        dashboardSource.printButtonLabel,
        defaults.dashboard.printButtonLabel
      ),
      printButtonValue: toText(
        dashboardSource.printButtonValue,
        defaults.dashboard.printButtonValue
      ),
      downloadButtonLabel: toText(
        dashboardSource.downloadButtonLabel,
        defaults.dashboard.downloadButtonLabel
      ),
      downloadButtonValue: toText(
        dashboardSource.downloadButtonValue,
        defaults.dashboard.downloadButtonValue
      ),
      dashboardLabel: toText(
        dashboardSource.dashboardLabel,
        defaults.dashboard.dashboardLabel
      ),
      totalOrdersLabel: toText(
        dashboardSource.totalOrdersLabel,
        defaults.dashboard.totalOrdersLabel
      ),
      pendingOrderLabel: toText(
        dashboardSource.pendingOrderLabel,
        defaults.dashboard.pendingOrderLabel
      ),
      pendingOrderValue: toText(
        dashboardSource.pendingOrderValue,
        defaults.dashboard.pendingOrderValue
      ),
      processingOrderLabel: toText(
        dashboardSource.processingOrderLabel,
        defaults.dashboard.processingOrderLabel
      ),
      processingOrderValue: toText(
        dashboardSource.processingOrderValue,
        defaults.dashboard.processingOrderValue
      ),
      completeOrderLabel: toText(
        dashboardSource.completeOrderLabel,
        defaults.dashboard.completeOrderLabel
      ),
      completeOrderValue: toText(
        dashboardSource.completeOrderValue,
        defaults.dashboard.completeOrderValue
      ),
      recentOrderLabel: toText(
        dashboardSource.recentOrderLabel,
        defaults.dashboard.recentOrderLabel
      ),
      recentOrderValue: toText(
        dashboardSource.recentOrderValue,
        defaults.dashboard.recentOrderValue
      ),
      myOrderLabel: toText(
        dashboardSource.myOrderLabel,
        defaults.dashboard.myOrderLabel
      ),
      myOrderValue: toText(
        dashboardSource.myOrderValue,
        defaults.dashboard.myOrderValue
      ),
    },
    updateProfile: {
      ...defaults.updateProfile,
      ...updateProfileSource,
      sectionTitleLabel: toText(
        updateProfileSource.sectionTitleLabel,
        defaults.updateProfile.sectionTitleLabel
      ),
      sectionTitleValue: toText(
        updateProfileSource.sectionTitleValue,
        defaults.updateProfile.sectionTitleValue
      ),
      fullNameLabel: toText(
        updateProfileSource.fullNameLabel,
        defaults.updateProfile.fullNameLabel
      ),
      addressLabel: toText(
        updateProfileSource.addressLabel,
        defaults.updateProfile.addressLabel
      ),
      phoneMobileLabel: toText(
        updateProfileSource.phoneMobileLabel,
        defaults.updateProfile.phoneMobileLabel
      ),
      emailAddressLabel: toText(
        updateProfileSource.emailAddressLabel,
        defaults.updateProfile.emailAddressLabel
      ),
      updateButtonLabel: toText(
        updateProfileSource.updateButtonLabel,
        defaults.updateProfile.updateButtonLabel
      ),
      updateButtonValue: toText(
        updateProfileSource.updateButtonValue,
        defaults.updateProfile.updateButtonValue
      ),
      currentPasswordLabel: toText(
        updateProfileSource.currentPasswordLabel,
        defaults.updateProfile.currentPasswordLabel
      ),
      newPasswordLabel: toText(
        updateProfileSource.newPasswordLabel,
        defaults.updateProfile.newPasswordLabel
      ),
      changePasswordLabel: toText(
        updateProfileSource.changePasswordLabel,
        defaults.updateProfile.changePasswordLabel
      ),
    },
  };
};

export const sanitizeStoreCustomization = (rawData: unknown, lang?: string) => {
  const source = isPlainObject(rawData) ? rawData : {};
  const merged = mergeStoreCustomizationDeep(cloneStoreCustomizationDefaults(lang), source);
  const normalizedHome = normalizeHome(source);
  const normalizedShop = normalizeShop(source);
  const normalizedProductSlugPage = normalizeProductSlugPage(source);
  const normalizedAboutUs = normalizeAboutUs(source);
  const normalizedPrivacyPolicy = normalizePolicyPage(source, "privacyPolicy", lang);
  const normalizedTermsAndConditions = normalizePolicyPage(
    source,
    "termsAndConditions",
    lang
  );
  const normalizedRefundPolicy = normalizePolicyPage(source, "refundPolicy", lang);
  const normalizedFaqs = normalizeFaqs(source, lang);
  const normalizedOffers = normalizeOffers(source, lang);
  const normalizedContactUs = normalizeContactUs(source, lang);
  const normalizedCheckout = normalizeCheckout(source);
  const normalizedShoppingCart = normalizeShoppingCart(source);
  const normalizedCategories = normalizeCategories(source);
  const normalizedDashboardSetting = normalizeDashboardSetting(source);
  const normalizedSeoSettings = normalizeSeoSettings(source);
  const output = {
    ...merged,
    home: normalizedHome,
    shop: normalizedShop,
    productSlugPage: normalizedProductSlugPage,
    aboutUs: normalizedAboutUs,
    privacyPolicy: normalizedPrivacyPolicy,
    termsAndConditions: normalizedTermsAndConditions,
    refundPolicy: normalizedRefundPolicy,
    faqs: normalizedFaqs,
    offers: normalizedOffers,
    contactUs: normalizedContactUs,
    checkout: normalizedCheckout,
    shoppingCart: normalizedShoppingCart,
    categories: normalizedCategories,
    dashboardSetting: normalizedDashboardSetting,
    seoSettings: normalizedSeoSettings,
  };
  delete output.homePage;
  return output;
};

export const parseStoredCustomization = (raw: string | null, lang?: string) => {
  if (!raw) return cloneStoreCustomizationDefaults(lang);
  try {
    const parsed = JSON.parse(raw);
    return sanitizeStoreCustomization(parsed, lang);
  } catch {
    return cloneStoreCustomizationDefaults(lang);
  }
};

const pickLatestIsoString = (...values: unknown[]) => {
  const timestamps = values
    .map((value) => {
      if (!value) return null;
      const parsed = Date.parse(String(value));
      if (!Number.isFinite(parsed)) return null;
      const iso = new Date(parsed).toISOString();
      if (!iso) return null;
      const parsedIso = Date.parse(iso);
      return Number.isFinite(parsedIso) ? parsedIso : null;
    })
    .filter((value): value is number => value !== null);

  if (!timestamps.length) return "";
  return new Date(Math.max(...timestamps)).toISOString();
};

export const buildAdminStoreCustomizationHeaderSettings = (
  lang: string,
  customization: Record<string, any>,
  updatedAt?: string | null
) => {
  const defaults = cloneStoreCustomizationDefaults().home.header;
  const headerSource = isPlainObject(customization?.home?.header)
    ? customization.home.header
    : {};
  const headerLogoUrl = toText(
    headerSource.headerLogoUrl ?? headerSource.logoDataUrl,
    defaults.headerLogoUrl
  );

  return {
    language: lang,
    headerText: toText(headerSource.headerText, defaults.headerText),
    phoneNumber: toText(headerSource.phoneNumber, defaults.phoneNumber),
    whatsAppLink: toText(headerSource.whatsAppLink, defaults.whatsAppLink),
    headerLogoUrl,
    updatedAt: updatedAt ? new Date(updatedAt).toISOString() : new Date().toISOString(),
  };
};

export const buildPublicStoreCustomizationHeaderSettings = (
  lang: string,
  customization: Record<string, any>,
  store: any,
  updatedAt?: string | null
) => {
  const headerSource =
    customization?.home && typeof customization.home === "object"
      ? customization.home.header || {}
      : {};
  const storePhone = toText(store?.phone);
  const storeWhatsApp = toPreferredWhatsAppLink(store?.whatsapp || store?.phone, "");
  const storeLogoUrl = toText(store?.logoUrl);
  const customizationPhone = toText(headerSource.phoneNumber, "");
  const customizationWhatsApp = toText(headerSource.whatsAppLink, "");
  const customizationHeaderLogoUrl = toText(
    headerSource.headerLogoUrl ?? headerSource.logoDataUrl,
    ""
  );

  return {
    language: lang,
    headerText: toText(headerSource.headerText, "Need help?"),
    phoneNumber: customizationPhone || storePhone,
    whatsAppLink: customizationWhatsApp || storeWhatsApp,
    headerLogoUrl: customizationHeaderLogoUrl || (storeLogoUrl ? "" : ""),
    updatedAt:
      pickLatestIsoString(store?.updatedAt, updatedAt) || new Date().toISOString(),
    contract: {
      authoritativeFields: {
        headerText: "STORE_CUSTOMIZATION",
        phoneNumber: customizationPhone ? "STORE_CUSTOMIZATION" : "STORE",
        whatsAppLink: customizationWhatsApp ? "STORE_CUSTOMIZATION" : "STORE",
        headerLogoUrl: customizationHeaderLogoUrl ? "STORE_CUSTOMIZATION" : "STORE_SETTINGS",
      },
      fallbackOrder: {
        phoneNumber: ["customization.home.header.phoneNumber", "STORE.phone"],
        whatsAppLink: ["customization.home.header.whatsAppLink", "STORE.whatsapp"],
        headerLogoUrl: ["customization.home.header.headerLogoUrl", "STORE_SETTINGS.branding.clientLogoUrl"],
      },
      notes: [
        "Marketplace header copy stays admin customization-managed.",
        "Customization header logo URL overrides global client logo setting when explicitly configured.",
      ],
    },
  };
};

export const buildEffectiveStoreMicrositeRichAboutPayload = (
  store: any,
  richAbout: { title: string; body: string; hasContent: boolean }
) => {
  const fallbackBody = toText(store?.description);
  const effectiveTitle = toText(richAbout.title, "About This Store");
  const effectiveBody = toText(richAbout.body, fallbackBody);
  const source = richAbout.hasContent
    ? "STORE_CUSTOMIZATION"
    : fallbackBody
      ? "STORE_DESCRIPTION_FALLBACK"
      : "EMPTY";

  return {
    title: effectiveTitle,
    body: effectiveBody,
    source,
  };
};
