import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Download, Loader2, Printer, Scissors, X } from "lucide-react";
import toast from "react-hot-toast";
import useStoreBranding from "../../../../hooks/useStoreBranding.js";
import { getCachedClientLogoUrl, getClientLogoUrl } from "../../../../lib/branding.js";
import {
  buildShippingLabelViewModel,
  downloadSellerShippingLabelPdf,
  generateShippingBarcodeDataUrl,
  generateShippingQrDataUrl,
} from "./sellerShippingLabelPdf.js";
import "./SellerShippingLabelPrint.css";

function ShippingLabelSheet({ vm, logoSrc, barcodeUrl, qrDataUrl, isIndo }) {
  const [logoFailed, setLogoFailed] = useState(false);

  useEffect(() => {
    setLogoFailed(false);
  }, [logoSrc]);

  if (!vm) return null;

  return (
    <section className="slabel-page">
      {/* Top Brand Accent Bar */}
      <div className="slabel-accent-bar" aria-hidden="true">
        <span className="slabel-accent-bar__navy" />
        <span className="slabel-accent-bar__orange" />
      </div>

      {/* ZONE 1: Brand + Courier (left) | Priority Badge + Giant Pickup Code (right) */}
      <header className="slabel-header">
        <div className="slabel-header__left">
          <div className="slabel-brand">
            {logoSrc && !logoFailed ? (
              <img
                src={logoSrc}
                alt="TP PRENEURS"
                className="slabel-brand__logo"
                onError={() => setLogoFailed(true)}
              />
            ) : (
              <div className="slabel-brand__wordmark">
                <span className="slabel-brand__tp">TP</span>
                <span className="slabel-brand__preneurs">PRENEURS</span>
              </div>
            )}
          </div>
          <div className="slabel-courier-line">
            <strong>{vm.courierName}</strong>
            <span className="slabel-service-pill">{vm.serviceLabel}</span>
          </div>
          <div className="slabel-order-ref">
            <span>{isIndo ? "No. Pesanan:" : "Order No:"}</span>
            <code>{vm.orderNo}</code>
          </div>
        </div>

        <div className="slabel-header__right">
          <div className={`slabel-priority-badge ${vm.isCod ? "is-cod" : "is-cashless"}`}>
            {vm.cashBadge}
          </div>
          <div className="slabel-pickup-box">
            <span>{isIndo ? "KODE PENGAMBILAN" : "PICKUP CODE"}</span>
            <strong>{vm.pickupCode}</strong>
          </div>
        </div>
      </header>

      {/* ZONE 2: Sortation Route + Crisp Short Barcode */}
      <div className="slabel-destination">
        <strong>{vm.city}</strong>
        <strong>{vm.routeDistrictLine}</strong>
      </div>

      <div className="slabel-barcode">
        {barcodeUrl ? (
          <img src={barcodeUrl} alt={vm.barcodeValue} className="slabel-barcode__img" />
        ) : (
          <div className="slabel-barcode__fallback">{vm.barcodeValue}</div>
        )}
        <code className="slabel-barcode__text">{vm.barcodeValue}</code>
      </div>

      {/* ZONE 3: Recipient (dominant) | Sender + QR */}
      <div className="slabel-parties">
        <div className="slabel-party slabel-party--recipient">
          <span className="slabel-party__eyebrow">{isIndo ? "PENERIMA" : "RECIPIENT"}</span>
          <h3>{vm.recipient.name}</h3>
          <code className="slabel-party__phone">{vm.recipient.phone}</code>
          <p className="slabel-party__address">{vm.recipient.address}</p>
        </div>

        <div className="slabel-party slabel-party--sender">
          <span className="slabel-party__eyebrow">{isIndo ? "PENGIRIM" : "SENDER"}</span>
          <h4>{vm.sender.name}</h4>
          <p className="slabel-party__address">{vm.sender.address}</p>
          <code className="slabel-party__phone">{vm.sender.phone}</code>
          <div className="slabel-qr">
            {qrDataUrl ? <img src={qrDataUrl} alt="QR Verification" /> : null}
          </div>
        </div>
      </div>

      {/* ZONE 4: Compact Meta Strip (Weight | Ship-By SLA | Qty + Cashless/COD Note) */}
      <div className="slabel-meta-strip">
        <div className="slabel-meta-strip__row">
          <span>
            <b>{isIndo ? "Berat:" : "Weight:"}</b> {vm.weightLabel}
          </span>
          <span>
            <b>{isIndo ? "Batas Kirim:" : "Ship By:"}</b> {vm.deadlineLabel}
          </span>
          <span>
            <b>Qty:</b> {vm.totalQty}
          </span>
        </div>
        <div className={`slabel-meta-strip__note ${vm.isCod ? "is-cod" : ""}`}>
          {vm.cashNote}
        </div>
      </div>

      {/* CUT LINE: Privacy separator between shipping details & item packing list */}
      <div className="slabel-cut-line" aria-hidden="true">
        <span className="slabel-cut-line__dash" />
        <span className="slabel-cut-line__label">
          <Scissors size={10} />
          <span>
            {isIndo
              ? "Potong / lipat daftar produk (privasi)"
              : "Cut / fold item list (privacy)"}
          </span>
        </span>
        <span className="slabel-cut-line__dash" />
      </div>

      {/* ZONE 5: Compact Product Table (Monospace SKU, Conditional Variasi) */}
      <table className="slabel-items">
        <thead>
          <tr>
            <th className="col-num">#</th>
            <th>{isIndo ? "Nama Produk" : "Product"}</th>
            <th className="col-sku">SKU</th>
            {vm.showVariantCol ? <th>{isIndo ? "Variasi" : "Variant"}</th> : null}
            <th className="col-qty">Qty</th>
          </tr>
        </thead>
        <tbody>
          {vm.items.map((item) => (
            <tr key={item.index}>
              <td className="col-num">{item.index}</td>
              <td className="col-name">{item.name}</td>
              <td className="col-sku">
                <code>{item.sku}</code>
              </td>
              {vm.showVariantCol ? <td className="col-var">{item.variant}</td> : null}
              <td className="col-qty">{item.qty}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {vm.hasNonPhysicalItems ? (
        <p className="slabel-note">
          {isIndo
            ? "*Label ini hanya memuat item fisik dari pesanan."
            : "*This shipping label lists physical items only."}
        </p>
      ) : null}
    </section>
  );
}

export function SellerShippingLabelModal({ isOpen, onClose, label, isIndo = true }) {
  const { branding } = useStoreBranding({ enabled: Boolean(isOpen && label) });
  const logoSrc = useMemo(
    () => getClientLogoUrl(branding?.clientLogoUrl || getCachedClientLogoUrl()),
    [branding?.clientLogoUrl]
  );
  const vm = useMemo(() => buildShippingLabelViewModel(label, isIndo), [label, isIndo]);
  const [barcodeUrl, setBarcodeUrl] = useState("");
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [isDownloading, setIsDownloading] = useState(false);

  useEffect(() => {
    if (!isOpen || !vm) return;
    let active = true;
    try {
      setBarcodeUrl(generateShippingBarcodeDataUrl(vm.barcodeValue));
    } catch {
      setBarcodeUrl("");
    }
    generateShippingQrDataUrl(vm.qrValue)
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl("");
      });
    return () => {
      active = false;
    };
  }, [isOpen, vm]);

  useEffect(() => {
    if (!isOpen) return undefined;
    document.body.classList.add("tp-printing-shipping-label");
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.classList.remove("tp-printing-shipping-label");
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen || !vm) return null;

  const isAssetsReady = Boolean(barcodeUrl && qrDataUrl);

  const handleDownloadPdf = async () => {
    if (isDownloading || !isAssetsReady) return;
    try {
      setIsDownloading(true);
      await downloadSellerShippingLabelPdf(label, { logoUrl: logoSrc, isIndo });
      toast.success(
        isIndo
          ? "PDF Label Pengiriman (100×150 mm) berhasil diunduh."
          : "Thermal Shipping Label PDF (100×150 mm) downloaded."
      );
    } catch (err) {
      toast.error(
        err?.message ||
        (isIndo ? "Gagal mengunduh PDF label pengiriman." : "Failed to download shipping label PDF.")
      );
    } finally {
      setIsDownloading(false);
    }
  };

  const handlePrint = () => {
    if (!isAssetsReady) return;
    window.print();
  };

  const content = (
    <>
      <div
        className="slabel-modal-backdrop no-print"
        role="dialog"
        aria-modal="true"
        aria-label={isIndo ? "Pratinjau Label Pengiriman" : "Shipping Label Preview"}
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose?.();
        }}
      >
        <div className="slabel-modal-shell">
          <div className="slabel-modal-toolbar">
            <div className="slabel-modal-toolbar__title">
              <strong>
                {isIndo ? "Label Pengiriman (100×150 mm)" : "Shipping Label (100×150 mm)"}
              </strong>
              <span>
                #{vm.orderNo} • {vm.pickupCode}
              </span>
            </div>

            <div className="slabel-modal-toolbar__actions">
              <button
                type="button"
                className="slabel-toolbar-btn slabel-toolbar-btn--primary"
                onClick={handleDownloadPdf}
                disabled={isDownloading || !isAssetsReady}
              >
                {isDownloading ? <Loader2 size={15} className="slabel-spin" /> : <Download size={15} />}
                <span>
                  {isDownloading
                    ? isIndo
                      ? "Membuat PDF..."
                      : "Generating..."
                    : isIndo
                      ? "Unduh PDF (100×150)"
                      : "Download PDF (100×150)"}
                </span>
              </button>

              <button
                type="button"
                className="slabel-toolbar-btn slabel-toolbar-btn--secondary"
                onClick={handlePrint}
                disabled={!isAssetsReady}
              >
                <Printer size={15} />
                <span>{isIndo ? "Cetak Thermal" : "Print Thermal"}</span>
              </button>

              <button
                type="button"
                className="slabel-toolbar-close"
                onClick={onClose}
                aria-label={isIndo ? "Tutup" : "Close"}
              >
                <X size={18} />
              </button>
            </div>
          </div>

          <div className="slabel-modal-viewport">
            <div className="slabel-modal-paper">
              <ShippingLabelSheet
                vm={vm}
                logoSrc={logoSrc}
                barcodeUrl={barcodeUrl}
                qrDataUrl={qrDataUrl}
                isIndo={isIndo}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Dedicated clean print portal mounted ONLY while modal is open */}
      <div className="seller-shipping-label-root" aria-hidden="true">
        <ShippingLabelSheet
          vm={vm}
          logoSrc={logoSrc}
          barcodeUrl={barcodeUrl}
          qrDataUrl={qrDataUrl}
          isIndo={isIndo}
        />
      </div>
    </>
  );

  return createPortal(content, document.body);
}

// Backward-compatible default export
export default function SellerShippingLabelPrint({ label, printToken, onReady, isIndo = true }) {
  const readyTokenRef = useRef(null);
  const { branding } = useStoreBranding({ enabled: Boolean(label) });
  const logoSrc = useMemo(
    () => getWorkspaceLogoUrl("seller", branding?.sellerLogoUrl || branding?.headerLogoUrl),
    [branding?.sellerLogoUrl, branding?.headerLogoUrl]
  );
  const vm = useMemo(() => buildShippingLabelViewModel(label, isIndo), [label, isIndo]);
  const [barcodeUrl, setBarcodeUrl] = useState("");
  const [qrDataUrl, setQrDataUrl] = useState("");

  useEffect(() => {
    readyTokenRef.current = null;
    setQrDataUrl("");
  }, [printToken]);

  useEffect(() => {
    if (!vm) return;
    let active = true;
    try {
      setBarcodeUrl(generateShippingBarcodeDataUrl(vm.barcodeValue));
    } catch {
      setBarcodeUrl("");
    }
    generateShippingQrDataUrl(vm.qrValue)
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl("");
      });
    return () => {
      active = false;
    };
  }, [vm, printToken]);

  useEffect(() => {
    if (!vm || !printToken || readyTokenRef.current === printToken) return;
    if (!barcodeUrl || !qrDataUrl) return;
    readyTokenRef.current = printToken;
    onReady?.();
  }, [vm, printToken, barcodeUrl, qrDataUrl, onReady]);

  if (!vm) return null;

  return createPortal(
    <div className="seller-shipping-label-root" aria-hidden="true">
      <ShippingLabelSheet
        vm={vm}
        logoSrc={logoSrc}
        barcodeUrl={barcodeUrl}
        qrDataUrl={qrDataUrl}
        isIndo={isIndo}
      />
    </div>,
    document.body
  );
}
