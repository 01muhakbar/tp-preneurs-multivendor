import React, { Component, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate, useOutletContext } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { WalletCards, CreditCard } from "lucide-react";
import toast from "react-hot-toast";
import { createOrderSchema } from "@ecommerce/schemas";
import { useAuth } from "../../auth/useAuth.js";
import { useCart } from "../../hooks/useCart.ts";
import { useCartStore } from "../../store/cart.store.ts";
import {
  createMultiStoreCheckoutOrder,
  fetchDirectPayChannels,
  fetchIpaymuPaymentChannels,
  previewCheckoutByStore,
} from "../../api/public/storeCheckout.ts";
import { quoteStoreCoupon } from "../../api/public/storeCoupons.ts";
import { getStoreCustomization } from "../../api/public/storeCustomizationPublic.ts";
import { getDefaultAddress, listAddresses, createAddress, updateAddress } from "../../api/userAddresses.ts";
import { formatCurrency } from "../../utils/format.js";
import {
  findInvalidVariantCheckoutItem,
  resolveVariantCheckoutMessage,
} from "../../utils/variantCheckoutErrors.js";
import { GENERIC_ERROR, ORDER_FAILED } from "../../constants/uiMessages.js";
import {
  getCityOptions,
  getDistrictOptions,
  getProvinceOptions,
} from "../../utils/idRegions.ts";
import {
  buildFullName,
  formatAddressSummary,
  resolveAddressEmailAddress,
  splitFullName,
  toUserAddressPayload,
} from "../../utils/userAddress.ts";
import { resolvePublicOrderReference } from "../../utils/publicOrderReference.js";
import { formatCompactOrderNumber } from "../account/accountOrderDetail2026Adapter.js";
import {
  buildLoginRedirectState,
  CHECKOUT_LOGIN_REQUIRED_NOTICE,
} from "../../auth/loginRedirectState.ts";
import Checkout2026View from "./checkout2026/Checkout2026View.jsx";
import { createCheckout2026ViewModel } from "./checkout2026/checkout2026Adapter.js";

// Warm the lazy account route while checkout is being created. This prevents React
// from retaining the checkout screen for a noticeable time after the URL changes.
const preloadAccountPaymentRoute = () =>
  Promise.all([
    import("../../layouts/AccountLayout.jsx"),
    import("../account/AccountOrderPaymentPage.jsx"),
  ]).catch(() => undefined);

const INPUT_CLASS =
  "mt-2 h-12 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm text-slate-900 shadow-[0_1px_1px_rgba(15,23,42,0.03)] focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-100";

const PAYMENT_OPTIONS = [
  {
    id: "platform_direct",
    title: "Pembayaran Langsung Platform (QRIS Dinamis, Bank & E-Wallet)",
    Icon: WalletCards,
  },
  {
    id: "duitku",
    title: "Duitku POP (Virtual Account, E-Wallet, Retail)",
    Icon: CreditCard,
  },
  {
    id: "ipaymu",
    title: "iPaymu (Virtual Account, QRIS, E-Wallet, Minimarket)",
    Icon: CreditCard,
  },
  {
    id: "qris",
    title: "Manual Transfer (QRIS by Store)",
    Icon: WalletCards,
  },
];

const FALLBACK_IPAYMU_CHANNELS = [
  { code: "qris:mpm", paymentMethod: "qris", paymentChannel: "mpm", label: "QRIS (Semua E-Wallet & M-Banking)", mark: "QRIS", tone: "qris", category: "QRIS" },
  { code: "va:bca", paymentMethod: "va", paymentChannel: "bca", label: "BCA VA", mark: "BCA", tone: "bca", category: "Virtual Account" },
  { code: "va:bni", paymentMethod: "va", paymentChannel: "bni", label: "BNI VA", mark: "BNI", tone: "bni", category: "Virtual Account" },
  { code: "va:bri", paymentMethod: "va", paymentChannel: "bri", label: "BRI VA", mark: "BRI", tone: "bri", category: "Virtual Account" },
  { code: "va:mandiri", paymentMethod: "va", paymentChannel: "mandiri", label: "Mandiri VA", mark: "MDR", tone: "mandiri", category: "Virtual Account" },
  { code: "va:bsi", paymentMethod: "va", paymentChannel: "bsi", label: "BSI VA", mark: "BSI", tone: "bsi", category: "Virtual Account" },
  { code: "va:permata", paymentMethod: "va", paymentChannel: "permata", label: "Permata VA", mark: "PRM", tone: "permata", category: "Virtual Account" },
  { code: "va:cimb", paymentMethod: "va", paymentChannel: "cimb", label: "CIMB Niaga VA", mark: "CIMB", tone: "cimb", category: "Virtual Account" },
  { code: "va:danamon", paymentMethod: "va", paymentChannel: "danamon", label: "Danamon VA", mark: "BDMN", tone: "default", category: "Virtual Account" },
  { code: "va:bmi", paymentMethod: "va", paymentChannel: "bmi", label: "Muamalat VA", mark: "BMI", tone: "default", category: "Virtual Account" },
  { code: "va:btn", paymentMethod: "va", paymentChannel: "btn", label: "BTN VA", mark: "BTN", tone: "default", category: "Virtual Account" },
  { code: "va:bag", paymentMethod: "va", paymentChannel: "bag", label: "BAG VA", mark: "BAG", tone: "default", category: "Virtual Account" },
  { code: "cstore:indomaret", paymentMethod: "cstore", paymentChannel: "indomaret", label: "Indomaret", mark: "IDM", tone: "indomaret", category: "Retail" },
  { code: "cstore:alfamart", paymentMethod: "cstore", paymentChannel: "alfamart", label: "Alfamart", mark: "ALFA", tone: "retail", category: "Retail" },
];

const DUITKU_PAYMENT_METHOD_OPTIONS = [
  { code: "BC", label: "BCA VA", category: "Virtual Account" },
  { code: "I1", label: "BNI VA", category: "Virtual Account" },
  { code: "BR", label: "BRI VA", category: "Virtual Account" },
  { code: "M2", label: "Mandiri VA H2H", category: "Virtual Account" },
  { code: "BT", label: "Permata VA", category: "Virtual Account" },
  { code: "B1", label: "CIMB Niaga VA", category: "Virtual Account" },
  { code: "BV", label: "BSI VA", category: "Virtual Account" },
  { code: "DA", label: "DANA", category: "E-Wallet" },
  { code: "OV", label: "OVO", category: "E-Wallet" },
  { code: "IR", label: "Indomaret", category: "Retail" },
  { code: "FT", label: "Retail", category: "Retail" },
  { code: "SP", label: "QRIS ShopeePay", category: "QRIS" },
  { code: "NQ", label: "QRIS Nobu", category: "QRIS" },
  { code: "GQ", label: "QRIS Gudang Voucher", category: "QRIS" },
];

const DEFAULT_DUITKU_PAYMENT_METHOD = "";
const checkoutCustomerSchema = createOrderSchema.shape.customer;
const getDefaultCheckoutCopy = (isIndo = false) => ({
  personalDetails: {
    sectionTitle: isIndo ? "Data Pemesan" : "Personal Details",
    sectionHint: "",
    firstNameLabel: isIndo ? "Nama Depan" : "First Name",
    lastNameLabel: isIndo ? "Nama Belakang" : "Last Name",
    emailLabel: isIndo ? "Alamat Email" : "Email Address",
    phoneLabel: isIndo ? "Nomor Telepon" : "Phone Number",
    firstNamePlaceholder: isIndo ? "Nama Depan" : "First Name",
    lastNamePlaceholder: isIndo ? "Nama Belakang" : "Last Name",
    emailPlaceholder: isIndo ? "email@contoh.com" : "Email Address",
    phonePlaceholder: isIndo ? "08xxxxxxxxxx" : "Phone Number",
  },
  shippingDetails: {
    sectionTitle: isIndo ? "Alamat Pengiriman" : "Shipping Details",
    sectionHint: "",
    provinceLabel: isIndo ? "Provinsi" : "Province",
    cityLabel: isIndo ? "Kota / Kabupaten" : "City/Regency",
    districtLabel: isIndo ? "Kecamatan" : "Subdistrict",
    postalCodeLabel: isIndo ? "Kode Pos" : "Postal Code",
    streetNameLabel: isIndo ? "Nama Jalan / Alamat" : "Street Name",
    houseNumberLabel: isIndo ? "Nomor Rumah" : "House Number",
    buildingLabel: isIndo ? "Gedung / Unit" : "Building",
    otherDetailsLabel: isIndo ? "Catatan Tambahan" : "Other Details",
    provincePlaceholder: isIndo ? "Pilih Provinsi" : "Select Province",
    cityPlaceholder: isIndo ? "Pilih Kota / Kabupaten" : "Select City/Regency",
    districtPlaceholder: isIndo ? "Pilih Kecamatan" : "Select Subdistrict",
    postalCodePlaceholder: isIndo ? "Kode Pos" : "Postal Code",
    streetNamePlaceholder: isIndo ? "Nama Jalan / RT / RW" : "Street Name",
    houseNumberPlaceholder: isIndo ? "Nomor Rumah" : "House Number",
    buildingPlaceholder: isIndo ? "Gedung / Unit" : "Building",
    otherDetailsPlaceholder: isIndo ? "Patokan / Blok (opsional)" : "Block / Unit / Reference",
    defaultShippingToggleLabel: isIndo ? "Gunakan Alamat Utama" : "Use Default Shipping Address",
    defaultShippingToggleEnabledLabel: isIndo ? "Ya" : "Yes",
    defaultShippingToggleDisabledLabel: isIndo ? "Tidak" : "No",
    defaultShippingLoadingLabel: isIndo ? "Memuat alamat pengiriman utama..." : "Loading your default shipping address...",
    paymentMethodLabel: isIndo ? "Metode Pembayaran" : "Payment Method",
    paymentMethodPlaceholder: isIndo ? "Pilih metode pembayaran." : "Select a preferred payment option.",
  },
  buttons: {
    continueButtonLabel: isIndo ? "Kembali ke Keranjang" : "Back to Cart",
    confirmButtonLabel: isIndo ? "Buat Pesanan Sekarang" : "Place an Order",
    processingButtonLabel: isIndo ? "Memproses Pesanan..." : "Processing...",
  },
  cartItemSection: {
    sectionTitle: isIndo ? "Ringkasan Checkout" : "Checkout Summary",
    orderSummaryLabel: isIndo ? "Ringkasan Pesanan" : "Order Summary",
    sectionDescription: "",
    estimatedTotalLabel: isIndo ? "Estimasi Total" : "Estimated Total",
    itemCountSuffix: isIndo ? "Produk" : "Items",
    applyButtonLabel: isIndo ? "Gunakan" : "Apply",
    applyingButtonLabel: isIndo ? "Memproses..." : "Applying...",
    couponCodeLabel: isIndo ? "Kode Kupon / Promo" : "Coupon Code",
    couponCodePlaceholder: isIndo ? "Masukkan kode kupon" : "Coupon Code",
    couponHelperText: "",
    itemPriceLabel: isIndo ? "Harga Satuan" : "Item Price",
    subTotalLabel: isIndo ? "Subtotal" : "Subtotal",
    shippingLabel: isIndo ? "Ongkos Kirim" : "Shipping",
    discountLabel: isIndo ? "Diskon" : "Discount",
    taxLabel: isIndo ? "Pajak" : "Tax",
    totalCostLabel: isIndo ? "TOTAL PEMBAYARAN" : "TOTAL COST",
    postSubmitNotice: "",
    confirmationHelperText: "",
    summaryReadyHint: "",
  },
});
const DEFAULT_CHECKOUT_COPY = getDefaultCheckoutCopy(false);

const CHECKOUT_REQUEST_KEY_STORAGE_KEY = "tppreneurs.checkout.request";
const IS_CHECKOUT_PREVIEW_DEBUG_ENABLED = Boolean(import.meta.env?.DEV);
const RECOVERY_RESELECT_CODES = new Set([
  "PRODUCT_VARIANT_REQUIRED",
  "PRODUCT_VARIANT_MISSING",
  "VARIANT_NOT_AVAILABLE",
]);

const createCheckoutRequestKey = () => {
  const randomUUID =
    typeof globalThis !== "undefined" && globalThis.crypto?.randomUUID
      ? globalThis.crypto.randomUUID.bind(globalThis.crypto)
      : null;
  if (randomUUID) {
    return randomUUID();
  }
  return `checkout-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
};

const readCheckoutRequestKeyState = () => {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(CHECKOUT_REQUEST_KEY_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

const hashCheckoutRequestSignature = (signature) => {
  const value = String(signature || "");
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash >>> 0).toString(36);
};

const getCheckoutRequestKeyForSignature = (signature) => {
  const safeSignature = hashCheckoutRequestSignature(signature);
  if (!safeSignature || typeof window === "undefined") {
    return createCheckoutRequestKey();
  }
  const stored = readCheckoutRequestKeyState();
  if (
    stored?.signature === safeSignature &&
    typeof stored?.key === "string" &&
    stored.key.trim()
  ) {
    return stored.key.trim();
  }
  const key = createCheckoutRequestKey();
  try {
    window.sessionStorage.setItem(
      CHECKOUT_REQUEST_KEY_STORAGE_KEY,
      JSON.stringify({ signature: safeSignature, key, createdAt: Date.now() })
    );
  } catch {
    // Best-effort only; the server still treats the generated key as authoritative.
  }
  return key;
};

const clearCheckoutRequestKeyForSignature = (signature) => {
  if (typeof window === "undefined") return;
  const safeSignature = hashCheckoutRequestSignature(signature);
  const stored = readCheckoutRequestKeyState();
  if (!stored || stored.signature !== safeSignature) return;
  try {
    window.sessionStorage.removeItem(CHECKOUT_REQUEST_KEY_STORAGE_KEY);
  } catch {
    // Ignore storage cleanup failures.
  }
};

const toCopyText = (value, fallback = "") => {
  const normalized = String(value ?? "").trim();
  return normalized || fallback;
};

const normalizeRegionLabel = (value, fallback) => {
  const normalized = toCopyText(value, fallback);
  if (normalized === "Country") {
    return "Province";
  }
  if (
    normalized === "City / Kabupaten/Kota" ||
    normalized === "City / Regency" ||
    normalized === "City"
  ) {
    return "City/Regency";
  }
  if (normalized === "District / Kecamatan" || normalized === "District") {
    return "Subdistrict";
  }
  return normalized;
};

const normalizeRegionPlaceholder = (value, fallback) => {
  const normalized = toCopyText(value, fallback);
  if (normalized === "Country" || normalized === "Select Country") {
    return "Select Province";
  }
  if (
    normalized === "Select City / Kabupaten/Kota" ||
    normalized === "Select City / Regency" ||
    normalized === "Select City"
  ) {
    return "Select City/Regency";
  }
  if (normalized === "Select District / Kecamatan" || normalized === "Select District") {
    return "Select Subdistrict";
  }
  return normalized;
};

const normalizeCheckoutButtonLabel = (value, fallback) => {
  const normalized = toCopyText(value, fallback);
  const lowered = normalized.toLowerCase();
  if (lowered === "continue shipping" || lowered === "back to cart") return fallback;
  if (lowered === "confirm order" || lowered === "place an order") return fallback;
  return normalized;
};

const normalizeCheckoutSectionTitle = (value, fallback) => {
  const normalized = toCopyText(value, fallback);
  return normalized.toLowerCase() === "cart item section"
    ? fallback
    : normalized;
};

const normalizeCheckoutSubtotalLabel = (value, fallback) => {
  const normalized = toCopyText(value, fallback);
  return normalized.toLowerCase() === "sub total"
    ? fallback
    : normalized;
};

const normalizeCheckoutTotalLabel = (value, fallback) => {
  const normalized = toCopyText(value, fallback);
  return normalized.toLowerCase() === "total cost"
    ? fallback
    : normalized;
};

const normalizeCheckoutCopy = (raw, isIndo = false) => {
  const defaults = getDefaultCheckoutCopy(isIndo);
  const source = raw && typeof raw === "object" ? raw : {};
  const personalDetails =
    source.personalDetails && typeof source.personalDetails === "object"
      ? source.personalDetails
      : {};
  const shippingDetails =
    source.shippingDetails && typeof source.shippingDetails === "object"
      ? source.shippingDetails
      : {};
  const buttons = source.buttons && typeof source.buttons === "object" ? source.buttons : {};
  const cartItemSection =
    source.cartItemSection && typeof source.cartItemSection === "object"
      ? source.cartItemSection
      : {};

  return {
    personalDetails: {
      sectionTitle: toCopyText(
        personalDetails.sectionTitle,
        defaults.personalDetails.sectionTitle
      ),
      sectionHint: toCopyText(
        personalDetails.sectionHint,
        defaults.personalDetails.sectionHint
      ),
      firstNameLabel: toCopyText(
        personalDetails.firstNameLabel,
        defaults.personalDetails.firstNameLabel
      ),
      lastNameLabel: toCopyText(
        personalDetails.lastNameLabel,
        defaults.personalDetails.lastNameLabel
      ),
      emailLabel: toCopyText(
        personalDetails.emailLabel,
        defaults.personalDetails.emailLabel
      ),
      phoneLabel: toCopyText(
        personalDetails.phoneLabel,
        defaults.personalDetails.phoneLabel
      ),
      firstNamePlaceholder: toCopyText(
        personalDetails.firstNamePlaceholder,
        defaults.personalDetails.firstNamePlaceholder
      ),
      lastNamePlaceholder: toCopyText(
        personalDetails.lastNamePlaceholder,
        defaults.personalDetails.lastNamePlaceholder
      ),
      emailPlaceholder: toCopyText(
        personalDetails.emailPlaceholder,
        defaults.personalDetails.emailPlaceholder
      ),
      phonePlaceholder: toCopyText(
        personalDetails.phonePlaceholder,
        defaults.personalDetails.phonePlaceholder
      ),
    },
    shippingDetails: {
      sectionTitle: toCopyText(
        shippingDetails.sectionTitle,
        defaults.shippingDetails.sectionTitle
      ),
      sectionHint: toCopyText(
        shippingDetails.sectionHint,
        defaults.shippingDetails.sectionHint
      ),
      provinceLabel: normalizeRegionLabel(
        shippingDetails.provinceLabel ?? shippingDetails.countryLabel,
        defaults.shippingDetails.provinceLabel
      ),
      cityLabel: normalizeRegionLabel(
        shippingDetails.cityLabel,
        defaults.shippingDetails.cityLabel
      ),
      districtLabel: normalizeRegionLabel(
        shippingDetails.districtLabel,
        defaults.shippingDetails.districtLabel
      ),
      postalCodeLabel: toCopyText(
        shippingDetails.postalCodeLabel ?? shippingDetails.zipLabel,
        defaults.shippingDetails.postalCodeLabel
      ),
      streetNameLabel: toCopyText(
        shippingDetails.streetNameLabel ?? shippingDetails.streetAddressLabel,
        defaults.shippingDetails.streetNameLabel
      ),
      houseNumberLabel: toCopyText(
        shippingDetails.houseNumberLabel,
        defaults.shippingDetails.houseNumberLabel
      ),
      buildingLabel: toCopyText(
        shippingDetails.buildingLabel,
        defaults.shippingDetails.buildingLabel
      ),
      otherDetailsLabel: toCopyText(
        shippingDetails.otherDetailsLabel,
        defaults.shippingDetails.otherDetailsLabel
      ),
      provincePlaceholder: normalizeRegionPlaceholder(
        shippingDetails.provincePlaceholder ?? shippingDetails.countryPlaceholder,
        defaults.shippingDetails.provincePlaceholder
      ),
      cityPlaceholder: normalizeRegionPlaceholder(
        shippingDetails.cityPlaceholder,
        defaults.shippingDetails.cityPlaceholder
      ),
      districtPlaceholder: normalizeRegionPlaceholder(
        shippingDetails.districtPlaceholder,
        defaults.shippingDetails.districtPlaceholder
      ),
      postalCodePlaceholder: toCopyText(
        shippingDetails.postalCodePlaceholder ?? shippingDetails.zipPlaceholder,
        defaults.shippingDetails.postalCodePlaceholder
      ),
      streetNamePlaceholder: toCopyText(
        shippingDetails.streetNamePlaceholder ?? shippingDetails.streetAddressPlaceholder,
        defaults.shippingDetails.streetNamePlaceholder
      ),
      houseNumberPlaceholder: toCopyText(
        shippingDetails.houseNumberPlaceholder,
        defaults.shippingDetails.houseNumberPlaceholder
      ),
      buildingPlaceholder: toCopyText(
        shippingDetails.buildingPlaceholder,
        defaults.shippingDetails.buildingPlaceholder
      ),
      otherDetailsPlaceholder: toCopyText(
        shippingDetails.otherDetailsPlaceholder,
        defaults.shippingDetails.otherDetailsPlaceholder
      ),
      defaultShippingToggleLabel: toCopyText(
        shippingDetails.defaultShippingToggleLabel,
        defaults.shippingDetails.defaultShippingToggleLabel
      ),
      defaultShippingToggleEnabledLabel: toCopyText(
        shippingDetails.defaultShippingToggleEnabledLabel,
        defaults.shippingDetails.defaultShippingToggleEnabledLabel
      ),
      defaultShippingToggleDisabledLabel: toCopyText(
        shippingDetails.defaultShippingToggleDisabledLabel,
        defaults.shippingDetails.defaultShippingToggleDisabledLabel
      ),
      defaultShippingLoadingLabel: toCopyText(
        shippingDetails.defaultShippingLoadingLabel,
        defaults.shippingDetails.defaultShippingLoadingLabel
      ),
      paymentMethodLabel: toCopyText(
        shippingDetails.paymentMethodLabel,
        defaults.shippingDetails.paymentMethodLabel
      ),
      paymentMethodPlaceholder: toCopyText(
        shippingDetails.paymentMethodPlaceholder,
        defaults.shippingDetails.paymentMethodPlaceholder
      ),
    },
    buttons: {
      continueButtonLabel: normalizeCheckoutButtonLabel(
        buttons.continueButtonLabel,
        defaults.buttons.continueButtonLabel
      ),
      confirmButtonLabel: normalizeCheckoutButtonLabel(
        buttons.confirmButtonLabel,
        defaults.buttons.confirmButtonLabel
      ),
      processingButtonLabel: toCopyText(
        buttons.processingButtonLabel,
        defaults.buttons.processingButtonLabel
      ),
    },
    cartItemSection: {
      sectionTitle: normalizeCheckoutSectionTitle(
        cartItemSection.sectionTitle,
        defaults.cartItemSection.sectionTitle
      ),
      orderSummaryLabel: toCopyText(
        cartItemSection.orderSummaryLabel,
        defaults.cartItemSection.orderSummaryLabel
      ),
      sectionDescription: toCopyText(
        cartItemSection.sectionDescription,
        defaults.cartItemSection.sectionDescription
      ),
      estimatedTotalLabel: toCopyText(
        cartItemSection.estimatedTotalLabel,
        defaults.cartItemSection.estimatedTotalLabel
      ),
      itemCountSuffix: toCopyText(
        cartItemSection.itemCountSuffix,
        defaults.cartItemSection.itemCountSuffix
      ),
      applyButtonLabel: toCopyText(
        cartItemSection.applyButtonLabel,
        defaults.cartItemSection.applyButtonLabel
      ),
      applyingButtonLabel: toCopyText(
        cartItemSection.applyingButtonLabel,
        defaults.cartItemSection.applyingButtonLabel
      ),
      couponCodeLabel: toCopyText(
        cartItemSection.couponCodeLabel,
        defaults.cartItemSection.couponCodeLabel
      ),
      couponCodePlaceholder: toCopyText(
        cartItemSection.couponCodePlaceholder,
        defaults.cartItemSection.couponCodePlaceholder
      ),
      couponHelperText: toCopyText(
        cartItemSection.couponHelperText,
        defaults.cartItemSection.couponHelperText
      ),
      itemPriceLabel: toCopyText(
        cartItemSection.itemPriceLabel,
        defaults.cartItemSection.itemPriceLabel
      ),
      subTotalLabel: normalizeCheckoutSubtotalLabel(
        cartItemSection.subTotalLabel,
        defaults.cartItemSection.subTotalLabel
      ),
      shippingLabel: toCopyText(
        cartItemSection.shippingLabel,
        defaults.cartItemSection.shippingLabel
      ),
      discountLabel: toCopyText(
        cartItemSection.discountLabel,
        defaults.cartItemSection.discountLabel
      ),
      taxLabel: toCopyText(
        cartItemSection.taxLabel,
        defaults.cartItemSection.taxLabel
      ),
      totalCostLabel: normalizeCheckoutTotalLabel(
        cartItemSection.totalCostLabel,
        defaults.cartItemSection.totalCostLabel
      ),
      postSubmitNotice: toCopyText(
        cartItemSection.postSubmitNotice,
        defaults.cartItemSection.postSubmitNotice
      ),
      confirmationHelperText: toCopyText(
        cartItemSection.confirmationHelperText,
        defaults.cartItemSection.confirmationHelperText
      ),
      summaryReadyHint: toCopyText(
        cartItemSection.summaryReadyHint,
        defaults.cartItemSection.summaryReadyHint
      ),
    },
  };
};

const resolveOrderPayload = (response) => {
  const candidates = [
    response?.data?.data,
    response?.data?.order,
    response?.data,
    response?.order,
    response,
  ];
  return (
    candidates.find((candidate) => candidate && typeof candidate === "object") || {}
  );
};

function SectionTitle({ number, title, hint }) {
  return (
    <div className="space-y-1">
      <div className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-emerald-600">
        {number}
      </div>
      <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
      {hint ? <p className="text-sm text-slate-500">{hint}</p> : null}
    </div>
  );
}

function fieldClass(hasError) {
  return `${INPUT_CLASS} ${
    hasError ? "border-rose-300 focus:border-rose-400 focus:ring-rose-100" : ""
  }`;
}

const EMPTY_CHECKOUT_SHIPPING_FORM = {
  province: "",
  city: "",
  district: "",
  postalCode: "",
  streetName: "",
  building: "",
  houseNumber: "",
  otherDetails: "",
  markAs: "HOME",
};

function resolveCouponReasonMessage(reason, minSpend) {
  switch (reason) {
    case "not_found":
      return "Coupon not found";
    case "inactive":
      return "Coupon is inactive";
    case "not_started":
      return "Coupon is not active yet";
    case "expired":
      return "Coupon has expired";
    case "minSpend":
      return `Minimum purchase ${formatCurrency(Number(minSpend || 0))} required`;
    case "scope_required":
      return "This coupon only applies to its linked store";
    case "scope_mismatch":
      return "This coupon does not match the store in this checkout";
    default:
      return GENERIC_ERROR;
  }
}

function resolveInvalidCheckoutItemMessage(item) {
  return resolveVariantCheckoutMessage(item, "This item is currently blocked from checkout.");
}

function getCheckoutPaymentProfileStatusLabel(group) {
  return (
    group?.paymentProfileStatusMeta?.label ||
    String(group?.paymentProfileStatus || "").trim() ||
    "Unavailable"
  );
}

function getCheckoutPaymentProfileStatusSource(group) {
  return group?.paymentProfileStatusMeta?.label ? "meta" : "fallback";
}

function getCheckoutGroupPaymentBadgeLabel(group) {
  return (
    group?.paymentAvailabilityMeta?.label ||
    (group?.paymentAvailable ? "Payment Ready" : "Payment Blocked")
  );
}

function getCheckoutGroupPaymentBadgeSource(group) {
  return group?.paymentAvailabilityMeta?.label ? "meta" : "fallback";
}

function getCheckoutGroupBlockedReason(group) {
  const metaReason = String(group?.paymentAvailabilityMeta?.reason || "").trim();
  if (metaReason) return metaReason;
  const warning = String(group?.warning || "").trim();
  if (warning) return warning;
  return "This store is not ready for checkout yet.";
}

function getCheckoutGroupBlockedReasonSource(group) {
  const metaReason = String(group?.paymentAvailabilityMeta?.reason || "").trim();
  if (metaReason) return "meta";
  const warning = String(group?.warning || "").trim();
  if (warning) return "warning";
  return "fallback";
}

function getCheckoutPaymentBlockerMessage(groups) {
  const blockedGroups = Array.isArray(groups)
    ? groups.filter((group) => !group?.paymentAvailable)
    : [];
  if (blockedGroups.length === 0) return null;

  if (blockedGroups.length === 1) {
    const group = blockedGroups[0];
    return `${group?.storeName || "This store"} cannot accept checkout yet. ${getCheckoutGroupBlockedReason(
      group
    )}`;
  }

  const blockedSummary = blockedGroups
    .map(
      (group) =>
        `${group?.storeName || `Store ${group?.storeId}`}: ${getCheckoutGroupBlockedReason(group)}`
    )
    .join(" ");

  return `Checkout is blocked until every store has an active backend payment setup. ${blockedSummary}`;
}

function getCheckoutPreviewGroupTestId(group, part) {
  return `checkout-preview-group-${part}-${group?.storeId ?? "unknown"}`;
}

function resolveCheckoutSubmitErrorMessage(data, fallbackMessage) {
  const serverMessage =
    typeof fallbackMessage === "string" && fallbackMessage.trim()
      ? fallbackMessage.trim()
      : "";
  const invalidItems = Array.isArray(data?.data?.invalidItems) ? data.data.invalidItems : [];
  if (invalidItems.length > 0) {
    const invalidDetail = resolveVariantCheckoutMessage(
      invalidItems[0],
      resolveInvalidCheckoutItemMessage(invalidItems[0])
    );
    return serverMessage ? `${serverMessage} ${invalidDetail}` : invalidDetail;
  }

  const couponMessage =
    typeof data?.data?.coupon?.message === "string" && data.data.coupon.message.trim()
      ? data.data.coupon.message.trim()
      : "";
  if (couponMessage) {
    return serverMessage || couponMessage;
  }

  const available = Number(data?.data?.available);
  const requested = Number(data?.data?.requested);
  const productName =
    typeof data?.data?.name === "string" && data.data.name.trim() ? data.data.name.trim() : "";
  if (Number.isFinite(available) && Number.isFinite(requested)) {
    const stockDetail = productName
      ? `${productName} only has ${Math.max(0, available)} left, but checkout requested ${requested}.`
      : `Stock changed before checkout. Only ${Math.max(0, available)} left for the requested quantity ${requested}.`;
    return serverMessage ? `${serverMessage} ${stockDetail}` : stockDetail;
  }

  if (Array.isArray(data?.data?.groups)) {
    return (
      serverMessage ||
      "One or more stores are not ready for checkout yet. Fix the blocked store groups and try again."
    );
  }

  return serverMessage || ORDER_FAILED;
}

const canReselectInvalidCheckoutItem = (invalidItem) =>
  RECOVERY_RESELECT_CODES.has(String(invalidItem?.code || invalidItem?.reason || "").trim().toUpperCase());

const buildVariantRecoveryState = (item, invalidItem, sourcePath) => {
  const rawSelections =
    invalidItem?.meta?.variantSelections ??
    invalidItem?.variantSelections ??
    item?.variantSelections ??
    [];

  return {
    checkoutRecovery: {
      reason: String(invalidItem?.code || invalidItem?.reason || "").trim().toUpperCase() || null,
      productId: Number(item?.productId ?? invalidItem?.productId) || null,
      productName:
        String(item?.name || item?.productName || invalidItem?.productName || "").trim() || null,
      variantKey: invalidItem?.variantKey ?? item?.variantKey ?? null,
      variantSelections: Array.isArray(rawSelections) ? rawSelections : [],
      source: "checkout",
      fromPath: sourcePath,
    },
  };
};

const CHECKOUT_PREVIEW_AMOUNT_TOLERANCE = 0.01;

const toCheckoutPreviewNumber = (value, fallback = 0) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const normalizeCheckoutPreviewToken = (value) => {
  const normalized = String(value ?? "").trim().toLowerCase();
  return normalized || null;
};

const normalizeCheckoutPreviewSelections = (value) => {
  if (!Array.isArray(value)) return "";

  return value
    .map((selection) => {
      const attribute =
        normalizeCheckoutPreviewToken(
          selection?.attributeId ??
            selection?.attribute_id ??
            selection?.attributeName ??
            selection?.name
        ) || "";
      const selectedValue =
        normalizeCheckoutPreviewToken(
          selection?.valueId ??
            selection?.value_id ??
            selection?.value ??
            selection?.label
        ) || "";
      return `${attribute}:${selectedValue}`;
    })
    .filter((entry) => entry !== ":")
    .sort()
    .join("|");
};

const resolveCheckoutPreviewQuantity = (item) => {
  const quantityEntries = [
    ["quantity", item?.quantity],
    ["qty", item?.qty],
    ["count", item?.count],
    ["cartQuantity", item?.cartQuantity],
  ];
  const selected =
    quantityEntries.find(([, value]) => Number.isFinite(Number(value))) ?? quantityEntries[0];
  return {
    value: Math.max(0, toCheckoutPreviewNumber(selected?.[1])),
    source: selected?.[0] || "unknown",
  };
};

const resolveCheckoutPreviewVariantIdentity = (item) =>
  normalizeCheckoutPreviewToken(
    item?.variantId ??
      item?.selectedVariantId ??
      item?.variant?.id ??
      item?.variant?.variantId ??
      item?.selectedVariant?.id ??
      item?.optionsHash ??
      item?.variantKey ??
      item?.variant_key
  );

const normalizeCheckoutPreviewLine = (item) => {
  const quantity = resolveCheckoutPreviewQuantity(item);
  const price = Math.max(
    0,
    toCheckoutPreviewNumber(item?.price ?? item?.unitPrice ?? item?.unit_price)
  );
  const explicitLineTotal = toCheckoutPreviewNumber(
    item?.lineTotal ?? item?.line_total ?? item?.totalPrice,
    Number.NaN
  );
  const lineTotal = Number.isFinite(explicitLineTotal) ? explicitLineTotal : quantity.value * price;
  const productId = normalizeCheckoutPreviewToken(item?.productId ?? item?.product_id ?? item?.id);
  const productSlug = normalizeCheckoutPreviewToken(item?.productSlug ?? item?.slug);
  const variantIdentity = resolveCheckoutPreviewVariantIdentity(item);
  const storeId = normalizeCheckoutPreviewToken(
    item?.storeId ?? item?.store_id ?? item?.vendorId ?? item?.store?.id
  );
  const storeSlug = normalizeCheckoutPreviewToken(
    item?.storeSlug ?? item?.store_slug ?? item?.store?.slug
  );

  return {
    lineId: normalizeCheckoutPreviewToken(item?.lineId ?? item?.line_id),
    cartItemId: toCheckoutPreviewNumber(item?.cartItemId ?? item?.cart_item_id, 0) || null,
    productId,
    productSlug,
    productName: String(item?.productName ?? item?.name ?? "").trim(),
    variantId: normalizeCheckoutPreviewToken(
      item?.variantId ?? item?.variant_id ?? item?.selectedVariantId ?? item?.variant?.id
    ),
    variantIdentity,
    variantKey: normalizeCheckoutPreviewToken(item?.variantKey ?? item?.variant_key),
    variantSelectionsKey: normalizeCheckoutPreviewSelections(item?.variantSelections),
    storeId,
    storeSlug,
    qty: quantity.value,
    quantitySource: quantity.source,
    price,
    lineTotal,
  };
};

const normalizeCheckoutPreviewSummary = (summary) => {
  if (!summary || typeof summary !== "object") return null;
  const subtotalAmount = toCheckoutPreviewNumber(
    summary.subtotalAmount ?? summary.subtotal ?? summary.subtotal_amount,
    Number.NaN
  );
  const shippingAmount = toCheckoutPreviewNumber(
    summary.shippingAmount ?? summary.shipping ?? summary.shipping_amount,
    Number.NaN
  );
  const grandTotal = toCheckoutPreviewNumber(
    summary.grandTotal ?? summary.totalAmount ?? summary.total ?? summary.grand_total,
    Number.NaN
  );
  const totalItems = toCheckoutPreviewNumber(
    summary.totalItems ??
      summary.totalQuantity ??
      summary.quantity ??
      summary.itemQuantity ??
      summary.total_items,
    Number.NaN
  );

  return {
    ...summary,
    subtotalAmount,
    shippingAmount,
    grandTotal,
    totalItems,
  };
};

const getRawCheckoutPreviewGroups = (data) => {
  const candidates = [
    data?.groups,
    data?.storeGroups,
    data?.stores,
    data?.sellerGroups,
  ];
  const groups = candidates.find((entry) => Array.isArray(entry));
  return Array.isArray(groups) ? groups : [];
};

const buildCheckoutDisplayItemFromSummary = (item) => ({
  lineId: item.lineId,
  cartItemId: item.cartItemId,
  productId: item.productId,
  productName: item.name,
  slug: "",
  qty: item.qty,
  price: item.price,
  lineTotal: Number(item.price || 0) * Number(item.qty || 0),
  image: item.imageUrl,
  stock: item.stock,
  sku: item.variantSku ?? null,
  barcode: item.variantBarcode ?? null,
  variantKey: item.variantKey,
  variantLabel: item.variantLabel,
  variantSelections: item.variantSelections ?? [],
  category: null,
});

const buildVisibleCartCheckoutDisplayGroup = (sourceGroups, summaryItems, summary) => {
  if (!summaryItems.length) return [];
  const sourceGroup =
    Array.isArray(sourceGroups) && sourceGroups.length === 1 ? sourceGroups[0] : null;
  const displayItems = summaryItems.map(buildCheckoutDisplayItemFromSummary);
  const displaySubtotal = displayItems.reduce(
    (sum, item) => sum + Number(item.lineTotal || 0),
    0
  );
  const sourceSubtotal = Number(sourceGroup?.subtotalAmount);
  const sourceShipping = Number(sourceGroup?.shippingAmount);
  const sourceTotal = Number(sourceGroup?.totalAmount);
  const summaryShipping = Number(summary?.shippingAmount);
  const shippingAmount = Number.isFinite(sourceShipping)
    ? sourceShipping
    : Number.isFinite(summaryShipping)
      ? summaryShipping
      : 0;
  const subtotalAmount = Number.isFinite(sourceSubtotal) ? sourceSubtotal : displaySubtotal;

  const fallbackStoreId = Number(sourceGroup?.storeId || summaryItems[0]?.storeId || 1) || 1;

  return [
    {
      storeId:
        sourceGroup?.storeId != null && !Number.isNaN(Number(sourceGroup.storeId))
          ? Number(sourceGroup.storeId)
          : fallbackStoreId,
      storeName: sourceGroup?.storeName || summaryItems[0]?.storeName || "Store summary",
      storeSlug: sourceGroup?.storeSlug || summaryItems[0]?.storeSlug || "",
      subtotalAmount,
      shippingAmount,
      totalAmount: Number.isFinite(sourceTotal) ? sourceTotal : subtotalAmount + shippingAmount,
      paymentAvailable:
        typeof sourceGroup?.paymentAvailable === "boolean" ? sourceGroup.paymentAvailable : true,
      paymentMethod: sourceGroup?.paymentMethod ?? null,
      paymentProfileStatus: sourceGroup?.paymentProfileStatus ?? "Unavailable",
      paymentProfileStatusMeta: sourceGroup?.paymentProfileStatusMeta ?? null,
      paymentAvailabilityMeta: sourceGroup?.paymentAvailabilityMeta ?? null,
      merchantName: sourceGroup?.merchantName ?? null,
      accountName: sourceGroup?.accountName ?? null,
      qrisImageUrl: sourceGroup?.qrisImageUrl ?? null,
      qrisPayload: sourceGroup?.qrisPayload ?? null,
      paymentInstruction: sourceGroup?.paymentInstruction ?? null,
      warning: sourceGroup?.warning ?? null,
      items: displayItems,
    },
  ];
};

const resolveCheckoutPreviewDisplayGroups = ({
  checkoutPreviewGroups,
  rawCheckoutPreviewGroups,
  summaryItems,
  checkoutPreviewSummary,
  canUseVisibleCartFallback,
}) => {
  const previewGroups = Array.isArray(checkoutPreviewGroups) ? checkoutPreviewGroups : [];
  const hasRenderablePreviewItems = previewGroups.some(
    (group) => Array.isArray(group?.items) && group.items.length > 0
  );
  if (hasRenderablePreviewItems) return previewGroups;
  if (!canUseVisibleCartFallback) return previewGroups;
  return buildVisibleCartCheckoutDisplayGroup(
    previewGroups.length > 0 ? previewGroups : rawCheckoutPreviewGroups,
    summaryItems,
    checkoutPreviewSummary
  );
};

const checkoutPreviewAmountsMatch = (left, right) =>
  Math.abs(toCheckoutPreviewNumber(left) - toCheckoutPreviewNumber(right)) <=
  CHECKOUT_PREVIEW_AMOUNT_TOLERANCE;

const buildCheckoutPreviewLineFingerprint = (line) =>
  [
    line?.storeId ? `sid:${line.storeId}` : line?.storeSlug ? `sslug:${line.storeSlug}` : "store:",
    line?.productId ? `pid:${line.productId}` : line?.productSlug ? `pslug:${line.productSlug}` : "product:",
    line?.variantIdentity ? `variant:${line.variantIdentity}` : "variant:",
    `qty:${toCheckoutPreviewNumber(line?.qty)}`,
  ].join("|");

const buildCheckoutPreviewFingerprint = (lines) =>
  (Array.isArray(lines) ? lines : [])
    .map(buildCheckoutPreviewLineFingerprint)
    .sort()
    .join("||");

const checkoutPreviewStoreCompatible = (localLine, previewLine) => {
  if (localLine?.storeId && previewLine?.storeId) {
    return localLine.storeId === previewLine.storeId;
  }
  if (localLine?.storeSlug && previewLine?.storeSlug) {
    return localLine.storeSlug === previewLine.storeSlug;
  }
  return true;
};

const checkoutPreviewVariantCompatible = (localLine, previewLine, requireVariantIdentity) => {
  const bothHaveCartItemId = Boolean(localLine.cartItemId && previewLine.cartItemId);
  const sameCartItem = bothHaveCartItemId && localLine.cartItemId === previewLine.cartItemId;
  const bothHaveLineId = Boolean(localLine.lineId && previewLine.lineId);
  const sameLineId = bothHaveLineId && localLine.lineId === previewLine.lineId;

  const bothHaveVariantId = Boolean(localLine.variantIdentity && previewLine.variantIdentity);
  const bothHaveVariantKey = Boolean(localLine.variantKey && previewLine.variantKey);
  const bothHaveSelections = Boolean(localLine.variantSelectionsKey && previewLine.variantSelectionsKey);
  const variantIdsMatch = bothHaveVariantId && localLine.variantIdentity === previewLine.variantIdentity;
  const variantKeysMatch = bothHaveVariantKey && localLine.variantKey === previewLine.variantKey;
  const selectionsMatch =
    bothHaveSelections && localLine.variantSelectionsKey === previewLine.variantSelectionsKey;
  if (!sameCartItem && !sameLineId) {
    if (bothHaveVariantId && !variantIdsMatch) return false;
    if (bothHaveVariantKey && !variantKeysMatch) return false;
    if (!variantIdsMatch && !variantKeysMatch && bothHaveSelections && !selectionsMatch) return false;
  }
  if (
    requireVariantIdentity &&
    (
      localLine.variantIdentity ||
      previewLine.variantIdentity ||
      localLine.variantKey ||
      previewLine.variantKey ||
      localLine.variantSelectionsKey ||
      previewLine.variantSelectionsKey
    ) &&
    !sameCartItem &&
    !sameLineId &&
    !variantIdsMatch &&
    !variantKeysMatch &&
    !selectionsMatch
  ) {
    return false;
  }

  return true;
};

const checkoutPreviewLineMatches = (localLine, previewLine, requireVariantIdentity) => {
  if (!localLine?.productId || localLine.productId !== previewLine?.productId) return false;
  if (!checkoutPreviewStoreCompatible(localLine, previewLine)) return false;
  if (!checkoutPreviewVariantCompatible(localLine, previewLine, requireVariantIdentity)) {
    return false;
  }
  return checkoutPreviewAmountsMatch(localLine.qty, previewLine.qty);
};

const compareCheckoutPreviewLines = (localLines, previewLines) => {
  if (!localLines.length) {
    return {
      matched: false,
      reason: "VISIBLE_CART_EMPTY",
      visible: localLines,
      preview: previewLines,
    };
  }
  if (!previewLines.length) {
    return {
      matched: false,
      reason: "PREVIEW_EMPTY",
      visible: localLines,
      preview: previewLines,
    };
  }
  if (localLines.length !== previewLines.length) {
    return {
      matched: false,
      reason: "ITEM_COUNT_MISMATCH",
      visible: localLines,
      preview: previewLines,
    };
  }

  const localProductCounts = localLines.reduce((counts, line) => {
    counts.set(line.productId, (counts.get(line.productId) || 0) + 1);
    return counts;
  }, new Map());
  const previewProductCounts = previewLines.reduce((counts, line) => {
    counts.set(line.productId, (counts.get(line.productId) || 0) + 1);
    return counts;
  }, new Map());
  const unmatchedPreviewLines = [...previewLines];

  for (const localLine of localLines) {
    const requireVariantIdentity =
      (localProductCounts.get(localLine.productId) || 0) > 1 ||
      (previewProductCounts.get(localLine.productId) || 0) > 1;
    const matchIndex = unmatchedPreviewLines.findIndex((previewLine) =>
      checkoutPreviewLineMatches(localLine, previewLine, requireVariantIdentity)
    );
    if (matchIndex === -1) {
      const productCandidates = unmatchedPreviewLines.filter(
        (previewLine) => previewLine?.productId === localLine?.productId
      );
      const storeCandidates = productCandidates.filter((previewLine) =>
        checkoutPreviewStoreCompatible(localLine, previewLine)
      );
      const variantCandidates = storeCandidates.filter((previewLine) =>
        checkoutPreviewVariantCompatible(localLine, previewLine, requireVariantIdentity)
      );
      const hasUnmappedStoreIdentity =
        productCandidates.length > 0 &&
        !localLine?.storeId &&
        !previewLines.some((line) => line?.storeSlug && localLine?.storeSlug);
      return {
        matched: false,
        reason:
          productCandidates.length === 0
            ? "PRODUCT_ID_MISMATCH"
            : storeCandidates.length === 0
              ? hasUnmappedStoreIdentity
                ? "STORE_ID_SLUG_UNMAPPED"
                : "STORE_MISMATCH"
              : variantCandidates.length === 0
                ? "VARIANT_ID_MISMATCH"
                : "QUANTITY_MISMATCH",
        visible: localLines,
        preview: previewLines,
        visibleLine: localLine,
        previewCandidates: productCandidates,
      };
    }
    unmatchedPreviewLines.splice(matchIndex, 1);
  }

  return {
    matched: true,
    reason: "MATCHED",
    visible: localLines,
    preview: previewLines,
  };
};

const getCheckoutPreviewStatus = ({
  visibleLines,
  previewLines,
  visibleSummary,
  previewSummary,
  isBootstrapping,
  isPreviewLoading,
  previewError,
  hasPreviewSnapshot,
  previewHasRenderableGroups,
}) => {
  const normalizedVisibleLines = Array.isArray(visibleLines) ? visibleLines : [];
  const normalizedPreviewLines = Array.isArray(previewLines) ? previewLines : [];
  const visibleLineCount = normalizedVisibleLines.length;
  const previewLineCount = normalizedPreviewLines.length;
  const visibleTotalQuantity = toCheckoutPreviewNumber(visibleSummary?.totalItems);
  const visibleSubtotal = toCheckoutPreviewNumber(visibleSummary?.subtotalAmount);
  const previewLineTotalQuantity = normalizedPreviewLines.reduce(
    (sum, line) => sum + toCheckoutPreviewNumber(line?.qty),
    0
  );
  const previewLineSubtotal = normalizedPreviewLines.reduce(
    (sum, line) => sum + toCheckoutPreviewNumber(line?.lineTotal),
    0
  );
  const previewTotalQuantity = Number.isFinite(Number(previewSummary?.totalItems))
    ? toCheckoutPreviewNumber(previewSummary?.totalItems)
    : previewLineTotalQuantity;
  const previewSubtotal = Number.isFinite(Number(previewSummary?.subtotalAmount))
    ? toCheckoutPreviewNumber(previewSummary?.subtotalAmount)
    : previewLineSubtotal;

  const base = {
    isLoading: false,
    isReady: false,
    isMismatch: false,
    isUsingFallback: false,
    reason: "unknown",
    comparison: {
      matched: false,
      reason: "UNKNOWN",
      visible: normalizedVisibleLines,
      preview: normalizedPreviewLines,
    },
    visibleFingerprint: buildCheckoutPreviewFingerprint(normalizedVisibleLines),
    previewFingerprint: buildCheckoutPreviewFingerprint(normalizedPreviewLines),
    visibleSubtotal,
    previewSubtotal,
    visibleTotalQuantity,
    previewTotalQuantity,
    visibleLineCount,
    previewLineCount,
    lineCountMatches: visibleLineCount === previewLineCount,
    totalQuantityMatches: checkoutPreviewAmountsMatch(
      visibleTotalQuantity,
      previewTotalQuantity
    ),
    subtotalMatches: checkoutPreviewAmountsMatch(visibleSubtotal, previewSubtotal),
    linesMatch: false,
  };

  if (visibleLineCount === 0) {
    return {
      ...base,
      reason: "VISIBLE_CART_EMPTY",
      comparison: {
        ...base.comparison,
        reason: "VISIBLE_CART_EMPTY",
      },
    };
  }

  if (isBootstrapping || isPreviewLoading) {
    return {
      ...base,
      isLoading: true,
      reason: "PREVIEW_LOADING",
      comparison: {
        ...base.comparison,
        reason: "PREVIEW_LOADING",
      },
    };
  }

  if (previewError) {
    return {
      ...base,
      isMismatch: false,
      reason: "PREVIEW_ERROR",
      comparison: {
        ...base.comparison,
        reason: "PREVIEW_ERROR",
      },
    };
  }

  if (!hasPreviewSnapshot || !previewSummary) {
    return {
      ...base,
      isLoading: true,
      reason: "PREVIEW_EMPTY",
      comparison: {
        ...base.comparison,
        reason: "PREVIEW_EMPTY",
      },
    };
  }

  const comparison = compareCheckoutPreviewLines(
    normalizedVisibleLines,
    normalizedPreviewLines
  );
  const status = {
    ...base,
    comparison,
    linesMatch: comparison.matched,
    lineCountMatches: visibleLineCount === previewLineCount,
    totalQuantityMatches: checkoutPreviewAmountsMatch(
      visibleTotalQuantity,
      previewTotalQuantity
    ),
    subtotalMatches: checkoutPreviewAmountsMatch(visibleSubtotal, previewSubtotal),
  };
  const isReady =
    comparison.matched &&
    status.lineCountMatches &&
    status.totalQuantityMatches;

  if (isReady) {
    return {
      ...status,
      isReady: true,
      isUsingFallback: !previewHasRenderableGroups,
      reason: "READY",
    };
  }

  const reason = !status.lineCountMatches
    ? "ITEM_COUNT_MISMATCH"
    : !comparison.matched
      ? comparison.reason
      : !status.totalQuantityMatches
        ? "QUANTITY_MISMATCH"
        : "CHECKOUT_PREVIEW_MISMATCH";

  return {
    ...status,
    isMismatch: true,
    reason,
  };
};

class CheckoutErrorBoundary extends Component {
  state = { hasError: false, error: null };

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error("[Checkout caught view error]", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="co26-page min-h-[400px] flex flex-col items-center justify-center p-6 text-center">
          <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-sm text-slate-100">
            <h2 className="text-lg font-bold text-white mb-2">Memuat Checkout</h2>
            <p className="text-sm text-slate-400 mb-6">
              Sedang memperbarui status data pesanan Anda. Silakan klik tombol coba lagi untuk menyinkronkan tampilan.
            </p>
            <div className="flex gap-3 justify-center">
              <button
                type="button"
                onClick={() => this.setState({ hasError: false, error: null })}
                className="px-4 py-2 rounded-lg bg-[#fe6f05] text-white text-sm font-semibold hover:opacity-90 transition"
              >
                Coba Lagi
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-4 py-2 rounded-lg border border-slate-700 text-slate-200 text-sm font-medium hover:bg-slate-800 transition"
              >
                Muat Ulang
              </button>
            </div>
          </div>
        </main>
      );
    }
    return this.props.children;
  }
}

export default function CheckoutPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const outletContext = useOutletContext() || {};
  const publicStoreSettings = outletContext.storeSettings || null;
  const { user, isLoading: isAuthLoading } = useAuth() || {};
  const queryClient = useQueryClient();

  useEffect(() => {
    queryClient.invalidateQueries({ queryKey: ["store-settings", "public"] });
    queryClient.invalidateQueries({ queryKey: ["ipaymu-payment-channels"] });
    queryClient.invalidateQueries({ queryKey: ["direct-pay-channels"] });
  }, [queryClient]);

  const resolveHasAuthHint = () => {
    try {
      return (
        Boolean(user) ||
        Boolean(localStorage.getItem("authToken")) ||
        localStorage.getItem("accountSessionHint") === "true" ||
        localStorage.getItem("authSessionHint") === "true"
      );
    } catch {
      return Boolean(user);
    }
  };
  const hasCheckoutAuthHint = resolveHasAuthHint();
  const {
    items,
    isLoading: isCartLoading,
    hasInitialized: hasCartBootstrapInitialized,
    refreshCart,
    update: updateCartItem,
    remove: removeCartItem,
  } = useCart();
  const hasHydrated = useCartStore((state) => state.hasHydrated);
  const subtotal = useCartStore((state) => state.subtotal);
  const totalQty = useCartStore((state) => state.totalQty);
  const clearCart = useCartStore((state) => state.clearCart);
  const isRemoteSyncing = useCartStore((state) => state.isRemoteSyncing);
  const cartPreflightWarning =
    typeof location.state?.cartPreflightWarning === "string"
      ? location.state.cartPreflightWarning
      : "";
  const postLoginState =
    location.state && typeof location.state === "object"
      ? { ...location.state }
      : undefined;
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [shippingForm, setShippingForm] = useState(EMPTY_CHECKOUT_SHIPPING_FORM);
  const [useDefaultShipping, setUseDefaultShipping] = useState(false);
  const [isAddressLoading, setIsAddressLoading] = useState(false);
  const [addressStatus, setAddressStatus] = useState("");
  const [paymentOptionId, setPaymentOptionId] = useState(PAYMENT_OPTIONS[0].id);
  const [duitkuPaymentMethod, setDuitkuPaymentMethod] = useState(DEFAULT_DUITKU_PAYMENT_METHOD);
  const [ipaymuPaymentChannel, setIpaymuPaymentChannel] = useState("");
  const [directChannelId, setDirectChannelId] = useState("");
  const [couponCode, setCouponCode] = useState(
    () => location.state?.platformCouponCode || ""
  );
  const [appliedPlatformCoupon, setAppliedPlatformCoupon] = useState(
    () => location.state?.appliedPlatformCoupon || null
  );
  const [totalPlatformDiscount, setTotalPlatformDiscount] = useState(
    () => location.state?.totalPlatformDiscount || 0
  );
  const [appliedStoreCoupons, setAppliedStoreCoupons] = useState(
    () => (location.state?.appliedStoreCoupons && typeof location.state.appliedStoreCoupons === "object" ? location.state.appliedStoreCoupons : {})
  );
  const [couponMessage, setCouponMessage] = useState("");
  const [couponStatus, setCouponStatus] = useState("idle");
  const [appliedCouponMeta, setAppliedCouponMeta] = useState(null);
  const [couponBaseline, setCouponBaseline] = useState(null);
  const [discount, setDiscount] = useState(
    () => location.state?.totalPlatformDiscount || 0
  );
  const [groupCouponCodes, setGroupCouponCodes] = useState(
    () => (location.state?.groupCouponCodes && typeof location.state.groupCouponCodes === "object" ? location.state.groupCouponCodes : {})
  );
  const [groupCouponStates, setGroupCouponStates] = useState(() => {
    const initial = {};
    if (location.state?.appliedStoreCoupons && typeof location.state.appliedStoreCoupons === "object") {
      Object.entries(location.state.appliedStoreCoupons).forEach(([storeKey, c]) => {
        if (c && c.code) {
          const idKey = String(c.storeId || storeKey.replace(/^id:/, ""));
          initial[idKey] = {
            status: "applied",
            message: "Voucher toko diterapkan",
            appliedMeta: {
              code: c.code,
              discount: Number(c.discountAmount || 0),
              ...c,
            },
            baseline: null,
          };
        }
      });
    }
    return initial;
  });
  const [sellerNotes, setSellerNotes] = useState({});
  const [selectedStoreShipping, setSelectedStoreShipping] = useState({});
  const [selectedAddressId, setSelectedAddressId] = useState(null);
  const [selectedLineIdsFilter, setSelectedLineIdsFilter] = useState(() =>
    location.state?.isPartialCheckout && Array.isArray(location.state?.selectedLineIds)
      ? location.state.selectedLineIds.map((id) => String(id || "").trim().toLowerCase()).filter(Boolean)
      : null
  );
  const [selectedCartItemIdsFilter, setSelectedCartItemIdsFilter] = useState(() =>
    location.state?.isPartialCheckout && Array.isArray(location.state?.selectedCartItemIds)
      ? location.state.selectedCartItemIds.map((id) => Number(id)).filter((id) => Number.isInteger(id) && id > 0)
      : null
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [paymentRedirectUrl, setPaymentRedirectUrl] = useState("");
  const [createdOrderInfo, setCreatedOrderInfo] = useState(null);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({
    firstName: "",
    lastName: "",
    phone: "",
    province: "",
    city: "",
    district: "",
    postalCode: "",
    streetName: "",
    houseNumber: "",
  });
  const submitLockRef = useRef(false);
  const firstNameRef = useRef(null);
  const phoneRef = useRef(null);
  const provinceRef = useRef(null);
  const streetNameRef = useRef(null);

  const addressesQuery = useQuery({
    queryKey: ["user", "addresses"],
    queryFn: () => listAddresses(),
    enabled: Boolean(user?.id || user || hasCheckoutAuthHint),
    staleTime: 15_000,
  });

  const defaultAddressQuery = useQuery({
    queryKey: ["user", "addresses", "default"],
    queryFn: () => getDefaultAddress().catch(() => null),
    enabled: Boolean(user?.id || user || hasCheckoutAuthHint),
    staleTime: 15_000,
  });

  const savedAddresses = useMemo(() => {
    const raw = addressesQuery.data;
    if (Array.isArray(raw)) return raw;
    if (Array.isArray(raw?.items)) return raw.items;
    return [];
  }, [addressesQuery.data]);

  const defaultAddress = useMemo(() => {
    return (
      defaultAddressQuery.data ||
      savedAddresses.find((a) => Boolean(a?.isPrimary)) ||
      (savedAddresses.length > 0 ? savedAddresses[0] : null)
    );
  }, [defaultAddressQuery.data, savedAddresses]);

  const { i18n } = useTranslation();
  const [, setLangSyncCounter] = useState(0);

  // Reactive language detection that responds dynamically to header language dropdown
  const isIndo =
    i18n.language === "id" ||
    i18n.language === "id-ID" ||
    i18n.language?.startsWith("id") ||
    (typeof window !== "undefined" &&
      (localStorage.getItem("store_language") === "Indonesia" ||
        localStorage.getItem("store_language") === "Bahasa Indonesia"));
  const lang = isIndo ? "id" : "en";

  useEffect(() => {
    const handleSync = () => setLangSyncCounter((c) => c + 1);
    i18n.on("languageChanged", handleSync);
    window.addEventListener("storage", handleSync);
    return () => {
      i18n.off("languageChanged", handleSync);
      window.removeEventListener("storage", handleSync);
    };
  }, [i18n]);

  const checkoutCustomizationQuery = useQuery({
    queryKey: ["store-customization", "checkout", lang],
    queryFn: () => getStoreCustomization({ lang, include: "checkout" }),
    staleTime: 60_000,
    retry: 1,
  });

  const checkoutCopy = useMemo(
    () => normalizeCheckoutCopy(checkoutCustomizationQuery.data?.customization?.checkout, isIndo),
    [checkoutCustomizationQuery.data, isIndo]
  );
  useEffect(() => {
    if (!checkoutCustomizationQuery.isError) return;
    if (IS_CHECKOUT_PREVIEW_DEBUG_ENABLED) {
      console.warn("[checkout] failed to load checkout customization; using defaults.");
    }
  }, [checkoutCustomizationQuery.isError]);

  useEffect(() => {
    if (!user?.email) return;
    setEmail((prev) => (prev.trim() ? prev : String(user.email).trim()));
  }, [user?.email]);

  useEffect(() => {
    if (!hasCheckoutAuthHint) {
      return;
    }
    if (isAuthLoading) return;
    if (user) return;
    navigate(
      "/auth/login",
      {
        replace: true,
        state: buildLoginRedirectState({
          from: "/checkout",
          authNotice: CHECKOUT_LOGIN_REQUIRED_NOTICE,
          postLoginState,
        }),
      }
    );
  }, [hasCheckoutAuthHint, isAuthLoading, navigate, postLoginState, user]);

  useEffect(() => {
    if (!hasCheckoutAuthHint || !hasHydrated || !user) return;
    void refreshCart(false);
  }, [hasCheckoutAuthHint, hasHydrated, refreshCart, user]);

  // Reactively synchronize selection & vouchers if user interacts with Cart Drawer while already on /checkout
  const lastSyncNonceRef = useRef(location.state?.checkoutSyncNonce ?? null);
  useEffect(() => {
    const incomingNonce = location.state?.checkoutSyncNonce ?? null;
    if (!incomingNonce || incomingNonce === lastSyncNonceRef.current) return;
    lastSyncNonceRef.current = incomingNonce;

    const isPartial = Boolean(location.state?.isPartialCheckout);
    const nextLineIds =
      isPartial && Array.isArray(location.state?.selectedLineIds)
        ? location.state.selectedLineIds
            .map((id) => String(id || "").trim().toLowerCase())
            .filter(Boolean)
        : null;
    const nextCartItemIds =
      isPartial && Array.isArray(location.state?.selectedCartItemIds)
        ? location.state.selectedCartItemIds
            .map((id) => Number(id))
            .filter((id) => Number.isInteger(id) && id > 0)
        : null;
    setSelectedLineIdsFilter(nextLineIds && nextLineIds.length > 0 ? nextLineIds : null);
    setSelectedCartItemIdsFilter(
      nextCartItemIds && nextCartItemIds.length > 0 ? nextCartItemIds : null
    );

    if (
      location.state?.appliedStoreCoupons &&
      typeof location.state.appliedStoreCoupons === "object"
    ) {
      setAppliedStoreCoupons(location.state.appliedStoreCoupons);
      const nextGroupCodes = {};
      const nextGroupStates = {};
      Object.entries(location.state.appliedStoreCoupons).forEach(([storeKey, c]) => {
        if (c && c.code) {
          const idKey = String(c.storeId || storeKey.replace(/^id:/, ""));
          nextGroupCodes[idKey] = c.code;
          nextGroupStates[idKey] = {
            status: "applied",
            message: "Voucher toko diterapkan",
            appliedMeta: {
              code: c.code,
              discount: Number(c.discountAmount || 0),
              ...c,
            },
            baseline: null,
          };
        }
      });
      setGroupCouponCodes(nextGroupCodes);
      setGroupCouponStates(nextGroupStates);
    }

    if (location.state && "appliedPlatformCoupon" in location.state) {
      setAppliedPlatformCoupon(location.state.appliedPlatformCoupon || null);
      setCouponCode(location.state.platformCouponCode || location.state.appliedPlatformCoupon?.code || "");
      setTotalPlatformDiscount(Number(location.state.totalPlatformDiscount || 0));
      setDiscount(Number(location.state.totalPlatformDiscount || 0));
    }
  }, [location.state]);

  const isSelectiveCheckout = Boolean(
    (Array.isArray(selectedCartItemIdsFilter) && selectedCartItemIdsFilter.length > 0) ||
      (Array.isArray(selectedLineIdsFilter) && selectedLineIdsFilter.length > 0)
  );

  const activeCartItems = useMemo(() => {
    if (!isSelectiveCheckout) return items;
    const idSet = new Set(selectedCartItemIdsFilter || []);
    const lineSet = new Set(selectedLineIdsFilter || []);
    const filtered = items.filter((item) => {
      const cId = Number(item?.cartItemId);
      if (Number.isInteger(cId) && cId > 0 && idSet.has(cId)) return true;
      const lineId = String(
        item.lineId ||
          `${Number(item.productId ?? item.id)}:${String(item.variantKey || "base")}`
      )
        .trim()
        .toLowerCase();
      return lineSet.has(lineId);
    });
    return filtered;
  }, [items, isSelectiveCheckout, selectedCartItemIdsFilter, selectedLineIdsFilter]);

  const hasItems = activeCartItems.length > 0;
  const isInitialCartSyncing =
    hasCheckoutAuthHint &&
    hasHydrated &&
    (Boolean(isAuthLoading) ||
      !hasCartBootstrapInitialized ||
      (Boolean(isCartLoading) && !hasItems));
  const showCheckoutSkeleton = !hasHydrated || isInitialCartSyncing;
  const lockAddressFields = isSubmitting || isAddressLoading || useDefaultShipping;
  const fallbackShippingCost = 0;
  const provinceOptions = useMemo(
    () => getProvinceOptions(shippingForm.province),
    [shippingForm.province]
  );
  const cityOptions = useMemo(
    () => getCityOptions(shippingForm.province, shippingForm.city),
    [shippingForm.province, shippingForm.city]
  );
  const districtOptions = useMemo(
    () =>
      getDistrictOptions(
        shippingForm.province,
        shippingForm.city,
        shippingForm.district
      ),
    [shippingForm.province, shippingForm.city, shippingForm.district]
  );

  const summaryItems = useMemo(
    () =>
      activeCartItems.map((item) => ({
        lineId: item.lineId || `${Number(item.productId ?? item.id)}:${String(item.variantKey || "base")}`,
        cartItemId: Number(item.cartItemId) || null,
        productId: Number(item.productId ?? item.id),
        name: item.name || "Product",
        qty: Math.max(1, Number(item.quantity ?? item.qty ?? 1)),
        price: Number(item.price ?? 0),
        imageUrl: item.imageUrl ?? item.image ?? null,
        stock: item.stock ?? null,
        storeSlug: item.storeSlug ?? item.store?.slug ?? null,
        variantId: item.variantId ?? item.selectedVariantId ?? item.variant?.id ?? null,
        variantKey: item.variantKey ?? null,
        variantLabel: item.variantLabel ?? null,
        variantSelections: Array.isArray(item.variantSelections) ? item.variantSelections : [],
        variantSku: item.variantSku ?? null,
        variantBarcode: item.variantBarcode ?? null,
      })),
    [activeCartItems]
  );
  const effectiveCity = shippingForm?.city || defaultAddress?.city || "";
  const effectiveProvince = shippingForm?.province || defaultAddress?.province || "";
  const effectiveDistrict = shippingForm?.district || defaultAddress?.district || "";
  const effectiveLat = shippingForm?.lat ?? shippingForm?.latitude ?? defaultAddress?.lat ?? defaultAddress?.latitude ?? null;
  const effectiveLng = shippingForm?.lng ?? shippingForm?.longitude ?? defaultAddress?.lng ?? defaultAddress?.longitude ?? null;

  const checkoutSelectedCartItemIds = useMemo(() => {
    if (!isSelectiveCheckout) return null;
    const ids = summaryItems
      .map((item) => Number(item.cartItemId))
      .filter((id) => Number.isInteger(id) && id > 0);
    return ids.length > 0 ? ids : selectedCartItemIdsFilter;
  }, [isSelectiveCheckout, summaryItems, selectedCartItemIdsFilter]);

  const checkoutSelectedLineIds = useMemo(() => {
    if (!isSelectiveCheckout) return null;
    const lines = summaryItems
      .map((item) => String(item.lineId || "").trim())
      .filter(Boolean);
    return lines.length > 0 ? lines : selectedLineIdsFilter;
  }, [isSelectiveCheckout, summaryItems, selectedLineIdsFilter]);

  const checkoutPreviewSignature = useMemo(
    () =>
      [
        ...summaryItems.map((item) => `${item.lineId}:${item.qty}`),
        effectiveCity,
        effectiveProvince,
        effectiveDistrict,
        effectiveLat != null ? Number(effectiveLat).toFixed(4) : "",
        effectiveLng != null ? Number(effectiveLng).toFixed(4) : "",
        isSelectiveCheckout ? "selective" : "full",
      ]
        .sort()
        .join("|"),
    [
      summaryItems,
      effectiveCity,
      effectiveProvince,
      effectiveDistrict,
      effectiveLat,
      effectiveLng,
      isSelectiveCheckout,
    ]
  );
  const checkoutPreviewRequestPayload = useMemo(
    () => ({
      ...(isSelectiveCheckout && checkoutSelectedCartItemIds?.length
        ? { selectedCartItemIds: checkoutSelectedCartItemIds }
        : {}),
      ...(isSelectiveCheckout && checkoutSelectedLineIds?.length
        ? { selectedLineIds: checkoutSelectedLineIds }
        : {}),
      city: effectiveCity,
      province: effectiveProvince,
      district: effectiveDistrict,
      lat: effectiveLat,
      lng: effectiveLng,
      destination: {
        city: effectiveCity,
        province: effectiveProvince,
        district: effectiveDistrict,
        lat: effectiveLat,
        lng: effectiveLng,
      },
    }),
    [
      isSelectiveCheckout,
      checkoutSelectedCartItemIds,
      checkoutSelectedLineIds,
      effectiveCity,
      effectiveProvince,
      effectiveDistrict,
      effectiveLat,
      effectiveLng,
    ]
  );
  const checkoutPreviewQuery = useQuery({
    queryKey: ["checkout-preview-by-store", checkoutPreviewSignature],
    queryFn: () => previewCheckoutByStore(checkoutPreviewRequestPayload),
    enabled:
      hasHydrated &&
      hasCartBootstrapInitialized &&
      hasItems &&
      !isCartLoading &&
      !isRemoteSyncing &&
      hasCheckoutAuthHint &&
      Boolean(user),
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
    retry: false,
  });

  const fullName = buildFullName(firstName, lastName);
  const phoneValue = phone.trim();
  const paymentMethod = "QRIS";
  const normalizedShippingForm = useMemo(
    () => toUserAddressPayload({ ...shippingForm, fullName, phoneNumber: phoneValue }),
    [shippingForm, fullName, phoneValue]
  );
  const shippingAddress = formatAddressSummary(normalizedShippingForm);
  const shippingDetailsPayload = useMemo(
    () => ({
      fullName,
      phoneNumber: phoneValue,
      province: normalizedShippingForm.province,
      city: normalizedShippingForm.city,
      district: normalizedShippingForm.district,
      postalCode: normalizedShippingForm.postalCode,
      streetName: normalizedShippingForm.streetName,
      building: normalizedShippingForm.building || "",
      houseNumber: normalizedShippingForm.houseNumber,
      otherDetails: normalizedShippingForm.otherDetails || "",
      markAs: normalizedShippingForm.markAs,
      latitude:
        effectiveLat != null && Number.isFinite(Number(effectiveLat))
          ? Number(effectiveLat)
          : null,
      longitude:
        effectiveLng != null && Number.isFinite(Number(effectiveLng))
          ? Number(effectiveLng)
          : null,
    }),
    [fullName, phoneValue, normalizedShippingForm, effectiveLat, effectiveLng]
  );

  const payloadDraft = useMemo(
    () => ({
      customer: {
        name: fullName,
        phone: phoneValue,
        address: shippingAddress,
      },
      paymentMethod,
      items: summaryItems.map((item) => ({
        lineId: item.lineId,
        cartItemId: item.cartItemId,
        productId: item.productId,
        variantKey: item.variantKey,
        qty: item.qty,
      })),
      couponCode: appliedCouponMeta?.code || undefined,
      useDefaultShipping,
      shippingDetails: useDefaultShipping ? undefined : shippingDetailsPayload,
    }),
    [
      fullName,
      phoneValue,
      shippingAddress,
      paymentMethod,
      summaryItems,
      appliedCouponMeta,
      useDefaultShipping,
      shippingDetailsPayload,
    ]
  );
  const checkoutPreviewData = checkoutPreviewQuery.data?.data;
  const hasCheckoutPreviewSnapshot =
    checkoutPreviewData && typeof checkoutPreviewData === "object";
  const rawCheckoutPreviewGroups = getRawCheckoutPreviewGroups(checkoutPreviewData);
  const rawCheckoutPreviewSummary = normalizeCheckoutPreviewSummary(
    checkoutPreviewData?.summary ?? null
  );
  const localCartSubtotalValue = summaryItems.reduce(
    (sum, item) => sum + Number(item.price || 0) * Number(item.qty || 0),
    0
  );
  const localCartTotalQty = summaryItems.reduce(
    (sum, item) => sum + Number(item.qty || 0),
    0
  );
  const localCartPreviewLines = summaryItems.map((item) =>
    normalizeCheckoutPreviewLine({
      lineId: item.lineId,
      cartItemId: item.cartItemId,
      productId: item.productId,
      variantId: item.variantId,
      storeSlug: item.storeSlug,
      variantKey: item.variantKey,
      variantSelections: item.variantSelections,
      qty: item.qty,
      price: item.price,
      lineTotal: Number(item.price || 0) * Number(item.qty || 0),
    })
  );
  const backendCartPreviewLines = rawCheckoutPreviewGroups
    .flatMap((group) =>
      (Array.isArray(group?.items) ? group.items : []).map((item) => ({
        ...item,
        storeSlug: item?.storeSlug ?? group?.storeSlug ?? group?.store?.slug ?? null,
      }))
    )
    .map((item) => normalizeCheckoutPreviewLine(item));
  const rawCheckoutPreviewItemsLength = rawCheckoutPreviewGroups.reduce(
    (sum, group) => sum + (Array.isArray(group?.items) ? group.items.length : 0),
    0
  );
  const rawCheckoutPreviewHasRenderableGroups = rawCheckoutPreviewGroups.some(
    (group) => Array.isArray(group?.items) && group.items.length > 0
  );
  const checkoutPreviewStatus = getCheckoutPreviewStatus({
    visibleLines: localCartPreviewLines,
    previewLines: backendCartPreviewLines,
    visibleSummary: {
      totalItems: localCartTotalQty,
      subtotalAmount: localCartSubtotalValue,
      shippingAmount: 0,
      grandTotal: localCartSubtotalValue,
    },
    previewSummary: rawCheckoutPreviewSummary,
    isBootstrapping:
      !hasHydrated ||
      !hasCartBootstrapInitialized ||
      isCartLoading ||
      isRemoteSyncing,
    isPreviewLoading: checkoutPreviewQuery.isLoading,
    previewError: checkoutPreviewQuery.isError,
    hasPreviewSnapshot: Boolean(hasCheckoutPreviewSnapshot),
    previewHasRenderableGroups: rawCheckoutPreviewHasRenderableGroups,
  });
  const checkoutPreviewInvalidItems = checkoutPreviewData?.invalidItems ?? [];
  const hasCheckoutPreviewInvalidItems = checkoutPreviewInvalidItems.length > 0;
  const hasCheckoutPreviewCartMismatch =
    checkoutPreviewStatus.isMismatch && !hasCheckoutPreviewInvalidItems;
  const checkoutPreviewGroups = hasCheckoutPreviewCartMismatch
    ? []
    : rawCheckoutPreviewGroups;
  const checkoutPreviewInvalidMessages = checkoutPreviewInvalidItems.map((item) => ({
    ...item,
    message: resolveInvalidCheckoutItemMessage(item),
  }));
  const checkoutPreviewSummary = hasCheckoutPreviewCartMismatch
    ? null
    : rawCheckoutPreviewSummary;
  const checkoutPreviewDisplayGroups = resolveCheckoutPreviewDisplayGroups({
    checkoutPreviewGroups,
    rawCheckoutPreviewGroups,
    summaryItems,
    checkoutPreviewSummary,
    canUseVisibleCartFallback:
      hasItems &&
      !checkoutPreviewQuery.isLoading,
  });
  const checkoutMode = checkoutPreviewData?.checkoutMode ?? "SINGLE_STORE";
  const singleStoreCheckoutGroup =
    checkoutMode === "SINGLE_STORE" && checkoutPreviewGroups.length === 1
      ? checkoutPreviewGroups[0]
      : null;
  const allAppliedStoreCoupons = useMemo(() => {
    const list = [];
    const seenStoreIds = new Set();

    (checkoutPreviewGroups || []).forEach((group) => {
      const storeKey = String(group.storeId);
      const appliedMeta = groupCouponStates?.[storeKey]?.appliedMeta ?? null;
      if (appliedMeta?.code) {
        const sId = Number(group.storeId);
        seenStoreIds.add(sId);
        list.push({
          storeId: sId,
          couponCode: String(appliedMeta.code).trim().toUpperCase(),
          discount: Number(appliedMeta.discount || appliedMeta.discountAmount || 0),
        });
      }
    });

    Object.values(appliedStoreCoupons || {}).forEach((c) => {
      if (c && c.code && c.storeId) {
        const sId = Number(c.storeId);
        if (!seenStoreIds.has(sId)) {
          seenStoreIds.add(sId);
          list.push({
            storeId: sId,
            couponCode: String(c.code).trim().toUpperCase(),
            discount: Number(c.discountAmount || c.discount || 0),
          });
        }
      }
    });

    return list;
  }, [checkoutPreviewGroups, groupCouponStates, appliedStoreCoupons]);

  const appliedGroupCoupons = allAppliedStoreCoupons;

  // Initialize and reactively synchronize shipping options per store group
  // whenever destination address, GPS coordinates, or package weight updates server rates
  useEffect(() => {
    if (!Array.isArray(checkoutPreviewDisplayGroups) || checkoutPreviewDisplayGroups.length === 0) return;
    setSelectedStoreShipping((prev) => {
      let changed = false;
      const next = { ...prev };
      checkoutPreviewDisplayGroups.forEach((group) => {
        const storeKey = String(group.storeId);
        const availableRates = Array.isArray(group.availableShippingRates)
          ? group.availableShippingRates
          : [];
        const defaultRate = group.defaultShippingOption || availableRates[0] || null;
        const weightKg = Number(group.totalPackageWeightKg || 1);

        if (group.isStoreNonPhysical) {
          const prevEntry = next[storeKey];
          if (!prevEntry || prevEntry.shippingFee !== 0) {
            next[storeKey] = {
              storeId: Number(group.storeId),
              courierCode: group.courierCode || (group.isStoreService ? "SERVICE" : "DIGITAL"),
              courierName: group.isStoreService ? "Layanan Langsung" : "Akses Digital",
              courierService: group.courierService || (group.isStoreService ? "DIRECT" : "INSTANT"),
              serviceName: group.isStoreService ? "Koordinasi Layanan" : "Akses Instan",
              shippingFee: 0,
              totalWeight: 0,
              estimate: "Instan",
              estimateEn: "Instant",
            };
            changed = true;
          }
          return;
        }

        const existing = next[storeKey];
        if (!existing) {
          if (defaultRate) {
            next[storeKey] = {
              storeId: Number(group.storeId),
              courierCode: defaultRate.courierCode || "JNE",
              courierName: defaultRate.courierName || "JNE Express",
              courierService: defaultRate.serviceCode || "REG",
              serviceName: defaultRate.serviceName || "Reguler (REG)",
              shippingFee: Number(defaultRate.shippingFee ?? 10000),
              totalWeight: weightKg,
              estimate: defaultRate.estimate || "2 - 3 Hari",
              estimateEn: defaultRate.estimateEn || "2 - 3 Business Days",
            };
          } else {
            next[storeKey] = {
              storeId: Number(group.storeId),
              courierCode: "JNE",
              courierName: "JNE Express",
              courierService: "REG",
              serviceName: "Reguler (REG)",
              shippingFee: 10000 * Math.max(1, Math.ceil(weightKg)),
              totalWeight: weightKg,
              estimate: "2 - 3 Hari",
              estimateEn: "2 - 3 Business Days",
            };
          }
          changed = true;
          return;
        }

        if (availableRates.length > 0) {
          const matchingFreshRate = availableRates.find(
            (r) =>
              String(r.courierCode || "").toUpperCase() ===
                String(existing.courierCode || "").toUpperCase() &&
              String(r.serviceCode || "").toUpperCase() ===
                String(existing.courierService || "").toUpperCase()
          );
          const targetRate = matchingFreshRate || defaultRate;
          if (targetRate) {
            const nextFee = Number(targetRate.shippingFee ?? 0);
            const nextCode = targetRate.courierCode || "JNE";
            const nextService = targetRate.serviceCode || "REG";
            const nextEstimate = targetRate.estimate || "2 - 3 Hari";
            if (
              existing.courierCode !== nextCode ||
              existing.courierService !== nextService ||
              Number(existing.shippingFee) !== nextFee ||
              Number(existing.totalWeight) !== weightKg ||
              existing.estimate !== nextEstimate
            ) {
              next[storeKey] = {
                storeId: Number(group.storeId),
                courierCode: nextCode,
                courierName: targetRate.courierName || nextCode,
                courierService: nextService,
                serviceName: targetRate.serviceName || nextService,
                shippingFee: nextFee,
                totalWeight: weightKg,
                estimate: nextEstimate,
                estimateEn: targetRate.estimateEn || "2 - 3 Business Days",
              };
              changed = true;
            }
          }
        }
      });
      return changed ? next : prev;
    });
  }, [checkoutPreviewDisplayGroups]);

  const handleSelectStoreShipping = useCallback((storeId, shippingOption) => {
    const storeKey = String(storeId);
    setSelectedStoreShipping((prev) => ({
      ...prev,
      [storeKey]: {
        storeId: Number(storeId),
        courierCode: shippingOption.courierCode || "JNE",
        courierName: shippingOption.courierName || "JNE Express",
        courierService: shippingOption.serviceCode || shippingOption.courierService || "REG",
        serviceName: shippingOption.serviceName || "Reguler (REG)",
        shippingFee: Number(shippingOption.shippingFee || 0),
        totalWeight: Number(shippingOption.weightKg || shippingOption.totalWeight || 1),
        estimate: shippingOption.estimate || "2 - 3 Hari",
        estimateEn: shippingOption.estimateEn || "2 - 3 Business Days",
      },
    }));
  }, []);

  const previewSubtotalValue = Number(checkoutPreviewSummary?.subtotalAmount);
  const previewShippingValue = Number(checkoutPreviewSummary?.shippingAmount);
  const previewGrandTotalValue = Number(checkoutPreviewSummary?.grandTotal);
  const subtotalValue = Number.isFinite(previewSubtotalValue)
    ? previewSubtotalValue
    : localCartSubtotalValue || Number(subtotal || 0);

  const calculatedShippingCost = useMemo(() => {
    if (!Array.isArray(checkoutPreviewDisplayGroups) || checkoutPreviewDisplayGroups.length === 0) {
      return Number.isFinite(previewShippingValue) ? previewShippingValue : fallbackShippingCost;
    }
    return checkoutPreviewDisplayGroups.reduce((sum, group) => {
      const storeKey = String(group.storeId);
      const selected = selectedStoreShipping[storeKey];
      if (selected && typeof selected.shippingFee === "number") {
        return sum + selected.shippingFee;
      }
      if (typeof group.shippingAmount === "number") {
        return sum + group.shippingAmount;
      }
      return sum + Number(group.defaultShippingOption?.shippingFee ?? 10000);
    }, 0);
  }, [checkoutPreviewDisplayGroups, selectedStoreShipping, previewShippingValue, fallbackShippingCost]);

  const shippingCost = calculatedShippingCost;

  const displayGroupsWithShipping = useMemo(() => {
    return (checkoutPreviewDisplayGroups || []).map((group) => {
      const storeKey = String(group.storeId);
      const selected = selectedStoreShipping[storeKey];
      const groupShippingFee =
        selected && typeof selected.shippingFee === "number"
          ? selected.shippingFee
          : Number(group.shippingAmount || group.defaultShippingOption?.shippingFee || 10000);
      return {
        ...group,
        shippingAmount: groupShippingFee,
        selectedShippingOption: selected || group.defaultShippingOption || null,
        totalAmount: Number(group.subtotalAmount || 0) + groupShippingFee,
      };
    });
  }, [checkoutPreviewDisplayGroups, selectedStoreShipping]);

  const groupDiscountValue = appliedGroupCoupons.reduce(
    (sum, entry) => sum + Number(entry?.discount || 0),
    0
  );
  const netSubtotalAfterStoreCoupons = Math.max(0, subtotalValue - groupDiscountValue);

  const effectivePlatformDiscount = useMemo(() => {
    if (!appliedPlatformCoupon) {
      return Math.min(netSubtotalAfterStoreCoupons, Number(totalPlatformDiscount || discount || 0));
    }
    const minSpend = Number(appliedPlatformCoupon.minSpend || 0);
    if (minSpend > 0 && netSubtotalAfterStoreCoupons < minSpend) {
      return 0;
    }
    const discountType = String(appliedPlatformCoupon.discountType || "").toLowerCase();
    const val = Number(appliedPlatformCoupon.discountValue ?? appliedPlatformCoupon.amount ?? 0);
    let calculated = 0;
    if (discountType === "percent" || discountType === "percentage") {
      calculated = Math.round((netSubtotalAfterStoreCoupons * val) / 100);
      const maxDiscount = Number(appliedPlatformCoupon.maxDiscount);
      if (Number.isFinite(maxDiscount) && maxDiscount > 0) {
        calculated = Math.min(calculated, maxDiscount);
      }
    } else {
      calculated = Number(
        appliedPlatformCoupon.discountAmount ??
          appliedPlatformCoupon.discountValue ??
          appliedPlatformCoupon.amount ??
          0
      );
    }
    return Math.min(netSubtotalAfterStoreCoupons, Math.max(0, calculated));
  }, [appliedPlatformCoupon, netSubtotalAfterStoreCoupons, totalPlatformDiscount, discount]);

  const discountValue = effectivePlatformDiscount + groupDiscountValue;
  const taxValue = 0;
  const total = Math.max(0, subtotalValue + shippingCost - discountValue);
  const previewHasPaymentBlocker = checkoutPreviewGroups.some(
    (group) => !group.paymentAvailable
  );
  const previewPaymentBlockerMessage = getCheckoutPaymentBlockerMessage(
    checkoutPreviewGroups
  );
  const couponBlocksSubmission =
    checkoutMode === "MULTI_STORE" &&
    Boolean(appliedCouponMeta?.code) &&
    !appliedPlatformCoupon;
  const hasGroupCouponLoading = checkoutPreviewGroups.some((group) => {
    const storeKey = String(group.storeId);
    return groupCouponStates?.[storeKey]?.status === "loading";
  });
  const previewBlocksPricingActions =
    hasCheckoutAuthHint &&
    hasItems &&
    !checkoutPreviewStatus.isReady;
  const isCheckoutSummaryReady = checkoutPreviewStatus.isReady;
  const checkoutSummaryGuardMessage = checkoutPreviewStatus.isMismatch
    ? hasCheckoutPreviewInvalidItems
      ? "Resolve checkout blockers before totals can be finalized."
      : "Latest checkout snapshot is refreshing. Totals below use the cart currently shown."
    : checkoutPreviewStatus.reason === "PREVIEW_ERROR"
      ? "Latest checkout snapshot is unavailable. Totals stay hidden until preview recovers."
      : "Waiting for the latest backend snapshot before showing checkout totals.";
  const isPlatformGatewaySelected =
    paymentOptionId === "duitku" ||
    paymentOptionId === "ipaymu" ||
    paymentOptionId === "platform_direct";
  const isPreviewBlockingSubmission =
    previewBlocksPricingActions ||
    (!checkoutPreviewQuery.isError &&
      ((!isPlatformGatewaySelected && previewHasPaymentBlocker) ||
        checkoutPreviewInvalidItems.length > 0));

  const isPlatformDirectEnabledInSettings = useMemo(() => {
    const availableMethods = Array.isArray(publicStoreSettings?.payments?.methods)
      ? publicStoreSettings.payments.methods
      : [];
    const availableCodes = availableMethods
      .map((method) => String(method?.code || "").trim().toUpperCase())
      .filter(Boolean);
    return (
      availableCodes.includes("PLATFORM_DIRECT") ||
      publicStoreSettings?.payments?.platformDirectEnabled === true
    );
  }, [publicStoreSettings]);

  const directPayChannelsQuery = useQuery({
    queryKey: ["direct-pay-channels"],
    queryFn: fetchDirectPayChannels,
    enabled: isPlatformDirectEnabledInSettings,
    staleTime: 5 * 60 * 1000,
    retry: 1,
  });

  const directPayChannels = useMemo(() => {
    const liveChannels = directPayChannelsQuery.data?.channels;
    if (Array.isArray(liveChannels) && liveChannels.length > 0) {
      return liveChannels;
    }
    const settingsChannels = publicStoreSettings?.payments?.platformDirectChannels;
    if (Array.isArray(settingsChannels) && settingsChannels.length > 0) {
      return settingsChannels;
    }
    return [];
  }, [directPayChannelsQuery.data, publicStoreSettings]);

  const directPayUniqueCodeEnabled = Boolean(
    directPayChannelsQuery.data?.uniqueCodeEnabled ??
      publicStoreSettings?.payments?.platformDirectUniqueCodeEnabled ??
      true
  );

  const isIpaymuEnabledInSettings = useMemo(() => {
    const availableMethods = Array.isArray(publicStoreSettings?.payments?.methods)
      ? publicStoreSettings.payments.methods
      : [];
    const availableCodes = availableMethods
      .map((method) => String(method?.code || "").trim().toUpperCase())
      .filter(Boolean);
    return (
      availableCodes.includes("IPAYMU") ||
      publicStoreSettings?.payments?.ipaymuEnabled === true
    );
  }, [publicStoreSettings]);

  const ipaymuChannelsQuery = useQuery({
    queryKey: ["ipaymu-payment-channels"],
    queryFn: fetchIpaymuPaymentChannels,
    enabled: isIpaymuEnabledInSettings,
    staleTime: 10 * 60 * 1000,
    retry: 1,
  });

  const ipaymuPaymentChannels = useMemo(() => {
    const liveChannels = ipaymuChannelsQuery.data?.channels;
    if (Array.isArray(liveChannels) && liveChannels.length > 0) {
      return liveChannels;
    }
    return FALLBACK_IPAYMU_CHANNELS;
  }, [ipaymuChannelsQuery.data]);

  const ipaymuCheckoutMode =
    String(
      ipaymuChannelsQuery.data?.checkoutMode ||
        publicStoreSettings?.payments?.ipaymuCheckoutMode ||
        "channel_select"
    )
      .trim()
      .toLowerCase() === "hosted_redirect"
      ? "hosted_redirect"
      : "channel_select";

  const paymentOptions = useMemo(() => {
    const availableMethods = Array.isArray(publicStoreSettings?.payments?.methods)
      ? publicStoreSettings.payments.methods
      : [];
    const availableCodes = availableMethods
      .map((method) => String(method?.code || "").trim().toUpperCase())
      .filter(Boolean);
    const hasDuitkuAvailabilitySignal =
      availableCodes.length > 0 ||
      typeof publicStoreSettings?.payments?.duitkuEnabled === "boolean";
    const isDuitkuAvailable = hasDuitkuAvailabilitySignal
      ? availableCodes.includes("DUITKU") || publicStoreSettings?.payments?.duitkuEnabled === true
      : false;

    const isIpaymuAvailable =
      availableCodes.includes("IPAYMU") ||
      publicStoreSettings?.payments?.ipaymuEnabled === true;

    const isPlatformDirectAvailable =
      (availableCodes.includes("PLATFORM_DIRECT") ||
        publicStoreSettings?.payments?.platformDirectEnabled === true) &&
      directPayChannels.length > 0;

    const allStoresManualPaymentReady =
      checkoutPreviewGroups.length > 0 &&
      checkoutPreviewGroups.every((group) => group?.paymentAvailable === true);

    const hasManualTransferAvailabilitySignal =
      availableCodes.length > 0 ||
      typeof publicStoreSettings?.payments?.manualTransferEnabled === "boolean";
    const isManualTransferAvailable =
      !isPlatformDirectAvailable &&
      (hasManualTransferAvailabilitySignal
        ? availableCodes.includes("MANUAL_QRIS") ||
          publicStoreSettings?.payments?.manualTransferEnabled === true
        : false) &&
      allStoresManualPaymentReady;

    const primaryGateway = String(
      publicStoreSettings?.payments?.primaryGateway || "DUITKU"
    )
      .trim()
      .toUpperCase();

    const filtered = PAYMENT_OPTIONS.filter((option) => {
      if (option.id === "platform_direct") return isPlatformDirectAvailable;
      if (option.id === "duitku") return isDuitkuAvailable;
      if (option.id === "ipaymu") return isIpaymuAvailable;
      if (option.id === "qris") return isManualTransferAvailable;
      return true;
    });

    // Order automatic gateways so the configured Primary Gateway appears first
    return filtered.sort((a, b) => {
      const rank = (id) => {
        if (id === "qris") return 40;
        if (primaryGateway === "PLATFORM_DIRECT") {
          if (id === "platform_direct") return 10;
          return id === "duitku" ? 20 : 30;
        }
        if (primaryGateway === "IPAYMU") {
          if (id === "ipaymu") return 10;
          return id === "duitku" ? 20 : 30;
        }
        if (id === "duitku") return 10;
        return id === "ipaymu" ? 20 : 30;
      };
      return rank(a.id) - rank(b.id);
    });
  }, [checkoutPreviewGroups, publicStoreSettings, directPayChannels]);
  const paymentMethodNotice = previewHasPaymentBlocker
    ? previewPaymentBlockerMessage ||
      "Payment is unavailable until every store has an active approved payment setup."
    : !isCheckoutSummaryReady
      ? "Payment methods appear after the latest backend checkout preview is ready."
      : "No active payment method is available for this cart.";

  // Exclusive switching handler: switching gateway clears the other gateway's sub-channel
  const handleSelectPaymentOption = useCallback((nextId) => {
    setPaymentOptionId(nextId);
    if (nextId !== "duitku") {
      setDuitkuPaymentMethod("");
    }
    if (nextId !== "ipaymu") {
      setIpaymuPaymentChannel("");
    }
    if (nextId !== "platform_direct") {
      setDirectChannelId("");
    }
    setError((prev) =>
      prev && (prev.includes("saluran pembayaran") || prev.includes("payment channel")) ? "" : prev
    );
  }, []);

  useEffect(() => {
    if (ipaymuCheckoutMode === "hosted_redirect" && ipaymuPaymentChannel) {
      setIpaymuPaymentChannel("");
    }
  }, [ipaymuCheckoutMode, ipaymuPaymentChannel]);

  // Synchronize selected iPaymu channel when live channel list arrives (e.g. fallback -> live code remap)
  useEffect(() => {
    if (!ipaymuPaymentChannel || !Array.isArray(ipaymuPaymentChannels) || ipaymuPaymentChannels.length === 0) {
      return;
    }
    const exactMatch = ipaymuPaymentChannels.some((opt) => opt.code === ipaymuPaymentChannel);
    if (exactMatch) return;
    const [methodPart, channelPart] = String(ipaymuPaymentChannel).toLowerCase().split(":");
    const remapped =
      ipaymuPaymentChannels.find(
        (opt) =>
          (methodPart === "qris" && opt.paymentMethod === "qris") ||
          (channelPart && opt.paymentChannel === channelPart)
      ) || null;
    setIpaymuPaymentChannel(remapped ? remapped.code : "");
  }, [ipaymuPaymentChannels, ipaymuPaymentChannel]);

  useEffect(() => {
    if (paymentOptions.length === 0) return;
    const hasSelected = paymentOptions.some((option) => option.id === paymentOptionId);
    if (hasSelected) return;
    handleSelectPaymentOption(paymentOptions[0].id);
  }, [paymentOptions, paymentOptionId, handleSelectPaymentOption]);

  const hasDuitkuChannelSelection =
    paymentOptionId !== "duitku" ||
    DUITKU_PAYMENT_METHOD_OPTIONS.some((option) => option.code === duitkuPaymentMethod);

  const hasIpaymuChannelSelection =
    paymentOptionId !== "ipaymu" ||
    ipaymuCheckoutMode === "hosted_redirect" ||
    ipaymuPaymentChannels.some((option) => option.code === ipaymuPaymentChannel);

  const hasDirectChannelSelection =
    paymentOptionId !== "platform_direct" ||
    directPayChannels.some((channel) => channel.id === directChannelId);

  const hasPaymentChannelSelection =
    hasDuitkuChannelSelection && hasIpaymuChannelSelection && hasDirectChannelSelection;

  const hasPaymentSelected = Boolean(
    paymentOptionId &&
      hasDuitkuChannelSelection &&
      hasIpaymuChannelSelection &&
      hasDirectChannelSelection
  );

  const hasAddressSelected = Boolean(
    selectedAddressId ||
    (shippingForm?.streetName && shippingForm?.province && shippingForm?.city)
  );

  const handleSelectDuitkuPaymentMethod = (code) => {
    setDuitkuPaymentMethod(code);
    if (error && (error.includes("saluran pembayaran") || error.includes("payment channel"))) {
      setError("");
    }
  };

  const handleSelectIpaymuPaymentChannel = (code) => {
    setIpaymuPaymentChannel(code);
    if (error && (error.includes("saluran pembayaran") || error.includes("payment channel"))) {
      setError("");
    }
  };

  const handleSelectDirectChannel = (id) => {
    setDirectChannelId(id);
    if (error && (error.includes("saluran pembayaran") || error.includes("payment channel"))) {
      setError("");
    }
  };

  const checkoutPreviewDebugSnapshot = useMemo(
    () => ({
      previewLoading: checkoutPreviewQuery.isLoading || checkoutPreviewQuery.isFetching,
      previewError: checkoutPreviewQuery.isError,
      previewReady: checkoutPreviewStatus.isReady,
      previewMismatch: checkoutPreviewStatus.isMismatch,
      mismatchReason: checkoutPreviewStatus.comparison?.reason || checkoutPreviewStatus.reason,
      disabledReason: isPreviewBlockingSubmission
        ? checkoutPreviewStatus.comparison?.reason || checkoutPreviewStatus.reason
        : couponBlocksSubmission
          ? "COUPON_SCOPE_BLOCKED"
          : null,
      canApplyCoupon: !previewBlocksPricingActions,
      canPlaceOrder: !isPreviewBlockingSubmission && !couponBlocksSubmission,
      visibleFingerprint: checkoutPreviewStatus.visibleFingerprint,
      previewFingerprint: checkoutPreviewStatus.previewFingerprint,
      visibleItemsNormalized: checkoutPreviewStatus.comparison?.visible || [],
      previewItemsNormalized: checkoutPreviewStatus.comparison?.preview || [],
      rawPreviewKeys:
        checkoutPreviewData && typeof checkoutPreviewData === "object"
          ? Object.keys(checkoutPreviewData)
          : [],
      rawPreviewSummary: rawCheckoutPreviewSummary,
      rawPreviewGroupsLength: rawCheckoutPreviewGroups.length,
      rawPreviewItemsLength: rawCheckoutPreviewItemsLength,
      lastPreviewRequestPayload: checkoutPreviewRequestPayload,
      lastPreviewResponseStatus:
        checkoutPreviewQuery.data?.__httpStatus ??
        checkoutPreviewQuery.error?.response?.status ??
        null,
    }),
    [
      checkoutPreviewData,
      checkoutPreviewQuery.data,
      checkoutPreviewQuery.error,
      checkoutPreviewQuery.isError,
      checkoutPreviewQuery.isFetching,
      checkoutPreviewQuery.isLoading,
      checkoutPreviewRequestPayload,
      checkoutPreviewStatus,
      couponBlocksSubmission,
      isPreviewBlockingSubmission,
      previewBlocksPricingActions,
      rawCheckoutPreviewGroups.length,
      rawCheckoutPreviewItemsLength,
      rawCheckoutPreviewSummary,
    ]
  );

  useEffect(() => {
    if (
      !hasCheckoutPreviewCartMismatch ||
      checkoutPreviewQuery.isFetching ||
      isCartLoading ||
      isRemoteSyncing
    ) {
      return undefined;
    }
    const timer = window.setTimeout(() => {
      void checkoutPreviewQuery.refetch();
    }, 700);
    return () => window.clearTimeout(timer);
  }, [
    checkoutPreviewQuery,
    hasCheckoutPreviewCartMismatch,
    isCartLoading,
    isRemoteSyncing,
  ]);

  useEffect(() => {
    if (!IS_CHECKOUT_PREVIEW_DEBUG_ENABLED || !hasCheckoutPreviewCartMismatch) return;
    console.debug("[checkout-preview-sync]", checkoutPreviewDebugSnapshot);
  }, [
    checkoutPreviewDebugSnapshot,
    hasCheckoutPreviewCartMismatch,
  ]);
  const scrollToFirstCheckoutInvalidItem = useCallback(() => {
    if (typeof document === "undefined") return;
    const invalidTarget =
      document.querySelector('[data-checkout-invalid-item="true"]') ||
      document.querySelector('[data-checkout-invalid-summary="true"]');
    if (invalidTarget && typeof invalidTarget.scrollIntoView === "function") {
      invalidTarget.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, []);
  const handleFocusCheckoutIssues = useCallback(() => {
    scrollToFirstCheckoutInvalidItem();
  }, [scrollToFirstCheckoutInvalidItem]);
  const applyAddressToCheckoutForm = (address) => {
    const normalized = toUserAddressPayload(address || {});
    const fullNameParts = splitFullName(normalized.fullName);
    const nextEmail = resolveAddressEmailAddress(address, user?.email);
    setFirstName(fullNameParts.firstName);
    setLastName(fullNameParts.lastName);
    setEmail(nextEmail);
    setPhone(normalized.phoneNumber);
    setFieldErrors((prev) => ({
      ...prev,
      firstName: "",
      lastName: "",
      phone: "",
      province: "",
      city: "",
      district: "",
      postalCode: "",
      streetName: "",
      houseNumber: "",
    }));
    setShippingForm((prev) => ({
      ...prev,
      province: normalized.province,
      city: normalized.city,
      district: normalized.district,
      postalCode: normalized.postalCode,
      streetName: normalized.streetName,
      building: normalized.building || "",
      houseNumber: normalized.houseNumber,
      otherDetails: normalized.otherDetails || "",
      markAs: normalized.markAs,
      lat: address?.lat ?? address?.latitude ?? prev?.lat ?? null,
      lng: address?.lng ?? address?.longitude ?? prev?.lng ?? null,
    }));
  };

  const loadDefaultAddress = async () => {
    setAddressStatus("");
    setIsAddressLoading(true);
    try {
      const defaultAddress = await getDefaultAddress();
      if (!defaultAddress) {
        setUseDefaultShipping(false);
        setAddressStatus("Default shipping address not found.");
        return null;
      }
      applyAddressToCheckoutForm(defaultAddress);
      setAddressStatus(
        "Default shipping address applied. Disable the toggle to edit manually."
      );
      return defaultAddress;
    } catch (requestError) {
      setUseDefaultShipping(false);
      setAddressStatus(
        requestError?.response?.data?.message ||
          "Failed to load default shipping address."
      );
      return null;
    } finally {
      setIsAddressLoading(false);
    }
  };

  const focusField = (ref) => {
    if (!ref?.current) return;
    ref.current.focus();
    ref.current.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const clearAppliedCoupon = (message = "", status = "idle") => {
    setDiscount(0);
    setAppliedCouponMeta(null);
    setCouponBaseline(null);
    setCouponStatus(status);
    setCouponMessage(message);
  };

  const clearGroupCoupon = (storeId, message = "", status = "idle", nextCode = null) => {
    const storeKey = String(storeId);
    setGroupCouponStates((prev) => ({
      ...prev,
      [storeKey]: {
        status,
        message,
        appliedMeta: null,
        baseline: null,
      },
    }));
    if (nextCode !== null) {
      setGroupCouponCodes((prev) => ({
        ...prev,
        [storeKey]: nextCode,
      }));
    }
  };

  const handleApplyCoupon = async () => {
    if (couponStatus === "loading") return;

    const code = couponCode.trim().toUpperCase();
    if (!code) {
      if (appliedCouponMeta?.code) {
        setCouponCode("");
        clearAppliedCoupon("Coupon removed.", "idle");
        return;
      }
      clearAppliedCoupon("Please enter coupon code.", "error");
      return;
    }

    if (previewBlocksPricingActions) {
      clearAppliedCoupon(
        "Checkout preview is still syncing. Wait for the latest totals before applying a coupon.",
        "error"
      );
      return;
    }

    if (checkoutMode === "MULTI_STORE") {
      clearAppliedCoupon(
        "Use the coupon field inside each store group during multi-store checkout.",
        "error"
      );
      return;
    }

    if (!singleStoreCheckoutGroup?.storeId && !singleStoreCheckoutGroup?.storeSlug) {
      clearAppliedCoupon("Store scope is still loading. Try again in a moment.", "error");
      return;
    }

    setCouponStatus("loading");
    setCouponMessage("");
    try {
      const quoted = await quoteStoreCoupon({
        code,
        subtotal: subtotalValue,
        shipping: shippingCost,
        storeId: singleStoreCheckoutGroup?.storeId,
        storeSlug: singleStoreCheckoutGroup?.storeSlug || undefined,
      });

      if (!quoted?.valid) {
        clearAppliedCoupon(
          resolveCouponReasonMessage(quoted?.reason, quoted?.minSpend),
          "error"
        );
        return;
      }

      const normalizedCode = String(quoted.code || code).trim().toUpperCase();
      const normalizedDiscount = Number(quoted.discount || 0);
      const normalizedTotal = Number(quoted.total || 0);
      setCouponCode(normalizedCode);
      setDiscount(Number.isFinite(normalizedDiscount) ? normalizedDiscount : 0);
      setAppliedCouponMeta({
        code: normalizedCode,
        discount: Number.isFinite(normalizedDiscount) ? normalizedDiscount : 0,
        discountType: quoted.discountType || "percent",
        discountValue: Number(quoted.discountValue || 0),
        minSpend: Number(quoted.minSpend || 0),
        scopeType: quoted.scopeType || null,
        storeId: Number.isFinite(Number(quoted.storeId)) ? Number(quoted.storeId) : null,
        total: Number.isFinite(normalizedTotal) ? normalizedTotal : 0,
      });
      setCouponBaseline({
        subtotal: subtotalValue,
        shipping: shippingCost,
      });
      setCouponStatus("applied");
      setCouponMessage(`Coupon ${normalizedCode} applied.`);
    } catch (err) {
      const serverMessage =
        typeof err?.response?.data?.message === "string"
          ? err.response.data.message
          : "";
      clearAppliedCoupon(serverMessage || GENERIC_ERROR, "error");
    }
  };

  const handleRemoveCoupon = () => {
    setCouponCode("");
    clearAppliedCoupon("Coupon removed.", "idle");
  };

  const handleApplyGroupCoupon = async (group) => {
    const storeId = Number(group?.storeId);
    const storeKey = String(storeId);
    const code = String(groupCouponCodes?.[storeKey] || "")
      .trim()
      .toUpperCase();
    const currentState = groupCouponStates?.[storeKey] || null;

    if (!storeId || currentState?.status === "loading") return;

    if (!code) {
      if (currentState?.appliedMeta?.code) {
        clearGroupCoupon(storeId, "Coupon removed.", "idle", "");
        return;
      }
      clearGroupCoupon(storeId, "Please enter coupon code.", "error");
      return;
    }

    if (previewBlocksPricingActions) {
      clearGroupCoupon(
        storeId,
        "Checkout preview is still syncing. Wait for the latest store totals before applying a coupon.",
        "error"
      );
      return;
    }

    setGroupCouponStates((prev) => ({
      ...prev,
      [storeKey]: {
        ...(prev?.[storeKey] || {}),
        status: "loading",
        message: "",
      },
    }));

    try {
      const quoted = await quoteStoreCoupon({
        code,
        subtotal: Number(group?.subtotalAmount || 0),
        shipping: Number(group?.shippingAmount || 0),
        storeId,
        storeSlug: group?.storeSlug || undefined,
      });

      if (!quoted?.valid) {
        clearGroupCoupon(
          storeId,
          resolveCouponReasonMessage(quoted?.reason, quoted?.minSpend),
          "error"
        );
        return;
      }

      if (String(quoted.scopeType || "").toUpperCase() !== "STORE") {
        clearGroupCoupon(
          storeId,
          "Only store-scoped coupons can be claimed inside a store group.",
          "error"
        );
        return;
      }

      const normalizedCode = String(quoted.code || code).trim().toUpperCase();
      const normalizedDiscount = Number(quoted.discount || 0);
      setGroupCouponCodes((prev) => ({
        ...prev,
        [storeKey]: normalizedCode,
      }));
      setGroupCouponStates((prev) => ({
        ...prev,
        [storeKey]: {
          status: "applied",
          message: `Coupon ${normalizedCode} applied to ${group.storeName}.`,
          appliedMeta: {
            code: normalizedCode,
            discount: Number.isFinite(normalizedDiscount) ? normalizedDiscount : 0,
            discountType: quoted.discountType || "percent",
            discountValue: Number(quoted.discountValue || 0),
            minSpend: Number(quoted.minSpend || 0),
            scopeType: quoted.scopeType || null,
            storeId: Number.isFinite(Number(quoted.storeId)) ? Number(quoted.storeId) : storeId,
            total: Number(quoted.total || 0),
          },
          baseline: {
            subtotal: Number(group?.subtotalAmount || 0),
            shipping: Number(group?.shippingAmount || 0),
          },
        },
      }));
    } catch (err) {
      const serverMessage =
        typeof err?.response?.data?.message === "string"
          ? err.response.data.message
          : "";
      clearGroupCoupon(storeId, serverMessage || GENERIC_ERROR, "error");
    }
  };

  const handleRemoveGroupCoupon = (storeId) => {
    clearGroupCoupon(storeId, "Coupon removed.", "idle", "");
  };

  useEffect(() => {
    if (!appliedCouponMeta || !couponBaseline) return;
    const hasSubtotalChanged = Number(couponBaseline.subtotal) !== Number(subtotalValue);
    if (!hasSubtotalChanged) return;

    clearAppliedCoupon("Cart updated. Please re-apply coupon.", "idle");
  }, [appliedCouponMeta, couponBaseline, subtotalValue]);

  useEffect(() => {
    if (!appliedCouponMeta?.code) return;
    if (appliedPlatformCoupon) return;
    if (checkoutMode !== "MULTI_STORE") return;
    clearAppliedCoupon(
      "Cart now spans multiple stores. Use the coupon field inside each store group.",
      "idle"
    );
  }, [appliedCouponMeta, appliedPlatformCoupon, checkoutMode]);

  useEffect(() => {
    if (Object.keys(groupCouponStates).length === 0) return;

    const groupsByStore = new Map(
      checkoutPreviewGroups.map((group) => [String(group.storeId), group])
    );

    setGroupCouponStates((prev) => {
      let changed = false;
      const next = { ...prev };

      Object.entries(prev).forEach(([storeKey, state]) => {
        if (!state?.appliedMeta || !state?.baseline) return;
        const group = groupsByStore.get(storeKey);
        if (!group) {
          next[storeKey] = {
            status: "idle",
            message: "Store group changed. Please re-apply coupon.",
            appliedMeta: null,
            baseline: null,
          };
          changed = true;
          return;
        }

        const baselineSubtotal = Number(state?.baseline?.subtotal || 0);
        const currentSubtotal = Number(group?.subtotalAmount || 0);
        if (baselineSubtotal === currentSubtotal) {
          return;
        }

        next[storeKey] = {
          status: "idle",
          message: "Store cart updated. Please re-apply coupon.",
          appliedMeta: null,
          baseline: null,
        };
        changed = true;
      });

      return changed ? next : prev;
    });
  }, [checkoutPreviewGroups]);

  useEffect(() => {
    if (!selectedAddressId) {
      const targetAddr =
        defaultAddress ||
        (savedAddresses.length > 0
          ? savedAddresses.find((a) => Boolean(a?.isPrimary)) || savedAddresses[0]
          : null);
      if (targetAddr?.id) {
        setSelectedAddressId(targetAddr.id);
        applyAddressToCheckoutForm(targetAddr);
      }
    } else {
      const current = savedAddresses.find(
        (a) => Number(a.id) === Number(selectedAddressId)
      );
      if (current && (!shippingForm?.province || !shippingForm?.streetName)) {
        applyAddressToCheckoutForm(current);
      }
    }
  }, [
    defaultAddress,
    savedAddresses,
    selectedAddressId,
    shippingForm?.province,
    shippingForm?.streetName,
  ]);

  const handleSelectAddress = (addr) => {
    if (!addr) return;
    setSelectedAddressId(addr.id);
    applyAddressToCheckoutForm(addr);
  };

  const handleSaveNewAddress = async (payload) => {
    const newAddr = await createAddress(payload);
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["user", "addresses"] }),
      queryClient.invalidateQueries({ queryKey: ["user", "addresses", "default"] }),
      queryClient.invalidateQueries({ queryKey: ["user-addresses"] }),
    ]);
    if (newAddr?.id) {
      setSelectedAddressId(newAddr.id);
      applyAddressToCheckoutForm(newAddr);
    }
    return newAddr;
  };

  const handleUpdateAddress = async (id, payload) => {
    const updated = await updateAddress(id, payload);
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["user", "addresses"] }),
      queryClient.invalidateQueries({ queryKey: ["user", "addresses", "default"] }),
      queryClient.invalidateQueries({ queryKey: ["user-addresses"] }),
    ]);
    if (selectedAddressId && Number(selectedAddressId) === Number(id)) {
      applyAddressToCheckoutForm(updated || payload);
    }
    return updated;
  };

  const handleSellerNoteChange = (storeKey, note) => {
    setSellerNotes((prev) => ({
      ...prev,
      [String(storeKey)]: note,
    }));
  };

  const handleApplyPlatformCoupon = (couponData) => {
    if (!couponData) return;
    const discountType = String(couponData.discountType || "").toLowerCase();
    const val = Number(couponData.discountValue ?? couponData.amount ?? 0);
    let calculated = 0;
    if (discountType === "percent" || discountType === "percentage") {
      calculated = Math.round((netSubtotalAfterStoreCoupons * val) / 100);
      const maxDiscount = Number(couponData.maxDiscount);
      if (Number.isFinite(maxDiscount) && maxDiscount > 0) {
        calculated = Math.min(calculated, maxDiscount);
      }
    } else {
      calculated = Number(couponData.discountAmount ?? couponData.discountValue ?? couponData.amount ?? 0);
    }
    calculated = Math.min(netSubtotalAfterStoreCoupons, Math.max(0, calculated));

    setAppliedPlatformCoupon(couponData);
    setTotalPlatformDiscount(calculated);
    setCouponCode(couponData.code);
    setDiscount(calculated);
    setAppliedCouponMeta(couponData);
    setCouponStatus("applied");
    setCouponMessage("Voucher diskon platform diterapkan");
  };

  const handleRemovePlatformCoupon = () => {
    setAppliedPlatformCoupon(null);
    setTotalPlatformDiscount(0);
    setCouponCode("");
    setDiscount(0);
    setAppliedCouponMeta(null);
    setCouponStatus("idle");
    setCouponMessage("");
  };

  const handleApplyStoreCouponModal = (store, couponData) => {
    if (!store || !couponData) return;
    const storeKey = String(store.storeId || store.key);
    const storeItems = store.items || [];
    const storeSubtotal = storeItems.reduce(
      (acc, it) => acc + (it.unitPrice || it.price || 0) * (it.quantity || it.qty || 1),
      0
    );

    const discountType = String(couponData.discountType || "").toLowerCase();
    const val = Number(couponData.discountValue ?? couponData.amount ?? 0);
    let discountAmount = 0;
    if (discountType === "percent" || discountType === "percentage") {
      discountAmount = Math.round((storeSubtotal * val) / 100);
      const maxDiscount = Number(couponData.maxDiscount);
      if (Number.isFinite(maxDiscount) && maxDiscount > 0) {
        discountAmount = Math.min(discountAmount, maxDiscount);
      }
    } else {
      discountAmount = Number(couponData.discountAmount ?? couponData.discountValue ?? couponData.amount ?? 0);
    }
    discountAmount = Math.min(storeSubtotal, Math.max(0, discountAmount));

    const enrichedCoupon = {
      ...couponData,
      storeId: store.storeId,
      discountAmount,
    };

    setAppliedStoreCoupons((prev) => ({
      ...prev,
      [storeKey]: enrichedCoupon,
      ...(store.key ? { [store.key]: enrichedCoupon } : {}),
      ...(store.storeSlug ? { [`slug:${store.storeSlug}`]: enrichedCoupon } : {}),
      ...(store.storeId ? { [`id:${store.storeId}`]: enrichedCoupon } : {}),
    }));
    setGroupCouponCodes((prev) => ({
      ...prev,
      [storeKey]: couponData.code,
    }));
    setGroupCouponStates((prev) => ({
      ...prev,
      [storeKey]: {
        status: "applied",
        message: "Voucher toko diterapkan",
        appliedMeta: {
          code: couponData.code,
          discount: discountAmount,
          ...enrichedCoupon,
        },
        baseline: {
          subtotal: Number(storeSubtotal || 0),
          shipping: 0,
        },
      },
    }));
  };

  const handleRemoveStoreCouponModal = (store) => {
    if (!store) return;
    const storeKey = String(store.storeId || store.key);
    setAppliedStoreCoupons((prev) => {
      const next = { ...prev };
      delete next[storeKey];
      if (store.key) delete next[store.key];
      if (store.storeSlug) delete next[`slug:${store.storeSlug}`];
      if (store.storeId) delete next[`id:${store.storeId}`];
      return next;
    });
    setGroupCouponCodes((prev) => {
      const next = { ...prev };
      delete next[storeKey];
      return next;
    });
    clearGroupCoupon(storeKey, "", "idle", "");
  };

  const handleQtyDecrement = (item) => {
    const currentQty = Math.max(1, Number(item.qty ?? 1));
    if (currentQty <= 1) return;
    updateCartItem(item, currentQty - 1);
  };

  const handleQtyIncrement = (item) => {
    const currentQty = Math.max(1, Number(item.qty ?? 1));
    const stockValue = Number(item.stock);
    const stock = Number.isFinite(stockValue) && stockValue >= 0 ? stockValue : null;
    const nextQty = stock !== null ? Math.min(stock, currentQty + 1) : currentQty + 1;
    if (nextQty <= currentQty) return;
    updateCartItem(item, nextQty);
  };

  const handleReselectVariant = useCallback(
    (item, invalidItem) => {
      const productId = Number(item?.productId ?? invalidItem?.productId);
      if (!Number.isFinite(productId) || productId <= 0) return;
      navigate(`/product/${encodeURIComponent(String(productId))}`, {
        state: buildVariantRecoveryState(item, invalidItem, "/checkout"),
      });
    },
    [navigate]
  );

  const handleToggleDefaultShipping = async () => {
    if (!resolveHasAuthHint()) {
      navigate(
        "/auth/login",
        {
          replace: true,
          state: buildLoginRedirectState({
            from: "/checkout",
            authNotice: CHECKOUT_LOGIN_REQUIRED_NOTICE,
            postLoginState,
          }),
        }
      );
      return;
    }
    if (isAddressLoading) return;
    if (useDefaultShipping) {
      setUseDefaultShipping(false);
      setAddressStatus("");
      return;
    }
    setUseDefaultShipping(true);
    await loadDefaultAddress();
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitLockRef.current || isSubmitting) {
      return;
    }

    const hasAuthHint = resolveHasAuthHint();
    if (!hasAuthHint) {
      navigate(
        "/auth/login",
        {
          replace: true,
          state: buildLoginRedirectState({
            from: "/checkout",
            authNotice: CHECKOUT_LOGIN_REQUIRED_NOTICE,
            postLoginState,
          }),
        }
      );
      return;
    }

    if (checkoutPreviewInvalidItems.length > 0) {
      setError("Fix the highlighted items before continuing.");
      if (typeof window !== "undefined") {
        window.requestAnimationFrame(() => {
          scrollToFirstCheckoutInvalidItem();
        });
      }
      return;
    }

    if (previewBlocksPricingActions) {
      setError(
        "Checkout preview is still syncing with the latest cart data. Wait for the latest snapshot before placing the order."
      );
      if (typeof window !== "undefined") {
        window.requestAnimationFrame(() => {
          scrollToFirstCheckoutInvalidItem();
        });
      }
      return;
    }

    setError("");
    setFieldErrors({
      firstName: "",
      lastName: "",
      phone: "",
      province: "",
      city: "",
      district: "",
      postalCode: "",
      streetName: "",
      houseNumber: "",
    });

    const needsPhysicalOrOnsiteAddress = (() => {
      const allCheckoutItems = (displayGroupsWithShipping || [])
        .flatMap((g) => (Array.isArray(g?.items) ? g.items : []))
        .concat(summaryItems || []);
      if (allCheckoutItems.length === 0) return true;
      return allCheckoutItems.some((it) => {
        const pType = String(it?.productType || it?.raw?.productType || "physical").toLowerCase();
        if (pType === "physical") return true;
        if (pType === "service") {
          const deliveryType = String(
            it?.serviceDeliveryType || it?.raw?.serviceDeliveryType || "online"
          ).toLowerCase();
          return deliveryType === "onsite";
        }
        return false;
      });
    })();

    const effectiveFirstName =
      String(firstName || "").trim() ||
      (!needsPhysicalOrOnsiteAddress ? String(user?.name || "Customer").trim() : "");
    const effectiveLastName = String(lastName || "").trim() || effectiveFirstName || "-";
    const effectivePhoneValue =
      phoneValue ||
      (!needsPhysicalOrOnsiteAddress
        ? String(user?.phoneNumber || user?.phone || "08000000000").trim()
        : "");
    const effectiveHouseNumber = String(shippingForm?.houseNumber || "").trim() || "-";

    const requiredShippingFields = {
      province: String(shippingForm?.province || "").trim(),
      city: String(shippingForm?.city || "").trim(),
      district: String(shippingForm?.district || "").trim(),
      postalCode: String(shippingForm?.postalCode || "").trim(),
      streetName: String(shippingForm?.streetName || "").trim(),
      houseNumber: effectiveHouseNumber,
    };

    if (
      needsPhysicalOrOnsiteAddress &&
      !selectedAddressId &&
      (!requiredShippingFields.province || !requiredShippingFields.streetName)
    ) {
      const msg = isIndo
        ? "Silakan pilih atau tambahkan alamat pengiriman terlebih dahulu."
        : "Please select or add a delivery address first.";
      setError(msg);
      toast.error(msg);
      const addrBox = document.querySelector(".co26-shopee-address-box");
      if (addrBox) {
        addrBox.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      return;
    }

    if (
      needsPhysicalOrOnsiteAddress &&
      (!effectiveFirstName ||
        !effectivePhoneValue ||
        !requiredShippingFields.province ||
        !requiredShippingFields.city ||
        !requiredShippingFields.district ||
        !requiredShippingFields.postalCode ||
        !requiredShippingFields.streetName)
    ) {
      const msg = isIndo
        ? "Silakan lengkapi alamat pengiriman Anda terlebih dahulu."
        : "Please complete your delivery address first.";
      setError(msg);
      toast.error(msg);
      const nextErrors = {
        firstName: effectiveFirstName ? "" : (isIndo ? "Nama harus diisi." : "First name is required."),
        lastName: "",
        phone: effectivePhoneValue ? "" : (isIndo ? "Nomor telepon harus diisi." : "Phone is required."),
        province: requiredShippingFields.province ? "" : (isIndo ? "Provinsi harus diisi." : "Province is required."),
        city: requiredShippingFields.city ? "" : (isIndo ? "Kota/Kabupaten harus diisi." : "City/Regency is required."),
        district: requiredShippingFields.district ? "" : (isIndo ? "Kecamatan harus diisi." : "Subdistrict is required."),
        postalCode: requiredShippingFields.postalCode ? "" : (isIndo ? "Kode pos harus diisi." : "Postal code is required."),
        streetName: requiredShippingFields.streetName ? "" : (isIndo ? "Nama jalan harus diisi." : "Street name is required."),
        houseNumber: "",
      };
      setFieldErrors(nextErrors);
      const addrBox = document.querySelector(".co26-shopee-address-box");
      if (addrBox) {
        addrBox.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      return;
    }

    if (needsPhysicalOrOnsiteAddress && !/^\d{5}$/.test(requiredShippingFields.postalCode)) {
      const msg = isIndo ? "Kode pos harus 5 digit angka." : "Postal code must be 5 digits.";
      setError(msg);
      toast.error(msg);
      setFieldErrors((prev) => ({
        ...prev,
        postalCode: msg,
      }));
      const addrBox = document.querySelector(".co26-shopee-address-box");
      if (addrBox) {
        addrBox.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      return;
    }

    const customerAddressString =
      shippingAddress ||
      (needsPhysicalOrOnsiteAddress
        ? `${requiredShippingFields.streetName}${effectiveHouseNumber && effectiveHouseNumber !== "-" ? ` No. ${effectiveHouseNumber}` : ""}, ${requiredShippingFields.district}, ${requiredShippingFields.city}, ${requiredShippingFields.province} ${requiredShippingFields.postalCode}`
        : "Digital / Online Fulfillment");

    const parsedCustomer = checkoutCustomerSchema.safeParse({
      name: buildFullName(effectiveFirstName, effectiveLastName),
      phone: effectivePhoneValue,
      address: customerAddressString,
    });
    if (!parsedCustomer.success) {
      const msg = isIndo
        ? "Silakan periksa kembali data pembeli dan alamat pengiriman."
        : "Please check your customer details and shipping address.";
      setError(msg);
      toast.error(msg);
      return;
    }

    if (activeCartItems.length === 0) {
      const emptyMsg = isIndo ? "Keranjang belanja Anda kosong." : "Your cart is empty.";
      setError(emptyMsg);
      toast.error(emptyMsg);
      return;
    }

    if (couponBlocksSubmission) {
      const cMsg = isIndo
        ? "Kupon berlaku per toko. Gunakan kupon di grup toko masing-masing."
        : "Order-level coupon only supports single-store checkout. Use store-group coupons for multi-store carts.";
      setError(cMsg);
      toast.error(cMsg);
      return;
    }

    if (!hasPaymentChannelSelection) {
      const channelMsg = isIndo
        ? "Silakan pilih salah satu saluran pembayaran terlebih dahulu."
        : "Please choose a payment channel.";
      setError(channelMsg);
      toast.error(channelMsg);
      const el = document.getElementById("checkout-payment-section");
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      return;
    }

    submitLockRef.current = true;
    setIsSubmitting(true);
    try {
      const customerNotes = Object.entries(sellerNotes)
        .filter(([_, note]) => note && typeof note === "string" && note.trim())
        .map(([sId, note]) => `[Toko ${sId}]: ${note.trim()}`)
        .join("; ");

      const groupShipping = checkoutPreviewDisplayGroups.map((group) => {
        const storeKey = String(group.storeId);
        const selected = selectedStoreShipping[storeKey];
        return {
          storeId: Number(group.storeId),
          courierCode: selected?.courierCode || group.courierCode || "JNE",
          courierService: selected?.courierService || group.courierService || "REG",
          shippingFee:
            typeof selected?.shippingFee === "number"
              ? selected.shippingFee
              : Number(group.shippingAmount || 10000),
          totalWeight: Number(selected?.totalWeight || group.totalPackageWeightKg || 1),
        };
      });

      const selectedIpaymuChannelObj =
        paymentOptionId === "ipaymu" && ipaymuPaymentChannel
          ? ipaymuPaymentChannels.find((ch) => ch.code === ipaymuPaymentChannel) || null
          : null;

      const submitPayload = {
        ...(isSelectiveCheckout && checkoutSelectedCartItemIds?.length
          ? { selectedCartItemIds: checkoutSelectedCartItemIds }
          : {}),
        ...(isSelectiveCheckout && checkoutSelectedLineIds?.length
          ? { selectedLineIds: checkoutSelectedLineIds }
          : {}),
        customer: {
          ...parsedCustomer.data,
          notes: customerNotes || parsedCustomer.data.notes || undefined,
        },
        couponCode: appliedPlatformCoupon?.code || appliedCouponMeta?.code || undefined,
        groupCoupons:
          allAppliedStoreCoupons.length > 0
            ? allAppliedStoreCoupons.map((entry) => ({
                storeId: Number(entry.storeId),
                couponCode: String(entry.couponCode),
              }))
            : undefined,
        groupShipping,
        useDefaultShipping,
        shippingDetails: useDefaultShipping ? undefined : shippingDetailsPayload,
        paymentMethod:
          paymentOptionId === "platform_direct"
            ? "PLATFORM_DIRECT"
            : paymentOptionId === "ipaymu"
              ? "IPAYMU"
              : paymentOptionId === "duitku"
                ? "DUITKU"
                : "QRIS",
        duitkuPaymentMethod: paymentOptionId === "duitku" ? duitkuPaymentMethod : undefined,
        ipaymuPaymentMethod:
          paymentOptionId === "ipaymu" &&
          ipaymuCheckoutMode !== "hosted_redirect" &&
          selectedIpaymuChannelObj?.paymentMethod
            ? selectedIpaymuChannelObj.paymentMethod
            : undefined,
        ipaymuPaymentChannel:
          paymentOptionId === "ipaymu" &&
          ipaymuCheckoutMode !== "hosted_redirect" &&
          ipaymuPaymentChannel
            ? selectedIpaymuChannelObj?.paymentChannel || ipaymuPaymentChannel
            : undefined,
        directChannelId:
          paymentOptionId === "platform_direct" && directChannelId
            ? directChannelId
            : undefined,
      };
      const checkoutRequestSignature = JSON.stringify({
        items: summaryItems
          .map((item) => ({
            lineId: String(item.lineId),
            cartItemId: Number(item.cartItemId || 0),
            productId: Number(item.productId),
            variantKey: item.variantKey || null,
            qty: Number(item.qty),
          }))
          .sort((left, right) => String(left.lineId).localeCompare(String(right.lineId))),
        couponCode: submitPayload.couponCode || null,
        groupCoupons: Array.isArray(submitPayload.groupCoupons)
          ? [...submitPayload.groupCoupons].sort(
              (left, right) => Number(left.storeId) - Number(right.storeId)
            )
          : [],
        groupShipping: Array.isArray(submitPayload.groupShipping)
          ? [...submitPayload.groupShipping].sort(
              (left, right) => Number(left.storeId) - Number(right.storeId)
            )
          : [],
        useDefaultShipping: submitPayload.useDefaultShipping === true,
        shippingDetails: submitPayload.shippingDetails || null,
        customer: submitPayload.customer || null,
        paymentMethod: submitPayload.paymentMethod || null,
        duitkuPaymentMethod: submitPayload.duitkuPaymentMethod || null,
        ipaymuPaymentMethod: submitPayload.ipaymuPaymentMethod || null,
        ipaymuPaymentChannel: submitPayload.ipaymuPaymentChannel || null,
        directChannelId: submitPayload.directChannelId || null,
      });
      const checkoutRequestKey = getCheckoutRequestKeyForSignature(checkoutRequestSignature);
      void preloadAccountPaymentRoute();
      const response = await createMultiStoreCheckoutOrder({
        ...submitPayload,
        checkoutRequestKey,
      });
      const result = resolveOrderPayload(response);
      const resolvedOrderId =
        result?.orderId != null
          ? String(result.orderId)
          : result?.id != null
            ? String(result.id)
            : "";
      if (!resolvedOrderId) {
        throw new Error("Checkout completed without an order id.");
      }
      const rawOrderNo =
        result?.orderNumber ||
        result?.compactOrderNo ||
        result?.orderRef ||
        result?.ref ||
        result?.invoiceNo;
      const canonicalOrderNumber = formatCompactOrderNumber(
        rawOrderNo,
        resolvedOrderId,
        result?.createdAt || new Date()
      );
      const resolvedOrderRef =
        canonicalOrderNumber ||
        resolvePublicOrderReference(
          result?.invoiceNo,
          result?.ref,
          result?.invoice,
          result?.orderRef
        ) ||
        resolvedOrderId;
      const paymentParams = new URLSearchParams();
      paymentParams.set("checkoutCreated", "true");
      if (resolvedOrderRef) {
        paymentParams.set("ref", resolvedOrderRef);
      }
      if (paymentOptionId === "platform_direct") {
        paymentParams.set("directPay", "1");
      }
      const isIpaymuDirectResponse =
        paymentOptionId === "ipaymu" &&
        (Boolean(result?.ipaymuDirectInstruction) || !result?.paymentUrl);
      if (isIpaymuDirectResponse) {
        paymentParams.set("ipaymuDirect", "1");
      }
      const fallbackPaymentUrl = `/user/my-orders/${resolvedOrderId}/payment?${paymentParams.toString()}`;
      const nextPaymentUrl = result?.paymentUrl ? result.paymentUrl : fallbackPaymentUrl;
      const orderInfo = {
        orderId: resolvedOrderId,
        orderRef: canonicalOrderNumber || resolvedOrderRef,
        orderNumber: canonicalOrderNumber,
        compactOrderNo: canonicalOrderNumber,
        amount: Number(result?.amount || result?.total || total || 0),
        provider:
          paymentOptionId === "platform_direct"
            ? "PLATFORM_DIRECT"
            : paymentOptionId === "ipaymu"
              ? "IPAYMU"
              : paymentOptionId === "duitku"
                ? "DUITKU"
                : "QRIS",
        paymentMethod: duitkuPaymentMethod,
        ipaymuChannel: ipaymuPaymentChannel,
        directChannelId,
        paymentUrl: nextPaymentUrl,
        createdAt: result?.createdAt || new Date(),
      };
      clearCheckoutRequestKeyForSignature(checkoutRequestSignature);
      if (isSelectiveCheckout) {
        void refreshCart(false);
      } else {
        clearCart();
      }
      queryClient.setQueryData(["account", "order", "payment", resolvedOrderId], response);
      if (result?.directSession) {
        queryClient.setQueryData(["account", "order", "direct-session", resolvedOrderId], {
          orderId: Number(resolvedOrderId),
          orderPaymentStatus: "UNPAID",
          allowManualProofFallback: true,
          session: result.directSession,
        });
      }
      void queryClient
        .invalidateQueries({
          queryKey: ["account", "orders", "my"],
        })
        .catch(() => {});

      if (
        (paymentOptionId === "platform_direct" && !result?.paymentUrl) ||
        isIpaymuDirectResponse ||
        paymentOptionId === "qris"
      ) {
        navigate(fallbackPaymentUrl, { replace: true });
      } else {
        setCreatedOrderInfo(orderInfo);
        setPaymentRedirectUrl(nextPaymentUrl);
      }
    } catch (err) {
      const data = err?.response?.data;
      const serverMessage =
        typeof data?.message === "string" && data.message.trim()
          ? data.message.trim()
          : "";
      if (err?.response?.status === 401) {
        navigate(
          "/auth/login",
          {
            replace: true,
            state: buildLoginRedirectState({
              from: "/checkout",
              authNotice: CHECKOUT_LOGIN_REQUIRED_NOTICE,
              postLoginState,
            }),
          }
        );
        return;
      }
      let finalErrMsg = "";
      if (err?.response?.status === 409 && data?.code === "CHECKOUT_IDEMPOTENCY_IN_PROGRESS") {
        finalErrMsg =
          serverMessage ||
          (isIndo
            ? "Pesanan Anda sedang diproses. Mohon tunggu beberapa saat dan periksa menu Pesanan Saya."
            : "Your checkout is still being processed. Please wait a moment and try again. If the order completed, check My Orders.");
      } else if (err?.response?.status === 409 && Array.isArray(data?.data?.invalidItems)) {
        finalErrMsg = resolveCheckoutSubmitErrorMessage(data, serverMessage);
      } else if (
        err?.response?.status === 409 &&
        (Array.isArray(data?.data?.groups) ||
          data?.data?.coupon ||
          Number.isFinite(Number(data?.data?.available)) ||
          Number.isFinite(Number(data?.data?.requested)))
      ) {
        finalErrMsg = resolveCheckoutSubmitErrorMessage(data, serverMessage);
      } else if (err?.response?.status === 400 && Array.isArray(data?.missing)) {
        clearCart();
        finalErrMsg = isIndo
          ? "Produk dalam keranjang tidak lagi tersedia. Silakan pilih kembali."
          : "Cart items are no longer available. Please add them again.";
        setTimeout(() => navigate("/search"), 800);
      } else {
        finalErrMsg =
          serverMessage ||
          (isIndo
            ? "Gagal memproses pesanan. Silakan periksa kembali metode pembayaran atau alamat pengiriman Anda."
            : ORDER_FAILED);
      }
      setError(finalErrMsg);
      toast.error(finalErrMsg);
      const alertEl =
        document.querySelector(".co26-shopee-alert") ||
        document.getElementById("checkout-payment-section") ||
        document.querySelector(".co26-shopee-top-header");
      if (alertEl) {
        alertEl.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    } finally {
      submitLockRef.current = false;
      setIsSubmitting(false);
    }
  };

  const checkout2026ViewModel = createCheckout2026ViewModel({
    preview: {
      ...checkoutPreviewData,
      groups: displayGroupsWithShipping,
      summary: {
        ...(checkoutPreviewData?.summary || {}),
        ...(checkoutPreviewSummary || {}),
        subtotalAmount: subtotalValue,
        shippingAmount: shippingCost,
        discountAmount: discountValue,
        taxAmount: taxValue,
        grandTotal: total,
      },
      invalidItems: checkoutPreviewInvalidMessages,
      previewReady: isCheckoutSummaryReady || (hasItems && summaryItems.length > 0),
      previewLoading: checkoutPreviewQuery.isLoading || checkoutPreviewQuery.isFetching,
      previewError: checkoutPreviewQuery.isError
        ? "The latest checkout preview is unavailable. Please wait and try again."
        : null,
      paymentReady:
        hasItems &&
        paymentOptions.length > 0 &&
        (!previewHasPaymentBlocker || isPlatformGatewaySelected),
    },
    cartItems: summaryItems,
    couponCode,
  });

  return (
    <CheckoutErrorBoundary>
      <Checkout2026View
        viewModel={checkout2026ViewModel}
        copy={checkoutCopy}
        isIndo={isIndo}
        lang={lang}
        form={{
          firstName,
          lastName,
          email,
          phone,
          shipping: shippingForm,
          errors: fieldErrors,
          useSavedAddress: useDefaultShipping,
          lockAddress: lockAddressFields,
          paymentOptionId,
          setPaymentOptionId: handleSelectPaymentOption,
          paymentOptions,
          duitkuPaymentMethod,
          setDuitkuPaymentMethod: handleSelectDuitkuPaymentMethod,
          duitkuPaymentMethods: DUITKU_PAYMENT_METHOD_OPTIONS,
          ipaymuPaymentChannel,
          setIpaymuPaymentChannel: handleSelectIpaymuPaymentChannel,
          ipaymuPaymentChannels,
          ipaymuCheckoutMode,
          ipaymuChannelsLoading: ipaymuChannelsQuery.isLoading,
          directChannelId,
          setDirectChannelId: handleSelectDirectChannel,
          directPayChannels,
          directPayUniqueCodeEnabled,
          directPayChannelsLoading: directPayChannelsQuery.isLoading,
        }}
        options={{
          provinces: provinceOptions,
          cities: cityOptions,
          districts: districtOptions,
        }}
        refs={{
          firstName: firstNameRef,
          phone: phoneRef,
          province: provinceRef,
          streetName: streetNameRef,
        }}
        status={{
          loading: showCheckoutSkeleton,
          redirectUrl: paymentRedirectUrl,
          createdOrder: createdOrderInfo,
          hasItems,
          submitting: isSubmitting,
          cartSyncing: isRemoteSyncing,
          addressLoading: isAddressLoading,
          addressMessage: addressStatus,
          authHint: !user,
          error,
          previewBlocked: previewBlocksPricingActions,
          submitDisabled:
            isRemoteSyncing ||
            couponStatus === "loading" ||
            hasGroupCouponLoading ||
            isPreviewBlockingSubmission ||
            couponBlocksSubmission ||
            !hasPaymentSelected ||
            (checkout2026ViewModel.needsShippingAddress && !hasAddressSelected),
          submitMessage: (checkout2026ViewModel.needsShippingAddress && !hasAddressSelected)
            ? (isIndo ? "Pilih alamat pengiriman terlebih dahulu." : "Select a shipping address first.")
            : !hasPaymentSelected
              ? (isIndo ? "Pilih salah satu saluran pembayaran." : "Choose a payment channel.")
              : isPreviewBlockingSubmission
                ? (!isPlatformGatewaySelected && previewHasPaymentBlocker)
                  ? (isIndo ? "Pembayaran tidak tersedia untuk toko ini." : "Payment is unavailable for one or more stores.")
                  : checkoutPreviewInvalidItems.length > 0
                    ? (isIndo ? "Periksa produk yang disorot sebelum memesan." : "Resolve invalid items before placing this order.")
                    : (isIndo ? "Menunggu pratinjau checkout..." : "Waiting for checkout preview...")
                : couponBlocksSubmission
                  ? (isIndo ? "Gunakan kupon di grup toko masing-masing." : "Apply coupons inside their matching store group.")
                  : "",
        }}
        coupons={{
          code: couponCode,
          status: couponStatus,
          message: couponMessage,
          groups: Object.fromEntries(
            (Array.isArray(checkoutPreviewDisplayGroups) ? checkoutPreviewDisplayGroups : []).map((group) => {
              const key = String(group?.storeId || "");
              return [key, {
                code: groupCouponCodes[key] || "",
                status: groupCouponStates[key]?.status || "idle",
                message: groupCouponStates[key]?.message || "",
              }];
            })
          ),
          onChange: setCouponCode,
          onApply: handleApplyCoupon,
          onRemove: handleRemoveCoupon,
          onGroupChange: (storeId, value) =>
            setGroupCouponCodes((current) => ({ ...current, [String(storeId)]: value })),
          onGroupApply: handleApplyGroupCoupon,
          onGroupRemove: handleRemoveGroupCoupon,
        }}
        formatMoney={formatCurrency}
        savedAddresses={savedAddresses}
        selectedAddressId={selectedAddressId}
        onSelectAddress={handleSelectAddress}
        onSaveNewAddress={handleSaveNewAddress}
        onUpdateAddress={handleUpdateAddress}
        sellerNotes={sellerNotes}
        onSellerNoteChange={handleSellerNoteChange}
        appliedPlatformCoupon={appliedPlatformCoupon}
        totalPlatformDiscount={totalPlatformDiscount}
        onApplyPlatformCoupon={handleApplyPlatformCoupon}
        onRemovePlatformCoupon={handleRemovePlatformCoupon}
        appliedStoreCoupons={appliedStoreCoupons}
        onApplyStoreCoupon={handleApplyStoreCouponModal}
        onRemoveStoreCoupon={handleRemoveStoreCouponModal}
        selectedStoreShipping={selectedStoreShipping}
        onSelectStoreShipping={handleSelectStoreShipping}
        onFieldChange={(field, value) => {
          if (field === "firstName") setFirstName(value);
          if (field === "lastName") setLastName(value);
          if (field === "email") setEmail(value);
          if (field === "phone") setPhone(value);
        }}
        onShippingChange={(field, value) => {
          setShippingForm((current) => ({
            ...current,
            [field]: value,
            ...(field === "province" ? { city: "", district: "" } : {}),
            ...(field === "city" ? { district: "" } : {}),
          }));
        }}
        onToggleSavedAddress={handleToggleDefaultShipping}
        onDecrease={(item) => handleQtyDecrement(item.raw || item)}
        onIncrease={(item) => handleQtyIncrement(item.raw || item)}
        onSetItemQty={(item, nextQty) => updateCartItem(item.raw || item, nextQty)}
        onRemove={(item) => removeCartItem(item.raw || item)}
        onReselectVariant={(item, invalidItem) =>
          handleReselectVariant(item.raw || item, invalidItem)
        }
        onSubmit={handleSubmit}
        onBackToCart={() => navigate("/cart")}
      />
    </CheckoutErrorBoundary>
  );

}
