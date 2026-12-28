import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { AlertCircle, ArrowLeft, ChevronRight, ImagePlus, Loader2, Trash2 } from "lucide-react";
import { uploadSellerCouponBannerImage } from "../../../api/sellerCoupons.ts";
import { resolveAssetUrl } from "../../../lib/assetUrl.js";
import "../../../pages/admin/couponForm2026/admin-coupon-form-2026.css";

const MAX_BANNER_BYTES = 5 * 1024 * 1024;
const ALLOWED_BANNER_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);

const getLocalTodayDateInput = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

const toLocalDateInput = (value) => {
  if (!value) return "";
  const text = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return text;
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(text)) return text.slice(0, 10);
  const parsed = new Date(text);
  if (Number.isNaN(parsed.getTime())) return "";
  const y = parsed.getFullYear();
  const m = String(parsed.getMonth() + 1).padStart(2, "0");
  const d = String(parsed.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

const toNumber = (value) => {
  const numeric = Number(String(value ?? "").replace(/[^\d]/g, ""));
  return Number.isFinite(numeric) ? numeric : 0;
};

const revokeObjectUrl = (value) => {
  if (typeof value === "string" && value.startsWith("blob:")) {
    URL.revokeObjectURL(value);
  }
};

const createInitialForm = (coupon, canManageStatus) =>
  coupon
    ? {
        campaignName: String(coupon.title || coupon.campaignName || coupon.name || coupon.code || "").trim(),
        code: String(coupon.code || "").trim().toUpperCase(),
        startsAt: toLocalDateInput(coupon.startsAt),
        expiresAt: toLocalDateInput(coupon.expiresAt),
        discountType: coupon.discountType === "fixed" ? "fixed" : "percent",
        amount: coupon.amount ? String(coupon.amount) : "",
        minSpend: coupon.minSpend !== undefined && coupon.minSpend !== null ? String(coupon.minSpend) : "",
        active: Boolean(coupon.active),
        bannerImageUrl: String(coupon.bannerImageUrl || ""),
      }
    : {
        campaignName: "",
        code: "",
        startsAt: "",
        expiresAt: "",
        discountType: "percent",
        amount: "",
        minSpend: "",
        active: Boolean(canManageStatus),
        bannerImageUrl: "",
      };

const validateFile = (file, isId) => {
  if (!ALLOWED_BANNER_TYPES.has(String(file?.type || "").toLowerCase())) {
    return isId
      ? "Banner harus berformat PNG, JPG, atau WebP."
      : "Banner must be a PNG, JPG, or WebP image.";
  }
  if (file.size > MAX_BANNER_BYTES) {
    return isId ? "Ukuran banner maksimal 5MB." : "Banner image must be 5MB or smaller.";
  }
  return "";
};

export default function Seller2026CouponDrawer({
  open,
  coupon,
  storeName = "",
  canManageStatus,
  isSubmitting,
  isId: propIsId,
  onClose,
  onSubmit,
}) {
  const { i18n } = useTranslation();
  const isId =
    propIsId !== undefined
      ? Boolean(propIsId)
      : String(i18n?.language || "").toLowerCase().startsWith("id");
  const fileInputRef = useRef(null);

  const [form, setForm] = useState(() => createInitialForm(coupon, canManageStatus));
  const [bannerPreview, setBannerPreview] = useState("");
  const [bannerFileName, setBannerFileName] = useState("");
  const [uploading, setUploading] = useState(false);
  const [bannerUploadError, setBannerUploadError] = useState("");
  const [validationError, setValidationError] = useState("");
  const [submitError, setSubmitError] = useState("");

  useEffect(() => {
    if (!open) return;
    revokeObjectUrl(bannerPreview);
    setForm(createInitialForm(coupon, canManageStatus));
    setBannerPreview("");
    setBannerFileName("");
    setUploading(false);
    setBannerUploadError("");
    setValidationError("");
    setSubmitError("");
  }, [canManageStatus, coupon, open]);

  useEffect(() => {
    return () => {
      revokeObjectUrl(bannerPreview);
    };
  }, [bannerPreview]);

  const discountInputAffix = useMemo(() => {
    if (form.discountType === "fixed") {
      return { prefix: "Rp", suffix: "" };
    }
    return { prefix: "", suffix: "%" };
  }, [form.discountType]);

  if (!open) return null;

  const isEdit = Boolean(coupon?.id);
  const blocked = Boolean(isSubmitting || uploading);
  const resolvedStoreLabel = String(storeName || coupon?.store?.name || "").trim() || (isId ? "Toko Aktif" : "Active Store");

  const setField = (patch) => {
    setValidationError("");
    setSubmitError("");
    setForm((prev) => ({ ...prev, ...patch }));
  };

  const handleUploadBanner = async (file) => {
    if (!file) return;
    const fileError = validateFile(file, isId);
    if (fileError) {
      setBannerUploadError(fileError);
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    revokeObjectUrl(bannerPreview);
    const localUrl = URL.createObjectURL(file);
    setBannerUploadError("");
    setValidationError("");
    setBannerFileName(file.name);
    setBannerPreview(localUrl);
    setField({ bannerImageUrl: "" });
    setUploading(true);

    try {
      const uploadedUrl = await uploadSellerCouponBannerImage(file);
      revokeObjectUrl(localUrl);
      setBannerPreview("");
      setField({ bannerImageUrl: uploadedUrl });
    } catch (error) {
      setBannerUploadError(
        error?.response?.data?.message ||
          error?.message ||
          (isId ? "Gagal mengunggah gambar banner." : "Failed to upload banner image.")
      );
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleRemoveBanner = () => {
    revokeObjectUrl(bannerPreview);
    setBannerFileName("");
    setBannerPreview("");
    setBannerUploadError("");
    setField({ bannerImageUrl: "" });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const campaignName = form.campaignName.trim();
    const code = form.code.trim().toUpperCase().replace(/\s+/g, "");
    const amount = toNumber(form.amount);
    const minSpend = toNumber(form.minSpend);

    if (uploading) {
      setValidationError(
        isId
          ? "Tunggu proses unggah banner selesai sebelum menyimpan."
          : "Wait for the banner image upload to finish before saving."
      );
      return;
    }
    if (bannerPreview && !form.bannerImageUrl) {
      setValidationError(
        isId
          ? "Unggah banner gagal. Hapus atau unggah ulang gambar sebelum menyimpan."
          : "Banner upload failed. Remove or re-upload the image before saving."
      );
      return;
    }
    if (!code) {
      setValidationError(isId ? "Kode kupon wajib diisi." : "Campaign Code is required.");
      return;
    }
    if (!campaignName) {
      setValidationError(isId ? "Nama kampanye wajib diisi." : "Campaign Name is required.");
      return;
    }
    if (amount <= 0) {
      setValidationError(
        isId ? "Nilai diskon harus lebih besar dari 0." : "Discount must be greater than 0."
      );
      return;
    }
    if (form.discountType === "percent" && amount > 100) {
      setValidationError(
        isId
          ? "Diskon persentase harus antara 1% sampai 100%."
          : "Percent discount must be between 1 and 100."
      );
      return;
    }
    if (minSpend < 0) {
      setValidationError(
        isId
          ? "Minimal belanja tidak boleh kurang dari 0."
          : "Minimum Amount must be greater than or equal to 0."
      );
      return;
    }
    if (form.startsAt && form.expiresAt && form.expiresAt < form.startsAt) {
      setValidationError(
        isId
          ? "Tanggal berakhir tidak boleh lebih awal dari tanggal mulai."
          : "End Date must be greater than or equal to Start Date."
      );
      return;
    }

    setValidationError("");
    setSubmitError("");
    try {
      await onSubmit({
        campaignName: campaignName || code,
        code,
        discountType: form.discountType,
        amount,
        minSpend,
        active: canManageStatus ? Boolean(form.active) : Boolean(coupon?.active),
        bannerImageUrl: form.bannerImageUrl || null,
        startsAt: form.startsAt ? new Date(`${form.startsAt}T00:00:00`).toISOString() : null,
        expiresAt: form.expiresAt ? new Date(`${form.expiresAt}T23:59:59`).toISOString() : null,
      });
    } catch (error) {
      setSubmitError(
        error?.message || (isId ? "Gagal menyimpan kupon." : "Failed to save coupon.")
      );
    }
  };

  const todayLocal = getLocalTodayDateInput();
  const liveStatusInfo = (() => {
    if (!form.active) {
      return {
        tone: "muted",
        title: isId ? "Status: Nonaktif (Draf)" : "Status: Draft (Inactive)",
        desc: isId
          ? "Kupon disimpan sebagai draf dan tidak dapat digunakan pembeli saat checkout."
          : "Coupon is saved as draft and not redeemable by buyers.",
      };
    }
    if (form.expiresAt && form.expiresAt < todayLocal) {
      return {
        tone: "danger",
        title: isId ? "Status: Kedaluwarsa (Expired)" : "Status: Expired",
        desc: isId
          ? "Tanggal berakhir sudah lewat. Pembeli tidak akan bisa memakai kupon ini."
          : "End date has already passed.",
      };
    }
    if (form.startsAt && form.startsAt > todayLocal) {
      return {
        tone: "info",
        title: isId ? "Status: Terjadwal (Scheduled)" : "Status: Scheduled",
        desc: isId
          ? `Kupon dijadwalkan dan otomatis aktif di checkout mulai tanggal ${form.startsAt}.`
          : `Coupon is scheduled and becomes active at checkout on ${form.startsAt}.`,
      };
    }
    return {
      tone: "success",
      title: isId ? "Status: Langsung Aktif" : "Status: Active Immediately",
      desc: isId
        ? "Kupon langsung aktif dan dapat digunakan pembeli untuk produk toko ini saat checkout."
        : "Coupon is active immediately for this store's products at checkout.",
    };
  })();

  const bannerPreviewSrc = bannerPreview || resolveAssetUrl(form.bannerImageUrl);
  const activeError = validationError || submitError;
  const pageTitle = isEdit
    ? isId
      ? `Edit Kupon${form.code ? `: ${form.code}` : ""}`
      : `Edit Coupon${form.code ? `: ${form.code}` : ""}`
    : isId
      ? "Tambah Kupon"
      : "Add Coupon";

  return (
    <div className="s26-coupons">
      <div className="acf26-shell">
        <header className="acf26-header">
          <div className="acf26-header-titles">
            <h1>{pageTitle}</h1>
            <nav className="acf26-breadcrumb" aria-label="Breadcrumb">
              <span>{isId ? "Katalog" : "Catalog"}</span>
              <ChevronRight size={13} />
              <button
                type="button"
                onClick={() => !blocked && onClose?.()}
                disabled={blocked}
                style={{
                  background: "none",
                  border: "none",
                  padding: 0,
                  color: "inherit",
                  cursor: blocked ? "not-allowed" : "pointer",
                }}
              >
                {isId ? "Kupon" : "Coupons"}
              </button>
              <ChevronRight size={13} />
              <span className="acf26-breadcrumb-current">
                {isEdit
                  ? isId
                    ? "Edit Kupon"
                    : "Edit Coupon"
                  : isId
                    ? "Tambah Kupon"
                    : "Add Coupon"}
              </span>
            </nav>
          </div>

          <button
            type="button"
            className="acf26-back-btn"
            onClick={() => !blocked && onClose?.()}
            disabled={blocked}
          >
            <ArrowLeft size={16} />
            <span>{isId ? "Kembali ke Kupon" : "Back to Coupons"}</span>
          </button>
        </header>

        <main className="acf26-content">
          <div className="acf26-layout">
            <form onSubmit={handleSubmit} className="acf26-page-form" noValidate>
              {activeError ? (
                <div className="mb-4 flex items-center gap-2.5 rounded-xl border border-rose-200 bg-rose-50/90 p-3.5 text-xs font-semibold text-rose-700 dark:border-rose-900/40 dark:bg-rose-950/40 dark:text-rose-300">
                  <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                  <span>{activeError}</span>
                </div>
              ) : null}

              <div className="acf26-page-grid">
                {/* Left Column: Campaign Identity, Discount & Condition, Validity Period */}
                <div className="acf26-col-main">
                  <section className="acf26-section">
                    <div className="acf26-section-head">
                      <h3>{isId ? "Identitas Kampanye" : "Campaign Identity"}</h3>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="sm:col-span-2">
                        <label htmlFor="seller-coupon-scope">
                          {isId ? "CAKUPAN" : "SCOPE"}
                        </label>
                        <input
                          id="seller-coupon-scope"
                          type="text"
                          value={`${isId ? "Khusus Toko" : "Store-scoped"} — ${resolvedStoreLabel}`}
                          readOnly
                          disabled
                          className="acf26-input opacity-80"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label htmlFor="seller-coupon-code">
                          {isId ? "KODE KAMPANYE *" : "CAMPAIGN CODE *"}
                        </label>
                        <input
                          id="seller-coupon-code"
                          name="code"
                          type="text"
                          value={form.code}
                          onChange={(event) =>
                            setField({
                              code: event.target.value.toUpperCase().replace(/\s+/g, ""),
                            })
                          }
                          placeholder="WEEKEND25"
                          className="acf26-input uppercase tracking-wider font-semibold"
                          disabled={blocked}
                          required
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label htmlFor="seller-coupon-campaign-name">
                          {isId ? "NAMA KAMPANYE *" : "CAMPAIGN NAME *"}
                        </label>
                        <input
                          id="seller-coupon-campaign-name"
                          name="campaignName"
                          type="text"
                          value={form.campaignName}
                          onChange={(event) => setField({ campaignName: event.target.value })}
                          placeholder={isId ? "Promo Akhir Pekan" : "Weekend Store Sale"}
                          className="acf26-input"
                          disabled={blocked}
                          required
                        />
                      </div>
                    </div>
                  </section>

                  <section className="acf26-section">
                    <div className="acf26-section-head">
                      <h3>{isId ? "Diskon & Ketentuan" : "Discount & Condition"}</h3>
                    </div>

                    <div className="space-y-4">
                      <div>
                        <label>{isId ? "TIPE DISKON" : "DISCOUNT TYPE"}</label>
                        <div className="acf26-segmented">
                          <button
                            type="button"
                            onClick={() => setField({ discountType: "percent" })}
                            className={`acf26-segment-btn ${form.discountType === "percent" ? "is-active" : ""}`}
                            disabled={blocked}
                          >
                            {isId ? "Persentase (%)" : "Percent"}
                          </button>
                          <button
                            type="button"
                            onClick={() => setField({ discountType: "fixed" })}
                            className={`acf26-segment-btn ${form.discountType === "fixed" ? "is-active" : ""}`}
                            disabled={blocked}
                          >
                            {isId ? "Nominal Tetap (Rp)" : "Fixed"}
                          </button>
                        </div>
                      </div>

                      <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                          <label htmlFor="seller-coupon-amount">
                            {isId ? "DISKON *" : "DISCOUNT *"}
                          </label>
                          <div className="relative">
                            {discountInputAffix.prefix ? (
                              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-medium text-slate-400">
                                {discountInputAffix.prefix}
                              </span>
                            ) : null}
                            <input
                              id="seller-coupon-amount"
                              name="amount"
                              type="number"
                              min={1}
                              max={form.discountType === "percent" ? 100 : undefined}
                              step="1"
                              value={form.amount}
                              onChange={(event) => setField({ amount: event.target.value })}
                              placeholder="0"
                              className="acf26-input"
                              style={{
                                paddingLeft: discountInputAffix.prefix ? 38 : 12,
                                paddingRight: discountInputAffix.suffix ? 34 : 12,
                              }}
                              disabled={blocked}
                              required
                            />
                            {discountInputAffix.suffix ? (
                              <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm font-medium text-slate-400">
                                {discountInputAffix.suffix}
                              </span>
                            ) : null}
                          </div>
                        </div>

                        <div>
                          <label htmlFor="seller-coupon-min-spend">
                            {isId ? "MINIMAL BELANJA" : "MINIMUM AMOUNT"}
                          </label>
                          <div className="relative">
                            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-medium text-slate-400">
                              Rp
                            </span>
                            <input
                              id="seller-coupon-min-spend"
                              name="minSpend"
                              type="number"
                              min="0"
                              step="1"
                              value={form.minSpend}
                              onChange={(event) => setField({ minSpend: event.target.value })}
                              placeholder="0"
                              className="acf26-input"
                              style={{ paddingLeft: 38 }}
                              disabled={blocked}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  </section>

                  <section className="acf26-section">
                    <div className="acf26-section-head">
                      <h3>{isId ? "Periode Berlaku" : "Validity Period"}</h3>
                    </div>

                    <div className="space-y-4">
                      <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                          <div className="mb-1 flex items-center justify-between gap-2">
                            <label htmlFor="seller-coupon-starts-at" className="!mb-0">
                              {isId ? "TANGGAL MULAI" : "START DATE"}
                            </label>
                            <button
                              type="button"
                              onClick={() => setField({ startsAt: getLocalTodayDateInput() })}
                              disabled={blocked}
                              className="text-[11px] font-bold text-[#fe6f05] hover:underline disabled:opacity-50"
                            >
                              {isId ? "Mulai Hari Ini" : "Start Today"}
                            </button>
                          </div>
                          <input
                            id="seller-coupon-starts-at"
                            name="startsAt"
                            type="date"
                            value={form.startsAt}
                            onChange={(event) => setField({ startsAt: event.target.value })}
                            className="acf26-input"
                            disabled={blocked}
                          />
                        </div>

                        <div>
                          <label htmlFor="seller-coupon-expires-at">
                            {isId ? "TANGGAL BERAKHIR" : "END DATE"}
                          </label>
                          <input
                            id="seller-coupon-expires-at"
                            name="expiresAt"
                            type="date"
                            value={form.expiresAt}
                            onChange={(event) => setField({ expiresAt: event.target.value })}
                            className="acf26-input"
                            disabled={blocked}
                          />
                        </div>
                      </div>

                      <div
                        className={`rounded-xl border px-3.5 py-2.5 text-xs ${
                          liveStatusInfo.tone === "success"
                            ? "border-emerald-200 bg-emerald-50/70 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300"
                            : liveStatusInfo.tone === "info"
                              ? "border-sky-200 bg-sky-50/70 text-sky-800 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-300"
                              : liveStatusInfo.tone === "danger"
                                ? "border-rose-200 bg-rose-50/70 text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
                                : "border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800/50 dark:text-slate-300"
                        }`}
                      >
                        <p className="font-bold">{liveStatusInfo.title}</p>
                        <p className="mt-0.5 opacity-90">{liveStatusInfo.desc}</p>
                      </div>
                    </div>
                  </section>
                </div>

                {/* Right Column: Published & Coupon Banner */}
                <div className="acf26-col-side">
                  <section className="acf26-section">
                    <div className="acf26-section-head">
                      <h3>{isId ? "Publikasi" : "Published"}</h3>
                    </div>

                    <div className="acf26-toggle-card">
                      <div>
                        <p className="title">{isId ? "Diterbitkan" : "Published"}</p>
                        {!canManageStatus ? (
                          <p className="desc">
                            {isId
                              ? "Memerlukan izin kelola status kupon."
                              : "Requires coupon status permission."}
                          </p>
                        ) : null}
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={form.active}
                        aria-label={isId ? "Diterbitkan" : "Published"}
                        onClick={() => canManageStatus && setField({ active: !form.active })}
                        disabled={blocked || !canManageStatus}
                        className={`acf26-switch ${form.active ? "is-active" : ""}`}
                      >
                        <span className="acf26-switch-thumb" />
                      </button>
                    </div>
                  </section>

                  <section className="acf26-section">
                    <div className="acf26-section-head">
                      <h3>{isId ? "Banner Kupon" : "Coupon Banner"}</h3>
                    </div>

                    <div>
                      <label
                        className="acf26-upload-zone"
                        onDragOver={(event) => event.preventDefault()}
                        onDrop={(event) => {
                          event.preventDefault();
                          if (!blocked) handleUploadBanner(event.dataTransfer.files?.[0]);
                        }}
                      >
                        <input
                          ref={fileInputRef}
                          id="seller-coupon-file"
                          name="bannerImage"
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          className="hidden"
                          onChange={(event) => handleUploadBanner(event.target.files?.[0])}
                          disabled={blocked}
                        />
                        {bannerPreviewSrc ? (
                          <div className="space-y-3">
                            <div className="acf26-upload-preview">
                              <img src={bannerPreviewSrc} alt="Coupon banner preview" />
                            </div>
                            <div className="flex items-center justify-between gap-3 text-left">
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-xs font-semibold text-slate-700 dark:text-slate-200">
                                  {bannerFileName ||
                                    (isId ? "Banner kupon tersimpan" : "Stored coupon banner")}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={(event) => {
                                  event.preventDefault();
                                  event.stopPropagation();
                                  handleRemoveBanner();
                                }}
                                className="acf26-btn-remove"
                                disabled={blocked}
                              >
                                <Trash2 size={13} style={{ marginRight: 4 }} />
                                {isId ? "Hapus" : "Remove"}
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex flex-col items-center justify-center gap-2 py-4 text-center">
                            <span className="acf26-upload-icon">
                              {uploading ? (
                                <Loader2 className="h-5 w-5 animate-spin" />
                              ) : (
                                <ImagePlus className="h-5 w-5" />
                              )}
                            </span>
                            <div>
                              <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                                {uploading
                                  ? isId
                                    ? "Mengunggah gambar banner..."
                                    : "Uploading banner image..."
                                  : isId
                                    ? "Unggah gambar banner"
                                    : "Upload banner image"}
                              </p>
                              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                                PNG, JPG, WebP (Max 5MB)
                              </p>
                            </div>
                          </div>
                        )}
                      </label>

                      {bannerUploadError ? (
                        <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900/40 dark:bg-rose-950/40 dark:text-rose-300">
                          {bannerUploadError}
                        </div>
                      ) : null}
                    </div>
                  </section>
                </div>
              </div>

              <footer className="acf26-footer">
                <div className="acf26-footer-inner">
                  <button
                    type="button"
                    onClick={() => !blocked && onClose?.()}
                    disabled={blocked}
                    className="acf26-btn-cancel"
                  >
                    {isId ? "Batal" : "Cancel"}
                  </button>
                  <button type="submit" disabled={blocked} className="acf26-btn-submit">
                    {isSubmitting
                      ? isId
                        ? "Menyimpan..."
                        : "Saving..."
                      : isEdit
                        ? isId
                          ? "Simpan Perubahan"
                          : "Update Coupon"
                        : isId
                          ? "Tambah Kupon"
                          : "Add Coupon"}
                  </button>
                </div>
              </footer>
            </form>
          </div>
        </main>
      </div>
    </div>
  );
}
