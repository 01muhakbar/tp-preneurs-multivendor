import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Download, Loader2, Printer, X } from "lucide-react";
import toast from "react-hot-toast";
import { generateInvoiceQrDataUrl } from "../../../pages/account/invoice/accountOrderInvoicePdf.js";
import { downloadAdminOrderAuditReportPdf } from "./adminOrderAuditReportPdf.js";
import "./admin-order-audit-report.css";

function AuditReportSheet({ report, qrDataUrl }) {
  const [logoErr, setLogoErr] = useState(false);
  useEffect(() => {
    setLogoErr(false);
  }, [report?.brandLogoUrl]);

  if (!report) return null;
  const { isIndo } = report;

  return (
    <article className="tp-audit-sheet">
      <div className="tp-audit-bar" aria-hidden="true">
        <span className="tp-audit-bar__navy" />
        <span className="tp-audit-bar__orange" />
      </div>

      {/* Standard 2-Column Brand Header */}
      <header className="tp-audit-header">
        <div className="tp-audit-header__brand">
          {report.brandLogoUrl && !logoErr ? (
            <img
              src={report.brandLogoUrl}
              alt="TP PRENEURS"
              className="tp-audit-logo"
              onError={() => setLogoErr(true)}
            />
          ) : (
            <div className="tp-audit-wordmark">
              <span className="tp-audit-wordmark__tp">TP</span>
              <span className="tp-audit-wordmark__preneurs">PRENEURS</span>
            </div>
          )}
          <p className="tp-audit-subtitle">{report.docSubtitle}</p>
        </div>

        <div className="tp-audit-header__meta">
          <h2>{report.docTitle}</h2>
          <p className="tp-audit-order-id">
            #{report.orderNo} <span>(ID #{report.orderId})</span>
          </p>
          <div className="tp-audit-badges">
            <span className={`tp-audit-badge tp-audit-badge--${report.statusTone}`}>
              {report.orderStatusLabel}
            </span>
            <span className="tp-audit-badge tp-audit-badge--navy">
              {report.paymentAudit.paymentStatusLabel}
            </span>
          </div>
        </div>
      </header>

      {/* Section 1: Order & Customer Snapshot */}
      <section className="tp-audit-section">
        <h3>{isIndo ? "1. Ringkasan Pesanan & Pelanggan" : "1. Order & Customer Snapshot"}</h3>
        <div className="tp-audit-two-col">
          <dl className="tp-audit-dl">
            <div>
              <dt>{isIndo ? "No. Pesanan" : "Order No."}</dt>
              <dd className="tp-mono">{report.orderNo}</dd>
            </div>
            {report.rawInvoiceNo ? (
              <div>
                <dt>{isIndo ? "Ref Internal DB" : "Internal DB Ref"}</dt>
                <dd className="tp-mono tp-wrap">{report.rawInvoiceNo}</dd>
              </div>
            ) : null}
            <div>
              <dt>{isIndo ? "Mode Checkout" : "Checkout Mode"}</dt>
              <dd>{report.checkoutMode}</dd>
            </div>
            <div>
              <dt>{isIndo ? "Tanggal Pesanan" : "Created At"}</dt>
              <dd>{report.createdAt}</dd>
            </div>
            <div>
              <dt>{isIndo ? "Diperbarui" : "Updated At"}</dt>
              <dd>{report.updatedAt}</dd>
            </div>
            <div>
              <dt>{isIndo ? "Dicetak Pada" : "Generated At"}</dt>
              <dd>{report.generatedAt}</dd>
            </div>
          </dl>

          <dl className="tp-audit-dl">
            <div>
              <dt>{isIndo ? "Pelanggan" : "Customer"}</dt>
              <dd><strong>{report.customer.name}</strong></dd>
            </div>
            <div>
              <dt>Email</dt>
              <dd>{report.customer.email}</dd>
            </div>
            <div>
              <dt>{isIndo ? "Telepon" : "Phone"}</dt>
              <dd className="tp-mono">{report.customer.phone}</dd>
            </div>
            <div>
              <dt>{isIndo ? "Alamat" : "Address"}</dt>
              <dd>{report.customer.address}</dd>
            </div>
          </dl>
        </div>
      </section>

      {/* Section 2: Payment Rail & Reconciliation Snapshot */}
      <section className="tp-audit-section tp-avoid-break">
        <h3>
          {isIndo
            ? "2. Snapshot Rekonsiliasi Pembayaran (Single Source of Truth)"
            : "2. Payment Rail & Reconciliation Snapshot"}
        </h3>
        <div className="tp-audit-rail-grid">
          <div className="tp-audit-rail-cell">
            <span>{isIndo ? "Metode & Channel" : "Payment Method"}</span>
            <strong>{report.paymentAudit.methodLabel}</strong>
          </div>
          <div className="tp-audit-rail-cell">
            <span>Collection Rail</span>
            <strong className="tp-mono">{report.paymentAudit.collectionRail}</strong>
          </div>
          <div className="tp-audit-rail-cell">
            <span>{isIndo ? "Status Pembayaran" : "Payment Status"}</span>
            <strong>{report.paymentAudit.paymentStatusLabel}</strong>
          </div>
          <div className="tp-audit-rail-cell">
            <span>{isIndo ? "Referensi Gateway" : "Gateway Ref"}</span>
            <strong className="tp-mono">{report.paymentAudit.gatewayRef}</strong>
          </div>
          <div className="tp-audit-rail-cell">
            <span>Claim / Attempt</span>
            <strong className="tp-mono">
              {report.paymentAudit.claimState} / {report.paymentAudit.attemptStatus}
            </strong>
          </div>
          <div className="tp-audit-rail-cell">
            <span>Callback State</span>
            <strong className="tp-mono">{report.paymentAudit.callbackState}</strong>
          </div>
        </div>
        {report.paymentAudit.manualReviewReason ? (
          <p className="tp-audit-warning">
            Manual Review Reason: {report.paymentAudit.manualReviewReason}
          </p>
        ) : null}
      </section>

      {/* Section 3: Itemized Table & Financial Summary */}
      <section className="tp-audit-section tp-avoid-break">
        <h3>
          {isIndo ? "3. Rincian Item & Ringkasan Keuangan" : "3. Itemized Breakdown & Financial Summary"}
        </h3>
        <table className="tp-audit-table">
          <thead>
            <tr>
              <th style={{ width: "32px", textAlign: "center" }}>#</th>
              <th>{isIndo ? "Produk" : "Product"}</th>
              <th style={{ width: "120px" }}>SKU</th>
              <th style={{ width: "52px", textAlign: "center" }}>Qty</th>
              <th style={{ width: "110px", textAlign: "right" }}>
                {isIndo ? "Harga Satuan" : "Unit Price"}
              </th>
              <th style={{ width: "115px", textAlign: "right" }}>Subtotal</th>
            </tr>
          </thead>
          <tbody>
            {report.items.map((item) => (
              <tr key={item.index}>
                <td style={{ textAlign: "center" }}>{item.index}</td>
                <td>
                  <strong>{item.name}</strong>
                  {item.storeName ? <span className="tp-audit-store-tag"> • {item.storeName}</span> : null}
                  {item.variant && item.variant !== "Standard" ? (
                    <div className="tp-audit-variant">{item.variant}</div>
                  ) : null}
                </td>
                <td className="tp-mono">{item.sku}</td>
                <td className="tp-num" style={{ textAlign: "center" }}>{item.qty}</td>
                <td className="tp-num" style={{ textAlign: "right" }}>{item.unitPriceFormatted}</td>
                <td className="tp-num" style={{ textAlign: "right" }}>
                  <strong>{item.lineTotalFormatted}</strong>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="tp-audit-totals-wrap">
          <div className="tp-audit-totals">
            <div>
              <span>Subtotal ({report.financials.itemCount})</span>
              <strong className="tp-num">{report.financials.subtotal}</strong>
            </div>
            <div>
              <span>{isIndo ? "Ongkos Kirim" : "Shipping Fee"}</span>
              <strong className="tp-num">{report.financials.shipping}</strong>
            </div>
            <div>
              <span>{isIndo ? "Biaya Layanan" : "Service Fee"}</span>
              <strong className="tp-num">{report.financials.serviceFee}</strong>
            </div>
            {report.financials.discount ? (
              <div className="is-discount">
                <span>{isIndo ? "Diskon" : "Discount"}</span>
                <strong className="tp-num">{report.financials.discount}</strong>
              </div>
            ) : null}
            <div className="is-grand">
              <span>{isIndo ? "Total Pembayaran" : "Grand Total"}</span>
              <strong className="tp-num">{report.financials.total}</strong>
            </div>
          </div>
        </div>
      </section>

      {/* Section 4: Suborder & Logistics Audit */}
      <section className="tp-audit-section tp-avoid-break">
        <h3>
          {isIndo ? "4. Audit Suborder, Pengiriman & Pelacakan" : "4. Suborder, Logistics & Tracking Audit"}
        </h3>
        <div className="tp-audit-logistics-line">
          <span>
            <b>{isIndo ? "Kurir:" : "Courier:"}</b> {report.logistics.courier}
          </span>
          <span>
            <b>{isIndo ? "Berat:" : "Weight:"}</b> {report.logistics.packageWeightLabel}
          </span>
          <span>
            <b>{isIndo ? "No. Resi:" : "Tracking:"}</b>{" "}
            <code className="tp-mono">{report.logistics.trackingNumber}</code>
          </span>
        </div>

        {report.suborders.length > 0 ? (
          <div className="tp-audit-suborders">
            {report.suborders.map((sub) => (
              <div key={sub.suborderId} className="tp-audit-suborder-row">
                <div>
                  <strong>{sub.storeName}</strong>{" "}
                  <span className="tp-mono">({sub.suborderNo})</span>
                  <div className="tp-audit-suborder-meta">
                    Payment: {sub.paymentStatus} • Fulfillment: {sub.fulfillmentStatus} • Tracking Events:{" "}
                    {sub.trackingEvents.length}
                  </div>
                </div>
                <strong className="tp-num">{sub.totalFormatted}</strong>
              </div>
            ))}
          </div>
        ) : null}
      </section>

      {/* Read-Only Footer */}
      <footer className="tp-audit-footer tp-avoid-break">
        <div className="tp-audit-qr">
          {qrDataUrl ? <img src={qrDataUrl} alt="Audit QR" /> : null}
        </div>
        <div className="tp-audit-footer-copy">
          <strong>{isIndo ? "VERIFIKASI AUDIT INTERNAL" : "INTERNAL AUDIT VERIFICATION"}</strong>
          <p>
            {isIndo
              ? "Dokumen ini dihasilkan otomatis dari snapshot tervalidasi TP PRENEURS Admin Workspace (Read-Only, tanpa kontrol mutasi)."
              : "Generated automatically from a validated TP PRENEURS Admin Workspace snapshot (Read-Only, no mutation controls)."}
          </p>
          <code className="tp-mono">{report.verifyUrl}</code>
        </div>
      </footer>
    </article>
  );
}

export default function AdminOrderAuditReportModal({ isOpen, onClose, report }) {
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [isDownloading, setIsDownloading] = useState(false);

  useEffect(() => {
    if (!isOpen || !report?.verifyUrl) return;
    let active = true;
    generateInvoiceQrDataUrl(report.verifyUrl)
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl("");
      });
    return () => {
      active = false;
    };
  }, [isOpen, report?.verifyUrl]);

  useEffect(() => {
    if (!isOpen) return undefined;
    document.body.classList.add("tp-printing-admin-audit");
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.classList.remove("tp-printing-admin-audit");
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen || !report) return null;
  const { isIndo } = report;

  const handleDownloadPdf = async () => {
    if (isDownloading) return;
    try {
      setIsDownloading(true);
      await downloadAdminOrderAuditReportPdf(report);
      toast.success(
        isIndo
          ? "PDF Laporan Audit & Rekonsiliasi berhasil diunduh."
          : "Audit & Reconciliation Report PDF downloaded."
      );
    } catch (err) {
      toast.error(
        err?.message ||
          (isIndo ? "Gagal mengunduh PDF laporan audit." : "Failed to download audit report PDF.")
      );
    } finally {
      setIsDownloading(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return createPortal(
    <>
      <div
        className="tp-audit-modal-backdrop no-print"
        role="dialog"
        aria-modal="true"
        aria-label={report.docTitle}
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose?.();
        }}
      >
        <div className="tp-audit-modal-shell">
          <div className="tp-audit-modal-toolbar">
            <div className="tp-audit-modal-toolbar__title">
              <strong>{report.docTitle}</strong>
              <span>#{report.orderNo}</span>
            </div>

            <div className="tp-audit-modal-toolbar__actions">
              <button
                type="button"
                className="tp-audit-btn tp-audit-btn--primary"
                onClick={handleDownloadPdf}
                disabled={isDownloading}
              >
                {isDownloading ? <Loader2 size={15} className="tp-audit-spin" /> : <Download size={15} />}
                <span>
                  {isDownloading
                    ? isIndo
                      ? "Membuat PDF..."
                      : "Generating..."
                    : isIndo
                      ? "Unduh PDF Audit"
                      : "Download Audit PDF"}
                </span>
              </button>

              <button
                type="button"
                className="tp-audit-btn tp-audit-btn--secondary"
                onClick={handlePrint}
              >
                <Printer size={15} />
                <span>{isIndo ? "Cetak A4" : "Print A4"}</span>
              </button>

              <button
                type="button"
                className="tp-audit-close"
                onClick={onClose}
                aria-label={isIndo ? "Tutup" : "Close"}
              >
                <X size={18} />
              </button>
            </div>
          </div>

          <div className="tp-audit-modal-viewport">
            <div className="tp-audit-modal-paper">
              <AuditReportSheet report={report} qrDataUrl={qrDataUrl} />
            </div>
          </div>
        </div>
      </div>

      {/* Dedicated clean print portal mounted ONLY when Audit Report modal is open */}
      <div className="tp-admin-audit-print-root" aria-hidden="true">
        <AuditReportSheet report={report} qrDataUrl={qrDataUrl} />
      </div>
    </>,
    document.body
  );
}
