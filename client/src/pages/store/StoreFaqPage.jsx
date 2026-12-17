import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import {
  ChevronDown,
  ChevronRight,
  CircleHelp,
  FileText,
  HelpCircle,
  Mail,
  MessageCircle,
  PhoneCall,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";
import { getStoreCustomization } from "../../api/public/storeCustomizationPublic.ts";
import {
  UiEmptyState,
  UiErrorState,
} from "../../components/primitives/state/index.js";

const DEFAULT_LANG = "en";
const FAQ_ITEMS_LENGTH = 8;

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

const TP_DEFAULT_FAQS = {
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

const toImageDataUrl = (...values) => {
  for (const value of values) {
    const normalized = String(value ?? "").trim();
    if (normalized) return normalized;
  }
  return "";
};

const hasText = (value) => String(value ?? "").trim().length > 0;

const isLegacyKachaFaq = (value) => {
  const lower = String(value ?? "").toLowerCase();
  return (
    lower.includes("kachabazar") ||
    lower.includes("ec2 auto scaling") ||
    lower.includes("whice payment method") ||
    lower.includes("affiliates product configuration") ||
    lower.includes("fleet management")
  );
};

const isPlaceholderFaqTitle = (value) => /^faq title\s+\d+$/i.test(String(value ?? "").trim());

const isPlaceholderFaqDescription = (value) =>
  /^faq description\s+\d+$/i.test(String(value ?? "").trim());

const buildDisplayFaqItem = (item, fallbackItem) => {
  const rawTitle = isPlaceholderFaqTitle(item?.title) ? "" : toText(item?.title, "");
  const rawDescription = isPlaceholderFaqDescription(item?.description)
    ? ""
    : toText(item?.description, "");

  if (isLegacyKachaFaq(rawTitle) || isLegacyKachaFaq(rawDescription)) {
    return {
      title: fallbackItem?.title || "",
      description: fallbackItem?.description || "",
    };
  }

  return {
    title: rawTitle,
    description: rawDescription,
  };
};

const hasDisplayFaqItemContent = (item) => hasText(item?.title) || hasText(item?.description);

const normalizeFaqs = (raw, lang = DEFAULT_LANG) => {
  const isId = String(lang || "").toLowerCase().startsWith("id");
  const fallbackItems = isId ? TP_DEFAULT_FAQS.id : TP_DEFAULT_FAQS.en;
  const source = raw && typeof raw === "object" ? raw : {};
  const pageHeader = source.pageHeader && typeof source.pageHeader === "object" ? source.pageHeader : {};
  const leftColumn = source.leftColumn && typeof source.leftColumn === "object" ? source.leftColumn : {};
  const content = source.content && typeof source.content === "object" ? source.content : {};
  const sourceItems = Array.isArray(content.items) ? content.items : [];

  const defaultTitle = isId ? "Tanya Jawab (FAQ)" : "Frequently Asked Questions (FAQ)";
  const rawTitle = toText(pageHeader.pageTitle, "");
  const pageTitle =
    !rawTitle || rawTitle.toLowerCase() === "faqs" || rawTitle.toLowerCase() === "faq"
      ? defaultTitle
      : rawTitle;

  return {
    pageHeader: {
      enabled: toBool(pageHeader.enabled, true),
      backgroundImageDataUrl: toImageDataUrl(
        pageHeader.backgroundImageDataUrl,
        pageHeader.backgroundImage,
        pageHeader.imageDataUrl,
        pageHeader.image
      ),
      pageTitle,
    },
    leftColumn: {
      enabled: toBool(leftColumn.enabled, false),
      leftImageDataUrl: toImageDataUrl(
        leftColumn.leftImageDataUrl,
        leftColumn.imageDataUrl,
        leftColumn.leftImage,
        leftColumn.image
      ),
    },
    content: {
      enabled: toBool(content.enabled, true),
      items: Array.from({ length: FAQ_ITEMS_LENGTH }, (_, index) => {
        const fallback = fallbackItems[index] || { title: "", description: "" };
        const item =
          index < sourceItems.length && sourceItems[index] && typeof sourceItems[index] === "object"
            ? sourceItems[index]
            : {};
        return {
          title: toText(item.title ?? item.question, fallback.title),
          description: toText(item.description ?? item.answer, fallback.description),
        };
      }),
    },
  };
};

function FaqSkeleton() {
  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <div className="h-6 w-36 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
      <div className="h-44 animate-pulse rounded-3xl bg-slate-200 dark:bg-slate-800 sm:h-52" />
      <div className="space-y-3">
        {Array.from({ length: 6 }).map((_, index) => (
          <div
            key={`faq-skeleton-${index}`}
            className="h-16 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800/60"
          />
        ))}
      </div>
    </div>
  );
}

export default function StoreFaqPage() {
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
  const [openIndex, setOpenIndex] = useState(0);

  const faqQuery = useQuery({
    queryKey: ["store-customization", "faq-page", lang],
    queryFn: () => getStoreCustomization({ lang, include: "faq" }),
    staleTime: 60_000,
  });

  const customization =
    faqQuery.data?.data?.customization ||
    faqQuery.data?.customization ||
    faqQuery.data;
  const faqsRaw = customization?.faqs;
  const faqs = useMemo(() => normalizeFaqs(faqsRaw, lang), [faqsRaw, lang]);
  const fallbackItems = isId ? TP_DEFAULT_FAQS.id : TP_DEFAULT_FAQS.en;
  const items = useMemo(
    () =>
      faqs.content.items
        .map((item, idx) => buildDisplayFaqItem(item, fallbackItems[idx]))
        .filter(hasDisplayFaqItemContent),
    [faqs.content.items, fallbackItems]
  );

  const shouldRenderFaqHeader = faqs.pageHeader.enabled;
  const shouldRenderFaqLeftColumn = faqs.leftColumn.enabled && Boolean(faqs.leftColumn.leftImageDataUrl);
  const shouldRenderFaqContent = faqs.content.enabled && items.length > 0;

  if (faqQuery.isLoading) return <FaqSkeleton />;

  if (faqQuery.isError) {
    const errorMessage =
      faqQuery.error?.response?.data?.message ||
      faqQuery.error?.message ||
      (isId ? "Gagal memuat konten FAQ." : "Failed to load FAQ content.");
    return (
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
        <UiErrorState
          title={isId ? "Gagal Memuat FAQ" : "Failed to load FAQ."}
          message={errorMessage}
          onRetry={() => faqQuery.refetch()}
        />
      </div>
    );
  }

  const hasAnyEnabledBlock =
    shouldRenderFaqHeader || shouldRenderFaqLeftColumn || shouldRenderFaqContent;
  if (!hasAnyEnabledBlock) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
        <UiEmptyState
          title={isId ? "Halaman Sedang Dinonaktifkan" : "This page is disabled."}
          description={
            isId
              ? "Semua blok FAQ saat ini sedang dinonaktifkan."
              : "All FAQ blocks are currently disabled."
          }
        />
      </div>
    );
  }

  const hasHeaderBackground = Boolean(faqs.pageHeader.backgroundImageDataUrl);
  const shouldRenderFaqGrid = shouldRenderFaqLeftColumn || shouldRenderFaqContent;
  const faqGridClassName =
    shouldRenderFaqLeftColumn && shouldRenderFaqContent
      ? "grid gap-6 lg:grid-cols-[0.85fr_1.15fr]"
      : "grid gap-6";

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
            {faqs.pageHeader.pageTitle}
          </span>
        </nav>

        {shouldRenderFaqHeader ? (
          <header
            className="relative overflow-hidden rounded-3xl border border-slate-200/80 bg-gradient-to-br from-[#034c85] via-[#02335a] to-slate-950 px-6 py-10 text-white shadow-lg sm:px-10 sm:py-14 dark:border-slate-800"
            style={
              hasHeaderBackground
                ? {
                    backgroundImage: `linear-gradient(rgba(3, 76, 133, 0.88), rgba(2, 51, 90, 0.94)), url(${faqs.pageHeader.backgroundImageDataUrl})`,
                    backgroundSize: "cover",
                    backgroundPosition: "center",
                  }
                : undefined
            }
          >
            <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-[#fe6f05]/15 blur-3xl" />
            <div className="relative z-10 max-w-3xl space-y-3">
              <div className="inline-flex items-center gap-2 rounded-full border border-orange-400/30 bg-orange-500/10 px-3 py-1 text-xs font-bold text-orange-300 backdrop-blur-sm">
                <CircleHelp className="h-3.5 w-3.5 text-[#fe6f05]" />
                <span>{isId ? "PUSAT BANTUAN TP PRENEURS" : "TP PRENEURS HELP CENTER"}</span>
              </div>
              <h1 className="text-2xl font-black tracking-tight sm:text-4xl text-white">
                {faqs.pageHeader.pageTitle}
              </h1>
              <p className="text-xs sm:text-sm text-slate-200/90 leading-relaxed max-w-2xl">
                {isId
                  ? "Temukan jawaban cepat seputar belanja, metode pembayaran, pengiriman, pendaftaran penjual, serta kebijakan retur & refund di TP Preneurs."
                  : "Find quick answers about shopping, payment methods, shipping, seller onboarding, and return & refund policies on TP Preneurs."}
              </p>
            </div>
          </header>
        ) : null}

        {shouldRenderFaqGrid ? (
          <section className={faqGridClassName}>
            {shouldRenderFaqLeftColumn ? (
              <div>
                <img
                  src={faqs.leftColumn.leftImageDataUrl}
                  alt="FAQ visual"
                  className="h-full min-h-[280px] w-full rounded-2xl border border-slate-200 object-cover dark:border-slate-800"
                />
              </div>
            ) : null}

            {shouldRenderFaqContent ? (
              <div className="space-y-3">
                {items.map((item, index) => {
                  const isOpen = openIndex === index;
                  return (
                    <article
                      key={`faq-item-${index}`}
                      className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm transition hover:border-[#034c85]/30 dark:border-slate-800 dark:bg-slate-900"
                    >
                      <button
                        type="button"
                        onClick={() => setOpenIndex((prev) => (prev === index ? -1 : index))}
                        className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left"
                      >
                        <span className="text-sm font-bold text-slate-900 dark:text-slate-100 sm:text-base">
                          {item.title || "FAQ"}
                        </span>
                        <ChevronDown
                          className={`h-4 w-4 shrink-0 text-[#fe6f05] transition-transform duration-200 ${
                            isOpen ? "rotate-180" : ""
                          }`}
                        />
                      </button>
                      <div
                        className={`overflow-hidden px-5 transition-all duration-200 ${
                          isOpen ? "max-h-96 pb-4 opacity-100" : "max-h-0 pb-0 opacity-0"
                        }`}
                      >
                        {hasText(item.description) ? (
                          <p className="border-t border-slate-100 pt-3 text-sm leading-relaxed text-slate-600 dark:border-slate-800 dark:text-slate-300">
                            {item.description}
                          </p>
                        ) : null}
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : null}
          </section>
        ) : null}

        {/* Related Policy Quick Links */}
        <nav
          aria-label={isId ? "Halaman Kebijakan Terkait" : "Related Policy Pages"}
          className="grid grid-cols-2 gap-3 sm:grid-cols-4"
        >
          <Link
            to="/refund-policy"
            className="flex items-center gap-2.5 rounded-xl border border-slate-200/80 bg-white px-4 py-3 text-xs font-bold text-slate-700 shadow-sm transition hover:border-[#034c85]/40 hover:text-[#034c85] dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
          >
            <RotateCcw className="h-4 w-4 text-[#fe6f05]" />
            <span>{isId ? "Kebijakan Refund" : "Refund Policy"}</span>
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

        {/* Customer Support CTA */}
        <aside className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-slate-100/70 p-5 dark:border-slate-800 dark:bg-slate-900/60">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#034c85] text-white shadow-sm">
              <HelpCircle className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100">
                {isId ? "Belum Menemukan Jawaban yang Dicari?" : "Still Have Questions?"}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isId
                  ? "Tim dukungan TP Preneurs siap membantu pertanyaan transaksi dan layanan Anda."
                  : "Our TP Preneurs support desk is happy to help with orders, payments, or store inquiries."}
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
