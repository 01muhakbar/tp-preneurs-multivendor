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
const normalizeCode = (value, fallback = "UNKNOWN") =>
  text(value, fallback).toUpperCase().replace(/\s+/g, "_");

const titleCase = (str) => {
  if (!str) return "";
  return String(str)
    .toLowerCase()
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
};

const formatDateTime = (value, isIndo = false) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(isIndo ? "id-ID" : "en-US", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
};

const normalizePaymentMethodLabel = (rawMethod, isIndo = false) => {
  const value = text(rawMethod);
  if (!value || value === "-") return isIndo ? "Pembayaran Online" : "Online Payment";
  const upper = value.toUpperCase();
  if (upper === "IPAYMU") return "iPaymu";
  if (upper === "DUITKU") return "Duitku POP";
  if (upper === "PLATFORM_DIRECT") return "Platform Direct Pay";
  if (upper === "STRIPE") return "Stripe";
  if (upper === "COD") return isIndo ? "Bayar di Tempat (COD)" : "Cash on Delivery (COD)";
  return value;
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
    docTitleCancelled: "ORDER SUMMARY",
    docTitleRefunded: "REFUND RECEIPT",
    invoiceNo: "Order / Invoice No.",
    issuedDate: "Issued Date",
    paymentDate: "Payment Date",
    cancelledDate: "Cancelled Date",
    grandTotal: "Grand Total",
    billedShippedTo: "Customer & Delivery Address",
    billingSameAsShipping: "Billing address is the same as shipping address.",
    billingAddress: "Billing Address",
    shippingAddress: "Shipping Address",
    paymentAndDelivery: "Payment & Shipment Details",
    paymentMethod: "Payment Method",
    paymentStatus: "Payment Status",
    transactionRef: "Transaction Ref",
    merchant: "Merchant / Store",
    courier: "Courier",
    trackingNo: "Tracking No.",
    buyerNote: "Buyer Note",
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
      CANCELLED: "Cancelled",
      EXPIRED: "Expired",
      FAILED: "Failed",
      REFUNDED: "Refunded",
    },
    footerByStatus: {
      cancelled: {
        title: "Order Cancelled",
        message:
          "This order has been cancelled and no payment is required. If funds were already deducted, please contact our support team for refund verification.",
      },
      unpaid: {
        title: "Awaiting Payment",
        message:
          "This document is an unpaid order summary. Please complete payment before the deadline so your order can be processed.",
      },
      refunded: {
        title: "Refund Processed",
        message:
          "This transaction has been refunded. Please retain this document for your financial records.",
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
    docTitleCancelled: "RINGKASAN PESANAN",
    docTitleRefunded: "BUKTI PENGEMBALIAN DANA",
    invoiceNo: "No. Pesanan / Faktur",
    issuedDate: "Tanggal Terbit",
    paymentDate: "Tanggal Bayar",
    cancelledDate: "Tanggal Dibatalkan",
    grandTotal: "Total Pembayaran",
    billedShippedTo: "Penerima & Alamat Pengiriman",
    billingSameAsShipping: "Alamat penagihan sama dengan alamat pengiriman.",
    billingAddress: "Alamat Penagihan",
    shippingAddress: "Alamat Pengiriman",
    paymentAndDelivery: "Detail Pembayaran & Pengiriman",
    paymentMethod: "Metode Pembayaran",
    paymentStatus: "Status Pembayaran",
    transactionRef: "Referensi Transaksi",
    merchant: "Toko / Penjual",
    courier: "Kurir",
    trackingNo: "No. Resi",
    buyerNote: "Catatan Pembeli",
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
      CANCELLED: "Dibatalkan",
      EXPIRED: "Kedaluwarsa",
      FAILED: "Gagal",
      REFUNDED: "Dikembalikan",
    },
    footerByStatus: {
      cancelled: {
        title: "Pesanan Dibatalkan",
        message:
          "Pesanan ini telah dibatalkan dan tidak memerlukan pembayaran. Jika dana Anda sudah terpotong, silakan hubungi layanan bantuan kami untuk verifikasi pengembalian dana.",
      },
      unpaid: {
        title: "Menunggu Pembayaran",
        message:
          "Dokumen ini merupakan ringkasan pesanan yang belum dibayar. Mohon selesaikan pembayaran sebelum batas waktu berakhir agar pesanan dapat segera diproses.",
      },
      refunded: {
        title: "Pengembalian Dana Diproses",
        message:
          "Transaksi ini telah dikembalikan dananya. Mohon simpan dokumen ini sebagai arsip transaksi Anda.",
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

  const statusLabel = labels.statusLabels[statusBucket] || titleCase(rawOrderStatus);
  const effectivePaymentCode = isCancelled
    ? rawPaymentStatus === "EXPIRED"
      ? "EXPIRED"
      : "CANCELLED"
    : isRefunded
      ? "REFUNDED"
      : isPaid
        ? "PAID"
        : rawPaymentStatus;
  const paymentStatusLabel =
    labels.paymentStatusLabels[effectivePaymentCode] || titleCase(effectivePaymentCode);

  const realPaidAt = isPaid
    ? source.paidAt ||
      grouped.paidAt ||
      asArray(source.payments).find((p) => p?.paidAt)?.paidAt ||
      null
    : null;
  const realCancelledAt = isCancelled
    ? source.cancelledAt || source.updatedAt || grouped.updatedAt || null
    : null;

  // Footer copy bound strictly to order status
  const footerCopy =
    statusBucket === "cancelled"
      ? labels.footerByStatus.cancelled
      : statusBucket === "refunded"
        ? labels.footerByStatus.refunded
        : statusBucket === "unpaid"
          ? labels.footerByStatus.unpaid
          : labels.footerByStatus.paid;

  // Customer & Addresses
  const customerName = text(
    source.customerName ||
      source.customer?.name ||
      detail.shippingAddress?.name ||
      userProfile.name ||
      userProfile.displayName,
    isIndo ? "Pelanggan" : "Customer"
  );
  const customerEmail = text(
    source.customerEmail || source.customer?.email || userProfile.email,
    ""
  );
  const customerPhone = text(
    source.customerPhone ||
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

  // Stores / Splits
  const groupsSource = asArray(grouped.groups).length
    ? asArray(grouped.groups)
    : asArray(source.storeSplits);
  const isMultiStore = groupsSource.length > 1;
  const storeBreakdown = groupsSource.length
    ? groupsSource.map((group, index) => ({
        id: group.storeId || group.id || `store-${index}`,
        name: text(
          group.storeName || group.merchantName || detail.storeProducts?.storeName,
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
              source.merchantName ||
              detail.storeProducts?.storeName,
            "TP PRENEURS Merchant"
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
    const qty = Math.max(1, asNumber(item.quantity || item.qty, 1));
    const unitPriceNum = asNumber(
      item.unitPrice ?? item.price ?? item.priceSnapshot,
      0
    );
    const totalNum = asNumber(item.totalPrice ?? item.lineTotal, qty * unitPriceNum);
    const variantRaw =
      asArray(item.variantLines || item.variants || item.productVariants)
        .filter(Boolean)
        .join(" / ") ||
      text(item.variantLabel || item.variant || item.variantKey, "");

    return {
      id: item.id || item.productId || `item-${idx}`,
      name: text(
        item.name || item.productName || item.product?.name,
        isIndo ? "Produk" : "Product"
      ),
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

  // Payment Summary
  const summarySource = asObject(grouped.summary);
  const detailSummary = asObject(detail.storeProducts?.summary);
  const subtotalNum = asNumber(
    source.subtotal ??
      source.subtotalAmount ??
      summarySource.subtotalAmount ??
      detailSummary.subtotal,
    itemsList.reduce((acc, it) => acc + it.totalRaw, 0)
  );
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
  const totalNum = asNumber(
    source.totalAmount ??
      source.total ??
      source.grandTotal ??
      summarySource.grandTotal ??
      detailSummary.total,
    Math.max(0, subtotalNum + shippingNum + serviceFeeNum + taxNum - discountNum)
  );

  const rawPaymentMethod = text(
    source.paymentMethodLabel ||
      detail.orderMeta?.paymentMethod ||
      source.paymentMethod ||
      grouped.paymentMethod,
    ""
  );
  const paymentMethodDisplay = normalizePaymentMethodLabel(rawPaymentMethod, isIndo);
  const gatewayReference = text(
    detail.orderMeta?.gatewayOrderId ||
      source.paymentRef ||
      source.gatewayOrderId ||
      source.duitkuReference ||
      asArray(source.payments).find((p) => p?.providerRef)?.providerRef,
    ""
  );

  // Shipment (conditional — hide empty placeholders!)
  const shipments = asArray(grouped.shipments || source.shipments);
  const primaryShipment = shipments[0] ? asObject(shipments[0]) : {};
  const rawCourier = [
    text(primaryShipment.courierCode || source.courierCode),
    text(primaryShipment.courierService || source.courierService),
  ]
    .filter((v) => !isPlaceholderValue(v))
    .join(" ");
  const courierDisplay =
    rawCourier ||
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

  const rawBuyerNote = text(
    source.note || source.buyerNote || detail.orderMeta?.sellerNote,
    ""
  );
  const buyerNote = isPlaceholderValue(rawBuyerNote) ? "" : rawBuyerNote;

  const totalItemQty = itemsList.reduce((acc, it) => acc + it.qty, 0);

  const verifyUrl = `https://tppreneurs.com/order/${encodeURIComponent(orderNo)}`;
  const verifyDisplayUrl = `tppreneurs.com/order/${orderNo}`;
  const supportUrl = "https://tppreneurs.com/bantuan";
  const supportDisplayUrl = "tppreneurs.com/bantuan";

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
    storeBreakdown,
    shipment: {
      courier: courierDisplay,
      trackingNo,
    },
    items: itemsList,
    payment: {
      method: paymentMethodDisplay,
      statusLabel: paymentStatusLabel,
      gatewayReference: isPlaceholderValue(gatewayReference) ? "" : gatewayReference,
      subtotalRaw: subtotalNum,
      subtotal: formatCurrency(subtotalNum),
      shippingRaw: shippingNum,
      shipping: formatCurrency(shippingNum),
      hasShipping: shippingNum > 0,
      serviceFeeRaw: serviceFeeNum,
      serviceFee: formatCurrency(serviceFeeNum),
      hasServiceFee: serviceFeeNum > 0,
      taxRaw: taxNum,
      tax: formatCurrency(taxNum),
      hasTax: taxNum > 0,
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
