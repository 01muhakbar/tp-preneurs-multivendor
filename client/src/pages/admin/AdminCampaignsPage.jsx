import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import toast from "react-hot-toast";
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Calendar,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Copy,
  ExternalLink,
  Eye,
  Globe,
  Image as ImageIcon,
  Loader2,
  Package,
  Percent,
  Plus,
  RotateCcw,
  Save,
  Search,
  Sparkles,
  Tag,
  Ticket,
  Trash2,
  Upload,
  Zap,
} from "lucide-react";
import {
  fetchAdminCoupons,
  fetchAdminProducts,
  fetchAdminStoreCustomization,
  updateAdminStoreCustomization,
  uploadAdminImage,
} from "../../lib/adminApi.js";
import { resolveAssetUrl } from "../../lib/assetUrl.js";
import { formatCurrency } from "../../utils/format.js";
import "./AdminFlashSale.css";

const DEFAULT_OFFERS_ID = {
  pageHeader: {
    enabled: true,
    eyebrow: "FLASH SALE & PROMO SPESIAL",
    pageTitle: "Flash Sale",
    description:
      "Nikmati penawaran terbatas untuk produk kreatif dan karya inovasi mahasiswa.",
    backgroundImageDataUrl: "",
  },
  superDiscount: {
    enabled: true,
    activeCouponCode: "ALL",
  },
  dealsSection: {
    enabled: true,
    title: "Produk Flash Sale Pilihan",
    description: "Karya inovasi dan produk edupreneur dengan diskon spesial terbatas.",
  },
  flashSale: {
    enabled: true,
    startsAt: "",
    endsAt: "",
    showCountdown: true,
    selectionMode: "auto_discounted",
    productIds: [],
    maxProducts: 12,
  },
};

const DEFAULT_OFFERS_EN = {
  pageHeader: {
    enabled: true,
    eyebrow: "FLASH SALE & SPECIAL OFFERS",
    pageTitle: "Flash Sale",
    description:
      "Enjoy limited-time deals on creative products and student innovation works.",
    backgroundImageDataUrl: "",
  },
  superDiscount: {
    enabled: true,
    activeCouponCode: "ALL",
  },
  dealsSection: {
    enabled: true,
    title: "Flash Sale Products",
    description:
      "Curated student innovation works and edupreneur products with limited-time discounts.",
  },
  flashSale: {
    enabled: true,
    startsAt: "",
    endsAt: "",
    showCountdown: true,
    selectionMode: "auto_discounted",
    productIds: [],
    maxProducts: 12,
  },
};

const toDateTimeLocalInput = (isoValue) => {
  if (!isoValue) return "";
  const parsed = new Date(isoValue);
  if (Number.isNaN(parsed.getTime())) return "";
  const y = parsed.getFullYear();
  const m = String(parsed.getMonth() + 1).padStart(2, "0");
  const d = String(parsed.getDate()).padStart(2, "0");
  const hh = String(parsed.getHours()).padStart(2, "0");
  const mm = String(parsed.getMinutes()).padStart(2, "0");
  return `${y}-${m}-${d}T${hh}:${mm}`;
};

const fromDateTimeLocalInput = (localValue) => {
  const raw = String(localValue || "").trim();
  if (!raw) return "";
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? "" : parsed.toISOString();
};

const resolveCouponEligibility = (coupon) => {
  const scopeType = String(coupon?.scopeType || "PLATFORM").toUpperCase();
  const storeName = String(coupon?.store?.name || coupon?.storeName || "").trim();
  const active = Boolean(coupon?.active ?? coupon?.published);
  const now = Date.now();
  const startsAtMs = coupon?.startsAt ? Date.parse(coupon.startsAt) : null;
  const expiresAtMs = coupon?.expiresAt ? Date.parse(coupon.expiresAt) : null;

  let statusKey = "active";
  let labelId = "Aktif";
  let labelEn = "Active";
  if (!active) {
    statusKey = "inactive";
    labelId = "Nonaktif";
    labelEn = "Inactive";
  } else if (expiresAtMs && expiresAtMs < now) {
    statusKey = "expired";
    labelId = "Kedaluwarsa";
    labelEn = "Expired";
  } else if (startsAtMs && startsAtMs > now) {
    statusKey = "scheduled";
    labelId = "Terjadwal";
    labelEn = "Scheduled";
  }

  const isPlatform = scopeType === "PLATFORM";
  const eligible = statusKey === "active" && isPlatform;
  return {
    eligible,
    statusKey,
    labelId,
    labelEn,
    scopeType,
    isPlatform,
    storeName,
  };
};

const looksLikeLegacyIndonesianCopy = (formState) => {
  const combined = [
    formState?.pageHeader?.eyebrow,
    formState?.pageHeader?.description,
    formState?.dealsSection?.title,
    formState?.dealsSection?.description,
  ]
    .join(" ")
    .toLowerCase();
  return (
    combined.includes("penawaran") ||
    combined.includes("nikmati ") ||
    combined.includes("karya inovasi") ||
    combined.includes("produk promo") ||
    combined.includes("diskon spesial")
  );
};

const formatPreviewCountdown = (flashSale, nowMs, uiIsId) => {
  const startMs = flashSale?.startsAt ? Date.parse(flashSale.startsAt) : null;
  const endMs = flashSale?.endsAt ? Date.parse(flashSale.endsAt) : null;
  const pad = (v) => String(Math.max(0, Math.floor(v))).padStart(2, "0");

  const buildSpan = (ms) => {
    const totalSec = Math.max(0, Math.floor(ms / 1000));
    const d = Math.floor(totalSec / 86400);
    const h = Math.floor((totalSec % 86400) / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    return d > 0
      ? `${pad(d)}${uiIsId ? "h" : "d"} : ${pad(h)}${uiIsId ? "j" : "h"} : ${pad(m)}m : ${pad(s)}s`
      : `${pad(h)}${uiIsId ? "j" : "h"} : ${pad(m)}m : ${pad(s)}s`;
  };

  if (startMs && nowMs < startMs) {
    return `${uiIsId ? "Mulai" : "Starts"} ${buildSpan(startMs - nowMs)}`;
  }
  if (endMs && nowMs > endMs) {
    return uiIsId ? "Sesi Berakhir" : "Session Ended";
  }
  if (endMs && nowMs <= endMs) {
    return `${uiIsId ? "Sisa" : "Ends"} ${buildSpan(endMs - nowMs)}`;
  }
  return "";
};

const resolveFlashSaleStatus = (flashSale) => {
  if (!flashSale?.enabled) return "disabled";
  const now = Date.now();
  const startMs = flashSale.startsAt ? Date.parse(flashSale.startsAt) : null;
  const endMs = flashSale.endsAt ? Date.parse(flashSale.endsAt) : null;
  if (startMs && now < startMs) return "scheduled";
  if (endMs && now > endMs) return "ended";
  if (startMs || endMs) return "live";
  return "always_on";
};

function Switch({ checked, onChange, ariaLabel }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={Boolean(checked)}
      aria-label={ariaLabel}
      onClick={() => onChange?.(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-[#034c85] focus:ring-offset-2 ${
        checked ? "bg-[#034c85]" : "bg-slate-300 dark:bg-slate-700"
      }`}
    >
      <span
        className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
          checked ? "translate-x-5" : "translate-x-0"
        }`}
      />
    </button>
  );
}

export default function AdminCampaignsPage() {
  const { i18n } = useTranslation("admin");
  const queryClient = useQueryClient();
  const fileInputRef = useRef(null);

  const uiIsId =
    String(i18n.language || "").toLowerCase().startsWith("id") ||
    String(localStorage.getItem("adminLanguage") || "").toLowerCase().includes('"id"');

  // Content language edited independently from Admin UI chrome language
  const [contentLang, setContentLang] = useState(uiIsId ? "id" : "en");
  const [activeTab, setActiveTab] = useState("setup"); // "setup" | "products" | "coupons"
  const [couponSearch, setCouponSearch] = useState("");
  const [productSearch, setProductSearch] = useState("");
  const [copiedPreviewCode, setCopiedPreviewCode] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [uploadingBanner, setUploadingBanner] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [previewNow, setPreviewNow] = useState(() => Date.now());
  const [activeDiscountedCount, setActiveDiscountedCount] = useState(null);

  const defaultForm = contentLang === "id" ? DEFAULT_OFFERS_ID : DEFAULT_OFFERS_EN;
  const [form, setForm] = useState(defaultForm);

  const customizationQuery = useQuery({
    queryKey: ["admin-store-customization", contentLang],
    queryFn: () => fetchAdminStoreCustomization(contentLang),
    staleTime: 30_000,
  });

  const couponsQuery = useQuery({
    queryKey: ["admin-coupons-for-campaigns"],
    queryFn: () => fetchAdminCoupons({ page: 1, limit: 100 }),
    staleTime: 60_000,
  });

  const productsQuery = useQuery({
    queryKey: ["admin-products-for-flash-sale", productSearch],
    queryFn: () =>
      fetchAdminProducts({
        page: 1,
        limit: 50,
        q: productSearch.trim() || undefined,
        published: "true",
      }),
    staleTime: 30_000,
  });

  const availableCoupons = useMemo(() => {
    const raw =
      couponsQuery.data?.items ??
      couponsQuery.data?.data?.items ??
      couponsQuery.data?.data ??
      [];
    if (!Array.isArray(raw)) return [];
    return raw.filter((c) => c && c.code);
  }, [couponsQuery.data]);

  const eligibleCoupons = useMemo(
    () => availableCoupons.filter((c) => resolveCouponEligibility(c).eligible),
    [availableCoupons]
  );

  const filteredCoupons = useMemo(() => {
    if (!couponSearch.trim()) return availableCoupons;
    const q = couponSearch.toLowerCase().trim();
    return availableCoupons.filter(
      (c) =>
        c.code?.toLowerCase().includes(q) ||
        c.campaignName?.toLowerCase().includes(q)
    );
  }, [availableCoupons, couponSearch]);

  const catalogProducts = useMemo(() => {
    const raw = Array.isArray(productsQuery.data?.data)
      ? productsQuery.data.data
      : productsQuery.data?.items ??
        productsQuery.data?.data?.items ??
        productsQuery.data?.products ??
        [];
    return Array.isArray(raw) ? raw : [];
  }, [productsQuery.data]);

  const [productLookup, setProductLookup] = useState(() => new Map());
  useEffect(() => {
    if (!catalogProducts.length) return;
    setProductLookup((prev) => {
      const next = new Map(prev);
      catalogProducts.forEach((p) => {
        if (p?.id) next.set(Number(p.id), p);
      });
      return next;
    });
  }, [catalogProducts]);

  // Live 1-second tick for preview countdown when a schedule window is configured
  const hasPreviewSchedule = Boolean(form.flashSale.startsAt || form.flashSale.endsAt);
  useEffect(() => {
    if (!form.flashSale.enabled || !form.flashSale.showCountdown || !hasPreviewSchedule) {
      return undefined;
    }
    setPreviewNow(Date.now());
    const id = window.setInterval(() => setPreviewNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [form.flashSale.enabled, form.flashSale.showCountdown, hasPreviewSchedule]);

  // Sync form when remote data loads for selected contentLang
  useEffect(() => {
    const remoteOffers =
      customizationQuery.data?.customization?.offers ||
      customizationQuery.data?.offers;

    if (remoteOffers) {
      const remoteFlash = remoteOffers.flashSale || {};
      if (typeof remoteFlash.activeDiscountedCount === "number") {
        setActiveDiscountedCount(remoteFlash.activeDiscountedCount);
      }
      if (Array.isArray(remoteFlash.curatedProducts) && remoteFlash.curatedProducts.length > 0) {
        setProductLookup((prev) => {
          const next = new Map(prev);
          remoteFlash.curatedProducts.forEach((p) => {
            if (p?.id) next.set(Number(p.id), p);
          });
          return next;
        });
      }
      setForm({
        pageHeader: {
          enabled:
            typeof remoteOffers.pageHeader?.enabled === "boolean"
              ? remoteOffers.pageHeader.enabled
              : defaultForm.pageHeader.enabled,
          eyebrow:
            remoteOffers.pageHeader?.eyebrow || defaultForm.pageHeader.eyebrow,
          pageTitle:
            remoteOffers.pageHeader?.pageTitle || defaultForm.pageHeader.pageTitle,
          description:
            remoteOffers.pageHeader?.description || defaultForm.pageHeader.description,
          backgroundImageDataUrl:
            remoteOffers.pageHeader?.backgroundImageDataUrl ||
            remoteOffers.pageHeader?.backgroundImage ||
            "",
        },
        superDiscount: {
          enabled:
            typeof remoteOffers.superDiscount?.enabled === "boolean"
              ? remoteOffers.superDiscount.enabled
              : defaultForm.superDiscount.enabled,
          activeCouponCode:
            remoteOffers.superDiscount?.activeCouponCode ||
            remoteOffers.superDiscount?.couponCode ||
            "ALL",
        },
        dealsSection: {
          enabled:
            typeof remoteOffers.dealsSection?.enabled === "boolean"
              ? remoteOffers.dealsSection.enabled
              : defaultForm.dealsSection.enabled,
          title:
            remoteOffers.dealsSection?.title || defaultForm.dealsSection.title,
          description:
            remoteOffers.dealsSection?.description || defaultForm.dealsSection.description,
        },
        flashSale: {
          enabled:
            typeof remoteFlash.enabled === "boolean"
              ? remoteFlash.enabled
              : defaultForm.flashSale.enabled,
          startsAt: remoteFlash.startsAt || "",
          endsAt: remoteFlash.endsAt || "",
          showCountdown:
            typeof remoteFlash.showCountdown === "boolean"
              ? remoteFlash.showCountdown
              : defaultForm.flashSale.showCountdown,
          selectionMode:
            remoteFlash.selectionMode === "curated" ? "curated" : "auto_discounted",
          productIds: Array.isArray(remoteFlash.productIds)
            ? remoteFlash.productIds.map((v) => Number(v)).filter((n) => Number.isInteger(n) && n > 0)
            : [],
          maxProducts: Number(remoteFlash.maxProducts) || 12,
        },
      });
      setIsDirty(false);
    } else if (!customizationQuery.isLoading) {
      setForm(defaultForm);
      setIsDirty(false);
    }
  }, [customizationQuery.data, customizationQuery.isLoading, contentLang]);

  const updateForm = (updater) => {
    setForm((prev) => (typeof updater === "function" ? updater(prev) : updater));
    setIsDirty(true);
  };

  const selectedCoupon = useMemo(() => {
    if (
      !form.superDiscount.activeCouponCode ||
      form.superDiscount.activeCouponCode === "ALL"
    ) {
      return null;
    }
    return availableCoupons.find(
      (c) =>
        c.code.toUpperCase() === form.superDiscount.activeCouponCode.toUpperCase()
    );
  }, [form.superDiscount.activeCouponCode, availableCoupons]);

  const selectedCouponEligibility = selectedCoupon
    ? resolveCouponEligibility(selectedCoupon)
    : null;

  const flashSaleStatus = useMemo(
    () => resolveFlashSaleStatus(form.flashSale),
    [form.flashSale]
  );

  const handleSwitchContentLang = (nextLang) => {
    const normalized = nextLang === "id" ? "id" : "en";
    if (normalized === contentLang) return;
    if (isDirty) {
      const ok = window.confirm(
        uiIsId
          ? "Ada perubahan yang belum disimpan pada bahasa saat ini. Tetap pindah bahasa konten?"
          : "You have unsaved changes in the current content language. Switch anyway?"
      );
      if (!ok) return;
    }
    setContentLang(normalized);
  };

  const handleRestoreTextOnly = () => {
    updateForm((prev) => ({
      ...prev,
      pageHeader: {
        ...prev.pageHeader,
        eyebrow: defaultForm.pageHeader.eyebrow,
        pageTitle: defaultForm.pageHeader.pageTitle,
        description: defaultForm.pageHeader.description,
      },
      dealsSection: {
        ...prev.dealsSection,
        title: defaultForm.dealsSection.title,
        description: defaultForm.dealsSection.description,
      },
    }));
    toast.success(
      uiIsId
        ? `Teks default bahasa ${contentLang.toUpperCase()} diterapkan (gambar, jadwal & kurasi tetap aman). Klik Simpan Perubahan.`
        : `Default ${contentLang.toUpperCase()} copy applied (banner, schedule & curated products preserved). Click Save Changes.`
    );
  };

  const handleRestoreDefaults = () => {
    const confirmed = window.confirm(
      uiIsId
        ? "Pulihkan seluruh pengaturan Flash Sale ke bawaan (termasuk teks, jadwal, & mode produk)? Klik Simpan Perubahan setelahnya untuk menerbitkan."
        : "Restore all Flash Sale settings to defaults (including text, schedule & product mode)? Click Save Changes afterward to publish."
    );
    if (!confirmed) return;
    updateForm(defaultForm);
    toast(
      uiIsId
        ? "Preset dipulihkan di formulir. Klik 'Simpan Perubahan' untuk menerbitkan."
        : "Preset restored in form. Click 'Save Changes' to publish."
    );
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (
        form.flashSale.startsAt &&
        form.flashSale.endsAt &&
        Date.parse(form.flashSale.endsAt) < Date.parse(form.flashSale.startsAt)
      ) {
        throw new Error(
          uiIsId
            ? "Waktu berakhir Flash Sale tidak boleh lebih awal dari waktu mulai."
            : "Flash Sale end time must be after start time."
        );
      }

      const payload = {
        offers: {
          pageHeader: {
            enabled: Boolean(form.pageHeader.enabled),
            eyebrow: String(form.pageHeader.eyebrow || "").trim(),
            pageTitle: String(form.pageHeader.pageTitle || "").trim(),
            description: String(form.pageHeader.description || "").trim(),
            backgroundImageDataUrl: String(
              form.pageHeader.backgroundImageDataUrl || ""
            ).trim(),
            backgroundImageCleared: !String(
              form.pageHeader.backgroundImageDataUrl || ""
            ).trim(),
          },
          superDiscount: {
            enabled: Boolean(form.superDiscount.enabled),
            activeCouponCode: String(
              form.superDiscount.activeCouponCode || "ALL"
            )
              .trim()
              .toUpperCase(),
          },
          dealsSection: {
            enabled: Boolean(form.dealsSection.enabled),
            title: String(form.dealsSection.title || "").trim(),
            description: String(form.dealsSection.description || "").trim(),
          },
          flashSale: {
            enabled: Boolean(form.flashSale.enabled),
            startsAt: form.flashSale.startsAt || "",
            endsAt: form.flashSale.endsAt || "",
            showCountdown: Boolean(form.flashSale.showCountdown),
            selectionMode:
              form.flashSale.selectionMode === "curated"
                ? "curated"
                : "auto_discounted",
            productIds: form.flashSale.productIds,
            maxProducts: Math.min(48, Math.max(4, Number(form.flashSale.maxProducts) || 12)),
          },
        },
        isPublished: true,
      };

      return updateAdminStoreCustomization(contentLang, payload);
    },
    onSuccess: async () => {
      setIsDirty(false);
      toast.success(
        uiIsId
          ? `Pengaturan Flash Sale (${contentLang.toUpperCase()}) berhasil disimpan & diterbitkan!`
          : `Flash Sale (${contentLang.toUpperCase()}) settings saved and published!`
      );
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin-store-customization"] }),
        queryClient.invalidateQueries({ queryKey: ["store-customization"] }),
        queryClient.invalidateQueries({ queryKey: ["public-store-customization"] }),
        queryClient.invalidateQueries({ queryKey: ["storefront", "customization"] }),
        queryClient.invalidateQueries({ queryKey: ["store-coupons-all"] }),
        queryClient.invalidateQueries({ queryKey: ["storefront", "products"] }),
      ]);
    },
    onError: (err) => {
      toast.error(
        err?.response?.data?.message ||
          err?.message ||
          (uiIsId ? "Gagal menyimpan pengaturan Flash Sale." : "Failed to save Flash Sale settings.")
      );
    },
  });

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setUploadError("");
    const validTypes = ["image/jpeg", "image/png", "image/webp"];
    if (!validTypes.includes(file.type)) {
      setUploadError(
        uiIsId
          ? "Hanya format JPG, PNG, atau WebP yang diizinkan."
          : "Only JPG, PNG, or WebP files are allowed."
      );
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setUploadError(
        uiIsId ? "Ukuran gambar maksimal 5MB." : "Maximum image size is 5MB."
      );
      return;
    }

    setUploadingBanner(true);
    try {
      const uploaded = await uploadAdminImage(file);
      const uploadedUrl = String(uploaded?.url || "").trim();
      if (!uploadedUrl) throw new Error("Upload did not return image URL.");
      updateForm((prev) => ({
        ...prev,
        pageHeader: { ...prev.pageHeader, backgroundImageDataUrl: uploadedUrl },
      }));
      toast.success(
        uiIsId
          ? "Gambar banner tersimpan di database. Klik Simpan Perubahan untuk menerbitkan."
          : "Banner image uploaded to database. Click Save Changes to publish."
      );
    } catch (err) {
      setUploadError(
        err?.response?.data?.message ||
          err?.message ||
          (uiIsId ? "Gagal mengunggah gambar banner." : "Failed to upload banner image.")
      );
    } finally {
      setUploadingBanner(false);
    }
  };

  const handleCopyPreview = () => {
    const code = selectedCoupon?.code || form.superDiscount.activeCouponCode;
    if (!code || code === "ALL") return;
    navigator.clipboard?.writeText(code);
    setCopiedPreviewCode(true);
    setTimeout(() => setCopiedPreviewCode(false), 2000);
  };

  const toggleCuratedProduct = (productId) => {
    const id = Number(productId);
    if (!id) return;
    updateForm((prev) => {
      const exists = prev.flashSale.productIds.includes(id);
      const nextIds = exists
        ? prev.flashSale.productIds.filter((v) => v !== id)
        : [...prev.flashSale.productIds, id].slice(0, 48);
      return {
        ...prev,
        flashSale: {
          ...prev.flashSale,
          selectionMode: "curated",
          productIds: nextIds,
        },
      };
    });
  };

  const moveCuratedProduct = (index, direction) => {
    updateForm((prev) => {
      const list = [...prev.flashSale.productIds];
      const targetIndex = index + direction;
      if (targetIndex < 0 || targetIndex >= list.length) return prev;
      [list[index], list[targetIndex]] = [list[targetIndex], list[index]];
      return {
        ...prev,
        flashSale: { ...prev.flashSale, productIds: list },
      };
    });
  };

  const setQuick24hSchedule = () => {
    const now = new Date();
    const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
    updateForm((prev) => ({
      ...prev,
      flashSale: {
        ...prev.flashSale,
        enabled: true,
        showCountdown: true,
        startsAt: now.toISOString(),
        endsAt: tomorrow.toISOString(),
      },
    }));
  };

  const bannerPreviewSrc = resolveAssetUrl(form.pageHeader.backgroundImageDataUrl);
  const showLegacyEnNotice =
    contentLang === "en" && looksLikeLegacyIndonesianCopy(form);
  const previewCountdownText = useMemo(
    () => formatPreviewCountdown(form.flashSale, previewNow, uiIsId),
    [form.flashSale, previewNow, uiIsId]
  );
  const activeCouponsLabel = uiIsId
    ? `${eligibleCoupons.length} Kupon Aktif`
    : `${eligibleCoupons.length} Active ${eligibleCoupons.length === 1 ? "Coupon" : "Coupons"}`;
  const statusBadgeMap = {
    live: {
      dot: "bg-emerald-500 animate-pulse",
      label: uiIsId ? "Sedang Berlangsung" : "Live Now",
    },
    scheduled: {
      dot: "bg-sky-500",
      label: uiIsId ? "Terjadwal" : "Scheduled",
    },
    ended: {
      dot: "bg-rose-500",
      label: uiIsId ? "Sesi Berakhir" : "Ended",
    },
    disabled: {
      dot: "bg-slate-400",
      label: uiIsId ? "Nonaktif" : "Disabled",
    },
    always_on: {
      dot: "bg-emerald-500",
      label: uiIsId ? "Aktif (Tanpa Batas)" : "Active (Always On)",
    },
  };
  const currentStatusMeta = statusBadgeMap[flashSaleStatus] || statusBadgeMap.always_on;

  return (
    <div className="space-y-6 p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto">
      {/* Top Header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between border-b border-slate-200 pb-5 dark:border-slate-800">
        <div className="min-w-0">
          <nav className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            <Link
              to="/admin/catalog/products"
              className="hover:text-[#034c85] dark:hover:text-sky-400 transition"
            >
              {uiIsId ? "Katalog" : "Catalog"}
            </Link>
            <ChevronRight size={13} className="text-slate-400" />
            <span className="text-[#fe6f05] font-bold">Flash Sale</span>
          </nav>

          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 flex items-center gap-2.5 sm:text-3xl">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#fe6f05]/30 bg-[#fe6f05]/15 text-[#fe6f05]">
              <Zap className="h-5 w-5" />
            </span>
            {uiIsId ? "Flash Sale & Promo" : "Flash Sale & Offers"}
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            {uiIsId
              ? "Kelola jadwal countdown Flash Sale, banner promo, kurasi produk diskon, dan voucher unggulan pada halaman /offers & /flash-sale."
              : "Manage Flash Sale countdown schedule, promotional banner, curated deals, and featured vouchers for /offers & /flash-sale."}
          </p>
        </div>

        {/* Action Controls (single aligned row on desktop) */}
        <div className="flex flex-wrap lg:flex-nowrap items-center gap-2 shrink-0">
          <Link
            to="/flash-sale"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 shadow-sm transition hover:border-[#034c85] hover:bg-slate-50 hover:text-[#034c85] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-sky-400 dark:hover:text-sky-300"
          >
            <ExternalLink className="h-3.5 w-3.5 text-[#034c85] dark:text-sky-400" />
            <span>{uiIsId ? "Lihat Live" : "View Live"}</span>
          </Link>

          <button
            type="button"
            onClick={handleRestoreDefaults}
            title={uiIsId ? "Pulihkan seluruh pengaturan bawaan" : "Restore all default settings"}
            className="inline-flex h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 shadow-sm transition hover:border-amber-400 hover:bg-amber-50/50 hover:text-amber-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
          >
            <RotateCcw className="h-3.5 w-3.5 text-amber-500" />
            <span className="hidden sm:inline">
              {uiIsId ? "Reset Semua" : "Reset All"}
            </span>
          </button>

          {/* Content Language Switcher (does not hijack Admin UI chrome language) */}
          <div
            className="inline-flex h-10 items-center rounded-lg border border-slate-200 bg-slate-100 p-1 dark:border-slate-700 dark:bg-slate-800"
            title={uiIsId ? "Pilih bahasa konten Flash Sale" : "Select Flash Sale content language"}
          >
            <button
              type="button"
              onClick={() => handleSwitchContentLang("id")}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-bold transition ${
                contentLang === "id"
                  ? "bg-[#034c85] text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
              }`}
            >
              <Globe className="h-3 w-3" />
              ID
            </button>
            <button
              type="button"
              onClick={() => handleSwitchContentLang("en")}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-bold transition ${
                contentLang === "en"
                  ? "bg-[#034c85] text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
              }`}
            >
              <Globe className="h-3 w-3" />
              EN
            </button>
          </div>

          <button
            type="button"
            onClick={() => saveMutation.mutate()}
            disabled={saveMutation.isPending || uploadingBanner}
            className="fs-btn-primary inline-flex h-10 items-center justify-center gap-2 whitespace-nowrap rounded-lg px-4 text-xs font-bold text-white transition disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saveMutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            <span>
              {saveMutation.isPending
                ? uiIsId
                  ? "Menyimpan..."
                  : "Saving..."
                : uiIsId
                  ? "Simpan Perubahan"
                  : "Save Changes"}
            </span>
          </button>
        </div>
      </div>

      {/* Unsaved Changes Banner */}
      {isDirty ? (
        <div className="fs-unsaved-banner flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-3 text-xs font-semibold">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-[#fe6f05]" />
            <span>
              {uiIsId
                ? `Ada perubahan belum disimpan untuk konten bahasa ${contentLang.toUpperCase()}. Klik 'Simpan Perubahan' agar tampil realtime di storefront.`
                : `You have unsaved changes for ${contentLang.toUpperCase()} content. Click 'Save Changes' to publish live.`}
            </span>
          </div>
          <button
            type="button"
            onClick={() => saveMutation.mutate()}
            disabled={saveMutation.isPending || uploadingBanner}
            className="fs-btn-primary rounded-lg px-3.5 py-1.5 text-xs font-bold text-white"
          >
            {uiIsId ? "Simpan Sekarang" : "Save Now"}
          </button>
        </div>
      ) : null}

      {/* 4 KPI Summary Cards */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Flash Sale Overview">
        <article className="relative overflow-hidden rounded-2xl border border-slate-200 border-t-2 border-t-[#fe6f05] bg-white p-4 shadow-sm dark:border-slate-800 dark:border-t-[#fe6f05] dark:bg-slate-900">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {uiIsId ? "Status Flash Sale" : "Flash Sale Status"}
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#fe6f05]/15 text-[#fe6f05]">
              <Zap className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2.5 flex items-center gap-2">
            <span className={`h-2.5 w-2.5 rounded-full ${currentStatusMeta.dot}`} />
            <strong className="text-base font-bold text-slate-900 dark:text-slate-100">
              {currentStatusMeta.label}
            </strong>
          </div>
        </article>

        <article className="relative overflow-hidden rounded-2xl border border-slate-200 border-t-2 border-t-[#034c85] bg-white p-4 shadow-sm dark:border-slate-800 dark:border-t-[#034c85] dark:bg-slate-900">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {uiIsId ? "Countdown Timer" : "Countdown Timer"}
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#034c85]/10 text-[#034c85] dark:bg-sky-950/50 dark:text-sky-300">
              <Clock className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2.5 flex items-center gap-2">
            <strong className="text-base font-bold text-slate-900 dark:text-slate-100 truncate">
              {form.flashSale.showCountdown && (form.flashSale.startsAt || form.flashSale.endsAt)
                ? uiIsId
                  ? "Aktif di Halaman"
                  : "Active Live"
                : uiIsId
                  ? "Tanpa Jadwal"
                  : "No Schedule"}
            </strong>
          </div>
        </article>

        <article className="relative overflow-hidden rounded-2xl border border-slate-200 border-t-2 border-t-[#fe6f05] bg-white p-4 shadow-sm dark:border-slate-800 dark:border-t-[#fe6f05] dark:bg-slate-900">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {uiIsId ? "Voucher Unggulan" : "Featured Voucher"}
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#fe6f05]/10 text-[#fe6f05]">
              <Ticket className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2.5 flex items-center gap-2 min-w-0">
            <strong className="text-base font-bold text-slate-900 dark:text-slate-100 truncate font-mono">
              {!form.superDiscount.enabled
                ? uiIsId
                  ? "Nonaktif"
                  : "Disabled"
                : form.superDiscount.activeCouponCode === "ALL"
                  ? uiIsId
                    ? "Semua Kupon Aktif"
                    : "All Active Coupons"
                  : selectedCoupon?.code || form.superDiscount.activeCouponCode}
            </strong>
          </div>
        </article>

        <article className="relative overflow-hidden rounded-2xl border border-slate-200 border-t-2 border-t-emerald-500 bg-white p-4 shadow-sm dark:border-slate-800 dark:border-t-emerald-500 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {uiIsId ? "Produk Flash Sale" : "Flash Sale Products"}
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400">
              <Package className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2.5 flex items-center gap-2">
            <strong className="text-base font-bold text-slate-900 dark:text-slate-100">
              {form.flashSale.selectionMode === "curated"
                ? uiIsId
                  ? `${form.flashSale.productIds.length} Produk Terkurasi`
                  : `${form.flashSale.productIds.length} Curated`
                : uiIsId
                  ? `Otomatis (Maks ${form.flashSale.maxProducts})`
                  : `Auto (Max ${form.flashSale.maxProducts})`}
            </strong>
          </div>
        </article>
      </section>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 overflow-x-auto">
        <button
          type="button"
          onClick={() => setActiveTab("setup")}
          className={`flex items-center gap-2 whitespace-nowrap border-b-2 px-4 py-2.5 text-xs sm:text-sm font-bold transition ${
            activeTab === "setup"
              ? "border-[#fe6f05] text-[#fe6f05]"
              : "border-transparent text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
          }`}
        >
          <Zap className="h-4 w-4" />
          <span>{uiIsId ? "Pengaturan & Jadwal" : "Flash Sale Setup"}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("products")}
          className={`flex items-center gap-2 whitespace-nowrap border-b-2 px-4 py-2.5 text-xs sm:text-sm font-bold transition ${
            activeTab === "products"
              ? "border-[#fe6f05] text-[#fe6f05]"
              : "border-transparent text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
          }`}
        >
          <Package className="h-4 w-4" />
          <span>{uiIsId ? "Produk Flash Sale" : "Flash Sale Products"}</span>
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            {form.flashSale.selectionMode === "curated"
              ? form.flashSale.productIds.length
              : "Auto"}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("coupons")}
          className={`flex items-center gap-2 whitespace-nowrap border-b-2 px-4 py-2.5 text-xs sm:text-sm font-bold transition ${
            activeTab === "coupons"
              ? "border-[#fe6f05] text-[#fe6f05]"
              : "border-transparent text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
          }`}
        >
          <Ticket className="h-4 w-4" />
          <span>{uiIsId ? "Kupon Promo" : "Promo Coupons"}</span>
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            {eligibleCoupons.length}/{availableCoupons.length}
          </span>
        </button>
      </div>

      {customizationQuery.isLoading ? (
        <div className="flex h-64 items-center justify-center rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-3 text-sm font-semibold text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin text-[#034c85]" />
            <span>{uiIsId ? "Memuat pengaturan Flash Sale..." : "Loading Flash Sale settings..."}</span>
          </div>
        </div>
      ) : activeTab === "setup" ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left Form Column (7 cols) */}
          <div className="space-y-6 lg:col-span-7">
            {/* Card 0: Flash Sale Schedule & Countdown */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#fe6f05]/15 text-[#fe6f05]">
                    <Clock className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                      {uiIsId ? "Jadwal & Countdown Flash Sale" : "Flash Sale Schedule & Countdown"}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {uiIsId
                        ? "Atur rentang waktu sesi Flash Sale dan tampilkan hitung mundur realtime."
                        : "Configure Flash Sale session window and live countdown timer."}
                    </p>
                  </div>
                </div>
                <Switch
                  checked={form.flashSale.enabled}
                  onChange={(checked) =>
                    updateForm((prev) => ({
                      ...prev,
                      flashSale: { ...prev.flashSale, enabled: checked },
                    }))
                  }
                  ariaLabel="Toggle Flash Sale Schedule"
                />
              </div>

              <div className="mt-5 space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                      {uiIsId ? "Waktu Mulai" : "Start Date & Time"}
                    </label>
                    <input
                      type="datetime-local"
                      value={toDateTimeLocalInput(form.flashSale.startsAt)}
                      onChange={(e) =>
                        updateForm((prev) => ({
                          ...prev,
                          flashSale: {
                            ...prev.flashSale,
                            startsAt: fromDateTimeLocalInput(e.target.value),
                          },
                        }))
                      }
                      className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs sm:text-sm text-slate-900 outline-none focus:border-[#034c85] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                      {uiIsId ? "Waktu Berakhir" : "End Date & Time"}
                    </label>
                    <input
                      type="datetime-local"
                      value={toDateTimeLocalInput(form.flashSale.endsAt)}
                      onChange={(e) =>
                        updateForm((prev) => ({
                          ...prev,
                          flashSale: {
                            ...prev.flashSale,
                            endsAt: fromDateTimeLocalInput(e.target.value),
                          },
                        }))
                      }
                      className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs sm:text-sm text-slate-900 outline-none focus:border-[#034c85] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-800/40">
                  <div className="flex items-center gap-2.5">
                    <Switch
                      checked={form.flashSale.showCountdown}
                      onChange={(checked) =>
                        updateForm((prev) => ({
                          ...prev,
                          flashSale: { ...prev.flashSale, showCountdown: checked },
                        }))
                      }
                      ariaLabel="Toggle Countdown Display"
                    />
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                      {uiIsId ? "Tampilkan Countdown Timer di Banner" : "Display Live Countdown Timer"}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={setQuick24hSchedule}
                      className="rounded-lg border border-[#fe6f05]/40 bg-[#fe6f05]/10 px-2.5 py-1 text-[11px] font-bold text-[#fe6f05] hover:bg-[#fe6f05]/20"
                    >
                      {uiIsId ? "Set 24 Jam dari Sekarang" : "Set Next 24 Hours"}
                    </button>
                    {form.flashSale.startsAt || form.flashSale.endsAt ? (
                      <button
                        type="button"
                        onClick={() =>
                          updateForm((prev) => ({
                            ...prev,
                            flashSale: { ...prev.flashSale, startsAt: "", endsAt: "" },
                          }))
                        }
                        className="rounded-lg border border-slate-300 px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                      >
                        {uiIsId ? "Reset Jadwal" : "Clear"}
                      </button>
                    ) : null}
                  </div>
                </div>
              </div>
            </div>

            {/* Card 1: Hero Banner */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#034c85]/10 text-[#034c85] dark:bg-sky-950/50 dark:text-sky-300">
                    <Sparkles className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                      {uiIsId ? `Banner Hero Flash Sale (${contentLang.toUpperCase()})` : `Flash Sale Hero Banner (${contentLang.toUpperCase()})`}
                    </h2>
                  </div>
                </div>
                <Switch
                  checked={form.pageHeader.enabled}
                  onChange={(checked) =>
                    updateForm((prev) => ({
                      ...prev,
                      pageHeader: { ...prev.pageHeader, enabled: checked },
                    }))
                  }
                  ariaLabel="Toggle Hero Banner"
                />
              </div>

              <div className="mt-5 space-y-4">
                {showLegacyEnNotice ? (
                  <div className="fs-lang-hint-banner flex flex-wrap items-center justify-between gap-2.5 rounded-lg px-3.5 py-2.5 text-xs">
                    <span className="font-medium">
                      {uiIsId
                        ? "Konten bahasa EN saat ini masih berisi teks lama berbahasa Indonesia."
                        : "EN content currently contains legacy Indonesian copy from earlier settings."}
                    </span>
                    <button
                      type="button"
                      onClick={handleRestoreTextOnly}
                      className="fs-btn-navy inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-bold text-white shrink-0"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>
                        {uiIsId ? "Isi Teks Default EN" : "Fill English Defaults (Text Only)"}
                      </span>
                    </button>
                  </div>
                ) : null}
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                    {uiIsId ? "Tag Badge (Eyebrow)" : "Eyebrow Tag"}
                  </label>
                  <input
                    type="text"
                    value={form.pageHeader.eyebrow}
                    onChange={(e) =>
                      updateForm((prev) => ({
                        ...prev,
                        pageHeader: { ...prev.pageHeader, eyebrow: e.target.value },
                      }))
                    }
                    placeholder="FLASH SALE & PROMO SPESIAL"
                    className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs sm:text-sm text-slate-900 outline-none focus:border-[#034c85] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                    {uiIsId ? "Judul Banner" : "Banner Title"}
                  </label>
                  <input
                    type="text"
                    value={form.pageHeader.pageTitle}
                    onChange={(e) =>
                      updateForm((prev) => ({
                        ...prev,
                        pageHeader: { ...prev.pageHeader, pageTitle: e.target.value },
                      }))
                    }
                    placeholder="Flash Sale"
                    className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs sm:text-sm text-slate-900 outline-none focus:border-[#034c85] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                    {uiIsId ? "Deskripsi Singkat" : "Short Description"}
                  </label>
                  <textarea
                    rows={2}
                    value={form.pageHeader.description}
                    onChange={(e) =>
                      updateForm((prev) => ({
                        ...prev,
                        pageHeader: { ...prev.pageHeader, description: e.target.value },
                      }))
                    }
                    className="mt-1.5 block w-full resize-none rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs sm:text-sm text-slate-900 outline-none focus:border-[#034c85] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                      {uiIsId ? "Gambar Latar Banner" : "Banner Background Image"}
                    </label>
                    <span className="text-[11px] font-medium text-slate-400">
                      PNG, JPG, WebP • Max 5MB (DB Persisted)
                    </span>
                  </div>

                  {bannerPreviewSrc ? (
                    <div className="relative mb-3 overflow-hidden rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950/50">
                      <div className="relative h-28 w-full overflow-hidden">
                        <img
                          src={bannerPreviewSrc}
                          alt="Banner Preview"
                          className="h-full w-full object-cover"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/65 to-transparent" />
                        <div className="absolute bottom-2 left-3 right-3 flex items-center justify-between text-xs text-white">
                          <span className="font-semibold flex items-center gap-1.5">
                            <ImageIcon className="h-3.5 w-3.5 text-sky-400" />
                            {uiIsId ? "Pratinjau Banner" : "Banner Preview"}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              updateForm((prev) => ({
                                ...prev,
                                pageHeader: {
                                  ...prev.pageHeader,
                                  backgroundImageDataUrl: "",
                                },
                              }))
                            }
                            className="inline-flex items-center gap-1 rounded-lg bg-rose-600/90 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-rose-700"
                          >
                            <Trash2 className="h-3 w-3" />
                            <span>{uiIsId ? "Hapus Gambar" : "Remove Image"}</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : null}

                  <div className="flex flex-wrap items-center gap-2.5">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={uploadingBanner}
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 shadow-sm transition hover:border-[#034c85] hover:text-[#034c85] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 disabled:opacity-60"
                    >
                      {uploadingBanner ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-[#fe6f05]" />
                      ) : (
                        <Upload className="h-3.5 w-3.5 text-[#fe6f05]" />
                      )}
                      <span>
                        {uploadingBanner
                          ? uiIsId
                            ? "Mengunggah..."
                            : "Uploading..."
                          : uiIsId
                            ? "Unggah Gambar"
                            : "Upload Image"}
                      </span>
                    </button>
                  </div>

                  {uploadError ? (
                    <p className="mt-1.5 text-xs text-rose-600 dark:text-rose-400">{uploadError}</p>
                  ) : null}

                  <div className="mt-2.5">
                    <input
                      type="text"
                      value={form.pageHeader.backgroundImageDataUrl}
                      onChange={(e) =>
                        updateForm((prev) => ({
                          ...prev,
                          pageHeader: {
                            ...prev.pageHeader,
                            backgroundImageDataUrl: e.target.value,
                          },
                        }))
                      }
                      placeholder={
                        uiIsId
                          ? "Atau tempel URL gambar (/uploads/... atau https://...)"
                          : "Or paste direct image URL (/uploads/... or https://...)"
                      }
                      className="block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs sm:text-sm text-slate-900 outline-none focus:border-[#034c85] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Card 2: Featured Voucher */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#fe6f05]/10 text-[#fe6f05]">
                    <Ticket className="h-5 w-5" />
                  </div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    {uiIsId ? "Voucher Unggulan" : "Featured Voucher"}
                  </h2>
                </div>
                <Switch
                  checked={form.superDiscount.enabled}
                  onChange={(checked) =>
                    updateForm((prev) => ({
                      ...prev,
                      superDiscount: { ...prev.superDiscount, enabled: checked },
                    }))
                  }
                  ariaLabel="Toggle Featured Voucher"
                />
              </div>

              <div className="mt-5 space-y-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                    {uiIsId ? "Pilih Kupon Platform Aktif" : "Select Active Platform Coupon"}
                  </label>
                  <select
                    value={form.superDiscount.activeCouponCode}
                    onChange={(e) =>
                      updateForm((prev) => ({
                        ...prev,
                        superDiscount: {
                          ...prev.superDiscount,
                          activeCouponCode: e.target.value,
                        },
                      }))
                    }
                    className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs sm:text-sm font-medium text-slate-900 outline-none focus:border-[#034c85] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  >
                    <option value="ALL">
                      {uiIsId
                        ? "ALL - Tampilkan Semua Kupon Platform Aktif"
                        : "ALL - Display All Active Platform Coupons"}
                    </option>
                    {availableCoupons.map((coupon) => {
                      const elig = resolveCouponEligibility(coupon);
                      return (
                        <option
                          key={coupon.id}
                          value={coupon.code}
                          disabled={!elig.eligible}
                        >
                          {coupon.code} —{" "}
                          {coupon.discountType === "percent"
                            ? `${coupon.amount}%`
                            : formatCurrency(coupon.amount)}{" "}
                          {coupon.campaignName ? `(${coupon.campaignName})` : ""}{" "}
                          {!elig.eligible
                            ? `[${uiIsId ? elig.labelId : elig.labelEn}]`
                            : ""}
                        </option>
                      );
                    })}
                  </select>
                </div>

                {selectedCoupon && selectedCouponEligibility ? (
                  <div
                    className={`flex items-center justify-between rounded-xl border p-3.5 ${
                      selectedCouponEligibility.eligible
                        ? "border-amber-200/80 bg-amber-50/60 dark:border-amber-900/40 dark:bg-amber-950/20"
                        : "border-rose-300 bg-rose-50/70 dark:border-rose-800 dark:bg-rose-950/30"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#fe6f05] text-white">
                        <Tag className="h-4 w-4" />
                      </span>
                      <div>
                        <div className="font-mono text-xs font-black text-slate-900 dark:text-slate-100">
                          {selectedCoupon.code}
                        </div>
                        <div className="text-[11px] text-slate-600 dark:text-slate-400">
                          {selectedCoupon.discountType === "percent"
                            ? `${selectedCoupon.amount}% OFF`
                            : `${formatCurrency(selectedCoupon.amount)} OFF`}{" "}
                          • Min. {formatCurrency(selectedCoupon.minSpend || 0)}
                        </div>
                      </div>
                    </div>
                    <span
                      className={`rounded-md border px-2 py-0.5 text-[10px] font-bold ${
                        selectedCouponEligibility.eligible
                          ? "border-emerald-300 bg-emerald-100 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                          : "border-rose-300 bg-rose-100 text-rose-700 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300"
                      }`}
                    >
                      {uiIsId ? selectedCouponEligibility.labelId : selectedCouponEligibility.labelEn}
                    </span>
                  </div>
                ) : null}
              </div>
            </div>

            {/* Card 3: Deals Showcase Section */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400">
                    <Percent className="h-5 w-5" />
                  </div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    {uiIsId ? "Seksi Katalog Produk Flash Sale" : "Flash Sale Deals Section"}
                  </h2>
                </div>
                <Switch
                  checked={form.dealsSection.enabled}
                  onChange={(checked) =>
                    updateForm((prev) => ({
                      ...prev,
                      dealsSection: { ...prev.dealsSection, enabled: checked },
                    }))
                  }
                  ariaLabel="Toggle Deals Section"
                />
              </div>

              <div className="mt-5 space-y-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                    {uiIsId ? "Judul Seksi" : "Section Title"}
                  </label>
                  <input
                    type="text"
                    value={form.dealsSection.title}
                    onChange={(e) =>
                      updateForm((prev) => ({
                        ...prev,
                        dealsSection: { ...prev.dealsSection, title: e.target.value },
                      }))
                    }
                    className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs sm:text-sm text-slate-900 outline-none focus:border-[#034c85] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                    {uiIsId ? "Deskripsi Seksi" : "Section Description"}
                  </label>
                  <input
                    type="text"
                    value={form.dealsSection.description}
                    onChange={(e) =>
                      updateForm((prev) => ({
                        ...prev,
                        dealsSection: { ...prev.dealsSection, description: e.target.value },
                      }))
                    }
                    className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs sm:text-sm text-slate-900 outline-none focus:border-[#034c85] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                    {uiIsId ? "Maksimal Produk Ditampilkan" : "Max Products Displayed"}
                  </label>
                  <input
                    type="number"
                    min={4}
                    max={48}
                    value={form.flashSale.maxProducts}
                    onChange={(e) =>
                      updateForm((prev) => ({
                        ...prev,
                        flashSale: {
                          ...prev.flashSale,
                          maxProducts: Math.min(48, Math.max(4, Number(e.target.value) || 12)),
                        },
                      }))
                    }
                    className="mt-1.5 block w-36 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs sm:text-sm text-slate-900 outline-none focus:border-[#034c85] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Live Preview (5 cols) */}
          <div className="space-y-6 lg:col-span-5">
            <div className="sticky top-6 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3.5 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <Eye className="h-4 w-4 text-[#034c85] dark:text-sky-400" />
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
                    {uiIsId ? "Pratinjau Langsung" : "Live Preview"}
                  </span>
                </div>
                <span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                  {contentLang.toUpperCase()}
                </span>
              </div>

              {/* Hero Preview */}
              <div className="mt-4">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">
                  {uiIsId ? "Pratinjau Banner Header" : "Banner Header Preview"}
                </div>
                <div
                  className="fs-hero-preview relative overflow-hidden rounded-2xl p-5 sm:p-6 text-white shadow-lg"
                  style={
                    bannerPreviewSrc
                      ? {
                          "--fs-hero-bg": `linear-gradient(rgba(3, 76, 133, 0.86), rgba(15, 23, 42, 0.92)), url("${bannerPreviewSrc}")`,
                        }
                      : undefined
                  }
                >
                  <div className="relative z-10 space-y-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-[#fe6f05] backdrop-blur-sm">
                      <Zap className="h-3 w-3" />
                      {form.pageHeader.eyebrow || "FLASH SALE"}
                    </span>
                    <h3 className="text-lg font-extrabold leading-tight sm:text-xl text-white">
                      {form.pageHeader.pageTitle || "Flash Sale"}
                    </h3>
                    <p className="text-xs text-slate-200 line-clamp-2">
                      {form.pageHeader.description}
                    </p>
                    {form.flashSale.enabled &&
                    form.flashSale.showCountdown &&
                    (form.flashSale.startsAt || form.flashSale.endsAt) ? (
                      <div className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-black/40 px-3 py-1.5 text-[11px] font-bold text-white border border-white/15">
                        <Clock className="h-3.5 w-3.5 text-[#fe6f05]" />
                        <span>{currentStatusMeta.label}</span>
                        {previewCountdownText ? (
                          <span className="font-mono text-[#fe6f05]">
                            • {previewCountdownText}
                          </span>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                </div>
              </div>

              {/* Featured Coupon Preview */}
              {form.superDiscount.enabled ? (
                <div className="mt-5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">
                    {uiIsId ? "Voucher Unggulan Aktif" : "Active Featured Coupon"}
                  </div>
                  <div className="relative overflow-hidden rounded-xl border border-amber-200 bg-gradient-to-r from-amber-50 to-orange-50 p-4 shadow-sm dark:border-amber-900/40 dark:from-slate-900 dark:to-slate-800">
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-[#fe6f05] truncate">
                          <Ticket className="h-4 w-4 shrink-0" />
                          <span className="truncate">
                            {form.superDiscount.activeCouponCode === "ALL"
                              ? uiIsId
                                ? "Semua Kupon Platform Aktif"
                                : "All Active Platform Coupons"
                              : selectedCoupon?.campaignName || "Flash Sale Voucher"}
                          </span>
                        </div>
                        <div className="mt-1 font-mono text-sm font-black tracking-wider text-slate-900 dark:text-slate-100">
                          {form.superDiscount.activeCouponCode === "ALL"
                            ? activeCouponsLabel
                            : selectedCoupon?.code || form.superDiscount.activeCouponCode}
                        </div>
                      </div>

                      {form.superDiscount.activeCouponCode !== "ALL" ? (
                        <button
                          type="button"
                          onClick={handleCopyPreview}
                          className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#034c85] px-3 text-xs font-bold text-white shadow-sm hover:bg-[#02335a] shrink-0"
                        >
                          {copiedPreviewCode ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-300" />
                              <span>{uiIsId ? "Tersalin" : "Copied"}</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" />
                              <span>{uiIsId ? "Salin" : "Copy"}</span>
                            </>
                          )}
                        </button>
                      ) : null}
                    </div>
                  </div>
                </div>
              ) : null}

              {/* Deals Preview */}
              {form.dealsSection.enabled ? (
                <div className="mt-5 border-t border-slate-100 pt-4 dark:border-slate-800">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    {uiIsId ? "Pratinjau Seksi Produk" : "Deals Section Preview"}
                  </div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {form.dealsSection.title}
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {form.dealsSection.description}
                  </p>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      ) : activeTab === "products" ? (
        /* Tab 2: Flash Sale Product Curation */
        <div className="space-y-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              {uiIsId ? "Mode Pemilihan Produk Flash Sale" : "Flash Sale Product Selection Mode"}
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {uiIsId
                ? "Pilih apakah halaman Flash Sale otomatis menampilkan semua produk diskon, atau hanya produk yang Anda kurasi secara manual."
                : "Choose whether Flash Sale automatically lists all discounted products, or only products you manually curate below."}
            </p>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() =>
                  updateForm((prev) => ({
                    ...prev,
                    flashSale: { ...prev.flashSale, selectionMode: "auto_discounted" },
                  }))
                }
                className={`fs-mode-card rounded-xl border p-4 text-left ${
                  form.flashSale.selectionMode === "auto_discounted"
                    ? "is-selected"
                    : "border-slate-200 bg-slate-50 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-800/40"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {uiIsId ? "Otomatis (Semua Produk Diskon)" : "Automatic (All Discounted Products)"}
                  </div>
                  {form.flashSale.selectionMode === "auto_discounted" ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#fe6f05] px-2 py-0.5 text-[10px] font-bold text-white shrink-0">
                      <Check className="h-3 w-3" />
                      {uiIsId ? "Aktif" : "Active"}
                    </span>
                  ) : null}
                </div>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {uiIsId
                    ? "Otomatis menarik semua produk aktif yang memiliki Harga Promo < Harga Normal."
                    : "Automatically pulls published products with a Sale Price lower than Regular Price."}
                </p>
                {typeof activeDiscountedCount === "number" ? (
                  <div className="mt-2.5">
                    <span
                      className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                        activeDiscountedCount > 0
                          ? "bg-emerald-500/15 text-emerald-500"
                          : "bg-amber-500/15 text-amber-400"
                      }`}
                    >
                      {activeDiscountedCount > 0
                        ? uiIsId
                          ? `${activeDiscountedCount} produk diskon aktif ditemukan`
                          : `${activeDiscountedCount} active discounted product${activeDiscountedCount === 1 ? "" : "s"} found`
                        : uiIsId
                          ? "0 produk diskon saat ini — gunakan Kurasi Manual atau atur Harga Promo produk"
                          : "0 discounted products right now — use Manual Curation or set product Sale Prices"}
                    </span>
                  </div>
                ) : null}
              </button>

              <button
                type="button"
                onClick={() =>
                  updateForm((prev) => ({
                    ...prev,
                    flashSale: { ...prev.flashSale, selectionMode: "curated" },
                  }))
                }
                className={`fs-mode-card rounded-xl border p-4 text-left ${
                  form.flashSale.selectionMode === "curated"
                    ? "is-selected"
                    : "border-slate-200 bg-slate-50 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-800/40"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {uiIsId ? "Kurasi Manual Produk Flash Sale" : "Manual Flash Sale Curation"}
                  </div>
                  {form.flashSale.selectionMode === "curated" ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#fe6f05] px-2 py-0.5 text-[10px] font-bold text-white shrink-0">
                      <Check className="h-3 w-3" />
                      {uiIsId ? "Aktif" : "Active"}
                    </span>
                  ) : null}
                </div>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {uiIsId
                    ? "Pilih dan atur urutan produk spesifik yang ingin ditonjolkan pada sesi Flash Sale."
                    : "Hand-pick and order specific products to spotlight in this Flash Sale session."}
                </p>
                <div className="mt-2.5">
                  <span className="inline-flex items-center gap-1 rounded-md bg-sky-500/15 px-2 py-0.5 text-[11px] font-semibold text-sky-400">
                    {uiIsId
                      ? `${form.flashSale.productIds.length} produk dipilih untuk sesi ini`
                      : `${form.flashSale.productIds.length} product${form.flashSale.productIds.length === 1 ? "" : "s"} selected for this session`}
                  </span>
                </div>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Catalog Picker (7 cols) */}
            <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between gap-3 mb-4">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {uiIsId ? "Pilih Produk dari Katalog" : "Pick Products from Catalog"}
                </h3>
                <div className="relative w-64">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    value={productSearch}
                    onChange={(e) => setProductSearch(e.target.value)}
                    placeholder={uiIsId ? "Cari nama/SKU produk..." : "Search product name/SKU..."}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 py-2 text-xs text-slate-900 outline-none focus:border-[#034c85] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                </div>
              </div>

              {productsQuery.isLoading ? (
                <div className="py-10 text-center text-xs text-slate-400">
                  <Loader2 className="mx-auto h-5 w-5 animate-spin mb-2" />
                  {uiIsId ? "Memuat katalog produk..." : "Loading products..."}
                </div>
              ) : catalogProducts.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-400">
                  {uiIsId ? "Tidak ada produk ditemukan." : "No products found."}
                </div>
              ) : (
                <div className="max-h-[460px] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 pr-1">
                  {catalogProducts.map((prod) => {
                    const pid = Number(prod.id);
                    const isPicked = form.flashSale.productIds.includes(pid);
                    const thumb = resolveAssetUrl(
                      prod.promoImagePath || prod.imageUrl || prod.imagePaths?.[0] || ""
                    );
                    const price = Number(prod.price || 0);
                    const sale = Number(prod.salePrice || 0);
                    const hasDiscount = sale > 0 && sale < price;
                    return (
                      <div
                        key={pid}
                        className="flex items-center justify-between gap-3 py-2.5"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          {thumb ? (
                            <img
                              src={thumb}
                              alt={prod.name}
                              className="h-10 w-10 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                            />
                          ) : (
                            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-slate-400 dark:bg-slate-800 shrink-0">
                              <Package className="h-4 w-4" />
                            </span>
                          )}
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                              {prod.name}
                            </p>
                            <div className="flex items-center gap-2 text-[11px] text-slate-500">
                              <span className="font-semibold text-[#fe6f05]">
                                {formatCurrency(hasDiscount ? sale : price)}
                              </span>
                              {hasDiscount ? (
                                <span className="line-through opacity-70">
                                  {formatCurrency(price)}
                                </span>
                              ) : null}
                              <span>• Stok: {Number(prod.stock || 0)}</span>
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => toggleCuratedProduct(pid)}
                          className={`inline-flex h-8 items-center gap-1 rounded-lg px-3 text-xs font-bold shrink-0 transition ${
                            isPicked
                              ? "bg-emerald-600 text-white hover:bg-rose-600"
                              : "border border-[#034c85] text-[#034c85] hover:bg-[#034c85] hover:text-white dark:border-sky-400 dark:text-sky-300"
                          }`}
                        >
                          {isPicked ? (
                            <>
                              <Check className="h-3.5 w-3.5" />
                              <span>{uiIsId ? "Terpilih" : "Added"}</span>
                            </>
                          ) : (
                            <>
                              <Plus className="h-3.5 w-3.5" />
                              <span>{uiIsId ? "Pilih" : "Add"}</span>
                            </>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Selected Curated Order List (5 cols) */}
            <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {uiIsId
                    ? `Daftar Flash Sale (${form.flashSale.productIds.length})`
                    : `Curated Flash Sale List (${form.flashSale.productIds.length})`}
                </h3>
                {form.flashSale.productIds.length > 0 ? (
                  <button
                    type="button"
                    onClick={() =>
                      updateForm((prev) => ({
                        ...prev,
                        flashSale: { ...prev.flashSale, productIds: [] },
                      }))
                    }
                    className="text-xs font-semibold text-rose-500 hover:underline"
                  >
                    {uiIsId ? "Kosongkan" : "Clear All"}
                  </button>
                ) : null}
              </div>

              {form.flashSale.productIds.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center text-xs text-slate-500">
                  {uiIsId
                    ? "Belum ada produk dipilih. Klik tombol 'Pilih' di sebelah kiri untuk mengkurasi produk Flash Sale."
                    : "No curated products yet. Click 'Add' on the left to build your Flash Sale lineup."}
                </div>
              ) : (
                <div className="space-y-2 max-h-[460px] overflow-y-auto pr-1">
                  {form.flashSale.productIds.map((pid, idx) => {
                    const prod = productLookup.get(Number(pid));
                    const thumb = resolveAssetUrl(
                      prod?.promoImagePath || prod?.imageUrl || prod?.imagePaths?.[0] || ""
                    );
                    const price = Number(prod?.price || 0);
                    const sale = Number(prod?.salePrice || 0);
                    const hasDiscount = sale > 0 && sale < price;
                    return (
                      <div
                        key={pid}
                        className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-800/50"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-[#fe6f05]/15 text-[11px] font-bold text-[#fe6f05] shrink-0">
                            {idx + 1}
                          </span>
                          {thumb ? (
                            <img
                              src={thumb}
                              alt={prod?.name || `Product #${pid}`}
                              className="h-8 w-8 rounded-md object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                            />
                          ) : null}
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                              {prod?.name || `Product #${pid}`}
                            </div>
                            {prod ? (
                              <div className="text-[10px] text-slate-500">
                                <span className="font-semibold text-[#fe6f05]">
                                  {formatCurrency(hasDiscount ? sale : price)}
                                </span>
                                {hasDiscount ? (
                                  <span className="ml-1.5 line-through opacity-70">
                                    {formatCurrency(price)}
                                  </span>
                                ) : null}
                              </div>
                            ) : null}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveCuratedProduct(idx, -1)}
                            className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-30"
                            aria-label="Move up"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === form.flashSale.productIds.length - 1}
                            onClick={() => moveCuratedProduct(idx, 1)}
                            className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-30"
                            aria-label="Move down"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleCuratedProduct(pid)}
                            className="p-1 rounded text-rose-500 hover:bg-rose-500/15"
                            aria-label="Remove product"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* Tab 3: Promotional Coupons with Real Status & Eligibility Guard */
        <div className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={couponSearch}
                onChange={(e) => setCouponSearch(e.target.value)}
                placeholder={
                  uiIsId
                    ? "Cari kode kupon atau nama promo..."
                    : "Search coupon code or campaign..."
                }
                className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3.5 py-2 text-xs sm:text-sm text-slate-900 outline-none focus:border-[#034c85] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  updateForm((prev) => ({
                    ...prev,
                    superDiscount: {
                      ...prev.superDiscount,
                      enabled: true,
                      activeCouponCode: "ALL",
                    },
                  }));
                  setActiveTab("setup");
                  toast(
                    uiIsId
                      ? "Diset ke Semua Kupon Aktif (ALL). Klik Simpan Perubahan untuk menerbitkan."
                      : "Set to All Active Coupons (ALL). Click Save Changes to publish."
                  );
                }}
                className={`fs-show-all-btn inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-bold transition ${
                  form.superDiscount.activeCouponCode === "ALL"
                    ? "is-active"
                    : "border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                }`}
              >
                <Ticket className="h-3.5 w-3.5" />
                <span>{uiIsId ? "Tampilkan Semua (ALL)" : "Show All (ALL)"}</span>
              </button>
              <Link
                to="/admin/catalog/coupons/new"
                className="fs-btn-navy inline-flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-xs font-bold text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{uiIsId ? "Buat Kupon Baru" : "New Coupon"}</span>
              </Link>
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <table className="w-full table-fixed text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/75 dark:border-slate-800 dark:bg-slate-800/40">
                  <th className="w-3/12 px-4 py-3 font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                    {uiIsId ? "Kupon & Kampanye" : "Coupon & Campaign"}
                  </th>
                  <th className="w-2/12 px-4 py-3 font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                    {uiIsId ? "Diskon" : "Discount"}
                  </th>
                  <th className="w-3/12 px-4 py-3 font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                    {uiIsId ? "Status & Cakupan" : "Status & Scope"}
                  </th>
                  <th className="w-2/12 px-4 py-3 font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                    {uiIsId ? "Berakhir" : "Expires"}
                  </th>
                  <th className="w-2/12 px-4 py-3 text-right font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                    {uiIsId ? "Aksi" : "Action"}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredCoupons.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-xs text-slate-400">
                      {uiIsId ? "Tidak ada kupon ditemukan." : "No coupons found."}
                    </td>
                  </tr>
                ) : (
                  filteredCoupons.map((coupon) => {
                    const elig = resolveCouponEligibility(coupon);
                    const isCurrent =
                      form.superDiscount.activeCouponCode?.toUpperCase() ===
                      coupon.code?.toUpperCase();

                    return (
                      <tr key={coupon.id || coupon.code}>
                        <td className="px-4 py-3 truncate">
                          <div className="font-mono text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                            {coupon.code}
                          </div>
                          <div className="text-[11px] text-slate-400 truncate">
                            {coupon.campaignName || (uiIsId ? "Kupon Promo" : "Promo Coupon")}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span className="inline-flex items-center rounded-lg border border-[#fe6f05]/30 bg-[#fe6f05]/10 px-2 py-0.5 text-xs font-bold text-[#fe6f05]">
                            {coupon.discountType === "percent"
                              ? `${coupon.amount}% OFF`
                              : `${formatCurrency(coupon.amount)} OFF`}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`inline-flex rounded-md border px-2 py-0.5 text-[10px] font-bold ${
                                elig.statusKey === "active"
                                  ? "border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
                                  : elig.statusKey === "scheduled"
                                    ? "border-sky-300 bg-sky-50 text-sky-700 dark:border-sky-800 dark:bg-sky-950/40 dark:text-sky-300"
                                    : "border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300"
                              }`}
                            >
                              {uiIsId ? elig.labelId : elig.labelEn}
                            </span>
                            <span
                              className={`inline-flex rounded-md border px-2 py-0.5 text-[10px] font-bold truncate max-w-[140px] ${
                                elig.isPlatform
                                  ? "border-[#034c85]/30 bg-[#034c85]/10 text-[#034c85] dark:border-sky-500/40 dark:bg-sky-950/40 dark:text-sky-300"
                                  : "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-700/50 dark:bg-amber-950/30 dark:text-amber-300"
                              }`}
                              title={
                                elig.isPlatform
                                  ? "Platform"
                                  : elig.storeName
                                    ? `${uiIsId ? "Toko" : "Store"}: ${elig.storeName}`
                                    : uiIsId
                                      ? "Khusus Toko"
                                      : "Store"
                              }
                            >
                              {elig.isPlatform
                                ? "Platform"
                                : elig.storeName
                                  ? `${uiIsId ? "Toko" : "Store"}: ${elig.storeName}`
                                  : uiIsId
                                    ? "Khusus Toko"
                                    : "Store"}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-slate-500 dark:text-slate-400 text-[11px]">
                          {coupon.expiresAt
                            ? new Date(coupon.expiresAt).toLocaleDateString(
                                uiIsId ? "id-ID" : "en-US",
                                { day: "numeric", month: "short", year: "numeric" }
                              )
                            : uiIsId
                              ? "Tanpa batas"
                              : "Never"}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {isCurrent ? (
                            <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              <span>{uiIsId ? "Dipilih" : "Featured"}</span>
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={!elig.eligible}
                              title={
                                elig.eligible
                                  ? uiIsId
                                    ? "Jadikan voucher unggulan Flash Sale"
                                    : "Set as Flash Sale featured voucher"
                                  : uiIsId
                                    ? "Hanya kupon Platform yang aktif & belum kedaluwarsa yang dapat dipilih"
                                    : "Only active, non-expired Platform coupons can be featured"
                              }
                              onClick={() => {
                                updateForm((prev) => ({
                                  ...prev,
                                  superDiscount: {
                                    ...prev.superDiscount,
                                    enabled: true,
                                    activeCouponCode: coupon.code,
                                  },
                                }));
                                setActiveTab("setup");
                                toast(
                                  uiIsId
                                    ? `Kupon ${coupon.code} dipilih. Klik Simpan Perubahan untuk menerbitkan.`
                                    : `Coupon ${coupon.code} selected. Click Save Changes to publish.`
                                );
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#034c85] bg-white px-2.5 py-1 text-[11px] font-bold text-[#034c85] transition hover:bg-[#034c85] hover:text-white disabled:cursor-not-allowed disabled:opacity-40 dark:border-sky-400 dark:bg-slate-800 dark:text-sky-300"
                            >
                              <Sparkles className="h-3 w-3" />
                              <span>{uiIsId ? "Jadikan Unggulan" : "Set Featured"}</span>
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
