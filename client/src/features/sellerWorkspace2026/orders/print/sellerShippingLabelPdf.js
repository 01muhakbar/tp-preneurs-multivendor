import { jsPDF } from "jspdf";
import JsBarcode from "jsbarcode";
import QRCode from "qrcode";
import { loadInvoiceLogoAsset } from "../../../../pages/account/invoice/accountOrderInvoicePdf.js";

const NAVY = [3, 76, 133]; // #034c85
const ORANGE = [254, 111, 5]; // #fe6f05
const INK = [15, 23, 42]; // #0f172a
const MUTED = [71, 85, 105]; // #475569
const BORDER = [148, 163, 184]; // #94a3b8
const SOFT_BG = [248, 250, 252]; // #f8fafc

const text = (value, fallback = "") => {
  const normalized = String(value ?? "").trim();
  return normalized || fallback;
};

export const formatShippingLabelDate = (value, isIndo = true) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(isIndo ? "id-ID" : "en-US", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
};

export const hasMeaningfulVariant = (items = []) =>
  (Array.isArray(items) ? items : []).some((item) => {
    const val = text(item?.variantLabel);
    return Boolean(val && val !== "-" && !/^standard(\s+item|\s+option)?$/i.test(val));
  });

export const generateShippingBarcodeDataUrl = (barcodeValue) => {
  const safeVal = text(barcodeValue);
  if (!safeVal || typeof document === "undefined") return "";
  const canvas = document.createElement("canvas");
  JsBarcode(canvas, safeVal, {
    format: "CODE128",
    displayValue: false,
    margin: 2,
    height: 110,
    width: 3,
    background: "#ffffff",
    lineColor: "#000000",
  });
  return canvas.toDataURL("image/png");
};

export const generateShippingQrDataUrl = async (qrValue) => {
  const safeVal = text(qrValue);
  if (!safeVal) throw new Error("QR payload is empty.");
  return QRCode.toDataURL(safeVal, {
    margin: 1,
    width: 240,
    errorCorrectionLevel: "M",
    color: { dark: "#000000", light: "#ffffff" },
  });
};

export const buildShippingLabelViewModel = (label, isIndo = true) => {
  if (!label) return null;
  const orderNo = text(label.order?.orderNumber, "-");
  const suborderNo = text(label.order?.suborderNumber, orderNo);
  const pickupCode = text(label.shipment?.pickupCode, "-");
  const barcodeValue = text(label.shipment?.barcodeValue, suborderNo);
  const qrValue = text(label.shipment?.qrValue, `https://tppreneurs.com/order/tracking/${orderNo}`);
  const rawCourierName = text(label.courier?.name, "");
  const serviceLabel = text(label.serviceLabel || label.courier?.service, "STANDARD").toUpperCase();
  const courierUpper = rawCourierName.toUpperCase();
  const courierName =
    !courierUpper || courierUpper === "COURIER" || courierUpper === serviceLabel
      ? "TP LOGISTICS"
      : courierUpper;
  const courierHeaderLine =
    courierName === serviceLabel ? serviceLabel : `${courierName} • ${serviceLabel}`;
  const isCod = Boolean(label.order?.cod);
  const cashBadge = isCod ? "COD" : "CASHLESS";
  const cashNote = isCod
    ? isIndo
      ? "Tagih pembayaran tunai sesuai nominal COD kepada penerima"
      : "Collect Cash on Delivery payment from recipient"
    : isIndo
      ? "Non-tunai • Penjual tidak perlu bayar ongkir ke kurir"
      : "Cashless • Seller does not pay shipping fee to courier";

  const city = text(label.recipient?.city, isIndo ? "KOTA TUJUAN" : "DESTINATION CITY").toUpperCase();
  const district = text(label.recipient?.district, isIndo ? "KECAMATAN" : "DISTRICT").toUpperCase();
  const postalCode = text(label.recipient?.postalCode, "");
  const routeDistrictLine = postalCode ? `${district} • ${postalCode}` : district;

  const deadlineRaw = label.shipment?.shipByDeadline || label.shipment?.estimatedDelivery || null;
  const deadlineFormatted = formatShippingLabelDate(deadlineRaw, isIndo);
  const deadlineLabel = deadlineFormatted
    ? label.shipment?.shipBySource === "SLA_COMPUTED"
      ? `${deadlineFormatted} (SLA)`
      : deadlineFormatted
    : isIndo
      ? "Sesuai Jadwal Kurir"
      : "Per Courier Schedule";

  const items = Array.isArray(label.items) ? label.items : [];
  const showVariantCol = hasMeaningfulVariant(items);

  return {
    orderNo,
    suborderNo,
    pickupCode,
    barcodeValue,
    qrValue,
    courierName,
    serviceLabel,
    courierHeaderLine,
    isCod,
    cashBadge,
    cashNote,
    city,
    district,
    postalCode,
    routeDistrictLine,
    weightLabel: text(label.package?.weightLabel, "-"),
    totalQty: Number(label.package?.totalPhysicalItems || items.reduce((s, i) => s + Number(i.qty || 0), 0)),
    deadlineLabel,
    recipient: {
      name: text(label.recipient?.name, "-"),
      phone: text(label.recipient?.phone, "-"),
      address: text(label.recipient?.address, "-"),
      postalCode,
    },
    sender: {
      name: text(label.sender?.name || label.sender?.storeName, "Seller"),
      storeName: text(label.sender?.storeName, ""),
      phone: text(label.sender?.phone, "-"),
      address: text(label.sender?.address, "-"),
    },
    items: items.slice(0, 8).map((item, idx) => ({
      index: idx + 1,
      name: text(item?.productName, "Product"),
      sku: text(item?.sku, "-"),
      variant: text(item?.variantLabel, "-"),
      qty: Number(item?.qty || 1),
    })),
    showVariantCol,
    hasNonPhysicalItems: Boolean(label.meta?.hasNonPhysicalItems),
  };
};

export async function downloadSellerShippingLabelPdf(label, { logoUrl = "", isIndo = true } = {}) {
  const vm = buildShippingLabelViewModel(label, isIndo);
  if (!vm) throw new Error("Data label pengiriman tidak tersedia.");
  validateShippingLabelForRender(vm);

  const barcodeDataUrl = generateShippingBarcodeDataUrl(vm.barcodeValue);
  if (!barcodeDataUrl) throw new Error("Gagal membuat barcode pengiriman.");
  const qrDataUrl = await generateShippingQrDataUrl(vm.qrValue);
  if (!qrDataUrl) throw new Error("Gagal membuat QR verifikasi pengiriman.");

  let logoAsset = null;
  if (logoUrl) {
    try {
      logoAsset = await loadInvoiceLogoAsset(logoUrl);
    } catch {
      logoAsset = null;
    }
  }

  // Exact 100mm x 150mm thermal label portrait PDF
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: [100, 150],
    compress: true,
  });

  const pageW = 100;
  const margin = 4;
  const contentW = pageW - margin * 2; // 92mm
  let y = 3.5;

  // Outer clean thermal border
  doc.setDrawColor(...INK);
  doc.setLineWidth(0.35);
  doc.rect(2.5, 2.5, 95, 145);

  // Top brand accent bar (#034c85 + thin #fe6f05)
  doc.setFillColor(...NAVY);
  doc.rect(2.5, 2.5, 72, 1.8, "F");
  doc.setFillColor(...ORANGE);
  doc.rect(74.5, 2.5, 23, 1.8, "F");
  y = 6.2;

  // ZONE 1: HEADER (Brand + Courier on left | Priority Badge + Giant Pickup Code on right)
  const leftW = 54;
  const rightX = margin + leftW + 2;
  const rightW = contentW - leftW - 2;

  if (logoAsset?.dataUrl) {
    const ratio = (logoAsset.width || 1) / (logoAsset.height || 1);
    if (ratio < 1.8) {
      const emblemH = 7.4;
      const emblemW = emblemH * ratio;
      doc.addImage(logoAsset.dataUrl, "PNG", margin, y - 0.8, emblemW, emblemH);
      const wordX = margin + emblemW + 1.8;
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10.5);
      doc.setTextColor(...NAVY);
      doc.text("TP", wordX, y + 4.2);
      const tpW = doc.getTextWidth("TP");
      doc.setTextColor(...ORANGE);
      doc.text("PRENEURS", wordX + tpW + 0.8, y + 4.2);
    } else {
      const maxH = 8.4;
      const maxW = 44;
      let drawW = maxH * ratio;
      let drawH = maxH;
      if (drawW > maxW) {
        drawW = maxW;
        drawH = drawW / ratio;
      }
      doc.addImage(logoAsset.dataUrl, "PNG", margin, y - 0.6, drawW, drawH);
    }
  } else {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10.5);
    doc.setTextColor(...NAVY);
    doc.text("TP", margin, y + 4);
    const tpW = doc.getTextWidth("TP");
    doc.setTextColor(...ORANGE);
    doc.text("PRENEURS", margin + tpW + 0.8, y + 4);
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(...INK);
  doc.text(vm.courierHeaderLine, margin, y + 10.2);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(6.5);
  doc.setTextColor(...MUTED);
  doc.text(`${isIndo ? "No. Pesanan" : "Order No"}: ${vm.orderNo}`, margin, y + 13.8);

  // Right side: Priority Badge (CASHLESS / COD) + High-Contrast Inverted Pickup Code
  doc.setFillColor(...ORANGE);
  doc.roundedRect(rightX, y - 0.8, rightW, 5.2, 1, 1, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(255, 255, 255);
  doc.text(vm.cashBadge, rightX + rightW / 2, y + 2.8, { align: "center" });

  // Inverted black pickup code box for rapid thermal courier sorting
  doc.setFillColor(0, 0, 0);
  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.4);
  doc.roundedRect(rightX, y + 5.2, rightW, 9.8, 1, 1, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(5.5);
  doc.setTextColor(226, 232, 240);
  doc.text(isIndo ? "KODE PENGAMBILAN" : "PICKUP CODE", rightX + rightW / 2, y + 8.0, { align: "center" });
  doc.setFont("courier", "bold");
  doc.setFontSize(13.5);
  doc.setTextColor(255, 255, 255);
  doc.text(vm.pickupCode, rightX + rightW / 2, y + 13.6, { align: "center" });

  y += 16.5;

  // Divider
  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.45);
  doc.line(margin, y, pageW - margin, y);
  y += 2;

  // ZONE 2A: INVERTED HIGH-CONTRAST SORTATION ROUTE BOXES (#000000 bg, #FFFFFF text)
  const halfW = (contentW - 2) / 2;
  doc.setFillColor(0, 0, 0);
  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.4);
  doc.rect(margin, y, halfW, 9.5, "FD");
  doc.rect(margin + halfW + 2, y, halfW, 9.5, "FD");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(255, 255, 255);
  const cityLines = doc.splitTextToSize(vm.city, halfW - 3).slice(0, 2);
  doc.text(cityLines, margin + halfW / 2, y + (cityLines.length > 1 ? 4.0 : 6.0), { align: "center" });

  const distLines = doc.splitTextToSize(vm.routeDistrictLine, halfW - 3).slice(0, 2);
  doc.text(distLines, margin + halfW + 2 + halfW / 2, y + (distLines.length > 1 ? 4.0 : 6.0), { align: "center" });
  y += 11.2;

  // ZONE 2B: CRISP SHORT BARCODE
  doc.addImage(barcodeDataUrl, "PNG", margin + 4, y, contentW - 8, 14.5);
  y += 15.2;
  doc.setFont("courier", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(...INK);
  doc.text(vm.barcodeValue, pageW / 2, y + 2.5, { align: "center" });
  y += 4.5;

  doc.setDrawColor(...BORDER);
  doc.setLineWidth(0.25);
  doc.line(margin, y, pageW - margin, y);
  y += 2.2;

  // ZONE 3: RECIPIENT (dominant) + SENDER & QR
  const recW = 54;
  const sendX = margin + recW + 2;
  const sendW = contentW - recW - 2;

  // Left: Recipient
  let ry = y;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(6.5);
  doc.setTextColor(...NAVY);
  doc.text(isIndo ? "PENERIMA" : "RECIPIENT", margin, ry + 2.2);
  ry += 3.6;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(...INK);
  const recNameLines = doc.splitTextToSize(vm.recipient.name, recW - 1).slice(0, 2);
  doc.text(recNameLines, margin, ry + 2.5);
  ry += recNameLines.length * 3.8 + 0.5;

  doc.setFont("courier", "bold");
  doc.setFontSize(8);
  doc.setTextColor(...INK);
  doc.text(vm.recipient.phone, margin, ry + 2);
  ry += 3.6;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(...INK);
  const recAddrLines = doc.splitTextToSize(vm.recipient.address, recW - 1).slice(0, 5);
  doc.text(recAddrLines, margin, ry + 2);
  ry += recAddrLines.length * 3.2 + 1;

  // Right: Sender + QR
  let sy = y;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(6.5);
  doc.setTextColor(...MUTED);
  doc.text(isIndo ? "PENGIRIM" : "SENDER", sendX, sy + 2.2);
  sy += 3.5;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.8);
  doc.setTextColor(...INK);
  const sendNameLines = doc.splitTextToSize(vm.sender.name, sendW).slice(0, 2);
  doc.text(sendNameLines, sendX, sy + 2);
  sy += sendNameLines.length * 3.2 + 0.4;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(6.6);
  doc.setTextColor(...MUTED);
  const sendAddrLines = doc.splitTextToSize(vm.sender.address, sendW).slice(0, 3);
  doc.text(sendAddrLines, sendX, sy + 1.8);
  sy += sendAddrLines.length * 2.8 + 0.8;

  doc.setFont("courier", "normal");
  doc.setFontSize(6.8);
  doc.setTextColor(...INK);
  doc.text(vm.sender.phone, sendX, sy + 1.8);
  sy += 3.5;

  // QR positioned cleanly on right bottom of Zone 3
  const qrSize = 18;
  doc.addImage(qrDataUrl, "PNG", pageW - margin - qrSize, sy, qrSize, qrSize);
  sy += qrSize + 1;

  y = Math.max(ry, sy) + 1;

  // Divider
  doc.setDrawColor(...NAVY);
  doc.setLineWidth(0.3);
  doc.line(margin, y, pageW - margin, y);
  y += 2;

  // ZONE 4: HIGH-CONTRAST META STRIP (Weight | Ship-By SLA | Payment Note) — pure white bg + bold black border
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.5);
  doc.rect(margin, y, contentW, 11.5, "FD");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(7);
  doc.setTextColor(0, 0, 0);
  doc.text(`${isIndo ? "Berat" : "Weight"}: ${vm.weightLabel}`, margin + 2, y + 4);
  doc.text(`${isIndo ? "Batas Kirim" : "Ship By"}: ${vm.deadlineLabel}`, margin + 31, y + 4);
  doc.text(`Qty: ${vm.totalQty}`, pageW - margin - 2, y + 4, { align: "right" });

  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.25);
  doc.line(margin + 1.5, y + 5.7, pageW - margin - 1.5, y + 5.7);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(6.6);
  doc.setTextColor(0, 0, 0);
  doc.text(vm.cashNote, margin + 2, y + 9.4);
  y += 13.5;

  // CUT LINE: Dashed separator so seller can fold/cut item list for buyer privacy
  if (typeof doc.setLineDashPattern === "function") {
    doc.setLineDashPattern([1.6, 1.2], 0);
  }
  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.35);
  doc.line(margin, y + 1.2, pageW - margin, y + 1.2);
  if (typeof doc.setLineDashPattern === "function") {
    doc.setLineDashPattern([], 0);
  }
  const cutLabel = isIndo
    ? "POTONG / LIPAT DAFTAR PRODUK (PRIVASI)"
    : "CUT / FOLD ITEM LIST (PRIVACY)";
  doc.setFont("helvetica", "bold");
  doc.setFontSize(5.4);
  const cutLabelW = doc.getTextWidth(cutLabel) + 4;
  doc.setFillColor(255, 255, 255);
  doc.rect(pageW / 2 - cutLabelW / 2, y - 0.5, cutLabelW, 3.2, "F");
  doc.setTextColor(0, 0, 0);
  doc.text(cutLabel, pageW / 2, y + 1.9, { align: "center" });
  y += 4.2;

  // ZONE 5: COMPACT PRODUCT TABLE (pure black thermal header, monospace SKU, conditional Variasi)
  doc.setFillColor(0, 0, 0);
  doc.rect(margin, y, contentW, 5.2, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(6.8);
  doc.setTextColor(255, 255, 255);

  const colNoX = margin + 1.5;
  const colNameX = margin + 7;
  const colSkuX = vm.showVariantCol ? margin + 45 : margin + 54;
  const colVarX = margin + 68;
  const colQtyX = pageW - margin - 1.5;

  doc.text("#", colNoX, y + 3.6);
  doc.text(isIndo ? "Nama Produk" : "Product", colNameX, y + 3.6);
  doc.text("SKU", colSkuX, y + 3.6);
  if (vm.showVariantCol) {
    doc.text(isIndo ? "Variasi" : "Variant", colVarX, y + 3.6);
  }
  doc.text("Qty", colQtyX, y + 3.6, { align: "right" });
  y += 6.2;

  for (const item of vm.items) {
    if (y > 140) break;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(6.8);
    doc.setTextColor(...INK);
    doc.text(String(item.index), colNoX, y + 2.5);

    const nameMaxW = vm.showVariantCol ? 36 : 45;
    const nameLines = doc.splitTextToSize(item.name, nameMaxW).slice(0, 2);
    doc.setFont("helvetica", "bold");
    doc.text(nameLines, colNameX, y + 2.5);

    doc.setFont("courier", "normal");
    doc.setFontSize(6.4);
    const skuMaxW = vm.showVariantCol ? 21 : 28;
    const skuLines = doc.splitTextToSize(item.sku, skuMaxW).slice(0, 2);
    doc.text(skuLines, colSkuX, y + 2.5);

    if (vm.showVariantCol) {
      doc.setFont("helvetica", "normal");
      const varLines = doc.splitTextToSize(item.variant, 16).slice(0, 2);
      doc.text(varLines, colVarX, y + 2.5);
    }

    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.2);
    doc.text(String(item.qty), colQtyX, y + 2.5, { align: "right" });

    const rowHeight = Math.max(nameLines.length, skuLines.length) * 3.1 + 1.8;
    y += rowHeight;
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.2);
    doc.line(margin, y - 0.6, pageW - margin, y - 0.6);
  }

  if (vm.hasNonPhysicalItems && y < 142) {
    doc.setFont("helvetica", "italic");
    doc.setFontSize(6);
    doc.setTextColor(...MUTED);
    doc.text(
      isIndo
        ? "*Label hanya memuat item fisik dari pesanan ini."
        : "*Label lists physical items only.",
      margin,
      144.5
    );
  }

  const safeOrderNo = vm.orderNo.replace(/[^A-Za-z0-9-_]/g, "");
  doc.save(`TP-PRENEURS-Shipping-Label-${safeOrderNo}.pdf`);
}

export function validateShippingLabelForRender(vm) {
  const errors = [];
  if (!vm || typeof vm !== "object") {
    throw new Error("Shipping label view model is missing.");
  }
  const fields = [
    ["orderNo", vm.orderNo],
    ["pickupCode", vm.pickupCode],
    ["barcodeValue", vm.barcodeValue],
    ["recipient.name", vm.recipient?.name],
    ["recipient.address", vm.recipient?.address],
  ];
  for (const [k, v] of fields) {
    const str = String(v ?? "").trim();
    if (!str || str === "-") errors.push(`${k} is missing`);
    if (/\[object\s+object\]/i.test(str)) errors.push(`${k} contains raw serialized object`);
    if (/STORE-IDEMP-/i.test(str)) errors.push(`${k} leaks internal idempotency key (${str})`);
  }
  if (/STANDARD\s*[•·-]\s*STANDARD/i.test(String(vm.courierHeaderLine || ""))) {
    errors.push(`courierHeaderLine contains duplicate STANDARD (${vm.courierHeaderLine})`);
  }
  if (errors.length > 0) {
    throw new Error(`Shipping label guardrail failed: ${errors.join("; ")}`);
  }
  return true;
}
