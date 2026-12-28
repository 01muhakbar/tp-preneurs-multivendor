import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  AlertTriangle,
  Building2,
  Check,
  ChevronRight,
  CircleUserRound,
  CreditCard,
  ExternalLink,
  Eye,
  Image,
  Info,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Save,
  ShieldCheck,
  Store,
  Trash2,
  Truck,
  Upload,
} from "lucide-react";
import { SELLER_2026_MUTATIONS } from "../../../api/seller2026/mutation-flags.ts";
import { uploadSellerStoreProfileImage } from "../../../api/sellerStoreProfile.ts";
import { hasSeller2026Permission } from "../../../api/seller2026/permissions.ts";
import { resolveAssetUrl } from "../../../lib/assetUrl.js";
import { useSeller2026StoreProfile } from "../../../hooks/seller2026/useSeller2026StoreProfile.ts";
import { useSellerWorkspaceRoute } from "../../../utils/sellerWorkspaceRoute.js";
import { getCityOptions, getDistrictOptions, getProvinceOptions } from "../../../utils/idRegions.ts";
import OneClickGpsButton from "../../../components/common/OneClickGpsButton.jsx";
import AddressAutocompleteSearch from "../../../components/common/AddressAutocompleteSearch.jsx";
import StoreShippingCourierSettings from "./StoreShippingCourierSettings.jsx";
import { getSeller2026PagePermissions } from "./seller2026PagePermissions.js";
import "../../../features/sellerWorkspace2026/SellerWorkspace2026.css";

const emptyToNull = (value) => String(value || "").trim() || null;
const display = (value, fallback, isId = false) =>
  String(value || "").trim() || (fallback || (isId ? "Belum diisi" : "Not provided"));

const CATEGORY_OPTIONS = [
  { value: "Fashion & Apparel", en: "Fashion & Apparel", id: "Pakaian & Mode" },
  { value: "Handmade & Crafts", en: "Handmade & Crafts", id: "Kerajinan & Seni" },
  { value: "Food & Beverage", en: "Food & Beverage", id: "Makanan & Minuman" },
  { value: "Beauty & Personal Care", en: "Beauty & Personal Care", id: "Kecantikan & Perawatan Diri" },
  { value: "Beauty & Care", en: "Beauty & Care", id: "Kecantikan & Perawatan" },
  { value: "Home & Living", en: "Home & Living", id: "Perlengkapan Rumah Tangga" },
  { value: "Electronics & Gadgets", en: "Electronics & Gadgets", id: "Elektronik & Gadget" },
  { value: "Electronics", en: "Electronics", id: "Elektronik" },
  { value: "Services", en: "Services", id: "Jasa & Layanan" },
  { value: "Other", en: "Other", id: "Lainnya" },
];

const translateProfileStatus = (status, isId = false) => {
  if (!status) return "";
  const norm = String(status).trim().toLowerCase();
  if (!isId) {
    if (norm === "active") return "Active";
    if (norm === "inactive") return "Inactive";
    if (norm === "ready") return "Ready";
    if (norm === "editable") return "Editable";
    if (norm === "read only") return "Read only";
    if (norm === "public ready") return "Public Ready";
    return status;
  }
  if (norm === "active") return "Aktif";
  if (norm === "inactive") return "Nonaktif";
  if (norm === "ready") return "Siap";
  if (norm === "editable") return "Dapat Diedit";
  if (norm === "read only") return "Hanya Baca";
  if (norm === "public ready") return "Publik Siap";
  return status;
};

const translateTileLabel = (label, isId = false) => {
  if (!label) return "";
  const norm = String(label).trim().toLowerCase();
  if (!isId) {
    if (norm === "public profile") return "Public Profile";
    if (norm === "payment setup") return "Payment Setup";
    if (norm === "shipping origin") return "Shipping Origin";
    if (norm === "storefront visibility") return "Storefront Visibility";
    return label;
  }
  if (norm === "public profile") return "Profil Publik";
  if (norm === "payment setup") return "Pengaturan Pembayaran";
  if (norm === "shipping origin") return "Asal Pengiriman";
  if (norm === "storefront visibility") return "Visibilitas Etalase";
  return label;
};

const translateTileStatus = (status, isId = false) => {
  if (!status) return "";
  const norm = String(status).trim().toLowerCase();
  if (!isId) {
    if (norm === "ready") return "Ready";
    if (norm === "needs info") return "Needs info";
    if (norm === "needs review") return "Needs review";
    if (norm === "unlocked") return "Unlocked";
    if (norm === "locked") return "Locked";
    return status;
  }
  if (norm === "ready") return "Siap";
  if (norm === "needs info") return "Perlu info";
  if (norm === "needs review") return "Perlu tinjauan";
  if (norm === "unlocked") return "Terbuka";
  if (norm === "locked") return "Terkunci";
  return status;
};

const translateTileNote = (note, isId = false) => {
  if (!note) return "";
  if (!isId) return note;
  const str = String(note).trim();
  const norm = str.toLowerCase();
  if (norm === "public information complete") return "Informasi publik lengkap";
  if (norm === "ready for checkout") return "Siap untuk checkout";
  if (norm === "pickup origin ready") return "Asal penjemputan siap";
  if (norm === "visible to buyers") return "Tampil untuk pembeli";
  if (norm === "activation required") return "Aktivasi diperlukan";
  if (norm === "setup incomplete") return "Pengaturan belum lengkap";
  if (/^\d+\s+items?\s+missing$/i.test(str)) {
    return str.replace(/^(\d+)\s+items?\s+missing$/i, "$1 item belum lengkap");
  }
  return str;
};

const translateMissingFieldLabel = (label, isId = false) => {
  if (!label) return "";
  const norm = String(label).trim().toLowerCase();
  if (!isId) return label;
  switch (norm) {
    case "address":
      return "Alamat";
    case "address line 1":
      return "Baris alamat 1";
    case "address line 2":
      return "Baris alamat 2";
    case "banner image":
      return "Gambar banner";
    case "city":
      return "Kota/Kabupaten";
    case "country":
      return "Negara";
    case "description":
      return "Deskripsi";
    case "store email":
    case "email":
      return "Email toko";
    case "instagram":
      return "Instagram";
    case "logo image":
      return "Gambar logo";
    case "phone":
      return "Telepon";
    case "postal code":
      return "Kode pos";
    case "province":
      return "Provinsi";
    case "tiktok":
      return "TikTok";
    case "website":
      return "Situs web";
    case "whatsapp":
      return "WhatsApp";
    default:
      return label;
  }
};

function Pill({ children, tone = "neutral" }) {
  return <span className={`seller2026-pill seller2026-pill--${tone}`}>{children}</span>;
}

function Field({ label, hint, multiline = false, required = false, children, ...props }) {
  return (
    <label className="seller2026-profile-field">
      <span>
        {label}
        {required && <span style={{ color: "#ef4444", fontWeight: "bold", marginLeft: "4px" }}>*</span>}
      </span>
      {children ||
        (multiline ? <textarea {...props} /> : <input {...props} />)}
      {hint ? <small style={{ fontSize: "11.5px", color: "var(--seller2026-muted, #94a3b8)", marginTop: "4px", display: "block", lineHeight: "1.4" }}>{hint}</small> : null}
    </label>
  );
}

function ProfileSkeleton({ isId = false }) {
  return (
    <div className="seller2026-dashboard seller2026-profile" aria-label={isId ? "Memuat profil toko" : "Loading store profile"}>
      <div className="seller2026-skeleton" />
      <div className="seller2026-profile__grid">
        <div className="seller2026-skeleton seller2026-skeleton--hero" />
        <div className="seller2026-skeleton seller2026-skeleton--hero" />
      </div>
    </div>
  );
}

export default function Seller2026LiveStorefrontPage() {
  const location = useLocation();
  const { storeSlug } = useParams();
  const logoInputRef = useRef(null);
  const bannerInputRef = useRef(null);
  const {
    sellerContext,
    workspaceStoreId: storeId,
    workspaceStoreSlug,
    workspaceRoutes,
    refetchSellerContext,
    isId: outletIsId = false,
  } = useSellerWorkspaceRoute();
  const { i18n } = useTranslation();
  const isId = Boolean(outletIsId || String(i18n.language || "").toLowerCase().startsWith("id"));
  const { can, permissions, sourceAvailable } = getSeller2026PagePermissions(sellerContext);
  const canView = can("STORE_PROFILE_READ");
  const canUpdate =
    sourceAvailable &&
    hasSeller2026Permission(permissions, "STORE_PROFILE_UPDATE") &&
    SELLER_2026_MUTATIONS.storeProfileUpdate;
  const profileQuery = useSeller2026StoreProfile(storeSlug || workspaceStoreSlug, storeId, {
    enabled: canView,
    canEdit: canUpdate,
    sellerContext,
  });
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(null);
  const [notice, setNotice] = useState(null);
  const [uploading, setUploading] = useState("");
  const [activeSection, setActiveSection] = useState("media");
  const [mediaLoadErrors, setMediaLoadErrors] = useState({ logo: false, banner: false });

  useEffect(() => {
    setMediaLoadErrors((prev) => ({ ...prev, logo: false }));
  }, [form?.logoUrl, profileQuery.data?.logoUrl]);

  useEffect(() => {
    setMediaLoadErrors((prev) => ({ ...prev, banner: false }));
  }, [form?.bannerUrl, profileQuery.data?.bannerUrl]);

  useEffect(() => {
    if (profileQuery.data?.form && (!editing || !form)) {
      setForm(profileQuery.data.form);
    }
  }, [editing, form, profileQuery.data]);

  const EDITABLE_HASHES = [
    "#store-identity",
    "#owner-information",
    "#business-details",
    "#contact",
    "#address",
    "#shipping",
    "#shipping-setup",
    "#media",
  ];

  useEffect(() => {
    if (location.hash && EDITABLE_HASHES.includes(location.hash) && canUpdate) {
      setEditing(true);
    }
  }, [canUpdate, location.hash]);

  useEffect(() => {
    if (!editing || !location.hash) return;
    const targetId = location.hash === "#shipping-setup" ? "shipping" : location.hash.replace("#", "");
    setActiveSection(targetId || "media");
    const timer = window.setTimeout(
      () => document.getElementById(targetId)?.scrollIntoView({ behavior: "smooth" }),
      100
    );
    return () => window.clearTimeout(timer);
  }, [editing, location.hash]);

  const data = profileQuery.data;
  const dirty = useMemo(
    () => Boolean(form && data?.form && JSON.stringify(form) !== JSON.stringify(data.form)),
    [data?.form, form]
  );
  const provinces = getProvinceOptions(form?.originProvince);
  const cities = getCityOptions(form?.originProvince, form?.originCity);
  const districts = getDistrictOptions(form?.originProvince, form?.originCity, form?.originDistrict);

  const addressProvinces = getProvinceOptions(form?.province);
  const addressCities = getCityOptions(form?.province, form?.city);
  const addressDistricts = getDistrictOptions(form?.province, form?.city, form?.district);

  const ownerProvinces = getProvinceOptions(form?.ownerProvince);
  const ownerCities = getCityOptions(form?.ownerProvince, form?.ownerCity);
  const ownerDistricts = getDistrictOptions(form?.ownerProvince, form?.ownerCity, form?.ownerSubdistrict);

  const businessProvinces = getProvinceOptions(form?.businessProvince);
  const businessCities = getCityOptions(form?.businessProvince, form?.businessCity);
  const businessDistricts = getDistrictOptions(form?.businessProvince, form?.businessCity, form?.businessSubdistrict);

  const setValue = (key) => (event) =>
    setForm((current) => ({ ...current, [key]: event.target.value }));

  const startEditing = () => {
    setNotice(null);
    setForm(data.form);
    setEditing(true);
  };
  const cancelEditing = () => {
    setNotice(null);
    setForm(data.form);
    setEditing(false);
  };
  const handleUpload = async (kind, file) => {
    if (!file) return;
    const maxSizeBytes = kind === "logo" ? 2 * 1024 * 1024 : 5 * 1024 * 1024;
    const maxSizeMb = kind === "logo" ? 2 : 5;
    if (file.type && !file.type.startsWith("image/")) {
      setNotice({
        type: "error",
        text: isId
          ? "Format berkas tidak valid. Harap pilih gambar (PNG, JPG, atau WEBP)."
          : "Invalid file format. Please choose an image (PNG, JPG, or WEBP).",
      });
      return;
    }
    if (file.size > maxSizeBytes) {
      setNotice({
        type: "error",
        text: isId
          ? `Ukuran berkas (${(file.size / (1024 * 1024)).toFixed(1)} MB) melebihi batas maksimal ${maxSizeMb} MB. Harap kompres atau pilih gambar yang lebih kecil.`
          : `File size (${(file.size / (1024 * 1024)).toFixed(1)} MB) exceeds the maximum limit of ${maxSizeMb} MB. Please compress or choose a smaller image.`,
      });
      return;
    }
    setUploading(kind);
    setNotice(null);
    try {
      const url = await uploadSellerStoreProfileImage(file);
      setForm((current) => ({ ...current, [`${kind}Url`]: url }));
      setNotice({
        type: "success",
        text: isId
          ? `${kind === "logo" ? "Logo" : "Banner"} berhasil diunggah ke database. Klik Simpan untuk menerapkan perubahan.`
          : `${kind === "logo" ? "Logo" : "Banner"} uploaded to database. Click Save to apply changes.`,
      });
    } catch (error) {
      setNotice({ type: "error", text: error?.message || (isId ? "Gagal mengunggah gambar." : "Image upload failed.") });
    } finally {
      setUploading("");
    }
  };
  const removeMedia = (kind) => {
    const mediaName = kind === "logo" ? (isId ? "logo" : "logo") : (isId ? "banner" : "banner");
    if (!window.confirm(isId ? `Hapus gambar ${mediaName} saat ini? Perubahan ini diterapkan setelah disimpan.` : `Remove the current ${kind} image? This change is applied after saving.`)) {
      return;
    }
    setForm((current) => ({ ...current, [`${kind}Url`]: "" }));
  };
  const handleSave = async (event) => {
    event.preventDefault();
    setNotice(null);

    if (form.shippingEnabled && Array.isArray(form.enabledCouriers) && form.enabledCouriers.length === 0) {
      setNotice({
        type: "error",
        text: isId
          ? "Pilih minimal 1 ekspedisi pengiriman untuk toko Anda."
          : "Please select at least 1 courier service for your store.",
      });
      return;
    }

    try {
      await profileQuery.saveProfile({
        description: emptyToNull(form.description),
        logoUrl: emptyToNull(form.logoUrl),
        bannerUrl: emptyToNull(form.bannerUrl),
        email: emptyToNull(form.email),
        phone: emptyToNull(form.phone),
        whatsapp: emptyToNull(form.whatsapp),
        websiteUrl: emptyToNull(form.websiteUrl),
        instagramUrl: emptyToNull(form.instagramUrl),
        tiktokUrl: emptyToNull(form.tiktokUrl),
        addressLine1: emptyToNull(form.addressLine1),
        addressLine2: emptyToNull(form.addressLine2),
        district: emptyToNull(form.district),
        city: emptyToNull(form.city),
        province: emptyToNull(form.province),
        postalCode: emptyToNull(form.postalCode),
        country: emptyToNull(form.country),
        businessDetails: {
          category: emptyToNull(form.category),
          businessType: emptyToNull(form.businessType),
          legalEntity: emptyToNull(form.legalEntity),
          businessAddress: emptyToNull(form.businessAddress),
          businessProvince: emptyToNull(form.businessProvince),
          businessCity: emptyToNull(form.businessCity),
          businessSubdistrict: emptyToNull(form.businessSubdistrict),
          businessPostalCode: emptyToNull(form.businessPostalCode),
          businessCountry: emptyToNull(form.businessCountry) || "Indonesia",
          timeZone: emptyToNull(form.timeZone),
          openTime: emptyToNull(form.openTime),
          closeTime: emptyToNull(form.closeTime),
          workingDays: emptyToNull(form.workingDays),
          shippingMethod: emptyToNull(form.shippingMethod),
          processingTime: emptyToNull(form.processingTime),
        },
        ownerIdentity: {
          fullName: emptyToNull(form.ownerName),
          email: emptyToNull(form.ownerEmail),
          phoneNumber: emptyToNull(form.ownerPhone),
          birthDate: emptyToNull(form.birthDate),
          identityType: emptyToNull(form.identityType),
          identityNumber: emptyToNull(form.identityNumber),
          taxNumber: emptyToNull(form.taxNumber),
          residentialAddress: emptyToNull(form.residentialAddress),
          country: emptyToNull(form.ownerCountry) || "Indonesia",
          province: emptyToNull(form.ownerProvince),
          city: emptyToNull(form.ownerCity),
          subdistrict: emptyToNull(form.ownerSubdistrict),
          postalCode: emptyToNull(form.ownerPostalCode),
        },
        shippingSetup: {
          shippingEnabled: Boolean(form.shippingEnabled),
          originContactName: emptyToNull(form.originContactName),
          originPhone: emptyToNull(form.originPhone),
          originAddressLine1: emptyToNull(form.originAddressLine1),
          originAddressLine2: emptyToNull(form.originAddressLine2),
          originDistrict: emptyToNull(form.originDistrict),
          originCity: emptyToNull(form.originCity),
          originProvince: emptyToNull(form.originProvince),
          originPostalCode: emptyToNull(form.originPostalCode),
          originCountry: emptyToNull(form.originCountry) || "Indonesia",
          pickupNotes: emptyToNull(form.pickupNotes),
          originLatitude:
            form.originLatitude != null && !isNaN(Number(form.originLatitude))
              ? Number(form.originLatitude)
              : null,
          originLongitude:
            form.originLongitude != null && !isNaN(Number(form.originLongitude))
              ? Number(form.originLongitude)
              : null,
          enabledCouriers:
            Array.isArray(form.enabledCouriers) && form.enabledCouriers.length > 0
              ? form.enabledCouriers
              : ["GRAB", "JNT", "JNE", "SICEPAT", "POS"],
          enabledCategories:
            Array.isArray(form.enabledCategories) && form.enabledCategories.length > 0
              ? form.enabledCategories
              : ["instant", "regular", "express", "economy", "cargo"],
        },
      });
      await refetchSellerContext?.();
      setEditing(false);
      setNotice({ type: "success", text: isId ? "Profil toko berhasil diperbarui." : "Store profile updated successfully." });
    } catch (error) {
      const fieldErrors = error?.response?.data?.errors?.fieldErrors;
      const firstError = fieldErrors
        ? Object.values(fieldErrors).flat().find(Boolean)
        : null;
      setNotice({
        type: "error",
        text: firstError || error?.response?.data?.message || error?.message || (isId ? "Gagal menyimpan perubahan." : "Unable to save changes."),
      });
    }
  };

  if (!canView) {
    return <div className="seller2026-dashboard"><div className="seller2026-error"><ShieldCheck size={18} />{isId ? "Anda tidak memiliki izin untuk melihat profil toko ini." : "You do not have permission to view this store profile."}</div></div>;
  }
  if (profileQuery.isLoading || !data || !form) return <ProfileSkeleton isId={isId} />;
  if (profileQuery.isError) {
    return <div className="seller2026-dashboard"><div className="seller2026-error"><AlertTriangle size={18} />{isId ? "Profil toko tidak dapat dimuat." : "Store profile could not be loaded."}<button onClick={profileQuery.refetch}>{isId ? "Coba Lagi" : "Retry"}</button></div></div>;
  }

  return (
    <div className="seller2026-dashboard seller2026-profile">
      <header className="seller2026-card seller2026-profile__header">
        <div>
          <span className="seller2026-profile__eyebrow">{isId ? "Profil Toko" : "Store Profile"}</span>
          <h1>{editing ? (isId ? "Edit Detail Toko" : "Edit Store Details") : (isId ? "Profil Toko" : "Store Profile")}</h1>
          <p>{editing ? (isId ? "Perbarui info publik, kontak, alamat, dan asal pengiriman." : "Update public info, contact, address, and shipping origin.") : (isId ? "Ringkasan toko dan status konfigurasi Anda." : "Overview of your store and setup status.")}</p>
        </div>
        <div className="seller2026-profile__header-actions">
          <Pill tone="success">{translateProfileStatus(data.status, isId)}</Pill>
          <Pill tone="success">{data.readiness.percent === 100 ? (isId ? "Siap" : "Ready") : (isId ? `${data.readiness.percent}% Siap` : `${data.readiness.percent}% Ready`)}</Pill>
          {editing ? (
            <>
              <button className="seller2026-profile-button" type="button" onClick={cancelEditing}>{isId ? "Batal" : "Cancel"}</button>
              <button className="seller2026-profile-button seller2026-profile-button--primary" form="seller2026-profile-form" disabled={!dirty || profileQuery.isSaving || Boolean(uploading)}>
                <Save size={15} /> {profileQuery.isSaving ? (isId ? "Menyimpan..." : "Saving...") : (isId ? "Simpan" : "Save")}
              </button>
            </>
          ) : (
            <Pill tone="info">{canUpdate ? (isId ? "Dapat Diedit" : "Editable") : (isId ? "Hanya Baca" : "Read only")}</Pill>
          )}
        </div>
      </header>

      {notice ? (
        <div className={`seller2026-profile__notice seller2026-profile__notice--${notice.type}`} role="status">
          {notice.type === "success" ? <Check size={16} /> : <AlertTriangle size={16} />}
          {notice.text}
        </div>
      ) : null}

      {editing ? (
        <form id="seller2026-profile-form" onSubmit={handleSave}>
          <div className="seller2026-profile__admin-note"><Info size={15} />{isId ? "Nama toko, slug, dan status dikelola oleh admin." : "Store name, slug, and status are managed by admin."}</div>
          <nav className="seller2026-profile__tabs" aria-label={isId ? "Bagian profil" : "Profile sections"}>
            {[
              ["media", isId ? "Media" : "Media"],
              ["store-identity", isId ? "Identitas Toko" : "Store Identity"],
              ["owner-information", isId ? "Informasi Pemilik" : "Owner Information"],
              ["business-details", isId ? "Detail Bisnis" : "Business Details"],
              ["contact", isId ? "Kontak" : "Contact"],
              ["address", isId ? "Alamat" : "Address"],
              ["shipping", isId ? "Pengiriman" : "Shipping"],
            ].map(([sectionId, label]) => (
              <a
                key={sectionId}
                href={`#${sectionId}`}
                className={activeSection === sectionId ? "is-active" : ""}
                aria-current={activeSection === sectionId ? "true" : undefined}
                onClick={(event) => {
                  event.preventDefault();
                  setActiveSection(sectionId);
                  document.getElementById(sectionId)?.scrollIntoView({ behavior: "smooth", block: "start" });
                }}
              >
                {label}
              </a>
            ))}
          </nav>

          <section className="seller2026-profile__media-grid" id="media">
            {[
              {
                kind: "logo",
                label: isId ? "Gambar Logo" : "Logo Image",
                value: form.logoUrl,
                inputRef: logoInputRef,
                Icon: Image,
                aspectBadge: isId ? "1:1 Persegi" : "1:1 Square",
                recommended: "500 × 500 px",
                minSize: "200 × 200 px",
                formats: isId ? "PNG, JPG, WEBP (Transparan disarankan)" : "PNG, JPG, WEBP (Transparent recommended)",
                maxSize: isId ? "Maks. 2 MB" : "Max 2 MB",
                safeZoneHint: isId
                  ? "Tips: Posisikan logo di tengah dengan margin proporsional agar optimal di berbagai perangkat."
                  : "Tip: Keep logo centered with balanced padding for optimal display across devices.",
              },
              {
                kind: "banner",
                label: isId ? "Gambar Banner" : "Banner Image",
                value: form.bannerUrl,
                inputRef: bannerInputRef,
                Icon: Image,
                aspectBadge: isId ? "3:1 Panorama" : "3:1 Panorama",
                recommended: "1920 × 640 px",
                minSize: "1200 × 400 px",
                formats: isId ? "JPG, PNG, WEBP" : "JPG, PNG, WEBP",
                maxSize: isId ? "Maks. 5 MB" : "Max 5 MB",
                safeZoneHint: isId
                  ? "Tips: Tempatkan teks dan fokus visual di area tengah agar tidak terpotong di layar ponsel."
                  : "Tip: Keep text and focal visuals centered to prevent cropping across mobile screens.",
              },
            ].map((mediaItem) => (
              <div className="seller2026-card seller2026-profile__media-card" key={mediaItem.kind}>
                <header>
                  <strong>{mediaItem.label}</strong>
                  <div className="seller2026-profile__media-badges">
                    <span className="seller2026-profile__spec-badge">{mediaItem.aspectBadge}</span>
                    <Pill tone={mediaItem.value ? "success" : "neutral"}>
                      {mediaItem.value ? (isId ? "Media Siap" : "Media Ready") : (isId ? "Perlu gambar" : "Needs image")}
                    </Pill>
                  </div>
                </header>

                <div className="seller2026-profile__media-guidelines">
                  <div className="seller2026-profile__media-guidelines-row">
                    <span className="seller2026-profile__media-guidelines-item">
                      <span className="seller2026-profile__media-guidelines-label">{isId ? "Rekomendasi:" : "Recommended:"}</span>
                      <strong className="seller2026-profile__media-guidelines-val">{mediaItem.recommended}</strong>
                      <span className="text-slate-400">({isId ? "Min" : "Min"} {mediaItem.minSize})</span>
                    </span>
                    <span className="seller2026-profile__media-guidelines-item">
                      <span className="seller2026-profile__media-guidelines-label">{isId ? "Ukuran:" : "Size:"}</span>
                      <strong className="seller2026-profile__media-guidelines-val">{mediaItem.maxSize}</strong>
                    </span>
                  </div>
                  <div className="seller2026-profile__media-guidelines-row">
                    <span className="seller2026-profile__media-guidelines-item">
                      <span className="seller2026-profile__media-guidelines-label">{isId ? "Format:" : "Formats:"}</span>
                      <span>{mediaItem.formats}</span>
                    </span>
                  </div>
                  <div className="seller2026-profile__media-guidelines-tips">
                    {mediaItem.safeZoneHint}
                  </div>
                </div>

                <div className={`seller2026-profile__media-preview seller2026-profile__media-preview--${mediaItem.kind}`}>
                  {mediaItem.value && !mediaLoadErrors[mediaItem.kind] ? (
                    <img
                      src={resolveAssetUrl(mediaItem.value)}
                      alt={`${data.name} ${mediaItem.kind}`}
                      onError={() =>
                        setMediaLoadErrors((prev) => ({ ...prev, [mediaItem.kind]: true }))
                      }
                    />
                  ) : (
                    <mediaItem.Icon size={28} />
                  )}
                </div>

                <Field label={`${mediaItem.label.replace(" Image", "").replace("Gambar ", "")} URL`} value={mediaItem.value} onChange={setValue(`${mediaItem.kind}Url`)} />
                <div className="seller2026-profile__media-actions">
                  <input
                    ref={mediaItem.inputRef}
                    hidden
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(event) => {
                      handleUpload(mediaItem.kind, event.target.files?.[0]);
                      event.target.value = "";
                    }}
                  />
                  <button
                    className="seller2026-profile-button"
                    type="button"
                    onClick={() => mediaItem.inputRef.current?.click()}
                    disabled={Boolean(uploading)}
                  >
                    <Upload size={14} />
                    {uploading === mediaItem.kind
                      ? (isId ? "Mengunggah..." : "Uploading...")
                      : (isId ? (mediaItem.kind === "logo" ? "Ganti Logo" : "Ganti Banner") : `Replace ${mediaItem.kind === "logo" ? "Logo" : "Banner"}`)}
                  </button>
                  <button
                    className="seller2026-profile-button seller2026-profile-button--danger"
                    type="button"
                    onClick={() => removeMedia(mediaItem.kind)}
                    disabled={!mediaItem.value}
                  >
                    <Trash2 size={14} />{isId ? "Hapus" : "Remove"}
                  </button>
                </div>
              </div>
            ))}
          </section>

          <div className="seller2026-profile__form-grid">
            <section className="seller2026-card seller2026-profile__form-card" id="store-identity">
              <h2>{isId ? "Identitas Toko" : "Store Identity"}</h2>
              <Field required label={isId ? "Nama Toko" : "Store Name"} value={data.name} disabled />
              <Field required label={isId ? "Slug Toko" : "Store Slug"} value={data.slug} disabled />
              <Field required label={isId ? "Kategori Bisnis" : "Business Category"}>
                <select value={form.category} onChange={setValue("category")}>
                  <option value="">{isId ? "Pilih kategori" : "Select category"}</option>
                  {CATEGORY_OPTIONS.map((item) => (
                    <option key={item.value} value={item.value}>
                      {isId ? item.id : item.en}
                    </option>
                  ))}
                </select>
              </Field>
              <Field
                required
                label={isId ? "Deskripsi Singkat" : "Short Description"}
                multiline
                rows={4}
                maxLength={1000}
                value={form.description}
                onChange={setValue("description")}
                hint={`${String(form.description || "").length} / 1000`}
                placeholder={isId ? "Jelaskan toko, produk, dan apa yang membuat brand Anda istimewa." : "Describe your store, products, and what makes your brand special."}
              />
            </section>
            <section className="seller2026-card seller2026-profile__form-card" id="contact">
              <h2>{isId ? "Kontak" : "Contact"}</h2>
              <div className="seller2026-profile__fields-two">
                <Field required label={isId ? "Email Toko" : "Store Email"} type="email" value={form.email} onChange={setValue("email")} />
                <Field required label={isId ? "Telepon" : "Phone"} value={form.phone} onChange={setValue("phone")} placeholder="08xxxxxxxxxx atau 628xxxxxxxxxx" />
              </div>
              <Field
                label="WhatsApp"
                value={form.whatsapp}
                onChange={setValue("whatsapp")}
                placeholder="08xxxxxxxxxx atau 628xxxxxxxxxx"
                hint={
                  isId
                    ? "Digunakan untuk tombol 'Chat Toko' di halaman produk. Masukkan nomor WhatsApp aktif (contoh: 0852... atau 62852...)."
                    : "Used for 'Chat Store' button on product pages. Enter an active WhatsApp number (e.g. 0852... or 62852...)."
                }
              />
              <div className="seller2026-profile__fields-two">
                <Field label="Website URL" type="url" value={form.websiteUrl} onChange={setValue("websiteUrl")} />
                <Field label="Instagram URL" type="url" value={form.instagramUrl} onChange={setValue("instagramUrl")} />
              </div>
              <Field label="TikTok URL" type="url" value={form.tiktokUrl} onChange={setValue("tiktokUrl")} />
            </section>
            <section className="seller2026-card seller2026-profile__form-card" id="address">
              <h2>{isId ? "Alamat" : "Address"}</h2>
              <div className="seller2026-profile__fields-two">
                <Field required label={isId ? "Baris Alamat 1" : "Address Line 1"} value={form.addressLine1} onChange={setValue("addressLine1")} />
                <Field label={isId ? "Baris Alamat 2" : "Address Line 2"} value={form.addressLine2} onChange={setValue("addressLine2")} placeholder={isId ? "Opsional" : "Optional"} />

                <Field required label={isId ? "Provinsi" : "Province"}>
                  <select value={form.province} onChange={(event) => setForm((current) => ({ ...current, province: event.target.value, city: "", district: "" }))}>
                    <option value="">{isId ? "Pilih provinsi" : "Select province"}</option>{addressProvinces.map((item) => <option key={item}>{item}</option>)}
                  </select>
                </Field>
                <Field required label={isId ? "Kota/Kabupaten" : "City/Regency"}>
                  <select value={form.city} onChange={(event) => setForm((current) => ({ ...current, city: event.target.value, district: "" }))}>
                    <option value="">{isId ? "Pilih kota/kabupaten" : "Select city/regency"}</option>{addressCities.map((item) => <option key={item}>{item}</option>)}
                  </select>
                </Field>

                <Field required label={isId ? "Kecamatan" : "Subdistrict"}>
                  <select value={form.district} onChange={setValue("district")}>
                    <option value="">{isId ? "Pilih kecamatan" : "Select subdistrict"}</option>{addressDistricts.map((item) => <option key={item}>{item}</option>)}
                  </select>
                </Field>
                <Field label={isId ? "Kode Pos" : "Postal Code"} value={form.postalCode} onChange={setValue("postalCode")} />

                <Field required label={isId ? "Negara" : "Country"} value={form.country} onChange={setValue("country")} />
                <div />
              </div>
            </section>
          </div>

          <div className="seller2026-profile__form-grid" style={{ marginTop: 24 }}>
            <section className="seller2026-card seller2026-profile__form-card" id="owner-information">
              <h2>{isId ? "Informasi Pemilik" : "Owner Information"}</h2>
              <div className="seller2026-profile__fields-two">
                <Field required label={isId ? "Nama Lengkap" : "Full Name"} value={form.ownerName} onChange={setValue("ownerName")} />
                <Field required label={isId ? "Email Pemilik" : "Owner Email"} type="email" value={form.ownerEmail} onChange={setValue("ownerEmail")} />
                <Field required label={isId ? "Nomor Telepon / WA" : "Phone / WhatsApp"} value={form.ownerPhone} onChange={setValue("ownerPhone")} placeholder="08xxxxxxxxxx atau 628xxxxxxxxxx" />
                <Field label={isId ? "Tanggal Lahir" : "Date of Birth"} type="date" value={form.birthDate} onChange={setValue("birthDate")} />
                <Field label={isId ? "Jenis Identitas" : "Identity Type"}>
                  <select value={form.identityType} onChange={setValue("identityType")}>
                    <option value="KTP">KTP</option>
                    <option value="Passport">{isId ? "Paspor" : "Passport"}</option>
                    <option value="Driver License">{isId ? "SIM" : "Driver License"}</option>
                  </select>
                </Field>
                <Field label={isId ? "Nomor Identitas (NIK/Paspor)" : "Identity Number"} value={form.identityNumber} onChange={setValue("identityNumber")} />
                <Field label="NPWP" value={form.taxNumber} onChange={setValue("taxNumber")} />
                <div />
              </div>
              <Field label={isId ? "Alamat Tempat Tinggal" : "Residential Address"} multiline rows={2} value={form.residentialAddress} onChange={setValue("residentialAddress")} />
              <div className="seller2026-profile__fields-two">
                <Field label={isId ? "Provinsi Pemilik" : "Owner Province"}>
                  <select value={form.ownerProvince} onChange={(e) => setForm((curr) => ({ ...curr, ownerProvince: e.target.value, ownerCity: "", ownerSubdistrict: "" }))}>
                    <option value="">{isId ? "Pilih provinsi" : "Select province"}</option>
                    {ownerProvinces.map((item) => <option key={item}>{item}</option>)}
                  </select>
                </Field>
                <Field label={isId ? "Kota/Kabupaten Pemilik" : "Owner City/Regency"}>
                  <select value={form.ownerCity} onChange={(e) => setForm((curr) => ({ ...curr, ownerCity: e.target.value, ownerSubdistrict: "" }))}>
                    <option value="">{isId ? "Pilih kota/kabupaten" : "Select city/regency"}</option>
                    {ownerCities.map((item) => <option key={item}>{item}</option>)}
                  </select>
                </Field>
                <Field label={isId ? "Kecamatan Pemilik" : "Owner Subdistrict"}>
                  <select value={form.ownerSubdistrict} onChange={setValue("ownerSubdistrict")}>
                    <option value="">{isId ? "Pilih kecamatan" : "Select subdistrict"}</option>
                    {ownerDistricts.map((item) => <option key={item}>{item}</option>)}
                  </select>
                </Field>
                <Field label={isId ? "Kode Pos Pemilik" : "Owner Postal Code"} value={form.ownerPostalCode} onChange={setValue("ownerPostalCode")} />
              </div>
            </section>

            <section className="seller2026-card seller2026-profile__form-card" id="business-details">
              <h2>{isId ? "Detail Bisnis" : "Business Details"}</h2>
              <div className="seller2026-profile__fields-two">
                <Field label={isId ? "Tipe Bisnis" : "Business Type"}>
                  <select value={form.businessType} onChange={setValue("businessType")}>
                    <option value="Individual / Sole Proprietor">{isId ? "Individu / Usaha Perorangan" : "Individual / Sole Proprietor"}</option>
                    <option value="Partnership">{isId ? "Kemitraan" : "Partnership"}</option>
                    <option value="Limited Company">{isId ? "Perseroan Terbatas (PT)" : "Limited Company"}</option>
                    <option value="Cooperative">{isId ? "Koperasi" : "Cooperative"}</option>
                  </select>
                </Field>
                <Field label={isId ? "Badan Usaha / Badan Hukum" : "Legal Entity"} value={form.legalEntity} onChange={setValue("legalEntity")} />
              </div>
              <Field label={isId ? "Alamat Operasional Bisnis" : "Business Operational Address"} multiline rows={2} value={form.businessAddress} onChange={setValue("businessAddress")} />
              <div className="seller2026-profile__fields-two">
                <Field label={isId ? "Provinsi Bisnis" : "Business Province"}>
                  <select value={form.businessProvince} onChange={(e) => setForm((curr) => ({ ...curr, businessProvince: e.target.value, businessCity: "", businessSubdistrict: "" }))}>
                    <option value="">{isId ? "Pilih provinsi" : "Select province"}</option>
                    {businessProvinces.map((item) => <option key={item}>{item}</option>)}
                  </select>
                </Field>
                <Field label={isId ? "Kota/Kabupaten Bisnis" : "Business City/Regency"}>
                  <select value={form.businessCity} onChange={(e) => setForm((curr) => ({ ...curr, businessCity: e.target.value, businessSubdistrict: "" }))}>
                    <option value="">{isId ? "Pilih kota/kabupaten" : "Select city/regency"}</option>
                    {businessCities.map((item) => <option key={item}>{item}</option>)}
                  </select>
                </Field>
                <Field label={isId ? "Kecamatan Bisnis" : "Business Subdistrict"}>
                  <select value={form.businessSubdistrict} onChange={setValue("businessSubdistrict")}>
                    <option value="">{isId ? "Pilih kecamatan" : "Select subdistrict"}</option>
                    {businessDistricts.map((item) => <option key={item}>{item}</option>)}
                  </select>
                </Field>
                <Field label={isId ? "Kode Pos Bisnis" : "Business Postal Code"} value={form.businessPostalCode} onChange={setValue("businessPostalCode")} />
              </div>
            </section>
          </div>

          <section className="seller2026-card seller2026-profile__form-card seller2026-profile__form-card--full" id="shipping">
            <h2>{isId ? "Asal Pengiriman" : "Shipping Origin"}</h2>

            <div className="mb-4">
              <OneClickGpsButton
                latitude={form.originLatitude}
                longitude={form.originLongitude}
                accuracy={form.originAccuracy}
                isIndo={isId}
                helperText={isId ? "Kunci titik GPS toko Anda agar kurir GrabExpress menjemput tepat di lokasi toko." : "Lock your store GPS coordinates for accurate courier pickup."}
                onLocationDetected={({ latitude, longitude, accuracy, nearestMatch }) => {
                  setForm((current) => ({
                    ...current,
                    originLatitude: latitude,
                    originLongitude: longitude,
                    originAccuracy: accuracy,
                    ...(nearestMatch
                      ? {
                          originProvince: nearestMatch.province,
                          originCity: nearestMatch.city,
                          originDistrict: nearestMatch.district,
                        }
                      : {}),
                  }));
                }}
                onClearLocation={() => {
                  setForm((current) => ({
                    ...current,
                    originLatitude: null,
                    originLongitude: null,
                    originAccuracy: null,
                  }));
                }}
              />
            </div>

            <div className="mb-4">
              <AddressAutocompleteSearch
                value={form.originAddressLine1 || ""}
                isIndo={isId}
                placeholder={isId ? "Cari ruko, jalan toko, atau pasar... (Cth: Jl. Somba Opu, Pasar Sentral)" : "Search shop street, market, building..."}
                onSelectAddress={(item) => {
                  if (!item) return;
                  setForm((current) => ({
                    ...current,
                    originAddressLine1: item.streetName || item.title || current.originAddressLine1,
                    originProvince: item.province || current.originProvince,
                    originCity: item.city || current.originCity,
                    originDistrict: item.district || current.originDistrict,
                    originPostalCode: item.postalCode || current.originPostalCode,
                    originLatitude: item.latitude != null ? item.latitude : current.originLatitude,
                    originLongitude: item.longitude != null ? item.longitude : current.originLongitude,
                    originAccuracy: item.distanceKm ? Math.round(item.distanceKm * 100) : 15,
                  }));
                }}
              />
            </div>

            <div className="seller2026-profile__fields-two">
              <Field label={isId ? "Mode Pengiriman" : "Shipping Mode"}>
                <select value={form.shippingEnabled ? "enabled" : "disabled"} onChange={(event) => setForm((current) => ({ ...current, shippingEnabled: event.target.value === "enabled" }))}>
                  <option value="enabled">{isId ? "Aktif" : "Enabled"}</option><option value="disabled">{isId ? "Nonaktif" : "Disabled"}</option>
                </select>
              </Field>
              <div />
              <Field required={form.shippingEnabled} label={isId ? "Provinsi Asal" : "Origin Province"}>
                <select value={form.originProvince} onChange={(event) => setForm((current) => ({ ...current, originProvince: event.target.value, originCity: "", originDistrict: "" }))}>
                  <option value="">{isId ? "Pilih provinsi" : "Select province"}</option>{provinces.map((item) => <option key={item}>{item}</option>)}
                </select>
              </Field>
              <Field required={form.shippingEnabled} label={isId ? "Kota/Kabupaten Asal" : "Origin City/Regency"}>
                <select value={form.originCity} onChange={(event) => setForm((current) => ({ ...current, originCity: event.target.value, originDistrict: "" }))}>
                  <option value="">{isId ? "Pilih kota/kabupaten" : "Select city/regency"}</option>{cities.map((item) => <option key={item}>{item}</option>)}
                </select>
              </Field>
              <Field required={form.shippingEnabled} label={isId ? "Kecamatan Asal" : "Origin Subdistrict"}>
                <select value={form.originDistrict} onChange={setValue("originDistrict")}>
                  <option value="">{isId ? "Pilih kecamatan" : "Select subdistrict"}</option>{districts.map((item) => <option key={item}>{item}</option>)}
                </select>
              </Field>
              <Field required={form.shippingEnabled} label={isId ? "Kode Pos Asal" : "Origin Postal Code"} value={form.originPostalCode} onChange={setValue("originPostalCode")} />
              <Field required={form.shippingEnabled} label={isId ? "Baris Alamat Asal 1" : "Origin Address Line 1"} value={form.originAddressLine1} onChange={setValue("originAddressLine1")} />
              <Field label={isId ? "Baris Alamat Asal 2" : "Origin Address Line 2"} value={form.originAddressLine2} onChange={setValue("originAddressLine2")} placeholder={isId ? "Opsional" : "Optional"} />
              <Field required={form.shippingEnabled} label={isId ? "Nama Kontak Asal" : "Origin Contact Name"} value={form.originContactName} onChange={setValue("originContactName")} />
              <Field required={form.shippingEnabled} label={isId ? "Telepon Asal" : "Origin Phone"} value={form.originPhone} onChange={setValue("originPhone")} />
              <Field required={form.shippingEnabled} label={isId ? "Negara Asal" : "Origin Country"} value={form.originCountry} onChange={setValue("originCountry")} />
              <Field label={isId ? "Catatan Penjemputan" : "Pickup Notes"} multiline rows={2} value={form.pickupNotes} onChange={setValue("pickupNotes")} />
            </div>

            {form.shippingEnabled && (
              <StoreShippingCourierSettings
                enabledCouriers={form.enabledCouriers}
                enabledCategories={form.enabledCategories}
                onChangeCouriers={(next) => setForm((c) => ({ ...c, enabledCouriers: next }))}
                onChangeCategories={(next) => setForm((c) => ({ ...c, enabledCategories: next }))}
                isIndo={isId}
              />
            )}
          </section>
        </form>
      ) : (
        <>
          <div className="seller2026-profile__grid">
            <main className="seller2026-profile__main">
              <section className="seller2026-card seller2026-profile__readiness">
                <h2>{isId ? "Kesiapan Toko" : "Store Readiness"}</h2>
                <div className="seller2026-profile__readiness-content">
                  <div className="seller2026-profile__ring" style={{ "--profile-progress": `${data.readiness.percent * 3.6}deg` }}>
                    <div><strong>{data.readiness.percent}%</strong><span>{isId ? "Siap" : "Ready"}</span></div>
                  </div>
                  <div className="seller2026-profile__readiness-copy"><strong>{data.readiness.percent === 100 ? (isId ? "Siap beroperasi!" : "Ready to go!") : (isId ? "Hampir selesai!" : "Halfway there!")}</strong><span>{data.readiness.missingCount ? (isId ? "Lengkapi item yang kurang untuk mulai beroperasi." : "Complete the missing items to go live.") : (isId ? "Profil publik Anda sudah lengkap." : "Your public profile is complete.")}</span></div>
                  <div className="seller2026-profile__readiness-tiles">
                    {data.readiness.tiles.map((tile) => (
                      <div className={`seller2026-profile__readiness-tile is-${tile.tone}`} key={tile.key}>
                        <span>{tile.key === "payment" ? <CreditCard size={17} /> : tile.key === "shipping" ? <Truck size={17} /> : tile.key === "visibility" ? <Store size={17} /> : <CircleUserRound size={17} />}</span>
                        <div><strong>{translateTileLabel(tile.label, isId)}</strong><small>{translateTileNote(tile.note, isId)}</small></div>
                        <Pill tone={tile.tone}>{translateTileStatus(tile.status, isId)}</Pill>
                      </div>
                    ))}
                  </div>
                </div>
              </section>

              <section className="seller2026-card seller2026-profile__buyer">
                <h2><Eye size={17} />{isId ? "Tampilan di Mata Pembeli" : "What Buyers See"}</h2>
                <div className="seller2026-profile__banner">
                  {data.bannerUrl && !mediaLoadErrors.banner ? (
                    <img
                      src={resolveAssetUrl(data.bannerUrl)}
                      alt={`${data.name} banner`}
                      onError={() => setMediaLoadErrors((prev) => ({ ...prev, banner: true }))}
                    />
                  ) : (
                    <div><Image size={30} />{isId ? "Tambahkan gambar banner" : "Add a banner image"}</div>
                  )}
                </div>
                <div className="seller2026-profile__identity">
                  <div className="seller2026-profile__logo">
                    {data.logoUrl && !mediaLoadErrors.logo ? (
                      <img
                        src={resolveAssetUrl(data.logoUrl)}
                        alt={`${data.name} logo`}
                        onError={() => setMediaLoadErrors((prev) => ({ ...prev, logo: true }))}
                      />
                    ) : (
                      <Store size={24} />
                    )}
                  </div>
                  <div>
                    <h3>{data.name} <Pill tone="success">{isId ? "Publik Siap" : "Public Ready"}</Pill></h3>
                    <a
                      href={
                        data.websiteUrl
                          ? /^https?:\/\//i.test(data.websiteUrl)
                            ? data.websiteUrl
                            : `https://${data.websiteUrl}`
                          : data.publicUrl || "#"
                      }
                      target="_blank"
                      rel="noreferrer"
                    >
                      {display(data.websiteUrl, data.slug, isId)} <ExternalLink size={13} />
                    </a>
                  </div>
                  {data.publicUrl ? <a className="seller2026-profile-button seller2026-profile-button--primary" href={data.publicUrl} target="_blank" rel="noreferrer">{isId ? "Lihat Etalase" : "View Storefront"} <ExternalLink size={14} /></a> : null}
                </div>
                <div className="seller2026-profile__buyer-details">
                  <div>
                    <strong><Mail size={15} />{isId ? "Kontak" : "Contact"}</strong>
                    <span><strong>{isId ? "Email:" : "Email:"}</strong> {display(data.contact.email, null, isId)}</span>
                    <span><strong>{isId ? "Telepon:" : "Phone:"}</strong> {display(data.contact.phone, null, isId)}</span>
                    <span><strong>WhatsApp:</strong> {display(data.contact.whatsapp, null, isId)}</span>
                  </div>
                  <div><strong><MapPin size={15} />{isId ? "Lokasi" : "Location"}</strong><span>{display(data.address.formatted, null, isId)}</span></div>
                </div>
              </section>

              <section className="seller2026-card seller2026-profile__edit-callout">
                <Pencil size={18} /><div><h2>{isId ? "Edit Detail Toko" : "Edit Store Details"}</h2><p>{isId ? "Perbarui informasi publik, kontak, alamat, dan asal pengiriman Anda." : "Update your public information, contact, address, and shipping origin."}</p></div>
                <button className="seller2026-profile-button seller2026-profile-button--primary" disabled={!canUpdate} onClick={startEditing}><Pencil size={14} />{isId ? "Edit Profil" : "Edit Profile"}</button>
              </section>
            </main>

            <aside className="seller2026-profile__side">
              <section className="seller2026-card seller2026-profile__side-card">
                <h2><ShieldCheck size={18} />{isId ? "Dikelola Admin" : "Admin Managed"}</h2>
                <p>{isId ? "Nama toko, slug, dan status dikelola oleh admin." : "Store name, slug, and status are managed by admin."}</p>
                <div><Pill>{isId ? "Nama" : "Name"}</Pill><Pill>Slug</Pill><Pill>Status</Pill></div>
              </section>
              <section className="seller2026-card seller2026-profile__side-card">
                <h2><Building2 size={18} />{isId ? "Kolom yang Belum Lengkap" : "Missing Fields"}</h2>
                <div className="seller2026-profile__missing">
                  {data.readiness.missingFields.length ? data.readiness.missingFields.map((field) => <div key={field.key}><span>{translateMissingFieldLabel(field.label, isId)}</span><Pill tone="warning">{isId ? "Belum diisi" : "Missing"}</Pill></div>) : <p>{isId ? "Semua kolom publik yang wajib diisi telah lengkap." : "All required public fields are complete."}</p>}
                </div>
              </section>
              <section className="seller2026-card seller2026-profile__side-card">
                <header><h2><Truck size={18} />{isId ? "Pengaturan Pengiriman" : "Shipping Setup"}</h2><Pill tone={data.shipping.ready ? "success" : "warning"}>{translateTileStatus(data.shipping.status, isId)}</Pill></header>
                <dl>
                  <div><dt>{isId ? "Kontak Penjemputan" : "Pickup Contact"}</dt><dd>{display(data.shipping.originContactName, null, isId)}</dd></div>
                  <div><dt>{isId ? "Telepon" : "Phone"}</dt><dd>{display(data.shipping.originPhone, null, isId)}</dd></div>
                  <div><dt>{isId ? "Alamat Penjemputan" : "Pickup Address"}</dt><dd>{display(data.shipping.address, null, isId)}</dd></div>
                  {data.shipping.originLatitude != null && (
                    <div>
                      <dt>{isId ? "Titik Koordinat GPS" : "GPS Coordinates"}</dt>
                      <dd className="text-emerald-400 font-mono text-xs">
                        📍 {Number(data.shipping.originLatitude).toFixed(4)}, {Number(data.shipping.originLongitude).toFixed(4)}
                      </dd>
                    </div>
                  )}
                  <div>
                    <dt>{isId ? "Ekspedisi Aktif" : "Active Couriers"}</dt>
                    <dd>
                      <div className="flex flex-wrap gap-1 mt-1">
                        {(data.shipping.enabledCouriers || ["GRAB", "JNT", "JNE", "SICEPAT", "POS"]).map((code) => (
                          <span
                            key={code}
                            className="px-1.5 py-0.5 text-[10px] font-mono font-bold rounded bg-slate-800 text-[#fe6f05] border border-[#fe6f05]/30"
                          >
                            {code}
                          </span>
                        ))}
                      </div>
                    </dd>
                  </div>
                </dl>
                <Link to={workspaceRoutes.shippingSetup()}>{isId ? "Lihat detail pengiriman" : "View shipping details"} <ChevronRight size={16} /></Link>
              </section>
            </aside>
          </div>
        </>
      )}
    </div>
  );
}
