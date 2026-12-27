import { jsPDF } from "jspdf";
import QRCode from "qrcode";
import { validateInvoiceModelForRender } from "./accountOrderInvoiceAdapter.js";

const COLORS = {
  navy: [3, 76, 133],        // #034c85
  orange: [254, 111, 5],     // #fe6f05
  ink: [15, 27, 51],         // #0f1b33
  slate: [71, 85, 105],      // #475569
  muted: [100, 116, 139],    // #64748b
  border: [226, 232, 240],   // #e2e8f0
  subtleBg: [248, 250, 252], // #f8fafc
  white: [255, 255, 255],
  danger: [220, 38, 38],     // #dc2626
  dangerBg: [254, 242, 242],
  warning: [180, 83, 9],     // #b45309
  warningBg: [255, 251, 235],
  success: [5, 150, 105],    // #059669
  successBg: [236, 253, 245],
  purple: [124, 58, 237],    // #7c3aed
  purpleBg: [245, 243, 255],
  blueBg: [239, 246, 255],
};

const getStatusPalette = (tone) => {
  switch (tone) {
    case "danger":
      return { text: COLORS.danger, bg: COLORS.dangerBg };
    case "warning":
      return { text: COLORS.warning, bg: COLORS.warningBg };
    case "success":
      return { text: COLORS.success, bg: COLORS.successBg };
    case "purple":
      return { text: COLORS.purple, bg: COLORS.purpleBg };
    default:
      return { text: COLORS.navy, bg: COLORS.blueBg };
  }
};

export async function generateInvoiceQrDataUrl(url) {
  const safeUrl = String(url || "").trim();
  if (!safeUrl) {
    throw new Error("Verification URL is missing for QR code generation.");
  }
  const dataUrl = await QRCode.toDataURL(safeUrl, {
    width: 220,
    margin: 1,
    errorCorrectionLevel: "M",
    color: {
      dark: "#0f1b33",
      light: "#ffffff",
    },
  });
  if (!dataUrl || !dataUrl.startsWith("data:image/png;base64,")) {
    throw new Error("Failed to generate deterministic QR code image.");
  }
  return dataUrl;
}

export async function loadInvoiceLogoAsset(url) {
  const safeUrl = String(url || "").trim();
  if (!safeUrl || typeof window === "undefined" || typeof document === "undefined") {
    return null;
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    let settled = false;
    const finish = (result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(result);
    };
    const timer = setTimeout(() => finish(null), 5000);
    img.onload = () => {
      try {
        const naturalW = img.naturalWidth || img.width || 0;
        const naturalH = img.naturalHeight || img.height || 0;
        if (!naturalW || !naturalH) {
          finish(null);
          return;
        }
        const maxCanvasW = 640;
        const scale = naturalW > maxCanvasW ? maxCanvasW / naturalW : 1;
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(naturalW * scale));
        canvas.height = Math.max(1, Math.round(naturalH * scale));
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          finish(null);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL("image/png");
        if (dataUrl && dataUrl.startsWith("data:image/png;base64,")) {
          finish({ dataUrl, width: canvas.width, height: canvas.height });
        } else {
          finish(null);
        }
      } catch {
        finish(null);
      }
    };
    img.onerror = () => finish(null);
    img.src = safeUrl;
  });
}

export async function downloadAccountOrderInvoicePdf(
  invoiceData,
  existingQrDataUrl = "",
  existingLogoAsset = null,
  options = {}
) {
  if (!invoiceData) {
    throw new Error("Invoice data is not available.");
  }

  const includePrices = options?.includePrices !== false;
  const isPackingSlip = !includePrices;

  // Strict pre-render schema & arithmetic integrity gate
  validateInvoiceModelForRender(invoiceData);

  // Deterministic asset guard: block PDF render if QR asset cannot be generated
  const [qrDataUrl, logoAsset] = await Promise.all([
    existingQrDataUrl && existingQrDataUrl.startsWith("data:image/")
      ? Promise.resolve(existingQrDataUrl)
      : generateInvoiceQrDataUrl(invoiceData.verification?.verifyUrl),
    existingLogoAsset?.dataUrl
      ? Promise.resolve(existingLogoAsset)
      : loadInvoiceLogoAsset(invoiceData.brand?.logoUrl),
  ]);

  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
    compress: true,
  });

  const pageWidth = 210;
  const pageHeight = 297;
  const marginX = 15;
  const contentWidth = pageWidth - marginX * 2;
  const rightEdge = pageWidth - marginX;
  const labels = invoiceData.labels;
  const { meta, customer, addresses, payment, shipment, items, notes, verification, footer, merchant } =
    invoiceData;

  let y = 16;

  // Top restrained brand bar (navy main + short orange accent)
  doc.setFillColor(...COLORS.navy);
  doc.rect(marginX, 10, contentWidth - 28, 1.4, "F");
  doc.setFillColor(...COLORS.orange);
  doc.rect(rightEdge - 26, 10, 26, 1.4, "F");

  // === 1. STRICT TWO-COLUMN HEADER (NO DUPLICATE 3-COLUMN STRIP) ===
  // Left Column: Synced TP PRENEURS logo image (with vector wordmark fallback) + tagline + store name
  let brandBottomY = y + 4;
  if (logoAsset?.dataUrl && logoAsset.width > 0 && logoAsset.height > 0) {
    const ratio = logoAsset.width / logoAsset.height;
    if (ratio < 1.8) {
      // Square/emblem logo: render crisp emblem + full vector TP PRENEURS wordmark side-by-side
      const emblemH = 10.5;
      const emblemW = emblemH * ratio;
      doc.addImage(logoAsset.dataUrl, "PNG", marginX, y - 2, emblemW, emblemH);
      const wordX = marginX + emblemW + 2.8;
      doc.setFont("helvetica", "bold");
      doc.setFontSize(17.5);
      doc.setTextColor(...COLORS.navy);
      doc.text("TP", wordX, y + 5.2);
      const tpWidth = doc.getTextWidth("TP");
      doc.setTextColor(...COLORS.orange);
      doc.text("PRENEURS", wordX + tpWidth + 1.2, y + 5.2);
      brandBottomY = y - 2 + emblemH;
    } else {
      const maxLogoW = 48;
      const maxLogoH = 11.5;
      let drawH = maxLogoH;
      let drawW = drawH * ratio;
      if (drawW > maxLogoW) {
        drawW = maxLogoW;
        drawH = drawW / ratio;
      }
      doc.addImage(logoAsset.dataUrl, "PNG", marginX, y - 2, drawW, drawH);
      brandBottomY = y - 2 + drawH;
    }
  } else {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(19);
    doc.setTextColor(...COLORS.navy);
    doc.text("TP", marginX, y + 4);
    const tpWidth = doc.getTextWidth("TP");
    doc.setTextColor(...COLORS.orange);
    doc.text("PRENEURS", marginX + tpWidth + 1.2, y + 4);
    brandBottomY = y + 5;
  }

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(...COLORS.muted);
  doc.text(labels.brandTagline, marginX, brandBottomY + 4.5);

  // Merchant identity line + store city/phone under brand
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(...COLORS.ink);
  doc.text(`${labels.merchant}: ${invoiceData.primaryStoreName}`, marginX, brandBottomY + 10.5);
  let leftHeaderBottomY = brandBottomY + 13;
  const merchantMetaLine = [merchant?.location, merchant?.phone].filter(Boolean).join(" | ");
  if (merchantMetaLine) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...COLORS.muted);
    doc.text(merchantMetaLine, marginX, brandBottomY + 15);
    leftHeaderBottomY = brandBottomY + 17.5;
  }

  // Right Column: Document Title + Invoice No + Semantic Status Badge + Dates
  const activeDocTitle = isPackingSlip ? labels.docTitlePackingSlip : meta.documentTitle;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14.5);
  doc.setTextColor(...COLORS.navy);
  doc.text(activeDocTitle, rightEdge, y + 3, { align: "right" });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.setTextColor(...COLORS.ink);
  doc.text(`#${meta.orderId}`, rightEdge, y + 8.5, { align: "right" });

  // Semantic Status Pill (Unpaid uses restrained brand orange accent)
  const statusPalette =
    meta.status.tone === "warning"
      ? { text: COLORS.orange, bg: COLORS.warningBg }
      : getStatusPalette(meta.status.tone);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.8);
  const badgeText = meta.status.label.toUpperCase();
  const badgeW = doc.getTextWidth(badgeText) + 7;
  const badgeH = 5.2;
  const badgeX = rightEdge - badgeW;
  const badgeY = y + 10.8;
  doc.setFillColor(...statusPalette.bg);
  doc.setDrawColor(...statusPalette.text);
  doc.setLineWidth(0.25);
  doc.roundedRect(badgeX, badgeY, badgeW, badgeH, 1.5, 1.5, "FD");
  doc.setTextColor(...statusPalette.text);
  doc.text(badgeText, badgeX + badgeW / 2, badgeY + 3.6, { align: "center" });

  let rightHeaderY = badgeY + badgeH + 4.5;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.2);
  doc.setTextColor(...COLORS.muted);
  doc.text(`${labels.issuedDate}: ${meta.invoiceDate || "-"}`, rightEdge, rightHeaderY, {
    align: "right",
  });
  rightHeaderY += 4.2;

  if (meta.status.isCancelled && meta.cancelledDate) {
    doc.text(`${labels.cancelledDate}: ${meta.cancelledDate}`, rightEdge, rightHeaderY, {
      align: "right",
    });
    rightHeaderY += 4.2;
  } else if (meta.paymentDate) {
    doc.text(`${labels.paymentDate}: ${meta.paymentDate}`, rightEdge, rightHeaderY, {
      align: "right",
    });
    rightHeaderY += 4.2;
  }

  y = Math.max(leftHeaderBottomY, rightHeaderY) + 2;
  doc.setDrawColor(...COLORS.border);
  doc.setLineWidth(0.35);
  doc.line(marginX, y, rightEdge, y);
  // Subtle restrained orange accent segment under header
  doc.setDrawColor(...COLORS.orange);
  doc.setLineWidth(0.6);
  doc.line(rightEdge - 24, y, rightEdge, y);
  y += 7.5;

  // === 2. TWO-COLUMN CUSTOMER & PAYMENT/SHIPMENT DETAILS (NO AVATAR, DEDUPED ADDRESS) ===
  const infoGap = 8;
  const infoColW = (contentWidth - infoGap) / 2;
  const leftX = marginX;
  const rightX = marginX + infoColW + infoGap;

  let leftY = y;
  let rightY = y;

  // Left: Customer & Delivery Address
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(...COLORS.navy);
  doc.text(labels.billedShippedTo.toUpperCase(), leftX, leftY);
  leftY += 5;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(...COLORS.ink);
  doc.text(customer.name, leftX, leftY);
  leftY += 4.5;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.8);
  doc.setTextColor(...COLORS.slate);
  if (customer.phone) {
    doc.text(customer.phone, leftX, leftY);
    leftY += 4.2;
  }
  if (customer.email) {
    doc.text(customer.email, leftX, leftY);
    leftY += 4.2;
  }
  if (addresses.shippingLines.length > 0) {
    const joinedAddr = addresses.shippingLines.join(", ");
    const wrappedAddr = doc.splitTextToSize(joinedAddr, infoColW);
    doc.text(wrappedAddr, leftX, leftY);
    leftY += wrappedAddr.length * 4 + 1.5;
  }
  if (addresses.isSameAddress) {
    doc.setFont("helvetica", "italic");
    doc.setFontSize(7.8);
    doc.setTextColor(...COLORS.muted);
    doc.text(labels.billingSameAsShipping, leftX, leftY);
    leftY += 4;
  } else if (addresses.billingLines.length > 0) {
    leftY += 1.5;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(...COLORS.navy);
    doc.text(labels.billingAddress, leftX, leftY);
    leftY += 4;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(...COLORS.slate);
    const wrappedBilling = doc.splitTextToSize(addresses.billingLines.join(", "), infoColW);
    doc.text(wrappedBilling, leftX, leftY);
    leftY += wrappedBilling.length * 4;
  }

  // Right: Payment & Shipment Metadata (complete for physical orders; print-friendly status badge)
  const hasShipmentInfo = Boolean(
    shipment.courier || shipment.trackingNo || shipment.shipmentRef || shipment.shipBy
  );
  const detailsHeading =
    shipment.isPhysical === false && !hasShipmentInfo
      ? labels.paymentOnlyTitle || labels.paymentAndDelivery
      : labels.paymentAndDelivery;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(...COLORS.navy);
  doc.text(detailsHeading.toUpperCase(), rightX, rightY);
  rightY += 5;

  const detailRows = [
    { label: labels.paymentMethod, value: payment.method },
    { label: labels.paymentStatus, value: payment.statusLabel, isStatusBadge: true },
  ];
  if (payment.gatewayReference) {
    detailRows.push({ label: labels.transactionRef, value: payment.gatewayReference });
  }
  if (payment.refundReference) {
    detailRows.push({ label: labels.refundRef, value: payment.refundReference });
  }
  if (payment.showRefundSla) {
    detailRows.push({ label: labels.refundSla, value: labels.refundSlaValue });
  }
  if (shipment.courier) {
    detailRows.push({ label: labels.courier, value: shipment.courier });
  }
  if (shipment.trackingNo) {
    detailRows.push({ label: labels.trackingNo, value: shipment.trackingNo, isMono: true });
  } else if (shipment.shipmentRef) {
    detailRows.push({ label: labels.shipmentRef, value: shipment.shipmentRef, isMono: true });
  }
  if (shipment.shipBy) {
    detailRows.push({ label: labels.shipBy, value: shipment.shipBy });
  }
  if (notes.buyerNote) {
    detailRows.push({ label: labels.buyerNote, value: notes.buyerNote });
  }

  const labelColW = 34;
  detailRows.forEach((row) => {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(...COLORS.muted);
    doc.text(row.label, rightX, rightY);

    if (row.isStatusBadge) {
      const payTone =
        payment.statusCode === "PAID" || payment.statusCode === "SETTLED"
          ? "success"
          : payment.statusCode === "CANCELLED" ||
              payment.statusCode === "EXPIRED" ||
              payment.statusCode === "FAILED"
            ? "danger"
            : "warning";
      const pal = getStatusPalette(payTone);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.6);
      const valStr = String(row.value);
      const pillW = Math.min(infoColW - labelColW, doc.getTextWidth(valStr) + 5.5);
      doc.setFillColor(...pal.bg);
      doc.setDrawColor(...pal.text);
      doc.setLineWidth(0.28);
      doc.roundedRect(rightX + labelColW, rightY - 3.3, pillW, 4.6, 1, 1, "FD");
      doc.setTextColor(...pal.text);
      doc.text(valStr, rightX + labelColW + 2.75, rightY);
      rightY += 6.2;
      return;
    }

    doc.setFont(row.isMono ? "courier" : "helvetica", "bold");
    doc.setFontSize(row.isMono ? 8.2 : 8.5);
    doc.setTextColor(...COLORS.ink);
    const wrappedVal = doc.splitTextToSize(String(row.value), infoColW - labelColW);
    doc.text(wrappedVal, rightX + labelColW, rightY);
    rightY += Math.max(5.5, wrappedVal.length * 4.2 + 1.4);
  });

  y = Math.max(leftY, rightY) + 6;

  // === 3. CLEAN SCANNABLE ITEMS TABLE (WITH MONOSPACE SKU & OPTIONAL PACKING SLIP MODE) ===
  const colItemX = marginX + 2;
  const colVarX = isPackingSlip ? marginX + 114 : marginX + 76;
  const colQtyX = isPackingSlip ? rightEdge - 2 : marginX + 118;
  const colUnitX = marginX + 148;
  const colTotalX = rightEdge - 2;

  const drawTableHeader = (startY) => {
    doc.setFillColor(...COLORS.subtleBg);
    doc.rect(marginX, startY, contentWidth, 8, "F");
    doc.setDrawColor(...COLORS.navy);
    doc.setLineWidth(0.45);
    doc.line(marginX, startY, rightEdge, startY);
    doc.setDrawColor(...COLORS.border);
    doc.setLineWidth(0.3);
    doc.line(marginX, startY + 8, rightEdge, startY + 8);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.2);
    doc.setTextColor(...COLORS.navy);
    doc.text(labels.colItem, colItemX, startY + 5.3);
    doc.text(labels.colVariation, colVarX, startY + 5.3);
    doc.text(labels.colQty, colQtyX, startY + 5.3, { align: "right" });
    if (!isPackingSlip) {
      doc.text(labels.colUnitPrice, colUnitX, startY + 5.3, { align: "right" });
      doc.text(labels.colTotal, colTotalX, startY + 5.3, { align: "right" });
    }
    return startY + 8;
  };

  y = drawTableHeader(y);

  items.forEach((item) => {
    const itemNameMaxW = isPackingSlip ? 106 : 70;
    const varMaxW = isPackingSlip ? 44 : 34;
    const nameLines = doc.splitTextToSize(item.name, itemNameMaxW);
    const varLines = doc.splitTextToSize(item.variation || labels.standardOption, varMaxW);
    const skuHeight = item.sku ? 4.2 : 0;
    const leftBlockH = nameLines.length * 4.2 + skuHeight;
    const rightBlockH = varLines.length * 4.2;
    const rowH = Math.max(9.5, Math.max(leftBlockH, rightBlockH) + 4.5);

    if (y + rowH > pageHeight - 75) {
      doc.addPage();
      y = 18;
      y = drawTableHeader(y);
    }

    const textBaseY = y + 5.5;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(...COLORS.ink);
    doc.text(nameLines, colItemX, textBaseY);

    if (item.sku) {
      doc.setFont("courier", "normal");
      doc.setFontSize(7.6);
      doc.setTextColor(...COLORS.muted);
      doc.text(`SKU: ${item.sku}`, colItemX, textBaseY + nameLines.length * 4.1);
    }

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(...COLORS.muted);
    doc.text(varLines, colVarX, textBaseY);

    doc.setFont("helvetica", isPackingSlip ? "bold" : "normal");
    doc.setFontSize(9);
    doc.setTextColor(...COLORS.ink);
    doc.text(String(item.qty), colQtyX, textBaseY, { align: "right" });

    if (!isPackingSlip) {
      doc.setFont("helvetica", "normal");
      doc.text(item.unitPrice, colUnitX, textBaseY, { align: "right" });
      doc.setFont("helvetica", "bold");
      doc.text(item.total, colTotalX, textBaseY, { align: "right" });
    }

    y += rowH;
    doc.setDrawColor(...COLORS.border);
    doc.setLineWidth(0.2);
    doc.line(marginX, y, rightEdge, y);
  });

  y += 6;

  // Ensure summary & footer fit comfortably on current page
  if (y > pageHeight - 82) {
    doc.addPage();
    y = 20;
  }

  // === 4. SUMMARY ROW (LEFT: MULTI-STORE/TAX NOTE, RIGHT: PAYMENT SUMMARY OR PACKING QTY) ===
  const summaryW = 82;
  const summaryX = rightEdge - summaryW;
  let leftSummaryY = y + 2;

  if (!isPackingSlip && meta.isMultiStore && invoiceData.storeBreakdown.length > 1) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(...COLORS.navy);
    doc.text(labels.merchant.toUpperCase(), marginX, leftSummaryY);
    leftSummaryY += 5;

    invoiceData.storeBreakdown.forEach((st) => {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.5);
      doc.setTextColor(...COLORS.slate);
      doc.text(st.name, marginX, leftSummaryY);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(...COLORS.ink);
      doc.text(st.total, marginX + 86, leftSummaryY, { align: "right" });
      leftSummaryY += 4.8;
    });
    leftSummaryY += 2;
  }

  doc.setFont("helvetica", "italic");
  doc.setFontSize(7.8);
  doc.setTextColor(...COLORS.muted);
  const footNoteText = isPackingSlip ? labels.packingSlipNote : labels.taxFootNote;
  const taxNoteLines = doc.splitTextToSize(footNoteText, contentWidth - summaryW - 10);
  doc.text(taxNoteLines, marginX, leftSummaryY);

  let sumY = y;
  if (isPackingSlip) {
    doc.setFillColor(...COLORS.subtleBg);
    doc.setDrawColor(...COLORS.navy);
    doc.setLineWidth(0.45);
    doc.rect(summaryX, sumY, summaryW, 10, "F");
    doc.line(summaryX, sumY, rightEdge, sumY);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(...COLORS.navy);
    doc.text(labels.totalQtySummary, summaryX + 3, sumY + 6.5);
    doc.setFontSize(10.5);
    doc.text(`${payment.itemCount} ${labels.itemsLabel}`, rightEdge - 3, sumY + 6.5, {
      align: "right",
    });
  } else {
    // Payment Summary Right Box
    const summaryRows = [
      {
        label: `${labels.subtotal} (${payment.itemCount} ${labels.itemsLabel})`,
        value: payment.subtotal,
      },
    ];
    if (payment.hasShipping) {
      summaryRows.push({ label: labels.shipping, value: payment.shipping });
    }
    if (payment.hasServiceFee) {
      summaryRows.push({ label: labels.serviceFee, value: payment.serviceFee });
    }
    if (payment.hasTax) {
      summaryRows.push({ label: labels.tax, value: payment.tax });
    }
    if (payment.hasUniqueCode) {
      summaryRows.push({ label: labels.uniqueCode, value: payment.uniqueCode });
    }
    if (payment.hasDiscount) {
      summaryRows.push({ label: labels.discount, value: payment.discount, accent: true });
    }

    summaryRows.forEach((row) => {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.8);
      doc.setTextColor(...COLORS.slate);
      doc.text(row.label, summaryX + 2, sumY + 3.5);

      doc.setFont("helvetica", "bold");
      doc.setTextColor(...(row.accent ? COLORS.orange : COLORS.ink));
      doc.text(row.value, rightEdge - 2, sumY + 3.5, { align: "right" });
      sumY += 6;
    });

    // Highlighted Grand Total row
    sumY += 2;
    doc.setFillColor(...COLORS.subtleBg);
    doc.setDrawColor(...COLORS.navy);
    doc.setLineWidth(0.45);
    doc.rect(summaryX, sumY, summaryW, 10, "F");
    doc.line(summaryX, sumY, rightEdge, sumY);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(...COLORS.navy);
    doc.text(labels.grandTotal, summaryX + 3, sumY + 6.5);
    doc.setFontSize(11);
    doc.text(payment.total, rightEdge - 3, sumY + 6.5, { align: "right" });
  }

  // === 5. VERIFICATION QR + STATUS-BOUND FOOTER (ANCHORED NEAR BOTTOM) ===
  const footerY = Math.max(sumY + 22, pageHeight - 48);

  doc.setDrawColor(...COLORS.border);
  doc.setLineWidth(0.3);
  doc.line(marginX, footerY, rightEdge, footerY);

  const qrSize = 22;
  const qrY = footerY + 5;
  doc.addImage(qrDataUrl, "PNG", marginX, qrY, qrSize, qrSize);

  const qrTextX = marginX + qrSize + 4;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(...COLORS.ink);
  doc.text(labels.scanToVerify, qrTextX, qrY + 6);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.8);
  doc.setTextColor(...COLORS.muted);
  doc.text(labels.visitLabel, qrTextX, qrY + 11.5);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.2);
  doc.setTextColor(...COLORS.navy);
  doc.textWithLink(verification.verifyDisplayUrl, qrTextX, qrY + 16.5, {
    url: verification.verifyUrl,
  });

  // Status-bound Footer Message (Right column)
  const footerRightW = 92;
  const footerTitleColor = meta.status.isCancelled
    ? COLORS.danger
    : meta.status.isUnpaid
      ? COLORS.warning
      : COLORS.navy;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(...footerTitleColor);
  doc.text(footer.title, rightEdge, qrY + 5.5, { align: "right" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...COLORS.slate);
  const footerMsgLines = doc.splitTextToSize(footer.message, footerRightW);
  doc.text(footerMsgLines, rightEdge, qrY + 10.5, { align: "right" });

  const helpY = qrY + 10.5 + footerMsgLines.length * 3.8 + 2.5;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.8);
  doc.setTextColor(...COLORS.muted);
  const helpPrefix = `${labels.needHelp} `;
  const fullHelpW =
    doc.getTextWidth(helpPrefix) + doc.getTextWidth(verification.supportDisplayUrl);
  const helpStartX = rightEdge - fullHelpW;
  doc.text(helpPrefix, helpStartX, helpY);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...COLORS.orange);
  doc.textWithLink(
    verification.supportDisplayUrl,
    helpStartX + doc.getTextWidth(helpPrefix),
    helpY,
    { url: verification.supportUrl }
  );

  if (meta.adminCopyStamp) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.2);
    doc.setTextColor(...COLORS.muted);
    doc.text(meta.adminCopyStamp, rightEdge, helpY + 4.8, { align: "right" });
  }

  // Clean filename aligned with document type
  const safeOrderSlug = String(meta.orderId || "order").replace(/[^A-Za-z0-9_-]/g, "");
  const filePrefix = isPackingSlip
    ? "Packing-Slip"
    : meta.status.isCancelled
      ? "Cancellation-Receipt"
      : meta.status.isRefunded
        ? "Refund-Receipt"
        : meta.status.isUnpaid
          ? "Proforma-Invoice"
          : "Invoice";
  doc.save(`TP-PRENEURS-${filePrefix}-${safeOrderSlug}.pdf`);
}
