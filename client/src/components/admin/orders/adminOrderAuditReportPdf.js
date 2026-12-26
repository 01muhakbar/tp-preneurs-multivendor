import { jsPDF } from "jspdf";
import {
  generateInvoiceQrDataUrl,
  loadInvoiceLogoAsset,
} from "../../../pages/account/invoice/accountOrderInvoicePdf.js";
import { formatCurrency } from "../../../utils/format.js";

const NAVY = [3, 76, 133]; // #034c85
const ORANGE = [254, 111, 5]; // #fe6f05
const INK = [15, 23, 42]; // #0f172a
const BODY = [30, 41, 59]; // #1e293b
const MUTED = [71, 85, 105]; // #475569
const BORDER = [203, 213, 225]; // #cbd5e1
const SOFT_BG = [248, 250, 252]; // #f8fafc
const RED = [185, 28, 28]; // #b91c1c
const GREEN = [21, 128, 61]; // #15803d

const text = (value, fallback = "") => {
  const normalized = String(value ?? "").trim();
  return normalized || fallback;
};

const formatDateTime = (value, isIndo = false) => {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat(isIndo ? "id-ID" : "en-US", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
};

const cleanAddress = (raw) => {
  const cleaned = String(raw || "")
    .split(",")
    .map((p) => p.replace(/\s*[-–—]\s*$/, "").trim())
    .filter((p) => p && p !== "-")
    .join(", ");
  return cleaned || "—";
};

const formatCompactOrderNumber = (invoiceNo, orderId, createdAt) => {
  const raw = String(invoiceNo || "").trim();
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

const resolveMethodLabel = (order) => {
  const direct = text(
    order?.paymentMethodLabel ||
    order?.methodLabel ||
    order?.collection?.paymentMethodLabel ||
    order?.groups?.[0]?.paymentMethodLabel
  );
  if (direct) return direct;
  const raw = text(order?.paymentMethod || order?.method).toLowerCase();
  if (raw === "ipaymu") return "iPaymu";
  if (raw === "platform_direct" || raw === "direct_pay") return "Platform Direct Pay";
  if (raw === "duitku") return "Duitku POP";
  if (raw === "qris") return "Static QRIS";
  if (raw === "cod" || raw === "cash") return "COD";
  return raw ? raw.toUpperCase() : "—";
};

const resolveCollectionRail = (order) => {
  const explicit = text(order?.collectionRail || order?.collection?.collectionRail);
  if (explicit) return explicit;
  const provider = text(order?.collection?.provider).toUpperCase();
  if (provider) return provider;
  const raw = text(order?.paymentMethod || order?.method).toUpperCase();
  if (raw.includes("IPAYMU")) return "IPAYMU";
  if (raw.includes("PLATFORM_DIRECT") || raw.includes("DIRECT")) return "PLATFORM_DIRECT";
  if (raw.includes("DUITKU")) return "DUITKU_POP";
  if (raw.includes("QRIS")) return "STATIC_QRIS";
  return raw || "—";
};

export function buildAdminOrderAuditReportModel({ order, isIndo = false, brandLogoUrl = "" }) {
  if (!order) return null;
  const orderId = Number(order.id || order.orderId || 0);
  const rawInvoiceNo = text(order.invoiceNo || order.ref || "");
  const orderNo = formatCompactOrderNumber(rawInvoiceNo, orderId, order.createdAt);
  const groups = Array.isArray(order.groups) ? order.groups : [];
  const rawItems =
    Array.isArray(order.items) && order.items.length > 0
      ? order.items
      : groups.flatMap((g) =>
        (Array.isArray(g?.items) ? g.items : []).map((it) => ({
          ...it,
          storeName: g.storeName || it.storeName || null,
        }))
      );

  const rawStatus = text(order.rawStatus || order.status || "pending").toLowerCase();
  const paymentStatus = text(order.paymentStatus || "UNPAID").toUpperCase();
  const isCancelled =
    rawStatus.includes("cancel") ||
    paymentStatus === "CANCELLED" ||
    paymentStatus === "EXPIRED";
  const isPaid = paymentStatus === "PAID" || paymentStatus === "SETTLED";
  const isDelivered = rawStatus === "delivered" || rawStatus === "complete";

  const statusTone = isCancelled ? "red" : isDelivered || isPaid ? "green" : "orange";
  const orderStatusLabel = isCancelled
    ? isIndo ? "DIBATALKAN" : "CANCELLED"
    : isDelivered
      ? isIndo ? "SELESAI" : "DELIVERED"
      : rawStatus === "shipped" || rawStatus === "shipping"
        ? isIndo ? "DIKIRIM" : "SHIPPED"
        : rawStatus === "processing"
          ? isIndo ? "DIPROSES" : "PROCESSING"
          : isIndo ? "MENUNGGU" : "PENDING";

  const paymentStatusLabel =
    paymentStatus === "PAID" || paymentStatus === "SETTLED"
      ? isIndo ? "LUNAS (PAID)" : "PAID"
      : paymentStatus === "CANCELLED"
        ? isIndo ? "DIBATALKAN (CANCELLED)" : "CANCELLED"
        : paymentStatus === "EXPIRED"
          ? isIndo ? "KEDALUWARSA (EXPIRED)" : "EXPIRED"
          : paymentStatus === "FAILED"
            ? isIndo ? "GAGAL (FAILED)" : "FAILED"
            : paymentStatus === "PENDING_CONFIRMATION"
              ? isIndo ? "MENUNGGU KONFIRMASI" : "PENDING CONFIRMATION"
              : isIndo ? "BELUM BAYAR (UNPAID)" : "UNPAID";

  const subtotal = Number(order.subtotal ?? order.subtotalAmount ?? 0);
  const shipping = Number(order.shipping ?? order.shippingDetails?.shippingFee ?? 0);
  const serviceFee = Number(order.serviceFeeAmount ?? 0);
  const discount = Number(order.discount ?? 0);
  const totalAmount = Number(order.totalAmount ?? order.total ?? 0);

  const items = rawItems.map((it, idx) => {
    const qty = Math.max(1, Number(it.qty ?? it.quantity ?? 1));
    const unitPrice = Number(it.price ?? it.priceSnapshot ?? 0);
    const lineTotal = Number(it.lineTotal ?? it.totalPrice ?? unitPrice * qty);
    return {
      index: idx + 1,
      name: text(it.productName || it.name || it.product?.name, "Product"),
      storeName: text(it.storeName, ""),
      variant: text(it.variantLabel || it.variantKey, "Standard"),
      sku: text(it.sku, "—"),
      qty,
      unitPrice,
      unitPriceFormatted: formatCurrency(unitPrice),
      lineTotal,
      lineTotalFormatted: formatCurrency(lineTotal),
    };
  });

  const suborders = groups.map((g, idx) => {
    const rawSub = text(g.suborderNumber);
    const cleanSub =
      !rawSub || rawSub.includes("STORE-IDEMP") || !rawSub.startsWith("TP-")
        ? `${orderNo}-S${String(idx + 1).padStart(2, "0")}`
        : rawSub;
    return {
      suborderId: g.suborderId || idx + 1,
      suborderNo: cleanSub,
      storeName: text(g.storeName, `Store #${g.storeId || idx + 1}`),
      paymentStatus: text(g.paymentStatus, paymentStatus),
      fulfillmentStatus: text(g.fulfillmentStatus, rawStatus.toUpperCase()),
      courier: [text(g.courierName || g.courierCode), text(g.courierService)].filter(Boolean).join(" / ") || "—",
      trackingNumber: text(g.trackingNumber || g.trackingNo, ""),
      trackingEvents: Array.isArray(g.trackingEvents) ? g.trackingEvents : [],
      totalAmount: Number(g.totalAmount || 0),
      totalFormatted: formatCurrency(Number(g.totalAmount || 0)),
    };
  });

  const rawGatewayRef = text(
    order.gatewayTransactionRef ||
    order.collection?.ipaymuDirectInstruction?.transactionId ||
    ""
  );
  const isSameAsOrder =
    rawGatewayRef &&
    (rawGatewayRef.toLowerCase() === orderNo.toLowerCase() ||
      rawGatewayRef.toLowerCase() === rawInvoiceNo.toLowerCase());
  const gatewayRef = isSameAsOrder ? "—" : rawGatewayRef || "—";

  const weightVal = Number(order.packageWeight ?? order.shippingDetails?.totalWeight ?? 0);
  const packageWeightLabel =
    order.isNonPhysicalOrder
      ? isIndo ? "Non-Fisik (Digital / Jasa)" : "Non-Physical (Digital / Service)"
      : weightVal > 0
        ? `${Number(weightVal.toFixed(2))} kg`
        : "—";

  const primaryCourier = [
    text(order.shippingDetails?.courier || order.shippingDetails?.courierCode),
    text(order.shippingDetails?.service || order.shippingDetails?.courierService),
  ]
    .filter(Boolean)
    .join(" — ");
  const primaryTracking = text(
    order.shippingDetails?.trackingNumber || order.shippingDetails?.trackingNo || ""
  );

  const verifyUrl = `https://tppreneurs.com/admin/orders/${encodeURIComponent(orderNo)}`;

  return {
    isIndo: Boolean(isIndo),
    brandLogoUrl: text(brandLogoUrl, ""),
    generatedAt: formatDateTime(new Date().toISOString(), isIndo),
    docTitle: isIndo
      ? "LAPORAN AUDIT & REKONSILIASI PESANAN"
      : "ADMIN AUDIT & RECONCILIATION REPORT",
    docSubtitle: isIndo
      ? "Dokumen Internal Read-Only • TP PRENEURS Admin Workspace"
      : "Internal Read-Only Audit Document • TP PRENEURS Admin Workspace",
    orderId,
    orderNo,
    rawInvoiceNo: rawInvoiceNo && rawInvoiceNo !== orderNo ? rawInvoiceNo : null,
    checkoutMode: text(order.checkoutMode, "SINGLE_STORE"),
    createdAt: formatDateTime(order.createdAt, isIndo),
    updatedAt: formatDateTime(order.updatedAt, isIndo),
    orderStatusLabel,
    statusTone,
    isCancelled,
    isNonPhysicalOrder: Boolean(order.isNonPhysicalOrder),
    customer: {
      name: text(order.customerName, "Guest"),
      email: text(order.customerEmail, "—"),
      phone: text(order.customerPhone, "—"),
      address: cleanAddress(order.customerAddress),
      notes: text(order.customerNotes, ""),
    },
    paymentAudit: {
      methodLabel: resolveMethodLabel(order),
      collectionRail: resolveCollectionRail(order),
      paymentStatusLabel,
      paymentStatusCode: paymentStatus,
      claimState: text(order.claimState || order.collection?.claimState, "—"),
      attemptStatus: text(order.attemptStatus || order.collection?.attemptStatus, "—"),
      callbackState: text(order.callbackState || order.collection?.callbackState, "NONE"),
      gatewayRef,
      manualReviewReason: text(order.manualReviewReason || order.collection?.manualReviewReason, ""),
    },
    financials: {
      subtotal: formatCurrency(subtotal),
      shipping: formatCurrency(shipping),
      serviceFee: formatCurrency(serviceFee),
      discount: discount > 0 ? `- ${formatCurrency(discount)}` : null,
      total: formatCurrency(totalAmount),
      itemCount: items.reduce((s, it) => s + it.qty, 0) || items.length,
    },
    logistics: {
      courier: order.isNonPhysicalOrder
        ? isIndo ? "Tidak memerlukan kurir fisik" : "No physical shipping required"
        : primaryCourier || "—",
      trackingNumber: primaryTracking || (isCancelled ? (isIndo ? "Pesanan dibatalkan" : "Order cancelled") : "—"),
      packageWeightLabel,
    },
    suborders,
    items,
    verifyUrl,
  };
}

export async function downloadAdminOrderAuditReportPdf(reportModel) {
  if (!reportModel) throw new Error("Audit report data is unavailable.");
  const { isIndo } = reportModel;

  const qrDataUrl = await generateInvoiceQrDataUrl(reportModel.verifyUrl);
  let logoAsset = null;
  if (reportModel.brandLogoUrl) {
    try {
      logoAsset = await loadInvoiceLogoAsset(reportModel.brandLogoUrl);
    } catch {
      logoAsset = null;
    }
  }

  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
    compress: true,
  });

  const pageW = 210;
  const pageH = 297;
  const margin = 14;
  const contentW = pageW - margin * 2;
  let y = 0;

  const ensureSpace = (neededMm) => {
    if (y + neededMm > pageH - 18) {
      doc.addPage();
      y = 14;
    }
  };

  // Top brand accent bar
  doc.setFillColor(...NAVY);
  doc.rect(0, 0, 152, 3.2, "F");
  doc.setFillColor(...ORANGE);
  doc.rect(152, 0, 58, 3.2, "F");
  y = 11;

  // HEADER 2 COLUMNS
  if (logoAsset?.dataUrl) {
    const ratio = (logoAsset.width || 1) / (logoAsset.height || 1);
    if (ratio < 1.8) {
      const emblemH = 10;
      const emblemW = emblemH * ratio;
      doc.addImage(logoAsset.dataUrl, "PNG", margin, y - 1, emblemW, emblemH);
      const wordX = margin + emblemW + 2.5;
      doc.setFont("helvetica", "bold");
      doc.setFontSize(15);
      doc.setTextColor(...NAVY);
      doc.text("TP", wordX, y + 5.8);
      const tpW = doc.getTextWidth("TP");
      doc.setTextColor(...ORANGE);
      doc.text("PRENEURS", wordX + tpW + 1, y + 5.8);
    } else {
      const maxH = 10;
      const maxW = 46;
      let drawW = maxH * ratio;
      let drawH = maxH;
      if (drawW > maxW) {
        drawW = maxW;
        drawH = drawW / ratio;
      }
      doc.addImage(logoAsset.dataUrl, "PNG", margin, y - 1, drawW, drawH);
    }
  } else {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(15);
    doc.setTextColor(...NAVY);
    doc.text("TP", margin, y + 6);
    const tpW = doc.getTextWidth("TP");
    doc.setTextColor(...ORANGE);
    doc.text("PRENEURS", margin + tpW + 1, y + 6);
  }

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...MUTED);
  doc.text(reportModel.docSubtitle, margin, y + 13);

  // Right header: doc title + orderNo + status badge + generated timestamp
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11.5);
  doc.setTextColor(...NAVY);
  doc.text(reportModel.docTitle, pageW - margin, y + 3, { align: "right" });

  doc.setFont("courier", "bold");
  doc.setFontSize(11);
  doc.setTextColor(...INK);
  doc.text(`#${reportModel.orderNo}  (ID #${reportModel.orderId})`, pageW - margin, y + 8.5, {
    align: "right",
  });

  const badgeColor =
    reportModel.statusTone === "red"
      ? RED
      : reportModel.statusTone === "green"
        ? GREEN
        : ORANGE;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(...badgeColor);
  doc.text(
    `${reportModel.orderStatusLabel}  •  ${reportModel.paymentAudit.paymentStatusLabel}`,
    pageW - margin,
    y + 13.5,
    { align: "right" }
  );

  y += 18;
  doc.setDrawColor(...NAVY);
  doc.setLineWidth(0.45);
  doc.line(margin, y, pageW - margin, y);
  y += 5;

  const drawSectionHeading = (title) => {
    ensureSpace(14);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(...NAVY);
    doc.text(title.toUpperCase(), margin, y + 3.5);
    doc.setDrawColor(...BORDER);
    doc.setLineWidth(0.25);
    doc.line(margin, y + 5, pageW - margin, y + 5);
    y += 8;
  };

  // SECTION 1: ORDER & CUSTOMER SNAPSHOT (2-Column Grid)
  drawSectionHeading(isIndo ? "1. Ringkasan Pesanan & Pelanggan" : "1. Order & Customer Snapshot");
  const colW = (contentW - 6) / 2;
  const col2X = margin + colW + 6;

  const leftMeta = [
    [isIndo ? "No. Pesanan Kanonis" : "Canonical Order No", reportModel.orderNo],
    ...(reportModel.rawInvoiceNo
      ? [[isIndo ? "Ref Internal DB" : "Internal DB Ref", reportModel.rawInvoiceNo]]
      : []),
    [isIndo ? "Mode Checkout" : "Checkout Mode", reportModel.checkoutMode],
    [isIndo ? "Tanggal Dibuat" : "Created At", reportModel.createdAt],
    [isIndo ? "Terakhir Diperbarui" : "Updated At", reportModel.updatedAt],
    [isIndo ? "Dicetak Pada" : "Generated At", reportModel.generatedAt],
  ];

  const rightMeta = [
    [isIndo ? "Nama Pelanggan" : "Customer Name", reportModel.customer.name],
    ["Email", reportModel.customer.email],
    [isIndo ? "No. Telepon" : "Phone", reportModel.customer.phone],
    [isIndo ? "Alamat Pengiriman" : "Shipping Address", reportModel.customer.address],
  ];

  let ly = y;
  for (const [k, v] of leftMeta) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.8);
    doc.setTextColor(...MUTED);
    doc.text(k, margin, ly + 3);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.2);
    doc.setTextColor(...INK);
    const valLines = doc.splitTextToSize(String(v), colW - 34).slice(0, 2);
    doc.text(valLines, margin + 34, ly + 3);
    ly += Math.max(4.8, valLines.length * 3.8 + 1.2);
  }

  let ry = y;
  for (const [k, v] of rightMeta) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.8);
    doc.setTextColor(...MUTED);
    doc.text(k, col2X, ry + 3);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.2);
    doc.setTextColor(...INK);
    const valLines = doc.splitTextToSize(String(v), colW - 32).slice(0, 4);
    doc.text(valLines, col2X + 32, ry + 3);
    ry += Math.max(4.8, valLines.length * 3.8 + 1.2);
  }

  y = Math.max(ly, ry) + 4;

  // SECTION 2: PAYMENT RAIL & RECONCILIATION SNAPSHOT
  drawSectionHeading(
    isIndo ? "2. Snapshot Rekonsiliasi Pembayaran (Single Source of Truth)" : "2. Payment Rail & Reconciliation Snapshot"
  );
  ensureSpace(26);
  doc.setFillColor(...SOFT_BG);
  doc.setDrawColor(...BORDER);
  doc.setLineWidth(0.25);
  doc.roundedRect(margin, y, contentW, 24, 2, 2, "FD");

  const payCells = [
    [isIndo ? "Metode & Channel" : "Payment Method", reportModel.paymentAudit.methodLabel],
    ["Collection Rail", reportModel.paymentAudit.collectionRail],
    [isIndo ? "Status Bayar" : "Payment Status", reportModel.paymentAudit.paymentStatusLabel],
    [isIndo ? "Referensi Gateway" : "Gateway Ref", reportModel.paymentAudit.gatewayRef],
    ["Claim / Attempt", `${reportModel.paymentAudit.claimState} / ${reportModel.paymentAudit.attemptStatus}`],
    ["Callback State", reportModel.paymentAudit.callbackState],
  ];

  const cellW = contentW / 3;
  payCells.forEach(([label, val], idx) => {
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    const cx = margin + 4 + col * cellW;
    const cy = y + 4.5 + row * 10.5;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7);
    doc.setTextColor(...MUTED);
    doc.text(label.toUpperCase(), cx, cy);
    doc.setFont("courier", "bold");
    doc.setFontSize(8.3);
    doc.setTextColor(...INK);
    const clipped = doc.splitTextToSize(String(val), cellW - 8)[0] || "—";
    doc.text(clipped, cx, cy + 4.2);
  });
  y += 28;

  if (reportModel.paymentAudit.manualReviewReason) {
    ensureSpace(8);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.8);
    doc.setTextColor(...RED);
    doc.text(
      `Manual Review Note: ${reportModel.paymentAudit.manualReviewReason}`,
      margin,
      y + 3
    );
    y += 7;
  }

  // SECTION 3: ORDER ITEMS & FINANCIAL SUMMARY
  drawSectionHeading(
    isIndo ? "3. Rincian Item & Ringkasan Keuangan" : "3. Itemized Breakdown & Financial Summary"
  );
  ensureSpace(20);
  doc.setFillColor(...NAVY);
  doc.rect(margin, y, contentW, 6.5, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.8);
  doc.setTextColor(255, 255, 255);
  doc.text("#", margin + 2, y + 4.4);
  doc.text(isIndo ? "Produk" : "Product", margin + 9, y + 4.4);
  doc.text("SKU", margin + 92, y + 4.4);
  doc.text("Qty", margin + 128, y + 4.4, { align: "center" });
  doc.text(isIndo ? "Harga Satuan" : "Unit Price", margin + 154, y + 4.4, { align: "right" });
  doc.text("Subtotal", pageW - margin - 2, y + 4.4, { align: "right" });
  y += 8;

  for (const item of reportModel.items) {
    ensureSpace(12);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...BODY);
    doc.text(String(item.index), margin + 2, y + 3);

    doc.setFont("helvetica", "bold");
    doc.setTextColor(...INK);
    const titleStr = item.storeName ? `${item.name} (${item.storeName})` : item.name;
    const nameLines = doc.splitTextToSize(titleStr, 80).slice(0, 2);
    doc.text(nameLines, margin + 9, y + 3);

    doc.setFont("courier", "normal");
    doc.setFontSize(7.4);
    doc.setTextColor(...MUTED);
    const skuText = doc.splitTextToSize(item.sku, 30)[0] || "—";
    doc.text(skuText, margin + 92, y + 3);

    doc.setFont("courier", "bold");
    doc.setFontSize(8);
    doc.setTextColor(...INK);
    doc.text(String(item.qty), margin + 128, y + 3, { align: "center" });
    doc.text(item.unitPriceFormatted, margin + 154, y + 3, { align: "right" });
    doc.text(item.lineTotalFormatted, pageW - margin - 2, y + 3, { align: "right" });

    const rowH = Math.max(6, nameLines.length * 3.8 + 2.5);
    y += rowH;
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.2);
    doc.line(margin, y - 0.8, pageW - margin, y - 0.8);
  }

  // Financial Totals Box (right-aligned, tabular)
  ensureSpace(32);
  y += 3;
  const sumX = margin + contentW - 76;
  const sumW = 76;
  const finRows = [
    [`${isIndo ? "Subtotal" : "Subtotal"} (${reportModel.financials.itemCount})`, reportModel.financials.subtotal],
    [isIndo ? "Ongkos Kirim" : "Shipping Fee", reportModel.financials.shipping],
    [isIndo ? "Biaya Layanan" : "Service Fee", reportModel.financials.serviceFee],
    ...(reportModel.financials.discount
      ? [[isIndo ? "Diskon" : "Discount", reportModel.financials.discount]]
      : []),
  ];

  for (const [k, v] of finRows) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.2);
    doc.setTextColor(...MUTED);
    doc.text(k, sumX, y + 3);
    doc.setFont("courier", "bold");
    doc.setTextColor(...INK);
    doc.text(v, sumX + sumW, y + 3, { align: "right" });
    y += 4.8;
  }

  doc.setFillColor(...SOFT_BG);
  doc.setDrawColor(...NAVY);
  doc.setLineWidth(0.4);
  doc.rect(sumX - 2, y + 0.5, sumW + 4, 8, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(...NAVY);
  doc.text(isIndo ? "TOTAL PEMBAYARAN" : "GRAND TOTAL", sumX, y + 5.7);
  doc.setFont("courier", "bold");
  doc.setFontSize(10);
  doc.text(reportModel.financials.total, sumX + sumW, y + 5.7, { align: "right" });
  y += 13;

  // SECTION 4: SUBORDERS & LOGISTICS AUDIT
  drawSectionHeading(
    isIndo ? "4. Audit Suborder, Pengiriman & Pelacakan" : "4. Suborder, Logistics & Tracking Audit"
  );
  ensureSpace(22);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.2);
  doc.setTextColor(...BODY);
  doc.text(
    `${isIndo ? "Kurir" : "Courier"}: ${reportModel.logistics.courier}   •   ${isIndo ? "Berat" : "Weight"}: ${reportModel.logistics.packageWeightLabel}   •   ${isIndo ? "No. Resi" : "Tracking"}: ${reportModel.logistics.trackingNumber}`,
    margin,
    y + 3
  );
  y += 7;

  if (reportModel.suborders.length > 0) {
    for (const sub of reportModel.suborders) {
      ensureSpace(14);
      doc.setFillColor(...SOFT_BG);
      doc.setDrawColor(...BORDER);
      doc.setLineWidth(0.2);
      doc.rect(margin, y, contentW, 10, "FD");

      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.setTextColor(...INK);
      doc.text(`${sub.storeName} (${sub.suborderNo})`, margin + 3, y + 4.2);

      doc.setFont("courier", "bold");
      doc.setFontSize(8);
      doc.setTextColor(...NAVY);
      doc.text(sub.totalFormatted, pageW - margin - 3, y + 4.2, { align: "right" });

      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.4);
      doc.setTextColor(...MUTED);
      doc.text(
        `Payment: ${sub.paymentStatus}   •   Fulfillment: ${sub.fulfillmentStatus}   •   Tracking Events: ${sub.trackingEvents.length}`,
        margin + 3,
        y + 8.3
      );
      y += 12;
    }
  }

  // FOOTER (QR + Confidential Audit Stamp)
  const footerY = Math.max(y + 4, pageH - 28);
  if (footerY > pageH - 22) {
    doc.addPage();
  }
  const fy = footerY > pageH - 22 ? pageH - 28 : footerY;
  doc.setDrawColor(...BORDER);
  doc.setLineWidth(0.25);
  doc.line(margin, fy, pageW - margin, fy);

  if (qrDataUrl) {
    doc.addImage(qrDataUrl, "PNG", margin, fy + 2.5, 16, 16);
  }
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(...NAVY);
  doc.text(
    isIndo ? "VERIFIKASI AUDIT INTERNAL" : "INTERNAL AUDIT VERIFICATION",
    margin + 19,
    fy + 7
  );
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.2);
  doc.setTextColor(...MUTED);
  doc.text(
    isIndo
      ? "Dokumen ini dihasilkan otomatis dari snapshot tervalidasi TP PRENEURS Admin Workspace (Read-Only)."
      : "Generated automatically from a validated TP PRENEURS Admin Workspace snapshot (Read-Only).",
    margin + 19,
    fy + 11.5
  );
  doc.setFont("courier", "normal");
  doc.setFontSize(7);
  doc.text(reportModel.verifyUrl, margin + 19, fy + 16);

  const safeOrderNo = reportModel.orderNo.replace(/[^A-Za-z0-9-_]/g, "");
  doc.save(`TP-PRENEURS-Audit-Report-${safeOrderNo}.pdf`);
}
