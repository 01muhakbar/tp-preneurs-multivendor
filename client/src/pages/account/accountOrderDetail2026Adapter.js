import { getBuyerShipmentPresentation } from "../../utils/buyerShipmentPresentation.js";
import { formatCurrency } from "../../utils/format.js";
import { getGroupedPaymentReadModel } from "../../utils/groupedPaymentReadModel.ts";
import {
  getFirstEnabledOrderContractAction,
  getOrderContractSummary,
} from "../../utils/orderContract.ts";
import { getOrderTruthStatus } from "../../utils/orderTruth.js";
import { getOrderItemVariantLines } from "../../utils/orderVariantPresentation.js";
import { resolvePublicOrderReference } from "../../utils/publicOrderReference.js";
import { normalizeShipmentList } from "../../utils/shipmentReadModel.ts";
import { normalizeStoreOrderTrackingFor2026 } from "../store/storeOrderTracking2026Adapter.js";
import { buildOfficialCourierTrackingUrl } from "../../utils/standaloneShippingEngine.js";
import {
  getSplitOperationalBuyerAction,
  getSplitOperationalPayment,
  getSplitOperationalShipment,
  getSplitOperationalStatusSummary,
} from "../../utils/splitOperationalTruth.ts";

export const DUITKU_PAYMENT_METHODS = [
  // QRIS
  {
    code: "SP",
    label: "QRIS ShopeePay",
    category: "qris",
    categoryLabel: "QRIS (Instan Semua Bank & E-Wallet)",
    badge: "Instan",
    desc: "Scan via BCA, Mandiri, BRI, BNI, GoPay, OVO, Dana, ShopeePay",
  },
  {
    code: "NQ",
    label: "QRIS Nobu",
    category: "qris",
    categoryLabel: "QRIS (Instan Semua Bank & E-Wallet)",
    desc: "Scan QRIS via mobile banking atau e-wallet apa saja",
  },
  {
    code: "GQ",
    label: "QRIS Gudang Voucher",
    category: "qris",
    categoryLabel: "QRIS (Instan Semua Bank & E-Wallet)",
    desc: "Pembayaran instan QRIS multi-channel",
  },
  // Virtual Account
  {
    code: "BC",
    label: "BCA Virtual Account",
    category: "va",
    categoryLabel: "Virtual Account (Verifikasi Otomatis 24 Jam)",
    badge: "Otomatis",
    desc: "BCA Mobile, myBCA, KlikBCA, ATM BCA",
  },
  {
    code: "I1",
    label: "BNI Virtual Account",
    category: "va",
    categoryLabel: "Virtual Account (Verifikasi Otomatis 24 Jam)",
    desc: "BNI Mobile Banking, Internet Banking, ATM BNI",
  },
  {
    code: "BR",
    label: "BRI Virtual Account",
    category: "va",
    categoryLabel: "Virtual Account (Verifikasi Otomatis 24 Jam)",
    desc: "BRImo, Internet Banking BRI, ATM BRI",
  },
  {
    code: "M2",
    label: "Mandiri Virtual Account",
    category: "va",
    categoryLabel: "Virtual Account (Verifikasi Otomatis 24 Jam)",
    desc: "Livin' by Mandiri, ATM Mandiri, Mandiri Internet",
  },
  {
    code: "BT",
    label: "Permata Virtual Account",
    category: "va",
    categoryLabel: "Virtual Account (Verifikasi Otomatis 24 Jam)",
    desc: "PermataMobile X, ATM Permata, ATM Bersama",
  },
  {
    code: "B1",
    label: "CIMB Niaga Virtual Account",
    category: "va",
    categoryLabel: "Virtual Account (Verifikasi Otomatis 24 Jam)",
    desc: "OCTO Mobile, OCTO Clicks, ATM CIMB Niaga",
  },
  {
    code: "BV",
    label: "BSI Virtual Account",
    category: "va",
    categoryLabel: "Virtual Account (Verifikasi Otomatis 24 Jam)",
    desc: "BSI Mobile, BSI Net Banking, ATM BSI",
  },
  // E-Wallet
  {
    code: "DA",
    label: "DANA",
    category: "ewallet",
    categoryLabel: "E-Wallet",
    desc: "Pembayaran langsung via aplikasi DANA",
  },
  {
    code: "OV",
    label: "OVO",
    category: "ewallet",
    categoryLabel: "E-Wallet",
    desc: "Push notification pembayaran ke aplikasi OVO",
  },
  // Retail
  {
    code: "IR",
    label: "Indomaret",
    category: "retail",
    categoryLabel: "Gerai Retail",
    desc: "Bayar tunai di kasir gerai Indomaret seluruh Indonesia",
  },
];

const asObject = (value) =>
  value && typeof value === "object" && !Array.isArray(value) ? value : {};

const asArray = (value) => (Array.isArray(value) ? value : []);

const asNumber = (value, fallback = 0) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const text = (value, fallback = "") => {
  const normalized = String(value ?? "").trim();
  return normalized || fallback;
};

const normalizeCode = (value, fallback = "UNKNOWN") =>
  text(value, fallback).toUpperCase().replace(/\s+/g, "_");

const titleCase = (value, fallback = "") =>
  text(value, fallback)
    .toLowerCase()
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());

export const slugifyStoreName = (value) =>
  String(value || "")
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");

export const formatWhatsAppDigits = (raw) => {
  const normalized = String(raw || "").trim();
  if (!normalized) return "";
  let digits = normalized.replace(/\D/g, "");
  if (!digits || digits.length < 5) return "";
  if (digits.startsWith("0")) {
    digits = "62" + digits.slice(1);
  } else if (digits.startsWith("8") && digits.length >= 9 && digits.length <= 13) {
    digits = "62" + digits;
  }
  return digits;
};

export const extractWhatsAppDigitsFromUrlOrPhone = (value) => {
  const str = String(value || "").trim();
  if (!str) return "";
  if (/^https?:\/\//i.test(str)) {
    try {
      const url = new URL(str);
      if (url.hostname.includes("wa.me")) {
        const pathPart = url.pathname.replace(/^\//, "").split("/")[0] || "";
        return formatWhatsAppDigits(pathPart);
      }
      if (url.hostname.includes("whatsapp.com")) {
        const phone = url.searchParams.get("phone") || "";
        return formatWhatsAppDigits(phone);
      }
    } catch {
      // fallback
    }
  }
  return formatWhatsAppDigits(str);
};

export const formatOrderDateForWhatsApp = (rawDate, isIndo = true) => {
  if (!rawDate) return isIndo ? "Hari ini" : "Today";
  try {
    const d = new Date(rawDate);
    if (Number.isNaN(d.getTime())) return isIndo ? "Hari ini" : "Today";
    const day = d.getDate();
    const monthsId = [
      "Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
      "Jul", "Agu", "Sep", "Okt", "Nov", "Des"
    ];
    const monthsEn = [
      "Jan", "Feb", "Mar", "Apr", "May", "Jun",
      "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
    ];
    const month = (isIndo ? monthsId : monthsEn)[d.getMonth()];
    const year = d.getFullYear();
    const hours = String(d.getHours()).padStart(2, "0");
    const minutes = String(d.getMinutes()).padStart(2, "0");
    return isIndo
      ? `${day} ${month} ${year}, ${hours}:${minutes} WIB`
      : `${day} ${month} ${year}, ${hours}:${minutes}`;
  } catch {
    return isIndo ? "Hari ini" : "Today";
  }
};

export const formatItemsForWhatsApp = (items = [], totalAmount = 0, isIndo = true) => {
  if (!Array.isArray(items) || items.length === 0) {
    return `• ${isIndo ? "Produk Pesanan" : "Ordered Product"} - ${formatCurrency(totalAmount)}`;
  }
  return items
    .slice(0, 5)
    .map((item) => {
      const name = String(item.name || (isIndo ? "Produk" : "Product")).trim();
      const variant = item.variant && item.variant !== "Standard item" ? ` (${item.variant})` : "";
      const qty = item.quantity || 1;
      const price = formatCurrency(item.totalPrice || item.price || 0);
      return `• ${name}${variant} x${qty} - ${price}`;
    })
    .concat(
      items.length > 5
        ? [`• ... ${isIndo ? `dan ${items.length - 5} produk lainnya` : `and ${items.length - 5} more items`}`]
        : []
    )
    .join("\n");
};

export const normalizeWhatsAppOrderStatusKey = (statusValue = "") => {
  const s = String(statusValue || "").trim().toLowerCase();
  if (!s) return "to_pack";
  if (/cancel|batal|fail|expire|void/.test(s)) return "cancelled";
  if (/return|refund|kembali/.test(s)) return "returns";
  if (/unpaid|pending|belum.*bayar|menunggu.*bayar/.test(s)) return "unpaid";
  if (/complete|selesai|delivered|tiba/.test(s)) return "completed";
  if (/ship|kirim|in_transit|transit/.test(s)) return "shipping";
  if (/pack|kemas|processing|ready/.test(s)) return "to_pack";
  return "to_pack";
};

export const buildSellerWhatsAppOrderMessage = ({
  storeName = "",
  orderNo = "",
  orderDate = null,
  paymentMethod = "",
  totalAmount = 0,
  items = [],
  isIndo = true,
  orderStatus = "",
  status = "",
  courier = "",
  trackingNumber = "",
  returnReason = "",
  returnNotes = "",
}) => {
  const storeDisplay = storeName ? `*${storeName}*` : (isIndo ? "Penjual" : "Seller");
  const formattedDate = formatOrderDateForWhatsApp(orderDate, isIndo);
  const formattedItems = formatItemsForWhatsApp(items, totalAmount, isIndo);
  const formattedTotal = formatCurrency(totalAmount);
  const methodDisplay =
    paymentMethod && paymentMethod !== "-" ? paymentMethod : isIndo ? "Transfer / Online" : "Online Payment";
  const orderRefDisplay = orderNo || "-";
  const statusKey = normalizeWhatsAppOrderStatusKey(orderStatus || status);

  if (isIndo) {
    if (statusKey === "unpaid") {
      return (
`Halo Admin ${storeDisplay} 👋,

Saya pembeli di TP Preneurs ingin menanyakan pesanan saya yang *BELUM DIBAYAR* (Menunggu Pembayaran):

📦 *No. Pesanan:* ${orderRefDisplay}
📅 *Tanggal Pesanan:* ${formattedDate}
💳 *Metode Pembayaran:* ${methodDisplay}
💵 *Total Tagihan:* ${formattedTotal} *(Menunggu Pembayaran)*
🚚 *Status:* Belum Bayar

🛍️ *Detail Produk:*
${formattedItems}

Halo Kak, saya ingin konfirmasi terkait pembayaran pesanan ini. Mohon infonya ya Kak jika ada panduan pembayaran atau kendala sebelum batas waktu berakhir. Terima kasih banyak! 🙏`
      );
    }

    if (statusKey === "shipping") {
      const trackingExtra = (courier || trackingNumber)
        ? `\n🏷️ *Kurir / No. Resi:* ${[courier, trackingNumber].filter(Boolean).join(" - ")}`
        : "";
      return (
`Halo Admin ${storeDisplay} 👋,

Saya pembeli di TP Preneurs ingin menanyakan pesanan saya yang sedang *DIKIRIM*:

📦 *No. Pesanan:* ${orderRefDisplay}
📅 *Tanggal Pesanan:* ${formattedDate}
💳 *Metode Pembayaran:* ${methodDisplay}
💵 *Total Pembayaran:* ${formattedTotal} *(Lunas)*
🚚 *Status:* Sedang Dikirim (Dalam Perjalanan)${trackingExtra}

🛍️ *Detail Produk:*
${formattedItems}

Halo Kak, saya ingin menanyakan informasi pengiriman paket pesanan ini. Mohon bantuannya untuk update posisi kurir atau estimasi tiba paket ya Kak. Terima kasih banyak! 🙏`
      );
    }

    if (statusKey === "completed") {
      return (
`Halo Admin ${storeDisplay} 👋,

Saya pembeli di TP Preneurs ingin mengonfirmasi pesanan saya yang telah *SELESAI*:

📦 *No. Pesanan:* ${orderRefDisplay}
📅 *Tanggal Pesanan:* ${formattedDate}
💳 *Metode Pembayaran:* ${methodDisplay}
💵 *Total Pembayaran:* ${formattedTotal} *(Lunas)*
🚚 *Status:* Pesanan Selesai (Diterima)

🛍️ *Detail Produk:*
${formattedItems}

Halo Kak, paket pesanan telah saya terima dengan baik. Terima kasih banyak atas pelayanan yang memuaskan dan produk yang berkualitas! 🙏✨`
      );
    }

    if (statusKey === "returns") {
      const returnDetails = [
        returnReason ? `⚠️ *Alasan Pengembalian:* ${returnReason}` : "",
        returnNotes && returnNotes !== "-" ? `📝 *Catatan:* ${returnNotes}` : "",
      ].filter(Boolean).join("\n");
      const returnExtra = returnDetails ? `\n${returnDetails}\n` : "";
      return (
`Halo Admin ${storeDisplay} 👋,

Saya pembeli di TP Preneurs ingin berkonsultasi mengenai *PENGEMBALIAN BARANG / DANA* untuk pesanan berikut:

📦 *No. Pesanan:* ${orderRefDisplay}
📅 *Tanggal Pesanan:* ${formattedDate}
💳 *Metode Pembayaran:* ${methodDisplay}
💵 *Total Pembayaran:* ${formattedTotal}
🚚 *Status:* Pengajuan Pengembalian (Return / Refund)${returnExtra}

🛍️ *Detail Produk:*
${formattedItems}

Halo Kak, saya ingin berkonsultasi mengenai prosedur pengembalian untuk pesanan ini. Mohon bantuannya untuk arahan solusi dan proses verifikasinya ya Kak. Terima kasih banyak! 🙏`
      );
    }

    if (statusKey === "cancelled") {
      return (
`Halo Admin ${storeDisplay} 👋,

Saya pembeli di TP Preneurs ingin menanyakan pesanan saya yang *DIBATALKAN*:

📦 *No. Pesanan:* ${orderRefDisplay}
📅 *Tanggal Pesanan:* ${formattedDate}
💳 *Metode Pembayaran:* ${methodDisplay}
💵 *Total Tagihan:* ${formattedTotal}
🚚 *Status:* Pesanan Dibatalkan

🛍️ *Detail Produk:*
${formattedItems}

Halo Kak, pesanan saya tercatat dibatalkan. Saya ingin menanyakan informasi terkait status pembatalan ini (atau pemesanan ulang produk). Mohon bantuannya ya Kak. Terima kasih banyak! 🙏`
      );
    }

    // Default: "to_pack" (Dikemas)
    return (
`Halo Admin ${storeDisplay} 👋,

Saya pembeli di TP Preneurs ingin menanyakan pesanan saya yang sedang *DIKEMAS*:

📦 *No. Pesanan:* ${orderRefDisplay}
📅 *Tanggal Pesanan:* ${formattedDate}
💳 *Metode Pembayaran:* ${methodDisplay}
💵 *Total Pembayaran:* ${formattedTotal} *(Lunas)*
🚚 *Status:* Sedang Dikemas (Diproses Penjual)

🛍️ *Detail Produk:*
${formattedItems}

Halo Kak, pembayaran pesanan saya sudah berhasil. Mohon bantuannya untuk memproses pesanan dan mengabari perkiraan waktu penyerahan ke kurir ya Kak. Terima kasih banyak! 🙏`
    );
  }

  // English templates
  if (statusKey === "unpaid") {
    return (
`Hello Admin ${storeDisplay} 👋,

I am a buyer on TP Preneurs inquiring about my *UNPAID ORDER* (Awaiting Payment):

📦 *Order No:* ${orderRefDisplay}
📅 *Order Date:* ${formattedDate}
💳 *Payment Method:* ${methodDisplay}
💵 *Total Due:* ${formattedTotal} *(Awaiting Payment)*
🚚 *Status:* Unpaid

🛍️ *Product Details:*
${formattedItems}

Hello, I would like to confirm payment details for this order. Please let me know if there are any instructions before the payment timeout. Thank you very much! 🙏`
    );
  }

  if (statusKey === "shipping") {
    const trackingExtraEn = (courier || trackingNumber)
      ? `\n🏷️ *Courier / Tracking No:* ${[courier, trackingNumber].filter(Boolean).join(" - ")}`
      : "";
    return (
`Hello Admin ${storeDisplay} 👋,

I am a buyer on TP Preneurs inquiring about my order *IN TRANSIT*:

📦 *Order No:* ${orderRefDisplay}
📅 *Order Date:* ${formattedDate}
💳 *Payment Method:* ${methodDisplay}
💵 *Total Payment:* ${formattedTotal} *(Paid)*
🚚 *Status:* In Transit (Shipped)${trackingExtraEn}

🛍️ *Product Details:*
${formattedItems}

Hello, I would like to check on the delivery progress of this order. Please assist me with any tracking updates or estimated delivery time. Thank you very much! 🙏`
    );
  }

  if (statusKey === "completed") {
    return (
`Hello Admin ${storeDisplay} 👋,

I am a buyer on TP Preneurs regarding my *COMPLETED ORDER*:

📦 *Order No:* ${orderRefDisplay}
📅 *Order Date:* ${formattedDate}
💳 *Payment Method:* ${methodDisplay}
💵 *Total Payment:* ${formattedTotal} *(Paid)*
🚚 *Status:* Order Completed (Received)

🛍️ *Product Details:*
${formattedItems}

Hello, I have safely received my ordered package. Thank you very much for the great service and quality products! 🙏✨`
    );
  }

  if (statusKey === "returns") {
    const returnDetailsEn = [
      returnReason ? `⚠️ *Return Reason:* ${returnReason}` : "",
      returnNotes && returnNotes !== "-" ? `📝 *Notes:* ${returnNotes}` : "",
    ].filter(Boolean).join("\n");
    const returnExtraEn = returnDetailsEn ? `\n${returnDetailsEn}\n` : "";
    return (
`Hello Admin ${storeDisplay} 👋,

I am a buyer on TP Preneurs regarding a *RETURN / REFUND REQUEST* for the following order:

📦 *Order No:* ${orderRefDisplay}
📅 *Order Date:* ${formattedDate}
💳 *Payment Method:* ${methodDisplay}
💵 *Total Payment:* ${formattedTotal}
🚚 *Status:* Return / Refund Request${returnExtraEn}

🛍️ *Product Details:*
${formattedItems}

Hello, I would like to consult regarding the return/refund procedure for this order. Please guide me through the resolution and verification steps. Thank you very much! 🙏`
    );
  }

  if (statusKey === "cancelled") {
    return (
`Hello Admin ${storeDisplay} 👋,

I am a buyer on TP Preneurs inquiring about my *CANCELLED ORDER*:

📦 *Order No:* ${orderRefDisplay}
📅 *Order Date:* ${formattedDate}
💳 *Payment Method:* ${methodDisplay}
💵 *Total Due:* ${formattedTotal}
🚚 *Status:* Order Cancelled

🛍️ *Product Details:*
${formattedItems}

Hello, my order was marked as cancelled. I would like to ask regarding this cancellation (or how to place a new order). Please assist me with this. Thank you very much! 🙏`
    );
  }

  // Default: "to_pack" (Being Packed)
  return (
`Hello Admin ${storeDisplay} 👋,

I am a buyer on TP Preneurs inquiring about my order that is *BEING PACKED*:

📦 *Order No:* ${orderRefDisplay}
📅 *Order Date:* ${formattedDate}
💳 *Payment Method:* ${methodDisplay}
💵 *Total Payment:* ${formattedTotal} *(Paid)*
🚚 *Status:* Being Packed (Processing)

🛍️ *Product Details:*
${formattedItems}

Hello, my payment has been completed. Please help to pack and let me know the estimated dispatch schedule. Thank you very much! 🙏`
  );
};

export const buildStoreWhatsAppUrl = ({
  whatsappNumber,
  storePhone,
  orderRef = "",
  storeName = "",
  orderDate = null,
  paymentMethod = "",
  totalAmount = 0,
  items = [],
  isIndo = true,
  fallbackPhone = "08218866824",
  orderStatus = "",
  status = "",
  courier = "",
  trackingNumber = "",
  returnReason = "",
  returnNotes = "",
}) => {
  const targetPhone =
    extractWhatsAppDigitsFromUrlOrPhone(whatsappNumber) ||
    extractWhatsAppDigitsFromUrlOrPhone(storePhone) ||
    extractWhatsAppDigitsFromUrlOrPhone(fallbackPhone) ||
    "628218866824";

  const message = buildSellerWhatsAppOrderMessage({
    storeName,
    orderNo: orderRef,
    orderDate,
    paymentMethod,
    totalAmount,
    items,
    isIndo,
    orderStatus: orderStatus || status,
    courier,
    trackingNumber,
    returnReason,
    returnNotes,
  });

  return `https://wa.me/${targetPhone}?text=${encodeURIComponent(message)}`;
};

export const formatCompactOrderNumber = (invoiceNo, orderId, createdAt) => {
  const raw = String(invoiceNo || "").trim();
  if (!raw && !orderId) return "-";

  if (/^TP-\d{6}-\w+/i.test(raw)) return raw;

  const d = createdAt ? new Date(createdAt) : null;
  const dateStr =
    d && !Number.isNaN(d.getTime())
      ? `${String(d.getFullYear()).slice(-2)}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`
      : "261104";

  const numPart = orderId
    ? String(orderId).padStart(4, "0")
    : raw.replace(/[^A-Za-z0-9]/g, "").slice(-4) || "0001";

  return `TP-${dateStr}-${numPart}`;
};

export const formatDateTime = (value, isIndo = false) => {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  const locale = isIndo ? "id-ID" : "en-US";
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
};

export const formatDateOnly = (value, isIndo = false) => {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  const locale = isIndo ? "id-ID" : "en-US";
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
  }).format(date);
};

const KNOWN_TONES = new Set([
  "emerald",
  "amber",
  "sky",
  "teal",
  "indigo",
  "rose",
  "orange",
  "stone",
  "slate",
  "success",
  "warning",
  "danger",
  "blue",
  "neutral",
]);

const normalizeTone = (value, fallback = "neutral") => {
  const tone = text(value, fallback).toLowerCase();
  return KNOWN_TONES.has(tone) ? tone : fallback;
};

const resolveTone = (codeValue, labelValue, fallbackTone) => {
  const code = normalizeCode(codeValue, "");
  const label = text(labelValue).toLowerCase();
  const combined = `${code} ${label}`;

  if (/paid|done|delivered|complete|completed|success|approved|final/.test(combined)) {
    return "success";
  }
  if (/packed|shipped|shipping|transit|processing|ready/.test(combined)) {
    return "blue";
  }
  if (/pending|awaiting|review|unpaid|created/.test(combined)) {
    return "warning";
  }
  if (/failed|rejected|expired|cancel|void|returned/.test(combined)) {
    return "danger";
  }

  const tone = normalizeTone(fallbackTone, "neutral");
  if (["emerald", "teal", "success"].includes(tone)) return "success";
  if (["sky", "indigo", "blue"].includes(tone)) return "blue";
  if (["amber", "orange", "warning"].includes(tone)) return "warning";
  if (["rose", "danger"].includes(tone)) return "danger";
  return "neutral";
};

const conciseStatusLabel = (codeValue, labelValue, fallback = "Unknown") => {
  const code = normalizeCode(codeValue, "");
  const label = text(labelValue, fallback);
  if (/DELIVERED|COMPLETE|COMPLETED/.test(code) || /delivered|complete/.test(label.toLowerCase())) {
    return "Delivered";
  }
  if (/PAID|APPROVED/.test(code) || /paid|approved/.test(label.toLowerCase())) {
    return "Payment Done";
  }
  if (/SHIPPED|IN_TRANSIT|SHIPPING/.test(code) || /shipped|transit|shipping/.test(label.toLowerCase())) {
    return "Shipped";
  }
  if (/PACKED/.test(code) || /packed/.test(label.toLowerCase())) {
    return "Packed";
  }
  if (/READY/.test(code) || /ready|processing/.test(label.toLowerCase())) {
    return "Ready";
  }
  if (/CANCEL/.test(code) || /cancel/.test(label.toLowerCase())) {
    return "Cancelled";
  }
  return label;
};

const normalizeStatus = (code, meta, fallbackLabel = "Unknown") => {
  const source = asObject(meta);
  const normalizedCode = normalizeCode(source.code || code, "UNKNOWN");
  const rawLabel = text(source.label, fallbackLabel || titleCase(normalizedCode));
  const label = conciseStatusLabel(normalizedCode, rawLabel, fallbackLabel);
  return {
    code: normalizedCode,
    label,
    rawLabel,
    tone: resolveTone(normalizedCode, rawLabel, source.tone),
    description: text(source.description),
    isFinal: Boolean(source.isFinal),
  };
};

const normalizeCheckoutMode = (value, storeCount = 0) => {
  const code = normalizeCode(value, storeCount > 1 ? "MULTI_STORE" : "SINGLE_STORE");
  if (code === "SINGLE_STORE") return { code, label: "Single Store" };
  if (code === "MULTI_STORE") return { code, label: "Multi Store" };
  return { code, label: titleCase(code, "Order") };
};

const normalizeMoney = (value) => {
  const amount = asNumber(value, 0);
  return {
    amount,
    display: formatCurrency(amount),
  };
};

const normalizeItem = (value, index, storeInfo = {}) => {
  const item = asObject(value);
  const quantity = asNumber(item.quantity ?? item.qty, 1);
  const unitPrice = asNumber(
    item.price ??
    item.unitPrice ??
    item.unit_price ??
    item.priceSnapshot ??
    item.price_snapshot ??
    (item.totalPrice && quantity ? item.totalPrice / quantity : 0) ??
    (item.lineTotal && quantity ? item.lineTotal / quantity : 0),
    0
  );
  const lineTotal = asNumber(
    item.lineTotal ?? item.totalPrice ?? item.line_total,
    unitPrice * quantity
  );
  const variant = text(
    item.variantLabel ||
    item.variant ||
    item.variantKey ||
    item.variant_label ||
    (Array.isArray(item.variantLines) ? item.variantLines.join(", ") : "") ||
    "Standard"
  );
  const productType = String(
    item.productType ||
    item.product_type ||
    item.productTypeSnapshot ||
    item.product?.productType ||
    item.product?.seo?.productType ||
    "physical"
  ).toLowerCase();
  const isDigital = productType === "digital" || Boolean(item.isDigital);
  const digitalAssetUrl = text(
    item.digitalAssetUrl ||
    item.digital_asset_url ||
    item.product?.digitalAssetUrl ||
    item.product?.seo?.digitalAssetUrl
  );

  return {
    id: text(item.id ?? item.productId ?? `${storeInfo.storeId || "item"}-${index}`),
    productId: item.productId ?? item.product_id ?? item.product?.id ?? null,
    storeId: item.storeId ?? storeInfo.storeId ?? null,
    storeName: text(item.storeName || storeInfo.storeName),
    name: text(item.name || item.productName || item.product?.name, "Product"),
    image: text(item.imageUrl || item.image),
    quantity,
    price: unitPrice,
    unitPrice,
    unitPriceDisplay: formatCurrency(unitPrice),
    totalPrice: lineTotal,
    lineTotal,
    lineTotalDisplay: formatCurrency(lineTotal),
    variant,
    variantLabel: variant,
    variantLines: getOrderItemVariantLines(item),
    isReviewed: Boolean(item.isReviewed),
    reviewId: asNumber(item.reviewId, null),
    rating: asNumber(item.rating, null),
    productType,
    isDigital,
    digitalAssetUrl,
  };
};

const eventCopy = (codeValue, fallbackNote) => {
  const code = normalizeCode(codeValue, "");
  if (/DELIVERED|COMPLETE/.test(code)) return "Package delivered.";
  if (/SHIPPED|IN_TRANSIT|IN_DELIVERY|SHIPPING/.test(code)) return "Package on the way.";
  if (/PACKED/.test(code)) return "Packed and ready.";
  if (/WAITING|PENDING|UNPAID/.test(code)) return "Waiting for payment.";
  if (/READY|PAID|CONFIRMED|PROCESSING|SUCCESS/.test(code)) return "Payment confirmed.";
  return text(fallbackNote, "Shipment updated.");
};

const normalizeTimelineEvent = (eventValue, index, shipmentStatus = null) => {
  const event = asObject(eventValue);
  const eventCode = event.status || event.eventType || shipmentStatus?.code;
  const eventMeta = event.statusMeta || event.eventMeta || null;
  const status = normalizeStatus(
    eventCode,
    eventMeta,
    text(event.eventLabel || event.label || shipmentStatus?.label, "Shipment update")
  );
  const happenedAt = event.happenedAt || event.occurredAt || event.createdAt || null;
  return {
    id: text(event.eventId ?? event.id ?? `${status.code}-${index}`),
    code: status.code,
    label: status.label,
    note: eventCopy(status.code, event.note || event.eventDescription || status.description),
    happenedAt,
    happenedAtDisplay: formatDateTime(happenedAt),
    tone: status.tone,
  };
};

const normalizeShipment = (value, index) => {
  const shipment = asObject(value);
  const presentation = getBuyerShipmentPresentation(
    shipment.shipmentStatus,
    shipment.shipmentStatusMeta
  );
  const status = normalizeStatus(
    shipment.shipmentStatus,
    {
      ...asObject(shipment.shipmentStatusMeta),
      label: presentation.label,
      tone: presentation.tone,
      description: presentation.description,
    },
    presentation.label
  );
  const timeline = asArray(shipment.trackingEvents)
    .map((event, eventIndex) => normalizeTimelineEvent(event, eventIndex, status))
    .filter(Boolean);
  const latest = shipment.latestTrackingEvent
    ? normalizeTimelineEvent(shipment.latestTrackingEvent, timeline.length, status)
    : null;
  const mergedTimeline = latest
    ? [
        latest,
        ...timeline.filter(
          (event) =>
            event.id !== latest.id &&
            `${event.code}-${event.happenedAt}` !== `${latest.code}-${latest.happenedAt}`
        ),
      ]
    : timeline;
  const deliveredEvent = mergedTimeline.find((event) => /DELIVERED|COMPLETE/.test(event.code));
  const deliveredOn =
    deliveredEvent?.happenedAt ||
    (/DELIVERED|COMPLETE/.test(status.code) ? shipment.updatedAt || shipment.estimatedDelivery : null);

  return {
    id: text(shipment.shipmentId ?? shipment.suborderId ?? index),
    storeId: shipment.storeId ?? null,
    storeName: text(shipment.storeName, "Store shipment"),
    suborderNumber: text(shipment.suborderNumber, "Shipment"),
    source: shipment.usedLegacyFallback ? "Legacy fallback" : "Persisted shipment",
    courier: text(shipment.courierService || shipment.courierCode, "Pending assignment"),
    trackingNumber: text(shipment.trackingNumber, "Not assigned"),
    trackingUrl: text(shipment.trackingUrl || shipment.publicTrackingUrl),
    shippingFee: asNumber(shipment.shippingFee, 0),
    status,
    deliveredOn,
    deliveredOnDisplay: formatDateTime(deliveredOn),
    estimatedDelivery: shipment.estimatedDelivery || null,
    timeline: mergedTimeline,
  };
};

const normalizeStoreGroup = (value, index) => {
  const group = asObject(value);
  const payment = getSplitOperationalPayment(group);
  const shipment = getSplitOperationalShipment(group);
  const summary = asObject(getSplitOperationalStatusSummary(group));
  const buyerShipment = getBuyerShipmentPresentation(
    shipment.status,
    shipment.statusMeta
  );
  const groupedPayment = getGroupedPaymentReadModel(group);
  const totalAmount = asNumber(group.totalAmount, 0);
  const storeInfo = {
    storeId: group.storeId ?? group.suborderId ?? index,
    storeName: text(group.storeName, "Store"),
  };
  const items = asArray(group.items).map((item, itemIndex) =>
    normalizeItem(item, itemIndex, storeInfo)
  );

  return {
    id: text(group.suborderId ?? group.storeId ?? index),
    storeId: group.storeId ?? null,
    storeName: storeInfo.storeName,
    storeSlug: text(group.storeSlug),
    storeLogoUrl: text(group.storeLogoUrl),
    storePhone: text(group.storePhone || group.phone),
    storeWhatsapp: text(group.storeWhatsapp || group.whatsapp),
    suborderNumber: text(group.suborderNumber, "Store split"),
    totalAmount,
    totalAmountDisplay: formatCurrency(totalAmount),
    itemCount: items.length,
    merchantName: text(group.payment?.merchantName || group.merchantName, "Not provided"),
    accountLabel: text(group.payment?.accountName || group.accountName, "Not provided"),
    paymentMethod: text(
      group.paymentMethodLabel ||
        group.payment?.paymentMethodLabel ||
        group.paymentMethod ||
        group.payment?.paymentChannel,
      "-"
    ),
    status: normalizeStatus(
      summary.code || group.status || group.paymentStatus,
      summary,
      text(summary.label, "Store status")
    ),
    paymentStatus: normalizeStatus(
      payment.status || groupedPayment.status || group.paymentStatus,
      payment.statusMeta || groupedPayment.statusMeta || group.paymentStatusMeta,
      text(payment.status, "Payment")
    ),
    shipmentStatus: normalizeStatus(
      shipment.status || group.shippingStatus || group.fulfillmentStatus,
      {
        ...asObject(shipment.statusMeta || group.shippingStatusMeta),
        label: buyerShipment.label,
        tone: buyerShipment.tone,
        description: buyerShipment.description,
      },
      buyerShipment.label
    ),
    items,
    paidAt: group.paidAt || group.payment?.paidAt || null,
    createdAt: group.createdAt || null,
    updatedAt: group.updatedAt || null,
    buyerActions: ["SUBMIT_PAYMENT_PROOF", "CANCEL_PAYMENT"]
      .map((code) => getSplitOperationalBuyerAction(group, code))
      .filter(Boolean)
      .map((action) => ({
        code: normalizeCode(action.code),
        label: text(action.label, "Payment action"),
        enabled: Boolean(action.enabled),
        reason: text(action.reason),
      })),
  };
};

const normalizeAvailableActions = (contract) =>
  asArray(asObject(contract).availableActions).map((actionValue) => {
    const action = asObject(actionValue);
    return {
      code: normalizeCode(action.code),
      label: text(action.label, "Order action"),
      enabled: Boolean(action.enabled),
      reason: text(action.reason),
      targetPath: text(action.targetPath),
    };
  });

const completeByStatus = (status, patterns) => {
  const code = normalizeCode(status?.code || status, "");
  return patterns.some((pattern) => pattern.test(code));
};

const firstTimelineDate = (timeline, patterns) => {
  const event = timeline.find((entry) =>
    patterns.some((pattern) => pattern.test(normalizeCode(entry.code, "")))
  );
  return event?.happenedAt || null;
};

const buildProgress = ({ placedAt, paymentStatus, shipmentStatus, timeline }) => {
  const paid =
    completeByStatus(paymentStatus, [/PAID/, /APPROVED/, /DONE/]) ||
    timeline.some((event) => /PAYMENT|PAID|READY/.test(event.code));
  const packed =
    completeByStatus(shipmentStatus, [/PACKED/, /SHIPPED/, /DELIVERED/, /COMPLETE/]) ||
    timeline.some((event) => /PACKED|SHIPPED|DELIVERED|COMPLETE/.test(event.code));
  const shipped =
    completeByStatus(shipmentStatus, [/SHIPPED/, /IN_TRANSIT/, /IN_DELIVERY/, /DELIVERED/, /COMPLETE/]) ||
    timeline.some((event) => /SHIPPED|IN_TRANSIT|IN_DELIVERY|DELIVERED|COMPLETE/.test(event.code));
  const delivered =
    completeByStatus(shipmentStatus, [/DELIVERED/, /COMPLETE/]) ||
    timeline.some((event) => /DELIVERED|COMPLETE/.test(event.code));

  const steps = [
    {
      code: "PLACED",
      label: "Placed",
      complete: Boolean(placedAt),
      timestamp: placedAt,
    },
    {
      code: "PAID",
      label: "Paid",
      complete: paid,
      timestamp: firstTimelineDate(timeline, [/PAYMENT/, /PAID/, /READY/]),
    },
    {
      code: "PACKED",
      label: "Packed",
      complete: packed,
      timestamp: firstTimelineDate(timeline, [/PACKED/]),
    },
    {
      code: "SHIPPED",
      label: "Shipped",
      complete: shipped,
      timestamp: firstTimelineDate(timeline, [/SHIPPED/, /IN_TRANSIT/, /IN_DELIVERY/]),
    },
    {
      code: "DELIVERED",
      label: "Delivered",
      complete: delivered,
      timestamp: firstTimelineDate(timeline, [/DELIVERED/, /COMPLETE/]),
    },
  ];

  return steps.map((step) => ({
    ...step,
    timestampDisplay: formatDateTime(step.timestamp),
  }));
};

const buildTimelineFallback = ({ paymentStatus, shipmentStatus, placedAt }) => {
  const events = [];
  if (completeByStatus(paymentStatus, [/PAID/, /APPROVED/, /DONE/])) {
    events.push({
      id: "payment-confirmed",
      code: "PAYMENT_CONFIRMED",
      label: "Payment Done",
      note: "Payment confirmed.",
      happenedAt: placedAt,
      happenedAtDisplay: formatDateTime(placedAt),
      tone: "success",
    });
  }
  if (completeByStatus(shipmentStatus, [/PACKED/, /SHIPPED/, /DELIVERED/, /COMPLETE/])) {
    events.unshift({
      id: "packed-ready",
      code: "PACKED",
      label: "Packed",
      note: "Packed and ready.",
      happenedAt: null,
      happenedAtDisplay: "-",
      tone: "blue",
    });
  }
  if (completeByStatus(shipmentStatus, [/SHIPPED/, /IN_TRANSIT/, /IN_DELIVERY/, /DELIVERED/, /COMPLETE/])) {
    events.unshift({
      id: "package-on-way",
      code: "SHIPPED",
      label: "Shipped",
      note: "Package on the way.",
      happenedAt: null,
      happenedAtDisplay: "-",
      tone: "blue",
    });
  }
  if (completeByStatus(shipmentStatus, [/DELIVERED/, /COMPLETE/])) {
    events.unshift({
      id: "package-delivered",
      code: "DELIVERED",
      label: "Delivered",
      note: "Package delivered.",
      happenedAt: null,
      happenedAtDisplay: "-",
      tone: "success",
    });
  }
  return events;
};

export const isIndonesianLanguage = (i18nInstance) => {
  if (typeof window !== "undefined") {
    const stored = String(localStorage.getItem("store_language") || "").trim().toLowerCase();
    if (stored === "indonesia" || stored === "id" || stored === "bahasa indonesia") {
      return true;
    }
    if (stored === "english" || stored === "en") {
      return false;
    }
  }
  const current = String(i18nInstance?.language || "").trim().toLowerCase();
  return current.startsWith("id");
};

export const normalizeOrderDetailFor2026 = ({ order, payment, isIndo = false, isPaymentSuccessReturn = false }) => {
  const source = asObject(order);
  const grouped = asObject(payment);
  const id = source.id ?? grouped.orderId ?? null;
  const contract = asObject(grouped.contract || source.contract);
  const contractSummary = getOrderContractSummary(contract);
  const truthStatus = getOrderTruthStatus(
    Object.keys(contract).length ? { ...source, contract } : source
  );
  const paymentMeta = asObject(grouped.paymentStatusMeta || source.paymentStatusMeta);
  const shipmentMeta = asObject(grouped.shippingStatusMeta || source.shippingStatusMeta);
  const paymentEntry = asObject(grouped.paymentEntry || source.paymentEntry);
  const groupsSource = asArray(grouped.groups).length
    ? asArray(grouped.groups)
    : asArray(source.storeSplits);
  const storeBreakdown = groupsSource.map(normalizeStoreGroup);
  const allGroupItems = storeBreakdown.flatMap((store) => store.items);
  const sourceItems = asArray(source.items).map(normalizeItem);
  const items = allGroupItems.length ? allGroupItems : sourceItems;
  const summarySource = asObject(grouped.summary);
  const shipments = normalizeShipmentList(grouped.shipments || source.shipments).map(
    normalizeShipment
  );
  const primaryShipment = shipments[0] || null;
  const rawTimeline = shipments.flatMap((shipment) => shipment.timeline);
  const orderStatus = normalizeStatus(
    contractSummary?.code || source.status || grouped.orderStatus,
    contractSummary || truthStatus,
    text(contractSummary?.label || truthStatus.label, "Unknown")
  );
  const paymentStatus = normalizeStatus(
    grouped.paymentStatus || source.paymentStatus,
    paymentMeta,
    text(paymentMeta.label, "Payment")
  );
  const shipmentStatus = normalizeStatus(
    grouped.shippingStatus || source.shippingStatus,
    shipmentMeta,
    text(shipmentMeta.label, "Shipment")
  );
  const placedAt = source.createdAt || grouped.createdAt || null;
  const timeline = rawTimeline.length
    ? rawTimeline
    : buildTimelineFallback({ paymentStatus, shipmentStatus, placedAt });
  const checkoutMode = normalizeCheckoutMode(
    source.checkoutMode || grouped.checkoutMode,
    storeBreakdown.length
  );
  const continuePaymentAction = getFirstEnabledOrderContractAction(contract, [
    "CONTINUE_PAYMENT",
    "CONTINUE_STRIPE_PAYMENT",
  ]);
  const hasEnabledSplitPaymentAction = storeBreakdown.some((store) =>
    store.buyerActions.some((action) => action.enabled)
  );
  const directPaymentUrl =
    text(source.paymentUrl) ||
    text(source.duitkuPaymentUrl) ||
    text(grouped.paymentUrl) ||
    text(grouped.collection?.paymentUrl) ||
    (paymentEntry.paymentUrl && text(paymentEntry.paymentUrl)) ||
    (paymentEntry.targetUrl && /^https?:\/\//i.test(paymentEntry.targetUrl) ? text(paymentEntry.targetUrl) : "") ||
    (continuePaymentAction?.targetUrl && /^https?:\/\//i.test(continuePaymentAction.targetUrl) ? text(continuePaymentAction.targetUrl) : "");

  const isExternalPayment = Boolean(directPaymentUrl && /^https?:\/\//i.test(directPaymentUrl));
  const paymentPath = isExternalPayment
    ? directPaymentUrl
    : (paymentEntry.visible && text(paymentEntry.targetPath)) ||
      text(continuePaymentAction?.targetPath) ||
      (id && hasEnabledSplitPaymentAction
        ? `/user/my-orders/${encodeURIComponent(String(id))}/payment`
        : "");
  const rawInvoiceNo =
    resolvePublicOrderReference(
      source.invoiceNo,
      source.ref,
      grouped.invoiceNo,
      grouped.ref
    ) || (id ? `#${id}` : "Order");
  const compactOrderNo = formatCompactOrderNumber(rawInvoiceNo, id, placedAt);
  const reference = compactOrderNo;
  const publicTrackingPath =
    rawInvoiceNo && !/^#?\d+$/.test(rawInvoiceNo)
      ? `/order/tracking/${encodeURIComponent(compactOrderNo || rawInvoiceNo)}`
      : "";
  const invoiceUrl = text(
    source.invoiceUrl ||
      source.invoiceDownloadUrl ||
      grouped.invoiceUrl ||
      grouped.invoiceDownloadUrl ||
      paymentEntry.invoiceUrl
  );
  const courierForLink = primaryShipment?.courier || source.courier || grouped.courier || "";
  const rawTrackingNoForLink = primaryShipment?.trackingNumber || source.trackingNumber || grouped.trackingNumber || "";
  const officialDeepLink = buildOfficialCourierTrackingUrl(courierForLink, rawTrackingNoForLink);

  const trackingUrl = text(
    officialDeepLink ||
      primaryShipment?.trackingUrl ||
      source.trackingUrl ||
      grouped.trackingUrl ||
      source.publicTrackingUrl ||
      grouped.publicTrackingUrl
  );
  const subtotal = asNumber(
    source.subtotal ?? source.subtotalAmount ?? summarySource.subtotalAmount,
    0
  );
  const shipping = asNumber(
    source.shipping ?? source.shippingAmount ?? summarySource.shippingAmount,
    0
  );
  const discount = asNumber(source.discount ?? source.discountAmount, 0);
  const serviceFee = asNumber(source.serviceFeeAmount ?? summarySource.serviceFeeAmount, 0);
  const total = asNumber(
    source.totalAmount ?? source.total ?? source.grandTotal ?? summarySource.grandTotal,
    0
  );
  const availableActions = normalizeAvailableActions(contract);

  const isCompleted =
    orderStatus.code === "COMPLETED" ||
    orderStatus.raw === "completed" ||
    source.status === "completed" ||
    grouped.status === "completed";

  const isDelivered =
    isCompleted ||
    orderStatus.code === "DELIVERED" ||
    orderStatus.raw === "delivered" ||
    source.status === "delivered" ||
    shipmentStatus.code === "DELIVERED" ||
    truthStatus.isDelivered;

  const isShipping =
    !isDelivered && (
      orderStatus.code === "SHIPPED" ||
      orderStatus.code === "IN_DELIVERY" ||
      shipmentStatus.code === "SHIPPED" ||
      shipmentStatus.code === "IN_DELIVERY"
    );

  const isPacking = isPaymentSuccessReturn
    ? (!isDelivered && !isShipping)
    : (
        !isDelivered &&
        !isShipping &&
        (orderStatus.code === "PROCESSING" ||
          orderStatus.code === "READY_TO_FULFILL" ||
          orderStatus.code === "TO_PACK" ||
          shipmentStatus.code === "READY_TO_FULFILL")
      );

  const isCancelled =
    orderStatus.code === "CANCELLED" ||
    orderStatus.code === "FAILED" ||
    orderStatus.code === "EXPIRED" ||
    paymentStatus.code === "FAILED" ||
    paymentStatus.code === "EXPIRED";

  const isUnpaid = isPaymentSuccessReturn
    ? false
    : !isCancelled && (
        paymentStatus.code === "UNPAID" ||
        paymentStatus.code === "PENDING" ||
        orderStatus.code === "UNPAID" ||
        orderStatus.code === "PENDING"
      );

  const isPaid =
    isPaymentSuccessReturn ||
    (!isUnpaid &&
      !isCancelled &&
      (paymentStatus.code === "PAID" ||
        paymentStatus.code === "SETTLED" ||
        orderStatus.code === "PAID" ||
        orderStatus.code === "PROCESSING" ||
        orderStatus.code === "READY_TO_FULFILL" ||
        orderStatus.code === "SHIPPED" ||
        orderStatus.code === "DELIVERED" ||
        orderStatus.code === "COMPLETED"));

  const isReturn =
    /RETURN|REFUND|KEMBALI/i.test(
      String(orderStatus.code || shipmentStatus.code || source.status || "")
    );

  const canonicalStatus = isReturn
    ? "returns"
    : isCancelled
      ? "cancelled"
      : isUnpaid
        ? "unpaid"
        : (isCompleted || isDelivered)
          ? "completed"
          : isShipping
            ? "shipping"
            : "to_pack";

  const bannerTone = (isCompleted || isDelivered)
    ? "success"
    : isShipping || isPacking
      ? "blue"
      : isPaymentSuccessReturn
        ? "success"
        : isUnpaid
          ? "warning"
          : isCancelled
            ? "danger"
            : "neutral";

  const bannerTitle = isCompleted
    ? isIndo ? "Pesanan Selesai" : "Order Completed"
    : isDelivered
      ? isIndo ? "Pesanan Telah Tiba di Tujuan" : "Order Arrived at Destination"
      : isShipping
        ? isIndo ? "Pesanan Sedang Dikirim" : "Order in Transit"
        : isPacking
          ? isIndo ? "Pesanan Sedang Dikemas" : "Order is Being Packed"
          : isPaymentSuccessReturn
            ? isIndo ? "Pembayaran Terverifikasi" : "Payment Verified"
            : isUnpaid
              ? isIndo ? "Menunggu Pembayaran" : "Awaiting Payment"
              : isCancelled
                ? isIndo ? "Pesanan Dibatalkan" : "Order Cancelled"
                : orderStatus.label;

  const bannerSubnote = isCompleted
    ? isIndo
      ? "Pesanan telah selesai dan diterima dengan baik oleh pembeli. Terima kasih telah berbelanja di TP Preneurs!"
      : "Order completed and confirmed received by buyer. Thank you for shopping with TP Preneurs!"
    : isDelivered
      ? isIndo
        ? "Paket pesanan telah tiba di alamat tujuan. Silakan periksa barang Anda dan klik 'Pesanan Diterima' jika pesanan sesuai, atau ajukan pengembalian sebelum batas waktu berakhir."
        : "Package has arrived at destination address. Please check your items and click 'Order Received' if satisfied, or request return/refund before deadline."
      : isShipping
        ? isIndo ? "Paket sedang dalam perjalanan bersama kurir pengiriman." : "Package is in transit with the delivery courier."
        : isPacking
          ? isIndo ? "Penjual sedang menyiapkan barang pesanan Anda." : "Seller is packing and preparing your order."
          : isPaymentSuccessReturn
            ? isIndo ? "Pembayaran telah berhasil diterima. Penjual segera mengemas pesanan Anda." : "Payment confirmed. Seller is preparing your order."
            : isUnpaid
              ? isIndo ? "Silakan selesaikan pembayaran sebelum batas waktu berakhir." : "Please complete payment before timeout."
              : isCancelled
                ? isIndo ? "Pesanan ini telah dibatalkan." : "This order has been cancelled."
                : "";

  // Synchronize 100% with public tracking page (/order/:ref)
  let tracking2026 = null;
  try {
    tracking2026 = normalizeStoreOrderTrackingFor2026({
      tracking: source,
      isIndo,
      isPaymentSuccessReturn,
    });
  } catch (err) {
    console.warn("[accountOrderDetail2026Adapter] store tracking sync failed", err);
  }

  // The tracking2026 timeline has the latest operational milestone at index 0 (newest on top)
  const latestTrackingEvent = tracking2026?.timeline?.[0] || null;

  const courierName =
    tracking2026?.courierName ||
    text(primaryShipment?.courier) ||
    text(source.courierName) ||
    (isIndo ? "Kurir Standar" : "Standard Courier");

  const trackingNumberDisplay = isUnpaid
    ? (isIndo ? "Menunggu penyelesaian pembayaran" : "Awaiting payment completion")
    : isCancelled
      ? (isIndo ? "Pesanan dibatalkan" : "Order cancelled")
      : (tracking2026?.trackingNumberDisplay ||
          (tracking2026?.hasRealTrackingNumber
            ? tracking2026.trackingNumber
            : primaryShipment?.trackingNumber ||
              (isIndo ? "Menunggu nomor resi dari penjual" : "Awaiting tracking number from seller")));

  const shippingStatusText = isUnpaid
    ? (isIndo ? "Menunggu Pembayaran" : "Awaiting Payment")
    : isCancelled
      ? (isIndo ? "Pesanan Dibatalkan" : "Order Cancelled")
      : (latestTrackingEvent?.label ||
          (isDelivered
            ? isIndo ? "Pesanan Tiba di Alamat Tujuan" : "Delivered to Destination"
            : isShipping
              ? isIndo ? "Paket Diserahkan ke Kurir" : "Handed Over to Courier"
              : isPacking
                ? isIndo ? "Pesanan Dikemas" : "Order Packed"
                : isPaid
                  ? isIndo ? "Pembayaran Terverifikasi" : "Payment Confirmed"
                  : isIndo ? "Pesanan Dibuat" : "Order Placed"));

  const shippingStatusDesc = isUnpaid
    ? (isIndo
        ? "Silakan selesaikan pembayaran sebelum batas waktu agar pesanan dapat diproses oleh penjual."
        : "Please complete payment before timeout so your order can be processed by the seller.")
    : isCancelled
      ? (isIndo ? "Pesanan ini telah dibatalkan." : "This order has been cancelled.")
      : (latestTrackingEvent?.description ||
          (isDelivered
            ? isIndo ? "Pesanan telah berhasil diterima di alamat pemesan." : "Package delivered successfully to recipient address."
            : isShipping
              ? isIndo ? "Paket sedang dalam perjalanan bersama kurir pengiriman." : "Package is in transit with delivery courier."
              : isPacking
                ? isIndo ? "Penjual telah mengemas pesanan dan menyiapkan pengiriman." : "Seller packed order and prepared shipment."
                : isPaid
                  ? isIndo ? "Pembayaran berhasil diverifikasi dan pesanan diteruskan ke penjual." : "Payment verified and order forwarded to store."
                  : isIndo ? "Pesanan berhasil dibuat oleh pembeli." : "Order placed by customer."));

  const shippingTimestamp =
    latestTrackingEvent?.dateLabel ||
    latestTrackingEvent?.happenedAtDisplay ||
    (source.updatedAt ? formatDateTime(source.updatedAt, isIndo) : placedAt ? formatDateTime(placedAt, isIndo) : "-");

  const recipientName = text(source.customerName || source.customer?.name, isIndo ? "Pelanggan" : "Customer");
  const recipientPhone = text(source.customerPhone || source.customer?.phone, "-");
  const recipientAddress = text(
    source.customerAddress ||
      source.customer?.address ||
      source.shippingDetails?.address ||
      source.shippingDetails?.destination ||
      "-",
    "-"
  );

  const primaryStoreName =
    items[0]?.storeName ||
    storeBreakdown[0]?.storeName ||
    source.storeName ||
    (isIndo ? "Toko Penjual" : "Seller Store");

  const primaryStoreSlug =
    text(source.storeSlug) ||
    text(source.store?.slug) ||
    text(storeBreakdown[0]?.storeSlug) ||
    text(items[0]?.storeSlug) ||
    text(asArray(source.storeSplits).find((s) => asObject(s).storeSlug)?.storeSlug) ||
    text(asArray(grouped.groups).find((g) => asObject(g).storeSlug)?.storeSlug) ||
    slugifyStoreName(primaryStoreName) ||
    "";

  const primaryStoreWhatsapp =
    text(storeBreakdown[0]?.storeWhatsapp) ||
    text(asArray(source.storeSplits).find((s) => asObject(s).storeWhatsapp)?.storeWhatsapp) ||
    text(asArray(grouped.groups).find((g) => asObject(g).storeWhatsapp)?.storeWhatsapp) ||
    text(source.storeWhatsapp) ||
    text(source.store?.whatsapp) ||
    text(storeBreakdown[0]?.storePhone) ||
    text(asArray(source.storeSplits).find((s) => asObject(s).storePhone)?.storePhone) ||
    text(source.storePhone) ||
    text(source.store?.phone) ||
    "0895800536593";

  const rawPaymentMethodDisplay = text(
    source.paymentMethodLabel ||
      grouped.paymentMethodLabel ||
      source.paymentMethod ||
      grouped.paymentMethod,
    isIndo ? "Pembayaran Online" : "Online Payment"
  );
  const paymentMethodDisplay =
    rawPaymentMethodDisplay.toUpperCase() === "IPAYMU"
      ? "iPaymu"
      : rawPaymentMethodDisplay.toUpperCase() === "DUITKU"
        ? "Duitku POP"
        : rawPaymentMethodDisplay.toUpperCase() === "PLATFORM_DIRECT"
          ? "Platform Direct Pay"
          : rawPaymentMethodDisplay;

  const customerNotes = text(
    source.notes || source.customerNote || source.customerNotes || source.note || ""
  );

  const realPaidAt =
    storeBreakdown[0]?.paidAt ||
    asArray(source.storeSplits).find((s) => asObject(s).paidAt)?.paidAt ||
    grouped.paidAt ||
    payment?.paidAt ||
    source.paidAt ||
    null;

  const realDeliveredAt =
    !isCancelled && (isDelivered || isCompleted)
      ? primaryShipment?.deliveredOn ||
        storeBreakdown[0]?.updatedAt ||
        asArray(source.storeSplits).find((s) => asObject(s).updatedAt)?.updatedAt ||
        source.updatedAt ||
        grouped.updatedAt ||
        null
      : null;

  const realShippedAt =
    !isUnpaid && !isCancelled && (isShipping || isDelivered || isCompleted)
      ? primaryShipment?.shippedAt || primaryShipment?.createdAt || null
      : null;

  const realCancelledAt = isCancelled
    ? source.updatedAt ||
      storeBreakdown[0]?.updatedAt ||
      asArray(source.storeSplits).find((s) => asObject(s).updatedAt)?.updatedAt ||
      grouped.updatedAt ||
      null
    : null;

  const timelineDates = {
    orderPlaced: placedAt ? formatDateTime(placedAt, isIndo) : "-",
    paidAt: realPaidAt
      ? formatDateTime(realPaidAt, isIndo)
      : isPaid && !isCancelled && placedAt
        ? formatDateTime(placedAt, isIndo)
        : null,
    shippedAt: realShippedAt ? formatDateTime(realShippedAt, isIndo) : null,
    deliveredAt: realDeliveredAt ? formatDateTime(realDeliveredAt, isIndo) : null,
    cancelledAt: realCancelledAt ? formatDateTime(realCancelledAt, isIndo) : null,
  };

  const storeProducts = {
    storeName: primaryStoreName,
    storeSlug: primaryStoreSlug,
    storeWhatsapp: primaryStoreWhatsapp,
    storeBadge: "Star",
    items,
    summary: {
      subtotal,
      subtotalDisplay: formatCurrency(subtotal),
      shipping,
      shippingDisplay: formatCurrency(shipping),
      serviceFee,
      serviceFeeDisplay: formatCurrency(serviceFee),
      discount,
      discountDisplay: formatCurrency(discount),
      total,
      totalDisplay: formatCurrency(total),
    },
  };

  const isDigitalOrder = items.length > 0 && items.every((it) => it.isDigital);
  const hasDigitalItems = items.some((it) => it.isDigital);

  // Return & Dispute extraction
  const primarySplit = Array.isArray(source.storeSplits) && source.storeSplits.length > 0 ? source.storeSplits[0] : null;
  const returnStatus = String(primarySplit?.returnStatus || source.returnStatus || "NONE").toUpperCase();
  const returnReason = primarySplit?.returnReason || source.returnReason || null;
  const returnNotes = primarySplit?.returnNotes || source.returnNotes || null;
  const returnSolutionType = primarySplit?.returnSolutionType || source.returnSolutionType || "REFUND_ONLY";
  const returnBankDetails = primarySplit?.returnBankDetails || source.returnBankDetails || null;
  const returnRequestedAt = primarySplit?.returnRequestedAt || source.returnRequestedAt || null;
  const returnSellerNotes = primarySplit?.returnSellerNotes || source.returnSellerNotes || null;
  const returnSellerRespondedAt = primarySplit?.returnSellerRespondedAt || source.returnSellerRespondedAt || null;
  const returnAdminNotes = primarySplit?.returnAdminNotes || source.returnAdminNotes || null;
  const returnAdminDecidedAt = primarySplit?.returnAdminDecidedAt || source.returnAdminDecidedAt || null;
  const suborderId = primarySplit?.id || source.suborderId || null;

  const returnDispute = {
    suborderId,
    returnStatus,
    returnReason,
    returnNotes,
    returnSolutionType,
    returnBankDetails,
    returnRequestedAt,
    returnSellerNotes,
    returnSellerRespondedAt,
    returnAdminNotes,
    returnAdminDecidedAt,
    isActive: ["RETURN_REQUESTED", "RETURN_DISPUTED"].includes(returnStatus),
    isApproved: returnStatus === "RETURN_APPROVED",
    isRefunded: returnStatus === "REFUNDED",
    isRejected: returnStatus === "RETURN_REJECTED",
  };

  const isReturnActive = returnDispute.isActive;
  const shippingStatusCode = String(
    shipmentStatus?.code || source.shippingStatus || primaryShipment?.status || ""
  ).toUpperCase();
  const isFailedDelivery = shippingStatusCode === "FAILED_DELIVERY";
  const isReturnedShipment = shippingStatusCode === "RETURNED";
  const isShippingException = isFailedDelivery || isReturnedShipment;

  let finalBannerTitle = isDigitalOrder && isPaid
    ? (isIndo ? "Pesanan Selesai • File Siap Diunduh" : "Order Completed • Digital Files Ready")
    : bannerTitle;

  let finalBannerSubnote = isDigitalOrder && isPaid
    ? (isIndo ? "Akses produk digital telah aktif. Anda dapat langsung mengunduh file pada rincian produk di bawah." : "Digital product access is active. You can download your files below.")
    : bannerSubnote;

  let finalBannerTone = isDigitalOrder && isPaid ? "green" : bannerTone;

  if (returnStatus === "RETURN_REQUESTED") {
    finalBannerTitle = isIndo ? "Pengajuan Pengembalian Sedang Diproses" : "Return Request in Progress";
    finalBannerSubnote = isIndo
      ? "Menunggu tanggapan dari penjual dalam batas waktu 3 hari. Saldo toko ditahan aman oleh TP Preneurs."
      : "Awaiting response from seller within 3 days. Store balance is safely held by TP Preneurs.";
    finalBannerTone = "amber";
  } else if (returnStatus === "RETURN_DISPUTED") {
    finalBannerTitle = isIndo ? "Dalam Mediasi Admin TP Preneurs" : "In Admin Dispute Mediation";
    finalBannerSubnote = isIndo
      ? "Penjual mengajukan sanggahan/banding. Tim kepatuhan platform TP Preneurs sedang memeriksa kasus ini."
      : "Seller submitted a dispute. TP Preneurs moderation team is investigating.";
    finalBannerTone = "blue";
  } else if (returnStatus === "RETURN_APPROVED") {
    finalBannerTitle = isIndo ? "Pengembalian Disetujui Penjual" : "Return Approved by Seller";
    finalBannerSubnote = isIndo
      ? "Penjual telah menyetujui pengembalian barang & dana. Dana akan diselesaikan sistem."
      : "Seller approved return & refund. Funds will be processed by system.";
    finalBannerTone = "green";
  } else if (returnStatus === "REFUNDED") {
    finalBannerTitle = isIndo ? "Pengembalian Dana Berhasil" : "Refund Completed";
    finalBannerSubnote = isIndo
      ? "Dana pesanan telah berhasil direfund ke rekening/e-wallet Anda."
      : "Refund has been transferred to your designated account.";
    finalBannerTone = "green";
  } else if (returnStatus === "RETURN_REJECTED") {
    finalBannerTitle = isIndo ? "Pengajuan Pengembalian Ditolak" : "Return Request Rejected";
    finalBannerSubnote = isIndo
      ? "Hasil mediasi admin: Pengembalian ditolak dan transaksi dinyatakan selesai."
      : "Admin mediation result: Return rejected and order completed.";
    finalBannerTone = "red";
  } else if (isFailedDelivery) {
    finalBannerTitle = isIndo ? "Kurir Mengalami Kendala Pengantaran" : "Courier Delivery Attempt Issue";
    finalBannerSubnote = isIndo
      ? "Penjual & Admin TP Preneurs sedang membantu koordinasi antar ulang. Dana Anda 100% aman dan masa garansi diperpanjang."
      : "Seller & TP Preneurs Admin are coordinating re-delivery. Your payment is 100% protected.";
    finalBannerTone = "amber";
  } else if (isReturnedShipment) {
    finalBannerTitle = isIndo ? "Paket Dikembalikan ke Penjual (Proses Rekonsiliasi)" : "Package Returned to Seller (Reconciling)";
    finalBannerSubnote = isIndo
      ? "Paket dikembalikan pihak ekspedisi ke toko. Tim Admin sedang memproses rekonsiliasi pengiriman & dana Anda."
      : "Package returned to seller. Admin is reconciling shipment and funds.";
    finalBannerTone = "amber";
  }

  const resolvedBannerTitle = finalBannerTitle;
  const resolvedBannerSubnote = finalBannerSubnote;

  const resolvedCourier = isDigitalOrder
    ? (isIndo ? "Pengiriman Digital (Cloud Download)" : "Digital Delivery (Cloud Download)")
    : courierName;

  const resolvedTrackingNumber = isDigitalOrder
    ? (isPaid ? (isIndo ? "Akses File Aktif" : "Access Active") : (isIndo ? "Menunggu Pembayaran" : "Awaiting Payment"))
    : trackingNumberDisplay;

  const resolvedShippingStatusText = isDigitalOrder
    ? (isPaid ? (isIndo ? "File Siap Diunduh" : "Files Ready for Download") : (isIndo ? "Menunggu Pembayaran" : "Awaiting Payment"))
    : shippingStatusText;

  const resolvedShippingStatusDesc = isDigitalOrder
    ? (isPaid ? (isIndo ? "Tautan unduhan dan instruksi akses telah tersedia di akun Anda." : "Download link and access instructions are available in your account.") : (isIndo ? "Selesaikan pembayaran untuk membuka akses unduhan file digital Anda." : "Complete payment to unlock your digital files."))
    : shippingStatusDesc;

  // Return window policy: max 7 days after delivery (or 2 days for specific store settings)
  const returnWindowDays = 7;
  const storeReturnDays = Number(source.store?.returnWindowDays || source.returnWindowDays || 2);
  const deliveryTimestamp = realDeliveredAt ? new Date(realDeliveredAt).getTime() : Date.now();
  const returnDeadlineTime = deliveryTimestamp + returnWindowDays * 24 * 60 * 60 * 1000;
  const isReturnExpired = Date.now() > returnDeadlineTime;
  const returnDeadlineDisplay = formatDateTime(new Date(returnDeadlineTime), isIndo);

  const returnPolicy = {
    returnWindowDays,
    storeReturnDays,
    isReturnExpired,
    returnDeadlineDisplay,
    deliveryDateDisplay: realDeliveredAt ? formatDateTime(realDeliveredAt, isIndo) : "-",
    canRequestReturn: isPaid && isDelivered && !isReturnExpired && !isReturnActive && returnStatus !== "REFUNDED",
  };

  const shopeeDetail = {
    isDigitalOrder,
    hasDigitalItems,
    returnDispute,
    banner: {
      title: resolvedBannerTitle,
      tone: finalBannerTone,
      subnote: resolvedBannerSubnote,
      isDelivered: isDigitalOrder ? isPaid : isDelivered,
      isCompleted: isDigitalOrder ? isPaid : isCompleted,
      canConfirmReceipt: isPaid && (isDelivered || isFailedDelivery) && !isCompleted && !isReturnActive,
      isShipping: isDigitalOrder ? false : isShipping,
      isPacking: isDigitalOrder ? false : isPacking,
      isUnpaid,
      isCancelled,
      isReturnActive,
      isShippingException,
      isFailedDelivery,
      isReturnedShipment,
    },
    returnPolicy,
    shippingInfo: {
      courier: resolvedCourier,
      courierName: tracking2026?.courierName || resolvedCourier,
      trackingNumber: resolvedTrackingNumber,
      officialTrackingUrl: buildOfficialCourierTrackingUrl(resolvedCourier, resolvedTrackingNumber) || (trackingUrl?.startsWith?.("http") ? trackingUrl : null),
      statusText: resolvedShippingStatusText,
      description: resolvedShippingStatusDesc,
      timestamp: shippingTimestamp,
      isDelivered: isDigitalOrder ? isPaid : isDelivered,
      isPacking: isDigitalOrder ? false : isPacking,
      isShipping: isDigitalOrder ? false : isShipping,
      isUnpaid,
      isCancelled,
      isShippingException,
      isFailedDelivery,
      isReturnedShipment,
      shippingStatusCode,
      isDigital: isDigitalOrder,
      isDigitalOrder,
      hasTracking: Boolean(!isDigitalOrder && !isUnpaid && !isCancelled && (trackingUrl || publicTrackingPath || timeline.length)),
      trackingPath: (!isDigitalOrder && !isUnpaid && !isCancelled) ? (trackingUrl || publicTrackingPath || "") : "",
    },
    shippingAddress: {
      name: recipientName,
      phone: recipientPhone,
      address: recipientAddress,
    },
    storeProducts,
    helpActions: {
      returnUrl: `/contact-us?topic=return&ref=${encodeURIComponent(compactOrderNo)}`,
      chatUrl:
        buildStoreWhatsAppUrl({
          whatsappNumber: primaryStoreWhatsapp,
          orderRef: compactOrderNo,
          storeName: primaryStoreName,
          orderDate: placedAt,
          paymentMethod: paymentMethodDisplay,
          totalAmount: total,
          items,
          isIndo,
          orderStatus: canonicalStatus,
          courier: resolvedCourier,
          trackingNumber: resolvedTrackingNumber,
        }) || `/contact-us?topic=seller&ref=${encodeURIComponent(compactOrderNo)}`,
      supportUrl: `/contact-us?topic=order&ref=${encodeURIComponent(compactOrderNo)}`,
    },
    orderMeta: {
      orderNo: compactOrderNo,
      rawOrderNo: rawInvoiceNo,
      gatewayOrderId: (() => {
        const candidate = text(
          source.gatewayOrderId ||
          source.merchantOrderId ||
          grouped.gatewayOrderId ||
          grouped.merchantOrderId ||
          paymentEntry.merchantOrderId ||
          paymentEntry.reference ||
          paymentEntry.providerReference ||
          ""
        );
        if (!candidate) return "";
        // Hide internal backend idempotency tokens and raw timestamp stores
        if (/^STORE-IDEMP-/i.test(candidate) || /^STORE-\d+/i.test(candidate)) {
          return "";
        }
        if (candidate === compactOrderNo) {
          return "";
        }
        return candidate;
      })(),
      paymentMethod: paymentMethodDisplay,
      sellerNote: customerNotes,
      invoiceUrl,
      timeline: timelineDates,
    },
  };

  return {
    shopeeDetail,
    account: {
      customerName: text(source.customerName || source.customer?.name),
      customerPhone: text(source.customerPhone || source.customer?.phone),
      customerAddress: text(source.customerAddress || source.customer?.address),
    },
    order: {
      id,
      code: compactOrderNo,
      rawCode: rawInvoiceNo,
      reference: compactOrderNo || reference,
      rawReference: rawInvoiceNo,
      placedAt,
      placedAtDisplay: formatDateTime(placedAt, isIndo),
      checkoutMode,
      status: orderStatus,
      statusChips: [
        { code: checkoutMode.code, label: checkoutMode.label, tone: "blue" },
        orderStatus,
        paymentStatus,
      ],
      progress: buildProgress({ placedAt, paymentStatus, shipmentStatus, timeline }),
    },
    payment: {
      method: text(
        source.paymentMethodLabel ||
          grouped.paymentMethodLabel ||
          source.paymentMethod ||
          grouped.paymentMethod,
        "-"
      ),
      status: paymentStatus,
      paidAt: grouped.paidAt || source.paidAt || null,
      summary: text(
        paymentEntry.summaryLabel ||
          contract.paymentActionability?.reason ||
          contractSummary?.description
      ),
    },
    shipment: {
      status: shipmentStatus,
      shipments,
      primary: primaryShipment
        ? {
            courier: primaryShipment.courier,
            trackingNumber: primaryShipment.trackingNumber,
            source: primaryShipment.source,
            deliveredOn: primaryShipment.deliveredOn,
            deliveredOnDisplay: primaryShipment.deliveredOnDisplay,
            trackingUrl: primaryShipment.trackingUrl,
            storeName: primaryShipment.storeName,
          }
        : {
            courier: "Pending assignment",
            trackingNumber: "Not assigned",
            source: shipments.length ? "Shipment source pending" : "No shipment yet",
            deliveredOn: null,
            deliveredOnDisplay: "-",
            trackingUrl: "",
            storeName: "",
          },
      timeline: timeline.map((event, index) => ({
        ...event,
        id: `${event.id}-${index}`,
        happenedAtDisplay: event.happenedAtDisplay || formatDateTime(event.happenedAt),
      })),
    },
    storeBreakdown,
    items,
    isReviewed: Boolean(
      source.isReviewed ||
        (items.length > 0 && items.every((it) => it.isReviewed))
    ),
    summary: {
      subtotal,
      subtotalDisplay: formatCurrency(subtotal),
      shipping,
      shippingDisplay: formatCurrency(shipping),
      discount,
      discountDisplay: formatCurrency(discount),
      serviceFee,
      serviceFeeDisplay: formatCurrency(serviceFee),
      total,
      totalDisplay: formatCurrency(total),
    },
    actionability: {
      invoice: {
        enabled: true,
        url: invoiceUrl,
        fallback: "print",
        reason: invoiceUrl ? "" : "Invoice URL is not available.",
      },
      print: {
        enabled: true,
      },
      track: {
        enabled: Boolean(trackingUrl || publicTrackingPath || timeline.length),
        url: trackingUrl,
        path: trackingUrl ? "" : publicTrackingPath,
        fallback: trackingUrl || publicTrackingPath ? "" : "timeline",
        reason:
          trackingUrl || publicTrackingPath || timeline.length
            ? ""
            : "Tracking is not available yet.",
      },
      timeline: {
        enabled: timeline.length > 0,
        reason: timeline.length ? "" : "No timeline updates yet.",
      },
      contactSupport: {
        enabled: true,
        path: `/contact-us?topic=order&ref=${encodeURIComponent(reference)}`,
      },
      copyOrderCode: {
        enabled: Boolean(reference),
        value: reference,
      },
      payment: paymentPath || isExternalPayment
        ? {
            enabled: true,
            label: isIndo ? "Bayar Sekarang" : "Pay Now",
            path: paymentPath,
            url: directPaymentUrl || (/^https?:\/\//i.test(paymentPath) ? paymentPath : ""),
            isExternal: isExternalPayment || /^https?:\/\//i.test(paymentPath),
          }
        : null,
      cancelOrder: {
        enabled: isUnpaid && !isCancelled && !isDelivered && !isShipping,
        label: isIndo ? "Batalkan Pesanan" : "Cancel Order",
      },
    },
    availableActions,
    meta: {
      generatedAtDisplay: formatDateOnly(new Date().toISOString()),
    },
  };
};
