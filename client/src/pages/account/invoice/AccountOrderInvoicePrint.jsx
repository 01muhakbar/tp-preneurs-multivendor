import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AlertCircle, Download, Loader2, Printer, X } from "lucide-react";
import toast from "react-hot-toast";
import {
  downloadAccountOrderInvoicePdf,
  generateInvoiceQrDataUrl,
  loadInvoiceLogoAsset,
} from "./accountOrderInvoicePdf.js";
import "./account-order-invoice.css";

function useDeterministicInvoiceQr(verifyUrl) {
  const [qrState, setQrState] = useState({
    url: "",
    dataUrl: "",
    status: "idle", // idle | loading | ready | error
  });

  useEffect(() => {
    let active = true;
    if (!verifyUrl) {
      setQrState({ url: "", dataUrl: "", status: "error" });
      return () => {
        active = false;
      };
    }
    setQrState((prev) =>
      prev.url === verifyUrl && prev.status === "ready"
        ? prev
        : { url: verifyUrl, dataUrl: "", status: "loading" }
    );

    generateInvoiceQrDataUrl(verifyUrl)
      .then((dataUrl) => {
        if (!active) return;
        setQrState({ url: verifyUrl, dataUrl, status: "ready" });
      })
      .catch((err) => {
        console.error("[AccountOrderInvoice] QR generation failed:", err);
        if (!active) return;
        setQrState({ url: verifyUrl, dataUrl: "", status: "error" });
      });

    return () => {
      active = false;
    };
  }, [verifyUrl]);

  return qrState;
}

function InvoiceBrandLogo({ brand }) {
  const [imgError, setImgError] = useState(false);
  const logoUrl = brand?.logoUrl || "";
  const brandName = brand?.name || "TP PRENEURS";

  useEffect(() => {
    setImgError(false);
  }, [logoUrl]);

  if (logoUrl && !imgError) {
    return (
      <img
        src={logoUrl}
        alt={brandName}
        className="tp-invoice-brand-logo"
        onError={() => setImgError(true)}
      />
    );
  }

  return (
    <div className="tp-invoice-wordmark">
      <span className="tp-invoice-wordmark__tp">TP</span>
      <span className="tp-invoice-wordmark__preneurs">PRENEURS</span>
    </div>
  );
}

export function InvoiceDocumentSheet({ data, qrDataUrl, qrStatus, includePrices = true }) {
  if (!data) return null;
  const {
    brand,
    labels,
    meta,
    customer,
    addresses,
    primaryStoreName,
    merchant,
    storeBreakdown,
    payment,
    shipment,
    items,
    notes,
    verification,
    footer,
  } = data;

  const isPackingSlip = !includePrices;
  const activeDocTitle = isPackingSlip ? labels.docTitlePackingSlip : meta.documentTitle;
  const merchantMetaLine = [merchant?.location, merchant?.phone].filter(Boolean).join(" • ");
  const hasShipmentInfo = Boolean(
    shipment.courier || shipment.trackingNo || shipment.shipmentRef || shipment.shipBy
  );
  const detailsHeading =
    shipment.isPhysical === false && !hasShipmentInfo
      ? labels.paymentOnlyTitle || labels.paymentAndDelivery
      : labels.paymentAndDelivery;
  const paymentToneClass =
    payment.statusCode === "PAID" || payment.statusCode === "SETTLED"
      ? "tp-invoice-pay-badge--paid"
      : payment.statusCode === "CANCELLED" ||
          payment.statusCode === "EXPIRED" ||
          payment.statusCode === "FAILED"
        ? "tp-invoice-pay-badge--danger"
        : "tp-invoice-pay-badge--warning";

  return (
    <article className="tp-invoice-page">
      {/* Top restrained brand bar */}
      <div className="tp-invoice-brand-bar" aria-hidden="true">
        <span className="tp-invoice-brand-bar__navy" />
        <span className="tp-invoice-brand-bar__orange" />
      </div>

      {/* 1. Strict Two-Column Header (Brand + Merchant | Doc Title + Order No + Badge + Dates) */}
      <header className="tp-invoice-header">
        <div className="tp-invoice-header__brand">
          <InvoiceBrandLogo brand={brand} />
          <p className="tp-invoice-tagline">{labels.brandTagline}</p>
          <p className="tp-invoice-merchant-line">
            <span>{labels.merchant}:</span> <strong>{primaryStoreName}</strong>
          </p>
          {merchantMetaLine ? (
            <p className="tp-invoice-merchant-meta">{merchantMetaLine}</p>
          ) : null}
        </div>

        <div className="tp-invoice-header__doc">
          <h2 className="tp-invoice-doc-title">{activeDocTitle}</h2>
          <p className="tp-invoice-doc-no">#{meta.orderId}</p>
          <span className={`tp-invoice-pill tp-invoice-pill--${meta.status.tone}`}>
            {meta.status.label}
          </span>
          <div className="tp-invoice-header__dates">
            <span>
              {labels.issuedDate}: <strong>{meta.invoiceDate || "-"}</strong>
            </span>
            {meta.status.isCancelled && meta.cancelledDate ? (
              <span>
                {labels.cancelledDate}: <strong>{meta.cancelledDate}</strong>
              </span>
            ) : meta.paymentDate ? (
              <span>
                {labels.paymentDate}: <strong>{meta.paymentDate}</strong>
              </span>
            ) : null}
          </div>
        </div>
      </header>

      {/* 2. Two-Column Info Grid (Deduped Address + Conditional Payment/Shipment Metadata) */}
      <section className="tp-invoice-info-grid">
        <div className="tp-invoice-info-block">
          <h3 className="tp-invoice-section-heading">{labels.billedShippedTo}</h3>
          <p className="tp-invoice-customer-name">{customer.name}</p>
          {customer.phone ? <p className="tp-invoice-info-line">{customer.phone}</p> : null}
          {customer.email ? <p className="tp-invoice-info-line">{customer.email}</p> : null}
          {addresses.shippingLines.length > 0 ? (
            <p className="tp-invoice-address-lines">
              {addresses.shippingLines.join(", ")}
            </p>
          ) : null}
          {addresses.isSameAddress ? (
            <p className="tp-invoice-address-note">{labels.billingSameAsShipping}</p>
          ) : addresses.billingLines.length > 0 ? (
            <div className="tp-invoice-billing-separate">
              <span className="tp-invoice-billing-separate__label">{labels.billingAddress}</span>
              <p className="tp-invoice-address-lines">{addresses.billingLines.join(", ")}</p>
            </div>
          ) : null}
        </div>

        <div className="tp-invoice-info-block">
          <h3 className="tp-invoice-section-heading">{detailsHeading}</h3>
          <dl className="tp-invoice-kv-list">
            <div className="tp-invoice-kv-row">
              <dt>{labels.paymentMethod}</dt>
              <dd className="tp-invoice-nowrap">{payment.method}</dd>
            </div>
            <div className="tp-invoice-kv-row">
              <dt>{labels.paymentStatus}</dt>
              <dd>
                <span className={`tp-invoice-pay-badge ${paymentToneClass}`}>
                  {payment.statusLabel}
                </span>
              </dd>
            </div>
            {payment.gatewayReference ? (
              <div className="tp-invoice-kv-row">
                <dt>{labels.transactionRef}</dt>
                <dd className="tp-invoice-mono">{payment.gatewayReference}</dd>
              </div>
            ) : null}
            {payment.refundReference ? (
              <div className="tp-invoice-kv-row">
                <dt>{labels.refundRef}</dt>
                <dd className="tp-invoice-mono">{payment.refundReference}</dd>
              </div>
            ) : null}
            {payment.showRefundSla ? (
              <div className="tp-invoice-kv-row">
                <dt>{labels.refundSla}</dt>
                <dd>{labels.refundSlaValue}</dd>
              </div>
            ) : null}
            {shipment.courier ? (
              <div className="tp-invoice-kv-row">
                <dt>{labels.courier}</dt>
                <dd>{shipment.courier}</dd>
              </div>
            ) : null}
            {shipment.trackingNo ? (
              <div className="tp-invoice-kv-row">
                <dt>{labels.trackingNo}</dt>
                <dd className="tp-invoice-mono">{shipment.trackingNo}</dd>
              </div>
            ) : shipment.shipmentRef ? (
              <div className="tp-invoice-kv-row">
                <dt>{labels.shipmentRef}</dt>
                <dd className="tp-invoice-mono">{shipment.shipmentRef}</dd>
              </div>
            ) : null}
            {shipment.shipBy ? (
              <div className="tp-invoice-kv-row">
                <dt>{labels.shipBy}</dt>
                <dd className="tp-invoice-nowrap">{shipment.shipBy}</dd>
              </div>
            ) : null}
            {notes.buyerNote ? (
              <div className="tp-invoice-kv-row">
                <dt>{labels.buyerNote}</dt>
                <dd>{notes.buyerNote}</dd>
              </div>
            ) : null}
          </dl>
        </div>
      </section>

      {/* 3. Scannable Items Table */}
      <section className="tp-invoice-table-wrap">
        <table className={`tp-invoice-table ${isPackingSlip ? "tp-invoice-table--packing" : ""}`}>
          <thead>
            <tr>
              <th className="tp-col-item">{labels.colItem}</th>
              <th className="tp-col-var">{labels.colVariation}</th>
              <th className="tp-col-qty">{labels.colQty}</th>
              {!isPackingSlip ? (
                <>
                  <th className="tp-col-num">{labels.colUnitPrice}</th>
                  <th className="tp-col-num">{labels.colTotal}</th>
                </>
              ) : null}
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id}>
                <td className="tp-col-item">
                  <strong>{item.name}</strong>
                  {item.sku ? (
                    <span className="tp-invoice-sku">SKU: {item.sku}</span>
                  ) : null}
                </td>
                <td className="tp-col-var">{item.variation}</td>
                <td className="tp-col-qty tp-tabular">{item.qty}</td>
                {!isPackingSlip ? (
                  <>
                    <td className="tp-col-num tp-tabular">{item.unitPrice}</td>
                    <td className="tp-col-num tp-tabular tp-col-total">{item.total}</td>
                  </>
                ) : null}
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* 4. Summary Section (Left: Multi-store / Tax note, Right: Payment Breakdown or Packing Qty) */}
      <section className="tp-invoice-summary-grid">
        <div className="tp-invoice-summary-left">
          {!isPackingSlip && meta.isMultiStore && storeBreakdown.length > 1 ? (
            <div className="tp-invoice-store-splits">
              <h3 className="tp-invoice-section-heading">{labels.merchant}</h3>
              {storeBreakdown.map((st) => (
                <div key={st.id} className="tp-invoice-store-split-row">
                  <span>{st.name}</span>
                  <strong className="tp-tabular">{st.total}</strong>
                </div>
              ))}
            </div>
          ) : null}
          <p className="tp-invoice-tax-note">
            {isPackingSlip ? labels.packingSlipNote : labels.taxFootNote}
          </p>
        </div>

        {isPackingSlip ? (
          <div className="tp-invoice-summary-box">
            <div className="tp-invoice-summary-row tp-invoice-summary-row--grand">
              <span>{labels.totalQtySummary}</span>
              <strong className="tp-tabular">
                {payment.itemCount} {labels.itemsLabel}
              </strong>
            </div>
          </div>
        ) : (
          <div className="tp-invoice-summary-box">
            <div className="tp-invoice-summary-row">
              <span>
                {labels.subtotal} ({payment.itemCount} {labels.itemsLabel})
              </span>
              <span className="tp-tabular">{payment.subtotal}</span>
            </div>
            {payment.hasShipping ? (
              <div className="tp-invoice-summary-row">
                <span>{labels.shipping}</span>
                <span className="tp-tabular">{payment.shipping}</span>
              </div>
            ) : null}
            {payment.hasServiceFee ? (
              <div className="tp-invoice-summary-row">
                <span>{labels.serviceFee}</span>
                <span className="tp-tabular">{payment.serviceFee}</span>
              </div>
            ) : null}
            {payment.hasTax ? (
              <div className="tp-invoice-summary-row">
                <span>{labels.tax}</span>
                <span className="tp-tabular">{payment.tax}</span>
              </div>
            ) : null}
            {payment.hasUniqueCode ? (
              <div className="tp-invoice-summary-row">
                <span>{labels.uniqueCode}</span>
                <span className="tp-tabular">{payment.uniqueCode}</span>
              </div>
            ) : null}
            {payment.hasDiscount ? (
              <div className="tp-invoice-summary-row tp-invoice-summary-row--discount">
                <span>{labels.discount}</span>
                <span className="tp-tabular">{payment.discount}</span>
              </div>
            ) : null}
            <div className="tp-invoice-summary-row tp-invoice-summary-row--grand">
              <span>{labels.grandTotal}</span>
              <strong className="tp-tabular">{payment.total}</strong>
            </div>
          </div>
        )}
      </section>

      {/* 5. Verification QR + Status-Bound Footer */}
      <footer className="tp-invoice-footer">
        <div className="tp-invoice-verify-block">
          <div className="tp-invoice-qr-box">
            {qrStatus === "ready" && qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt={`QR ${meta.orderId}`}
                className="tp-invoice-qr-img"
              />
            ) : qrStatus === "error" ? (
              <div className="tp-invoice-qr-fallback" aria-label="QR unavailable">
                <AlertCircle size={20} />
              </div>
            ) : (
              <div className="tp-invoice-qr-fallback">
                <Loader2 size={18} className="tp-invoice-spin" />
              </div>
            )}
          </div>
          <div className="tp-invoice-verify-copy">
            <p className="tp-invoice-verify-copy__title">{labels.scanToVerify}</p>
            <p className="tp-invoice-verify-copy__sub">{labels.visitLabel}</p>
            <a
              href={verification.verifyUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="tp-invoice-verify-copy__link"
            >
              {verification.verifyDisplayUrl}
            </a>
          </div>
        </div>

        <div className="tp-invoice-footer-status">
          <h3 className={`tp-invoice-footer-status__title tp-invoice-footer-status__title--${meta.status.tone}`}>
            {footer.title}
          </h3>
          <p className="tp-invoice-footer-status__msg">{footer.message}</p>
          <p className="tp-invoice-footer-status__help">
            {labels.needHelp}{" "}
            <a href={verification.supportUrl} target="_blank" rel="noopener noreferrer">
              {verification.supportDisplayUrl}
            </a>
          </p>
          {meta.adminCopyStamp ? (
            <p className="tp-invoice-admin-stamp">{meta.adminCopyStamp}</p>
          ) : null}
        </div>
      </footer>
    </article>
  );
}

export function AccountOrderInvoiceModal({
  isOpen,
  onClose,
  invoiceData,
  allowPackingSlipToggle = false,
  includePrices: controlledIncludePrices,
  onIncludePricesChange,
}) {
  const qrState = useDeterministicInvoiceQr(isOpen ? invoiceData?.verification?.verifyUrl : "");
  const [logoAsset, setLogoAsset] = useState(null);
  const [isDownloading, setIsDownloading] = useState(false);
  const [localIncludePrices, setLocalIncludePrices] = useState(true);
  const includePrices =
    typeof controlledIncludePrices === "boolean"
      ? controlledIncludePrices
      : localIncludePrices;
  const setIncludePrices = (nextVal) => {
    if (typeof onIncludePricesChange === "function") {
      onIncludePricesChange(nextVal);
    } else {
      setLocalIncludePrices(nextVal);
    }
  };

  useEffect(() => {
    let active = true;
    const logoUrl = isOpen ? invoiceData?.brand?.logoUrl : "";
    if (!logoUrl) {
      setLogoAsset(null);
      return () => {
        active = false;
      };
    }
    loadInvoiceLogoAsset(logoUrl).then((asset) => {
      if (active) setLogoAsset(asset);
    });
    return () => {
      active = false;
    };
  }, [isOpen, invoiceData?.brand?.logoUrl]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") onClose?.();
    };
    document.addEventListener("keydown", handleKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen, onClose]);

  if (!isOpen || !invoiceData) return null;

  const isIndo = Boolean(invoiceData.isIndo);
  const isQrReady = qrState.status === "ready" && Boolean(qrState.dataUrl);

  const handleDownloadPdf = async () => {
    if (isDownloading) return;
    if (!isQrReady) {
      toast.error(
        isIndo
          ? "QR verifikasi belum siap. Mohon tunggu sebentar atau muat ulang."
          : "Verification QR code is not ready yet. Please wait a moment."
      );
      return;
    }
    try {
      setIsDownloading(true);
      await downloadAccountOrderInvoicePdf(invoiceData, qrState.dataUrl, logoAsset, {
        includePrices,
      });
      toast.success(
        isIndo ? "PDF dokumen berhasil diunduh." : "Document PDF downloaded."
      );
    } catch (err) {
      console.error("[AccountOrderInvoiceModal] PDF download failed:", err);
      toast.error(
        err?.message ||
          (isIndo ? "Gagal membuat file PDF." : "Failed to generate PDF document.")
      );
    } finally {
      setIsDownloading(false);
    }
  };

  const handlePrint = () => {
    if (!isQrReady) {
      toast.error(
        isIndo
          ? "QR verifikasi belum siap untuk dicetak."
          : "Verification QR code is not ready for printing."
      );
      return;
    }
    window.print();
  };

  const modalContent = (
    <div
      className="tp-invoice-modal-backdrop no-print"
      role="dialog"
      aria-modal="true"
      aria-label={invoiceData.meta.documentTitle}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div className="tp-invoice-modal-shell">
        <div className="tp-invoice-modal-toolbar">
          <div className="tp-invoice-modal-toolbar__title">
            <strong>
              {includePrices ? invoiceData.meta.documentTitle : invoiceData.labels.docTitlePackingSlip}
            </strong>
            <span>#{invoiceData.meta.orderId}</span>
          </div>

          <div className="tp-invoice-modal-toolbar__actions">
            {allowPackingSlipToggle ? (
              <label
                className="tp-invoice-price-toggle"
                title={
                  isIndo
                    ? "Matikan untuk mencetak Slip Kemas tanpa harga (cocok untuk hadiah / dropship)"
                    : "Turn off for a price-free Packing Slip (ideal for gifts / dropship)"
                }
              >
                <input
                  type="checkbox"
                  checked={includePrices}
                  onChange={(e) => setIncludePrices(e.target.checked)}
                />
                <span>{isIndo ? "Sertakan Harga" : "Include Prices"}</span>
              </label>
            ) : null}

            <button
              type="button"
              className="tp-invoice-toolbar-btn tp-invoice-toolbar-btn--primary"
              onClick={handleDownloadPdf}
              disabled={isDownloading || !isQrReady}
            >
              {isDownloading ? (
                <Loader2 size={15} className="tp-invoice-spin" />
              ) : (
                <Download size={15} />
              )}
              <span>
                {isDownloading
                  ? isIndo
                    ? "Membuat PDF..."
                    : "Generating PDF..."
                  : isIndo
                    ? "Unduh PDF"
                    : "Download PDF"}
              </span>
            </button>

            <button
              type="button"
              className="tp-invoice-toolbar-btn tp-invoice-toolbar-btn--secondary"
              onClick={handlePrint}
              disabled={!isQrReady}
            >
              <Printer size={15} />
              <span>{isIndo ? "Cetak" : "Print"}</span>
            </button>

            <button
              type="button"
              className="tp-invoice-toolbar-close"
              onClick={onClose}
              aria-label={isIndo ? "Tutup pratinjau" : "Close preview"}
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="tp-invoice-modal-viewport">
          <div className="tp-invoice-modal-paper">
            <InvoiceDocumentSheet
              data={invoiceData}
              qrDataUrl={qrState.dataUrl}
              qrStatus={qrState.status}
              includePrices={includePrices}
            />
          </div>
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
}

export default function AccountOrderInvoicePrint({ invoiceData, includePrices = true }) {
  const qrState = useDeterministicInvoiceQr(invoiceData?.verification?.verifyUrl || "");

  if (!invoiceData) return null;

  const content = (
    <div className="tp-invoice-root" aria-hidden="true">
      <InvoiceDocumentSheet
        data={invoiceData}
        qrDataUrl={qrState.dataUrl}
        qrStatus={qrState.status}
        includePrices={includePrices}
      />
    </div>
  );

  return createPortal(content, document.body);
}
