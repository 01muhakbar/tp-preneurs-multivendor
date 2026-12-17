import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  ChevronDown,
  ChevronRight,
  CircleHelp,
  Search,
  MessageCircle,
  Mail,
} from "lucide-react";
import { getStoreCustomization } from "../../api/public/storeCustomizationPublic.ts";
import {
  UiEmptyState,
  UiErrorState,
} from "../../components/primitives/state/index.js";
import { useStorePolicyLang } from "../../utils/storePolicyLang.js";

const FAQ_ITEMS_LENGTH = 8;

const TP_DEFAULT_FAQS = {
  id: [
    {
      title: "Bagaimana cara berbelanja di TP Preneurs?",
      description:
        "Pilih produk fisik atau media pembelajaran di Katalog (/shop), masukkan ke keranjang, lalu selesaikan checkout dengan metode pembayaran resmi.",
    },
    {
      title: "Metode pembayaran apa saja yang tersedia?",
      description:
        "Kami mendukung Virtual Account (BCA, Mandiri, BNI, BRI, BSI, Permata, CIMB), QRIS (GoPay, OVO, DANA, ShopeePay), e-wallet, dan gerai retail via payment gateway iPaymu.",
    },
    {
      title: "Bagaimana cara melacak pengiriman pesanan?",
      description:
        "Pantau status pesanan dan nomor resi kurir secara real-time melalui menu Pesanan Saya (/user/my-orders) atau halaman Lacak Pesanan (/order/tracking).",
    },
    {
      title: "Apakah pesanan yang sudah dibayar bisa dibatalkan?",
      description:
        "Ya, selama penjual belum memproses atau mengirim barang. Pembatalan sebelum pengiriman berhak atas pengembalian dana penuh (100%).",
    },
    {
      title: "Bagaimana cara mengajukan retur atau refund?",
      description:
        "Ajukan maksimal 2×24 jam setelah paket diterima dengan video unboxing utuh tanpa jeda dan Nomor Invoice. Refund disetujui diproses dalam 3–7 hari kerja.",
    },
    {
      title: "Apakah produk digital bisa langsung diunduh?",
      description:
        "Ya. Setelah pembayaran terverifikasi otomatis, tautan unduhan e-book, modul, atau aset digital langsung aktif di halaman detail pesanan Anda.",
    },
    {
      title: "Bagaimana cara mendaftar menjadi penjual (Edupreneur)?",
      description:
        "Daftar akun lalu ajukan pembukaan toko melalui portal penjual (/seller/store-application) dengan melengkapi profil usaha dan rekening pencairan.",
    },
    {
      title: "Bagaimana cara menghubungi layanan bantuan TP Preneurs?",
      description:
        "Hubungi WhatsApp +62 821-8866-824, email tppreneurs@gmail.com, atau formulir pesan di halaman Hubungi Kami (Senin–Jumat, 09.00–17.00 WITA).",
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
        "We support Virtual Accounts (BCA, Mandiri, BNI, BRI, BSI, Permata, CIMB), QRIS (GoPay, OVO, DANA, ShopeePay), e-wallets, and retail outlets via iPaymu Payment Gateway.",
    },
    {
      title: "How can I track my shipment?",
      description:
        "Monitor live order updates and courier tracking numbers from My Orders (/user/my-orders) or the Track Order page (/order/tracking).",
    },
    {
      title: "Can I cancel an order after payment?",
      description:
        "Yes, before the seller processes or dispatches the parcel. Approved pre-shipment cancellations receive a 100% full refund.",
    },
    {
      title: "How do I request a return or refund?",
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
        "Reach us via WhatsApp +62 821-8866-824, email tppreneurs@gmail.com, or the Contact Us page (Mon–Fri, 09:00–17:00 WITA).",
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

const isLegacyKachaFaq = (value) => {
  const lower = String(value ?? "").toLowerCase();
  return (
    lower.includes("kachabazar") ||
    lower.includes("cancel my subscription") ||
    lower.includes("ec2 auto scaling") ||
    lower.includes("whice payment method") ||
    lower.includes("affiliates product configuration") ||
    lower.includes("fleet management") ||
    /^faq (title|description)\s+\d+$/i.test(lower.trim())
  );
};

const normalizeFaqs = (raw, lang = "en") => {
  const isId = lang === "id";
  const fallbackItems = isId ? TP_DEFAULT_FAQS.id : TP_DEFAULT_FAQS.en;
  const source = raw && typeof raw === "object" ? raw : {};
  const pageHeader = source.pageHeader && typeof source.pageHeader === "object" ? source.pageHeader : {};
  const content = source.content && typeof source.content === "object" ? source.content : {};
  const sourceItems = Array.isArray(content.items) ? content.items : [];

  const defaultTitle = isId ? "Tanya Jawab (FAQ)" : "Frequently Asked Questions";
  const rawTitle = toText(pageHeader.pageTitle, "");
  const pageTitle =
    !rawTitle || (isId && (rawTitle.toLowerCase() === "faqs" || rawTitle.toLowerCase() === "faq"))
      ? defaultTitle
      : rawTitle;

  return {
    pageHeader: {
      enabled: toBool(pageHeader.enabled, true),
      backgroundImageDataUrl: toText(
        pageHeader.backgroundImageDataUrl ?? pageHeader.backgroundImage ?? "",
        ""
      ),
      pageTitle,
    },
    content: {
      enabled: toBool(content.enabled, true),
      items: Array.from({ length: FAQ_ITEMS_LENGTH }, (_, index) => {
        const fallback = fallbackItems[index] || { title: "", description: "" };
        const item =
          index < sourceItems.length && sourceItems[index] && typeof sourceItems[index] === "object"
            ? sourceItems[index]
            : {};
        const rawT = toText(item.title ?? item.question, "");
        const rawD = toText(item.description ?? item.answer, "");
        const legacy = isLegacyKachaFaq(rawT) || isLegacyKachaFaq(rawD);
        return {
          title: legacy || !rawT ? fallback.title : rawT,
          description: legacy || !rawD ? fallback.description : rawD,
        };
      }).filter((item) => item.title || item.description),
    },
  };
};

function FaqSkeleton() {
  return (
    <div className="mx-auto max-w-3xl space-y-4 px-4 py-8">
      <div className="h-28 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
      {Array.from({ length: 5 }).map((_, index) => (
        <div key={index} className="h-14 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800/60" />
      ))}
    </div>
  );
}

export default function StoreFaqPage() {
  const { lang, isId, setStoreLang } = useStorePolicyLang();
  const [openIndex, setOpenIndex] = useState(0);
  const [search, setSearch] = useState("");

  const faqQuery = useQuery({
    queryKey: ["store-customization", "faq-page", lang],
    queryFn: () => getStoreCustomization({ lang, include: "faq" }),
    staleTime: 30_000,
  });

  const customization =
    faqQuery.data?.data?.customization || faqQuery.data?.customization || faqQuery.data;
  const faqs = useMemo(() => normalizeFaqs(customization?.faqs, lang), [customization?.faqs, lang]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return faqs.content.items;
    return faqs.content.items.filter(
      (item) =>
        item.title.toLowerCase().includes(q) || item.description.toLowerCase().includes(q)
    );
  }, [faqs.content.items, search]);

  if (faqQuery.isLoading) return <FaqSkeleton />;

  if (faqQuery.isError) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10">
        <UiErrorState
          title={isId ? "Gagal Memuat FAQ" : "Failed to Load FAQ"}
          message={faqQuery.error?.message || (isId ? "Silakan coba lagi." : "Please try again.")}
          onRetry={() => faqQuery.refetch()}
        />
      </div>
    );
  }

  if (!faqs.pageHeader.enabled && !faqs.content.enabled) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10">
        <UiEmptyState
          title={isId ? "Halaman Sedang Dinonaktifkan" : "This page is disabled"}
          description={isId ? "Halaman FAQ sedang tidak tersedia." : "FAQ page is currently disabled."}
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50/50 pb-14 dark:bg-slate-950">
      <div className="mx-auto max-w-3xl space-y-5 px-4 pt-6 sm:px-6">
        {/* Top Breadcrumb + Inline Language Switcher */}
        <div className="flex items-center justify-between gap-3">
          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
            <Link to="/" className="hover:text-[#034c85] dark:hover:text-sky-400">
              {isId ? "Beranda" : "Home"}
            </Link>
            <ChevronRight className="h-3 w-3" />
            <span className="font-semibold text-slate-800 dark:text-slate-200">FAQ</span>
          </nav>

          <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white p-0.5 text-[11px] font-bold dark:border-slate-800 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setStoreLang("id")}
              className={`rounded-md px-2 py-1 transition ${
                isId ? "bg-[#034c85] text-white" : "text-slate-500 hover:text-slate-800 dark:text-slate-400"
              }`}
            >
              ID
            </button>
            <button
              type="button"
              onClick={() => setStoreLang("en")}
              className={`rounded-md px-2 py-1 transition ${
                !isId ? "bg-[#034c85] text-white" : "text-slate-500 hover:text-slate-800 dark:text-slate-400"
              }`}
            >
              EN
            </button>
          </div>
        </div>

        {/* Clean Compact Hero */}
        {faqs.pageHeader.enabled ? (
          <header
            className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#034c85] to-[#022d52] px-6 py-7 text-white shadow-sm sm:px-8"
            style={
              faqs.pageHeader.backgroundImageDataUrl
                ? {
                    backgroundImage: `linear-gradient(rgba(3, 76, 133, 0.88), rgba(2, 45, 82, 0.94)), url(${faqs.pageHeader.backgroundImageDataUrl})`,
                    backgroundSize: "cover",
                    backgroundPosition: "center",
                  }
                : undefined
            }
          >
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-orange-300">
                  <CircleHelp className="h-3.5 w-3.5 text-[#fe6f05]" />
                  <span>{isId ? "Pusat Bantuan TP Preneurs" : "TP Preneurs Help Center"}</span>
                </div>
                <h1 className="text-xl font-extrabold tracking-tight sm:text-2xl">
                  {faqs.pageHeader.pageTitle}
                </h1>
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={isId ? "Cari pertanyaan..." : "Search questions..."}
                  className="w-full rounded-xl border border-white/15 bg-white/10 py-2 pl-9 pr-3 text-xs text-white placeholder-slate-300 backdrop-blur-sm focus:border-[#fe6f05] focus:outline-none"
                />
              </div>
            </div>
          </header>
        ) : null}

        {/* Clean Scannable Accordion List */}
        {faqs.content.enabled ? (
          <section className="space-y-2.5">
            {filteredItems.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
                {isId ? "Pertanyaan tidak ditemukan." : "No matching questions found."}
              </div>
            ) : (
              filteredItems.map((item, index) => {
                const isOpen = openIndex === index;
                return (
                  <article
                    key={`faq-item-${index}`}
                    className="overflow-hidden rounded-xl border border-slate-200/90 bg-white transition hover:border-[#034c85]/35 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenIndex((prev) => (prev === index ? -1 : index))}
                      className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left"
                    >
                      <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                        {item.title}
                      </span>
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 text-[#fe6f05] transition-transform duration-200 ${
                          isOpen ? "rotate-180" : ""
                        }`}
                      />
                    </button>
                    {isOpen ? (
                      <div className="border-t border-slate-100 px-4 py-3 text-sm leading-relaxed text-slate-600 dark:border-slate-800 dark:text-slate-300">
                        {item.description}
                      </div>
                    ) : null}
                  </article>
                );
              })
            )}
          </section>
        ) : null}

        {/* Compact Policy & Support Footer Strip */}
        <footer className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5 text-xs dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 font-semibold text-slate-600 dark:text-slate-300">
            <Link to="/refund-policy" className="hover:text-[#fe6f05]">
              {isId ? "Kebijakan Refund" : "Refund Policy"}
            </Link>
            <Link to="/terms-and-conditions" className="hover:text-[#fe6f05]">
              {isId ? "Syarat & Ketentuan" : "Terms & Conditions"}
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
