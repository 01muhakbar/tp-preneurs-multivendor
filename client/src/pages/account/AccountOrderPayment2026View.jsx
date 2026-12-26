import { useEffect, useMemo, useRef, useState } from "react";
import QRCode from "qrcode";
import {
  ArrowLeft,
  Building2,
  CalendarDays,
  Check,
  ChevronRight,
  Clock3,
  Copy,
  Download,
  Expand,
  QrCode,
  ReceiptText,
  RefreshCw,
  ShieldCheck,
  Store,
  UsersRound,
  WalletCards,
  X,
  MessageCircle,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { resolveAssetUrl } from "../../lib/assetUrl.js";
import { formatCurrency } from "../../utils/format.js";
import "./account-order-payment-2026.css";

const qrTypeLabel = (value) =>
  String(value || "QRIS_STATIC").toUpperCase() === "QRIS_STATIC"
    ? "QRIS Static"
    : String(value || "QRIS").replaceAll("_", " ");

function StatusBadge({ status, t }) {
  return (
    <span className={`tp-payment-2026__badge is-${status?.tone || "stone"}`}>
      <Clock3 aria-hidden="true" />
      {status?.label || t("orderPayment.unpaid")}
    </span>
  );
}

function SummaryCard({ icon: Icon, label, value }) {
  return (
    <article className="tp-payment-2026__metric">
      <span className="tp-payment-2026__metric-icon"><Icon aria-hidden="true" /></span>
      <div><small>{label}</small><strong>{value}</strong></div>
    </article>
  );
}

function PaymentProgress({ progress }) {
  const activeStep = Number(progress?.activeStep || 1);
  return (
    <div className="tp-payment-progress" aria-label="Payment progress">
      {(progress?.steps || []).map((step, index) => {
        const position = index + 1;
        const state = position < activeStep ? "done" : position === activeStep ? "active" : "idle";
        return (
          <div className={`tp-payment-progress__step is-${state}`} key={step}>
            <span className="tp-payment-progress__line" aria-hidden="true" />
            <i>{state === "done" ? <Check aria-hidden="true" /> : null}</i>
            <b>{step}</b>
          </div>
        );
      })}
    </div>
  );
}

function PaymentDestinationCard({ destination, selected, onSelect }) {
  return (
    <button
      type="button"
      className={`tp-payment-2026__destination${selected ? " is-selected" : ""}`}
      onClick={() => onSelect?.(destination.paymentId)}
      aria-pressed={selected}
    >
      <span className="tp-payment-2026__destination-icon"><Store aria-hidden="true" /></span>
      <span className="tp-payment-2026__destination-copy">
        <strong>{destination.storeName}</strong>
        <small title={destination.paymentReference}>{destination.paymentReference || destination.suborderNumber}</small>
        <em>{destination.method} · {destination.accountName}</em>
      </span>
      <span className="tp-payment-2026__destination-amount">
        <strong>{destination.amountDisplay}</strong>
        <ChevronRight aria-hidden="true" />
      </span>
    </button>
  );
}

function StorePayments({ destinations, selectedId, onSelect, t }) {
  if (!destinations?.length) return null;
  return (
    <section className="tp-payment-2026__store-payments">
      <div className="tp-payment-2026__section-heading">
        <h2>{t("orderPayment.storePaymentsTitle")}</h2>
        <p>{t("orderPayment.storePaymentsDesc")}</p>
      </div>
      <div className="tp-payment-2026__destination-list">
        {destinations.map((destination) => (
          <PaymentDestinationCard
            key={destination.id}
            destination={destination}
            selected={String(destination.paymentId) === String(selectedId)}
            onSelect={onSelect}
          />
        ))}
      </div>
    </section>
  );
}

function QrModal({ payment, open, onClose, onCopyAmount, t }) {
  const closeRef = useRef(null);
  const imageUrl = payment?.qr?.imageUrl ? resolveAssetUrl(payment.qr.imageUrl) : "";

  useEffect(() => {
    if (!open) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    const onKeyDown = (event) => event.key === "Escape" && onClose?.();
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  if (!open || !imageUrl) return null;
  return (
    <div className="tp-payment-modal" role="presentation" onMouseDown={onClose}>
      <section
        className="tp-payment-modal__panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="tp-payment-modal-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <span className="tp-payment-modal__handle" aria-hidden="true" />
        <button ref={closeRef} type="button" className="tp-payment-modal__close" onClick={onClose} aria-label="Close QR preview">
          <X aria-hidden="true" />
        </button>
        <div className="tp-payment-modal__image"><img src={imageUrl} alt={`QRIS payment for ${payment.qr.storeName}`} /></div>
        <div className="tp-payment-modal__details">
          <div><small>{t("orderPayment.merchant")}</small><h2 id="tp-payment-modal-title">{payment.qr.storeName}</h2><p>{payment.qr.merchantName}</p></div>
          <dl>
            <div><dt>{t("orderPayment.amount")}</dt><dd>{payment.amountDisplay}</dd></div>
            <div><dt>{t("orderPayment.destination")}</dt><dd>{payment.qr.destination}</dd></div>
            <div><dt>{t("orderPayment.reference")}</dt><dd>{payment.paymentReference}</dd></div>
          </dl>
          <button type="button" className="tp-payment-modal__copy" onClick={onCopyAmount}><Copy aria-hidden="true" />{t("orderPayment.copyAmount")}</button>
        </div>
      </section>
    </div>
  );
}

function QrPaymentCard({ payment, isSubmitting, onCopyAmount, onCopyReference, onSaveQr, onConfirmTransfer, onCancelPayment, t }) {
  const [modalOpen, setModalOpen] = useState(false);
  const imageUrl = payment?.qr?.imageUrl ? resolveAssetUrl(payment.qr.imageUrl) : "";
  return (
    <article className="tp-payment-qr-card">
      <div className="tp-payment-qr-card__heading">
        <div><h2>{t("orderPayment.qrPaymentTitle")}</h2><p>{t("orderPayment.qrPaymentDesc")}</p></div>
        <span>{qrTypeLabel(payment?.primaryPayment?.method)}</span>
      </div>
      <div className="tp-payment-qr-card__body">
        <button type="button" className="tp-payment-qr-card__preview" disabled={!imageUrl} onClick={() => setModalOpen(true)} aria-label="Open full QR code">
          {imageUrl ? <img src={imageUrl} alt={`QRIS payment for ${payment.qr.storeName}`} /> : <span><QrCode aria-hidden="true" />{import.meta.env.DEV ? t("orderPayment.qrPreviewDev") : t("orderPayment.qrPreviewUnavailable")}</span>}
          {imageUrl ? <em><Expand aria-hidden="true" />{t("orderPayment.viewFullQr")}</em> : null}
        </button>
        <dl className="tp-payment-qr-card__details">
          <div><dt>{t("orderPayment.amount")}</dt><dd className="is-amount">{payment.amountDisplay}</dd></div>
          <div><dt>{t("orderPayment.timeRemaining")}</dt><dd className="is-due">{payment.dueAtLabel}</dd></div>
          <div><dt>{t("orderPayment.destination")}</dt><dd>{payment.qr.destination}</dd><small>{payment.qr.accountName}</small></div>
          <div><dt>{t("orderPayment.merchant")}</dt><dd>{payment.qr.storeName}</dd><small>{payment.qr.merchantName}</small></div>
          <div><dt>{t("orderPayment.referenceId")}</dt><dd title={payment.paymentReference}>{payment.paymentReference}</dd><button type="button" onClick={onCopyReference} aria-label="Copy payment reference"><Copy aria-hidden="true" /></button></div>
        </dl>
      </div>
      <div className="tp-payment-qr-card__utilities">
        <button type="button" onClick={onCopyAmount}><Copy aria-hidden="true" />{t("orderPayment.copyAmount")}</button>
        <button type="button" onClick={onCopyReference}><Copy aria-hidden="true" />{t("orderPayment.copyReference")}</button>
        {imageUrl ? <button type="button" onClick={() => setModalOpen(true)}><Expand aria-hidden="true" />{t("orderPayment.viewQr")}</button> : null}
        {imageUrl ? <button type="button" onClick={onSaveQr}><Download aria-hidden="true" />{t("orderPayment.saveQr")}</button> : null}
      </div>
      {(onConfirmTransfer || onCancelPayment || payment?.primaryPayment?.whatsappContact) ? (
        <div className="tp-payment-qr-card__actions">
          {onConfirmTransfer ? <button type="button" className="is-primary" onClick={onConfirmTransfer} disabled={isSubmitting}><Check aria-hidden="true" />{isSubmitting ? t("orderPayment.submitting") : t("orderPayment.transferred")}</button> : null}
          {payment?.primaryPayment?.whatsappContact ? (
            <a
              href={payment.primaryPayment.whatsappContact.href}
              target="_blank"
              rel="noopener noreferrer"
              className="is-whatsapp"
            >
              <MessageCircle aria-hidden="true" />
              {t("orderPayment.notifyWhatsapp")}
            </a>
          ) : null}
          {onCancelPayment ? <button type="button" className="is-danger" onClick={onCancelPayment} disabled={isSubmitting}><X aria-hidden="true" />{t("orderPayment.cancelPayment")}</button> : null}
        </div>
      ) : null}
      <div className="tp-payment-qr-card__notice"><ShieldCheck aria-hidden="true" /><span>{payment.qr.instruction || t("orderPayment.payDestinationOnly")}</span></div>
      <QrModal payment={payment} open={modalOpen} onClose={() => setModalOpen(false)} onCopyAmount={onCopyAmount} t={t} />
    </article>
  );
}

function HostedPaymentCard({ payment, isSubmitting, onCopyAmount, onCopyReference, onCancelPayment, t }) {
  const paymentUrl = payment?.primaryPayment?.paymentUrl || payment?.paymentUrl || payment?.collection?.paymentUrl || "";
  const railUpper = String(
    payment?.primaryPayment?.collectionRail ||
      payment?.collectionRail ||
      payment?.collection?.collectionRail ||
      payment?.primaryPayment?.method ||
      ""
  ).toUpperCase();
  const isIpaymu = railUpper.includes("IPAYMU");
  const gatewayName = isIpaymu ? "iPaymu" : "Duitku";
  const gatewayRailLabel = isIpaymu ? "iPaymu Gateway" : "Duitku POP";
  return (
    <article className="tp-payment-qr-card tp-payment-hosted-card">
      <div className="tp-payment-qr-card__heading">
        <div>
          <h2>{gatewayName} Payment</h2>
          <p>Complete this payment on the {gatewayName} hosted payment page.</p>
        </div>
        <span>{payment?.primaryPayment?.method || gatewayRailLabel}</span>
      </div>
      <div className="tp-payment-qr-card__body">
        <div className="tp-payment-hosted-card__icon" aria-hidden="true">
          <WalletCards />
        </div>
        <dl className="tp-payment-qr-card__details">
          <div><dt>{t("orderPayment.amount")}</dt><dd className="is-amount">{payment.amountDisplay}</dd></div>
          <div><dt>{t("orderPayment.timeRemaining")}</dt><dd className="is-due">{payment.dueAtLabel}</dd></div>
          <div><dt>{t("orderPayment.destination")}</dt><dd>{gatewayRailLabel}</dd><small>{payment?.primaryPayment?.attemptStatus || payment?.attemptStatus || "-"}</small></div>
          <div><dt>{t("orderPayment.merchant")}</dt><dd>{payment?.primaryPayment?.storeName || payment.qr.storeName}</dd><small>{payment?.primaryPayment?.callbackState || payment?.callbackState || "NONE"}</small></div>
          <div><dt>{t("orderPayment.referenceId")}</dt><dd title={payment.paymentReference}>{payment.paymentReference}</dd><button type="button" onClick={onCopyReference} aria-label="Copy payment reference"><Copy aria-hidden="true" /></button></div>
        </dl>
      </div>
      <div className="tp-payment-qr-card__utilities">
        <button type="button" onClick={onCopyAmount}><Copy aria-hidden="true" />{t("orderPayment.copyAmount")}</button>
        <button type="button" onClick={onCopyReference}><Copy aria-hidden="true" />{t("orderPayment.copyReference")}</button>
      </div>
      <div className="tp-payment-qr-card__actions">
        {paymentUrl ? (
          <a href={paymentUrl} target="_blank" rel="noopener noreferrer" className="is-primary">
            <WalletCards aria-hidden="true" />
            Open {gatewayName} Payment
          </a>
        ) : null}
        {onCancelPayment ? <button type="button" className="is-danger" onClick={onCancelPayment} disabled={isSubmitting}><X aria-hidden="true" />{t("orderPayment.cancelPayment")}</button> : null}
      </div>
      <div className="tp-payment-qr-card__notice">
        <ShieldCheck aria-hidden="true" />
        <span>Payment proof upload is disabled for {gatewayName} hosted payments. Settlement must come from {gatewayName} callback reconciliation.</span>
      </div>
    </article>
  );
}

function PaymentSummary({ payment, t }) {
  return (
    <aside className="tp-payment-side-summary">
      <div className="tp-payment-summary-card__heading"><span><WalletCards aria-hidden="true" /></span><h2>{t("orderPayment.paymentSummary")}</h2></div>
      <dl>
        <div><dt>{t("orderPayment.items")}</dt><dd>{payment.totals.items}</dd></div>
        <div><dt>{t("orderPayment.subtotal")}</dt><dd>{payment.totals.subtotalDisplay}</dd></div>
        <div><dt>{t("orderPayment.shipping")}</dt><dd>{payment.totals.shippingDisplay}</dd></div>
        <div className="is-total"><dt>{t("orderPayment.total")}</dt><dd>{payment.totals.grandTotalDisplay}</dd></div>
      </dl>
      <div className="tp-payment-summary-card__safe"><ShieldCheck aria-hidden="true" />{t("orderPayment.payQrisOnly")}</div>
    </aside>
  );
}

function LoadingState() {
  return <section className="tp-payment-2026" aria-label="Loading payment"><div className="tp-payment-2026__loading"><span /><span /><span /><span /></div></section>;
}

function StateMessage({ title, message, LinkComponent, t }) {
  return (
    <section className="tp-payment-2026"><div className="tp-payment-2026__state" role="alert"><WalletCards aria-hidden="true" /><h1>{title}</h1><p>{message}</p><LinkComponent to="/user/my-orders"><ArrowLeft aria-hidden="true" />{t("orderPayment.backToOrders")}</LinkComponent></div></section>
  );
}

function formatCountdownMs(ms) {
  if (!Number.isFinite(ms) || ms <= 0) return "00:00";
  const totalSec = Math.floor(ms / 1000);
  const hours = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const pad = (n) => String(n).padStart(2, "0");
  return hours > 0 ? `${pad(hours)}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}

function DirectPayCard({
  directSession,
  payment,
  allowManualProofFallback,
  now,
  isSubmitting,
  onCopyAmount,
  onCopyReference,
  onCopyText,
  onConfirmTransfer,
  onCancelPayment,
  t,
}) {
  const [dynamicQrDataUrl, setDynamicQrDataUrl] = useState("");
  const [qrModalOpen, setQrModalOpen] = useState(false);

  const isQris = String(directSession?.channelType || "").toUpperCase() === "QRIS";
  const dynamicPayload = String(directSession?.dynamicQrisPayload || "").trim();
  const staticQrUrl = directSession?.staticQrImageUrl
    ? resolveAssetUrl(directSession.staticQrImageUrl)
    : "";

  useEffect(() => {
    let cancelled = false;
    if (!isQris || !dynamicPayload) {
      setDynamicQrDataUrl("");
      return undefined;
    }
    QRCode.toDataURL(dynamicPayload, {
      width: 520,
      margin: 2,
      color: { dark: "#0f172a", light: "#ffffff" },
    })
      .then((url) => {
        if (!cancelled) setDynamicQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setDynamicQrDataUrl("");
      });
    return () => {
      cancelled = true;
    };
  }, [isQris, dynamicPayload]);

  const effectiveQrUrl = dynamicQrDataUrl || staticQrUrl;
  const payableAmount = Number(directSession?.payableAmount || payment?.amount || 0);
  const baseAmount = Number(directSession?.baseAmount || payableAmount);
  const uniqueCode = Number(directSession?.uniqueCode || 0);
  const formattedFull = formatCurrency(payableAmount);
  const amountDigits = useMemo(() => {
    if (uniqueCode <= 0) return { head: formattedFull, tail: "" };
    const plain = String(Math.round(payableAmount));
    if (plain.length <= 3) return { head: formattedFull, tail: "" };
    // Highlight the last 3 digits in the formatted IDR string (e.g. "Rp 28." + "147")
    const tail = formattedFull.slice(-3);
    const head = formattedFull.slice(0, -3);
    return { head, tail };
  }, [formattedFull, payableAmount, uniqueCode]);

  const expiresMs = directSession?.expiresAt ? new Date(directSession.expiresAt).getTime() : 0;
  const remainingMs = expiresMs ? Math.max(0, expiresMs - (now || Date.now())) : 0;
  const isExpired =
    String(directSession?.status || "").toUpperCase() === "EXPIRED" ||
    (expiresMs > 0 && remainingMs <= 0);
  const isPaid = String(directSession?.status || "").toUpperCase() === "PAID";

  const handleDownloadDirectQr = () => {
    if (!effectiveQrUrl) return;
    const link = document.createElement("a");
    link.href = effectiveQrUrl;
    link.download = `${directSession?.referenceCode || payment?.reference || "qris-dinamis"}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <article className="tp-payment-qr-card" style={{ borderColor: "rgba(16, 185, 129, 0.35)" }}>
      <div className="tp-payment-qr-card__heading">
        <div>
          <h2>
            {isQris
              ? "Pembayaran Langsung — QRIS Dinamis"
              : `Pembayaran Langsung — ${directSession?.channelLabel || "Transfer Platform"}`}
          </h2>
          <p>
            {isQris
              ? "Scan QRIS Dinamis di bawah ini dengan aplikasi bank atau e-wallet Anda. Nominal sudah terkunci otomatis."
              : "Transfer tepat sesuai nominal hingga 3 digit terakhir agar pembayaran terdeteksi & lunas otomatis."}
          </p>
        </div>
        <span style={{ background: "rgba(16,185,129,0.16)", color: "#34d399", border: "1px solid rgba(16,185,129,0.35)" }}>
          0% Biaya Admin
        </span>
      </div>

      {/* Live Auto-Detect Banner */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "12px",
          flexWrap: "wrap",
          padding: "10px 14px",
          borderRadius: "12px",
          marginBottom: "16px",
          background: isPaid
            ? "rgba(16, 185, 129, 0.14)"
            : isExpired
              ? "rgba(244, 63, 94, 0.12)"
              : "rgba(14, 165, 233, 0.10)",
          border: isPaid
            ? "1px solid rgba(16, 185, 129, 0.35)"
            : isExpired
              ? "1px solid rgba(244, 63, 94, 0.35)"
              : "1px solid rgba(56, 189, 248, 0.28)",
          fontSize: "12.5px",
        }}
      >
        <span style={{ display: "inline-flex", alignItems: "center", gap: "8px", fontWeight: 600 }}>
          <RefreshCw
            size={14}
            className={!isPaid && !isExpired ? "animate-spin" : ""}
            style={{ color: isPaid ? "#34d399" : isExpired ? "#fb7185" : "#38bdf8" }}
          />
          {isPaid
            ? "Pembayaran diterima! Mengalihkan ke detail pesanan..."
            : isExpired
              ? "Batas waktu sesi pembayaran telah berakhir."
              : "Menunggu pembayaran masuk (cek otomatis aktif setiap 4 detik)..."}
        </span>
        {!isPaid && expiresMs > 0 ? (
          <strong
            style={{
              fontFamily: "monospace",
              fontSize: "13px",
              color: remainingMs < 5 * 60 * 1000 ? "#fb7185" : "#f8fafc",
            }}
          >
            Sisa waktu: {formatCountdownMs(remainingMs)}
          </strong>
        ) : null}
      </div>

      <div className="tp-payment-qr-card__body">
        {isQris ? (
          <button
            type="button"
            className="tp-payment-qr-card__preview"
            disabled={!effectiveQrUrl}
            onClick={() => setQrModalOpen(true)}
            aria-label="Perbesar QRIS Dinamis"
          >
            {effectiveQrUrl ? (
              <img
                src={effectiveQrUrl}
                alt={`QRIS Dinamis ${directSession?.merchantName || directSession?.channelLabel || ""}`}
              />
            ) : (
              <span>
                <QrCode aria-hidden="true" />
                Menyiapkan QRIS Dinamis...
              </span>
            )}
            {effectiveQrUrl ? (
              <em>
                <Expand aria-hidden="true" />
                Perbesar QRIS
              </em>
            ) : null}
          </button>
        ) : (
          <div
            className="tp-payment-hosted-card__icon"
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: "8px",
              padding: "20px",
              borderRadius: "16px",
              background: "rgba(15, 23, 42, 0.55)",
              border: "1px solid rgba(148, 163, 184, 0.2)",
              minHeight: "180px",
            }}
          >
            <Building2 size={38} style={{ color: "#34d399" }} />
            <strong style={{ fontSize: "15px", letterSpacing: "0.04em" }}>
              {directSession?.bankOrProviderCode || directSession?.channelType}
            </strong>
            <span style={{ fontSize: "12px", opacity: 0.8, textAlign: "center" }}>
              {directSession?.channelLabel}
            </span>
          </div>
        )}

        <dl className="tp-payment-qr-card__details">
          <div>
            <dt>Nominal Transfer Persis {uniqueCode > 0 ? "(Termasuk Kode Unik)" : ""}</dt>
            <dd className="is-amount" style={{ display: "flex", alignItems: "baseline", gap: "1px", flexWrap: "wrap" }}>
              <span>{amountDigits.head}</span>
              {amountDigits.tail ? (
                <span
                  style={{
                    background: "rgba(245, 158, 11, 0.22)",
                    color: "#fbbf24",
                    padding: "0 5px",
                    borderRadius: "6px",
                    border: "1px solid rgba(245, 158, 11, 0.45)",
                  }}
                >
                  {amountDigits.tail}
                </span>
              ) : null}
            </dd>
            {uniqueCode > 0 ? (
              <small>
                Subtotal {formatCurrency(baseAmount)} + Kode Unik +{formatCurrency(uniqueCode)} (wajib transfer persis)
              </small>
            ) : null}
          </div>

          {!isQris && directSession?.accountNumber ? (
            <div>
              <dt>Nomor Rekening / Tujuan</dt>
              <dd style={{ fontFamily: "monospace", fontSize: "16px", fontWeight: 800 }}>
                {directSession.accountNumber}
              </dd>
              <button
                type="button"
                onClick={() => onCopyText?.(directSession.accountNumber, "Nomor rekening")}
                aria-label="Salin nomor rekening"
              >
                <Copy aria-hidden="true" />
              </button>
              {directSession?.accountName ? (
                <small>Atas Nama: {directSession.accountName}</small>
              ) : null}
            </div>
          ) : (
            <div>
              <dt>Merchant / Penerima</dt>
              <dd>{directSession?.merchantName || directSession?.channelLabel || "Platform Official"}</dd>
              <small>{directSession?.accountName || "QRIS Resmi Platform"}</small>
            </div>
          )}

          <div>
            <dt>Kanal Pembayaran</dt>
            <dd>{directSession?.channelLabel || directSession?.bankOrProviderCode}</dd>
            <small>{isQris ? "Nominal terkunci otomatis (EMVCo Dynamic QRIS)" : "Transfer Langsung ke Rekening Platform"}</small>
          </div>

          <div>
            <dt>Kode Referensi Sesi</dt>
            <dd title={directSession?.referenceCode}>{directSession?.referenceCode || payment?.paymentReference}</dd>
            <button type="button" onClick={onCopyReference} aria-label="Salin referensi">
              <Copy aria-hidden="true" />
            </button>
          </div>
        </dl>
      </div>

      <div className="tp-payment-qr-card__utilities">
        <button type="button" onClick={onCopyAmount}>
          <Copy aria-hidden="true" />
          Salin Nominal Persis
        </button>
        {!isQris && directSession?.accountNumber ? (
          <button
            type="button"
            onClick={() => onCopyText?.(directSession.accountNumber, "Nomor rekening")}
          >
            <Copy aria-hidden="true" />
            Salin No. Rekening
          </button>
        ) : null}
        <button type="button" onClick={onCopyReference}>
          <Copy aria-hidden="true" />
          Salin Referensi
        </button>
        {isQris && effectiveQrUrl ? (
          <>
            <button type="button" onClick={() => setQrModalOpen(true)}>
              <Expand aria-hidden="true" />
              Perbesar QRIS
            </button>
            <button type="button" onClick={handleDownloadDirectQr}>
              <Download aria-hidden="true" />
              Simpan QRIS
            </button>
          </>
        ) : null}
      </div>

      {(allowManualProofFallback && onConfirmTransfer) || onCancelPayment ? (
        <div className="tp-payment-qr-card__actions">
          {allowManualProofFallback && onConfirmTransfer ? (
            <button
              type="button"
              className="is-primary"
              onClick={onConfirmTransfer}
              disabled={isSubmitting}
            >
              <Check aria-hidden="true" />
              {isSubmitting ? t("orderPayment.submitting") : "Sudah Bayar? Unggah Bukti Transfer"}
            </button>
          ) : null}
          {onCancelPayment ? (
            <button
              type="button"
              className="is-danger"
              onClick={onCancelPayment}
              disabled={isSubmitting}
            >
              <X aria-hidden="true" />
              {t("orderPayment.cancelPayment")}
            </button>
          ) : null}
        </div>
      ) : null}

      <div className="tp-payment-qr-card__notice">
        <ShieldCheck aria-hidden="true" />
        <span>
          {directSession?.instructionText ||
            "Pastikan Anda mentransfer persis sesuai nominal (termasuk 3 digit kode unik) agar sistem dapat mengonfirmasi pesanan secara otomatis."}
        </span>
      </div>

      {qrModalOpen && effectiveQrUrl ? (
        <div className="tp-payment-modal" role="presentation" onMouseDown={() => setQrModalOpen(false)}>
          <section
            className="tp-payment-modal__panel"
            role="dialog"
            aria-modal="true"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <span className="tp-payment-modal__handle" aria-hidden="true" />
            <button
              type="button"
              className="tp-payment-modal__close"
              onClick={() => setQrModalOpen(false)}
              aria-label="Tutup QRIS"
            >
              <X aria-hidden="true" />
            </button>
            <div className="tp-payment-modal__image">
              <img src={effectiveQrUrl} alt="QRIS Dinamis" />
            </div>
            <div className="tp-payment-modal__details">
              <div>
                <small>QRIS Dinamis Platform</small>
                <h2>{directSession?.merchantName || directSession?.channelLabel}</h2>
                <p>{directSession?.accountName || "Scan dengan M-Banking / E-Wallet"}</p>
              </div>
              <dl>
                <div>
                  <dt>Nominal Persis</dt>
                  <dd>{formattedFull}</dd>
                </div>
                <div>
                  <dt>Referensi</dt>
                  <dd>{directSession?.referenceCode}</dd>
                </div>
              </dl>
              <button type="button" className="tp-payment-modal__copy" onClick={onCopyAmount}>
                <Copy aria-hidden="true" />
                Salin Nominal Persis
              </button>
            </div>
          </section>
        </div>
      ) : null}
    </article>
  );
}

function IpaymuDirectCard({
  instruction,
  payment,
  now,
  isSubmitting,
  isSyncingIpaymu,
  onCopyAmount,
  onCopyReference,
  onCopyText,
  onSyncIpaymuStatus,
  onCancelPayment,
  LinkComponent = "a",
  t,
}) {
  const [dynamicQrDataUrl, setDynamicQrDataUrl] = useState("");
  const [qrModalOpen, setQrModalOpen] = useState(false);

  const viaLower = String(instruction?.via || "").toLowerCase();
  const channelUpper = String(instruction?.channel || "").toUpperCase();
  const isQris = viaLower === "qris" || Boolean(instruction?.qrString || instruction?.qrImage);
  const isCstore = viaLower === "cstore";
  const qrString = String(instruction?.qrString || "").trim();
  const qrImageUrl = String(instruction?.qrImage || "").trim();

  useEffect(() => {
    let cancelled = false;
    if (!isQris || !qrString) {
      setDynamicQrDataUrl("");
      return undefined;
    }
    QRCode.toDataURL(qrString, {
      width: 520,
      margin: 2,
      color: { dark: "#0f172a", light: "#ffffff" },
    })
      .then((url) => {
        if (!cancelled) setDynamicQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setDynamicQrDataUrl("");
      });
    return () => {
      cancelled = true;
    };
  }, [isQris, qrString]);

  const effectiveQrUrl = dynamicQrDataUrl || qrImageUrl;
  const totalAmount = Number(instruction?.total || payment?.amount || 0);
  const subTotalAmount = Number(instruction?.subTotal || payment?.amount || totalAmount);
  const feeAmount = Number(instruction?.fee || 0);
  const formattedTotal = formatCurrency(totalAmount);

  const expiresMs = useMemo(() => {
    const rawExp = instruction?.expired || payment?.dueAt;
    if (!rawExp) return 0;
    const normalizedStr =
      typeof rawExp === "string" && /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(rawExp.trim())
        ? `${rawExp.trim().replace(" ", "T")}+07:00`
        : rawExp;
    const parsed = new Date(normalizedStr).getTime();
    return Number.isFinite(parsed) ? parsed : 0;
  }, [instruction?.expired, payment?.dueAt]);

  const remainingMs = expiresMs ? Math.max(0, expiresMs - (now || Date.now())) : 0;
  const payStatusUpper = String(payment?.status?.code || "").toUpperCase();
  const isPaid = payStatusUpper === "PAID";
  const isExpired =
    payStatusUpper === "EXPIRED" || (expiresMs > 0 && remainingMs <= 0);

  const handleDownloadQr = () => {
    if (!effectiveQrUrl) return;
    const link = document.createElement("a");
    link.href = effectiveQrUrl;
    link.download = `${instruction?.referenceId || payment?.reference || "ipaymu-qris"}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <article className="tp-payment-qr-card" style={{ borderColor: "rgba(3, 76, 133, 0.45)" }}>
      <div className="tp-payment-qr-card__heading">
        <div>
          <h2>{instruction?.channelLabel || `iPaymu — ${channelUpper}`}</h2>
          <p>
            {isQris
              ? "Scan kode QRIS iPaymu di bawah ini menggunakan aplikasi Mobile Banking atau E-Wallet Anda."
              : isCstore
                ? `Tunjukkan kode pembayaran di bawah ini ke kasir ${channelUpper} terdekat untuk menyelesaikan transaksi.`
                : `Transfer ke nomor Virtual Account ${channelUpper} di bawah ini melalui ATM, Mobile Banking, atau Internet Banking.`}
          </p>
        </div>
        <span
          style={{
            background: "rgba(3, 76, 133, 0.16)",
            color: "#38bdf8",
            border: "1px solid rgba(56, 189, 248, 0.35)",
          }}
        >
          iPaymu Otomatis
        </span>
      </div>

      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "12px",
          flexWrap: "wrap",
          padding: "10px 14px",
          borderRadius: "12px",
          marginBottom: "16px",
          background: isPaid
            ? "rgba(16, 185, 129, 0.14)"
            : isExpired
              ? "rgba(244, 63, 94, 0.12)"
              : "rgba(14, 165, 233, 0.10)",
          border: isPaid
            ? "1px solid rgba(16, 185, 129, 0.35)"
            : isExpired
              ? "1px solid rgba(244, 63, 94, 0.35)"
              : "1px solid rgba(56, 189, 248, 0.28)",
          fontSize: "12.5px",
        }}
      >
        <span style={{ display: "inline-flex", alignItems: "center", gap: "8px", fontWeight: 600 }}>
          <RefreshCw
            size={14}
            className={!isPaid && !isExpired ? "animate-spin" : ""}
            style={{ color: isPaid ? "#34d399" : isExpired ? "#fb7185" : "#38bdf8" }}
          />
          {isPaid
            ? "Pembayaran telah diterima! Mengalihkan ke rincian pesanan..."
            : isExpired
              ? "Batas waktu pembayaran telah berakhir. Anda dapat mengganti metode pembayaran di Rincian Pesanan."
              : "Menunggu pembayaran (status dicek otomatis setiap 6 detik)..."}
        </span>
        {!isPaid && expiresMs > 0 ? (
          <strong
            style={{
              fontFamily: "monospace",
              fontSize: "13px",
              color: remainingMs < 5 * 60 * 1000 ? "#fb7185" : "#f8fafc",
            }}
          >
            Sisa waktu: {formatCountdownMs(remainingMs)}
          </strong>
        ) : null}
      </div>

      <div className="tp-payment-qr-card__body">
        {isQris ? (
          <button
            type="button"
            className="tp-payment-qr-card__preview"
            disabled={!effectiveQrUrl}
            onClick={() => setQrModalOpen(true)}
            aria-label="Perbesar QRIS iPaymu"
          >
            {effectiveQrUrl ? (
              <img src={effectiveQrUrl} alt={`QRIS ${instruction?.channelLabel || "iPaymu"}`} />
            ) : (
              <span>
                <QrCode aria-hidden="true" />
                Menyiapkan QRIS...
              </span>
            )}
            {effectiveQrUrl ? (
              <em>
                <Expand aria-hidden="true" />
                Perbesar QRIS
              </em>
            ) : null}
          </button>
        ) : (
          <div
            className="tp-payment-hosted-card__icon"
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: "8px",
              padding: "20px",
              borderRadius: "16px",
              background: "rgba(15, 23, 42, 0.55)",
              border: "1px solid rgba(148, 163, 184, 0.2)",
              minHeight: "180px",
            }}
          >
            <Building2 size={38} style={{ color: "#fe6f05" }} />
            <strong style={{ fontSize: "16px", letterSpacing: "0.05em" }}>
              {channelUpper || "VA"}
            </strong>
            <span style={{ fontSize: "12px", opacity: 0.85, textAlign: "center" }}>
              {instruction?.channelLabel || "Virtual Account iPaymu"}
            </span>
          </div>
        )}

        <dl className="tp-payment-qr-card__details">
          <div>
            <dt>Total Pembayaran</dt>
            <dd className="is-amount">{formattedTotal}</dd>
            {feeAmount > 0 && subTotalAmount !== totalAmount ? (
              <small>
                Subtotal {formatCurrency(subTotalAmount)} + Biaya Channel {formatCurrency(feeAmount)}
              </small>
            ) : null}
          </div>

          {instruction?.paymentNo ? (
            <div>
              <dt>{isCstore ? "Kode Pembayaran Kasir" : "Nomor Virtual Account"}</dt>
              <dd style={{ fontFamily: "monospace", fontSize: "18px", fontWeight: 800, letterSpacing: "0.04em" }}>
                {instruction.paymentNo}
              </dd>
              <button
                type="button"
                onClick={() =>
                  onCopyText?.(
                    instruction.paymentNo,
                    isCstore ? "Kode pembayaran" : "Nomor Virtual Account"
                  )
                }
                aria-label="Salin nomor pembayaran"
              >
                <Copy aria-hidden="true" />
              </button>
              {instruction?.paymentName ? (
                <small>Atas Nama: {instruction.paymentName}</small>
              ) : null}
            </div>
          ) : null}

          <div>
            <dt>Saluran Pembayaran</dt>
            <dd>{instruction?.channelLabel || `iPaymu (${channelUpper})`}</dd>
            <small>Terverifikasi otomatis via iPaymu Payment Gateway</small>
          </div>

          <div>
            <dt>Referensi Transaksi</dt>
            <dd title={instruction?.referenceId || payment?.paymentReference}>
              {instruction?.referenceId || payment?.paymentReference}
            </dd>
            <button type="button" onClick={onCopyReference} aria-label="Salin referensi">
              <Copy aria-hidden="true" />
            </button>
          </div>
        </dl>
      </div>

      <div className="tp-payment-qr-card__utilities">
        {instruction?.paymentNo ? (
          <button
            type="button"
            onClick={() =>
              onCopyText?.(
                instruction.paymentNo,
                isCstore ? "Kode pembayaran" : "Nomor Virtual Account"
              )
            }
          >
            <Copy aria-hidden="true" />
            {isCstore ? "Salin Kode Bayar" : "Salin No. Virtual Account"}
          </button>
        ) : null}
        <button type="button" onClick={onCopyAmount}>
          <Copy aria-hidden="true" />
          Salin Nominal
        </button>
        <button type="button" onClick={onCopyReference}>
          <Copy aria-hidden="true" />
          Salin Referensi
        </button>
        {isQris && effectiveQrUrl ? (
          <>
            <button type="button" onClick={() => setQrModalOpen(true)}>
              <Expand aria-hidden="true" />
              Perbesar QRIS
            </button>
            <button type="button" onClick={handleDownloadQr}>
              <Download aria-hidden="true" />
              Simpan QRIS
            </button>
          </>
        ) : null}
      </div>

      <div className="tp-payment-qr-card__actions">
        {onSyncIpaymuStatus && !isPaid ? (
          <button
            type="button"
            className="is-primary"
            onClick={onSyncIpaymuStatus}
            disabled={isSyncingIpaymu || isSubmitting}
          >
            <RefreshCw size={15} className={isSyncingIpaymu ? "animate-spin" : ""} aria-hidden="true" />
            {isSyncingIpaymu ? "Memeriksa Status..." : "Sudah Bayar? Cek Status Pembayaran"}
          </button>
        ) : null}
        {payment?.orderId ? (
          <LinkComponent
            to={`/user/my-orders/${payment.orderId}`}
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "6px",
              padding: "10px 16px",
              borderRadius: "10px",
              border: "1px solid rgba(148, 163, 184, 0.35)",
              fontSize: "13px",
              fontWeight: 600,
            }}
          >
            Ubah Metode / Detail Pesanan
          </LinkComponent>
        ) : null}
        {onCancelPayment && !isPaid ? (
          <button
            type="button"
            className="is-danger"
            onClick={onCancelPayment}
            disabled={isSubmitting}
          >
            <X aria-hidden="true" />
            {t("orderPayment.cancelPayment")}
          </button>
        ) : null}
      </div>

      <div className="tp-payment-qr-card__notice">
        <ShieldCheck aria-hidden="true" />
        <span>
          {instruction?.note ||
            "Pembayaran iPaymu diverifikasi secara otomatis. Anda tidak perlu mengunggah bukti transfer manual."}
        </span>
      </div>

      {qrModalOpen && effectiveQrUrl ? (
        <div className="tp-payment-modal" role="presentation" onMouseDown={() => setQrModalOpen(false)}>
          <section
            className="tp-payment-modal__panel"
            role="dialog"
            aria-modal="true"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <span className="tp-payment-modal__handle" aria-hidden="true" />
            <button
              type="button"
              className="tp-payment-modal__close"
              onClick={() => setQrModalOpen(false)}
              aria-label="Tutup QRIS"
            >
              <X aria-hidden="true" />
            </button>
            <div className="tp-payment-modal__image">
              <img src={effectiveQrUrl} alt="QRIS iPaymu" />
            </div>
            <div className="tp-payment-modal__details">
              <div>
                <small>QRIS Dinamis iPaymu</small>
                <h2>{instruction?.paymentName || instruction?.channelLabel || "TP Preneurs"}</h2>
                <p>Scan dengan M-Banking atau E-Wallet Anda</p>
              </div>
              <dl>
                <div>
                  <dt>Total Pembayaran</dt>
                  <dd>{formattedTotal}</dd>
                </div>
                <div>
                  <dt>Referensi</dt>
                  <dd>{instruction?.referenceId || payment?.paymentReference}</dd>
                </div>
              </dl>
              <button type="button" className="tp-payment-modal__copy" onClick={onCopyAmount}>
                <Copy aria-hidden="true" />
                Salin Nominal
              </button>
            </div>
          </section>
        </div>
      ) : null}
    </article>
  );
}

export default function AccountOrderPayment2026View({
  payment,
  directSession = null,
  ipaymuDirectInstruction = null,
  allowManualProofFallback = true,
  now = 0,
  isLoading,
  error,
  status,
  isSubmitting = false,
  isSyncingIpaymu = false,
  onSyncIpaymuStatus,
  LinkComponent = "a",
  onSelectDestination,
  onCopyAmount,
  onCopyReference,
  onCopyText,
  onSaveQr,
  onConfirmTransfer,
  onCancelPayment,
}) {
  const { t } = useTranslation();
  if (isLoading) return <LoadingState />;
  if (error) return <StateMessage LinkComponent={LinkComponent} title={t("orderPayment.unavailableTitle")} message={error?.response?.data?.message || error?.message || t("orderPayment.unavailableDesc")} t={t} />;
  if (!payment) return <StateMessage LinkComponent={LinkComponent} title={t("orderPayment.notFoundTitle")} message={t("orderPayment.notFoundDesc")} t={t} />;
  const isDirectPlatform = Boolean(directSession || payment?.primaryPayment?.isDirectPlatformPayment);
  const resolvedIpaymuDirect =
    ipaymuDirectInstruction ||
    payment?.ipaymuDirectInstruction ||
    payment?.primaryPayment?.ipaymuDirectInstruction ||
    null;
  const isIpaymuDirect = !isDirectPlatform && Boolean(resolvedIpaymuDirect);
  const hostedPayment =
    !isDirectPlatform &&
    !isIpaymuDirect &&
    Boolean(payment?.primaryPayment?.isHostedRedirect || payment?.paymentUrl || payment?.collection?.paymentUrl);

  return (
    <section className="tp-payment-2026">
      <LinkComponent className="tp-payment-2026__back" to="/user/my-orders"><ArrowLeft aria-hidden="true" />{t("orderPayment.backToOrders")}</LinkComponent>
      <header className="tp-payment-2026__hero">
        <div><p className="tp-payment-2026__breadcrumb">{t("orderPayment.myOrders")} <span>/</span> <b>{payment.reference}</b> <span>/</span> {t("orderPayment.payment")}</p><div className="tp-payment-2026__title"><h1>{t("orderPayment.orderPaymentTitle")}</h1><StatusBadge status={payment.status} t={t} /></div></div>
        <span className="tp-payment-2026__shield"><ShieldCheck aria-hidden="true" /></span>
      </header>
      {status?.message ? <div className={`tp-payment-2026__alert is-${status.tone || "slate"}`} role="status">{status.message}</div> : null}
      {payment.warnings?.map((warning) => <div className="tp-payment-2026__alert is-amber" key={warning}>{warning}</div>)}
      <div className="tp-payment-2026__metrics">
        <SummaryCard icon={ReceiptText} label={t("orderPayment.total")} value={directSession ? formatCurrency(directSession.payableAmount) : resolvedIpaymuDirect?.total ? formatCurrency(resolvedIpaymuDirect.total) : payment.totals.grandTotalDisplay} />
        <SummaryCard icon={CalendarDays} label={t("orderPayment.due")} value={payment.dueAtLabel} />
        <SummaryCard icon={UsersRound} label={t("orderPayment.storeGroups")} value={payment.totals.storeGroups} />
        <SummaryCard icon={CalendarDays} label={t("orderPayment.created")} value={payment.createdAtLabel} />
      </div>
      <section className="tp-payment-2026__reference-progress">
        <div className="tp-payment-2026__reference"><small>{t("orderPayment.orderReference")}</small><button type="button" onClick={onCopyReference} title={payment.reference}><span>{payment.reference}</span><Copy aria-hidden="true" /></button></div>
        <div className="tp-payment-2026__progress-wrap"><small>{t("orderPayment.paymentProgress")}</small><PaymentProgress progress={payment.progress} /></div>
      </section>
      <div className="tp-payment-2026__content-grid">
        <div className="tp-payment-2026__main-column">
          {!isDirectPlatform && !isIpaymuDirect ? (
            <StorePayments destinations={payment.destinations} selectedId={payment.primaryPayment?.paymentId} onSelect={onSelectDestination} t={t} />
          ) : null}
          {directSession ? (
            <DirectPayCard
              directSession={directSession}
              payment={payment}
              allowManualProofFallback={allowManualProofFallback}
              now={now}
              isSubmitting={isSubmitting}
              onCopyAmount={onCopyAmount}
              onCopyReference={onCopyReference}
              onCopyText={onCopyText}
              onConfirmTransfer={onConfirmTransfer}
              onCancelPayment={onCancelPayment}
              t={t}
            />
          ) : isIpaymuDirect ? (
            <IpaymuDirectCard
              instruction={resolvedIpaymuDirect}
              payment={payment}
              now={now}
              isSubmitting={isSubmitting}
              isSyncingIpaymu={isSyncingIpaymu}
              onCopyAmount={onCopyAmount}
              onCopyReference={onCopyReference}
              onCopyText={onCopyText}
              onSyncIpaymuStatus={onSyncIpaymuStatus}
              onCancelPayment={onCancelPayment}
              LinkComponent={LinkComponent}
              t={t}
            />
          ) : hostedPayment ? (
            <HostedPaymentCard payment={payment} isSubmitting={isSubmitting} onCopyAmount={onCopyAmount} onCopyReference={onCopyReference} onCancelPayment={onCancelPayment} t={t} />
          ) : (
            <QrPaymentCard payment={payment} isSubmitting={isSubmitting} onCopyAmount={onCopyAmount} onCopyReference={onCopyReference} onSaveQr={onSaveQr} onConfirmTransfer={onConfirmTransfer} onCancelPayment={onCancelPayment} t={t} />
          )}
        </div>
        <PaymentSummary payment={payment} t={t} />
      </div>
      <LinkComponent className="tp-payment-2026__order-link" to={`/user/my-orders/${payment.orderId || ""}`}><ArrowLeft aria-hidden="true" />{t("orderPayment.backToOrder")}</LinkComponent>
    </section>
  );
}
