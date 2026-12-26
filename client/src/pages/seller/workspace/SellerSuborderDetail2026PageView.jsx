import React, { useState, useEffect, useMemo, useRef } from "react";
import {
  ArrowLeft,
  Box,
  Briefcase,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock3,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Globe,
  MapPin,
  MessageCircle,
  Package,
  Printer,
  Scale,
  ShieldCheck,
  Truck,
  UserRound,
  WalletCards,
  AlertTriangle,
  RotateCcw,
  Sparkles,
  Upload,
  Loader2,
  X,
} from "lucide-react";
import { resolveAssetUrl } from "../../../lib/assetUrl.js";
import { INDONESIA_COURIERS } from "./sellerSuborderDetail2026Adapter.js";
import { buildOfficialCourierTrackingUrl } from "../../../utils/standaloneShippingEngine.js";
import {
  ReturnDisputeCard,
  ReturnActionModalShell,
} from "../../../components/Orders/ReturnDisputeSection.jsx";
import "./seller-suborder-detail-2026.css";

function SearchableCombobox({
  value = "",
  onChange,
  options = [],
  placeholder = "",
  disabled = false,
  isIndo = false,
  emptyPrompt = "",
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const containerRef = useRef(null);
  const inputRef = useRef(null);

  const selectedOption = useMemo(() => {
    if (!value) return null;
    const lower = String(value).trim().toLowerCase();
    return (
      options.find(
        (opt) =>
          String(opt.value || "").toLowerCase() === lower ||
          String(opt.code || "").toLowerCase() === lower ||
          String(opt.label || "").toLowerCase() === lower
      ) || null
    );
  }, [options, value]);

  useEffect(() => {
    if (!isOpen) {
      setQuery(selectedOption ? selectedOption.label : value || "");
    }
  }, [value, selectedOption, isOpen]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
        setHighlightedIndex(-1);
        const trimmed = query.trim();
        if (trimmed && trimmed !== (selectedOption ? selectedOption.label : value)) {
          const match = options.find(
            (o) =>
              String(o.label || "").toLowerCase() === trimmed.toLowerCase() ||
              String(o.code || "").toLowerCase() === trimmed.toLowerCase() ||
              String(o.value || "").toLowerCase() === trimmed.toLowerCase()
          );
          if (match) {
            onChange?.(match.value, match);
            setQuery(match.label);
          } else {
            onChange?.(trimmed, { value: trimmed, label: trimmed });
          }
        } else if (!trimmed && value) {
          onChange?.("");
          setQuery("");
        }
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen, query, value, selectedOption, options, onChange]);

  const filteredOptions = useMemo(() => {
    const q = String(query || "").trim().toLowerCase();
    if (!q) return options;
    return options.filter((opt) => {
      const label = String(opt.label || opt.name || opt.value || "").toLowerCase();
      const code = String(opt.code || "").toLowerCase();
      const sub = String(opt.subtitle || "").toLowerCase();
      return label.includes(q) || code.includes(q) || sub.includes(q);
    });
  }, [options, query]);

  const handleSelect = (opt) => {
    const val = opt.value ?? opt.label;
    onChange?.(val, opt);
    setQuery(opt.label || val);
    setIsOpen(false);
    setHighlightedIndex(-1);
  };

  const handleClear = (e) => {
    e.stopPropagation();
    setQuery("");
    onChange?.("");
    setIsOpen(true);
    setHighlightedIndex(-1);
    if (inputRef.current) {
      inputRef.current.focus();
    }
  };

  const handleKeyDown = (e) => {
    if (disabled) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!isOpen) {
        setIsOpen(true);
      } else {
        setHighlightedIndex((prev) =>
          prev < filteredOptions.length - 1 ? prev + 1 : 0
        );
      }
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (!isOpen) {
        setIsOpen(true);
      } else {
        setHighlightedIndex((prev) =>
          prev > 0 ? prev - 1 : filteredOptions.length - 1
        );
      }
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (isOpen) {
        if (highlightedIndex >= 0 && highlightedIndex < filteredOptions.length) {
          handleSelect(filteredOptions[highlightedIndex]);
        } else if (filteredOptions.length === 1) {
          handleSelect(filteredOptions[0]);
        } else if (query.trim()) {
          const match = options.find(
            (o) =>
              String(o.label || "").toLowerCase() === query.trim().toLowerCase() ||
              String(o.code || "").toLowerCase() === query.trim().toLowerCase()
          );
          if (match) {
            handleSelect(match);
          } else {
            onChange?.(query.trim(), { value: query.trim(), label: query.trim() });
            setIsOpen(false);
          }
        }
      } else {
        setIsOpen(true);
      }
    } else if (e.key === "Escape") {
      setIsOpen(false);
      setQuery(selectedOption ? selectedOption.label : value || "");
      setHighlightedIndex(-1);
    }
  };

  const hasExactMatch = options.some(
    (opt) =>
      String(opt.label || opt.value || "").trim().toLowerCase() ===
      String(query || "").trim().toLowerCase()
  );

  return (
    <div ref={containerRef} className={`tpsodp2026-combobox ${isOpen ? "is-open" : ""}`}>
      <div className="tpsodp2026-combobox__input-wrap">
        <input
          ref={inputRef}
          type="text"
          className="tpsodp2026-input tpsodp2026-combobox__input"
          value={query}
          onChange={(e) => {
            const next = e.target.value;
            setQuery(next);
            setIsOpen(true);
            setHighlightedIndex(-1);
            if (!next.trim()) {
              onChange?.("");
            }
          }}
          onFocus={() => {
            if (!disabled) setIsOpen(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          disabled={disabled}
          autoComplete="off"
        />
        <div className="tpsodp2026-combobox__actions">
          {!disabled && query && (
            <button
              type="button"
              className="tpsodp2026-combobox__btn-clear"
              onClick={handleClear}
              title={isIndo ? "Hapus" : "Clear"}
              tabIndex={-1}
            >
              <X size={13} />
            </button>
          )}
          <button
            type="button"
            className="tpsodp2026-combobox__btn-toggle"
            onClick={() => {
              if (!disabled) {
                setIsOpen((prev) => !prev);
                if (!isOpen && inputRef.current) {
                  inputRef.current.focus();
                }
              }
            }}
            tabIndex={-1}
            title={isIndo ? "Pilihan" : "Options"}
          >
            <ChevronDown
              size={15}
              className={`tpsodp2026-combobox__chevron ${isOpen ? "is-open" : ""}`}
            />
          </button>
        </div>
      </div>

      {isOpen && !disabled && (
        <div className="tpsodp2026-combobox__dropdown" role="listbox">
          {filteredOptions.length > 0 ? (
            <ul className="tpsodp2026-combobox__list">
              {filteredOptions.map((opt, idx) => {
                const isSelected =
                  String(opt.value || opt.label) === String(value) ||
                  String(opt.code) === String(value);
                const isHighlighted = idx === highlightedIndex;
                return (
                  <li
                    key={opt.code || opt.value || idx}
                    className={`tpsodp2026-combobox__item ${isSelected ? "is-selected" : ""} ${
                      isHighlighted ? "is-highlighted" : ""
                    }`}
                    onClick={() => handleSelect(opt)}
                    onMouseEnter={() => setHighlightedIndex(idx)}
                    role="option"
                    aria-selected={isSelected}
                  >
                    <div className="tpsodp2026-combobox__item-body">
                      <span className="tpsodp2026-combobox__item-label">
                        {opt.label || opt.name || opt.value}
                      </span>
                      {opt.subtitle && (
                        <span className="tpsodp2026-combobox__item-sub">
                          {opt.subtitle}
                        </span>
                      )}
                    </div>
                    {isSelected && (
                      <Check size={14} className="tpsodp2026-combobox__item-check" />
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="tpsodp2026-combobox__empty">
              <span>{emptyPrompt || (isIndo ? "Tidak ada opsi cocok." : "No matching options.")}</span>
            </div>
          )}

          {query.trim() && !hasExactMatch && (
            <div
              className="tpsodp2026-combobox__custom-action"
              onClick={() => {
                onChange?.(query.trim(), { value: query.trim(), label: query.trim() });
                setIsOpen(false);
              }}
            >
              <span className="tpsodp2026-combobox__custom-plus">+</span>
              <span className="tpsodp2026-combobox__custom-text">
                {isIndo ? `Gunakan manual: "${query.trim()}"` : `Use custom: "${query.trim()}"`}
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

const I18N = {
  id: {
    back: "Kembali ke Pesanan",
    title: "Rincian Pesanan",
    orderNo: "No. Pesanan",
    copy: "Salin",
    copied: "Berhasil disalin",
    customer: "Pelanggan",
    address: "Alamat Pengiriman",
    whatsapp: "WhatsApp",
    items: "Produk Pesanan",
    product: "Produk",
    variant: "Varian",
    qty: "Jumlah",
    price: "Harga",
    subtotal: "Subtotal",
    shipping: "Pengiriman & Ekspedisi",
    courier: "Kurir",
    service: "Layanan",
    selectCourier: "-- Pilih Ekspedisi / Kurir --",
    selectService: "-- Pilih Layanan Pengiriman --",
    customCourier: "Lainnya / Ekspedisi Lain (Manual)",
    customService: "Lainnya / Layanan Lain (Manual)",
    courierInputPlaceholder: "Ketik nama ekspedisi...",
    serviceInputPlaceholder: "Ketik jenis layanan...",
    actualShippingFee: "Biaya Pengiriman (Ongkir)",
    shippingFeePlaceholder: "0",
    shippingFeeHint: "Biaya ongkir aktual untuk pesanan ini",
    shippingFeeLockedHint: "Ongkir dikunci karena pembayaran pesanan sudah terverifikasi lunas",
    totalPackageWeight: "Berat Total Paket",
    syncedCatalog: "Hitungan Otomatis",
    manualWeightBadge: "Disesuaikan Manual",
    catalogWeightHint: "Dihitung otomatis: berat produk × jumlah pesanan",
    manualWeightHint: "Berat paket disesuaikan manual oleh seller",
    catalogWeightUnset: "Berat produk belum diatur di katalog",
    resetWeight: "Hitung Otomatis",
    resetWeightHint: "Kembalikan ke hitungan berat produk katalog",
    weightPlaceholder: "0",
    itemWeight: "Berat",
    trackingNo: "Nomor Resi / Pelacakan",
    trackingNoInstant: "Link Live Tracking / No. Booking GoSend / Grab",
    trackingNoInternal: "Info Kurir Toko / Keterangan Serah Terima",
    trackingPlaceholder: "Masukkan nomor resi ekspedisi (cth: JP12345678)...",
    trackingPlaceholderInstant: "Tempel link live tracking GoSend/Grab atau No. Booking (cth: https://gsend.io/... atau GK-123456)...",
    trackingPlaceholderInternal: "cth: Kurir Toko (Pak Budi - 0812xxx) atau Diambil di Toko...",
    trackingHint: "Masukkan nomor resi ekspedisi untuk pelacakan otomatis pembeli",
    trackingHintInstant: "💡 Tips GoSend/Grab: Di aplikasi Gojek/Grab di HP, pilih 'Bagikan Pelacakan' (Share Live Tracking) atau salin No. Booking lalu tempel di sini agar pembeli bisa melacak posisi kurir di peta secara langsung.",
    trackingHintInternal: "Masukkan nama/kontak kurir internal toko atau keterangan pengambilan pesanan",
    testLiveTrackingLink: "Tes Buka Link Pelacakan Driver",
    openLiveTracking: "Buka Live Tracking Driver",
    courierPlaceholder: "Ketik / cari kurir (cth: JNE, J&T)...",
    servicePlaceholder: "Ketik / cari layanan (cth: REG, YES)...",
    noCourierFound: "Kurir tidak ditemukan dalam daftar.",
    noServiceFound: "Layanan tidak ditemukan dalam daftar.",
    courierHint: "Ketik nama ekspedisi atau pilih dari daftar",
    serviceHint: "Ketik jenis layanan atau pilih dari daftar",
    noTracking: "Belum ada resi",
    paymentSummary: "Ringkasan Pembayaran",
    method: "Metode",
    paymentStatus: "Status Bayar",
    paidAt: "Waktu Bayar",
    shippingFee: "Total Ongkir",
    serviceFee: "Biaya Layanan",
    discount: "Diskon",
    totalPayment: "Total Pembayaran",
    notes: "Catatan Pesanan",
    buyerNote: "Catatan Pembeli",
    internalNote: "Catatan Internal Toko",
    internalNotePlaceholder: "Tulis catatan internal toko...",
    saveNote: "Simpan Catatan",
    saving: "Menyimpan...",
    quickActions: "Aksi Pesanan",
    printLabel: "Label Pengiriman (100×150)",
    printingLabel: "Memuat Label...",
    viewInvoice: "Invoice / Slip Pesanan",
    messageBuyer: "Hubungi Pembeli",
    copyOrderNo: "Salin No. Pesanan",
    btnMarkPacked: "Siap Dikemas",
    btnMarkShipped: "Kirim Pesanan",
    btnMarkDelivered: "Tandai Selesai",
    btnReviewPayment: "Tinjau Bukti Bayar",
    tipMarkPacked: "Tekan jika selesai mengemas & menunggu kurir",
    tipShipOrder: "Tekan setelah paket diserahkan & nomor resi terisi",
    alreadyPacked: "Sudah Dikemas",
    alreadyPackedDesc: "Produk sudah selesai dikemas dan siap untuk dikirim.",
    editShipping: "Ubah Resi / Kurir",
    saveShipping: "Simpan Informasi Pengiriman",
    cancelEditShipping: "Batal Ubah",
    missingTrackingNotice: "Nomor resi belum tersimpan. Masukkan nomor resi ekspedisi pada formulir di bawah agar pembeli dapat melacak paket.",
    guidanceTitle: "Panduan Tombol Tindakan:",
    guidanceMarkPacked: "Tandai Siap Dikemas: Klik setelah barang selesai dipacking rapi ke dalam kardus/paket.",
    guidanceShipOrder: "Kirim Pesanan: Masukkan nomor resi ekspedisi di bawah sebelum mengklik tombol ini.",
    fillTrackingAlert: "Harap masukkan nomor resi kurir di bawah terlebih dahulu sebelum menandai pesanan dikirim.",
    viewPublicTracking: "Lihat Live Tracking Pembeli",
    viewPublicTrackingSub: "Buka halaman pelacakan publik pelanggan",
    shippingRequired: "Harap masukkan Nomor Resi sebelum mengirim pesanan.",
    digitalDeliveryTitle: "Pengiriman Digital & Akses File",
    digitalBadge: "Produk Digital",
    digitalAccessActive: "Akses Unduhan Aktif",
    digitalAccessPending: "Menunggu Pembayaran",
    digitalDownloadLink: "Tautan File / Petunjuk Akses",
    testOpenDigitalLink: "Buka Tautan File",
    copyLink: "Salin Tautan",
    noDigitalAssetConfigured: "Tautan file belum diatur pada katalog produk.",
    digitalDeliverySyncNotePaid: "Akses unduhan telah otomatis aktif di akun pembeli (halaman Pesanan Saya).",
    digitalDeliverySyncNoteUnpaid: "Tautan unduhan akan otomatis terbuka di akun pembeli begitu pembayaran diverifikasi.",
    loading: "Memuat rincian pesanan...",
    errorTitle: "Gagal memuat rincian pesanan",
    errorFallback: "Pesanan ini tidak tersedia untuk toko aktif Anda.",
    retry: "Coba Lagi",
  },
  en: {
    back: "Back to Orders",
    title: "Order Details",
    orderNo: "Order No.",
    copy: "Copy",
    copied: "Copied",
    customer: "Customer",
    address: "Shipping Address",
    whatsapp: "WhatsApp",
    items: "Order Items",
    product: "Product",
    variant: "Variant",
    qty: "Qty",
    price: "Price",
    subtotal: "Subtotal",
    shipping: "Shipping & Courier",
    courier: "Courier",
    service: "Service",
    selectCourier: "-- Select Courier / Carrier --",
    selectService: "-- Select Shipping Service --",
    customCourier: "Other / Custom Courier",
    customService: "Other / Custom Service",
    courierInputPlaceholder: "Type courier name...",
    serviceInputPlaceholder: "Type service name...",
    actualShippingFee: "Shipping Fee",
    shippingFeePlaceholder: "0",
    shippingFeeHint: "Actual shipping fee for this suborder",
    shippingFeeLockedHint: "Shipping fee is locked because payment has been settled",
    totalPackageWeight: "Total Package Weight",
    syncedCatalog: "Auto Calculated",
    manualWeightBadge: "Manual Input",
    catalogWeightHint: "Calculated automatically: product weight × quantity ordered",
    manualWeightHint: "Package weight manually adjusted by seller",
    catalogWeightUnset: "Product weight unset in catalog",
    resetWeight: "Auto Calculate",
    resetWeightHint: "Reset to automatic catalog weight calculation",
    weightPlaceholder: "0",
    itemWeight: "Weight",
    trackingNo: "Tracking / Airway Bill No.",
    trackingNoInstant: "Live Tracking Link / GoSend / Grab Booking ID",
    trackingNoInternal: "Store Courier Info / Delivery Note",
    trackingPlaceholder: "Input tracking number (e.g. JP12345678)...",
    trackingPlaceholderInstant: "Paste live tracking link or Booking ID (e.g. https://gsend.io/... or GK-123456)...",
    trackingPlaceholderInternal: "e.g. Store Courier (John - 0812xxx) or Self Pickup...",
    trackingHint: "Enter tracking number for customer tracking",
    trackingHintInstant: "💡 GoSend/Grab Tips: In the Gojek/Grab app, tap 'Share Live Tracking' or copy the Booking ID and paste here so the customer can track the driver on live map.",
    trackingHintInternal: "Enter internal delivery staff details or pickup note",
    testLiveTrackingLink: "Test Live Tracking Link",
    openLiveTracking: "Open Live Tracking Map",
    courierPlaceholder: "Type / search courier (e.g. JNE, J&T)...",
    servicePlaceholder: "Type / search service (e.g. REG, YES)...",
    noCourierFound: "Courier not found in list.",
    noServiceFound: "Service not found in list.",
    courierHint: "Type courier name or select from list",
    serviceHint: "Type service level or select from list",
    noTracking: "No tracking yet",
    paymentSummary: "Payment Summary",
    method: "Method",
    paymentStatus: "Payment Status",
    paidAt: "Paid At",
    shippingFee: "Shipping Fee",
    serviceFee: "Service Fee",
    discount: "Discount",
    totalPayment: "Total Payment",
    notes: "Order Notes",
    buyerNote: "Buyer Note",
    internalNote: "Internal Store Note",
    internalNotePlaceholder: "Add private store note...",
    saveNote: "Save Note",
    saving: "Saving...",
    quickActions: "Order Actions",
    printLabel: "Shipping Label (100×150)",
    printingLabel: "Loading Label...",
    viewInvoice: "Invoice / Packing Slip",
    messageBuyer: "Message Buyer",
    copyOrderNo: "Copy Order No.",
    btnMarkPacked: "Mark as Packed",
    btnMarkShipped: "Ship Order",
    btnMarkDelivered: "Mark as Delivered",
    btnReviewPayment: "Review Payment Proof",
    tipMarkPacked: "Click when package is packed & awaiting courier pickup",
    tipShipOrder: "Click when dispatched & tracking number is entered",
    alreadyPacked: "Packed",
    alreadyPackedDesc: "Product packaging completed and ready to ship.",
    editShipping: "Edit Courier / Tracking",
    saveShipping: "Save Shipping Details",
    cancelEditShipping: "Cancel",
    missingTrackingNotice: "Tracking number not saved yet. Enter courier tracking details below so the customer can track the package.",
    guidanceTitle: "Action Buttons Guide:",
    guidanceMarkPacked: "Mark as Packed: Click once items are packaged and boxed.",
    guidanceShipOrder: "Ship Order: Enter courier tracking number below before clicking this button.",
    fillTrackingAlert: "Please enter the courier tracking number below before marking order as shipped.",
    viewPublicTracking: "View Buyer Live Tracking",
    viewPublicTrackingSub: "Open public buyer tracking page",
    shippingRequired: "Please enter tracking number before marking shipped.",
    digitalDeliveryTitle: "Digital Delivery & File Access",
    digitalBadge: "Digital Product",
    digitalAccessActive: "Download Access Active",
    digitalAccessPending: "Awaiting Payment",
    digitalDownloadLink: "File Link / Access Instructions",
    testOpenDigitalLink: "Open File Link",
    copyLink: "Copy Link",
    noDigitalAssetConfigured: "File link has not been configured in the product catalog.",
    digitalDeliverySyncNotePaid: "Download access has been automatically delivered and is active in the buyer's account (My Orders page).",
    digitalDeliverySyncNoteUnpaid: "Download link will automatically unlock in the buyer's account once payment is verified.",
    loading: "Loading order details...",
    errorTitle: "Unable to load order details",
    errorFallback: "This order is not available for your active store.",
    retry: "Try Again",
  },
};

function StatusPill({ status }) {
  if (!status) return null;
  const tone = status.tone || "slate";
  return (
    <span className={`tpsodp2026-pill tpsodp2026-pill--${tone}`}>
      <span className="tpsodp2026-pill__dot" />
      {status.label || "-"}
    </span>
  );
}

function ProgressRail({ steps, isIndo }) {
  if (!Array.isArray(steps) || !steps.length) return null;
  return (
    <section className="tpsodp2026-stepper" aria-label="Progress Stepper">
      <div className="tpsodp2026-stepper__track">
        {steps.map((step, idx) => {
          const Icon =
            step.code === "DELIVERED"
              ? CheckCircle2
              : step.code === "OUT_FOR_DELIVERY"
              ? MapPin
              : step.code === "IN_TRANSIT" || step.code === "SHIPPED"
              ? Truck
              : step.code === "PACKED"
              ? Package
              : step.code === "PAID"
              ? ShieldCheck
              : step.complete
              ? Check
              : Box;

          const isLast = idx === steps.length - 1;
          const statusClass = step.complete
            ? "is-complete"
            : step.active
            ? "is-active"
            : "is-pending";

          return (
            <div key={step.code} className={`tpsodp2026-step ${statusClass}`}>
              <div className="tpsodp2026-step__node">
                <span className="tpsodp2026-step__icon">
                  <Icon size={16} />
                </span>
                {!isLast && <div className="tpsodp2026-step__line" />}
              </div>
              <div className="tpsodp2026-step__content">
                <strong className="tpsodp2026-step__label">{step.label}</strong>
                <span className="tpsodp2026-step__date">
                  {step.dateLabel || (isIndo ? "Menunggu" : "Pending")}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export default function SellerSuborderDetail2026PageView({
  order,
  store,
  isLoading = false,
  error = null,
  isUpdating = false,
  isSavingNote = false,
  LinkComponent = "a",
  fulfillmentDraft = {},
  notice = null,
  isIndo = false,
  onCopyText,
  onBack,
  onPrintLabel,
  onOpenInvoice,
  isPrintingLabel = false,
  onMessageBuyer,
  onFulfillmentDraftChange,
  onFulfillmentAction,
  onMarkPacked,
  onMarkShipped,
  onMarkDelivered,
  onRespondReturn,
  onInspectReturn,
  internalNoteDraft = "",
  onInternalNoteChange,
  onSaveInternalNote,
}) {
  const t = isIndo ? I18N.id : I18N.en;
  const Link = LinkComponent;
  const [validationError, setValidationError] = useState("");
  const [isEditingShipping, setIsEditingShipping] = useState(false);
  const [showReturnModal, setShowReturnModal] = useState(false);
  const [returnActionType, setReturnActionType] = useState("APPROVE"); // "APPROVE" | "OFFER_PARTIAL" | "DISPUTE" | "CONFIRM_GOOD" | "DISPUTE_DAMAGED" | "SUBMIT_MORE_INFO"
  const [sellerResponseNotes, setSellerResponseNotes] = useState("");
  const [sellerOfferAmount, setSellerOfferAmount] = useState("");
  const [sellerEvidence, setSellerEvidence] = useState([]);
  const [isUploadingSellerEv, setIsUploadingSellerEv] = useState(false);
  const [isSubmittingReturn, setIsSubmittingReturn] = useState(false);
  const [returnActionError, setReturnActionError] = useState("");

  const handleOpenReturnModal = (action) => {
    setReturnActionType(action);
    setSellerResponseNotes("");
    setSellerOfferAmount("");
    setSellerEvidence([]);
    setReturnActionError("");
    setShowReturnModal(true);
  };

  const handleUploadSellerEvidence = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      setReturnActionError(isIndo ? "Ukuran file bukti maksimal 5MB." : "Maximum file size is 5MB.");
      return;
    }

    try {
      setIsUploadingSellerEv(true);
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();

      if (data?.success && data?.data?.url) {
        setSellerEvidence((prev) => [...prev, data.data.url]);
      } else {
        setReturnActionError(data?.message || (isIndo ? "Gagal mengunggah file." : "Upload failed."));
      }
    } catch (err) {
      console.error("[SellerSuborderDetail] upload error", err);
      setReturnActionError(isIndo ? "Gagal mengunggah file bukti." : "Failed to upload file.");
    } finally {
      setIsUploadingSellerEv(false);
      e.target.value = "";
    }
  };

  const handleSubmitReturnResponse = async () => {
    if (
      ["DISPUTE", "DISPUTE_DAMAGED"].includes(returnActionType) &&
      sellerResponseNotes.trim().length < 5
    ) {
      setReturnActionError(
        isIndo
          ? "Harap sertakan alasan sanggahan minimal 5 karakter sebelum mengajukan banding ke Admin."
          : "Please provide a rebuttal reason (at least 5 characters)."
      );
      return;
    }

    if (returnActionType === "OFFER_PARTIAL") {
      const parsed = Number(sellerOfferAmount);
      const maxTotal = Number(order?.totalAmount || 0);
      if (!Number.isFinite(parsed) || parsed <= 0 || parsed > maxTotal) {
        setReturnActionError(
          isIndo
            ? `Nominal penawaran harus valid (antara Rp 1 hingga Rp ${maxTotal.toLocaleString("id-ID")}).`
            : "Please enter a valid partial refund amount."
        );
        return;
      }
    }

    try {
      setIsSubmittingReturn(true);
      setReturnActionError("");

      if (["CONFIRM_GOOD", "DISPUTE_DAMAGED"].includes(returnActionType)) {
        await onInspectReturn?.({
          action: returnActionType,
          sellerNotes: sellerResponseNotes.trim(),
          sellerEvidence,
        });
      } else {
        await onRespondReturn?.({
          action: returnActionType,
          sellerNotes: sellerResponseNotes.trim(),
          sellerOfferAmount: Number(sellerOfferAmount) || undefined,
          sellerEvidence,
        });
      }
      setShowReturnModal(false);
    } catch (err) {
      setReturnActionError(
        err?.response?.data?.message ||
          err?.message ||
          (isIndo ? "Gagal memproses tanggapan." : "Failed to submit response.")
      );
    } finally {
      setIsSubmittingReturn(false);
    }
  };

  const trackingInputRef = useRef(null);
  const couriersList = order?.shipping?.couriersList || INDONESIA_COURIERS;

  // Courier combobox options
  const courierOptions = useMemo(() => {
    return couriersList.map((c) => ({
      value: c.name,
      code: c.code,
      label: c.name,
      subtitle: isIndo
        ? `${c.services?.length || 0} layanan (${c.services.map((s) => s.code).slice(0, 3).join(", ")})`
        : `${c.services?.length || 0} services (${c.services.map((s) => s.code).slice(0, 3).join(", ")})`,
      services: c.services || [],
    }));
  }, [couriersList, isIndo]);

  // Current matched courier object (to filter available services)
  const currentCourierStr = String(fulfillmentDraft.shippingProvider || "").trim().toLowerCase();
  const matchedCourierObj = couriersList.find((c) => {
    if (!currentCourierStr) return false;
    const code = c.code.toLowerCase();
    const name = c.name.toLowerCase();
    return (
      code === currentCourierStr ||
      name === currentCourierStr ||
      name.includes(currentCourierStr) ||
      currentCourierStr.includes(code)
    );
  }) || null;

  // Service combobox options
  const serviceOptions = useMemo(() => {
    if (matchedCourierObj?.services?.length) {
      return matchedCourierObj.services.map((s) => ({
        value: s.code,
        code: s.code,
        label: s.name,
        subtitle: s.code,
      }));
    }
    const list = [];
    couriersList.forEach((c) => {
      (c.services || []).forEach((s) => {
        if (!list.some((existing) => existing.code === s.code)) {
          list.push({
            value: s.code,
            code: s.code,
            label: `${s.name} (${c.name})`,
            subtitle: c.name,
          });
        }
      });
    });
    return list;
  }, [matchedCourierObj, couriersList]);

  const handleCourierSelect = (val, opt) => {
    const courierCodeOrName = opt?.code || val;
    onFulfillmentDraftChange?.("shippingProvider", courierCodeOrName);
    if (opt?.services?.length) {
      const currentService = String(fulfillmentDraft.courierService || "").trim().toLowerCase();
      const isAlreadyValid = opt.services.some(
        (s) => s.code.toLowerCase() === currentService || s.name.toLowerCase() === currentService
      );
      if (!isAlreadyValid) {
        onFulfillmentDraftChange?.("courierService", opt.services[0].code);
      }
    }
  };

  const handleServiceSelect = (val, opt) => {
    const codeOrVal = opt?.code || val;
    onFulfillmentDraftChange?.("courierService", codeOrVal);
  };

  if (isLoading) {
    return (
      <div className="tpsodp2026-page" data-seller2026-live-order-detail="true">
        <div className="tpsodp2026-loading">
          <div className="tpsodp2026-spinner" />
          <p>{t.loading}</p>
        </div>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="tpsodp2026-page" data-seller2026-live-order-detail="true">
        <div className="tpsodp2026-error-card">
          <AlertTriangle size={48} className="tpsodp2026-error-icon" />
          <h2>{t.errorTitle}</h2>
          <p>{error?.message || t.errorFallback}</p>
          <button type="button" className="tpsodp2026-btn-primary" onClick={onBack}>
            <ArrowLeft size={16} />
            <span>{t.back}</span>
          </button>
        </div>
      </div>
    );
  }

  const fulfillmentCode = order.fulfillmentStatus?.code || "UNFULFILLED";
  const paymentCode = order.paymentStatus?.code || "UNPAID";
  const isPaid = paymentCode === "PAID" || paymentCode === "SETTLED";
  const bucket = order.statusBucket || "to_pack";
  const isToPack = bucket === "to_pack";
  const isShipped = bucket === "shipping" || fulfillmentCode === "SHIPPED";
  const isDelivered = bucket === "completed" || fulfillmentCode === "DELIVERED";
  const shippingStatusCode = String(order?.shippingStatusCode || "").toUpperCase();
  const isFailedDelivery = shippingStatusCode === "FAILED_DELIVERY";
  const isReturnedPackage = shippingStatusCode === "RETURNED";
  const isShippingException = isFailedDelivery || isReturnedPackage;

  const rawTrackingNumber = String(order.shipping?.trackingNo || "").trim();
  const hasRecordedTracking = Boolean(
    rawTrackingNumber &&
    !rawTrackingNumber.toLowerCase().includes("no tracking") &&
    !rawTrackingNumber.toLowerCase().includes("belum ada")
  );

  // Editable shipping details whenever order is ready to fulfill / to pack, OR when shipped without tracking, OR when seller clicks edit
  const canEditShipping =
    isToPack ||
    (!isShipped && !isDelivered && isPaid) ||
    ((isShipped || isFailedDelivery) && !isDelivered && (!hasRecordedTracking || isEditingShipping));

  const catalogCalculatedWeight = Number(order.package?.calculatedWeight ?? order.package?.weight ?? 0);
  const draftWeightRaw = fulfillmentDraft.packageWeight ?? fulfillmentDraft.totalWeight;
  const currentWeightValue = draftWeightRaw !== undefined && draftWeightRaw !== null
    ? draftWeightRaw
    : (order.package?.weight ? (order.package.weight % 1 === 0 ? String(order.package.weight) : order.package.weight.toFixed(2).replace(/\.?0+$/, "")) : "");

  const numericDraftWeight = Number(currentWeightValue);
  const isWeightManuallyOverridden =
    currentWeightValue !== "" &&
    catalogCalculatedWeight > 0 &&
    Number.isFinite(numericDraftWeight) &&
    Math.abs(numericDraftWeight - catalogCalculatedWeight) > 0.001;

  const handleWeightChange = (newVal) => {
    onFulfillmentDraftChange?.("packageWeight", newVal);
    onFulfillmentDraftChange?.("totalWeight", newVal);
  };

  const handleResetWeight = () => {
    const val = catalogCalculatedWeight > 0
      ? (catalogCalculatedWeight % 1 === 0 ? String(catalogCalculatedWeight) : catalogCalculatedWeight.toFixed(2).replace(/\.?0+$/, ""))
      : "";
    onFulfillmentDraftChange?.("packageWeight", val);
    onFulfillmentDraftChange?.("totalWeight", val);
  };

  const selectedProviderLower = String(fulfillmentDraft.shippingProvider || order.shipping?.courier || "").toLowerCase();
  const isInstantCourier =
    selectedProviderLower.includes("gosend") ||
    selectedProviderLower.includes("grab") ||
    selectedProviderLower.includes("lalamove") ||
    selectedProviderLower.includes("maxim") ||
    selectedProviderLower.includes("instant") ||
    selectedProviderLower.includes("same day");

  const isInternalStoreCourier =
    selectedProviderLower.includes("toko") ||
    selectedProviderLower.includes("internal") ||
    selectedProviderLower.includes("ambil") ||
    selectedProviderLower.includes("pickup") ||
    selectedProviderLower.includes("sendiri");

  const currentTrackingVal = String(fulfillmentDraft.trackingNumber || "").trim();
  const isTrackingUrl = (val) => /^https?:\/\//i.test(String(val || "").trim());
  const isCurrentDraftUrl = isTrackingUrl(currentTrackingVal);

  const rawTrackingNo = order?.shipping?.trackingNo;
  const trackingCourier = order?.shipping?.courier || order?.shipping?.courierService || fulfillmentDraft.shippingProvider;
  let officialDirectTrackingUrl = null;
  if (rawTrackingNo && !isTrackingUrl(rawTrackingNo)) {
    officialDirectTrackingUrl = buildOfficialCourierTrackingUrl(trackingCourier, rawTrackingNo);
  }
  if (!officialDirectTrackingUrl && order?.shipping?.trackingUrl && isTrackingUrl(order.shipping.trackingUrl)) {
    officialDirectTrackingUrl = order.shipping.trackingUrl;
  }

  const isDigitalOrder = Boolean(order.isDigitalOrder);
  const isServiceOrder = Boolean(order.isServiceOrder);
  const isNonPhysicalOrder = Boolean(order.isNonPhysicalOrder || isDigitalOrder || isServiceOrder);
  const primaryServiceItem = Array.isArray(order.items) ? order.items.find((it) => it.isService) : null;
  const digitalAssetUrl =
    order.digitalAssetUrl ||
    (Array.isArray(order.items) ? order.items.find((it) => it.digitalAssetUrl)?.digitalAssetUrl : null);

  const handleActionClick = (action) => {
    setValidationError("");
    if ((action === "MARK_SHIPPED" || action === "UPDATE_TRACKING") && !isNonPhysicalOrder) {
      const tracking = String(fulfillmentDraft.trackingNumber || "").trim();
      if (!tracking) {
        setValidationError(t.fillTrackingAlert || t.shippingRequired);
        setTimeout(() => {
          const el = trackingInputRef.current || document.getElementById("tpsodp2026-tracking-input");
          if (el) {
            el.scrollIntoView({ behavior: "smooth", block: "center" });
            el.focus();
          }
        }, 50);
        return;
      }
    }
    if (onFulfillmentAction) {
      onFulfillmentAction(action, fulfillmentDraft);
      if (action === "UPDATE_TRACKING") {
        setIsEditingShipping(false);
      }
    }
  };

  const getCustomerInitials = (fullName) => {
    const parts = String(fullName || "").trim().split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return "CU";
  };

  const nextStep = order.nextStep;

  return (
    <div className="tpsodp2026-page" data-seller2026-live-order-detail="true">
      {/* Notice Banner */}
      {notice && (
        <div className={`tpsodp2026-notice tpsodp2026-notice--${notice.type || "info"}`}>
          <span>{notice.text}</span>
        </div>
      )}

      {/* Top Header / Breadcrumb */}
      <div className="tpsodp2026-topbar">
        <button type="button" className="tpsodp2026-btn-back" onClick={onBack}>
          <ArrowLeft size={16} />
          <span>{t.back}</span>
        </button>

        <div className="tpsodp2026-topbar__actions">
          {!isNonPhysicalOrder && (
            <button
              type="button"
              className="tpsodp2026-btn-outline"
              onClick={onPrintLabel}
              disabled={isUpdating || isPrintingLabel || !order.canPrintLabel}
              title={order.canPrintLabel ? t.printLabel : order.printLabelReason}
            >
              <Printer size={15} />
              <span>{isPrintingLabel ? t.printingLabel : t.printLabel}</span>
            </button>
          )}
          {onOpenInvoice && (
            <button
              type="button"
              className="tpsodp2026-btn-outline"
              onClick={onOpenInvoice}
              disabled={isUpdating}
              title={t.viewInvoice}
            >
              <FileText size={15} />
              <span>{t.viewInvoice}</span>
            </button>
          )}
          <button
            type="button"
            className="tpsodp2026-btn-outline"
            onClick={() => onMessageBuyer?.(order.customer)}
            disabled={isUpdating || !order.canMessageBuyer}
            title={t.messageBuyer}
          >
            <MessageCircle size={15} />
            <span>{t.messageBuyer}</span>
          </button>
        </div>
      </div>

      {/* Hero Header Card */}
      <header className="tpsodp2026-hero-card">
        <div className="tpsodp2026-hero-card__main">
          <div className="tpsodp2026-hero-card__meta-row">
            <span className="tpsodp2026-eyebrow">{t.title}</span>
            {order.orderId ? (
              <span
                className="tpsodp2026-order-id-badge"
                title={`Order #${order.orderId}`}
                onClick={() => onCopyText?.(String(order.orderId), `#${order.orderId}`)}
              >
                #{order.orderId}
              </span>
            ) : null}
            <div className="tpsodp2026-hero-card__chips">
              <StatusPill status={order.paymentStatus} />
              <StatusPill status={order.readinessStatus} />
            </div>
          </div>

          <div className="tpsodp2026-hero-card__title-row">
            <h1>{order.reference}</h1>
            <button
              type="button"
              className="tpsodp2026-btn-icon-copy"
              onClick={() => onCopyText?.(order.reference, t.orderNo)}
              title={t.copy}
              aria-label={t.copy}
            >
              <Copy size={16} />
            </button>
          </div>

          <div className="tpsodp2026-hero-card__sub-row">
            <span className="tpsodp2026-time-stamp">
              <CalendarDays size={14} />
              {order.createdAtLabel}
            </span>
            <span className="tpsodp2026-divider">•</span>
            <span className="tpsodp2026-suborder-no">
              {order.suborderNo}
              <button
                type="button"
                className="tpsodp2026-btn-mini-copy"
                onClick={() => onCopyText?.(order.rawSuborderNo || order.suborderNo, "Suborder ID")}
                title={t.copy}
              >
                <Copy size={12} />
              </button>
            </span>
          </div>
        </div>
      </header>

      {/* 5-Step Visual Progress Rail */}
      <ProgressRail steps={order.progress} isIndo={isIndo} />

      {/* Prominent Next Step Guidance Card */}
      {nextStep && (
        <section className={`tpsodp2026-next-step-card tpsodp2026-next-step-card--${nextStep.bucket}`}>
          <div className="tpsodp2026-next-step-card__icon-wrap">
            {nextStep.icon === "package" ? (
              <Package size={22} className="tpsodp2026-icon-accent" />
            ) : nextStep.icon === "truck" ? (
              <Truck size={22} className="tpsodp2026-icon-primary" />
            ) : nextStep.icon === "check" ? (
              <CheckCircle2 size={22} className="tpsodp2026-icon-success" />
            ) : (
              <Clock3 size={22} className="tpsodp2026-icon-muted" />
            )}
          </div>
          <div className="tpsodp2026-next-step-card__content">
            <div className="tpsodp2026-next-step-card__title-row">
              <h3>{nextStep.title}</h3>
              {nextStep.badge && (
                <span className={`tpsodp2026-pill tpsodp2026-pill--${nextStep.badgeTone || "orange"}`}>
                  <span className="tpsodp2026-pill__dot" />
                  {nextStep.badge}
                </span>
              )}
            </div>
            <p className="tpsodp2026-next-step-card__desc">{nextStep.description}</p>
          </div>
          {isToPack && (
            <div className="tpsodp2026-next-step-card__action-group">
              <div className="tpsodp2026-next-step-card__actions">
                {order.actions?.canMarkPacked ? (
                  <button
                    type="button"
                    className="tpsodp2026-btn-primary"
                    onClick={() => handleActionClick("MARK_PROCESSING")}
                    disabled={isUpdating}
                    title={t.tipMarkPacked}
                  >
                    <CheckCircle2 size={15} />
                    <span>{nextStep.secondaryLabel || t.btnMarkPacked}</span>
                  </button>
                ) : order.actions?.isPacked ? (
                  <div className="tpsodp2026-packed-status-tag" title={t.alreadyPackedDesc}>
                    <CheckCircle2 size={15} />
                    <span>{t.alreadyPacked}</span>
                  </div>
                ) : null}
                <button
                  type="button"
                  className="tpsodp2026-btn-accent"
                  onClick={() => {
                    if (!String(fulfillmentDraft.trackingNumber || "").trim()) {
                      const el =
                        trackingInputRef.current ||
                        document.getElementById("tpsodp2026-tracking-input");
                      if (el) {
                        el.scrollIntoView({ behavior: "smooth", block: "center" });
                        el.focus();
                      }
                      setValidationError(t.fillTrackingAlert || t.shippingRequired);
                      return;
                    }
                    handleActionClick("MARK_SHIPPED");
                  }}
                  disabled={isUpdating}
                  title={t.tipShipOrder}
                >
                  <Truck size={15} />
                  <span>
                    {!String(fulfillmentDraft.trackingNumber || "").trim()
                      ? isIndo
                        ? "Isi Resi & Kirim"
                        : "Enter Tracking & Ship"
                      : nextStep.primaryLabel}
                  </span>
                </button>
              </div>

              {/* Action Buttons Guidance Microcopy */}
              <div className="tpsodp2026-action-guide-box">
                {order.actions?.canMarkPacked ? (
                  <div className="tpsodp2026-action-guide-box__item">
                    <span>📦</span>
                    <div>
                      <strong>{isIndo ? "Tandai Siap Dikemas:" : "Mark as Packed:"}</strong>{" "}
                      <span>{t.guidanceMarkPacked.replace(/^[^:]+:\s*/, "")}</span>
                    </div>
                  </div>
                ) : null}
                <div className="tpsodp2026-action-guide-box__item">
                  <span>🚚</span>
                  <div>
                    <strong>{isIndo ? "Kirim Pesanan:" : "Ship Order:"}</strong>{" "}
                    <span>{t.guidanceShipOrder.replace(/^[^:]+:\s*/, "")}</span>
                  </div>
                </div>
              </div>

              {validationError && (
                <div className="tpsodp2026-next-step-card__alert">
                  <AlertTriangle size={14} />
                  <span>{validationError}</span>
                </div>
              )}
            </div>
          )}
          {isShipped && (
            <div className="tpsodp2026-next-step-card__actions">
              <button
                type="button"
                className="tpsodp2026-btn-primary"
                onClick={() => handleActionClick("MARK_DELIVERED")}
                disabled={isUpdating}
              >
                <CheckCircle2 size={15} />
                <span>{nextStep.primaryLabel}</span>
              </button>
            </div>
          )}
        </section>
      )}

      {/* Synchronized Return & Refund Card for Seller */}
      {order.returnStatus && order.returnStatus !== "NONE" && (
        <ReturnDisputeCard
          dispute={order}
          role="seller"
          isIndo={isIndo}
          suborderNumber={order.suborderNumber || ""}
          actions={
            order.returnStatus === "RETURN_REQUESTED" ? (
              <>
                <button
                  type="button"
                  className="tp-dispute-btn tp-dispute-btn--green"
                  onClick={() => handleOpenReturnModal("APPROVE")}
                >
                  <Check size={15} />
                  <span>{isIndo ? "Setujui Pengembalian" : "Approve Return"}</span>
                </button>

                <button
                  type="button"
                  className="tp-dispute-btn tp-dispute-btn--orange-outline"
                  onClick={() => handleOpenReturnModal("OFFER_PARTIAL")}
                >
                  <RotateCcw size={15} />
                  <span>{isIndo ? "Tawarkan Refund Sebagian" : "Offer Partial Refund"}</span>
                </button>

                <button
                  type="button"
                  className="tp-dispute-btn tp-dispute-btn--danger-outline"
                  onClick={() => handleOpenReturnModal("DISPUTE")}
                >
                  <X size={15} />
                  <span>{isIndo ? "Banding ke Admin" : "Dispute to Admin"}</span>
                </button>

                <button
                  type="button"
                  className="tp-dispute-btn tp-dispute-btn--wa-outline"
                  onClick={() => onMessageBuyer?.(order.customer)}
                >
                  <MessageCircle size={15} />
                  <span>{isIndo ? "WhatsApp Pembeli" : "WhatsApp Buyer"}</span>
                </button>
              </>
            ) : order.returnStatus === "RETURN_IN_TRANSIT" ? (
              <>
                <button
                  type="button"
                  className="tp-dispute-btn tp-dispute-btn--green"
                  onClick={() => handleOpenReturnModal("CONFIRM_GOOD")}
                >
                  <CheckCircle2 size={15} />
                  <span>{isIndo ? "Konfirmasi Fisik OK & Refund" : "Confirm Received & Refund"}</span>
                </button>

                <button
                  type="button"
                  className="tp-dispute-btn tp-dispute-btn--danger-outline"
                  onClick={() => handleOpenReturnModal("DISPUTE_DAMAGED")}
                >
                  <AlertTriangle size={15} />
                  <span>{isIndo ? "Banding: Retur Rusak/Beda" : "Dispute: Damaged Return"}</span>
                </button>

                <button
                  type="button"
                  className="tp-dispute-btn tp-dispute-btn--wa-outline"
                  onClick={() => onMessageBuyer?.(order.customer)}
                >
                  <MessageCircle size={15} />
                  <span>{isIndo ? "WhatsApp Pembeli" : "WhatsApp Buyer"}</span>
                </button>
              </>
            ) : order.returnStatus === "NEED_MORE_INFO" &&
              String(order.returnAdminInfoTarget || "").toUpperCase() === "SELLER" ? (
              <>
                <button
                  type="button"
                  className="tp-dispute-btn is-primary"
                  onClick={() => handleOpenReturnModal("SUBMIT_MORE_INFO")}
                >
                  <FileText size={15} />
                  <span>{isIndo ? "Kirim Klarifikasi Bukti ke Admin" : "Submit Evidence to Admin"}</span>
                </button>

                <button
                  type="button"
                  className="tp-dispute-btn tp-dispute-btn--wa-outline"
                  onClick={() => onMessageBuyer?.(order.customer)}
                >
                  <MessageCircle size={15} />
                  <span>{isIndo ? "WhatsApp Pembeli" : "WhatsApp Buyer"}</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                className="tp-dispute-btn tp-dispute-btn--wa-outline"
                onClick={() => onMessageBuyer?.(order.customer)}
              >
                <MessageCircle size={15} />
                <span>{isIndo ? "Hubungi Pembeli (WhatsApp)" : "Contact Buyer (WhatsApp)"}</span>
              </button>
            )
          }
        />
      )}

      {/* Shipping Exception & Reconciliation Card for Seller */}
      {isShippingException && !order.isNonPhysicalOrder && (
        <section
          className="tpsodp2026-card"
          style={{
            marginBottom: "18px",
            borderLeft: isReturnedPackage ? "4px solid #ef4444" : "4px solid #fe6f05",
            backgroundColor: isReturnedPackage ? "rgba(239, 68, 68, 0.06)" : "rgba(254, 111, 5, 0.07)",
          }}
        >
          <header className="tpsodp2026-card__header" style={{ justifyContent: "space-between", alignItems: "center" }}>
            <div className="tpsodp2026-card__header-title">
              <AlertTriangle size={18} style={{ color: isReturnedPackage ? "#ef4444" : "#fe6f05" }} />
              <h2>
                {isReturnedPackage
                  ? (isIndo ? "Rekonsiliasi Pengiriman: Paket Retur ke Toko" : "Shipping Reconciliation: Package Returned")
                  : (isIndo ? "Rekonsiliasi Pengiriman: Kendala Pengantaran Kurir" : "Shipping Reconciliation: Delivery Exception")}
              </h2>
            </div>
            <span className={`tpsodp2026-pill tpsodp2026-pill--${isReturnedPackage ? "red" : "amber"}`}>
              <span className="tpsodp2026-pill__dot" />
              {isReturnedPackage
                ? (isIndo ? "Paket Retur" : "Returned")
                : (isIndo ? "Gagal Antar" : "Failed Delivery")}
            </span>
          </header>

          <div style={{ display: "flex", flexDirection: "column", gap: "12px", fontSize: "0.86rem" }}>
            <p style={{ margin: 0, color: "#cbd5e1", lineHeight: 1.55 }}>
              {isReturnedPackage
                ? (isIndo
                    ? "Ekspedisi mengembalikan paket ke alamat toko Anda. Tim Admin TP Preneurs sedang meninjau rekonsiliasi pengiriman ini untuk penyelesaian adil antara penjual dan pembeli."
                    : "Courier returned the package to your store. Platform Admin is reviewing reconciliation.")
                : (isIndo
                    ? "Ekspedisi mencatat kendala pengantaran pada alamat tujuan. Silakan hubungi pembeli melalui WhatsApp untuk mencocokkan patokan alamat, lalu perbarui resi untuk pengiriman ulang atau tandai retur jika paket kembali."
                    : "Courier reported a delivery exception. Contact the buyer via WhatsApp to confirm landmark/address, then update tracking to re-dispatch or mark returned.")}
            </p>

            {order.withdrawalEligibility?.code === "BLOCKED" && (
              <div
                style={{
                  padding: "9px 12px",
                  borderRadius: "8px",
                  backgroundColor: "rgba(3, 76, 133, 0.25)",
                  border: "1px solid rgba(56, 189, 248, 0.3)",
                  color: "#93c5fd",
                  fontSize: "0.8rem",
                }}
              >
                <strong>{isIndo ? "Status Saldo Escrow: " : "Escrow Status: "}</strong>
                <span>{order.withdrawalEligibility.description}</span>
              </div>
            )}

            <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", paddingTop: "8px", borderTop: "1px solid #1e293b" }}>
              <button
                type="button"
                className="tpsodp2026-btn-outline"
                style={{ borderColor: "#22c55e", color: "#22c55e", display: "inline-flex", alignItems: "center", gap: "6px" }}
                onClick={() => onMessageBuyer?.(order.customer)}
              >
                <MessageCircle size={15} />
                <span>{isIndo ? "Hubungi Pembeli (WhatsApp)" : "Contact Buyer (WhatsApp)"}</span>
              </button>

              {isFailedDelivery && (
                <>
                  <button
                    type="button"
                    className="tpsodp2026-btn-accent"
                    style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}
                    onClick={() => {
                      setIsEditingShipping(true);
                      setTimeout(() => {
                        trackingInputRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
                        trackingInputRef.current?.focus();
                      }, 80);
                    }}
                  >
                    <RotateCcw size={15} />
                    <span>{isIndo ? "Perbarui Resi & Kirim Ulang" : "Update Tracking & Re-dispatch"}</span>
                  </button>

                  {order.actions?.canMarkReturned && (
                    <button
                      type="button"
                      className="tpsodp2026-btn-outline"
                      style={{ borderColor: "#ef4444", color: "#f87171", display: "inline-flex", alignItems: "center", gap: "6px" }}
                      disabled={isUpdating}
                      onClick={() => handleActionClick("MARK_RETURNED")}
                    >
                      <Package size={15} />
                      <span>{isIndo ? "Tandai Paket Retur Diterima" : "Confirm Returned Package"}</span>
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        </section>
      )}

      {/* 2-Column Responsive Dashboard Layout */}
      <main className="tpsodp2026-grid">
        {/* Left Column: Products, Shipping & Courier, Notes */}
        <div className="tpsodp2026-col-main">
          {/* Products Card */}
          <section className="tpsodp2026-card">
            <header className="tpsodp2026-card__header">
              <div className="tpsodp2026-card__header-title">
                <Package size={18} className="tpsodp2026-icon-primary" />
                <h2>{t.items}</h2>
              </div>
              <span className="tpsodp2026-badge-count">{order.items?.length || 0}</span>
            </header>

            <div className="tpsodp2026-items-list">
              {order.items?.length ? (
                order.items.map((item) => (
                  <article key={item.id} className="tpsodp2026-item-row">
                    <div className="tpsodp2026-item-row__media">
                      {item.imageUrl ? (
                        <img
                          src={resolveAssetUrl(item.imageUrl)}
                          alt={item.name}
                          loading="lazy"
                          onError={(e) => {
                            e.currentTarget.style.display = "none";
                          }}
                        />
                      ) : (
                        <Box size={24} className="tpsodp2026-item-row__fallback" />
                      )}
                    </div>
                    <div className="tpsodp2026-item-row__info">
                      <strong className="tpsodp2026-item-row__name">{item.name}</strong>
                      <div className="tpsodp2026-item-row__submeta">
                        {item.variantLabel && (
                          <span className="tpsodp2026-item-row__variant">{item.variantLabel}</span>
                        )}
                        {item.isDigital ? (
                          <span className="tpsodp2026-item-row__digital-badge">
                            <Download size={11} />
                            <span>{t.digitalBadge}</span>
                          </span>
                        ) : item.isService ? (
                          <span className="tpsodp2026-item-row__digital-badge" style={{ background: "rgba(249, 115, 22, 0.15)", color: "#f97316", borderColor: "rgba(249, 115, 22, 0.3)" }}>
                            <Briefcase size={11} />
                            <span>{isIndo ? "Layanan / Jasa" : "Service"}</span>
                          </span>
                        ) : item.weightLabel ? (
                          <span className="tpsodp2026-item-row__weight" title={t.catalogWeightHint}>
                            <Scale size={11} />
                            <span>{item.weightLabel} / unit</span>
                          </span>
                        ) : null}
                      </div>
                      <div className="tpsodp2026-item-row__pricing">
                        <span>{item.priceLabel}</span>
                        <span className="tpsodp2026-item-row__qty">× {item.quantity}</span>
                        {item.lineWeightLabel && item.quantity > 1 && (
                          <span className="tpsodp2026-item-row__line-weight">
                            ({item.lineWeightLabel})
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="tpsodp2026-item-row__total">
                      <strong>{item.subtotalLabel}</strong>
                    </div>
                  </article>
                ))
              ) : (
                <div className="tpsodp2026-empty-state">
                  <Box size={24} />
                  <p>{isIndo ? "Tidak ada produk." : "No items."}</p>
                </div>
              )}
            </div>
          </section>

          {/* Shipping & Courier Card / Digital Delivery */}
          <section className="tpsodp2026-card">
            <header className="tpsodp2026-card__header">
              <div className="tpsodp2026-card__header-title">
                {isDigitalOrder ? (
                  <Download size={18} className="tpsodp2026-icon-accent" />
                ) : isServiceOrder ? (
                  <Briefcase size={18} style={{ color: "#f97316" }} />
                ) : (
                  <Truck size={18} className="tpsodp2026-icon-primary" />
                )}
                <h2>
                  {isDigitalOrder
                    ? t.digitalDeliveryTitle
                    : isServiceOrder
                      ? (isIndo ? "Pemenuhan Layanan & Jasa" : "Service Fulfillment")
                      : t.shipping}
                </h2>
              </div>
              <StatusPill
                status={{
                  label: isServiceOrder
                    ? (isPaid ? (isIndo ? "Siap Dikerjakan" : "Ready to Execute") : (isIndo ? "Menunggu Pembayaran" : "Unpaid"))
                    : order.shipping?.status,
                  tone: isServiceOrder ? (isPaid ? "green" : "amber") : order.shipping?.statusTone,
                }}
              />
            </header>

            {isDigitalOrder ? (
              <div className="tpsodp2026-digital-delivery-content">
                <div className="tpsodp2026-digital-asset-card">
                  <div className="tpsodp2026-digital-asset-header">
                    <div className="tpsodp2026-digital-badge-wrap">
                      <span className="tpsodp2026-pill tpsodp2026-pill--blue">
                        <span className="tpsodp2026-pill__dot" />
                        {t.digitalBadge}
                      </span>
                      <span className={`tpsodp2026-pill tpsodp2026-pill--${isPaid ? "green" : "amber"}`}>
                        <span className="tpsodp2026-pill__dot" />
                        {isPaid ? t.digitalAccessActive : t.digitalAccessPending}
                      </span>
                    </div>
                  </div>

                  <div className="tpsodp2026-digital-asset-body">
                    <label className="tpsodp2026-field__label">{t.digitalDownloadLink}</label>
                    {digitalAssetUrl ? (
                      <div className="tpsodp2026-digital-asset-url-box">
                        <span className="tpsodp2026-digital-asset-url-text" title={digitalAssetUrl}>
                          {digitalAssetUrl}
                        </span>
                        <div className="tpsodp2026-digital-asset-actions">
                          {isTrackingUrl(digitalAssetUrl) && (
                            <a
                              href={digitalAssetUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="tpsodp2026-btn-open-live-map"
                              title={t.testOpenDigitalLink}
                            >
                              <ExternalLink size={12} />
                              <span>{t.testOpenDigitalLink}</span>
                            </a>
                          )}
                          <button
                            type="button"
                            className="tpsodp2026-btn-mini-copy"
                            onClick={() => onCopyText?.(digitalAssetUrl, t.digitalDownloadLink)}
                            title={t.copyLink}
                          >
                            <Copy size={12} />
                            <span>{t.copyLink}</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="tpsodp2026-digital-empty-box">
                        <FileText size={16} />
                        <span>{t.noDigitalAssetConfigured}</span>
                      </div>
                    )}

                    <div className="tpsodp2026-digital-hint-banner">
                      <Sparkles size={15} className="tpsodp2026-icon-accent" />
                      <p>{isPaid ? t.digitalDeliverySyncNotePaid : t.digitalDeliverySyncNoteUnpaid}</p>
                    </div>
                  </div>
                </div>
              </div>
            ) : isServiceOrder ? (
              <div className="tpsodp2026-digital-delivery-content">
                <div className="tpsodp2026-digital-asset-card" style={{ borderColor: "rgba(249, 115, 22, 0.3)" }}>
                  <div className="tpsodp2026-digital-asset-header">
                    <div className="tpsodp2026-digital-badge-wrap">
                      <span className="tpsodp2026-pill" style={{ background: "rgba(249, 115, 22, 0.15)", color: "#f97316", borderColor: "rgba(249, 115, 22, 0.3)" }}>
                        <Briefcase size={12} style={{ marginRight: "4px" }} />
                        {isIndo ? "Produk Layanan / Jasa" : "Service Order"}
                      </span>
                      <span className={`tpsodp2026-pill tpsodp2026-pill--${isPaid ? "green" : "amber"}`}>
                        <span className="tpsodp2026-pill__dot" />
                        {isPaid ? (isIndo ? "Pembayaran Terverifikasi" : "Payment Verified") : (isIndo ? "Menunggu Pembayaran" : "Payment Pending")}
                      </span>
                    </div>
                  </div>

                  <div className="tpsodp2026-digital-asset-body">
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginBottom: "14px" }}>
                      <div style={{ background: "rgba(255,255,255,0.03)", padding: "10px", borderRadius: "8px", border: "1px solid rgba(255,255,255,0.06)" }}>
                        <span style={{ fontSize: "11px", color: "var(--tpsodp-muted)", display: "block" }}>Mode Pelaksanaan</span>
                        <strong style={{ fontSize: "13px" }}>
                          {primaryServiceItem?.serviceDeliveryType === "onsite" ? "📍 On-Site (Datang ke Lokasi)" : "🌐 Online / Jarak Jauh"}
                        </strong>
                      </div>
                      <div style={{ background: "rgba(255,255,255,0.03)", padding: "10px", borderRadius: "8px", border: "1px solid rgba(255,255,255,0.06)" }}>
                        <span style={{ fontSize: "11px", color: "var(--tpsodp-muted)", display: "block" }}>Estimasi Durasi</span>
                        <strong style={{ fontSize: "13px" }}>
                          {primaryServiceItem?.serviceDuration || "Sesuai Kesepakatan"}
                        </strong>
                      </div>
                    </div>

                    {primaryServiceItem?.serviceInstructions && (
                      <div style={{ marginBottom: "14px", background: "rgba(255,255,255,0.02)", padding: "12px", borderRadius: "8px", border: "1px solid rgba(255,255,255,0.06)" }}>
                        <label className="tpsodp2026-field__label" style={{ marginBottom: "4px" }}>Brief / Instruksi untuk Pembeli:</label>
                        <p style={{ margin: 0, fontSize: "12.5px", color: "var(--tpsodp-text)", whiteSpace: "pre-line" }}>
                          {primaryServiceItem.serviceInstructions}
                        </p>
                      </div>
                    )}

                    {order.customer?.phone && (
                      <div style={{ display: "flex", gap: "10px", alignItems: "center", marginTop: "12px" }}>
                        <a
                          href={`https://wa.me/${String(order.customer.phone).replace(/[^0-9]/g, "").replace(/^0/, "62")}?text=${encodeURIComponent(
                            `Halo Kak ${order.customer.name || ""}, kami dari toko di TP Preneurs terkait pesanan layanan Anda #${order.suborderNumber || ""}.`
                          )}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="tpsodp2026-btn-outline"
                          style={{ borderColor: "#22c55e", color: "#22c55e", display: "inline-flex", alignItems: "center", gap: "6px", textDecoration: "none" }}
                        >
                          <MessageCircle size={15} />
                          <span>{isIndo ? "Hubungi Pembeli via WhatsApp" : "Contact Buyer on WhatsApp"}</span>
                        </a>
                      </div>
                    )}

                    <div className="tpsodp2026-digital-hint-banner" style={{ marginTop: "14px" }}>
                      <Sparkles size={15} className="tpsodp2026-icon-accent" />
                      <p>
                        {isPaid
                          ? (isIndo ? "Pesanan jasa ini telah lunas. Setelah jasa selesai dikerjakan, Anda dapat menyelesaikan status pesanan." : "This service order is paid. You may complete fulfillment after performing the service.")
                          : (isIndo ? "Menunggu pembeli menyelesaikan pembayaran sebelum pelaksanaan jasa." : "Awaiting payment verification before executing the service.")}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <>
                {isShipped && !hasRecordedTracking && (
                  <div className="tpsodp2026-field-error" style={{ marginBottom: "1rem" }}>
                    <AlertTriangle size={15} />
                    <span>{t.missingTrackingNotice}</span>
                  </div>
                )}
                <div className="tpsodp2026-shipping-grid">
              {/* Courier Selection */}
              <div className="tpsodp2026-field">
                <label className="tpsodp2026-field__label">{t.courier}</label>
                {canEditShipping ? (
                  <SearchableCombobox
                    value={fulfillmentDraft.shippingProvider || ""}
                    onChange={handleCourierSelect}
                    options={courierOptions}
                    placeholder={t.courierPlaceholder}
                    disabled={isUpdating}
                    isIndo={isIndo}
                    emptyPrompt={t.noCourierFound}
                  />
                ) : (
                  <div className="tpsodp2026-field__value">
                    <strong>{order.shipping?.courier || "-"}</strong>
                  </div>
                )}
                <span className="tpsodp2026-field__hint">{t.courierHint}</span>
              </div>

              {/* Service Selection */}
              <div className="tpsodp2026-field">
                <label className="tpsodp2026-field__label">{t.service}</label>
                {canEditShipping ? (
                  <SearchableCombobox
                    value={fulfillmentDraft.courierService || ""}
                    onChange={handleServiceSelect}
                    options={serviceOptions}
                    placeholder={t.servicePlaceholder}
                    disabled={isUpdating}
                    isIndo={isIndo}
                    emptyPrompt={t.noServiceFound}
                  />
                ) : (
                  <div className="tpsodp2026-field__value">
                    <span>{order.shipping?.method || "-"}</span>
                  </div>
                )}
                <span className="tpsodp2026-field__hint">{t.serviceHint}</span>
              </div>

              {/* Actual Shipping Fee (Biaya Pengiriman — locked once order is Paid) */}
              <div className="tpsodp2026-field">
                <label className="tpsodp2026-field__label">{t.actualShippingFee}</label>
                {canEditShipping && !isPaid ? (
                  <div className="tpsodp2026-input-prefix-wrap">
                    <span className="tpsodp2026-input-prefix">Rp</span>
                    <input
                      type="number"
                      min="0"
                      step="500"
                      className="tpsodp2026-input tpsodp2026-input--prefixed"
                      value={fulfillmentDraft.shippingFee ?? ""}
                      onChange={(e) => onFulfillmentDraftChange?.("shippingFee", e.target.value)}
                      placeholder={t.shippingFeePlaceholder}
                      disabled={isUpdating}
                    />
                  </div>
                ) : (
                  <div className="tpsodp2026-field__value tpsodp2026-field__value--locked">
                    <strong>{order.totals?.shippingFeeLabel || "Rp 0"}</strong>
                  </div>
                )}
                <span className="tpsodp2026-field__hint">
                  {isPaid ? t.shippingFeeLockedHint : t.shippingFeeHint}
                </span>
              </div>

              {/* Total Package Weight (Berat Total Paket) */}
              <div className="tpsodp2026-field">
                <div className="tpsodp2026-field__label-row">
                  <label className="tpsodp2026-field__label">{t.totalPackageWeight}</label>
                  {isWeightManuallyOverridden ? (
                    <div className="tpsodp2026-badge-manual-wrap">
                      <span className="tpsodp2026-badge-manual" title={t.manualWeightHint}>
                        <span>{t.manualWeightBadge}</span>
                      </span>
                      {canEditShipping && (
                        <button
                          type="button"
                          className="tpsodp2026-btn-mini-reset"
                          onClick={handleResetWeight}
                          title={t.resetWeightHint}
                        >
                          <RotateCcw size={10} />
                          <span>{t.resetWeight}</span>
                        </button>
                      )}
                    </div>
                  ) : order.package?.isSynced ? (
                    <span className="tpsodp2026-badge-synced" title={t.catalogWeightHint}>
                      <Sparkles size={11} />
                      <span>{t.syncedCatalog}</span>
                    </span>
                  ) : null}
                </div>

                {canEditShipping ? (
                  <div className="tpsodp2026-input-prefix-wrap">
                    <span className="tpsodp2026-input-prefix">
                      <Scale size={15} />
                    </span>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      className="tpsodp2026-input tpsodp2026-input--prefixed-suffixed"
                      value={currentWeightValue}
                      onChange={(e) => handleWeightChange(e.target.value)}
                      placeholder={t.weightPlaceholder}
                      disabled={isUpdating}
                    />
                    <span className="tpsodp2026-input-suffix">kg</span>
                  </div>
                ) : (
                  <div className="tpsodp2026-weight-display">
                    <Scale size={16} className="tpsodp2026-icon-weight" />
                    <span className="tpsodp2026-weight-val">
                      {order.package?.weightLabel || (order.package?.weight ? `${order.package.weight} kg` : "-")}
                    </span>
                  </div>
                )}

                <span className="tpsodp2026-field__hint">
                  {isWeightManuallyOverridden
                    ? t.manualWeightHint
                    : order.package?.isSynced
                    ? t.catalogWeightHint
                    : t.catalogWeightUnset}
                </span>
              </div>

              {/* Tracking / Live Tracking / Booking Number */}
              <div className="tpsodp2026-field tpsodp2026-field--full">
                <div className="tpsodp2026-field__label-row">
                  <label className="tpsodp2026-field__label">
                    {isInstantCourier
                      ? t.trackingNoInstant
                      : isInternalStoreCourier
                      ? t.trackingNoInternal
                      : t.trackingNo}
                  </label>
                  {isCurrentDraftUrl && (
                    <a
                      href={currentTrackingVal}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="tpsodp2026-link-preview"
                      title={t.testLiveTrackingLink}
                    >
                      <ExternalLink size={12} />
                      <span>{t.testLiveTrackingLink}</span>
                    </a>
                  )}
                </div>

                {canEditShipping ? (
                  <input
                    ref={trackingInputRef}
                    id="tpsodp2026-tracking-input"
                    type="text"
                    className={`tpsodp2026-input tpsodp2026-input--highlight ${validationError ? "is-invalid" : ""}`}
                    value={fulfillmentDraft.trackingNumber || ""}
                    onChange={(e) => {
                      setValidationError("");
                      onFulfillmentDraftChange?.("trackingNumber", e.target.value);
                    }}
                    placeholder={
                      isInstantCourier
                        ? t.trackingPlaceholderInstant
                        : isInternalStoreCourier
                        ? t.trackingPlaceholderInternal
                        : t.trackingPlaceholder
                    }
                    disabled={isUpdating}
                  />
                ) : (
                  <div className="tpsodp2026-tracking-display">
                    {isTrackingUrl(order.shipping?.trackingNo) ? (
                      <div className="tpsodp2026-tracking-url-wrap">
                        <span className="tpsodp2026-tracking-url-label">
                          {isIndo ? "Link Pelacakan:" : "Tracking Link:"}
                        </span>
                        <a
                          href={order.shipping.trackingNo}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="tpsodp2026-btn-open-live-map"
                        >
                          <ExternalLink size={13} />
                          <span>{t.openLiveTracking}</span>
                        </a>
                      </div>
                    ) : (
                      <div style={{ display: "inline-flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                        <strong>{order.shipping?.trackingNo || t.noTracking}</strong>
                        {officialDirectTrackingUrl && (
                          <a
                            href={officialDirectTrackingUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "4px",
                              padding: "2px 8px",
                              borderRadius: "6px",
                              fontSize: "11px",
                              fontWeight: 600,
                              background: "rgba(254, 111, 5, 0.15)",
                              color: "#fe6f05",
                              border: "1px solid rgba(254, 111, 5, 0.35)",
                              textDecoration: "none",
                            }}
                            title={isIndo ? "Lacak di Web Resmi Kurir" : "Track on Official Courier Website"}
                          >
                            <ExternalLink size={11} />
                            <span>{isIndo ? `Lacak di Web Resmi ${order.shipping?.courier || "Kurir"}` : `Track on ${order.shipping?.courier || "Courier"} Site`}</span>
                          </a>
                        )}
                      </div>
                    )}
                    {order.shipping?.trackingNo && (
                      <button
                        type="button"
                        className="tpsodp2026-btn-mini-copy"
                        onClick={() => onCopyText?.(order.shipping.trackingNo, t.trackingNo)}
                        title={t.copy}
                      >
                        <Copy size={13} />
                      </button>
                    )}
                  </div>
                )}
                <span className={`tpsodp2026-field__hint ${isInstantCourier ? "tpsodp2026-field__hint--instant" : ""}`}>
                  {isInstantCourier
                    ? t.trackingHintInstant
                    : isInternalStoreCourier
                    ? t.trackingHintInternal
                    : t.trackingHint}
                </span>
              </div>
            </div>

            {validationError && (
              <div className="tpsodp2026-field-error">
                <AlertTriangle size={14} />
                <span>{validationError}</span>
              </div>
            )}

            {/* Action Buttons for Fulfillment */}
            <div className="tpsodp2026-fulfillment-actions">
              {paymentCode === "PENDING_CONFIRMATION" && (
                <button
                  type="button"
                  className="tpsodp2026-btn-primary"
                  onClick={() => handleActionClick("REVIEW_PAYMENT")}
                  disabled={isUpdating}
                >
                  <ShieldCheck size={16} />
                  <span>{t.btnReviewPayment}</span>
                </button>
              )}

              {isToPack && (
                <>
                  <button
                    type="button"
                    className="tpsodp2026-btn-accent"
                    onClick={() => handleActionClick("MARK_SHIPPED")}
                    disabled={isUpdating}
                    title={t.btnMarkShipped}
                  >
                    <Truck size={16} />
                    <span>{t.btnMarkShipped}</span>
                  </button>

                  {order.actions?.canMarkPacked ? (
                    <button
                      type="button"
                      className="tpsodp2026-btn-primary"
                      onClick={() => handleActionClick("MARK_PROCESSING")}
                      disabled={isUpdating}
                      title={t.btnMarkPacked}
                    >
                      <CheckCircle2 size={16} />
                      <span>{t.btnMarkPacked}</span>
                    </button>
                  ) : order.actions?.isPacked ? (
                    <>
                      <div className="tpsodp2026-packed-status-tag" title={t.alreadyPackedDesc}>
                        <CheckCircle2 size={15} />
                        <span>{t.alreadyPacked}</span>
                      </div>
                      {canEditShipping && (
                        <button
                          type="button"
                          className="tpsodp2026-btn-outline"
                          onClick={() => handleActionClick("UPDATE_TRACKING")}
                          disabled={isUpdating}
                          title={t.saveShipping || (isIndo ? "Simpan Data Pengiriman" : "Save Shipping Info")}
                        >
                          <Truck size={15} />
                          <span>{t.saveShipping || (isIndo ? "Simpan Pengiriman" : "Save Shipping")}</span>
                        </button>
                      )}
                    </>
                  ) : null}
                </>
              )}

              {(isShipped || isFailedDelivery) && (
                <>
                  {canEditShipping && (
                    <button
                      type="button"
                      className="tpsodp2026-btn-accent"
                      onClick={() => handleActionClick("UPDATE_TRACKING")}
                      disabled={isUpdating}
                      title={isFailedDelivery ? (isIndo ? "Simpan Resi & Kirim Ulang" : "Save Tracking & Re-dispatch") : t.saveShipping}
                    >
                      <Truck size={16} />
                      <span>{isFailedDelivery ? (isIndo ? "Simpan Resi & Kirim Ulang" : "Re-dispatch") : t.saveShipping}</span>
                    </button>
                  )}
                  {hasRecordedTracking && !isEditingShipping && (
                    <button
                      type="button"
                      className="tpsodp2026-btn-outline"
                      onClick={() => setIsEditingShipping(true)}
                      disabled={isUpdating}
                      title={t.editShipping}
                    >
                      <span>{t.editShipping}</span>
                    </button>
                  )}
                  {isEditingShipping && (
                    <button
                      type="button"
                      className="tpsodp2026-btn-outline"
                      onClick={() => setIsEditingShipping(false)}
                      disabled={isUpdating}
                      title={t.cancelEditShipping}
                    >
                      <span>{t.cancelEditShipping}</span>
                    </button>
                  )}
                  {isShipped && !isShippingException && (
                    <>
                      <button
                        type="button"
                        className="tpsodp2026-btn-primary"
                        onClick={() => handleActionClick("MARK_DELIVERED")}
                        disabled={isUpdating}
                        title={t.btnMarkDelivered}
                      >
                        <CheckCircle2 size={16} />
                        <span>{t.btnMarkDelivered}</span>
                      </button>
                      {order.actions?.canMarkFailedDelivery && (
                        <button
                          type="button"
                          className="tpsodp2026-btn-outline"
                          style={{ borderColor: "#fe6f05", color: "#fe6f05" }}
                          onClick={() => handleActionClick("MARK_FAILED_DELIVERY")}
                          disabled={isUpdating}
                          title={isIndo ? "Laporkan Kendala Pengantaran Kurir" : "Report Delivery Failure"}
                        >
                          <AlertTriangle size={15} />
                          <span>{isIndo ? "Laporkan Kendala Kurir" : "Report Delivery Issue"}</span>
                        </button>
                      )}
                    </>
                  )}
                </>
              )}
            </div>
          </>
        )}
      </section>

          {/* Order Notes Card (Buyer Note + Internal Store Note) */}
          <section className="tpsodp2026-card">
            <header className="tpsodp2026-card__header">
              <div className="tpsodp2026-card__header-title">
                <FileText size={18} className="tpsodp2026-icon-primary" />
                <h2>{t.notes}</h2>
              </div>
            </header>

            {order.customer?.note ? (
              <div className="tpsodp2026-buyer-note-box">
                <span className="tpsodp2026-field__label">{t.buyerNote}</span>
                <p>{order.customer.note}</p>
              </div>
            ) : null}

            <div className="tpsodp2026-notes-form">
              <label className="tpsodp2026-field__label">{t.internalNote}</label>
              <textarea
                className="tpsodp2026-textarea"
                rows={3}
                value={internalNoteDraft}
                onChange={(e) => onInternalNoteChange?.(e.target.value)}
                placeholder={t.internalNotePlaceholder}
                disabled={isUpdating || isSavingNote}
              />
              <div className="tpsodp2026-notes-form__footer">
                <button
                  type="button"
                  className="tpsodp2026-btn-primary"
                  onClick={onSaveInternalNote}
                  disabled={isUpdating || isSavingNote}
                >
                  <span>{isSavingNote ? t.saving : t.saveNote}</span>
                </button>
              </div>
            </div>
          </section>
        </div>

        {/* Right Column: Customer Info, Payment Summary, Actions */}
        <div className="tpsodp2026-col-side">
          {/* Customer Card */}
          <section className="tpsodp2026-card">
            <header className="tpsodp2026-card__header">
              <div className="tpsodp2026-card__header-title">
                <UserRound size={18} className="tpsodp2026-icon-primary" />
                <h2>{t.customer}</h2>
              </div>
            </header>

            <div className="tpsodp2026-customer-box">
              <div className="tpsodp2026-customer-box__avatar">
                <span>{getCustomerInitials(order.customer?.name)}</span>
              </div>
              <div className="tpsodp2026-customer-box__details">
                <strong className="tpsodp2026-customer-box__name">{order.customer?.name}</strong>
                {order.customer?.phone && (
                  <div className="tpsodp2026-customer-box__contact-row">
                    <span>{order.customer.phone}</span>
                    {order.canMessageBuyer && (
                      <button
                        type="button"
                        className="tpsodp2026-badge-wa"
                        onClick={() => onMessageBuyer?.(order.customer)}
                        title={t.whatsapp}
                      >
                        <MessageCircle size={12} />
                        <span>{t.whatsapp}</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="tpsodp2026-address-box">
              <MapPin size={15} className="tpsodp2026-address-box__icon" />
              <p className="tpsodp2026-address-box__text">{order.customer?.address}</p>
            </div>
          </section>

          {/* Payment Summary Card */}
          <section className="tpsodp2026-card">
            <header className="tpsodp2026-card__header">
              <div className="tpsodp2026-card__header-title">
                <WalletCards size={18} className="tpsodp2026-icon-primary" />
                <h2>{t.paymentSummary}</h2>
              </div>
              <StatusPill status={order.paymentStatus} />
            </header>

            <div className="tpsodp2026-payment-info">
              <div className="tpsodp2026-info-row">
                <span className="tpsodp2026-info-row__label">{t.method}</span>
                <strong className="tpsodp2026-info-row__value">{order.payment?.method}</strong>
              </div>

              {order.payment?.paidAt && (
                <div className="tpsodp2026-info-row">
                  <span className="tpsodp2026-info-row__label">{t.paidAt}</span>
                  <span className="tpsodp2026-info-row__value">{order.paidAtLabel}</span>
                </div>
              )}
            </div>

            <div className="tpsodp2026-totals-list">
              <div className="tpsodp2026-total-line">
                <span>{isIndo ? `Subtotal (${order.items?.length || 1} Produk)` : `Subtotal (${order.items?.length || 1} Items)`}</span>
                <span>{order.totals?.subtotalLabel}</span>
              </div>
              <div className="tpsodp2026-total-line">
                <span>{t.shippingFee}</span>
                <span>{order.totals?.shippingFeeLabel}</span>
              </div>
              <div className="tpsodp2026-total-line">
                <span>{t.serviceFee}</span>
                <span>{order.totals?.serviceFeeLabel}</span>
              </div>
              {order.totals?.discount > 0 && (
                <div className="tpsodp2026-total-line tpsodp2026-total-line--discount">
                  <span>{t.discount}</span>
                  <span>-{order.totals?.discountLabel}</span>
                </div>
              )}
              <div className="tpsodp2026-total-line tpsodp2026-total-line--grand">
                <strong>{t.totalPayment}</strong>
                <strong className="tpsodp2026-grand-amount">{order.totals?.totalLabel}</strong>
              </div>
            </div>

            {/* Synchronized Payment Audit Readiness */}
            <div
              style={{
                marginTop: "12px",
                padding: "9px 12px",
                borderRadius: "8px",
                fontSize: "0.78rem",
                lineHeight: 1.45,
                backgroundColor: isPaid
                  ? "rgba(22, 163, 74, 0.12)"
                  : bucket === "cancelled"
                    ? "rgba(239, 68, 68, 0.1)"
                    : "rgba(254, 111, 5, 0.1)",
                border: isPaid
                  ? "1px solid rgba(34, 197, 94, 0.3)"
                  : bucket === "cancelled"
                    ? "1px solid rgba(239, 68, 68, 0.3)"
                    : "1px solid rgba(254, 111, 5, 0.3)",
                color: isPaid ? "#86efac" : bucket === "cancelled" ? "#fca5a5" : "#fdba74",
              }}
            >
              <strong>
                {isIndo ? "Audit Pembayaran: " : "Payment Audit: "}
              </strong>
              <span>
                {isPaid
                  ? (isIndo
                      ? "Terverifikasi lunas di sistem Escrow TP Preneurs. Aman untuk dikemas & dikirim."
                      : "Verified settled in TP Preneurs Escrow. Safe to pack & ship.")
                  : bucket === "cancelled"
                    ? (isIndo
                        ? "Pembayaran kedaluwarsa / dibatalkan sebelum lunas. Jangan kemas atau kirim barang."
                        : "Payment expired / cancelled prior to settlement. Do not ship.")
                    : (isIndo
                        ? "Menunggu konfirmasi sistem pembayaran. Tunda pengemasan hingga status menjadi Lunas."
                        : "Awaiting payment settlement. Do not pack until marked Paid.")}
              </span>
            </div>
          </section>

          {/* Quick Actions Card */}
          <section className="tpsodp2026-card">
            <header className="tpsodp2026-card__header">
              <div className="tpsodp2026-card__header-title">
                <CheckCircle2 size={18} className="tpsodp2026-icon-primary" />
                <h2>{t.quickActions}</h2>
              </div>
            </header>

            <div className="tpsodp2026-actions-list">
              {(officialDirectTrackingUrl || order.shipping?.trackingUrl) && (
                <a
                  href={officialDirectTrackingUrl || order.shipping.trackingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="tpsodp2026-action-tile"
                  title={officialDirectTrackingUrl ? (isIndo ? "Lacak di Web Resmi Kurir" : "Track on Courier Site") : t.viewPublicTracking}
                >
                  <div className="tpsodp2026-action-tile__icon">
                    <ExternalLink size={16} />
                  </div>
                  <div className="tpsodp2026-action-tile__text">
                    <strong>
                      {officialDirectTrackingUrl
                        ? isIndo
                          ? `Lacak di Web Resmi (${order.shipping?.courier || "Kurir"})`
                          : `Track on ${order.shipping?.courier || "Courier"} Site`
                        : t.viewPublicTracking}
                    </strong>
                    <span>
                      {officialDirectTrackingUrl
                        ? isIndo
                          ? "Buka portal pelacakan resmi kurir"
                          : "Open official courier tracking portal"
                        : t.viewPublicTrackingSub}
                    </span>
                  </div>
                </a>
              )}

              {!isNonPhysicalOrder && (
                <button
                  type="button"
                  className="tpsodp2026-action-tile"
                  onClick={onPrintLabel}
                  disabled={isUpdating || isPrintingLabel || !order.canPrintLabel}
                  title={order.canPrintLabel ? t.printLabel : order.printLabelReason}
                >
                  <div className="tpsodp2026-action-tile__icon">
                    <Printer size={16} />
                  </div>
                  <div className="tpsodp2026-action-tile__text">
                    <strong>{isPrintingLabel ? t.printingLabel : t.printLabel}</strong>
                    <span>
                      {order.canPrintLabel
                        ? isIndo
                          ? "Resi thermal 100×150 mm (tanpa harga)"
                          : "Thermal label 100×150 mm (no prices)"
                        : order.printLabelReason}
                    </span>
                  </div>
                </button>
              )}

              {onOpenInvoice && (
                <button
                  type="button"
                  className="tpsodp2026-action-tile"
                  onClick={onOpenInvoice}
                  disabled={isUpdating}
                  title={t.viewInvoice}
                >
                  <div className="tpsodp2026-action-tile__icon">
                    <FileText size={16} />
                  </div>
                  <div className="tpsodp2026-action-tile__text">
                    <strong>{t.viewInvoice}</strong>
                    <span>
                      {isIndo
                        ? "Pratinjau & unduh PDF A4 lengkap dengan harga"
                        : "Preview & download A4 PDF with pricing"}
                    </span>
                  </div>
                </button>
              )}

              <button
                type="button"
                className="tpsodp2026-action-tile"
                onClick={() => onMessageBuyer?.(order.customer)}
                disabled={isUpdating || !order.canMessageBuyer}
              >
                <div className="tpsodp2026-action-tile__icon">
                  <MessageCircle size={16} />
                </div>
                <div className="tpsodp2026-action-tile__text">
                  <strong>{t.messageBuyer}</strong>
                  <span>{isIndo ? "Hubungi via WhatsApp" : "Contact via WhatsApp"}</span>
                </div>
              </button>

              <button
                type="button"
                className="tpsodp2026-action-tile"
                onClick={() => onCopyText?.(order.reference, t.orderNo)}
              >
                <div className="tpsodp2026-action-tile__icon">
                  <Copy size={16} />
                </div>
                <div className="tpsodp2026-action-tile__text">
                  <strong>{t.copyOrderNo}</strong>
                  <span>{order.reference}</span>
                </div>
              </button>
            </div>
          </section>
        </div>
      </main>

      {/* Seller Return Response Dialog / Modal */}
      <ReturnActionModalShell
        open={showReturnModal}
        onClose={() => setShowReturnModal(false)}
        closeLabel={isIndo ? "Tutup modal" : "Close modal"}
        icon={
          returnActionType === "APPROVE" || returnActionType === "CONFIRM_GOOD" ? (
            <CheckCircle2 size={20} style={{ color: "#16a34a", flexShrink: 0 }} />
          ) : returnActionType === "OFFER_PARTIAL" ? (
            <RotateCcw size={20} style={{ color: "#fe6f05", flexShrink: 0 }} />
          ) : returnActionType === "SUBMIT_MORE_INFO" ? (
            <FileText size={20} style={{ color: "#034c85", flexShrink: 0 }} />
          ) : (
            <AlertTriangle size={20} style={{ color: "#ef4444", flexShrink: 0 }} />
          )
        }
        title={
          returnActionType === "APPROVE"
            ? isIndo
              ? "Setujui Pengembalian Barang & Dana"
              : "Approve Return & Refund"
            : returnActionType === "OFFER_PARTIAL"
            ? isIndo
              ? "Tawarkan Pengembalian Dana Sebagian (Negosiasi)"
              : "Offer Partial Refund"
            : returnActionType === "CONFIRM_GOOD"
            ? isIndo
              ? "Konfirmasi Barang Sesuai & Selesaikan Refund"
              : "Confirm Received & Complete Refund"
            : returnActionType === "DISPUTE_DAMAGED"
            ? isIndo
              ? "Laporkan Barang Rusak / Tidak Sesuai ke Admin"
              : "Report Damaged / Invalid Return"
            : returnActionType === "SUBMIT_MORE_INFO"
            ? isIndo
              ? "Kirim Klarifikasi / Bukti Tambahan ke Admin"
              : "Submit Additional Evidence to Admin"
            : isIndo
            ? "Ajukan Sanggahan / Banding ke Admin"
            : "Dispute Return to Admin"
        }
        footer={
          <>
            <button
              type="button"
              className="tp-dispute-btn tp-dispute-btn--navy-outline"
              onClick={() => setShowReturnModal(false)}
              disabled={isSubmittingReturn}
            >
              {isIndo ? "Batal" : "Cancel"}
            </button>
            <button
              type="button"
              className={`tp-dispute-btn ${
                returnActionType === "APPROVE" || returnActionType === "CONFIRM_GOOD"
                  ? "tp-dispute-btn--green"
                  : "tp-dispute-btn--orange"
              }`}
              onClick={handleSubmitReturnResponse}
              disabled={
                isSubmittingReturn ||
                (["DISPUTE", "DISPUTE_DAMAGED", "SUBMIT_MORE_INFO"].includes(returnActionType) &&
                  sellerResponseNotes.trim().length < 5) ||
                (returnActionType === "OFFER_PARTIAL" &&
                  (!Number(sellerOfferAmount) || Number(sellerOfferAmount) <= 0))
              }
            >
              {isSubmittingReturn
                ? isIndo
                  ? "Memproses..."
                  : "Processing..."
                : returnActionType === "APPROVE"
                ? isIndo
                  ? "Ya, Setujui Pengembalian"
                  : "Yes, Approve Return"
                : returnActionType === "OFFER_PARTIAL"
                ? isIndo
                  ? "Kirim Penawaran ke Pembeli"
                  : "Send Partial Offer"
                : returnActionType === "CONFIRM_GOOD"
                ? isIndo
                  ? "Konfirmasi & Cairkan Refund"
                  : "Confirm & Release Refund"
                : returnActionType === "DISPUTE_DAMAGED"
                ? isIndo
                  ? "Laporkan Kerusakan ke Admin"
                  : "Escalate to Admin"
                : returnActionType === "SUBMIT_MORE_INFO"
                ? isIndo
                  ? "Kirim Bukti ke Admin"
                  : "Submit Evidence"
                : isIndo
                ? "Kirim Sanggahan ke Admin"
                : "Submit Dispute"}
            </button>
          </>
        }
      >
        <div
          className={`tp-dispute-summary ${
            returnActionType === "APPROVE" || returnActionType === "CONFIRM_GOOD"
              ? "is-green"
              : returnActionType === "OFFER_PARTIAL" || returnActionType === "SUBMIT_MORE_INFO"
              ? "is-yellow"
              : "is-red"
          }`}
        >
          <span>
            {returnActionType === "APPROVE"
              ? isIndo
                ? "Dana pesanan akan diselesaikan sistem kembali ke pembeli dan barang dikembalikan sesuai instruksi pengiriman balik."
                : "Transaction funds will be refunded to the buyer and items returned per shipping instructions."
              : returnActionType === "OFFER_PARTIAL"
              ? isIndo
                ? "Tawarkan pengembalian dana sebagian tanpa perlu pembeli mengirim barang balik. Jika pembeli setuju, sisa dana akan dicairkan ke saldo toko Anda."
                : "Offer partial refund without return. If buyer accepts, remaining balance is credited to your store."
              : returnActionType === "CONFIRM_GOOD"
              ? isIndo
                ? "Barang fisik telah Anda terima dalam kondisi baik. Dana pesanan akan langsung dituntaskan ke pembeli dan transaksi selesai."
                : "Physical goods inspected and valid. Full refund will be executed to the buyer."
              : returnActionType === "DISPUTE_DAMAGED"
              ? isIndo
                ? "Laporkan bahwa barang yang dikembalikan rusak, berkurang, atau salah barang. Admin akan memeriksa bukti unboxing toko untuk keputusan penengah."
                : "Report return item damaged or incorrect. Admin will mediate based on your unboxing proof."
              : returnActionType === "SUBMIT_MORE_INFO"
              ? isIndo
                ? "Admin meminta informasi/klarifikasi tambahan terkait sengketa ini. Kirimkan penjelasan dan bukti dokumen pendukung."
                : "Admin requested more information. Provide your clarification and supporting evidence."
              : isIndo
              ? "Pengajuan pembeli akan disanggah dan dialihkan ke Ruang Mediasi Admin TP Preneurs untuk keputusan penengah yang adil."
              : "This return request will be disputed and escalated to TP Preneurs Admin mediation."}
          </span>
        </div>

        {returnActionError && (
          <div className="tp-dispute-summary is-red">{returnActionError}</div>
        )}

        {/* Partial Refund Amount Input */}
        {returnActionType === "OFFER_PARTIAL" && (
          <div style={{ marginBottom: "1rem" }}>
            <label className="tp-dispute-modal__label" htmlFor="tp-seller-offer-amount">
              {isIndo ? "Nominal Refund yang Ditawarkan (Rp) *" : "Offered Refund Amount (Rp) *"}
            </label>
            <input
              id="tp-seller-offer-amount"
              type="number"
              min="1"
              max={order?.totalAmount || undefined}
              className="tp-dispute-input"
              value={sellerOfferAmount}
              onChange={(e) => setSellerOfferAmount(e.target.value)}
              placeholder="Contoh: 25000"
            />
            <span style={{ fontSize: "0.78rem", color: "#64748b", marginTop: "4px", display: "block" }}>
              {isIndo
                ? `Maksimal penawaran: Rp ${(Number(order?.totalAmount) || 0).toLocaleString("id-ID")}`
                : `Maximum offer: Rp ${(Number(order?.totalAmount) || 0).toLocaleString("id-ID")}`}
            </span>
          </div>
        )}

        {/* Note / Explanation textarea */}
        <div style={{ marginBottom: "1rem" }}>
          <label className="tp-dispute-modal__label" htmlFor="tp-seller-return-notes">
            {returnActionType === "APPROVE"
              ? isIndo
                ? "Catatan untuk Pembeli (Opsional)"
                : "Notes for Buyer (Optional)"
              : returnActionType === "OFFER_PARTIAL"
              ? isIndo
                ? "Keterangan Penawaran Refund Parsial *"
                : "Partial Offer Explanation *"
              : returnActionType === "CONFIRM_GOOD"
              ? isIndo
                ? "Catatan Penerimaan Fisik (Opsional)"
                : "Inspection Note (Optional)"
              : returnActionType === "SUBMIT_MORE_INFO"
              ? isIndo
                ? "Klarifikasi untuk Admin (min. 5 karakter) *"
                : "Clarification for Admin (min 5 chars) *"
              : isIndo
              ? "Alasan Sanggahan / Bukti Toko (min. 5 karakter) *"
              : "Rebuttal Reason / Store Evidence (min 5 chars) *"}
          </label>
          <textarea
            id="tp-seller-return-notes"
            className="tp-dispute-modal__textarea"
            value={sellerResponseNotes}
            onChange={(e) => setSellerResponseNotes(e.target.value)}
            rows={3}
            placeholder={
              returnActionType === "APPROVE"
                ? isIndo
                  ? "Tuliskan pesan instruksi pengembalian atau informasi tambahan..."
                  : "Add optional note for the buyer..."
                : returnActionType === "OFFER_PARTIAL"
                ? isIndo
                  ? "Jelaskan mengapa Anda menawarkan refund sebagian (misal: barang tetap dapat digunakan)..."
                  : "Explain why partial refund is offered..."
                : returnActionType === "CONFIRM_GOOD"
                ? isIndo
                  ? "Catatan kondisi barang saat diperiksa..."
                  : "Condition notes upon inspection..."
                : returnActionType === "SUBMIT_MORE_INFO"
                ? isIndo
                  ? "Berikan klarifikasi rinci sesuai permintaan Admin..."
                  : "Provide details requested by Admin..."
                : isIndo
                ? "Jelaskan kondisi paket saat dikirim, kelengkapan produk, atau bukti pengemasan..."
                : "Explain dispatch/packaging condition or supporting evidence..."
            }
          />
        </div>

        {/* Evidence Upload Section for Dispute & Clarification */}
        {["DISPUTE", "DISPUTE_DAMAGED", "SUBMIT_MORE_INFO", "OFFER_PARTIAL"].includes(returnActionType) && (
          <div>
            <label className="tp-dispute-modal__label">
              {isIndo
                ? "Unggah Bukti Foto / Video Toko (Opsional / Dianjurkan)"
                : "Upload Store Evidence (Recommended)"}
            </label>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center" }}>
              <label
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "6px 12px",
                  border: "1px dashed #fe6f05",
                  borderRadius: "8px",
                  background: "rgba(254,111,5,0.06)",
                  color: "#fe6f05",
                  fontSize: "0.82rem",
                  fontWeight: 600,
                  cursor: isUploadingSellerEv ? "not-allowed" : "pointer",
                }}
              >
                {isUploadingSellerEv ? <Loader2 size={15} className="tp-spin" /> : <Upload size={15} />}
                <span>
                  {isUploadingSellerEv
                    ? isIndo
                      ? "Mengunggah..."
                      : "Uploading..."
                    : isIndo
                    ? "Pilih File Bukti"
                    : "Choose File"}
                </span>
                <input
                  type="file"
                  accept="image/*,video/*"
                  onChange={handleUploadSellerEvidence}
                  disabled={isUploadingSellerEv}
                  style={{ display: "none" }}
                />
              </label>

              {sellerEvidence.map((url, idx) => (
                <div
                  key={idx}
                  style={{
                    position: "relative",
                    width: "48px",
                    height: "48px",
                    borderRadius: "6px",
                    overflow: "hidden",
                    border: "1px solid #e2e8f0",
                  }}
                >
                  <img
                    src={url}
                    alt="Bukti toko"
                    style={{ width: "100%", height: "100%", objectFit: "cover" }}
                  />
                  <button
                    type="button"
                    onClick={() => setSellerEvidence((prev) => prev.filter((_, i) => i !== idx))}
                    style={{
                      position: "absolute",
                      top: 0,
                      right: 0,
                      background: "rgba(0,0,0,0.6)",
                      color: "#fff",
                      border: "none",
                      width: "16px",
                      height: "16px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      cursor: "pointer",
                    }}
                  >
                    <X size={10} />
                  </button>
                </div>
              ))}
            </div>
            <span style={{ fontSize: "0.75rem", color: "#64748b", marginTop: "4px", display: "block" }}>
              {isIndo
                ? "Format: JPG, PNG, MP4. Maksimal 5MB per file."
                : "Formats: JPG, PNG, MP4. Max 5MB per file."}
            </span>
          </div>
        )}
      </ReturnActionModalShell>
    </div>
  );
}
