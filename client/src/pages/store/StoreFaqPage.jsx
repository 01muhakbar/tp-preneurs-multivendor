import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  ChevronDown,
  ChevronRight,
  CircleHelp,
  Search,
  X,
  MessageCircle,
  Mail,
  ChevronsUpDown,
} from "lucide-react";
import { getStoreCustomization } from "../../api/public/storeCustomizationPublic.ts";
import {
  UiEmptyState,
  UiErrorState,
} from "../../components/primitives/state/index.js";
import { useStorePolicyLang } from "../../utils/storePolicyLang.js";

const MAX_FAQ_ITEMS = 30;

const TP_DEFAULT_FAQS = {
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

const cleanOfficialCopy = (text) =>
  String(text ?? "").replace(/support@tppreneurs\.com/gi, "tppreneurs@gmail.com");

const normalizeFaqs = (raw, lang = "en") => {
  const isId = lang === "id";
  const fallbackItems = isId ? TP_DEFAULT_FAQS.id : TP_DEFAULT_FAQS.en;
  const source = raw && typeof raw === "object" ? raw : {};
  const pageHeader =
    source.pageHeader && typeof source.pageHeader === "object" ? source.pageHeader : {};
  const content = source.content && typeof source.content === "object" ? source.content : {};
  const hasExplicitItems = Array.isArray(content.items);

  const defaultTitle = isId ? "Tanya Jawab (FAQ)" : "Frequently Asked Questions";
  const rawTitle = toText(pageHeader.pageTitle, "");
  const lowerTitle = rawTitle.toLowerCase();
  const pageTitle =
    !rawTitle ||
    (isId &&
      (lowerTitle === "faqs" ||
        lowerTitle === "faq" ||
        lowerTitle === "frequently asked questions")) ||
    (!isId && (lowerTitle === "tanya jawab (faq)" || lowerTitle === "tanya jawab"))
      ? defaultTitle
      : rawTitle;

  const items = hasExplicitItems
    ? content.items
        .slice(0, MAX_FAQ_ITEMS)
        .map((rawItem, index) => {
          const item = rawItem && typeof rawItem === "object" ? rawItem : {};
          const rawT = cleanOfficialCopy(toText(item.title ?? item.question, ""));
          const rawD = cleanOfficialCopy(toText(item.description ?? item.answer, ""));
          const legacy = isLegacyKachaFaq(rawT) || isLegacyKachaFaq(rawD);
          if (legacy) {
            return fallbackItems[index] || null;
          }
          if (!rawT && !rawD) return null;
          return { title: rawT, description: rawD };
        })
        .filter(Boolean)
    : fallbackItems;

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
      items,
    },
  };
};

function FaqSkeleton() {
  return (
    <div className="mx-auto max-w-4xl space-y-4 px-4 py-8 sm:px-6">
      <div className="h-36 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
      {Array.from({ length: 6 }).map((_, index) => (
        <div
          key={index}
          className="h-16 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800/60"
        />
      ))}
    </div>
  );
}

export default function StoreFaqPage() {
  const { lang, isId, setStoreLang } = useStorePolicyLang();
  const [openIndexes, setOpenIndexes] = useState(() => new Set([0]));
  const [search, setSearch] = useState("");

  const faqQuery = useQuery({
    queryKey: ["store-customization", "faq-page", lang],
    queryFn: () => getStoreCustomization({ lang, include: "faq" }),
    staleTime: 30_000,
  });

  const customization =
    faqQuery.data?.data?.customization || faqQuery.data?.customization || faqQuery.data;
  const faqs = useMemo(
    () => normalizeFaqs(customization?.faqs, lang),
    [customization?.faqs, lang]
  );

  // Reset open accordion cleanly when switching language
  useEffect(() => {
    setOpenIndexes(new Set([0]));
  }, [lang]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return faqs.content.items;
    return faqs.content.items.filter(
      (item) =>
        item.title.toLowerCase().includes(q) || item.description.toLowerCase().includes(q)
    );
  }, [faqs.content.items, search]);

  const allExpanded =
    filteredItems.length > 0 && filteredItems.every((_, idx) => openIndexes.has(idx));

  const toggleIndex = (idx) => {
    setOpenIndexes((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) {
        next.delete(idx);
      } else {
        next.add(idx);
      }
      return next;
    });
  };

  const handleToggleAll = () => {
    if (allExpanded) {
      setOpenIndexes(new Set());
    } else {
      setOpenIndexes(new Set(filteredItems.map((_, idx) => idx)));
    }
  };

  if (faqQuery.isLoading) return <FaqSkeleton />;

  if (faqQuery.isError) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <UiErrorState
          title={isId ? "Gagal Memuat FAQ" : "Failed to Load FAQ"}
          message={
            faqQuery.error?.message || (isId ? "Silakan coba lagi." : "Please try again.")
          }
          onRetry={() => faqQuery.refetch()}
        />
      </div>
    );
  }

  if (!faqs.pageHeader.enabled && !faqs.content.enabled) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <UiEmptyState
          title={isId ? "Halaman Sedang Dinonaktifkan" : "This page is disabled"}
          description={
            isId ? "Halaman FAQ sedang tidak tersedia." : "FAQ page is currently disabled."
          }
        />
      </div>
    );
  }

  const totalCount = faqs.content.items.length;
  const shownCount = filteredItems.length;

  return (
    <div className="min-h-screen bg-slate-50/70 pb-16 dark:bg-slate-950">
      <div className="mx-auto max-w-4xl space-y-6 px-4 pt-6 sm:px-6">
        {/* Top Breadcrumb + Inline Language Switcher */}
        <div className="flex items-center justify-between gap-3">
          <nav
            aria-label="Breadcrumb"
            className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400"
          >
            <Link to="/" className="hover:text-[#034c85] dark:hover:text-sky-400">
              {isId ? "Beranda" : "Home"}
            </Link>
            <ChevronRight className="h-3.5 w-3.5" />
            <span className="font-semibold text-slate-800 dark:text-slate-200">FAQ</span>
          </nav>

          <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white p-0.5 text-[11px] font-bold shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setStoreLang("id")}
              className={`rounded-md px-2.5 py-1 transition ${
                isId
                  ? "bg-[#034c85] text-white"
                  : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
              }`}
            >
              ID
            </button>
            <button
              type="button"
              onClick={() => setStoreLang("en")}
              className={`rounded-md px-2.5 py-1 transition ${
                !isId
                  ? "bg-[#034c85] text-white"
                  : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
              }`}
            >
              EN
            </button>
          </div>
        </div>

        {/* Clean Crisp Hero with High-Contrast Search */}
        {faqs.pageHeader.enabled ? (
          <header
            className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#034c85] via-[#023b68] to-[#012645] px-6 py-7 text-white shadow-sm sm:px-8 sm:py-8"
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
            <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
              <div className="max-w-xl space-y-1.5">
                <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-orange-300">
                  <CircleHelp className="h-3.5 w-3.5 text-[#fe6f05]" />
                  <span>{isId ? "Pusat Bantuan TP Preneurs" : "TP Preneurs Help Center"}</span>
                </div>
                <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
                  {faqs.pageHeader.pageTitle}
                </h1>
                <p className="text-xs leading-relaxed text-slate-200/90 sm:text-sm">
                  {isId
                    ? "Jawaban ringkas seputar belanja, pembayaran iPaymu, pengiriman, retur, produk digital, dan pendaftaran penjual."
                    : "Quick answers on shopping, iPaymu payments, shipping, returns, digital products, and Edupreneur onboarding."}
                </p>
              </div>

              <div className="w-full md:w-72 md:shrink-0">
                <div className="tp-faq-search-box">
                  <Search className="h-4 w-4 shrink-0 text-[#fe6f05]" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setOpenIndexes(new Set([0]));
                    }}
                    placeholder={isId ? "Cari pertanyaan..." : "Search questions..."}
                    aria-label={isId ? "Cari pertanyaan FAQ" : "Search FAQ questions"}
                    className="tp-faq-search-input"
                  />
                  {search ? (
                    <button
                      type="button"
                      onClick={() => setSearch("")}
                      aria-label={isId ? "Hapus pencarian" : "Clear search"}
                      className="rounded-md p-0.5 text-slate-400 transition hover:text-slate-700 dark:hover:text-slate-200"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  ) : null}
                </div>
              </div>
            </div>
          </header>
        ) : null}

        {/* Utility Bar + Scannable Accordion List */}
        {faqs.content.enabled ? (
          <section className="space-y-3">
            {totalCount > 0 ? (
              <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  {search.trim()
                    ? isId
                      ? `Menampilkan ${shownCount} dari ${totalCount} pertanyaan`
                      : `Showing ${shownCount} of ${totalCount} questions`
                    : isId
                    ? `${totalCount} Pertanyaan Umum`
                    : `${totalCount} Frequently Asked Questions`}
                </p>

                {shownCount > 1 ? (
                  <button
                    type="button"
                    onClick={handleToggleAll}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-bold text-slate-700 transition hover:border-[#034c85]/40 hover:text-[#034c85] dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-sky-500/40 dark:hover:text-sky-300"
                  >
                    <ChevronsUpDown className="h-3.5 w-3.5 text-[#fe6f05]" />
                    <span>
                      {allExpanded
                        ? isId
                          ? "Tutup Semua"
                          : "Collapse All"
                        : isId
                        ? "Buka Semua"
                        : "Expand All"}
                    </span>
                  </button>
                ) : null}
              </div>
            ) : null}

            {filteredItems.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white px-6 py-10 text-center dark:border-slate-800 dark:bg-slate-900">
                <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                  {search.trim()
                    ? isId
                      ? `Tidak ada pertanyaan yang cocok dengan "${search}".`
                      : `No questions matched "${search}".`
                    : isId
                    ? "Belum ada pertanyaan FAQ yang tersedia."
                    : "No FAQ questions are available yet."}
                </p>
                {search.trim() ? (
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-[#034c85] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#023b68]"
                  >
                    {isId ? "Reset Pencarian" : "Reset Search"}
                  </button>
                ) : null}
              </div>
            ) : (
              filteredItems.map((item, index) => {
                const isOpen = openIndexes.has(index);
                return (
                  <article
                    key={`faq-item-${lang}-${index}`}
                    className={`overflow-hidden rounded-2xl border transition ${
                      isOpen
                        ? "border-[#034c85]/40 bg-white shadow-sm dark:border-sky-500/40 dark:bg-slate-900"
                        : "border-slate-200/90 bg-white hover:border-[#034c85]/30 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => toggleIndex(index)}
                      aria-expanded={isOpen}
                      className="flex w-full items-center justify-between gap-3 px-4 py-4 text-left sm:px-5"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span
                          className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold transition ${
                            isOpen
                              ? "bg-[#fe6f05] text-white"
                              : "bg-[#034c85]/10 text-[#034c85] dark:bg-sky-900/45 dark:text-sky-300"
                          }`}
                        >
                          {String(index + 1).padStart(2, "0")}
                        </span>
                        <span className="text-sm font-bold leading-snug text-slate-900 dark:text-slate-100 sm:text-[15px]">
                          {item.title}
                        </span>
                      </div>
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 text-[#fe6f05] transition-transform duration-200 ${
                          isOpen ? "rotate-180" : ""
                        }`}
                      />
                    </button>
                    {isOpen ? (
                      <div className="border-t border-slate-100 bg-slate-50/70 px-4 py-4 text-sm leading-relaxed whitespace-pre-line text-slate-700 dark:border-slate-800 dark:bg-slate-950/40 dark:text-slate-300 sm:pl-15 sm:pr-6">
                        {item.description}
                      </div>
                    ) : null}
                  </article>
                );
              })
            )}
          </section>
        ) : null}

        {/* Help Center Portal Callout Banner */}
        <div className="flex flex-col gap-3 rounded-2xl border border-[#034c85]/20 bg-[#034c85]/[0.04] px-5 py-4 dark:border-sky-500/30 dark:bg-sky-950/25 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-extrabold text-[#034c85] dark:text-sky-200">
              {isId
                ? "Butuh panduan langkah demi langkah yang lebih lengkap?"
                : "Need detailed step-by-step guides?"}
            </p>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
              {isId
                ? "Jelajahi Pusat Bantuan TP Preneurs untuk tutorial akun, pembayaran iPaymu, produk digital, hingga panduan penjual."
                : "Explore the TP Preneurs Help Center for account, iPaymu payment, digital download, and seller tutorials."}
            </p>
          </div>
          <Link
            to={`/help-center?lang=${lang}`}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#034c85] px-4 py-2 text-xs font-extrabold text-white shadow-xs transition hover:bg-[#02365e]"
          >
            <span>{isId ? "Buka Pusat Bantuan" : "Open Help Center"}</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {/* Compact Policy & Support Footer Strip */}
        <footer className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white px-5 py-4 text-xs dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 font-semibold text-slate-600 dark:text-slate-300">
            <Link to={`/help-center?lang=${lang}`} className="font-bold text-[#034c85] hover:text-[#fe6f05] dark:text-sky-400">
              {isId ? "Pusat Bantuan" : "Help Center"}
            </Link>
            <Link to={`/refund-policy?lang=${lang}`} className="hover:text-[#fe6f05]">
              {isId ? "Kebijakan Refund" : "Refund Policy"}
            </Link>
            <Link to={`/terms-and-conditions?lang=${lang}`} className="hover:text-[#fe6f05]">
              {isId ? "Syarat & Ketentuan" : "Terms & Conditions"}
            </Link>
            <Link to={`/privacy-policy?lang=${lang}`} className="hover:text-[#fe6f05]">
              {isId ? "Kebijakan Privasi" : "Privacy Policy"}
            </Link>
            <Link to={`/contact-us?lang=${lang}`} className="hover:text-[#fe6f05]">
              {isId ? "Hubungi Kami" : "Contact Us"}
            </Link>
          </div>

          <div className="flex items-center gap-2">
            <a
              href="mailto:tppreneurs@gmail.com"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Mail className="h-3.5 w-3.5 text-[#034c85] dark:text-sky-400" />
              <span>Email</span>
            </a>
            <a
              href="https://wa.me/628218866824"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#fe6f05] px-3 py-1.5 font-bold text-white hover:bg-[#e05f00]"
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
