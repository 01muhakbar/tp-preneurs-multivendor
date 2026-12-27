import React, { useState, useEffect, useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  AlertTriangle,
  ArrowLeft,
  Briefcase,
  Check,
  ChevronRight,
  CreditCard,
  Download,
  Info,
  Loader2,
  LockKeyhole,
  MapPin,
  MessageSquare,
  Package,
  ShieldCheck,
  ShoppingBag,
  Store,
  Ticket,
  Truck,
  WalletCards,
  X,
} from "lucide-react";
import CheckoutAddressModal from "./CheckoutAddressModal.jsx";
import CheckoutShippingModal from "./CheckoutShippingModal.jsx";
import StoreCartVoucherModal from "../cart2026/StoreCartVoucherModal.jsx";
import StoreCartPlatformVoucherModal from "../cart2026/StoreCartPlatformVoucherModal.jsx";
import { FALLBACK_PRODUCT_IMAGE } from "../cart2026/storeCart2026Adapter.js";
import { resolveProductImageUrl } from "../../../utils/productImage.js";
import CheckoutPaymentRedirectScreen from "./CheckoutPaymentRedirectScreen.jsx";
import "./checkout2026.css";

const DUITKU_CHANNEL_BRANDS = {
  BC: { mark: "BCA", tone: "bca" },
  I1: { mark: "BNI", tone: "bni" },
  BR: { mark: "BRI", tone: "bri" },
  M2: { mark: "MDR", tone: "mandiri" },
  BT: { mark: "PRM", tone: "permata" },
  B1: { mark: "CIMB", tone: "cimb" },
  BV: { mark: "BSI", tone: "bsi" },
  DA: { mark: "DANA", tone: "dana" },
  OV: { mark: "OVO", tone: "ovo" },
  IR: { mark: "IDM", tone: "indomaret" },
  FT: { mark: "RET", tone: "retail" },
  SP: { mark: "SPay", tone: "qris" },
  NQ: { mark: "NOBU", tone: "qris" },
  GQ: { mark: "GV", tone: "qris" },
};

export default function Checkout2026View({
  viewModel,
  isIndo: isIndoProp,
  form,
  status,
  coupons,
  formatMoney = (val) => `Rp ${Number(val || 0).toLocaleString("id-ID")}`,
  savedAddresses = [],
  selectedAddressId = null,
  onSelectAddress,
  onSaveNewAddress,
  onUpdateAddress,
  sellerNotes = {},
  onSellerNoteChange,
  appliedPlatformCoupon = null,
  totalPlatformDiscount = 0,
  onApplyPlatformCoupon,
  onRemovePlatformCoupon,
  appliedStoreCoupons = {},
  onApplyStoreCoupon,
  onRemoveStoreCoupon,
  selectedStoreShipping = {},
  onSelectStoreShipping,
  onDecrease,
  onIncrease,
  onSetItemQty,
  onRemove,
  onReselectVariant,
  onSubmit,
  onBackToCart,
}) {
  const navigate = useNavigate();
  const { i18n } = useTranslation();

  const isIndo =
    isIndoProp !== undefined
      ? isIndoProp
      : i18n.language === "id" ||
        i18n.language === "id-ID" ||
        i18n.language?.startsWith("id") ||
        (typeof window !== "undefined" &&
          (localStorage.getItem("store_language") === "Indonesia" ||
            localStorage.getItem("store_language") === "Bahasa Indonesia"));

  // Modals state
  const [isAddressModalOpen, setIsAddressModalOpen] = useState(false);
  const [voucherModalStore, setVoucherModalStore] = useState(null);
  const [shippingModalStore, setShippingModalStore] = useState(null);
  const [isPlatformVoucherModalOpen, setIsPlatformVoucherModalOpen] = useState(false);

  // Safe normalized props
  const safeAppliedStoreCoupons =
    appliedStoreCoupons && typeof appliedStoreCoupons === "object"
      ? appliedStoreCoupons
      : {};
  const safeSellerNotes =
    sellerNotes && typeof sellerNotes === "object" ? sellerNotes : {};
  const safeGroups = Array.isArray(viewModel?.groups) ? viewModel.groups : [];
  const safeSavedAddresses = Array.isArray(savedAddresses) ? savedAddresses : [];

  // Translations
  const T = isIndo
    ? {
        checkoutTitle: "Checkout",
        deliveryAddress: "Alamat Pengiriman",
        selectAddress: "Pilih Alamat Pengiriman",
        addAddress: "Tambah Alamat Baru",
        noAddressChosen: "Belum ada alamat pengiriman terpilih. Klik di sini untuk memilih atau menambah alamat.",
        messageForSeller: "Pesan untuk Penjual",
        messagePlaceholder: "Tinggalkan pesan untuk penjual...",
        storeVoucher: "Voucher Toko",
        useVoucher: "Gunakan voucher",
        platformVoucher: "Voucher Diskon Platform",
        usePlatformVoucher: "Gunakan / masukkan kode",
        shippingOption: "Opsi Pengiriman",
        change: "Ubah",
        packageWeight: "Berat Paket",
        shippingAuto: "Otomatis per kg",
        regularShipping: "Reguler",
        shippingEstimate: "Estimasi 2 - 3 Hari Kerja",
        onTimeGuarantee: "Garansi Tepat Waktu · Diproses langsung oleh penjual",
        freeShipping: "Gratis",
        orderSummary: "Rincian Pembayaran",
        orderSubtotal: "Subtotal Pesanan",
        shippingSubtotal: "Subtotal Pengiriman",
        serviceFee: "Biaya Layanan",
        storeDiscount: "Diskon Toko",
        platformDiscount: "Diskon Platform",
        totalPayment: "Total Pembayaran",
        totalProductCount: (count) => `Total ${count} Produk:`,
        paymentMethod: "Metode Pembayaran",
        seeAll: "Lihat Semua",
        chooseChannel: "Pilih Saluran Pembayaran",
        categoryNames: {
          "Virtual Account": "Virtual Account",
          "E-Wallet": "Dompet Digital (E-Wallet)",
          "Retail": "Gerai Retail",
          "QRIS": "QRIS / Instant",
        },
        savedHint: "Hemat",
        placeOrder: "Buat Pesanan",
        placingOrder: "Memproses...",
        emptyTitle: "Keranjang Belanja Masih Kosong",
        emptyDesc: "Pilih produk favorit Anda terlebih dahulu sebelum melakukan checkout.",
        backToCart: "Kembali ke Keranjang",
        orderCreated: "Pesanan Berhasil Dibuat",
        openingPayment: "Membuka halaman pembayaran aman...",
        continueToPayment: "Lanjutkan ke Pembayaran",
        attention: "Perhatian",
      }
    : {
        checkoutTitle: "Checkout",
        deliveryAddress: "Delivery Address",
        selectAddress: "Select Delivery Address",
        addAddress: "Add New Address",
        noAddressChosen: "No delivery address chosen yet. Click here to select or add your address.",
        messageForSeller: "Message for Seller",
        messagePlaceholder: "Leave a message for seller...",
        storeVoucher: "Store Voucher",
        useVoucher: "Use voucher",
        platformVoucher: "Platform Discount Voucher",
        usePlatformVoucher: "Use / enter promo code",
        shippingOption: "Shipping Option",
        change: "Change",
        packageWeight: "Package Weight",
        shippingAuto: "Auto per kg",
        regularShipping: "Standard Delivery",
        shippingEstimate: "Est. 2 - 3 Business Days",
        onTimeGuarantee: "On-Time Guarantee · Processed directly by seller",
        freeShipping: "Free",
        orderSummary: "Payment Details",
        orderSubtotal: "Order Subtotal",
        shippingSubtotal: "Shipping Subtotal",
        serviceFee: "Service Fee",
        storeDiscount: "Store Discount",
        platformDiscount: "Platform Discount",
        totalPayment: "Total Payment",
        totalProductCount: (count) => `Total ${count} Item${count > 1 ? "s" : ""}:`,
        paymentMethod: "Payment Method",
        seeAll: "See All",
        chooseChannel: "Choose Payment Channel",
        categoryNames: {
          "Virtual Account": "Virtual Account",
          "E-Wallet": "E-Wallet",
          "Retail": "Retail Outlets",
          "QRIS": "QRIS / Instant",
        },
        savedHint: "Saved",
        placeOrder: "Place Order",
        placingOrder: "Processing...",
        emptyTitle: "Your Cart is Empty",
        emptyDesc: "Select your favorite items from the store before proceeding to checkout.",
        backToCart: "Back to Cart",
        orderCreated: "Order Created Successfully",
        openingPayment: "Redirecting to secure payment page...",
        continueToPayment: "Continue to Payment",
        attention: "Attention",
      };

  // Active address resolution
  const activeAddress =
    (selectedAddressId
      ? safeSavedAddresses.find(
          (a) => a && Number(a.id) === Number(selectedAddressId)
        )
      : null) ||
    safeSavedAddresses.find((a) => Boolean(a?.isPrimary)) ||
    (safeSavedAddresses.length > 0 ? safeSavedAddresses[0] : null) ||
    (form?.shipping?.streetName
      ? {
          fullName: `${form?.firstName || ""} ${form?.lastName || ""}`.trim() || "Penerima",
          phoneNumber: form?.phone || "",
          streetName: form.shipping.streetName,
          houseNumber: form.shipping.houseNumber,
          district: form.shipping.district,
          city: form.shipping.city,
          province: form.shipping.province,
          postalCode: form.shipping.postalCode,
          isPrimary: true,
        }
      : null);

  // Auto-synchronize resolved primary/saved address to checkout form if not yet selected
  useEffect(() => {
    if (!selectedAddressId && activeAddress?.id && onSelectAddress) {
      onSelectAddress(activeAddress);
    }
  }, [selectedAddressId, activeAddress, onSelectAddress]);

  const formattedAddressText = activeAddress
    ? [
        activeAddress.streetName,
        activeAddress.houseNumber && activeAddress.houseNumber !== "-" ? `No. ${activeAddress.houseNumber}` : null,
        activeAddress.building,
        activeAddress.otherDetails,
        activeAddress.district,
        activeAddress.city,
        activeAddress.province,
        activeAddress.postalCode,
      ]
        .map((p) => (typeof p === "string" ? p.trim() : typeof p === "number" ? String(p) : ""))
        .filter(Boolean)
        .join(", ")
    : "";

  // Calculations (must be at top level before early returns for React Hook rules)
  const subtotal = Number(viewModel?.amounts?.subtotal || 0);
  const shipping = Number(viewModel?.amounts?.shipping || 0);

  // Dynamic store discount from groups & safeAppliedStoreCoupons
  const calculatedStoreDiscount = useMemo(() => {
    return safeGroups.reduce((sum, group) => {
      if (!group) return sum;
      const storeKey = String(group.storeId || "");
      const appliedVoucher =
        safeAppliedStoreCoupons[storeKey] ||
        (group.key && safeAppliedStoreCoupons[group.key]) ||
        (group.storeSlug && safeAppliedStoreCoupons[`slug:${group.storeSlug}`]) ||
        (group.storeId && safeAppliedStoreCoupons[`id:${group.storeId}`]) ||
        null;
      if (!appliedVoucher) return sum;

      const groupItems = Array.isArray(group.items) ? group.items : [];
      const groupSubtotal = groupItems.reduce(
        (acc, it) => acc + (Number(it?.unitPrice) || 0) * (Number(it?.quantity) || 1),
        0
      );

      const discountType = String(appliedVoucher.discountType || "").toLowerCase();
      const val = Number(appliedVoucher.discountValue ?? appliedVoucher.amount ?? 0);
      let disc = 0;
      if (discountType === "percent" || discountType === "percentage") {
        disc = Math.round((groupSubtotal * val) / 100);
        const maxDiscount = Number(appliedVoucher.maxDiscount);
        if (Number.isFinite(maxDiscount) && maxDiscount > 0) {
          disc = Math.min(disc, maxDiscount);
        }
      } else {
        disc = Number(
          appliedVoucher.discountAmount ??
            appliedVoucher.discountValue ??
            appliedVoucher.amount ??
            0
        );
      }
      return sum + Math.min(groupSubtotal, Math.max(0, disc));
    }, 0);
  }, [safeGroups, safeAppliedStoreCoupons]);

  const totalStoreDiscount = calculatedStoreDiscount;
  const netSubtotalAfterStoreCoupons = Math.max(0, subtotal - totalStoreDiscount);

  // Dynamic platform discount (computed on remaining net subtotal after store coupons to match backend)
  const calculatedPlatformDiscount = useMemo(() => {
    if (!appliedPlatformCoupon) {
      return Math.min(netSubtotalAfterStoreCoupons, Number(totalPlatformDiscount || 0));
    }
    const minSpend = Number(appliedPlatformCoupon.minSpend || 0);
    if (minSpend > 0 && netSubtotalAfterStoreCoupons < minSpend) {
      return 0;
    }
    const discountType = String(appliedPlatformCoupon.discountType || "").toLowerCase();
    const val = Number(appliedPlatformCoupon.discountValue ?? appliedPlatformCoupon.amount ?? 0);
    let disc = 0;
    if (discountType === "percent" || discountType === "percentage") {
      disc = Math.round((netSubtotalAfterStoreCoupons * val) / 100);
      const maxDiscount = Number(appliedPlatformCoupon.maxDiscount);
      if (Number.isFinite(maxDiscount) && maxDiscount > 0) {
        disc = Math.min(disc, maxDiscount);
      }
    } else {
      disc = Number(
        appliedPlatformCoupon.discountAmount ??
          appliedPlatformCoupon.discountValue ??
          appliedPlatformCoupon.amount ??
          0
      );
    }
    return Math.min(netSubtotalAfterStoreCoupons, Math.max(0, disc));
  }, [appliedPlatformCoupon, netSubtotalAfterStoreCoupons, totalPlatformDiscount]);

  const platformDiscount = calculatedPlatformDiscount;
  const totalDiscount = Math.max(
    totalStoreDiscount + platformDiscount,
    Number(viewModel?.amounts?.discount || 0)
  );
  const grandTotal = Math.max(0, subtotal + shipping - totalDiscount);

  const safeInvalidItems = Array.isArray(viewModel?.invalidItems)
    ? viewModel.invalidItems
    : [];

  const handleActivateKey = (e, action) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      action();
    }
  };

  const handleGuideMissingStep = () => {
    if (safeInvalidItems.length > 0) {
      const issueEl = document.querySelector('[data-checkout-invalid-summary="true"]');
      if (issueEl) {
        issueEl.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      return;
    }
    if (viewModel?.needsShippingAddress && !activeAddress) {
      const addrBox = document.querySelector(".co26-shopee-address-box");
      if (addrBox) addrBox.scrollIntoView({ behavior: "smooth", block: "center" });
      setIsAddressModalOpen(true);
      return;
    }
    const paymentEl = document.getElementById("checkout-payment-section");
    if (paymentEl) {
      paymentEl.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  };

  const busy = Boolean(status?.submitting || status?.cartSyncing);

  const ipaymuChannelGroups = useMemo(() => {
    const rawList = Array.isArray(form?.ipaymuPaymentChannels) ? form.ipaymuPaymentChannels : [];
    const categoryOrder = ["QRIS", "Virtual Account", "E-Wallet", "Retail", "Card", "Paylater"];
    const categoryLabels = {
      QRIS: isIndo ? "QRIS (Semua E-Wallet & Mobile Banking)" : "QRIS (All E-Wallets & Banking)",
      "Virtual Account": isIndo ? "Virtual Account (Cek Otomatis)" : "Virtual Account (Auto-Verified)",
      "E-Wallet": isIndo ? "E-Wallet" : "E-Wallet",
      Retail: isIndo ? "Gerai Minimarket" : "Retail Outlets",
      Card: isIndo ? "Kartu Kredit / Debit" : "Credit / Debit Card",
      Paylater: isIndo ? "Cicilan & Paylater" : "Installments & Paylater",
    };
    const buckets = new Map();
    for (const channel of rawList) {
      if (!channel?.code) continue;
      const key = categoryLabels[channel.category] ? channel.category : "Other";
      if (!buckets.has(key)) buckets.set(key, []);
      buckets.get(key).push(channel);
    }
    const orderedKeys = [
      ...categoryOrder.filter((k) => buckets.has(k)),
      ...Array.from(buckets.keys()).filter((k) => !categoryOrder.includes(k)),
    ];
    return orderedKeys.map((key) => ({
      key,
      label: categoryLabels[key] || (isIndo ? "Metode Lainnya" : "Other Methods"),
      channels: buckets.get(key) || [],
    }));
  }, [form?.ipaymuPaymentChannels, isIndo]);

  // Early returns (MUST come AFTER all hooks are called)
  if (status?.loading) {
    return (
      <main className="co26-page">
        <div className="co26-skeleton">
          <i />
          <i />
          <i />
          <i />
        </div>
      </main>
    );
  }

  if (status?.redirectUrl) {
    return (
      <CheckoutPaymentRedirectScreen
        redirectUrl={status.redirectUrl}
        orderInfo={status.createdOrder}
        grandTotal={grandTotal}
        formatMoney={formatMoney}
        isIndo={isIndo}
        duitkuMethod={form?.duitkuPaymentMethod}
        duitkuMethods={form?.duitkuPaymentMethods}
        paymentProvider={
          status.createdOrder?.provider ||
          (form?.paymentOptionId === "ipaymu" ? "IPAYMU" : "DUITKU")
        }
        ipaymuChannel={form?.ipaymuPaymentChannel}
        ipaymuChannels={form?.ipaymuPaymentChannels}
      />
    );
  }

  if (!status?.hasItems && !status?.submitting && !status?.redirectUrl) {
    return (
      <main className="co26-page">
        <div className="co26-empty">
          <ShoppingBag className="text-slate-400 dark:text-slate-500 mb-2" size={48} />
          <h1 className="text-xl font-black text-slate-900 dark:text-slate-100">{T.emptyTitle}</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">{T.emptyDesc}</p>
          <Link to="/cart" className="co26-btn-secondary mt-4 inline-flex items-center gap-2">
            <ArrowLeft size={16} />
            <span>{T.backToCart}</span>
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="co26-shopee-page">
      {/* Instant Processing Overlay during order creation */}
      {status?.submitting && (
        <div
          role="status"
          aria-live="polite"
          className="co26-processing-overlay"
        >
          <div className="co26-processing-card">
            {/* Spinning Brand Badge */}
            <div className="co26-processing-spinner-box">
              <div className="co26-processing-spinner" />
              <LockKeyhole className="co26-processing-icon" />
            </div>

            <h2 className="text-xl font-black text-slate-900 dark:text-white tracking-tight mb-2">
              {isIndo ? "Menyiapkan Pesanan Anda..." : "Preparing Your Order..."}
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mb-5 leading-relaxed">
              {form?.paymentOptionId === "ipaymu"
                ? isIndo
                  ? "Sistem sedang menghubungkan ke gateway pembayaran resmi iPaymu..."
                  : "Securely connecting you to the official iPaymu payment gateway..."
                : form?.paymentOptionId === "duitku"
                  ? isIndo
                    ? "Sistem sedang menghubungkan ke gateway pembayaran resmi Duitku..."
                    : "Securely connecting you to the official Duitku payment gateway..."
                  : isIndo
                    ? "Sistem sedang menyiapkan pesanan dan instruksi pembayaran Anda..."
                    : "Securely preparing your order and payment instructions..."}
            </p>

            {/* Security Badge */}
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-50 dark:bg-slate-800/80 border border-emerald-200 dark:border-slate-700/60 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>
                {isIndo
                  ? "Enkripsi SSL 256-Bit • Transaksi Aman"
                  : "256-Bit SSL Encryption • Secure Checkout"}
              </span>
            </div>
          </div>
        </div>
      )}
      {/* Top Header */}
      <header className="co26-shopee-top-header">
        <button
          type="button"
          onClick={onBackToCart}
          className="co26-shopee-back-btn"
          title={T.backToCart}
          aria-label={T.backToCart}
        >
          <ArrowLeft size={20} />
        </button>
        <h1 className="co26-shopee-header-title">{T.checkoutTitle}</h1>
      </header>

      <div className="co26-shopee-shell">
        {/* Error / Warning Alert */}
        {(status?.error || viewModel?.previewError) && (
          <div className="co26-shopee-alert" role="alert">
            <AlertTriangle className="text-[#fe6f05] shrink-0" size={18} />
            <div className="text-xs sm:text-sm">
              <strong className="block font-bold">{T.attention}</strong>
              <p>{status?.error || viewModel?.previewError}</p>
            </div>
          </div>
        )}

        {/* Realtime Stock / Variant Issue Recovery Panel */}
        {safeInvalidItems.length > 0 && (
          <section
            data-checkout-invalid-summary="true"
            className="mb-3.5 rounded-2xl border border-amber-300 dark:border-amber-500/40 bg-amber-50/90 dark:bg-amber-950/30 p-3.5 sm:p-4"
            role="alert"
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-[#fe6f05] shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0">
                <h2 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-amber-200">
                  {isIndo
                    ? `${safeInvalidItems.length} Produk Perlu Disesuaikan Sebelum Memesan`
                    : `${safeInvalidItems.length} Item(s) Need Attention Before Checkout`}
                </h2>
                <p className="text-[11px] sm:text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                  {isIndo
                    ? "Stok atau status produk baru saja diperbarui di database. Sesuaikan jumlah atau hapus item bermasalah di bawah ini."
                    : "Product stock or availability changed in real time. Adjust quantity or remove affected items below."}
                </p>

                <div className="mt-2.5 space-y-2">
                  {safeInvalidItems.map((inv) => {
                    const invCode = String(inv?.code || inv?.reason || "").toUpperCase();
                    const availableStock = Number(inv?.available);
                    const matchedCartItem =
                      (Array.isArray(viewModel?.cartItems) ? viewModel.cartItems : []).find(
                        (ci) =>
                          (inv?.cartItemId && Number(ci?.cartItemId) === Number(inv.cartItemId)) ||
                          (Number(ci?.productId) === Number(inv?.productId) &&
                            String(ci?.variantKey || "") === String(inv?.variantKey || ""))
                      ) || {
                        productId: inv?.productId,
                        cartItemId: inv?.cartItemId,
                        lineId: inv?.lineId,
                        variantKey: inv?.variantKey,
                        name: inv?.productName,
                      };
                    const canReduceToStock =
                      invCode === "PRODUCT_STOCK_REDUCED" &&
                      Number.isFinite(availableStock) &&
                      availableStock > 0;
                    const canReselect = [
                      "PRODUCT_VARIANT_REQUIRED",
                      "PRODUCT_VARIANT_MISSING",
                      "VARIANT_NOT_AVAILABLE",
                    ].includes(invCode);

                    return (
                      <div
                        key={inv?.lineId || `${inv?.productId}-${invCode}`}
                        data-checkout-invalid-item="true"
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-amber-200 dark:border-amber-500/30 bg-white dark:bg-slate-900/80 p-2.5"
                      >
                        <div className="min-w-0">
                          <strong className="text-xs font-bold text-slate-900 dark:text-slate-100 block truncate">
                            {inv?.productName || `Produk #${inv?.productId}`}
                          </strong>
                          <span className="text-[11px] text-amber-700 dark:text-amber-300 block mt-0.5">
                            {inv?.message}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                          {canReduceToStock && (onSetItemQty || onDecrease) && (
                            <button
                              type="button"
                              onClick={() => {
                                if (onSetItemQty) {
                                  onSetItemQty(matchedCartItem, availableStock);
                                } else {
                                  onDecrease?.(matchedCartItem);
                                }
                              }}
                              className="px-2.5 py-1 rounded-lg bg-[#034c85] text-white text-[11px] font-semibold hover:opacity-90 transition"
                            >
                              {isIndo
                                ? `Sesuaikan ke ${availableStock}`
                                : `Set Qty to ${availableStock}`}
                            </button>
                          )}
                          {canReselect && onReselectVariant && (
                            <button
                              type="button"
                              onClick={() => onReselectVariant(matchedCartItem, inv)}
                              className="px-2.5 py-1 rounded-lg bg-[#fe6f05] text-white text-[11px] font-semibold hover:opacity-90 transition"
                            >
                              {isIndo ? "Pilih Ulang Varian" : "Reselect Variant"}
                            </button>
                          )}
                          {onRemove && (
                            <button
                              type="button"
                              onClick={() => onRemove(matchedCartItem)}
                              className="px-2.5 py-1 rounded-lg border border-rose-300 dark:border-rose-500/40 text-rose-600 dark:text-rose-300 text-[11px] font-semibold hover:bg-rose-50 dark:hover:bg-rose-950/40 transition"
                            >
                              {isIndo ? "Hapus Item" : "Remove"}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>
        )}

        {/* 1. Delivery Address Card (Shopee Style - Images 1, 3, 4, 5) */}
        <section
          className="co26-shopee-address-box cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/90 transition"
          onClick={() => setIsAddressModalOpen(true)}
          onKeyDown={(e) => handleActivateKey(e, () => setIsAddressModalOpen(true))}
          role="button"
          tabIndex={0}
        >
          <div className="co26-shopee-address-border-stripe" />
          <div className="co26-shopee-address-inner">
            <div className="flex items-start gap-3">
              <MapPin className="co26-shopee-address-icon text-[#fe6f05] shrink-0 mt-0.5" size={20} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <h2 className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wide">
                    {T.deliveryAddress}
                  </h2>
                  {viewModel?.needsShippingAddress === false && (
                    <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30">
                      {isIndo ? "⚡ Non-Fisik · Alamat Opsional" : "⚡ Digital/Service · Address Optional"}
                    </span>
                  )}
                </div>

                {activeAddress ? (
                  <div className="mt-1">
                    <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 flex-wrap">
                      <span>
                        {activeAddress.fullName ||
                          `${form?.firstName || ""} ${form?.lastName || ""}`.trim() ||
                          "Penerima"}
                      </span>
                      {(activeAddress.phoneNumber || form?.phone) && (
                        <span className="text-slate-500 dark:text-slate-400 font-normal">
                          ({activeAddress.phoneNumber || form?.phone})
                        </span>
                      )}
                      {activeAddress.isPrimary && (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[#fe6f05]/15 text-[#fe6f05] border border-[#fe6f05]/30">
                          {isIndo ? "Utama" : "Primary"}
                        </span>
                      )}
                      {activeAddress.markAs && (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                          {activeAddress.markAs === "OFFICE"
                            ? isIndo
                              ? "Kantor"
                              : "Office"
                            : isIndo
                              ? "Rumah"
                              : "Home"}
                        </span>
                      )}
                    </div>
                    <p className="co26-shopee-address-desc text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-0.5 line-clamp-2">
                      {formattedAddressText}
                    </p>
                  </div>
                ) : viewModel?.needsShippingAddress === false ? (
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium mt-1">
                    {isIndo
                      ? "Pesanan Anda berisi produk non-fisik (Digital/Layanan). Anda dapat melanjutkan checkout tanpa memilih alamat fisik."
                      : "Your order contains non-physical products (Digital/Service). Physical delivery address is optional."}
                  </p>
                ) : (
                  <p className="text-xs sm:text-sm text-[#fe6f05] font-semibold mt-1">
                    {T.noAddressChosen}
                  </p>
                )}
              </div>
              <ChevronRight className="w-5 h-5 text-slate-400 shrink-0 self-center" />
            </div>
          </div>
        </section>

        {/* 2. Store Group Cards (Shopee Style - Images 1 & 4) */}
        <div className="space-y-3.5 mt-3.5">
          {safeGroups.map((group) => {
            if (!group) return null;
            const storeKey = String(group.storeId || "");
            const appliedVoucher =
              safeAppliedStoreCoupons[storeKey] ||
              (group.key && safeAppliedStoreCoupons[group.key]) ||
              (group.storeSlug && safeAppliedStoreCoupons[`slug:${group.storeSlug}`]) ||
              (group.storeId && safeAppliedStoreCoupons[`id:${group.storeId}`]) ||
              null;

            const groupItems = Array.isArray(group.items) ? group.items : [];
            const groupSubtotal = groupItems.reduce(
              (acc, it) => acc + (Number(it?.unitPrice) || 0) * (Number(it?.quantity) || 1),
              0
            );

            // Compute dynamic store saving
            let storeDiscountAmount = appliedVoucher?.discountAmount || 0;
            if (appliedVoucher) {
              const discountType = String(appliedVoucher.discountType || "").toLowerCase();
              const val = Number(appliedVoucher.discountValue ?? appliedVoucher.amount ?? 0);
              if (discountType === "percent" || discountType === "percentage") {
                storeDiscountAmount = Math.round((groupSubtotal * val) / 100);
                const maxDiscount = Number(appliedVoucher.maxDiscount);
                if (Number.isFinite(maxDiscount) && maxDiscount > 0) {
                  storeDiscountAmount = Math.min(storeDiscountAmount, maxDiscount);
                }
              } else {
                storeDiscountAmount = Number(
                  appliedVoucher.discountAmount ??
                    appliedVoucher.discountValue ??
                    appliedVoucher.amount ??
                    0
                );
              }
              storeDiscountAmount = Math.min(groupSubtotal, Math.max(0, storeDiscountAmount));
            }

            const currentSellerNote = safeSellerNotes[storeKey] || "";
            const currentShippingSelection =
              selectedStoreShipping?.[storeKey] ||
              group.defaultShippingOption || {
                courierCode: group.courierCode || "JNE",
                courierName: group.courierCode ? `${group.courierCode} Express` : "JNE Express",
                serviceCode: group.courierService || "REG",
                serviceName: group.courierService ? `Reguler (${group.courierService})` : "Reguler (REG)",
                shippingFee: Number(group.shipping ?? 10000),
                estimate: "2 - 3 Hari",
                estimateEn: "2 - 3 Business Days",
              };
            const packageWeight = Number(group.totalPackageWeightKg || currentShippingSelection?.totalWeight || 1);
            const totalWeightGrams = Number(group.totalPackageWeightGrams || (packageWeight * 1000));
            const groupShippingFee = Number(
              currentShippingSelection?.shippingFee ?? group.shipping ?? 10000
            );

            return (
              <article key={storeKey} className="co26-shopee-store-card">
                {/* Store Header */}
                <div className="co26-shopee-store-header">
                  <span className="co26-shopee-store-badge">
                    {isIndo ? "TOKO" : "STORE"}
                  </span>
                  <Link
                    to={group.storeSlug ? `/store/${group.storeSlug}` : "#"}
                    className="co26-shopee-store-name hover:text-[#fe6f05] transition"
                  >
                    <span>{group.storeName || "Store"}</span>
                    <ChevronRight size={14} className="text-slate-400 shrink-0" />
                  </Link>
                </div>

                {/* Products List in this Store */}
                <div className="co26-shopee-product-list">
                  {groupItems.map((item) => {
                    const resolvedImg = resolveProductImageUrl(item?.image) || item?.image || "";
                    return (
                    <div key={item?.lineId || item?.cartItemId || item?.productId || Math.random()} className="co26-shopee-product-item">
                      <div className="co26-shopee-product-thumb">
                        {resolvedImg ? (
                          <img
                            src={resolvedImg}
                            alt={item.name || "Product"}
                            className="w-full h-full object-contain"
                            onError={(e) => {
                              e.currentTarget.onerror = null;
                              e.currentTarget.src = FALLBACK_PRODUCT_IMAGE;
                            }}
                          />
                        ) : (
                          <ShoppingBag className="w-6 h-6 text-slate-500 m-auto" />
                        )}
                      </div>

                      <div className="co26-shopee-product-info">
                        <h3 className="co26-shopee-product-title">{item?.name || "Product"}</h3>

                        {/* Product Type Badge */}
                        <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                          {item?.productType === "service" ? (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30">
                              <Briefcase size={10} />
                              <span>{isIndo ? "Layanan / Jasa" : "Service"}</span>
                              {item.serviceDeliveryType && (
                                <span className="opacity-75 font-normal">
                                  ({item.serviceDeliveryType === "onsite" ? "On-Site" : "Online"})
                                </span>
                              )}
                            </span>
                          ) : item?.productType === "digital" ? (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-cyan-50 dark:bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-500/30">
                              <Download size={10} />
                              <span>{isIndo ? "Produk Digital" : "Digital"}</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                              <Package size={10} />
                              <span>{isIndo ? "Fisik" : "Physical"}</span>
                            </span>
                          )}
                        </div>

                        {Array.isArray(item?.variantSelections) && item.variantSelections.length > 0 && (
                          <div className="co26-shopee-variant-pill">
                            {item.variantSelections
                              .map((s) =>
                                s && typeof s === "object"
                                  ? `${s.name || s.attributeName || "Opsi"}: ${s.value ?? s.valueName ?? ""}`
                                  : String(s || "")
                              )
                              .filter(Boolean)
                              .join(", ")}
                          </div>
                        )}

                        <div className="co26-shopee-product-price-row">
                          <span className="co26-shopee-product-price">
                            {formatMoney(item?.unitPrice || 0)}
                          </span>
                          <span className="co26-shopee-product-qty">x{item?.quantity || 1}</span>
                        </div>
                      </div>
                    </div>
                  );
                  })}
                </div>

                {/* Voucher Toko Row */}
                <div
                  className="co26-shopee-row-interactive"
                  onClick={() => setVoucherModalStore(group)}
                  onKeyDown={(e) => handleActivateKey(e, () => setVoucherModalStore(group))}
                  role="button"
                  tabIndex={0}
                >
                  <div className="flex items-center gap-2">
                    <Ticket className="w-4 h-4 text-[#fe6f05]" />
                    <span className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-200">
                      {T.storeVoucher}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 ml-auto text-xs text-slate-500 dark:text-slate-400">
                    {appliedVoucher ? (
                      <div className="flex items-center gap-1.5">
                        <span className="co26-shopee-voucher-badge">
                          {appliedVoucher.code}
                        </span>
                        <span className="text-[#fe6f05] font-bold">
                          -{formatMoney(storeDiscountAmount)}
                        </span>
                        <ChevronRight size={14} className="text-slate-400" />
                      </div>
                    ) : (
                      <div className="flex items-center gap-1">
                        <span>{T.useVoucher}</span>
                        <ChevronRight size={14} className="text-slate-400" />
                      </div>
                    )}
                  </div>
                </div>

                {/* Pesan untuk Penjual (Note to Seller) */}
                <div className="co26-shopee-row-note">
                  <div className="flex items-center gap-2 shrink-0">
                    <MessageSquare className="w-4 h-4 text-slate-400" />
                    <span className="text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300">
                      {T.messageForSeller}
                    </span>
                  </div>
                  <input
                    type="text"
                    className="co26-shopee-note-input"
                    placeholder={T.messagePlaceholder}
                    value={currentSellerNote}
                    onChange={(e) => onSellerNoteChange?.(storeKey, e.target.value)}
                  />
                </div>

                {/* Opsi Pengiriman Adaptif per Toko */}
                {group.isStoreDigital ? (
                  <div className="co26-shopee-shipping-section">
                    <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-700/50">
                      <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                        {isIndo ? "Akses Produk Digital" : "Digital Asset Delivery"}
                      </span>
                      <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                        {isIndo ? "⚡ Akses Instan" : "⚡ Instant"}
                      </span>
                    </div>

                    <div className="co26-shopee-shipping-box">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <Download className="w-4 h-4 text-cyan-600 dark:text-cyan-400 shrink-0 mt-0.5" />
                          <div className="min-w-0">
                            <strong className="text-xs sm:text-sm text-cyan-700 dark:text-cyan-300 font-bold block">
                              {isIndo ? "Akses Berkas Digital Langsung" : "Direct Digital Access"}
                            </strong>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                              {isIndo
                                ? "Tautan download dan kunci lisensi tersedia otomatis setelah pembayaran lunas."
                                : "Download link and access instructions will be available immediately after payment."}
                            </p>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <span className="text-xs sm:text-sm font-bold text-emerald-600 dark:text-emerald-400 block">
                            {isIndo ? "Bebas Ongkir" : "Free"}
                          </span>
                          <span className="text-[10px] text-slate-500 dark:text-slate-400 block">
                            Rp 0
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : group.isStoreService ? (
                  <div className="co26-shopee-shipping-section">
                    <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-700/50">
                      <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                        {isIndo ? "Metode Pemenuhan Layanan" : "Service Fulfillment"}
                      </span>
                      <span className="text-xs font-bold text-amber-600 dark:text-amber-400">
                        {isIndo ? "🛠️ Tanpa Kurir Fisik" : "🛠️ No Courier Needed"}
                      </span>
                    </div>

                    <div className="co26-shopee-shipping-box">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <Briefcase className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                          <div className="min-w-0">
                            <strong className="text-xs sm:text-sm text-amber-700 dark:text-amber-300 font-bold block">
                              {isIndo ? "Koordinasi Langsung via WhatsApp Toko" : "Direct WhatsApp Coordination"}
                            </strong>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                              {isIndo
                                ? "Penyedia jasa akan mengonfirmasi jadwal & instruksi brief melalui chat setelah pembayaran lunas."
                                : "Service provider will coordinate schedule and brief instructions via chat after payment."}
                            </p>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <span className="text-xs sm:text-sm font-bold text-emerald-600 dark:text-emerald-400 block">
                            {isIndo ? "Bebas Ongkir" : "Free"}
                          </span>
                          <span className="text-[10px] text-slate-500 dark:text-slate-400 block">
                            Rp 0
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="co26-shopee-shipping-section">
                    <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-700/50">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                          {T.shippingOption}
                        </span>
                        {(group.hasDigitalItems || group.hasServiceItems) && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-500/30">
                            {isIndo ? "Khusus Barang Fisik" : "Physical Goods Only"}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => setShippingModalStore(group)}
                        className="text-xs font-bold text-[#fe6f05] hover:underline flex items-center gap-1 transition"
                      >
                        <span>{T.change}</span>
                        <ChevronRight size={14} />
                      </button>
                    </div>

                    <div
                      className="co26-shopee-shipping-box cursor-pointer hover:border-[#fe6f05]/50 transition"
                      onClick={() => setShippingModalStore(group)}
                      onKeyDown={(e) => handleActivateKey(e, () => setShippingModalStore(group))}
                      role="button"
                      tabIndex={0}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <Truck className="w-4 h-4 text-[#fe6f05] shrink-0 mt-0.5" />
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#034c85]/10 dark:bg-[#034c85]/40 text-[#034c85] dark:text-blue-200 border border-[#034c85]/30 dark:border-[#034c85]">
                                {currentShippingSelection?.courierName || currentShippingSelection?.courierCode || "JNE"}
                              </span>
                              <strong className="text-xs sm:text-sm text-slate-900 dark:text-slate-100 font-bold truncate">
                                {currentShippingSelection?.serviceName || currentShippingSelection?.serviceCode || "Reguler (REG)"}
                              </strong>
                            </div>
                            <div className="flex items-center gap-2 mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 flex-wrap">
                              <span>
                                {isIndo
                                  ? (currentShippingSelection?.estimate ? `Estimasi: ${currentShippingSelection.estimate}` : T.shippingEstimate)
                                  : (currentShippingSelection?.estimateEn ? `Est: ${currentShippingSelection.estimateEn}` : T.shippingEstimate)}
                              </span>
                              <span>•</span>
                              <span className="text-slate-700 dark:text-slate-300 font-medium">
                                ⚖ {packageWeight} kg
                              </span>
                            </div>
                            {(group.hasDigitalItems || group.hasServiceItems) && (
                              <p className="text-[10px] text-blue-700 dark:text-blue-300/80 mt-1">
                                {isIndo
                                  ? "📦 Berat paket dihitung hanya dari produk fisik toko ini. Produk digital & jasa bebas ongkir."
                                  : "📦 Package weight only calculates physical products. Digital & services are freight-free."}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 block">
                            {groupShippingFee > 0 ? formatMoney(groupShippingFee) : T.freeShipping}
                          </span>
                          <span className="text-[10px] text-slate-500 dark:text-slate-400 block">
                            {T.shippingAuto}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Store Subtotal Footer */}
                <div className="co26-shopee-store-footer">
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    {(() => {
                      const groupTotalQty = groupItems.reduce(
                        (acc, it) => acc + Math.max(1, Number(it?.quantity || 1)),
                        0
                      );
                      return typeof T?.totalProductCount === "function"
                        ? T.totalProductCount(groupTotalQty)
                        : `Total ${groupTotalQty} Produk:`;
                    })()}
                  </span>
                  <strong className="text-sm font-bold text-[#fe6f05]">
                    {formatMoney(Math.max(0, groupSubtotal + groupShippingFee - storeDiscountAmount))}
                  </strong>
                </div>
              </article>
            );
          })}
        </div>

        {/* 3. Global Platform Voucher Row (Shopee Style - Images 3 & 5) */}
        <section
          className="co26-shopee-platform-voucher cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/90 transition mt-3.5"
          onClick={() => setIsPlatformVoucherModalOpen(true)}
          onKeyDown={(e) => handleActivateKey(e, () => setIsPlatformVoucherModalOpen(true))}
          role="button"
          tabIndex={0}
        >
          <div className="flex items-center gap-2">
            <Ticket className="w-4 h-4 text-[#fe6f05]" />
            <span className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-200">
              {T.platformVoucher}
            </span>
          </div>

          <div className="flex items-center gap-1.5 ml-auto text-xs text-slate-500 dark:text-slate-400">
            {appliedPlatformCoupon ? (
              <div className="flex items-center gap-2">
                <span className="co26-shopee-voucher-badge">
                  {appliedPlatformCoupon.code}
                </span>
                <span className="text-[#fe6f05] font-bold">
                  -{formatMoney(platformDiscount)}
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onRemovePlatformCoupon?.();
                  }}
                  className="co26-shopee-remove-icon-btn"
                  aria-label="Remove platform voucher"
                >
                  <X size={14} />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-1">
                <span>{T.usePlatformVoucher}</span>
                <ChevronRight size={14} className="text-slate-400" />
              </div>
            )}
          </div>
        </section>

        {/* 4. Payment Method Section (Shopee Style - Images 3 & 5) */}
        <section id="checkout-payment-section" className="co26-shopee-card mt-3.5">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-700/50">
            <div className="flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-[#fe6f05]" />
              <h2 className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-200">
                {T.paymentMethod}
              </h2>
            </div>
            {((!form?.duitkuPaymentMethod && form?.paymentOptionId === "duitku") ||
              (!form?.ipaymuPaymentChannel &&
                form?.paymentOptionId === "ipaymu" &&
                form?.ipaymuCheckoutMode !== "hosted_redirect") ||
              (!form?.directChannelId && form?.paymentOptionId === "platform_direct")) && (
              <span className="text-[11px] font-semibold text-[#fe6f05] bg-[#fe6f05]/10 border border-[#fe6f05]/30 px-2.5 py-0.5 rounded-full">
                {isIndo ? "Pilih saluran pembayaran" : "Choose channel"}
              </span>
            )}
          </div>

          <div className="space-y-2 mt-3">
            {form?.paymentOptions?.map((opt) => {
              const isSelected = form?.paymentOptionId === opt.id;
              const optionTitle =
                opt.id === "platform_direct"
                  ? isIndo
                    ? "Pembayaran Langsung Platform (QRIS Dinamis, Bank & E-Wallet)"
                    : "Platform Direct Pay (Dynamic QRIS, Bank & E-Wallet)"
                  : opt.id === "duitku"
                    ? "Duitku POP (Instant VA, E-Wallet, QRIS)"
                    : opt.id === "ipaymu"
                      ? "iPaymu (Instant VA, QRIS, E-Wallet, Minimarket)"
                      : opt.title;
              return (
                <div key={opt.id} className="space-y-2">
                  <div
                    className={`co26-shopee-payment-option ${isSelected ? "is-selected" : ""}`}
                    onClick={() => form?.setPaymentOptionId?.(opt.id)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        form?.setPaymentOptionId?.(opt.id);
                      }
                    }}
                    role="radio"
                    aria-checked={isSelected}
                    tabIndex={0}
                  >
                    <div className="flex items-center gap-3 w-full">
                      <span className={`co26-radio-dot ${isSelected ? "is-checked" : ""}`}>
                        {isSelected && <span className="co26-radio-inner" />}
                      </span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <strong className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 block">
                            {optionTitle}
                          </strong>
                          {opt.id === "platform_direct" && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30">
                              {isIndo ? "0% Biaya Admin" : "0% Fee"}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Exclusive Accordion: Platform Direct Pay Channels */}
                  {isSelected && opt.id === "platform_direct" && Array.isArray(form?.directPayChannels) && (
                    <div
                      className={`co26-shopee-channel-box p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border transition-all duration-200 ${
                        !form?.directChannelId &&
                        status?.error &&
                        (status.error.includes("saluran pembayaran") || status.error.includes("payment channel"))
                          ? "border-[#fe6f05] ring-2 ring-[#fe6f05]/40"
                          : "border-slate-200 dark:border-slate-700/60"
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2.5 gap-2">
                        <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
                          {T.chooseChannel}:
                        </p>
                        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          {form?.directChannelId
                            ? form.directPayChannels.find((ch) => ch.id === form.directChannelId)?.label || ""
                            : (isIndo ? "Belum ada yang dipilih" : "None selected")}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {form.directPayChannels.map((channel) => {
                          const isChannelSelected = form?.directChannelId === channel.id;
                          const codeUpper = String(channel.code || channel.type || "PAY").toUpperCase();
                          const mark = codeUpper.slice(0, 4);
                          const tone =
                            channel.type === "QRIS"
                              ? "qris"
                              : codeUpper.includes("BCA")
                                ? "bca"
                                : codeUpper.includes("BNI")
                                  ? "bni"
                                  : codeUpper.includes("BRI")
                                    ? "bri"
                                    : codeUpper.includes("MANDIRI") || codeUpper.includes("MDR")
                                      ? "mandiri"
                                      : codeUpper.includes("BSI")
                                        ? "bsi"
                                        : codeUpper.includes("DANA")
                                          ? "dana"
                                          : codeUpper.includes("OVO")
                                            ? "ovo"
                                            : "default";

                          return (
                            <button
                              key={channel.id}
                              type="button"
                              aria-pressed={isChannelSelected}
                              onClick={() => form?.setDirectChannelId?.(channel.id)}
                              className={`co26-shopee-channel-btn ${isChannelSelected ? "is-selected" : ""}`}
                            >
                              <span className={`co26-duitku-tag tone-${tone}`}>
                                {mark}
                              </span>
                              <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                                {channel.label}
                              </span>
                              {isChannelSelected && (
                                <Check size={14} className="text-[#fe6f05] ml-auto shrink-0" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-2.5 flex items-start gap-1.5">
                        <Info size={13} className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                        <span>
                          {form?.directPayUniqueCodeEnabled
                            ? isIndo
                              ? "Nominal akan ditambah 3 digit kode unik otomatis agar pembayaran Anda terdeteksi & lunas otomatis tanpa biaya admin gateway."
                              : "A 3-digit unique code will be added to your total for automatic instant payment verification with zero gateway fee."
                            : isIndo
                              ? "Dana langsung masuk ke rekening/QRIS resmi platform tanpa potongan gateway."
                              : "Funds go directly to the official platform QRIS/account with zero gateway fees."}
                        </span>
                      </p>
                    </div>
                  )}

                  {/* Exclusive Accordion: Duitku POP Channels */}
                  {isSelected && opt.id === "duitku" && Array.isArray(form?.duitkuPaymentMethods) && (
                    <div
                      className={`co26-shopee-channel-box p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border transition-all duration-200 ${
                        !form?.duitkuPaymentMethod &&
                        status?.error &&
                        (status.error.includes("saluran pembayaran") || status.error.includes("payment channel"))
                          ? "border-[#fe6f05] ring-2 ring-[#fe6f05]/40"
                          : "border-slate-200 dark:border-slate-700/60"
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2.5">
                        <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
                          {T.chooseChannel}:
                        </p>
                        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          {form?.duitkuPaymentMethod
                            ? form.duitkuPaymentMethods.find((m) => m.code === form.duitkuPaymentMethod)?.label || ""
                            : (isIndo ? "Belum ada yang dipilih" : "None selected")}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {form.duitkuPaymentMethods.map((method) => {
                          const isMethodSelected = form?.duitkuPaymentMethod === method.code;
                          const brand = DUITKU_CHANNEL_BRANDS[method.code] || {
                            mark: method.code,
                            tone: "default",
                          };

                          return (
                            <button
                              key={method.code}
                              type="button"
                              aria-pressed={isMethodSelected}
                              onClick={() => form?.setDuitkuPaymentMethod?.(method.code)}
                              className={`co26-shopee-channel-btn ${isMethodSelected ? "is-selected" : ""}`}
                            >
                              <span className={`co26-duitku-tag tone-${brand.tone}`}>
                                {brand.mark}
                              </span>
                              <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                                {method.label}
                              </span>
                              {isMethodSelected && (
                                <Check size={14} className="text-[#fe6f05] ml-auto shrink-0" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Exclusive Accordion: iPaymu Payment Channels */}
                  {isSelected && opt.id === "ipaymu" && (
                    form?.ipaymuCheckoutMode === "hosted_redirect" ? (
                      <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700/60 text-xs text-slate-600 dark:text-slate-300 flex items-start gap-2">
                        <Info size={15} className="text-[#fe6f05] shrink-0 mt-0.5" />
                        <span>
                          {isIndo
                            ? "Anda akan diarahkan ke halaman pembayaran aman iPaymu untuk memilih Virtual Account, QRIS, E-Wallet, atau Minimarket."
                            : "You will be redirected to the official iPaymu payment page to select your Virtual Account, QRIS, E-Wallet, or Retail channel."}
                        </span>
                      </div>
                    ) : Array.isArray(form?.ipaymuPaymentChannels) ? (
                      <div
                        className={`co26-shopee-channel-box p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border transition-all duration-200 ${
                          !form?.ipaymuPaymentChannel &&
                          status?.error &&
                          (status.error.includes("saluran pembayaran") || status.error.includes("payment channel"))
                            ? "border-[#fe6f05] ring-2 ring-[#fe6f05]/40"
                            : "border-slate-200 dark:border-slate-700/60"
                        }`}
                      >
                        <div className="flex items-center justify-between mb-3 gap-2">
                          <div className="flex items-center gap-2">
                            <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
                              {T.chooseChannel}:
                            </p>
                            {form?.ipaymuChannelsLoading && (
                              <span className="inline-flex items-center gap-1 text-[10px] text-slate-400">
                                <Loader2 size={11} className="animate-spin" />
                                <span>{isIndo ? "Menyinkronkan..." : "Syncing..."}</span>
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] font-semibold text-[#034c85] dark:text-sky-300">
                            {form?.ipaymuPaymentChannel
                              ? form.ipaymuPaymentChannels.find((m) => m.code === form.ipaymuPaymentChannel)?.label || ""
                              : (isIndo ? "Belum ada yang dipilih" : "None selected")}
                          </span>
                        </div>
                        <div className="space-y-3">
                          {ipaymuChannelGroups.map((categoryGroup) => (
                            <div key={categoryGroup.key}>
                              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                                {categoryGroup.label}
                              </div>
                              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                                {categoryGroup.channels.map((channel) => {
                                  const isChannelSelected = form?.ipaymuPaymentChannel === channel.code;
                                  const mark = channel.mark || String(channel.paymentChannel || "").toUpperCase().slice(0, 4);
                                  const tone = channel.tone || "default";

                                  return (
                                    <button
                                      key={channel.code}
                                      type="button"
                                      aria-pressed={isChannelSelected}
                                      onClick={() => form?.setIpaymuPaymentChannel?.(channel.code)}
                                      className={`co26-shopee-channel-btn ${isChannelSelected ? "is-selected" : ""}`}
                                    >
                                      {channel.logo ? (
                                        <span className="co26-payment-logo-chip">
                                          <img
                                            src={channel.logo}
                                            alt={channel.label}
                                            className="max-w-full max-h-full object-contain"
                                            loading="lazy"
                                            onError={(e) => {
                                              e.currentTarget.style.display = "none";
                                            }}
                                          />
                                        </span>
                                      ) : (
                                        <span className={`co26-duitku-tag tone-${tone}`}>
                                          {mark}
                                        </span>
                                      )}
                                      <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                                        {channel.label}
                                      </span>
                                      {isChannelSelected && (
                                        <Check size={14} className="text-[#fe6f05] ml-auto shrink-0" />
                                      )}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          ))}
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-3 flex items-start gap-1.5">
                          <Info size={13} className="text-[#034c85] dark:text-sky-400 shrink-0 mt-0.5" />
                          <span>
                            {(() => {
                              const selectedCh = form?.ipaymuPaymentChannels?.find(
                                (m) => m.code === form?.ipaymuPaymentChannel
                              );
                              const isDirectChannel =
                                !selectedCh ||
                                ["va", "banktransfer", "qris", "cstore"].includes(
                                  String(selectedCh.paymentMethod || "").toLowerCase()
                                );
                              if (isDirectChannel) {
                                return isIndo
                                  ? "Nomor Virtual Account, QRIS Dinamis, atau Kode Bayar Minimarket akan langsung terbit di halaman pembayaran tanpa perlu memilih ulang bank."
                                  : "Your Virtual Account number, Dynamic QRIS, or Retail payment code will be issued immediately on the payment page without re-selecting your bank.";
                              }
                              return isIndo
                                ? "Setelah klik Buat Pesanan, Anda akan diarahkan ke halaman otorisasi resmi iPaymu sesuai saluran yang Anda pilih."
                                : "After clicking Place Order, you will be redirected to the official iPaymu authorization screen for your chosen channel.";
                            })()}
                          </span>
                        </p>
                      </div>
                    ) : null
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* 5. Rincian Pembayaran (Payment Details Summary - Images 3 & 5) */}
        <section className="co26-shopee-card mt-3.5 mb-24">
          <h2 className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-200 pb-2.5 border-b border-slate-200 dark:border-slate-700/50">
            {T.orderSummary}
          </h2>

          <div className="space-y-2 mt-3 text-xs sm:text-sm">
            <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
              <span>{T.orderSubtotal}</span>
              <span className="font-semibold text-slate-900 dark:text-slate-100">{formatMoney(subtotal)}</span>
            </div>

            <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
              <span>{T.shippingSubtotal}</span>
              <span className="font-semibold text-slate-900 dark:text-slate-100">{formatMoney(shipping)}</span>
            </div>

            {totalStoreDiscount > 0 && (
              <div className="flex items-center justify-between text-[#fe6f05]">
                <span>{T.storeDiscount}</span>
                <span className="font-bold">-{formatMoney(totalStoreDiscount)}</span>
              </div>
            )}

            {platformDiscount > 0 && (
              <div className="flex items-center justify-between text-[#fe6f05]">
                <span>{T.platformDiscount}</span>
                <span className="font-bold">-{formatMoney(platformDiscount)}</span>
              </div>
            )}

            <div className="h-[1px] bg-slate-200 dark:bg-slate-700/50 my-2" />

            <div className="flex items-center justify-between text-slate-900 dark:text-slate-100 font-bold text-sm sm:text-base">
              <span>{T.totalPayment}</span>
              <span className="text-[#fe6f05] font-black">{formatMoney(grandTotal)}</span>
            </div>
          </div>
        </section>
      </div>

      {/* 6. Sticky Checkout Bottom Bar (Shopee Style - Images 1, 3, 4, 5) */}
      <div className="co26-shopee-bottom-bar">
        <div className="co26-shopee-bottom-bar-inner">
          <div className="co26-shopee-bottom-total-box">
            <div className="flex items-baseline gap-1.5">
              <span className="text-xs text-slate-600 dark:text-slate-300 font-semibold">Total:</span>
              <strong className="text-base sm:text-lg font-black text-[#fe6f05]">
                {formatMoney(grandTotal)}
              </strong>
            </div>
            {totalDiscount > 0 && (
              <span className="co26-shopee-bottom-savings text-[11px] text-slate-500 dark:text-slate-400">
                {T.savedHint} {formatMoney(totalDiscount)}
              </span>
            )}
          </div>

          <div className="flex flex-col items-end">
            <button
              type="button"
              className="co26-shopee-btn-submit"
              onClick={onSubmit}
              disabled={busy || status?.submitDisabled}
              title={
                status?.submitMessage ||
                (status?.submitDisabled
                  ? isIndo
                    ? "Lengkapi saluran pembayaran dan alamat pengiriman untuk memesan"
                    : "Complete payment channel and delivery address to place order"
                  : "")
              }
            >
              {busy ? (
                <div className="flex items-center gap-2">
                  <Loader2 className="animate-spin" size={16} />
                  <span>{T.placingOrder}</span>
                </div>
              ) : (
                <span>{T.placeOrder}</span>
              )}
            </button>
            {status?.submitDisabled && status?.submitMessage && !busy && (
              <button
                type="button"
                onClick={handleGuideMissingStep}
                className="text-[11px] text-amber-500 dark:text-amber-400 hover:text-[#fe6f05] underline decoration-dotted underline-offset-2 font-medium mt-1 max-w-[240px] text-right line-clamp-1 cursor-pointer bg-transparent border-0 p-0"
              >
                {status.submitMessage} ↓
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Address Selection Modal ("Pilih Alamat" - Image 2) */}
      <CheckoutAddressModal
        isOpen={isAddressModalOpen}
        onClose={() => setIsAddressModalOpen(false)}
        addresses={safeSavedAddresses}
        selectedAddressId={selectedAddressId}
        onSelectAddress={onSelectAddress}
        onSaveNewAddress={onSaveNewAddress}
        onUpdateAddress={onUpdateAddress}
        isIndo={isIndo}
      />

      {/* Store Voucher Modal */}
      {voucherModalStore && (
        <StoreCartVoucherModal
          isOpen={Boolean(voucherModalStore)}
          onClose={() => setVoucherModalStore(null)}
          store={voucherModalStore}
          storeSubtotal={(Array.isArray(voucherModalStore?.items) ? voucherModalStore.items : []).reduce(
            (acc, it) => acc + (Number(it?.unitPrice) || 0) * (Number(it?.quantity) || 1),
            0
          )}
          appliedCoupon={
            (voucherModalStore?.key && safeAppliedStoreCoupons[voucherModalStore.key]) ||
            safeAppliedStoreCoupons[String(voucherModalStore?.storeId || "")] ||
            (voucherModalStore?.storeSlug &&
              safeAppliedStoreCoupons[`slug:${voucherModalStore.storeSlug}`]) ||
            (voucherModalStore?.storeId &&
              safeAppliedStoreCoupons[`id:${voucherModalStore.storeId}`]) ||
            null
          }
          onApplyCoupon={(couponData) => {
            onApplyStoreCoupon?.(voucherModalStore, couponData);
            setVoucherModalStore(null);
          }}
          onRemoveCoupon={() => {
            onRemoveStoreCoupon?.(voucherModalStore);
            setVoucherModalStore(null);
          }}
          isIndo={isIndo}
          formatMoney={formatMoney}
        />
      )}

      {/* Platform Voucher Modal */}
      <StoreCartPlatformVoucherModal
        isOpen={isPlatformVoucherModalOpen}
        onClose={() => setIsPlatformVoucherModalOpen(false)}
        cartSubtotal={netSubtotalAfterStoreCoupons}
        appliedCoupon={appliedPlatformCoupon}
        onApplyCoupon={(couponData) => {
          onApplyPlatformCoupon?.(couponData);
          setIsPlatformVoucherModalOpen(false);
        }}
        onRemoveCoupon={() => {
          onRemovePlatformCoupon?.();
          setIsPlatformVoucherModalOpen(false);
        }}
        isIndo={isIndo}
        formatMoney={formatMoney}
      />

      {/* Shipping Option Modal */}
      {shippingModalStore && (
        <CheckoutShippingModal
          isOpen={Boolean(shippingModalStore)}
          onClose={() => setShippingModalStore(null)}
          store={shippingModalStore}
          destination={{
            city: activeAddress?.city || form?.shipping?.city,
            province: activeAddress?.province || form?.shipping?.province,
            district: activeAddress?.district || form?.shipping?.district,
            lat: activeAddress?.lat ?? activeAddress?.latitude ?? form?.shipping?.lat ?? form?.shipping?.latitude,
            lng: activeAddress?.lng ?? activeAddress?.longitude ?? form?.shipping?.lng ?? form?.shipping?.longitude,
          }}
          selectedShippingOption={
            selectedStoreShipping?.[String(shippingModalStore?.storeId)] ||
            shippingModalStore?.defaultShippingOption
          }
          availableShippingRates={shippingModalStore?.availableShippingRates}
          packageWeightKg={shippingModalStore?.totalPackageWeightKg}
          totalWeightGrams={shippingModalStore?.totalPackageWeightGrams}
          onSelectShipping={(chosen) => {
            onSelectStoreShipping?.(shippingModalStore?.storeId, chosen);
          }}
          isIndo={isIndo}
          formatMoney={formatMoney}
        />
      )}
    </main>
  );
}
