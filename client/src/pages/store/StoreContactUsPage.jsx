import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Mail,
  MapPin,
  PhoneCall,
  Send,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ExternalLink,
  ChevronRight,
  MessageCircle,
  Clock,
  Headphones,
} from "lucide-react";
import { getStoreCustomization } from "../../api/public/storeCustomizationPublic.ts";
import { UiEmptyState, UiErrorState } from "../../components/primitives/state/index.js";
import { useStorePolicyLang } from "../../utils/storePolicyLang.js";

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

const isDisplayEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value ?? "").trim());

const toTelHref = (value) => {
  const normalized = String(value ?? "").trim();
  if (!normalized) return "";
  const digits = normalized.replace(/[^\d+]/g, "");
  return digits ? `tel:${digits}` : "";
};

const toWhatsAppHref = (value) => {
  const digits = String(value ?? "").replace(/\D/g, "");
  if (!digits) return "https://wa.me/628218866824";
  if (digits.startsWith("0")) return `https://wa.me/62${digits.slice(1)}`;
  if (digits.startsWith("62")) return `https://wa.me/${digits}`;
  return `https://wa.me/${digits}`;
};

const isLegacyContactText = (value) => {
  const normalized = String(value ?? "").trim().toLowerCase();
  return (
    normalized.includes("kachabazar") ||
    normalized.includes("process-centric") ||
    normalized.includes("clicks-and-mortar") ||
    normalized.includes("plagiarized strategic") ||
    normalized.includes("boho one") ||
    normalized.includes("029-00124667") ||
    normalized.includes("811-444-2026") ||
    normalized === "for any support just send your query"
  );
};

const normalizeContactUs = (raw, isIndonesian = false) => {
  const source = raw && typeof raw === "object" ? raw : {};
  const pageHeader =
    source.pageHeader && typeof source.pageHeader === "object" ? source.pageHeader : {};
  const emailBox = source.emailBox && typeof source.emailBox === "object" ? source.emailBox : {};
  const callBox = source.callBox && typeof source.callBox === "object" ? source.callBox : {};
  const addressBox =
    source.addressBox && typeof source.addressBox === "object" ? source.addressBox : {};
  const middleLeftColumn =
    source.middleLeftColumn && typeof source.middleLeftColumn === "object"
      ? source.middleLeftColumn
      : {};
  const contactForm =
    source.contactForm && typeof source.contactForm === "object" ? source.contactForm : {};

  const localizeField = (val, fallback, idAliases, enAliases) => {
    const text = toText(val, "");
    if (!text || isLegacyContactText(text)) return fallback;
    const lower = text.toLowerCase();
    if (isIndonesian && enAliases.includes(lower)) return fallback;
    if (!isIndonesian && idAliases.includes(lower)) return fallback;
    return text;
  };

  let cleanEmail = toText(emailBox.email, "");
  if (
    !cleanEmail ||
    cleanEmail.toLowerCase().includes("kachabazar") ||
    cleanEmail.toLowerCase() === "support@tppreneurs.com"
  ) {
    cleanEmail = "tppreneurs@gmail.com";
  }

  const rawEmailText = toText(emailBox.text, "");
  const defaultEmailText = isIndonesian
    ? "Respon cepat maks. 1×24 jam kerja"
    : "Fast response within 24 business hours";
  const cleanEmailText =
    !rawEmailText ||
    isLegacyContactText(rawEmailText) ||
    (isIndonesian && rawEmailText.toLowerCase().includes("fast response")) ||
    (!isIndonesian && rawEmailText.toLowerCase().includes("respon cepat"))
      ? defaultEmailText
      : rawEmailText;

  let cleanPhone = toText(callBox.phone, "");
  if (!cleanPhone || isLegacyContactText(cleanPhone)) {
    cleanPhone = "+62 821-8866-824";
  } else if (cleanPhone === "+62821-8866-824") {
    cleanPhone = "+62 821-8866-824";
  }

  const rawCallText = toText(callBox.text, "");
  const defaultCallText = isIndonesian
    ? "Senin–Jumat, 09.00–17.00 WITA"
    : "Mon–Fri, 09:00–17:00 WITA";
  const cleanCallText =
    !rawCallText ||
    isLegacyContactText(rawCallText) ||
    (isIndonesian &&
      (rawCallText.toLowerCase().includes("mon - fri") ||
        rawCallText.toLowerCase().includes("mon–fri"))) ||
    (!isIndonesian &&
      (rawCallText.toLowerCase().includes("senin - jumat") ||
        rawCallText.toLowerCase().includes("senin–jumat")))
      ? defaultCallText
      : rawCallText;

  let cleanAddress = toText(addressBox.address, "");
  if (!cleanAddress || isLegacyContactText(cleanAddress)) {
    cleanAddress =
      "Jl. Tamalate No.1, Bonto Makkio, Kec. Rappocini, Kota Makassar, Sulawesi Selatan 90222";
  }

  const rawFormDesc = toText(contactForm.description, "");
  const defaultFormDesc = isIndonesian
    ? "Butuh bantuan pesanan, retur, atau kerja sama? Kirimkan pesan Anda melalui formulir ini."
    : "Need help with orders, returns, or partnerships? Send us a message and our team will respond promptly.";
  const cleanFormDescription =
    !rawFormDesc ||
    isLegacyContactText(rawFormDesc) ||
    (isIndonesian &&
      (rawFormDesc.toLowerCase().includes("have questions or need assistance") ||
        rawFormDesc.toLowerCase().includes("need help with orders") ||
        rawFormDesc.toLowerCase().includes("our customer support team"))) ||
    (!isIndonesian &&
      (rawFormDesc.toLowerCase().includes("ada pertanyaan atau butuh bantuan") ||
        rawFormDesc.toLowerCase().includes("butuh bantuan transaksi") ||
        rawFormDesc.toLowerCase().includes("butuh bantuan pesanan") ||
        rawFormDesc.toLowerCase().includes("tim layanan pelanggan kami")))
      ? defaultFormDesc
      : rawFormDesc;

  return {
    pageHeader: {
      enabled: toBool(pageHeader.enabled, true),
      backgroundImageDataUrl: toImageDataUrl(
        pageHeader.backgroundImageDataUrl,
        pageHeader.backgroundImage,
        pageHeader.imageDataUrl,
        pageHeader.image
      ),
      pageTitle: localizeField(
        pageHeader.pageTitle,
        isIndonesian ? "Hubungi Kami" : "Contact Us",
        ["hubungi kami", "hubungi kami.", "kontak kami", "kontak"],
        ["contact us", "contact us.", "contact"]
      ),
    },
    emailBox: {
      enabled: toBool(emailBox.enabled, true),
      title: localizeField(
        emailBox.title,
        isIndonesian ? "Email Resmi" : "Official Email",
        ["email kami", "email resmi", "alamat email"],
        ["email us", "official email", "email"]
      ),
      email: cleanEmail,
      text: cleanEmailText,
    },
    callBox: {
      enabled: toBool(callBox.enabled, true),
      title: localizeField(
        callBox.title,
        isIndonesian ? "Telepon & WhatsApp" : "Phone & WhatsApp",
        ["telepon kami", "telepon & whatsapp", "telepon"],
        ["call us", "phone & whatsapp", "phone", "whatsapp"]
      ),
      phone: cleanPhone,
      text: cleanCallText,
    },
    addressBox: {
      enabled: toBool(addressBox.enabled, true),
      title: localizeField(
        addressBox.title,
        isIndonesian ? "Alamat Operasional" : "Office Address",
        ["lokasi", "lokasi kantor", "alamat operasional", "alamat kantor", "alamat"],
        ["location", "office address", "address"]
      ),
      address: cleanAddress,
    },
    middleLeftColumn: {
      enabled: toBool(middleLeftColumn.enabled, true),
      imageDataUrl: toImageDataUrl(middleLeftColumn.imageDataUrl, middleLeftColumn.image),
    },
    contactForm: {
      enabled: toBool(contactForm.enabled, true),
      title: localizeField(
        contactForm.title,
        isIndonesian ? "Kirim Pesan Langsung" : "Send Us a Message",
        ["kirim pesan", "kirim pesan langsung", "formulir pesan"],
        [
          "for any support just send your query",
          "send us a message",
          "send a message",
          "send message",
        ]
      ),
      description: cleanFormDescription,
    },
  };
};

function ContactUsSkeleton() {
  return (
    <div className="mx-auto max-w-4xl space-y-5 px-4 py-8 sm:px-6">
      <div className="h-5 w-36 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
      <div className="h-40 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
      <div className="grid gap-4 sm:grid-cols-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <div
            key={`contact-skeleton-card-${index}`}
            className="h-36 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800"
          />
        ))}
      </div>
      <div className="h-80 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
    </div>
  );
}

export default function StoreContactUsPage() {
  const { lang, isId: isIndonesian, setStoreLang } = useStorePolicyLang();

  const [form, setForm] = useState({ name: "", email: "", message: "" });
  const [formError, setFormError] = useState("");
  const [formSuccess, setFormSuccess] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const contactQuery = useQuery({
    queryKey: ["store-customization", "contact-us", lang],
    queryFn: () => getStoreCustomization({ lang, include: "contactUs" }),
    staleTime: 30_000,
  });

  const contactUsRaw =
    contactQuery.data?.data?.customization?.contactUs ||
    contactQuery.data?.customization?.contactUs;
  const contactUs = useMemo(
    () => normalizeContactUs(contactUsRaw, isIndonesian),
    [contactUsRaw, isIndonesian]
  );

  const whatsAppUrl = useMemo(
    () => toWhatsAppHref(contactUs.callBox.phone),
    [contactUs.callBox.phone]
  );

  const cards = useMemo(
    () =>
      [
        contactUs.emailBox.enabled &&
        (hasText(contactUs.emailBox.title) ||
          hasText(contactUs.emailBox.email) ||
          hasText(contactUs.emailBox.text))
          ? {
              key: "email",
              title: contactUs.emailBox.title,
              primary: contactUs.emailBox.email,
              text: contactUs.emailBox.text,
              href: isDisplayEmail(contactUs.emailBox.email)
                ? `mailto:${contactUs.emailBox.email}`
                : "",
              actionHref: isDisplayEmail(contactUs.emailBox.email)
                ? `mailto:${contactUs.emailBox.email}`
                : "",
              actionLabel: isIndonesian ? "Kirim Email" : "Send Email",
              external: false,
              Icon: Mail,
            }
          : null,
        contactUs.callBox.enabled &&
        (hasText(contactUs.callBox.title) ||
          hasText(contactUs.callBox.phone) ||
          hasText(contactUs.callBox.text))
          ? {
              key: "call",
              title: contactUs.callBox.title,
              primary: contactUs.callBox.phone,
              text: contactUs.callBox.text,
              href: toTelHref(contactUs.callBox.phone),
              actionHref: whatsAppUrl,
              actionLabel: isIndonesian ? "Chat WhatsApp" : "Chat on WhatsApp",
              external: true,
              Icon: PhoneCall,
            }
          : null,
        contactUs.addressBox.enabled &&
        (hasText(contactUs.addressBox.title) || hasText(contactUs.addressBox.address))
          ? {
              key: "address",
              title: contactUs.addressBox.title,
              primary: contactUs.addressBox.address,
              text: "",
              href: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                contactUs.addressBox.address
              )}`,
              actionHref: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                contactUs.addressBox.address
              )}`,
              actionLabel: isIndonesian ? "Buka di Google Maps" : "Open in Google Maps",
              external: true,
              Icon: MapPin,
            }
          : null,
      ].filter(Boolean),
    [
      contactUs.addressBox.address,
      contactUs.addressBox.enabled,
      contactUs.addressBox.title,
      contactUs.callBox.enabled,
      contactUs.callBox.phone,
      contactUs.callBox.text,
      contactUs.callBox.title,
      contactUs.emailBox.email,
      contactUs.emailBox.enabled,
      contactUs.emailBox.text,
      contactUs.emailBox.title,
      isIndonesian,
      whatsAppUrl,
    ]
  );

  const hasAnyEnabledSection =
    contactUs.pageHeader.enabled ||
    cards.length > 0 ||
    (contactUs.middleLeftColumn.enabled && hasText(contactUs.middleLeftColumn.imageDataUrl)) ||
    contactUs.contactForm.enabled;

  const onChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const onSubmit = async (event) => {
    event.preventDefault();
    setFormError("");
    setFormSuccess("");

    const name = form.name.trim();
    const email = form.email.trim();
    const message = form.message.trim();
    const isEmailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

    if (!name || !email || !message) {
      setFormError(
        isIndonesian
          ? "Mohon lengkapi semua kolom yang wajib diisi."
          : "Please complete all required fields."
      );
      return;
    }
    if (!isEmailValid) {
      setFormError(
        isIndonesian
          ? "Format alamat email yang dimasukkan tidak valid."
          : "Please enter a valid email address."
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch("/api/store/customization/contact-message", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, message }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(
          data.message ||
            (isIndonesian
              ? "Gagal mengirimkan pesan. Silakan coba kembali."
              : "Failed to send message. Please try again.")
        );
      }
      setForm({ name: "", email: "", message: "" });
      setFormSuccess(
        isIndonesian
          ? "Terima kasih! Pesan Anda telah kami terima dan akan segera ditindaklanjuti."
          : "Thank you! Your message has been received and our team will follow up shortly."
      );
    } catch (err) {
      setFormError(
        err.message ||
          (isIndonesian
            ? "Terjadi kesalahan saat mengirim pesan."
            : "An error occurred while sending your message.")
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (contactQuery.isLoading) return <ContactUsSkeleton />;

  if (contactQuery.isError) {
    const errorMessage =
      contactQuery.error?.response?.data?.message ||
      contactQuery.error?.message ||
      (isIndonesian ? "Gagal memuat halaman kontak." : "Failed to load contact page.");
    return (
      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <UiErrorState
          title={isIndonesian ? "Gagal Memuat Kontak" : "Failed to load Contact Us"}
          message={errorMessage}
          onRetry={() => contactQuery.refetch()}
        />
      </div>
    );
  }

  if (!hasAnyEnabledSection) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <UiEmptyState
          title={isIndonesian ? "Halaman kontak sedang dinonaktifkan." : "Contact page is disabled."}
          description={
            isIndonesian
              ? "Semua blok kontak saat ini sedang tidak tersedia."
              : "All contact sections are currently disabled."
          }
        />
      </div>
    );
  }

  const hasHeroBackground = Boolean(contactUs.pageHeader.backgroundImageDataUrl);
  const showCustomImage =
    contactUs.middleLeftColumn.enabled && Boolean(contactUs.middleLeftColumn.imageDataUrl);
  const showContactForm = contactUs.contactForm.enabled;

  return (
    <div className="min-h-screen bg-slate-50/70 pb-16 dark:bg-slate-950">
      <div className="mx-auto max-w-4xl space-y-6 px-4 pt-6 sm:px-6">
        {/* Top Breadcrumb + Inline Language Switcher */}
        <div className="flex items-center justify-between gap-3">
          <nav
            aria-label="Breadcrumb"
            className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400"
          >
            <Link to="/" className="transition hover:text-[#034c85] dark:hover:text-sky-400">
              {isIndonesian ? "Beranda" : "Home"}
            </Link>
            <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
            <span className="font-semibold text-slate-800 dark:text-slate-200">
              {contactUs.pageHeader.pageTitle}
            </span>
          </nav>

          <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white p-0.5 text-[11px] font-bold shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setStoreLang("id")}
              className={`rounded-md px-2.5 py-1 transition ${
                isIndonesian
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
                !isIndonesian
                  ? "bg-[#034c85] text-white"
                  : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
              }`}
            >
              EN
            </button>
          </div>
        </div>

        {/* 1. CLEAN TP PRENEURS HERO HEADER */}
        {contactUs.pageHeader.enabled ? (
          <header
            className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#034c85] via-[#023b68] to-[#012645] px-6 py-7 text-white shadow-sm sm:px-8 sm:py-9"
            style={
              hasHeroBackground
                ? {
                    backgroundImage: `linear-gradient(rgba(3, 76, 133, 0.88), rgba(2, 45, 82, 0.94)), url(${contactUs.pageHeader.backgroundImageDataUrl})`,
                    backgroundSize: "cover",
                    backgroundPosition: "center",
                  }
                : undefined
            }
          >
            <div className="relative z-10 max-w-2xl space-y-2">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-orange-300">
                <Headphones className="h-3.5 w-3.5 text-[#fe6f05]" />
                <span>
                  {isIndonesian ? "Pusat Bantuan & Kontak TP Preneurs" : "TP Preneurs Support & Contact"}
                </span>
              </div>

              <h1 className="text-2xl font-black tracking-tight text-white sm:text-3xl">
                {contactUs.pageHeader.pageTitle}
              </h1>

              <p className="text-xs leading-relaxed text-slate-200/90 sm:text-sm">
                {isIndonesian
                  ? "Hubungi tim layanan resmi TP Preneurs untuk bantuan transaksi, pengajuan retur/refund, pendaftaran penjual Edupreneur, maupun kerja sama."
                  : "Contact TP Preneurs official support for order assistance, return or refund inquiries, Edupreneur seller onboarding, or partnerships."}
              </p>

              <div className="inline-flex items-center gap-1.5 pt-1 text-[11px] font-medium text-slate-300">
                <Clock className="h-3.5 w-3.5 text-[#fe6f05]" />
                <span>{contactUs.callBox.text}</span>
              </div>
            </div>
          </header>
        ) : null}

        {/* 2. CONTACT INFO CARDS */}
        {cards.length > 0 ? (
          <section className="grid gap-4 sm:grid-cols-3">
            {cards.map((card) => {
              const Icon = card.Icon;
              return (
                <article
                  key={card.key}
                  className="group flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs transition hover:-translate-y-0.5 hover:border-[#034c85]/40 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-sky-500/40"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#034c85]/10 text-[#034c85] dark:bg-sky-900/40 dark:text-sky-300">
                        <Icon className="h-5 w-5 text-[#fe6f05]" />
                      </span>
                      <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#fe6f05]">
                        {card.title}
                      </span>
                    </div>

                    <div className="space-y-1">
                      {hasText(card.primary) ? (
                        card.href ? (
                          <a
                            href={card.href}
                            target={card.key === "address" ? "_blank" : undefined}
                            rel={card.key === "address" ? "noopener noreferrer" : undefined}
                            className="block break-words text-sm font-bold leading-snug text-slate-900 transition hover:text-[#fe6f05] dark:text-slate-100 dark:hover:text-[#fe6f05]"
                          >
                            {card.primary}
                          </a>
                        ) : (
                          <p className="break-words text-sm font-bold leading-snug text-slate-900 dark:text-slate-100">
                            {card.primary}
                          </p>
                        )
                      ) : null}

                      {hasText(card.text) ? (
                        <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                          {card.text}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  {card.actionHref ? (
                    <div className="mt-4 border-t border-slate-100 pt-3 dark:border-slate-800">
                      <a
                        href={card.actionHref}
                        target={card.external ? "_blank" : undefined}
                        rel={card.external ? "noopener noreferrer" : undefined}
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#034c85] transition hover:text-[#fe6f05] dark:text-sky-400 dark:hover:text-[#fe6f05]"
                      >
                        <span>{card.actionLabel}</span>
                        {card.key === "address" ? (
                          <ExternalLink className="h-3.5 w-3.5" />
                        ) : card.key === "call" ? (
                          <MessageCircle className="h-3.5 w-3.5" />
                        ) : (
                          <Send className="h-3.5 w-3.5" />
                        )}
                      </a>
                    </div>
                  ) : null}
                </article>
              );
            })}
          </section>
        ) : null}

        {/* 3. BALANCED 2-COLUMN CONTACT FORM & SUPPORT PANEL */}
        {showContactForm || showCustomImage ? (
          <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-8">
            <div className="grid items-start gap-8 lg:grid-cols-12">
              {showContactForm ? (
                <div className="space-y-5 lg:col-span-7">
                  <div className="space-y-1.5">
                    {hasText(contactUs.contactForm.title) ? (
                      <h2 className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-2xl">
                        {contactUs.contactForm.title}
                      </h2>
                    ) : null}
                    {hasText(contactUs.contactForm.description) ? (
                      <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                        {contactUs.contactForm.description}
                      </p>
                    ) : null}
                  </div>

                  <form onSubmit={onSubmit} className="space-y-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="contact-name"
                          className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300"
                        >
                          {isIndonesian ? "Nama Lengkap" : "Full Name"}{" "}
                          <span className="text-[#fe6f05]">*</span>
                        </label>
                        <input
                          id="contact-name"
                          type="text"
                          required
                          placeholder={
                            isIndonesian ? "Masukkan nama lengkap Anda" : "Enter your full name"
                          }
                          value={form.name}
                          onChange={(event) => onChange("name", event.target.value)}
                          className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 text-sm text-slate-900 transition placeholder:text-slate-400 focus:border-[#fe6f05] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#034c85]/20 dark:border-slate-700 dark:bg-slate-800/70 dark:text-white dark:focus:border-[#fe6f05]"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="contact-email"
                          className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300"
                        >
                          {isIndonesian ? "Alamat Email" : "Email Address"}{" "}
                          <span className="text-[#fe6f05]">*</span>
                        </label>
                        <input
                          id="contact-email"
                          type="email"
                          required
                          placeholder={isIndonesian ? "nama@email.com" : "you@email.com"}
                          value={form.email}
                          onChange={(event) => onChange("email", event.target.value)}
                          className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 text-sm text-slate-900 transition placeholder:text-slate-400 focus:border-[#fe6f05] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#034c85]/20 dark:border-slate-700 dark:bg-slate-800/70 dark:text-white dark:focus:border-[#fe6f05]"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="contact-message"
                        className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300"
                      >
                        {isIndonesian ? "Pesan atau Pertanyaan" : "Message"}{" "}
                        <span className="text-[#fe6f05]">*</span>
                      </label>
                      <textarea
                        id="contact-message"
                        rows={4}
                        required
                        placeholder={
                          isIndonesian
                            ? "Tuliskan detail pesanan, Nomor Invoice, atau pertanyaan Anda di sini..."
                            : "Write your inquiry, Invoice Number, or feedback here..."
                        }
                        value={form.message}
                        onChange={(event) => onChange("message", event.target.value)}
                        className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-3 text-sm text-slate-900 transition placeholder:text-slate-400 focus:border-[#fe6f05] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#034c85]/20 dark:border-slate-700 dark:bg-slate-800/70 dark:text-white dark:focus:border-[#fe6f05]"
                      />
                    </div>

                    {formError ? (
                      <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50/80 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
                        <AlertCircle className="h-4 w-4 shrink-0 text-rose-500" />
                        <span>{formError}</span>
                      </div>
                    ) : null}

                    {formSuccess ? (
                      <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/80 px-3.5 py-2.5 text-xs font-medium text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
                        <span>{formSuccess}</span>
                      </div>
                    ) : null}

                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#034c85] px-6 text-sm font-bold text-white shadow-sm transition hover:bg-[#023b68] disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {isSubmitting ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          <span>{isIndonesian ? "Mengirimkan..." : "Sending..."}</span>
                        </>
                      ) : (
                        <>
                          <span>{isIndonesian ? "Kirim Pesan" : "Send Message"}</span>
                          <Send className="h-4 w-4 text-orange-300" />
                        </>
                      )}
                    </button>
                  </form>
                </div>
              ) : null}

              {/* Right Column: Custom Graphic OR Direct Support Guide */}
              <div className={showContactForm ? "lg:col-span-5" : "lg:col-span-12"}>
                {showCustomImage ? (
                  <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-slate-50 shadow-xs dark:border-slate-800 dark:bg-slate-800">
                    <img
                      src={contactUs.middleLeftColumn.imageDataUrl}
                      alt={isIndonesian ? "Kontak TP Preneurs" : "Contact TP Preneurs"}
                      className="h-full max-h-[420px] w-full object-cover"
                    />
                  </div>
                ) : (
                  <aside className="space-y-4 rounded-2xl border border-slate-200/80 bg-slate-50/80 p-5 dark:border-slate-800 dark:bg-slate-950/60">
                    <div className="space-y-1">
                      <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#fe6f05]">
                        {isIndonesian ? "Layanan Cepat TP Preneurs" : "TP Preneurs Direct Desk"}
                      </span>
                      <h3 className="text-base font-extrabold text-slate-900 dark:text-slate-100">
                        {isIndonesian
                          ? "Butuh Respon Lebih Cepat?"
                          : "Need Faster Assistance?"}
                      </h3>
                      <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                        {isIndonesian
                          ? "Untuk kendala pembayaran iPaymu, pelacakan pesanan, atau klaim retur 2×24 jam, sertakan Nomor Invoice agar tim kami dapat membantu lebih cepat."
                          : "For iPaymu payment issues, shipment tracking, or 48-hour return claims, please include your Invoice Number so our team can assist you right away."}
                      </p>
                    </div>

                    <div className="space-y-2 border-t border-slate-200/80 pt-3 text-xs dark:border-slate-800">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-500 dark:text-slate-400">
                          {isIndonesian ? "Jam Layanan" : "Service Hours"}
                        </span>
                        <span className="font-bold text-slate-800 dark:text-slate-200">
                          {contactUs.callBox.text}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-500 dark:text-slate-400">
                          {isIndonesian ? "Estimasi Balas" : "Response SLA"}
                        </span>
                        <span className="font-bold text-slate-800 dark:text-slate-200">
                          {isIndonesian ? "Maks. 1×24 jam kerja" : "Within 24 business hrs"}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-col gap-2 pt-1">
                      <a
                        href={whatsAppUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#fe6f05] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#e05f00]"
                      >
                        <MessageCircle className="h-4 w-4" />
                        <span>
                          {isIndonesian
                            ? `WhatsApp Resmi (${contactUs.callBox.phone})`
                            : `Official WhatsApp (${contactUs.callBox.phone})`}
                        </span>
                      </a>
                      <Link
                        to={`/faq?lang=${lang}`}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 transition hover:border-[#034c85]/40 hover:text-[#034c85] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:text-sky-300"
                      >
                        <span>
                          {isIndonesian ? "Baca Tanya Jawab (FAQ)" : "Browse Frequently Asked Questions"}
                        </span>
                        <ChevronRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </aside>
                )}
              </div>
            </div>
          </section>
        ) : null}

        {/* 4. COMPACT POLICY & SUPPORT FOOTER STRIP */}
        <footer className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white px-5 py-4 text-xs dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 font-semibold text-slate-600 dark:text-slate-300">
            <Link to={`/faq?lang=${lang}`} className="hover:text-[#fe6f05]">
              FAQ
            </Link>
            <Link to={`/refund-policy?lang=${lang}`} className="hover:text-[#fe6f05]">
              {isIndonesian ? "Kebijakan Refund" : "Refund Policy"}
            </Link>
            <Link to={`/terms-and-conditions?lang=${lang}`} className="hover:text-[#fe6f05]">
              {isIndonesian ? "Syarat & Ketentuan" : "Terms & Conditions"}
            </Link>
            <Link to={`/privacy-policy?lang=${lang}`} className="hover:text-[#fe6f05]">
              {isIndonesian ? "Kebijakan Privasi" : "Privacy Policy"}
            </Link>
          </div>

          <div className="flex items-center gap-2">
            <a
              href={`mailto:${contactUs.emailBox.email}`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Mail className="h-3.5 w-3.5 text-[#034c85] dark:text-sky-400" />
              <span>Email</span>
            </a>
            <a
              href={whatsAppUrl}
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
