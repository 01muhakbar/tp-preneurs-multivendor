import { Router } from "express";
import { QueryTypes } from "sequelize";
import fs from "fs";
import path from "path";
import multer from "multer";
import { sequelize, Store } from "../models/index.js";
import { buildAdminStoreCustomizationHeaderSettings as extractHeaderSettings, isSafeWhatsAppLink, normalizeStoreCustomizationRichAboutPayload as normalizeRichAboutPayload, parseStoredCustomization as parseRowData, sanitizeStoreCustomization as sanitizeCustomization, WHATSAPP_LINK_ERROR_MESSAGE, } from "../services/sharedContracts/storeCustomizationSanitizer.js";
import { syncAboutUsMediaFromIndonesian } from "../services/sharedContracts/aboutUsMediaSync.js";
import { isMissingUploadAsset } from "../utils/uploadAsset.js";
const router = Router();
const DEFAULT_PRIVACY_POLICY_HTML = [
    "<h2>TP Preneurs Privacy Policy</h2>",
    "<p>Welcome to TP Preneurs (<strong>tppreneurs.com</strong>). We are committed to protecting the privacy of our academic community, student edupreneurs, and buyers in compliance with Law of the Republic of Indonesia No. 27 of 2022 on Personal Data Protection (UU PDP).</p>",
    "<h3>1. Information We Collect</h3>",
    "<p>We collect account credentials, vendor verification data (KYC), transaction records, shipping addresses, and device interaction logs necessary to facilitate secure multi-vendor orders.</p>",
    "<h3>2. How We Use Your Data</h3>",
    "<ol>",
    "<li>To process, fulfill, and deliver multi-vendor orders.</li>",
    "<li>To verify buyer and vendor identity and maintain platform security.</li>",
    "<li>To provide order tracking, customer support, and invoice generation.</li>",
    "<li>To prevent fraudulent payments and unauthorized activities.</li>",
    "<li>To comply with Indonesian e-commerce legal obligations.</li>",
    "</ol>",
    "<h3>3. Data Protection & Your Rights</h3>",
    "<p>We implement technical and organizational security measures to protect your data. You may review, correct, or request deletion of your data by contacting <a href=\"mailto:support@tppreneurs.com\">support@tppreneurs.com</a>.</p>",
].join("");
const DEFAULT_TERMS_AND_CONDITIONS_HTML = [
    "<h2>TP Preneurs Terms & Conditions of Service</h2>",
    "<p>Welcome to <strong>TP Preneurs</strong> (<strong>tppreneurs.com</strong>). These terms govern your access to our campus multi-vendor marketplace, catalog, checkout, and store interactions.</p>",
    "<h3>1. Account & Membership</h3>",
    "<p>Users must provide accurate registration details and maintain password confidentiality. You are responsible for all activities under your account.</p>",
    "<h3>2. Orders & Payments</h3>",
    "<p>All transactions are subject to product availability and payment verification through official TP Preneurs payment channels. Pricing and delivery charges are confirmed prior to checkout.</p>",
    "<h3>3. Intellectual Property</h3>",
    "<p>Vendors warrant that all items and learning materials listed are original works or licensed appropriately. Unauthorized duplication of intellectual property is strictly prohibited.</p>",
    "<h3>4. Shipping, Returns & Refunds</h3>",
    "<p>Physical products are dispatched by vendors with valid tracking. Return claims require an uninterrupted unboxing video submitted within 48 hours of delivery.</p>",
    "<h3>5. Governing Law</h3>",
    "<p>These Terms are governed by and construed under the laws of the Republic of Indonesia.</p>",
].join("");
const FAQS_ITEM_LENGTH = 8;
const DEFAULT_FAQS_ITEMS = [
    {
        title: "How does the KachaBazar work?",
        description: "KachaBazar lets customers browse daily essentials, add products to cart, and complete orders with a straightforward checkout flow.",
    },
    {
        title: "Can I cancel my subscription anytime?",
        description: "Yes. You can cancel or update your subscription preferences at any time from your account settings.",
    },
    {
        title: "Whice payment method you should accept?",
        description: "We currently support the configured payment methods available in your region and account setup.",
    },
    {
        title: "Can I cancel my subscription anytime?",
        description: "Yes. Subscription changes take effect according to your active billing cycle and selected plan.",
    },
    {
        title: "What is KachaBazar EC2 auto scaling?",
        description: "It is a scaling strategy that helps application resources handle traffic spikes while keeping performance stable.",
    },
    {
        title: "What are the benefits of using KachaBazar affiliate?",
        description: "Affiliate usage can help expand reach, improve campaign tracking, and increase customer acquisition efficiency.",
    },
    {
        title: "What is a affiliates product configuration?",
        description: "It is a setup that maps products, commissions, and campaign rules for partner-driven referrals.",
    },
    {
        title: "What is fleet management and how is it different from dynamic scaling?",
        description: "Fleet management focuses on maintaining and scheduling infrastructure capacity, while dynamic scaling adjusts resources automatically based on load.",
    },
];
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
            })),
            options: {
                showArrows: false,
                showDots: true,
                showBoth: false,
            },
        },
        discountCouponBox: {
            enabled: true,
            title: "Latest Super Discount Active Coupon Code",
            activeCouponCodes: ["SUMMER26", "WINTER25"],
        },
        promotionBanner: {
            enabled: true,
            title: "Karya Inovatif Mahasiswa & Edupreneur",
            subtitle: "Koleksi Eksklusif TP Preneurs",
            description: "Dukung karya technopreneur muda dengan produk kreatif dan solusi terbaik.",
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
            description: "Choose your necessary products from this feature categories.",
            source: "Manually Selected",
            productsLimit: 12,
            buttonName: "View all categories",
            buttonLink: "/shop",
            displayStyle: "Grid",
            status: "ready",
        },
        popularProducts: {
            enabled: true,
            title: "Popular Products for Daily Shopping",
            subtitle: "",
            description: "See all our popular products in this week. You can choose your daily needs products from this list and get some special offer with free shipping.",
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
            subTitle: "Organic Products and Food",
            title: "Quick Delivery to Your Home",
            description: "There are many products you will find in our shop, Choose your daily necessary product from our KachaBazar shop and get some special offers. See Our latest discounted products from here and get a special discount.",
            buttonName: "Download App",
            buttonLink: "#",
            imageDataUrl: "",
        },
        latestDiscountedProducts: {
            enabled: true,
            title: "Latest Discounted Products",
            description: "See Our latest discounted products below. Choose your daily needs from here and get a special discount with free shipping.",
            productsLimit: 18,
        },
        getYourDailyNeeds: {
            enabled: true,
            title: "Get Your Daily Needs From Our KachaBazar Store",
            description: "There are many products you will find in our shop, Choose your daily necessary product from our KachaBazar shop and get some special offers.",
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
            topDescription: "Behind TP Preneur is a team driven by a shared passion: transforming challenges into valuable business opportunities. We come from diverse backgrounds and expertise, yet unite to create impactful work, build an inclusive entrepreneurial ecosystem, and inspire one another to keep growing.",
            boxOne: {
                title: "Pedagogically Sound",
                subtitle: "Learning-first design",
                description: "Every product, media, and service is developed on learning theory, curriculum alignment, and instructional design.",
            },
            boxTwo: {
                title: "Young EdTech Builders",
                subtitle: "Student-crafted innovation",
                description: "A collaborative innovation developed by Educational Technology faculty and students, equipped with an understanding of e-learning trends, the latest curriculum, and digital media integration.",
            },
            boxThree: {
                title: "Innovation to Industry",
                subtitle: "Adaptive solutions",
                description: "Flexible multimedia, LMS, and digital teaching materials that connect campus work with the EdTech industry.",
            },
        },
        topContentRight: {
            enabled: true,
            imageDataUrl: "",
        },
        contentSection: {
            enabled: true,
            firstParagraph: "To become a center of innovation and entrepreneurship for Educational Technology students, producing high-quality, practical, and competitive digital learning media solutions for society.",
            secondParagraph: "Our mission focuses on collaborative creation, educational quality, edupreneurial growth, and accessible interactive learning solutions for contemporary education.",
            contentImageDataUrl: "",
        },
        ourTeam: {
            enabled: true,
            title: "Mission in Action",
            description: "Four operating commitments that keep TP Preneurs relevant, useful, and ready to grow.",
            members: [
                {
                    imageDataUrl: "",
                    title: "Collaborative Creation Space",
                    subTitle: "Providing a platform for students to develop creative ideas into tangible educational products.",
                },
                {
                    imageDataUrl: "",
                    title: "Educational Quality First",
                    subTitle: "Ensuring every product prioritizes learning effectiveness and targeted technology use.",
                },
                {
                    imageDataUrl: "",
                    title: "Edupreneurial Spirit",
                    subTitle: "Helping students manage, package, and market their work professionally.",
                },
                {
                    imageDataUrl: "",
                    title: "Learning Solutions",
                    subTitle: "Providing accessible interactive media that answers contemporary education challenges.",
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
    faqs: {
        pageHeader: {
            enabled: true,
            backgroundImageDataUrl: "",
            pageTitle: "FAQs",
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
            eyebrow: "PROMO & PENAWARAN SPESIAL",
            pageTitle: "Mega Offer Edupreneur",
            description: "Nikmati penawaran harga terbaik untuk produk kreatif dan karya inovasi mahasiswa.",
            backgroundImageDataUrl: "",
        },
        superDiscount: {
            enabled: true,
            activeCouponCode: "ALL",
        },
        dealsSection: {
            enabled: true,
            title: "Produk Promo Pilihan",
            description: "Karya inovasi dan produk edupreneur dengan diskon spesial.",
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
            title: "Email",
            email: "support@tppreneurs.com",
            text: "Respon cepat 1x24 jam",
        },
        callBox: {
            enabled: true,
            title: "Telepon",
            phone: "+62 811-444-2026",
            text: "Senin - Jumat, 09:00 - 17:00 WITA",
        },
        addressBox: {
            enabled: true,
            title: "Lokasi",
            address: "Jl. Tamalate No.1, Bonto Makkio, Kec. Rappocini, Kota Makassar, Sulawesi Selatan 90222",
        },
        middleLeftColumn: {
            enabled: true,
            imageDataUrl: "",
        },
        contactForm: {
            enabled: true,
            title: "Kirim Pesan",
            description: "Silakan kirimkan pertanyaan atau pesan Anda kepada kami.",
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
            sectionDescription: "Review items, coupon impact, and the final amount before you submit.",
            estimatedTotalLabel: "Estimated Total",
            itemCountSuffix: "Items",
            applyButtonLabel: "Apply",
            applyingButtonLabel: "Applying...",
            couponCodeLabel: "Coupon Code",
            couponCodePlaceholder: "Coupon Code",
            couponHelperText: "Use this single field for either a platform coupon or the linked store coupon.",
            itemPriceLabel: "Item Price",
            subTotalLabel: "Subtotal",
            shippingLabel: "Shipping",
            discountLabel: "Discount",
            taxLabel: "Tax",
            totalCostLabel: "TOTAL COST",
            postSubmitNotice: "After placing the order, you will be redirected to the payment page with a trackable order reference.",
            confirmationHelperText: "By placing this order, you confirm the contact and shipping details above.",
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
};
const isPlainObject = (value) => !!value && typeof value === "object" && !Array.isArray(value);
const normalizeLang = (value) => {
    const normalized = String(value || "en")
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9_-]/g, "");
    return normalized || "en";
};
const normalizeStoreSlug = (value) => String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "");
const cloneDefaults = () => JSON.parse(JSON.stringify(DEFAULT_CUSTOMIZATION));
const parseRawCustomizationRow = (raw) => {
    if (!raw)
        return {};
    try {
        const parsed = JSON.parse(raw);
        return isPlainObject(parsed) ? parsed : {};
    }
    catch {
        return {};
    }
};
const getCustomizationDraftPayload = (row) => row ? parseRawCustomizationRow(row.draftData ?? row.data) : {};
const getCustomizationLivePayload = (row) => row ? parseRawCustomizationRow(row.publishedData ?? row.data ?? row.draftData) : {};
const getCustomizationMeta = (row) => ({
    hasUnpublishedChanges: Boolean(row?.hasUnpublishedChanges),
    draftUpdatedAt: row?.draftUpdatedAt
        ? new Date(row.draftUpdatedAt).toISOString()
        : row?.updatedAt
            ? new Date(row.updatedAt).toISOString()
            : "",
    publishedAt: row?.publishedAt
        ? new Date(row.publishedAt).toISOString()
        : "",
    draftUpdatedBy: row?.draftUpdatedBy ?? null,
    publishedBy: row?.publishedBy ?? null,
});
const getActorUserId = (req) => Number(req.user?.id || 0) || null;
const mergeDeep = (base, source) => {
    if (!isPlainObject(base))
        return source;
    const output = { ...base };
    if (!isPlainObject(source))
        return output;
    for (const [key, sourceValue] of Object.entries(source)) {
        const baseValue = output[key];
        if (isPlainObject(baseValue) && isPlainObject(sourceValue)) {
            output[key] = mergeDeep(baseValue, sourceValue);
        }
        else {
            output[key] = sourceValue;
        }
    }
    return output;
};
const applySeoImageClearIntent = (mergedPayload, rawPayload) => {
    if (!isPlainObject(rawPayload?.seoSettings) || !isPlainObject(mergedPayload?.seoSettings)) {
        return mergedPayload;
    }
    const rawSeo = rawPayload.seoSettings;
    const mergedSeo = mergedPayload.seoSettings;
    if (Object.prototype.hasOwnProperty.call(rawSeo, "faviconDataUrl") &&
        toText(rawSeo.faviconDataUrl) === "") {
        mergedSeo.faviconDataUrl = "";
        mergedSeo.favicon = "";
        mergedSeo.faviconImage = "";
    }
    if (Object.prototype.hasOwnProperty.call(rawSeo, "metaImageDataUrl") &&
        toText(rawSeo.metaImageDataUrl) === "") {
        mergedSeo.metaImageDataUrl = "";
        mergedSeo.metaImage = "";
        mergedSeo.image = "";
    }
    return mergedPayload;
};
const clearSeoImageAliases = (seoSettings, aliases) => {
    aliases.forEach((alias) => {
        seoSettings[alias] = "";
    });
};
const applySeoMissingUploadFallbacks = (payload) => {
    if (!isPlainObject(payload?.seoSettings)) {
        return payload;
    }
    const seoSettings = payload.seoSettings;
    if (isMissingUploadAsset(firstText(seoSettings.faviconDataUrl, seoSettings.favicon, seoSettings.faviconImage))) {
        clearSeoImageAliases(seoSettings, ["faviconDataUrl", "favicon", "faviconImage"]);
    }
    if (isMissingUploadAsset(firstText(seoSettings.metaImageDataUrl, seoSettings.metaImage, seoSettings.image))) {
        clearSeoImageAliases(seoSettings, ["metaImageDataUrl", "metaImage", "image"]);
    }
    return payload;
};
const toText = (value, fallback = "") => {
    const normalized = String(value ?? "").trim();
    return normalized || fallback;
};
const firstText = (...values) => {
    for (const value of values) {
        const normalized = String(value ?? "").trim();
        if (normalized)
            return normalized;
    }
    return "";
};
const hasOwnValue = (source, key) => source && Object.prototype.hasOwnProperty.call(source, key);
const toExplicitTextField = (source, key, fallback = "") => {
    if (hasOwnValue(source, key))
        return String(source?.[key] ?? "").trim();
    return toText(source?.[key], fallback);
};
const toSliderText = (value, fallback = "", preserveEmpty = false) => {
    if (preserveEmpty && value != null)
        return String(value).trim();
    return toText(value, fallback);
};
const toBool = (value, fallback = false) => {
    if (typeof value === "boolean")
        return value;
    if (typeof value === "number")
        return value !== 0;
    if (typeof value === "string") {
        const normalized = value.trim().toLowerCase();
        if (["true", "1", "yes", "on"].includes(normalized))
            return true;
        if (["false", "0", "no", "off"].includes(normalized))
            return false;
    }
    return fallback;
};
const toPositiveInt = (value, fallback) => {
    const parsed = Number(value);
    if (!Number.isFinite(parsed))
        return fallback;
    const rounded = Math.round(parsed);
    return rounded > 0 ? rounded : fallback;
};
const normalizeCouponCodes = (value, fallback = []) => {
    const rawItems = Array.isArray(value)
        ? value
        : typeof value === "string"
            ? value.split(",")
            : [];
    const normalized = rawItems
        .map((item) => String(item ?? "").trim().toUpperCase())
        .filter(Boolean);
    if (normalized.length === 0) {
        return [...fallback];
    }
    return [...new Set(normalized)];
};
const normalizeFooterLinks = (value, fallback) => {
    const rawItems = Array.isArray(value) ? value : [];
    return fallback.map((fallbackItem, index) => {
        const sourceItem = index < rawItems.length && isPlainObject(rawItems[index])
            ? rawItems[index]
            : {};
        return {
            label: toText(sourceItem.label, fallbackItem.label),
            href: toText(sourceItem.href, fallbackItem.href),
        };
    });
};
const PRODUCT_SLUG_DESCRIPTION_KEYS = [
    "descriptionOne",
    "descriptionTwo",
    "descriptionThree",
    "descriptionFour",
    "descriptionFive",
    "descriptionSix",
    "descriptionSeven",
];
const normalizeRightBoxDescriptions = (value, fallback, legacySource = {}) => {
    const rawArray = Array.isArray(value) ? value : [];
    return fallback.map((fallbackValue, index) => {
        const fromArray = index < rawArray.length ? toText(rawArray[index], "") : "";
        const legacyKey = PRODUCT_SLUG_DESCRIPTION_KEYS[index];
        const fromLegacy = toText(legacySource[legacyKey], "");
        return toText(fromArray || fromLegacy, fallbackValue);
    });
};
const normalizeHome = (root) => {
    const defaults = cloneDefaults().home;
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
    const labels = mergeDeep(defaults.menuEditor.labels, labelsSource);
    const enabledDefaults = defaults.menuEditor.enabled;
    const mainSliderDefaults = defaults.mainSlider;
    const sliderFallbacks = mainSliderDefaults.sliders;
    const mainSliderSource = isPlainObject(homeCandidate.mainSlider)
        ? homeCandidate.mainSlider
        : isPlainObject(legacyHomeCandidate.mainSlider)
            ? legacyHomeCandidate.mainSlider
            : {};
    const sliderArray = Array.isArray(mainSliderSource.sliders)
        ? mainSliderSource.sliders
        : [];
    const sliders = sliderFallbacks.map((fallback, index) => {
        const order = index + 1;
        const nested = isPlainObject(sliderArray[index]) ? sliderArray[index] : {};
        const legacyNested = isPlainObject(mainSliderSource[`slider${order}`])
            ? mainSliderSource[`slider${order}`]
            : {};
        const hasExplicitSlide = Object.keys(nested).length > 0 ||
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
            imageDataUrl: toText(nested.imageDataUrl ??
                nested.image ??
                legacyNested.imageDataUrl ??
                legacyNested.image ??
                mainSliderSource[`slider${order}ImageDataUrl`] ??
                mainSliderSource[`slider${order}Image`] ??
                "", fallback.imageDataUrl),
            title: toSliderText(nested.title ??
                legacyNested.title ??
                mainSliderSource[`slider${order}Title`] ??
                "", titleFallback, hasExplicitSlide),
            description: toSliderText(nested.description ??
                legacyNested.description ??
                mainSliderSource[`slider${order}Description`] ??
                "", descriptionFallback, hasExplicitSlide),
            buttonName: toSliderText(nested.buttonName ??
                legacyNested.buttonName ??
                mainSliderSource[`slider${order}ButtonName`] ??
                "", buttonFallback, hasExplicitSlide),
            buttonLink: toSliderText(nested.buttonLink ??
                legacyNested.buttonLink ??
                mainSliderSource[`slider${order}ButtonLink`] ??
                "", linkFallback, hasExplicitSlide),
        };
    });
    const optionsSource = isPlainObject(mainSliderSource.options)
        ? mainSliderSource.options
        : {};
    const showArrows = toBool(optionsSource.showArrows ??
        mainSliderSource.showArrows ??
        mainSliderSource.leftAndRightArrows, mainSliderDefaults.options.showArrows);
    const showDots = toBool(optionsSource.showDots ??
        mainSliderSource.showDots ??
        mainSliderSource.bottomDots, mainSliderDefaults.options.showDots);
    const showBoth = toBool(optionsSource.showBoth ?? mainSliderSource.showBoth ?? mainSliderSource.both, showArrows && showDots);
    const normalizedMainSliderOptions = showBoth
        ? { showArrows: true, showDots: true, showBoth: true }
        : { showArrows, showDots, showBoth: false };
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
    const latestDiscountedProductsSource = isPlainObject(homeCandidate.latestDiscountedProducts)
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
    const enabled = {
        showCategories: toBool(enabledSource.showCategories, enabledDefaults.showCategories),
        showAboutUs: toBool(enabledSource.showAboutUs, enabledDefaults.showAboutUs),
        showContactUs: toBool(enabledSource.showContactUs, enabledDefaults.showContactUs),
        showOffers: toBool(enabledSource.showOffers, enabledDefaults.showOffers),
        showFaq: toBool(enabledSource.showFaq, enabledDefaults.showFaq),
        showPrivacyPolicy: toBool(enabledSource.showPrivacyPolicy, enabledDefaults.showPrivacyPolicy),
        showTermsAndConditions: toBool(enabledSource.showTermsAndConditions, enabledDefaults.showTermsAndConditions),
    };
    return {
        ...mergeDeep(defaults, homeCandidate),
        header: {
            ...defaults.header,
            headerText: toText(headerSource.headerText, defaults.header.headerText),
            phoneNumber: toText(headerSource.phoneNumber, defaults.header.phoneNumber),
            whatsAppLink: toText(headerSource.whatsAppLink, defaults.header.whatsAppLink),
            headerLogoUrl: toText(headerSource.headerLogoUrl ?? headerSource.logoDataUrl, defaults.header.headerLogoUrl),
            logoDataUrl: toText(headerSource.logoDataUrl ?? headerSource.headerLogoUrl, defaults.header.logoDataUrl),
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
            enabled: toBool(discountCouponBoxSource.enabled, defaults.discountCouponBox.enabled),
            title: toText(discountCouponBoxSource.title, defaults.discountCouponBox.title),
            activeCouponCodes: normalizeCouponCodes(discountCouponBoxSource.activeCouponCodes, defaults.discountCouponBox.activeCouponCodes),
        },
        promotionBanner: {
            ...defaults.promotionBanner,
            enabled: toBool(promotionBannerSource.enabled, defaults.promotionBanner.enabled),
            title: toText(promotionBannerSource.title, defaults.promotionBanner.title),
            subtitle: toText(promotionBannerSource.subtitle, defaults.promotionBanner.subtitle),
            description: toText(promotionBannerSource.description, defaults.promotionBanner.description),
            buttonName: toText(promotionBannerSource.buttonName, defaults.promotionBanner.buttonName),
            buttonLink: toText(promotionBannerSource.buttonLink, defaults.promotionBanner.buttonLink),
            imageDataUrl: toText(promotionBannerSource.imageDataUrl, ""),
            displayOn: toText(promotionBannerSource.displayOn, defaults.promotionBanner.displayOn),
            status: toText(promotionBannerSource.status, defaults.promotionBanner.status),
        },
        featuredCategories: {
            ...defaults.featuredCategories,
            enabled: toBool(featuredCategoriesSource.enabled, defaults.featuredCategories.enabled),
            title: toText(featuredCategoriesSource.title, defaults.featuredCategories.title),
            subtitle: toText(featuredCategoriesSource.subtitle, defaults.featuredCategories.subtitle),
            description: toText(featuredCategoriesSource.description, defaults.featuredCategories.description),
            source: toText(featuredCategoriesSource.source, defaults.featuredCategories.source),
            productsLimit: toPositiveInt(featuredCategoriesSource.productsLimit, defaults.featuredCategories.productsLimit),
            buttonName: toText(featuredCategoriesSource.buttonName, defaults.featuredCategories.buttonName),
            buttonLink: toText(featuredCategoriesSource.buttonLink, defaults.featuredCategories.buttonLink),
            displayStyle: toText(featuredCategoriesSource.displayStyle, defaults.featuredCategories.displayStyle),
            status: toText(featuredCategoriesSource.status, defaults.featuredCategories.status),
        },
        popularProducts: {
            ...defaults.popularProducts,
            enabled: toBool(popularProductsSource.enabled, defaults.popularProducts.enabled),
            title: toText(popularProductsSource.title, defaults.popularProducts.title),
            subtitle: toText(popularProductsSource.subtitle, defaults.popularProducts.subtitle),
            description: toText(popularProductsSource.description, defaults.popularProducts.description),
            source: toText(popularProductsSource.source, defaults.popularProducts.source),
            productsLimit: toPositiveInt(popularProductsSource.productsLimit, defaults.popularProducts.productsLimit),
            filterBy: toText(popularProductsSource.filterBy, defaults.popularProducts.filterBy),
            sortBy: toText(popularProductsSource.sortBy, defaults.popularProducts.sortBy),
            buttonName: toText(popularProductsSource.buttonName, defaults.popularProducts.buttonName),
            buttonLink: toText(popularProductsSource.buttonLink, defaults.popularProducts.buttonLink),
            status: toText(popularProductsSource.status, defaults.popularProducts.status),
        },
        quickDelivery: {
            ...defaults.quickDelivery,
            enabled: toBool(quickDeliverySource.enabled, defaults.quickDelivery.enabled),
            subTitle: toText(quickDeliverySource.subTitle, defaults.quickDelivery.subTitle),
            title: toText(quickDeliverySource.title, defaults.quickDelivery.title),
            description: toText(quickDeliverySource.description, defaults.quickDelivery.description),
            buttonName: toText(quickDeliverySource.buttonName, defaults.quickDelivery.buttonName),
            buttonLink: toText(quickDeliverySource.buttonLink, defaults.quickDelivery.buttonLink),
            imageDataUrl: toText(quickDeliverySource.imageDataUrl, ""),
        },
        latestDiscountedProducts: {
            ...defaults.latestDiscountedProducts,
            enabled: toBool(latestDiscountedProductsSource.enabled, defaults.latestDiscountedProducts.enabled),
            title: toText(latestDiscountedProductsSource.title, defaults.latestDiscountedProducts.title),
            description: toText(latestDiscountedProductsSource.description, defaults.latestDiscountedProducts.description),
            productsLimit: toPositiveInt(latestDiscountedProductsSource.productsLimit, defaults.latestDiscountedProducts.productsLimit),
        },
        getYourDailyNeeds: {
            ...defaults.getYourDailyNeeds,
            enabled: toBool(getYourDailyNeedsSource.enabled, defaults.getYourDailyNeeds.enabled),
            title: toText(getYourDailyNeedsSource.title, defaults.getYourDailyNeeds.title),
            description: toText(getYourDailyNeedsSource.description, defaults.getYourDailyNeeds.description),
            imageLeftDataUrl: toText(getYourDailyNeedsSource.imageLeftDataUrl, ""),
            imageRightDataUrl: toText(getYourDailyNeedsSource.imageRightDataUrl, ""),
            button1: {
                ...defaults.getYourDailyNeeds.button1,
                imageDataUrl: toText(getYourDailyNeedsButton1Source.imageDataUrl, ""),
                link: toText(getYourDailyNeedsButton1Source.link, defaults.getYourDailyNeeds.button1.link),
            },
            button2: {
                ...defaults.getYourDailyNeeds.button2,
                imageDataUrl: toText(getYourDailyNeedsButton2Source.imageDataUrl, ""),
                link: toText(getYourDailyNeedsButton2Source.link, defaults.getYourDailyNeeds.button2.link),
            },
        },
        featurePromoSection: {
            ...defaults.featurePromoSection,
            enabled: toBool(featurePromoSectionSource.enabled, defaults.featurePromoSection.enabled),
            freeShippingText: toText(featurePromoSectionSource.freeShippingText, defaults.featurePromoSection.freeShippingText),
            supportText: toText(featurePromoSectionSource.supportText, defaults.featurePromoSection.supportText),
            securePaymentText: toText(featurePromoSectionSource.securePaymentText, defaults.featurePromoSection.securePaymentText),
            latestOfferText: toText(featurePromoSectionSource.latestOfferText, defaults.featurePromoSection.latestOfferText),
        },
        footer: {
            ...defaults.footer,
            block1: {
                ...defaults.footer.block1,
                enabled: toBool(footerBlock1Source.enabled, defaults.footer.block1.enabled),
                title: toText(footerBlock1Source.title, defaults.footer.block1.title),
                links: normalizeFooterLinks(footerBlock1Source.links, defaults.footer.block1.links),
            },
            block2: {
                ...defaults.footer.block2,
                enabled: toBool(footerBlock2Source.enabled, defaults.footer.block2.enabled),
                title: toText(footerBlock2Source.title, defaults.footer.block2.title),
                links: normalizeFooterLinks(footerBlock2Source.links, defaults.footer.block2.links),
            },
            block3: {
                ...defaults.footer.block3,
                enabled: toBool(footerBlock3Source.enabled, defaults.footer.block3.enabled),
                title: toText(footerBlock3Source.title, defaults.footer.block3.title),
                links: normalizeFooterLinks(footerBlock3Source.links, defaults.footer.block3.links),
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
                enabled: toBool(footerSocialLinksSource.enabled, defaults.footer.socialLinks.enabled),
                facebook: toText(footerSocialLinksSource.facebook, defaults.footer.socialLinks.facebook),
                twitter: toText(footerSocialLinksSource.twitter, defaults.footer.socialLinks.twitter),
                pinterest: toText(footerSocialLinksSource.pinterest, defaults.footer.socialLinks.pinterest),
                linkedin: toText(footerSocialLinksSource.linkedin, defaults.footer.socialLinks.linkedin),
                whatsapp: toText(footerSocialLinksSource.whatsapp, defaults.footer.socialLinks.whatsapp),
            },
            paymentMethod: {
                ...defaults.footer.paymentMethod,
                enabled: toBool(footerPaymentMethodSource.enabled, defaults.footer.paymentMethod.enabled),
                imageDataUrl: toText(footerPaymentMethodSource.imageDataUrl, ""),
            },
            bottomContact: {
                ...defaults.footer.bottomContact,
                enabled: toBool(footerBottomContactSource.enabled, defaults.footer.bottomContact.enabled),
                contactNumber: toText(footerBottomContactSource.contactNumber, defaults.footer.bottomContact.contactNumber),
            },
        },
    };
};
const normalizeProductSlugPage = (root) => {
    const defaults = cloneDefaults().productSlugPage;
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
            descriptions: normalizeRightBoxDescriptions(rightBoxSource.descriptions, rightBoxDefaults.descriptions, rightBoxSource),
        },
    };
};
const normalizeSeoSettings = (root) => {
    const defaults = cloneDefaults().seoSettings;
    const source = isPlainObject(root.seoSettings)
        ? root.seoSettings
        : isPlainObject(root.seo)
            ? root.seo
            : {};
    return {
        ...defaults,
        ...source,
        faviconDataUrl: toText(firstText(source.faviconDataUrl, source.favicon, source.faviconImage), ""),
        metaTitle: toText(source.metaTitle, defaults.metaTitle),
        metaDescription: toText(source.metaDescription, defaults.metaDescription),
        metaUrl: toText(source.metaUrl, defaults.metaUrl),
        metaKeywords: toText(source.metaKeywords, defaults.metaKeywords),
        metaImageDataUrl: toText(firstText(source.metaImageDataUrl, source.metaImage, source.image), ""),
    };
};
const normalizeAboutUs = (root) => {
    const defaults = cloneDefaults().aboutUs;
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
            backgroundImageDataUrl: toText(pageHeaderSource.backgroundImageDataUrl ?? pageHeaderSource.backgroundImage ?? "", ""),
            pageTitle: toExplicitTextField(pageHeaderSource, "pageTitle", defaults.pageHeader.pageTitle),
        },
        topContentLeft: {
            ...defaults.topContentLeft,
            ...topContentLeftSource,
            enabled: toBool(topContentLeftSource.enabled, defaults.topContentLeft.enabled),
            topTitle: toExplicitTextField(topContentLeftSource, "topTitle", defaults.topContentLeft.topTitle),
            topDescription: toExplicitTextField(topContentLeftSource, "topDescription", defaults.topContentLeft.topDescription),
            boxOne: {
                ...defaults.topContentLeft.boxOne,
                ...boxOneSource,
                title: toExplicitTextField(boxOneSource, "title", defaults.topContentLeft.boxOne.title),
                subtitle: toExplicitTextField(boxOneSource, "subtitle", defaults.topContentLeft.boxOne.subtitle),
                description: toExplicitTextField(boxOneSource, "description", defaults.topContentLeft.boxOne.description),
            },
            boxTwo: {
                ...defaults.topContentLeft.boxTwo,
                ...boxTwoSource,
                title: toExplicitTextField(boxTwoSource, "title", defaults.topContentLeft.boxTwo.title),
                subtitle: toExplicitTextField(boxTwoSource, "subtitle", defaults.topContentLeft.boxTwo.subtitle),
                description: toExplicitTextField(boxTwoSource, "description", defaults.topContentLeft.boxTwo.description),
            },
            boxThree: {
                ...defaults.topContentLeft.boxThree,
                ...boxThreeSource,
                title: toExplicitTextField(boxThreeSource, "title", defaults.topContentLeft.boxThree.title),
                subtitle: toExplicitTextField(boxThreeSource, "subtitle", defaults.topContentLeft.boxThree.subtitle),
                description: toExplicitTextField(boxThreeSource, "description", defaults.topContentLeft.boxThree.description),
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
            firstParagraph: toExplicitTextField(contentSectionSource, "firstParagraph", defaults.contentSection.firstParagraph),
            secondParagraph: toExplicitTextField(contentSectionSource, "secondParagraph", defaults.contentSection.secondParagraph),
            contentImageDataUrl: toText(contentSectionSource.contentImageDataUrl ?? contentSectionSource.imageDataUrl ?? "", ""),
        },
        ourTeam: {
            ...defaults.ourTeam,
            ...ourTeamSource,
            enabled: toBool(ourTeamSource.enabled, defaults.ourTeam.enabled),
            title: toExplicitTextField(ourTeamSource, "title", defaults.ourTeam.title),
            description: toExplicitTextField(ourTeamSource, "description", defaults.ourTeam.description),
            members: defaults.ourTeam.members.map((fallbackMember, index) => {
                const sourceMember = index < teamMembersSource.length && isPlainObject(teamMembersSource[index])
                    ? teamMembersSource[index]
                    : {};
                const baseMember = hasExplicitTeamMembers
                    ? { imageDataUrl: "", title: "", subTitle: "" }
                    : fallbackMember;
                return {
                    ...baseMember,
                    ...sourceMember,
                    imageDataUrl: toText(sourceMember.imageDataUrl ?? sourceMember.image ?? "", ""),
                    title: toText(sourceMember.title, baseMember.title),
                    subTitle: toText(sourceMember.subTitle ?? sourceMember.subtitle, baseMember.subTitle),
                };
            }),
        },
    };
};
const decodeHtmlEntitiesIfNeeded = (raw) => {
    const str = String(raw ?? "").trim();
    if (!str)
        return "";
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
const normalizePolicyPage = (root, key) => {
    const defaults = cloneDefaults()[key];
    const source = isPlainObject(root[key]) ? root[key] : {};
    return {
        ...defaults,
        ...source,
        enabled: toBool(source.enabled, defaults.enabled),
        pageHeaderBackgroundDataUrl: toText(source.pageHeaderBackgroundDataUrl ??
            source.backgroundImageDataUrl ??
            source.backgroundImage ??
            "", ""),
        pageTitle: toText(source.pageTitle, defaults.pageTitle),
        pageTextHtml: decodeHtmlEntitiesIfNeeded(toText(source.pageTextHtml ?? source.pageText ?? source.contentHtml ?? source.content ?? "", defaults.pageTextHtml)),
    };
};
const normalizeFaqs = (root) => {
    const defaults = cloneDefaults().faqs;
    const source = isPlainObject(root.faqs)
        ? root.faqs
        : isPlainObject(root.faqPage)
            ? root.faqPage
            : {};
    const pageHeaderSource = isPlainObject(source.pageHeader) ? source.pageHeader : {};
    const leftColumnSource = isPlainObject(source.leftColumn) ? source.leftColumn : {};
    const contentSource = isPlainObject(source.content) ? source.content : {};
    const itemsSource = Array.isArray(contentSource.items) ? contentSource.items : [];
    return {
        ...defaults,
        ...source,
        pageHeader: {
            ...defaults.pageHeader,
            ...pageHeaderSource,
            enabled: toBool(pageHeaderSource.enabled, defaults.pageHeader.enabled),
            backgroundImageDataUrl: toText(pageHeaderSource.backgroundImageDataUrl ??
                pageHeaderSource.backgroundImage ??
                pageHeaderSource.imageDataUrl ??
                "", ""),
            pageTitle: toText(pageHeaderSource.pageTitle, defaults.pageHeader.pageTitle),
        },
        leftColumn: {
            ...defaults.leftColumn,
            ...leftColumnSource,
            enabled: toBool(leftColumnSource.enabled, defaults.leftColumn.enabled),
            leftImageDataUrl: toText(leftColumnSource.leftImageDataUrl ??
                leftColumnSource.imageDataUrl ??
                leftColumnSource.leftImage ??
                leftColumnSource.image ??
                "", ""),
        },
        content: {
            ...defaults.content,
            ...contentSource,
            enabled: toBool(contentSource.enabled, defaults.content.enabled),
            items: Array.from({ length: FAQS_ITEM_LENGTH }, (_, index) => {
                const fallbackItem = defaults.content.items[index];
                const sourceItem = index < itemsSource.length && isPlainObject(itemsSource[index])
                    ? itemsSource[index]
                    : {};
                return {
                    ...fallbackItem,
                    ...sourceItem,
                    title: toText(sourceItem.title ?? sourceItem.question, fallbackItem.title),
                    description: toText(sourceItem.description ?? sourceItem.answer, fallbackItem.description),
                };
            }),
        },
    };
};
const normalizeOffers = (root) => {
    const defaults = cloneDefaults().offers;
    const source = isPlainObject(root.offers) ? root.offers : {};
    const pageHeaderSource = isPlainObject(source.pageHeader) ? source.pageHeader : {};
    const superDiscountSource = isPlainObject(source.superDiscount)
        ? source.superDiscount
        : {};
    const dealsSectionSource = isPlainObject(source.dealsSection)
        ? source.dealsSection
        : {};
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
            backgroundImageDataUrl: toText(firstText(pageHeaderSource.backgroundImageDataUrl, pageHeaderSource.backgroundImage, pageHeaderSource.imageDataUrl, pageHeaderSource.image), ""),
        },
        superDiscount: {
            ...defaults.superDiscount,
            ...superDiscountSource,
            enabled: toBool(superDiscountSource.enabled, defaults.superDiscount.enabled),
            activeCouponCode: toText(superDiscountSource.activeCouponCode ?? superDiscountSource.couponCode ?? "", defaults.superDiscount.activeCouponCode).toUpperCase(),
        },
        dealsSection: {
            ...defaults.dealsSection,
            ...dealsSectionSource,
            enabled: toBool(dealsSectionSource.enabled, defaults.dealsSection.enabled),
            title: toText(dealsSectionSource.title, defaults.dealsSection.title),
            description: toText(dealsSectionSource.description, defaults.dealsSection.description),
        },
    };
};
const normalizeContactUs = (root) => {
    const defaults = cloneDefaults().contactUs;
    const source = isPlainObject(root.contactUs) ? root.contactUs : {};
    const pageHeaderSource = isPlainObject(source.pageHeader) ? source.pageHeader : {};
    const emailBoxSource = isPlainObject(source.emailBox) ? source.emailBox : {};
    const callBoxSource = isPlainObject(source.callBox) ? source.callBox : {};
    const addressBoxSource = isPlainObject(source.addressBox) ? source.addressBox : {};
    const middleLeftColumnSource = isPlainObject(source.middleLeftColumn)
        ? source.middleLeftColumn
        : {};
    const contactFormSource = isPlainObject(source.contactForm) ? source.contactForm : {};
    return {
        ...defaults,
        ...source,
        pageHeader: {
            ...defaults.pageHeader,
            ...pageHeaderSource,
            enabled: toBool(pageHeaderSource.enabled, defaults.pageHeader.enabled),
            backgroundImageDataUrl: toText(pageHeaderSource.backgroundImageDataUrl ??
                pageHeaderSource.backgroundImage ??
                pageHeaderSource.imageDataUrl ??
                "", ""),
            pageTitle: toText(pageHeaderSource.pageTitle, defaults.pageHeader.pageTitle),
        },
        emailBox: {
            ...defaults.emailBox,
            ...emailBoxSource,
            enabled: toBool(emailBoxSource.enabled, defaults.emailBox.enabled),
            title: toText(emailBoxSource.title, defaults.emailBox.title),
            email: toText(emailBoxSource.email, defaults.emailBox.email),
            text: toText(emailBoxSource.text, defaults.emailBox.text),
        },
        callBox: {
            ...defaults.callBox,
            ...callBoxSource,
            enabled: toBool(callBoxSource.enabled, defaults.callBox.enabled),
            title: toText(callBoxSource.title, defaults.callBox.title),
            phone: toText(callBoxSource.phone, defaults.callBox.phone),
            text: toText(callBoxSource.text, defaults.callBox.text),
        },
        addressBox: {
            ...defaults.addressBox,
            ...addressBoxSource,
            enabled: toBool(addressBoxSource.enabled, defaults.addressBox.enabled),
            title: toText(addressBoxSource.title, defaults.addressBox.title),
            address: toText(addressBoxSource.address, defaults.addressBox.address),
        },
        middleLeftColumn: {
            ...defaults.middleLeftColumn,
            ...middleLeftColumnSource,
            enabled: toBool(middleLeftColumnSource.enabled, defaults.middleLeftColumn.enabled),
            imageDataUrl: toText(middleLeftColumnSource.imageDataUrl ?? middleLeftColumnSource.image ?? "", ""),
        },
        contactForm: {
            ...defaults.contactForm,
            ...contactFormSource,
            enabled: toBool(contactFormSource.enabled, defaults.contactForm.enabled),
            title: toText(contactFormSource.title, defaults.contactForm.title),
            description: toText(contactFormSource.description, defaults.contactForm.description),
        },
    };
};
const normalizeCheckout = (root) => {
    const defaults = cloneDefaults().checkout;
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
    const normalizeCheckoutButtonLabel = (value, fallback) => {
        const normalized = toText(value, fallback);
        const lowered = normalized.toLowerCase();
        if (lowered === "continue shipping")
            return defaults.buttons.continueButtonLabel;
        if (lowered === "confirm order")
            return defaults.buttons.confirmButtonLabel;
        return normalized;
    };
    const normalizeCheckoutSectionTitle = (value, fallback) => {
        const normalized = toText(value, fallback);
        return normalized.toLowerCase() === "cart item section"
            ? defaults.cartItemSection.sectionTitle
            : normalized;
    };
    const normalizeCheckoutSubtotalLabel = (value, fallback) => {
        const normalized = toText(value, fallback);
        return normalized.toLowerCase() === "sub total"
            ? defaults.cartItemSection.subTotalLabel
            : normalized;
    };
    const normalizeCheckoutTotalLabel = (value, fallback) => {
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
            sectionTitle: toText(personalDetailsSource.sectionTitle, defaults.personalDetails.sectionTitle),
            sectionHint: toText(personalDetailsSource.sectionHint, defaults.personalDetails.sectionHint),
            firstNameLabel: toText(personalDetailsSource.firstNameLabel, defaults.personalDetails.firstNameLabel),
            lastNameLabel: toText(personalDetailsSource.lastNameLabel, defaults.personalDetails.lastNameLabel),
            emailLabel: toText(personalDetailsSource.emailLabel, defaults.personalDetails.emailLabel),
            phoneLabel: toText(personalDetailsSource.phoneLabel, defaults.personalDetails.phoneLabel),
            firstNamePlaceholder: toText(personalDetailsSource.firstNamePlaceholder, defaults.personalDetails.firstNamePlaceholder),
            lastNamePlaceholder: toText(personalDetailsSource.lastNamePlaceholder, defaults.personalDetails.lastNamePlaceholder),
            emailPlaceholder: toText(personalDetailsSource.emailPlaceholder, defaults.personalDetails.emailPlaceholder),
            phonePlaceholder: toText(personalDetailsSource.phonePlaceholder, defaults.personalDetails.phonePlaceholder),
        },
        shippingDetails: {
            ...defaults.shippingDetails,
            ...shippingDetailsSource,
            sectionTitle: toText(shippingDetailsSource.sectionTitle, defaults.shippingDetails.sectionTitle),
            sectionHint: toText(shippingDetailsSource.sectionHint, defaults.shippingDetails.sectionHint),
            provinceLabel: toText(shippingDetailsSource.provinceLabel ?? shippingDetailsSource.countryLabel, defaults.shippingDetails.provinceLabel),
            cityLabel: toText(shippingDetailsSource.cityLabel, defaults.shippingDetails.cityLabel),
            districtLabel: toText(shippingDetailsSource.districtLabel, defaults.shippingDetails.districtLabel),
            postalCodeLabel: toText(shippingDetailsSource.postalCodeLabel ?? shippingDetailsSource.zipLabel, defaults.shippingDetails.postalCodeLabel),
            streetNameLabel: toText(shippingDetailsSource.streetNameLabel ?? shippingDetailsSource.streetAddressLabel, defaults.shippingDetails.streetNameLabel),
            houseNumberLabel: toText(shippingDetailsSource.houseNumberLabel, defaults.shippingDetails.houseNumberLabel),
            buildingLabel: toText(shippingDetailsSource.buildingLabel, defaults.shippingDetails.buildingLabel),
            otherDetailsLabel: toText(shippingDetailsSource.otherDetailsLabel, defaults.shippingDetails.otherDetailsLabel),
            provincePlaceholder: toText(shippingDetailsSource.provincePlaceholder ??
                shippingDetailsSource.countryPlaceholder, defaults.shippingDetails.provincePlaceholder),
            cityPlaceholder: toText(shippingDetailsSource.cityPlaceholder, defaults.shippingDetails.cityPlaceholder),
            districtPlaceholder: toText(shippingDetailsSource.districtPlaceholder, defaults.shippingDetails.districtPlaceholder),
            postalCodePlaceholder: toText(shippingDetailsSource.postalCodePlaceholder ??
                shippingDetailsSource.zipPlaceholder, defaults.shippingDetails.postalCodePlaceholder),
            streetNamePlaceholder: toText(shippingDetailsSource.streetNamePlaceholder ??
                shippingDetailsSource.streetAddressPlaceholder, defaults.shippingDetails.streetNamePlaceholder),
            houseNumberPlaceholder: toText(shippingDetailsSource.houseNumberPlaceholder, defaults.shippingDetails.houseNumberPlaceholder),
            buildingPlaceholder: toText(shippingDetailsSource.buildingPlaceholder, defaults.shippingDetails.buildingPlaceholder),
            otherDetailsPlaceholder: toText(shippingDetailsSource.otherDetailsPlaceholder, defaults.shippingDetails.otherDetailsPlaceholder),
            defaultShippingToggleLabel: toText(shippingDetailsSource.defaultShippingToggleLabel, defaults.shippingDetails.defaultShippingToggleLabel),
            defaultShippingToggleEnabledLabel: toText(shippingDetailsSource.defaultShippingToggleEnabledLabel, defaults.shippingDetails.defaultShippingToggleEnabledLabel),
            defaultShippingToggleDisabledLabel: toText(shippingDetailsSource.defaultShippingToggleDisabledLabel, defaults.shippingDetails.defaultShippingToggleDisabledLabel),
            defaultShippingLoadingLabel: toText(shippingDetailsSource.defaultShippingLoadingLabel, defaults.shippingDetails.defaultShippingLoadingLabel),
            paymentMethodLabel: toText(shippingDetailsSource.paymentMethodLabel, defaults.shippingDetails.paymentMethodLabel),
            paymentMethodPlaceholder: toText(shippingDetailsSource.paymentMethodPlaceholder, defaults.shippingDetails.paymentMethodPlaceholder),
        },
        buttons: {
            ...defaults.buttons,
            ...buttonsSource,
            continueButtonLabel: normalizeCheckoutButtonLabel(buttonsSource.continueButtonLabel, defaults.buttons.continueButtonLabel),
            confirmButtonLabel: normalizeCheckoutButtonLabel(buttonsSource.confirmButtonLabel, defaults.buttons.confirmButtonLabel),
            processingButtonLabel: toText(buttonsSource.processingButtonLabel, defaults.buttons.processingButtonLabel),
        },
        cartItemSection: {
            ...defaults.cartItemSection,
            ...cartItemSectionSource,
            sectionTitle: normalizeCheckoutSectionTitle(cartItemSectionSource.sectionTitle, defaults.cartItemSection.sectionTitle),
            orderSummaryLabel: toText(cartItemSectionSource.orderSummaryLabel, defaults.cartItemSection.orderSummaryLabel),
            sectionDescription: toText(cartItemSectionSource.sectionDescription, defaults.cartItemSection.sectionDescription),
            estimatedTotalLabel: toText(cartItemSectionSource.estimatedTotalLabel, defaults.cartItemSection.estimatedTotalLabel),
            itemCountSuffix: toText(cartItemSectionSource.itemCountSuffix, defaults.cartItemSection.itemCountSuffix),
            applyButtonLabel: toText(cartItemSectionSource.applyButtonLabel, defaults.cartItemSection.applyButtonLabel),
            applyingButtonLabel: toText(cartItemSectionSource.applyingButtonLabel, defaults.cartItemSection.applyingButtonLabel),
            couponCodeLabel: toText(cartItemSectionSource.couponCodeLabel, defaults.cartItemSection.couponCodeLabel),
            couponCodePlaceholder: toText(cartItemSectionSource.couponCodePlaceholder, defaults.cartItemSection.couponCodePlaceholder),
            couponHelperText: toText(cartItemSectionSource.couponHelperText, defaults.cartItemSection.couponHelperText),
            itemPriceLabel: toText(cartItemSectionSource.itemPriceLabel, defaults.cartItemSection.itemPriceLabel),
            subTotalLabel: normalizeCheckoutSubtotalLabel(cartItemSectionSource.subTotalLabel, defaults.cartItemSection.subTotalLabel),
            shippingLabel: toText(cartItemSectionSource.shippingLabel, defaults.cartItemSection.shippingLabel),
            discountLabel: toText(cartItemSectionSource.discountLabel, defaults.cartItemSection.discountLabel),
            taxLabel: toText(cartItemSectionSource.taxLabel, defaults.cartItemSection.taxLabel),
            totalCostLabel: normalizeCheckoutTotalLabel(cartItemSectionSource.totalCostLabel, defaults.cartItemSection.totalCostLabel),
            postSubmitNotice: toText(cartItemSectionSource.postSubmitNotice, defaults.cartItemSection.postSubmitNotice),
            confirmationHelperText: toText(cartItemSectionSource.confirmationHelperText, defaults.cartItemSection.confirmationHelperText),
            summaryReadyHint: toText(cartItemSectionSource.summaryReadyHint, defaults.cartItemSection.summaryReadyHint),
            submitNextLabel: toText(cartItemSectionSource.submitNextLabel, defaults.cartItemSection.submitNextLabel),
            previewFirstLabel: toText(cartItemSectionSource.previewFirstLabel, defaults.cartItemSection.previewFirstLabel),
        },
    };
};
const normalizeDashboardSetting = (root) => {
    const defaults = cloneDefaults().dashboardSetting;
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
            sectionTitle: toText(dashboardSource.sectionTitle, defaults.dashboard.sectionTitle),
            invoiceMessageFirstPartLabel: toText(dashboardSource.invoiceMessageFirstPartLabel, defaults.dashboard.invoiceMessageFirstPartLabel),
            invoiceMessageFirstPartValue: toText(dashboardSource.invoiceMessageFirstPartValue, defaults.dashboard.invoiceMessageFirstPartValue),
            invoiceMessageLastPartLabel: toText(dashboardSource.invoiceMessageLastPartLabel, defaults.dashboard.invoiceMessageLastPartLabel),
            invoiceMessageLastPartValue: toText(dashboardSource.invoiceMessageLastPartValue, defaults.dashboard.invoiceMessageLastPartValue),
            printButtonLabel: toText(dashboardSource.printButtonLabel, defaults.dashboard.printButtonLabel),
            printButtonValue: toText(dashboardSource.printButtonValue, defaults.dashboard.printButtonValue),
            downloadButtonLabel: toText(dashboardSource.downloadButtonLabel, defaults.dashboard.downloadButtonLabel),
            downloadButtonValue: toText(dashboardSource.downloadButtonValue, defaults.dashboard.downloadButtonValue),
            dashboardLabel: toText(dashboardSource.dashboardLabel, defaults.dashboard.dashboardLabel),
            totalOrdersLabel: toText(dashboardSource.totalOrdersLabel, defaults.dashboard.totalOrdersLabel),
            pendingOrderLabel: toText(dashboardSource.pendingOrderLabel, defaults.dashboard.pendingOrderLabel),
            pendingOrderValue: toText(dashboardSource.pendingOrderValue, defaults.dashboard.pendingOrderValue),
            processingOrderLabel: toText(dashboardSource.processingOrderLabel, defaults.dashboard.processingOrderLabel),
            processingOrderValue: toText(dashboardSource.processingOrderValue, defaults.dashboard.processingOrderValue),
            completeOrderLabel: toText(dashboardSource.completeOrderLabel, defaults.dashboard.completeOrderLabel),
            completeOrderValue: toText(dashboardSource.completeOrderValue, defaults.dashboard.completeOrderValue),
            recentOrderLabel: toText(dashboardSource.recentOrderLabel, defaults.dashboard.recentOrderLabel),
            recentOrderValue: toText(dashboardSource.recentOrderValue, defaults.dashboard.recentOrderValue),
            myOrderLabel: toText(dashboardSource.myOrderLabel, defaults.dashboard.myOrderLabel),
            myOrderValue: toText(dashboardSource.myOrderValue, defaults.dashboard.myOrderValue),
        },
        updateProfile: {
            ...defaults.updateProfile,
            ...updateProfileSource,
            sectionTitleLabel: toText(updateProfileSource.sectionTitleLabel, defaults.updateProfile.sectionTitleLabel),
            sectionTitleValue: toText(updateProfileSource.sectionTitleValue, defaults.updateProfile.sectionTitleValue),
            fullNameLabel: toText(updateProfileSource.fullNameLabel, defaults.updateProfile.fullNameLabel),
            addressLabel: toText(updateProfileSource.addressLabel, defaults.updateProfile.addressLabel),
            phoneMobileLabel: toText(updateProfileSource.phoneMobileLabel, defaults.updateProfile.phoneMobileLabel),
            emailAddressLabel: toText(updateProfileSource.emailAddressLabel, defaults.updateProfile.emailAddressLabel),
            updateButtonLabel: toText(updateProfileSource.updateButtonLabel, defaults.updateProfile.updateButtonLabel),
            updateButtonValue: toText(updateProfileSource.updateButtonValue, defaults.updateProfile.updateButtonValue),
            currentPasswordLabel: toText(updateProfileSource.currentPasswordLabel, defaults.updateProfile.currentPasswordLabel),
            newPasswordLabel: toText(updateProfileSource.newPasswordLabel, defaults.updateProfile.newPasswordLabel),
            changePasswordLabel: toText(updateProfileSource.changePasswordLabel, defaults.updateProfile.changePasswordLabel),
        },
    };
};
const ensureStoreCustomizationsTable = async () => {
    await sequelize.query(`
    CREATE TABLE IF NOT EXISTS store_customizations (
      id INT UNSIGNED NOT NULL AUTO_INCREMENT,
      lang VARCHAR(16) NOT NULL,
      data LONGTEXT NULL,
      draftData LONGTEXT NULL,
      publishedData LONGTEXT NULL,
      hasUnpublishedChanges TINYINT(1) NOT NULL DEFAULT 0,
      draftUpdatedAt DATETIME NULL,
      publishedAt DATETIME NULL,
      draftUpdatedBy INT UNSIGNED NULL,
      publishedBy INT UNSIGNED NULL,
      createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      UNIQUE KEY uq_store_customizations_lang (lang)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
    const ensureColumn = async (columnName, definition) => {
        const rows = (await sequelize.query(`
        SELECT COLUMN_NAME
        FROM information_schema.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE()
          AND TABLE_NAME = 'store_customizations'
          AND COLUMN_NAME = :columnName
        LIMIT 1
      `, { type: QueryTypes.SELECT, replacements: { columnName } }));
        if (rows.length > 0)
            return;
        await sequelize.query(`ALTER TABLE store_customizations ADD COLUMN ${definition}`);
    };
    await ensureColumn("draftData", "draftData LONGTEXT NULL AFTER data");
    await ensureColumn("publishedData", "publishedData LONGTEXT NULL AFTER draftData");
    await ensureColumn("hasUnpublishedChanges", "hasUnpublishedChanges TINYINT(1) NOT NULL DEFAULT 0 AFTER publishedData");
    await ensureColumn("draftUpdatedAt", "draftUpdatedAt DATETIME NULL AFTER hasUnpublishedChanges");
    await ensureColumn("publishedAt", "publishedAt DATETIME NULL AFTER draftUpdatedAt");
    await ensureColumn("draftUpdatedBy", "draftUpdatedBy INT UNSIGNED NULL AFTER publishedAt");
    await ensureColumn("publishedBy", "publishedBy INT UNSIGNED NULL AFTER draftUpdatedBy");
    await sequelize.query(`
    UPDATE store_customizations
    SET
      draftData = CASE
        WHEN draftData IS NULL THEN data
        ELSE draftData
      END,
      publishedData = CASE
        WHEN publishedData IS NULL THEN data
        ELSE publishedData
      END,
      draftUpdatedAt = CASE
        WHEN draftUpdatedAt IS NULL THEN updatedAt
        ELSE draftUpdatedAt
      END,
      publishedAt = CASE
        WHEN publishedAt IS NULL AND data IS NOT NULL THEN updatedAt
        ELSE publishedAt
      END
    WHERE draftData IS NULL
       OR publishedData IS NULL
       OR draftUpdatedAt IS NULL
       OR (publishedAt IS NULL AND data IS NOT NULL)
  `);
};
const getCustomizationRow = async (lang) => {
    const rows = (await sequelize.query(`
      SELECT
        id,
        lang,
        data,
        draftData,
        publishedData,
        hasUnpublishedChanges,
        draftUpdatedAt,
        publishedAt,
        draftUpdatedBy,
        publishedBy,
        createdAt,
        updatedAt
      FROM store_customizations
      WHERE lang = :lang
      LIMIT 1
    `, { type: QueryTypes.SELECT, replacements: { lang } }));
    return rows[0] || null;
};
const upsertInitialCustomization = async (lang, payload) => {
    const serialized = JSON.stringify(payload);
    await sequelize.query(`
      INSERT INTO store_customizations (
        lang,
        data,
        draftData,
        publishedData,
        hasUnpublishedChanges,
        draftUpdatedAt,
        publishedAt,
        createdAt,
        updatedAt
      )
      VALUES (:lang, :data, :data, :data, 0, NOW(), NOW(), NOW(), NOW())
      ON DUPLICATE KEY UPDATE
        draftData = COALESCE(draftData, VALUES(draftData)),
        publishedData = COALESCE(publishedData, VALUES(publishedData)),
        data = COALESCE(data, VALUES(data)),
        updatedAt = NOW()
    `, { replacements: { lang, data: serialized } });
};
const upsertDraftCustomization = async (lang, payload, actorUserId = null) => {
    const serialized = JSON.stringify(payload);
    await sequelize.query(`
      INSERT INTO store_customizations (
        lang,
        draftData,
        hasUnpublishedChanges,
        draftUpdatedAt,
        draftUpdatedBy,
        createdAt,
        updatedAt
      )
      VALUES (:lang, :draftData, 1, NOW(), :actorUserId, NOW(), NOW())
      ON DUPLICATE KEY UPDATE
        draftData = VALUES(draftData),
        hasUnpublishedChanges = 1,
        draftUpdatedAt = NOW(),
        draftUpdatedBy = VALUES(draftUpdatedBy),
        updatedAt = NOW()
    `, { replacements: { lang, draftData: serialized, actorUserId } });
};
const upsertPublishedCustomization = async (lang, payload, actorUserId = null) => {
    const serialized = JSON.stringify(payload);
    await sequelize.query(`
      INSERT INTO store_customizations (
        lang,
        data,
        draftData,
        publishedData,
        hasUnpublishedChanges,
        draftUpdatedAt,
        publishedAt,
        draftUpdatedBy,
        publishedBy,
        createdAt,
        updatedAt
      )
      VALUES (:lang, :data, :data, :data, 0, NOW(), NOW(), :actorUserId, :actorUserId, NOW(), NOW())
      ON DUPLICATE KEY UPDATE
        data = VALUES(data),
        draftData = VALUES(draftData),
        publishedData = VALUES(publishedData),
        hasUnpublishedChanges = 0,
        draftUpdatedAt = NOW(),
        publishedAt = NOW(),
        draftUpdatedBy = VALUES(draftUpdatedBy),
        publishedBy = VALUES(publishedBy),
        updatedAt = NOW()
    `, { replacements: { lang, data: serialized, actorUserId } });
};
const headerLogoUploadDir = path.resolve(process.cwd(), process.env.UPLOAD_DIR || "uploads", "store");
fs.mkdirSync(headerLogoUploadDir, { recursive: true });
const headerLogoMulter = multer({
    storage: multer.diskStorage({
        destination: (_req, _file, cb) => cb(null, headerLogoUploadDir),
        filename: (_req, file, cb) => {
            const ext = path.extname(file.originalname || "").toLowerCase() || ".png";
            const safeExt = [".png", ".jpg", ".jpeg", ".webp"].includes(ext) ? ext : ".png";
            const fileName = `header-logo-${Date.now()}-${Math.random()
                .toString(36)
                .slice(2, 9)}${safeExt}`;
            cb(null, fileName);
        },
    }),
    fileFilter: (_req, file, cb) => {
        const acceptedMimeTypes = new Set(["image/png", "image/jpeg", "image/webp"]);
        if (!acceptedMimeTypes.has(String(file.mimetype || "").toLowerCase())) {
            cb(new Error("Only PNG, JPEG, and WEBP images are allowed."));
            return;
        }
        cb(null, true);
    },
    limits: {
        fileSize: 1024 * 1024, // 1MB
    },
});
// GET /api/admin/store/customization/header?lang=en
// Response contract: { success: true, data: { language, headerText, phoneNumber, whatsAppLink, headerLogoUrl, updatedAt } }
router.get("/header", async (req, res, next) => {
    try {
        await ensureStoreCustomizationsTable();
        const lang = normalizeLang(req.query?.lang);
        let row = await getCustomizationRow(lang);
        let payload = row ? parseRowData(row.draftData ?? row.data) : sanitizeCustomization({});
        if (!row) {
            await upsertInitialCustomization(lang, payload);
            row = await getCustomizationRow(lang);
            payload = row ? parseRowData(row.draftData ?? row.data) : payload;
        }
        return res.json({
            success: true,
            data: extractHeaderSettings(lang, payload, row?.draftUpdatedAt ?? row?.updatedAt),
        });
    }
    catch (error) {
        return next(error);
    }
});
// PUT /api/admin/store/customization/header
// Accepts language from body.language or query.lang (defaults to "en" when empty)
router.put("/header", async (req, res, next) => {
    try {
        await ensureStoreCustomizationsTable();
        const lang = normalizeLang(req.body?.language ?? req.query?.lang);
        const rawPayload = isPlainObject(req.body?.header) ? req.body.header : req.body;
        if (!isPlainObject(rawPayload)) {
            return res.status(400).json({
                success: false,
                message: "Body must be an object",
            });
        }
        const existing = await getCustomizationRow(lang);
        const existingPayload = existing
            ? sanitizeCustomization(getCustomizationLivePayload(existing))
            : sanitizeCustomization({});
        const defaults = cloneDefaults().home.header;
        const hasWhatsAppLinkField = Object.prototype.hasOwnProperty.call(rawPayload, "whatsAppLink");
        const nextWhatsAppLink = hasWhatsAppLinkField
            ? toText(rawPayload.whatsAppLink)
            : toText(existingPayload?.home?.header?.whatsAppLink, defaults.whatsAppLink);
        if (!isSafeWhatsAppLink(nextWhatsAppLink)) {
            return res.status(400).json({
                success: false,
                message: WHATSAPP_LINK_ERROR_MESSAGE,
            });
        }
        const headerLogoUrl = toText(rawPayload.headerLogoUrl ?? rawPayload.logoDataUrl, toText(existingPayload?.home?.header?.headerLogoUrl ?? existingPayload?.home?.header?.logoDataUrl, defaults.headerLogoUrl));
        const nextPayload = sanitizeCustomization({
            ...existingPayload,
            home: {
                ...existingPayload.home,
                header: {
                    ...existingPayload.home?.header,
                    headerText: toText(rawPayload.headerText, toText(existingPayload?.home?.header?.headerText, defaults.headerText)),
                    phoneNumber: toText(rawPayload.phoneNumber, toText(existingPayload?.home?.header?.phoneNumber, defaults.phoneNumber)),
                    whatsAppLink: nextWhatsAppLink,
                    headerLogoUrl,
                    logoDataUrl: headerLogoUrl,
                },
            },
        });
        await upsertPublishedCustomization(lang, nextPayload, getActorUserId(req));
        const updatedRow = await getCustomizationRow(lang);
        return res.json({
            success: true,
            data: extractHeaderSettings(lang, nextPayload, updatedRow?.publishedAt ?? updatedRow?.updatedAt),
        });
    }
    catch (error) {
        return next(error);
    }
});
// POST /api/admin/store/customization/header/logo
router.post("/header/logo", (req, res, next) => {
    headerLogoMulter.single("file")(req, res, async (error) => {
        if (error) {
            return res.status(400).json({
                success: false,
                message: error?.message || "Failed to upload logo.",
            });
        }
        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: "No file uploaded.",
            });
        }
        const lang = normalizeLang(req.body?.language ?? req.query?.lang);
        const headerLogoUrl = `/uploads/store/${req.file.filename}`;
        try {
            await ensureStoreCustomizationsTable();
            const existing = await getCustomizationRow(lang);
            const existingPayload = existing
                ? sanitizeCustomization(getCustomizationLivePayload(existing))
                : sanitizeCustomization({});
            const nextPayload = sanitizeCustomization({
                ...existingPayload,
                home: {
                    ...existingPayload.home,
                    header: {
                        ...existingPayload.home?.header,
                        headerLogoUrl,
                        logoDataUrl: headerLogoUrl,
                    },
                },
            });
            await upsertPublishedCustomization(lang, nextPayload, getActorUserId(req));
            const updatedRow = await getCustomizationRow(lang);
            return res.json({
                success: true,
                data: extractHeaderSettings(lang, nextPayload, updatedRow?.publishedAt ?? updatedRow?.updatedAt),
            });
        }
        catch (uploadPersistError) {
            return next(uploadPersistError);
        }
    });
});
// GET /api/admin/store/customization?lang=en
router.get("/", async (req, res, next) => {
    try {
        await ensureStoreCustomizationsTable();
        const lang = normalizeLang(req.query?.lang);
        let existing = await getCustomizationRow(lang);
        const initialPayload = existing
            ? applySeoMissingUploadFallbacks(sanitizeCustomization(getCustomizationDraftPayload(existing), lang))
            : sanitizeCustomization({}, lang);
        if (!existing) {
            await upsertInitialCustomization(lang, initialPayload);
            existing = await getCustomizationRow(lang);
        }
        let payload = existing
            ? applySeoMissingUploadFallbacks(sanitizeCustomization(getCustomizationDraftPayload(existing), lang))
            : initialPayload;
        if (lang === "en") {
            const idRow = await getCustomizationRow("id");
            if (idRow) {
                const idDraftPayload = sanitizeCustomization(getCustomizationDraftPayload(idRow), "id");
                payload = syncAboutUsMediaFromIndonesian(payload, idDraftPayload, {
                    mirrorClears: false,
                });
            }
        }
        return res.json({
            success: true,
            data: {
                lang,
                customization: payload,
                meta: getCustomizationMeta(existing),
            },
        });
    }
    catch (error) {
        return next(error);
    }
});
const readCustomizationPayloadFromRequest = (req) => isPlainObject(req.body?.customization) ? req.body.customization : req.body;
const MIME_BY_EXT = {
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".gif": "image/gif",
};
const inlineLocalUploadAsDataUrl = (rawValue) => {
    const value = toText(rawValue);
    if (!value || value.startsWith("data:image/"))
        return value;
    if (!value.startsWith("/uploads/"))
        return value;
    const relPath = value.replace(/^\/uploads\/+/, "");
    if (!relPath || relPath.includes(".."))
        return value;
    const ext = path.extname(relPath).toLowerCase();
    const mime = MIME_BY_EXT[ext];
    if (!mime)
        return value;
    const candidateDirs = [
        path.resolve(process.cwd(), process.env.UPLOAD_DIR || "uploads"),
        path.resolve(process.cwd(), "server/uploads"),
        path.resolve(process.cwd(), "server/public/uploads"),
        path.resolve(process.cwd(), "public/uploads"),
    ];
    for (const baseDir of candidateDirs) {
        try {
            const fullPath = path.resolve(baseDir, relPath);
            if (!fullPath.startsWith(baseDir))
                continue;
            if (!fs.existsSync(fullPath))
                continue;
            const stat = fs.statSync(fullPath);
            if (!stat.isFile() || stat.size <= 0 || stat.size > 2.5 * 1024 * 1024)
                continue;
            const buffer = fs.readFileSync(fullPath);
            return `data:${mime};base64,${buffer.toString("base64")}`;
        }
        catch {
            // Try next candidate directory
        }
    }
    return value;
};
const ensureAboutUsImagesPersistedInDb = (payload) => {
    if (!isPlainObject(payload?.aboutUs))
        return payload;
    const aboutUs = payload.aboutUs;
    if (isPlainObject(aboutUs.pageHeader) && aboutUs.pageHeader.backgroundImageDataUrl) {
        aboutUs.pageHeader.backgroundImageDataUrl = inlineLocalUploadAsDataUrl(aboutUs.pageHeader.backgroundImageDataUrl);
    }
    if (isPlainObject(aboutUs.topContentRight) && aboutUs.topContentRight.imageDataUrl) {
        aboutUs.topContentRight.imageDataUrl = inlineLocalUploadAsDataUrl(aboutUs.topContentRight.imageDataUrl);
    }
    if (isPlainObject(aboutUs.contentSection) && aboutUs.contentSection.contentImageDataUrl) {
        aboutUs.contentSection.contentImageDataUrl = inlineLocalUploadAsDataUrl(aboutUs.contentSection.contentImageDataUrl);
    }
    if (isPlainObject(aboutUs.ourTeam) && Array.isArray(aboutUs.ourTeam.members)) {
        aboutUs.ourTeam.members = aboutUs.ourTeam.members.map((member) => isPlainObject(member) && member.imageDataUrl
            ? { ...member, imageDataUrl: inlineLocalUploadAsDataUrl(member.imageDataUrl) }
            : member);
    }
    return payload;
};
const validateWritableCustomizationPayload = (rawPayload) => {
    if (isPlainObject(rawPayload.home) &&
        isPlainObject(rawPayload.home.header) &&
        Object.prototype.hasOwnProperty.call(rawPayload.home.header, "whatsAppLink")) {
        const nextWhatsAppLink = toText(rawPayload.home.header.whatsAppLink);
        if (!isSafeWhatsAppLink(nextWhatsAppLink)) {
            return {
                ok: false,
                message: WHATSAPP_LINK_ERROR_MESSAGE,
            };
        }
        rawPayload.home.header.whatsAppLink = nextWhatsAppLink;
    }
    return { ok: true, message: "" };
};
const syncIndonesianAboutUsMediaToEnglishRow = async (idPayload, mode, actorUserId) => {
    if (!isPlainObject(idPayload?.aboutUs))
        return;
    const enRow = await getCustomizationRow("en");
    const enBasePayload = enRow
        ? sanitizeCustomization(mode === "publish"
            ? getCustomizationLivePayload(enRow)
            : getCustomizationDraftPayload(enRow), "en")
        : sanitizeCustomization({}, "en");
    const nextEnPayload = ensureAboutUsImagesPersistedInDb(sanitizeCustomization(syncAboutUsMediaFromIndonesian(enBasePayload, idPayload, {
        mirrorClears: true,
    }), "en"));
    if (mode === "publish") {
        await upsertPublishedCustomization("en", nextEnPayload, actorUserId);
    }
    else {
        await upsertDraftCustomization("en", nextEnPayload, actorUserId);
    }
};
const saveCustomizationDraft = async (req, res, next) => {
    try {
        await ensureStoreCustomizationsTable();
        const lang = normalizeLang(req.body?.language ?? req.query?.lang);
        const rawPayload = readCustomizationPayloadFromRequest(req);
        if (!isPlainObject(rawPayload)) {
            return res.status(400).json({
                success: false,
                message: "Body must be an object",
            });
        }
        const validation = validateWritableCustomizationPayload(rawPayload);
        if (!validation.ok) {
            return res.status(400).json({
                success: false,
                message: validation.message,
            });
        }
        const existing = await getCustomizationRow(lang);
        const existingPayload = existing ? getCustomizationDraftPayload(existing) : {};
        const mergedPayload = applySeoImageClearIntent(mergeDeep(existingPayload, rawPayload), rawPayload);
        const payload = ensureAboutUsImagesPersistedInDb(sanitizeCustomization(applySeoMissingUploadFallbacks(mergedPayload), lang));
        const actorUserId = getActorUserId(req);
        await upsertDraftCustomization(lang, payload, actorUserId);
        if (lang === "id" && isPlainObject(rawPayload.aboutUs)) {
            await syncIndonesianAboutUsMediaToEnglishRow(payload, "draft", actorUserId);
        }
        const updatedRow = await getCustomizationRow(lang);
        return res.json({
            success: true,
            data: {
                lang,
                customization: payload,
                meta: getCustomizationMeta(updatedRow),
            },
        });
    }
    catch (error) {
        return next(error);
    }
};
const publishCustomizationDraft = async (req, res, next) => {
    try {
        await ensureStoreCustomizationsTable();
        const lang = normalizeLang(req.body?.language ?? req.query?.lang);
        const rawPayload = readCustomizationPayloadFromRequest(req);
        const hasBodyPayload = isPlainObject(rawPayload) && Object.keys(rawPayload).length > 0;
        if (req.body && !isPlainObject(rawPayload)) {
            return res.status(400).json({
                success: false,
                message: "Body must be an object",
            });
        }
        if (hasBodyPayload) {
            const validation = validateWritableCustomizationPayload(rawPayload);
            if (!validation.ok) {
                return res.status(400).json({
                    success: false,
                    message: validation.message,
                });
            }
        }
        const existing = await getCustomizationRow(lang);
        const basePayload = existing
            ? getCustomizationDraftPayload(existing)
            : sanitizeCustomization({}, lang);
        const nextDraftPayload = hasBodyPayload
            ? mergeDeep(basePayload, rawPayload)
            : basePayload;
        const payload = ensureAboutUsImagesPersistedInDb(sanitizeCustomization(applySeoMissingUploadFallbacks(hasBodyPayload
            ? applySeoImageClearIntent(nextDraftPayload, rawPayload)
            : nextDraftPayload), lang));
        const actorUserId = getActorUserId(req);
        await upsertPublishedCustomization(lang, payload, actorUserId);
        if (lang === "id") {
            await syncIndonesianAboutUsMediaToEnglishRow(payload, "publish", actorUserId);
        }
        const updatedRow = await getCustomizationRow(lang);
        return res.json({
            success: true,
            data: {
                lang,
                customization: payload,
                meta: getCustomizationMeta(updatedRow),
            },
        });
    }
    catch (error) {
        return next(error);
    }
};
// PUT /api/admin/store/customization/draft?lang=en
router.put("/draft", saveCustomizationDraft);
// POST /api/admin/store/customization/publish?lang=en
router.post("/publish", publishCustomizationDraft);
// PUT /api/admin/store/customization?lang=en
// Legacy compatibility: save the submitted payload and publish it immediately.
router.put("/", publishCustomizationDraft);
// PUT /api/admin/store/customization/microsites/rich-about
// Body: { storeSlug, language?, title?, body? }
router.put("/microsites/rich-about", async (req, res, next) => {
    try {
        await ensureStoreCustomizationsTable();
        const lang = normalizeLang(req.body?.language ?? req.query?.lang);
        const storeSlug = normalizeStoreSlug(req.body?.storeSlug);
        if (!storeSlug) {
            return res.status(400).json({
                success: false,
                message: "Valid storeSlug is required.",
            });
        }
        const store = await Store.findOne({
            where: { slug: storeSlug },
            attributes: ["id", "slug", "name", "status"],
        });
        if (!store) {
            return res.status(404).json({
                success: false,
                message: "Store not found.",
            });
        }
        const richAbout = normalizeRichAboutPayload({
            title: req.body?.title,
            body: req.body?.body,
        });
        const existing = await getCustomizationRow(lang);
        const existingPayload = existing
            ? sanitizeCustomization(getCustomizationLivePayload(existing))
            : sanitizeCustomization({});
        const currentMicrosites = isPlainObject(existingPayload.storeMicrosites)
            ? existingPayload.storeMicrosites
            : {};
        const currentMicrosite = isPlainObject(currentMicrosites[storeSlug])
            ? currentMicrosites[storeSlug]
            : {};
        const nextPayload = sanitizeCustomization({
            ...existingPayload,
            storeMicrosites: {
                ...currentMicrosites,
                [storeSlug]: {
                    ...currentMicrosite,
                    richAbout: {
                        title: richAbout.title,
                        body: richAbout.body,
                    },
                },
            },
        });
        await upsertPublishedCustomization(lang, nextPayload, getActorUserId(req));
        const updatedRow = await getCustomizationRow(lang);
        return res.json({
            success: true,
            data: {
                storeSlug,
                lang,
                richAbout,
                store: {
                    id: Number(store.get("id")),
                    slug: toText(store.get("slug")),
                    name: toText(store.get("name")),
                    status: toText(store.get("status")),
                },
                updatedAt: updatedRow?.publishedAt
                    ? new Date(updatedRow.publishedAt).toISOString()
                    : updatedRow?.updatedAt
                        ? new Date(updatedRow.updatedAt).toISOString()
                        : new Date().toISOString(),
            },
        });
    }
    catch (error) {
        return next(error);
    }
});
export default router;
