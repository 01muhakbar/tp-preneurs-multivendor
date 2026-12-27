import { formatCurrency } from "../../../utils/format.js";
import { formatCompactOrderNumber } from "../accountOrderDetail2026Adapter.js";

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
const extractCode = (value, fallback = "UNKNOWN") => {
  if (value && typeof value === "object") {
    const candidate = value.code ?? value.status ?? value.value ?? value.label ?? "";
    return text(candidate, fallback).toUpperCase().replace(/\s+/g, "_");
  }
  return text(value, fallback).toUpperCase().replace(/\s+/g, "_");
};
const normalizeCode = extractCode;

const isFixtureEmail = (email) => {
  const clean = text(email).toLowerCase();
  if (!clean) return false;
  return (
    /@local\.dev$/i.test(clean) ||
    /@example\.(com|org|net)$/i.test(clean) ||
    /@test\.local$/i.test(clean) ||
    /@localhost$/i.test(clean)
  );
};

const isFixtureCustomerName = (name) => {
  const clean = text(name).toLowerCase();
  return !clean || ["super client", "test user", "guest", "customer", "pelanggan"].includes(clean);
};

const titleCase = (str) => {
  if (!str) return "";
  return String(str)
    .toLowerCase()
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
};

const getShortTimezoneLabel = (date) => {
  const offsetMinutes = -date.getTimezoneOffset();
  if (offsetMinutes === 420) return "WIB";
  if (offsetMinutes === 480) return "WITA";
  if (offsetMinutes === 540) return "WIT";
  const sign = offsetMinutes >= 0 ? "+" : "-";
  const absHours = Math.floor(Math.abs(offsetMinutes) / 60);
  return `UTC${sign}${absHours}`;
};

const formatDateTime = (value, isIndo = false) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const datePart = new Intl.DateTimeFormat(isIndo ? "id-ID" : "en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
  const timePart = new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
  return `${datePart}, ${timePart} ${getShortTimezoneLabel(date)}`;
};

const formatShortDate = (value, isIndo = false) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(isIndo ? "id-ID" : "en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
};

const normalizePaymentMethodLabel = (rawMethod, isIndo = false) => {
  const value = text(rawMethod);
  if (!value || value === "-") return isIndo ? "Pembayaran Online" : "Online Payment";
  const upper = value.toUpperCase();
  const lower = value.toLowerCase();
  // Never leak internal webhook/bridge logs (e.g. Self-Hosted Bridge / gmail-apps-script) into invoices
  if (
    lower.includes("self-hosted bridge") ||
    lower.includes("gmail-apps-script") ||
    lower.includes("pelunasan otomatis via") ||
    upper === "PLATFORM_DIRECT" ||
    lower.startsWith("direct pay")
  ) {
    if (lower.includes("otomatis") || lower.includes("bridge") || lower.includes("auto")) {
      return isIndo ? "Direct Pay (Verifikasi Otomatis)" : "Direct Pay (Auto-Verified)";
    }
    if (lower.includes("manual") || lower.includes("admin")) {
      return isIndo ? "Direct Pay (Verifikasi Admin)" : "Direct Pay (Admin Verified)";
    }
    return isIndo ? "Direct Pay (Transfer Bank)" : "Direct Pay (Bank Transfer)";
  }
  if (upper === "IPAYMU") return "iPaymu";
  if (upper === "DUITKU") return "Duitku POP";
  if (upper === "STRIPE") return "Stripe";
  if (upper === "COD") return isIndo ? "Bayar di Tempat (COD)" : "Cash on Delivery (COD)";
  return value;
};

const normalizeCourierDisplayName = (rawCode) => {
  const code = text(rawCode).toUpperCase();
  const known = {
    SPX: "SPX EXPRESS",
    SHOPEE: "SPX EXPRESS",
    JNE: "JNE",
    JNT: "J&T EXPRESS",
    "J&T": "J&T EXPRESS",
    SICEPAT: "SICEPAT",
    ANTERAJA: "ANTERAJA",
    POS: "POS INDONESIA",
    TIKI: "TIKI",
    GRAB: "GRABEXPRESS",
    GRABEXPRESS: "GRABEXPRESS",
    GOSEND: "GOSEND",
    GOJEK: "GOSEND",
    LION: "LION PARCEL",
    WAHANA: "WAHANA",
    NINJA: "NINJA XPRESS",
    SAPX: "SAPX EXPRESS",
    KURIR_TOKO: "KURIR TOKO",
  };
  return known[code] || code;
};

const cleanAddressLines = (rawAddress) => {
  const value = text(rawAddress);
  if (!value || /^address not provided$/i.test(value)) return [];
  return value
    .split(/\r?\n|,\s*/)
    .map((part) => part.replace(/\s*[-–—]\s*$/, "").trim())
    .filter((part) => part && part !== "-");
};

const isPlaceholderValue = (value) => {
  const lower = text(value).toLowerCase();
  return (
    !lower ||
    lower === "-" ||
    lower === "n/a" ||
    lower === "none" ||
    lower === "null" ||
    lower === "not assigned" ||
    lower === "not available" ||
    lower === "pending assignment" ||
    lower === "belum ditentukan" ||
    lower === "tidak tersedia" ||
    lower === "belum ada resi" ||
    lower === "pending" ||
    lower === "cancelled" ||
    lower === "canceled" ||
    lower === "dibatalkan" ||
    lower === "order cancelled" ||
    lower === "pesanan dibatalkan" ||
    lower === "no notes provided." ||
    lower === "no notes provided"
  );
};

const INVOICE_LABELS = {
  en: {
    brandTagline: "Campus Edupreneur & Innovation Marketplace",
    docTitlePaid: "OFFICIAL INVOICE",
    docTitleUnpaid: "PROFORMA INVOICE",
    docTitleCancelled: "CANCELLATION RECEIPT",
    docTitleRefunded: "REFUND RECEIPT",
    docTitlePackingSlip: "PACKING SLIP",
    invoiceNo: "Order / Invoice No.",
    issuedDate: "Issued",
    paymentDate: "Paid",
    cancelledDate: "Cancelled",
    grandTotal: "Grand Total",
    billedShippedTo: "Customer & Delivery Address",
    billingSameAsShipping: "Billing address is the same as shipping address.",
    billingAddress: "Billing Address",
    shippingAddress: "Shipping Address",
    paymentAndDelivery: "Payment & Shipment Details",
    paymentOnlyTitle: "Payment Details",
    paymentMethod: "Payment Method",
    paymentStatus: "Payment Status",
    transactionRef: "Gateway Ref",
    refundRef: "Refund Ref",
    refundSla: "Refund SLA",
    refundSlaValue: "1–3 business days",
    merchant: "Merchant / Store",
    courier: "Courier",
    trackingNo: "Tracking No.",
    shipmentRef: "Shipment Ref",
    shipBy: "Ship By (SLA)",
    buyerNote: "Buyer Note",
    packingSlipNote: "Packing slip without prices (gift / dropship mode).",
    totalQtySummary: "Total Package Items",
    colItem: "Item Description",
    colVariation: "Variation",
    colQty: "Qty",
    colUnitPrice: "Unit Price",
    colTotal: "Total",
    standardOption: "Standard",
    paymentSummary: "Payment Summary",
    subtotal: "Subtotal",
    itemsLabel: "item(s)",
    shipping: "Shipping Fee",
    serviceFee: "Service Fee",
    tax: "Tax (VAT/PPN)",
    uniqueCode: "Unique Code",
    discount: "Discount",
    taxFootNote: "Prices include applicable taxes unless stated otherwise.",
    scanToVerify: "Scan QR to verify order status",
    visitLabel: "Or visit",
    needHelp: "Need help?",
    statusLabels: {
      cancelled: "Cancelled",
      refunded: "Refunded",
      unpaid: "Awaiting Payment",
      completed: "Completed",
      shipping: "In Delivery",
      processing: "Processing",
    },
    paymentStatusLabels: {
      PAID: "Paid",
      SETTLED: "Paid",
      UNPAID: "Unpaid",
      PENDING: "Unpaid",
      UNPAID_NO_CHARGE: "Unpaid (No Charge)",
      CANCELLED: "Cancelled",
      EXPIRED: "Expired",
      FAILED: "Failed",
      REFUNDED: "Refunded",
    },
    footerByStatus: {
      cancelled_unpaid: {
        title: "Order Cancelled — No Charge",
        message:
          "This order was cancelled before payment was completed. No funds were charged to your account.",
      },
      cancelled_expired: {
        title: "Payment Expired",
        message:
          "The payment window elapsed before payment was received, so this order was automatically cancelled with no charge.",
      },
      cancelled_failed: {
        title: "Payment Failed",
        message:
          "The payment attempt failed or was declined by the payment gateway. No payment was captured for this order.",
      },
      cancelled_paid: {
        title: "Order Cancelled — Refund Verification",
        message:
          "This order was cancelled after a payment record was detected. Please allow 1–3 business days for refund settlement or contact support with your Order ID.",
      },
      unpaid: {
        title: "Awaiting Payment",
        message:
          "This proforma invoice is awaiting payment. Please complete payment before the deadline so your order can be processed.",
      },
      refunded: {
        title: "Refund Processed",
        message:
          "Payment for this order has been refunded (estimated settlement: 1–3 business days depending on your bank or e-wallet). Keep this receipt for your records.",
      },
      paid: {
        title: "Thank You",
        message:
          "Your order has been received and confirmed. Thank you for supporting campus edupreneurs on TP PRENEURS!",
      },
    },
  },
  id: {
    brandTagline: "Campus Edupreneur & Innovation Marketplace",
    docTitlePaid: "FAKTUR RESMI",
    docTitleUnpaid: "INVOICE PEMBAYARAN",
    docTitleCancelled: "BUKTI PEMBATALAN",
    docTitleRefunded: "BUKTI PENGEMBALIAN DANA",
    docTitlePackingSlip: "SLIP KEMAS (PACKING SLIP)",
    invoiceNo: "No. Pesanan / Faktur",
    issuedDate: "Terbit",
    paymentDate: "Dibayar",
    cancelledDate: "Dibatalkan",
    grandTotal: "Total Pembayaran",
    billedShippedTo: "Penerima & Alamat Pengiriman",
    billingSameAsShipping: "Alamat penagihan sama dengan alamat pengiriman.",
    billingAddress: "Alamat Penagihan",
    shippingAddress: "Alamat Pengiriman",
    paymentAndDelivery: "Detail Pembayaran & Pengiriman",
    paymentOnlyTitle: "Detail Pembayaran",
    paymentMethod: "Metode Pembayaran",
    paymentStatus: "Status Pembayaran",
    transactionRef: "Ref. Gateway",
    refundRef: "Ref. Pengembalian",
    refundSla: "Estimasi Refund",
    refundSlaValue: "1–3 hari kerja",
    merchant: "Toko / Penjual",
    courier: "Kurir",
    trackingNo: "No. Resi",
    shipmentRef: "Ref. Pengiriman",
    shipBy: "Batas Kirim (SLA)",
    buyerNote: "Catatan Pembeli",
    packingSlipNote: "Slip kemas tanpa harga (mode hadiah / dropship).",
    totalQtySummary: "Total Barang dalam Paket",
    colItem: "Produk",
    colVariation: "Varian",
    colQty: "Jml",
    colUnitPrice: "Harga Satuan",
    colTotal: "Subtotal",
    standardOption: "Standar",
    paymentSummary: "Ringkasan Pembayaran",
    subtotal: "Subtotal",
    itemsLabel: "produk",
    shipping: "Ongkos Kirim",
    serviceFee: "Biaya Layanan",
    tax: "Pajak (PPN)",
    uniqueCode: "Kode Unik",
    discount: "Diskon",
    taxFootNote: "Harga sudah termasuk pajak yang berlaku kecuali dinyatakan lain.",
    scanToVerify: "Pindai QR untuk verifikasi pesanan",
    visitLabel: "Atau kunjungi",
    needHelp: "Butuh bantuan?",
    statusLabels: {
      cancelled: "Dibatalkan",
      refunded: "Dana Dikembalikan",
      unpaid: "Menunggu Pembayaran",
      completed: "Selesai",
      shipping: "Dalam Pengiriman",
      processing: "Diproses",
    },
    paymentStatusLabels: {
      PAID: "Lunas",
      SETTLED: "Lunas",
      UNPAID: "Belum Bayar",
      PENDING: "Belum Bayar",
      UNPAID_NO_CHARGE: "Belum Dibayar (Tidak Ada Tagihan)",
      CANCELLED: "Dibatalkan",
      EXPIRED: "Kedaluwarsa",
      FAILED: "Gagal",
      REFUNDED: "Dikembalikan",
    },
    footerByStatus: {
      cancelled_unpaid: {
        title: "Pesanan Dibatalkan — Tanpa Tagihan",
        message:
          "Pesanan ini dibatalkan sebelum pembayaran selesai. Tidak ada dana yang dipotong dari akun Anda.",
      },
      cancelled_expired: {
        title: "Batas Pembayaran Berakhir",
        message:
          "Batas waktu pembayaran telah berakhir sebelum dana diterima sehingga pesanan otomatis dibatalkan tanpa tagihan.",
      },
      cancelled_failed: {
        title: "Pembayaran Gagal",
        message:
          "Transaksi pembayaran gagal atau ditolak oleh payment gateway. Tidak ada dana yang ditarik untuk pesanan ini.",
      },
      cancelled_paid: {
        title: "Pesanan Dibatalkan — Verifikasi Pengembalian Dana",
        message:
          "Pesanan ini dibatalkan setelah catatan pembayaran terdeteksi. Estimasi penyelesaian refund 1–3 hari kerja, atau hubungi bantuan dengan menyertakan No. Pesanan Anda.",
      },
      unpaid: {
        title: "Menunggu Pembayaran",
        message:
          "Invoice ini menunggu pembayaran. Mohon selesaikan pembayaran sebelum batas waktu berakhir agar pesanan dapat segera diproses.",
      },
      refunded: {
        title: "Pengembalian Dana Diproses",
        message:
          "Pembayaran untuk pesanan ini telah dikembalikan (estimasi dana masuk: 1–3 hari kerja sesuai bank/e-wallet). Simpan bukti ini sebagai arsip Anda.",
      },
      paid: {
        title: "Terima Kasih",
        message:
          "Pesanan Anda telah diterima dan dikonfirmasi. Terima kasih telah mendukung edupreneur kampus di TP PRENEURS!",
      },
    },
  },
};

export const buildAccountOrderInvoiceModel = ({
  order,
  groupedOrder,
  user,
  isIndo = false,
  orderDetail = null,
  brandLogoUrl = "",
  brandName = "TP PRENEURS",
  generatedContext = "",
}) => {
  const source = asObject(order);
  const grouped = asObject(groupedOrder);
  const userProfile = asObject(user);
  const detail = asObject(orderDetail);
  const labels = isIndo ? INVOICE_LABELS.id : INVOICE_LABELS.en;

  const rawRef = text(
    detail.orderMeta?.orderNo ||
    source.invoiceNo ||
    source.orderRef ||
    source.reference ||
    grouped.invoiceNo ||
    grouped.orderId ||
    source.id,
    ""
  );
  const placedAt = source.createdAt || grouped.createdAt || detail.createdAt || null;
  const orderNo =
    formatCompactOrderNumber(rawRef, source.id || grouped.id, placedAt) ||
    rawRef ||
    "PENDING";

  // Status resolution
  const rawOrderStatus = normalizeCode(
    source.status || grouped.orderStatus || detail.status?.code,
    "PENDING"
  );
  const rawPaymentStatus = normalizeCode(
    source.paymentStatus || grouped.paymentStatus || detail.paymentStatus?.code,
    "UNPAID"
  );

  const isCancelled =
    /CANCELLED|CANCELED|FAILED|EXPIRED|VOID/.test(rawOrderStatus) ||
    /CANCELLED|FAILED|EXPIRED/.test(rawPaymentStatus);
  const isRefunded =
    /REFUNDED|RETURNED/.test(rawOrderStatus) || /REFUNDED/.test(rawPaymentStatus);
  const isPaid =
    !isCancelled &&
    !isRefunded &&
    (rawPaymentStatus === "PAID" ||
      rawPaymentStatus === "SETTLED" ||
      /PROCESSING|PACKED|SHIPPED|IN_DELIVERY|DELIVERED|COMPLETE/.test(rawOrderStatus));
  const isCompleted =
    !isCancelled && !isRefunded && /DELIVERED|COMPLETE/.test(rawOrderStatus);
  const isShipping =
    !isCancelled && !isRefunded && /SHIPPED|IN_DELIVERY/.test(rawOrderStatus);

  let statusBucket = "unpaid";
  let statusTone = "warning";
  let documentTitle = labels.docTitleUnpaid;

  if (isCancelled) {
    statusBucket = "cancelled";
    statusTone = "danger";
    documentTitle = labels.docTitleCancelled;
  } else if (isRefunded) {
    statusBucket = "refunded";
    statusTone = "purple";
    documentTitle = labels.docTitleRefunded;
  } else if (isCompleted) {
    statusBucket = "completed";
    statusTone = "success";
    documentTitle = labels.docTitlePaid;
  } else if (isShipping) {
    statusBucket = "shipping";
    statusTone = "blue";
    documentTitle = labels.docTitlePaid;
  } else if (isPaid) {
    statusBucket = "processing";
    statusTone = "blue";
    documentTitle = labels.docTitlePaid;
  }

  const rawAttemptStatus = normalizeCode(source.paymentAttemptStatus, "");
  const hasCapturedPayment = Boolean(
    source.paidAt ||
    grouped.paidAt ||
    asArray(source.payments).some((p) => p?.paidAt || /PAID|SETTLED/i.test(String(p?.status || ""))) ||
    rawPaymentStatus === "PAID" ||
    rawPaymentStatus === "SETTLED"
  );

  const statusLabel = labels.statusLabels[statusBucket] || titleCase(rawOrderStatus);

  let effectivePaymentCode = rawPaymentStatus;
  let footerCopy = labels.footerByStatus.paid;

  if (isRefunded) {
    effectivePaymentCode = "REFUNDED";
    footerCopy = labels.footerByStatus.refunded;
  } else if (isCancelled) {
    if (rawPaymentStatus === "EXPIRED" || rawAttemptStatus === "EXPIRED") {
      effectivePaymentCode = "EXPIRED";
      footerCopy = labels.footerByStatus.cancelled_expired;
    } else if (rawPaymentStatus === "FAILED" || rawAttemptStatus === "FAILED") {
      effectivePaymentCode = "FAILED";
      footerCopy = labels.footerByStatus.cancelled_failed;
    } else if (hasCapturedPayment) {
      effectivePaymentCode = "REFUNDED";
      footerCopy = labels.footerByStatus.cancelled_paid;
    } else {
      effectivePaymentCode = "UNPAID_NO_CHARGE";
      footerCopy = labels.footerByStatus.cancelled_unpaid;
    }
  } else if (statusBucket === "unpaid") {
    effectivePaymentCode = rawPaymentStatus || "UNPAID";
    footerCopy = labels.footerByStatus.unpaid;
  } else if (isPaid) {
    effectivePaymentCode = "PAID";
    footerCopy = labels.footerByStatus.paid;
  }

  const paymentStatusLabel =
    labels.paymentStatusLabels[effectivePaymentCode] || titleCase(effectivePaymentCode);

  const realPaidAt = isPaid
    ? source.paidAt ||
    grouped.paidAt ||
    asArray(source.payments).find((p) => p?.paidAt)?.paidAt ||
    null
    : null;
  const realCancelledAt = isCancelled
    ? source.cancelledAt ||
    source.expiredAt ||
    source.updatedAt ||
    grouped.updatedAt ||
    null
    : null;
  const refundReference = isRefunded || (isCancelled && hasCapturedPayment)
    ? text(source.refundReference || source.refundRef || detail.returnDispute?.refundReference, "")
    : "";

  // Customer & Addresses (prioritize actual shipping recipient over generic/seed account name)
  const recipientCandidate = text(
    source.recipientName ||
      source.shippingDetails?.fullName ||
      source.shipping?.fullName ||
      detail.shippingAddress?.name ||
      ""
  );
  const accountNameCandidate = text(
    source.customerName ||
      source.customer?.name ||
      userProfile.name ||
      userProfile.displayName,
    ""
  );
  const customerName =
    recipientCandidate && isFixtureCustomerName(accountNameCandidate)
      ? recipientCandidate
      : recipientCandidate || accountNameCandidate || (isIndo ? "Pelanggan" : "Customer");

  const rawCustomerEmail = text(
    source.customerEmail || source.customer?.email || userProfile.email,
    ""
  );
  const customerEmail = isFixtureEmail(rawCustomerEmail) ? "" : rawCustomerEmail;
  const customerPhone = text(
    source.customerPhone ||
      source.shippingDetails?.phoneNumber ||
    source.customer?.phone ||
    detail.shippingAddress?.phone ||
    userProfile.phone,
    ""
  );

  const rawShippingAddr = text(
    source.shippingAddress ||
    source.customerAddress ||
    source.customer?.address ||
    detail.shippingAddress?.fullAddress,
    ""
  );
  const rawBillingAddr = text(
    source.billingAddress || rawShippingAddr,
    ""
  );
  const shippingLines = cleanAddressLines(rawShippingAddr);
  const billingLines = cleanAddressLines(rawBillingAddr);
  const isSameAddress =
    billingLines.length === 0 ||
    billingLines.join("|").toLowerCase() === shippingLines.join("|").toLowerCase();

  // Stores / Splits (support grouped.groups, source.groups, and source.storeSplits)
  const groupsSource = asArray(grouped.groups).length
    ? asArray(grouped.groups)
    : asArray(source.groups).length
      ? asArray(source.groups)
      : asArray(source.storeSplits);
  const isMultiStore = groupsSource.length > 1;
  const storeBreakdown = groupsSource.length
    ? groupsSource.map((group, index) => ({
        id: group.storeId || group.id || `store-${index}`,
        name: text(
          group.storeName ||
            group.merchantName ||
            group.store?.name ||
            source.storeName ||
            detail.storeProducts?.storeName,
          `${labels.merchant} ${index + 1}`
        ),
        suborderNumber: text(group.suborderNumber || group.suborderId, ""),
        totalRaw: asNumber(group.totalAmount),
        total: formatCurrency(asNumber(group.totalAmount)),
      }))
    : [
        {
          id: "primary-store",
          name: text(
            source.storeName ||
              source.store?.name ||
              source.merchantName ||
              detail.storeProducts?.storeName,
            "TP PRENEURS"
          ),
          suborderNumber: "",
          totalRaw: asNumber(source.totalAmount || source.total),
          total: formatCurrency(asNumber(source.totalAmount || source.total)),
        },
      ];

  // Line Items
  const allItems =
    groupsSource.length && asArray(groupsSource[0]?.items).length
      ? groupsSource.flatMap((g) => asArray(g.items))
      : asArray(
        source.items ||
        source.lineItems ||
        source.orderItems ||
        detail.storeProducts?.items
      );

  const itemsList = allItems.map((item, idx) => {
    const qty = Math.max(1, asNumber(item.quantity ?? item.qty, 1));
    const unitPriceNum = asNumber(
      item.unitPrice ?? item.price ?? item.priceSnapshot,
      0
    );
    const rawLineTotal = asNumber(
      item.totalPrice ?? item.lineTotal ?? item.subtotal,
      0
    );
    const computedLineTotal = qty * unitPriceNum;
    const totalNum = rawLineTotal > 0 ? rawLineTotal : computedLineTotal;
    const variantRaw =
      asArray(item.variantLines || item.variants || item.productVariants)
        .filter(Boolean)
        .join(" / ") ||
      text(item.variantLabel || item.variant || item.variantKey, "");

    const rawSku = text(
      item.sku || item.skuSnapshot || item.product?.sku,
      ""
    );
    return {
      id: item.id || item.productId || `item-${idx}`,
      name: text(
        item.name || item.productName || item.product?.name,
        isIndo ? "Produk" : "Product"
      ),
      sku: isPlaceholderValue(rawSku) ? "" : rawSku,
      variation:
        !variantRaw || /^standard(\s+option|\s+item)?$/i.test(variantRaw)
          ? labels.standardOption
          : variantRaw,
      qty,
      unitPriceRaw: unitPriceNum,
      unitPrice: formatCurrency(unitPriceNum),
      totalRaw: totalNum,
      total: formatCurrency(totalNum),
    };
  });

  // Payment Summary (with arithmetic guardrail so subtotal/grandTotal never collapse to Rp 0)
  const summarySource = asObject(grouped.summary);
  const detailSummary = asObject(detail.storeProducts?.summary);
  const computedItemsSubtotal = itemsList.reduce((acc, it) => acc + it.totalRaw, 0);
  const rawSubtotalNum = asNumber(
    source.subtotal ??
    source.subtotalAmount ??
    summarySource.subtotalAmount ??
    detailSummary.subtotal,
    0
  );
  const subtotalNum = rawSubtotalNum > 0 ? rawSubtotalNum : computedItemsSubtotal;
  const shippingNum = asNumber(
    source.shipping ??
    source.shippingAmount ??
    summarySource.shippingAmount ??
    detailSummary.shipping,
    0
  );
  const serviceFeeNum = asNumber(
    source.serviceFee ??
    source.serviceFeeAmount ??
    summarySource.serviceFeeAmount ??
    detailSummary.serviceFee,
    0
  );
  const taxNum = asNumber(
    source.taxAmount ?? source.tax ?? summarySource.taxAmount,
    0
  );
  const discountNum = asNumber(
    source.discount ??
    source.discountAmount ??
    summarySource.discountAmount ??
    detailSummary.discount,
    0
  );
  const computedBaseTotal = Math.max(
    0,
    subtotalNum + shippingNum + serviceFeeNum + taxNum - discountNum
  );
  const rawTotalNum = asNumber(
    source.totalAmount ??
    source.total ??
    source.grandTotal ??
    summarySource.grandTotal ??
    detailSummary.total,
    0
  );
  const baseTotalNum = rawTotalNum > 0 ? rawTotalNum : computedBaseTotal;

  const rawPaymentMethod = text(
    source.paymentMethodLabel ||
    detail.orderMeta?.paymentMethod ||
    source.paymentMethod ||
    grouped.paymentMethod,
    ""
  );
  const paymentMethodDisplay = normalizePaymentMethodLabel(rawPaymentMethod, isIndo);

  // Unique transfer code reconciliation (e.g. Direct Pay Rp 147 -> Grand Total Rp 28.147)
  const explicitUniqueCode = asNumber(
    source.uniqueCodeAmount ?? source.uniqueCode ?? grouped.uniqueCodeAmount,
    0
  );
  const explicitPaidAmount = asNumber(source.paidAmount ?? grouped.paidAmount, 0);
  const bridgeAmountMatch = rawPaymentMethod.match(/Rp\s*([\d.,]+)/i);
  const parsedBridgeAmount = bridgeAmountMatch
    ? asNumber(bridgeAmountMatch[1].replace(/[.,]/g, ""), 0)
    : 0;
  let uniqueCodeNum = 0;
  if (explicitUniqueCode >= 1 && explicitUniqueCode <= 999) {
    uniqueCodeNum = Math.round(explicitUniqueCode);
  } else if (explicitPaidAmount > baseTotalNum && explicitPaidAmount - baseTotalNum <= 999) {
    uniqueCodeNum = Math.round(explicitPaidAmount - baseTotalNum);
  } else if (parsedBridgeAmount > baseTotalNum && parsedBridgeAmount - baseTotalNum <= 999) {
    uniqueCodeNum = Math.round(parsedBridgeAmount - baseTotalNum);
  }
  const totalNum = uniqueCodeNum > 0 ? baseTotalNum + uniqueCodeNum : baseTotalNum;
  const rawGatewayRef = text(
    source.gatewayTransactionRef ||
    source.ipaymuDirectInstruction?.transactionId ||
    source.paymentRef ||
    source.duitkuReference ||
    asArray(source.payments).find((p) => p?.providerRef)?.providerRef,
    ""
  );
  const normalizeRefKey = (val) => String(val || "").replace(/[^a-z0-9]/gi, "").toLowerCase();
  const orderIdentityKeys = new Set(
    [orderNo, source.invoiceNo, source.merchantOrderId, rawRef]
      .map(normalizeRefKey)
      .filter(Boolean)
  );
  const isDuplicateOrderRef =
    Boolean(rawGatewayRef) && orderIdentityKeys.has(normalizeRefKey(rawGatewayRef));
  const gatewayReference =
    !isDuplicateOrderRef && !isPlaceholderValue(rawGatewayRef) ? rawGatewayRef : "";

  // Shipment (complete for physical orders; hide noise for digital/cancelled)
  const isPhysicalOrder = !source.isNonPhysicalOrder;
  const shipments = asArray(grouped.shipments || source.shipments);
  const primaryShipment = shipments[0] ? asObject(shipments[0]) : {};
  const rawCourierCode = text(primaryShipment.courierCode || source.courierCode);
  const rawCourierService = text(primaryShipment.courierService || source.courierService);
  const normalizedCourierName = !isPlaceholderValue(rawCourierCode)
    ? normalizeCourierDisplayName(rawCourierCode)
    : "";
  const normalizedCourierService = !isPlaceholderValue(rawCourierService)
    ? rawCourierService.toUpperCase()
    : "";
  const courierParts = [normalizedCourierName, normalizedCourierService].filter(Boolean);
  const dedupedCourierParts = courierParts.filter(
    (part, index) =>
      index === 0 ||
      part.toUpperCase() !== courierParts[index - 1].toUpperCase()
  );
  const rawCourier = dedupedCourierParts.join(" - ");
  const courierDisplay =
    !isPhysicalOrder
      ? ""
      : rawCourier ||
        (!isPlaceholderValue(detail.shippingInfo?.courier)
          ? text(detail.shippingInfo?.courier)
          : "");
  const persistedTracking = text(
    primaryShipment.trackingNumber || source.trackingNumber,
    ""
  );
  const rawTracking = isCancelled
    ? persistedTracking
    : persistedTracking || text(detail.shippingInfo?.trackingNumber, "");
  const trackingNo = isPlaceholderValue(rawTracking) ? "" : rawTracking;
  const rawShipmentRef = text(source.shipmentRef || "", "");
  const shipmentRef =
    !isPhysicalOrder || trackingNo || isCancelled
      ? ""
      : !isPlaceholderValue(rawShipmentRef)
        ? rawShipmentRef
        : `${orderNo}-S01`;
  const shipByRaw =
    source.shipByDeadline ||
    (!isCancelled && !isCompleted && isPhysicalOrder && realPaidAt
      ? new Date(new Date(realPaidAt).getTime() + 48 * 3600 * 1000).toISOString()
      : null);
  const shipBy = isPhysicalOrder && !isCancelled && !isCompleted && shipByRaw
    ? formatShortDate(shipByRaw, isIndo)
    : "";

  const storeLocation = text(
    source.storeLocation ||
      [source.store?.city, source.store?.province].filter(Boolean).join(", "),
    ""
  );
  const storePhone = text(
    source.storePhone || source.store?.phone || source.store?.whatsapp,
    ""
  );

  const rawBuyerNote = text(
    source.note || source.buyerNote || detail.orderMeta?.sellerNote,
    ""
  );
  const buyerNote = isPlaceholderValue(rawBuyerNote) ? "" : rawBuyerNote;

  const totalItemQty = itemsList.reduce((acc, it) => acc + it.qty, 0);

  const verifyUrl = `https://tppreneurs.com/order/${encodeURIComponent(orderNo)}`;
  const verifyDisplayUrl = `tppreneurs.com/order/${orderNo}`;
  const supportUrl = isIndo
    ? "https://tppreneurs.com/bantuan"
    : "https://tppreneurs.com/help";
  const supportDisplayUrl = isIndo
    ? "tppreneurs.com/bantuan"
    : "tppreneurs.com/help";

  return {
    isIndo: Boolean(isIndo),
    brand: {
      name: text(brandName, "TP PRENEURS"),
      logoUrl: text(brandLogoUrl, ""),
    },
    labels,
    meta: {
      documentTitle,
      orderId: orderNo,
      invoiceDate: formatDateTime(placedAt || new Date(), isIndo),
      paymentDate: realPaidAt ? formatDateTime(realPaidAt, isIndo) : "",
      cancelledDate: realCancelledAt ? formatDateTime(realCancelledAt, isIndo) : "",
      status: {
        bucket: statusBucket,
        label: statusLabel,
        tone: statusTone,
        isCancelled,
        isUnpaid: statusBucket === "unpaid",
        isPaid,
        isCompleted,
        isRefunded,
      },
      isMultiStore,
      adminCopyStamp:
        String(generatedContext || "").toLowerCase() === "admin"
          ? `${isIndo ? "Dicetak via Admin Panel" : "Generated via Admin Panel"} | ${formatDateTime(new Date(), isIndo)}`
          : "",
    },
    customer: {
      name: customerName,
      email: customerEmail,
      phone: isPlaceholderValue(customerPhone) ? "" : customerPhone,
    },
    addresses: {
      shippingLines,
      billingLines,
      isSameAddress,
    },
    primaryStoreName: storeBreakdown[0]?.name || "TP PRENEURS",
    merchant: {
      name: storeBreakdown[0]?.name || "TP PRENEURS",
      location: storeLocation,
      phone: isPlaceholderValue(storePhone) ? "" : storePhone,
    },
    storeBreakdown,
    shipment: {
      isPhysical: isPhysicalOrder,
      courier: courierDisplay,
      trackingNo,
      shipmentRef,
      shipBy,
    },
    items: itemsList,
    payment: {
      method: paymentMethodDisplay,
      statusCode: effectivePaymentCode,
      statusLabel: paymentStatusLabel,
      gatewayReference,
      refundReference: isPlaceholderValue(refundReference) ? "" : refundReference,
      showRefundSla: isRefunded || (isCancelled && hasCapturedPayment),
      subtotalRaw: subtotalNum,
      subtotal: formatCurrency(subtotalNum),
      shippingRaw: shippingNum,
      shipping: formatCurrency(shippingNum),
      hasShipping: !source.isNonPhysicalOrder,
      serviceFeeRaw: serviceFeeNum,
      serviceFee: formatCurrency(serviceFeeNum),
      hasServiceFee: serviceFeeNum > 0,
      taxRaw: taxNum,
      tax: formatCurrency(taxNum),
      hasTax: taxNum > 0,
      uniqueCodeRaw: uniqueCodeNum,
      uniqueCode: formatCurrency(uniqueCodeNum),
      hasUniqueCode: uniqueCodeNum > 0,
      discountRaw: discountNum,
      discount: discountNum > 0 ? `- ${formatCurrency(discountNum)}` : formatCurrency(0),
      hasDiscount: discountNum > 0,
      totalRaw: totalNum,
      total: formatCurrency(totalNum),
      itemCount: totalItemQty || itemsList.length,
    },
    notes: {
      buyerNote,
    },
    verification: {
      verifyUrl,
      verifyDisplayUrl,
      supportUrl,
      supportDisplayUrl,
    },
    footer: footerCopy,
  };
};

export const validateInvoiceModelForRender = (invoiceData) => {
  const errors = [];
  if (!invoiceData || typeof invoiceData !== "object") {
    throw new Error("Invoice model is missing.");
  }

  const stringFieldsToScan = [
    ["meta.documentTitle", invoiceData.meta?.documentTitle],
    ["meta.orderId", invoiceData.meta?.orderId],
    ["meta.status.label", invoiceData.meta?.status?.label],
    ["payment.statusLabel", invoiceData.payment?.statusLabel],
    ["payment.method", invoiceData.payment?.method],
    ["primaryStoreName", invoiceData.primaryStoreName],
    ["customer.name", invoiceData.customer?.name],
  ];

  for (const [field, val] of stringFieldsToScan) {
    const str = String(val ?? "").trim();
    if (!str) {
      errors.push(`${field} must be a non-empty string`);
    } else if (/\[object\s+object\]/i.test(str)) {
      errors.push(`${field} contains raw serialized object (${str})`);
    }
  }

  if (invoiceData.customer?.email && isFixtureEmail(invoiceData.customer.email)) {
    errors.push(`Fixture email detected in customer.email (${invoiceData.customer.email})`);
  }

  if (
    /self-hosted bridge|gmail-apps-script|pelunasan otomatis via/i.test(
      String(invoiceData.payment?.method || "")
    )
  ) {
    errors.push(`Internal bridge log leaked in payment.method (${invoiceData.payment?.method})`);
  }

  const items = Array.isArray(invoiceData.items) ? invoiceData.items : [];
  for (const item of items) {
    if (item.qty > 0 && item.unitPriceRaw > 0 && item.totalRaw <= 0) {
      errors.push(`Item "${item.name}" has zero lineTotal despite positive qty & unitPrice`);
    }
  }

  const hasPricedItems = items.some((it) => it.qty > 0 && it.unitPriceRaw > 0);
  if (hasPricedItems && Number(invoiceData.payment?.subtotalRaw || 0) <= 0) {
    errors.push("Invoice subtotal cannot be Rp 0 when priced items exist");
  }

  if (!text(invoiceData.verification?.verifyUrl)) {
    errors.push("verification.verifyUrl is required for QR code generation");
  }

  if (errors.length > 0) {
    throw new Error(`Invoice render guardrail failed: ${errors.join("; ")}`);
  }
  return true;
};
