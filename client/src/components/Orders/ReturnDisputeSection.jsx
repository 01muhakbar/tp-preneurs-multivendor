import React from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock3,
  RotateCcw,
  Scale,
  X,
} from "lucide-react";
import "./return-dispute-2026.css";

/**
 * Formats return/dispute timestamps consistently in Indonesian or English.
 */
export function formatDisputeTime(iso, isIndo = true) {
  if (!iso) return "";
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleDateString(isIndo ? "id-ID" : "en-US", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

/**
 * Normalizes solution label uniformly across Client, Seller, and Admin views.
 */
export function getReturnSolutionLabel(solutionType, isIndo = true) {
  if (String(solutionType || "").toUpperCase() === "RETURN_AND_REFUND") {
    return isIndo ? "Barang & Dana (Retur Fisik)" : "Return Item & Refund";
  }
  return isIndo ? "Pengembalian Dana Saja" : "Refund Only";
}

/**
 * Returns unified badge, accent tone, and concise status summary per role.
 */
export function getReturnStatusMeta(returnStatus, role = "buyer", isIndo = true) {
  const status = String(returnStatus || "NONE").toUpperCase().trim();

  if (status === "RETURN_REQUESTED") {
    return {
      status,
      tone: "orange",
      accentClass: "",
      pillLabel: isIndo
        ? role === "seller"
          ? "Menunggu Respon Toko"
          : "Menunggu Respon Penjual"
        : "Awaiting Seller",
      summaryText: isIndo
        ? role === "seller"
          ? "Tinjau komplain pembeli lalu pilih Setujui atau Banding dalam maks. 3 hari."
          : role === "admin"
          ? "Menunggu tanggapan toko (maks. 3 hari). Admin dapat memutus langsung bila diperlukan."
          : "Penjual punya maks. 3 hari untuk merespon. Dana tetap aman ditahan TP Preneurs."
        : "Seller has up to 3 days to respond while funds remain securely in escrow.",
    };
  }

  if (status === "RETURN_DISPUTED") {
    return {
      status,
      tone: "navy",
      accentClass: "is-navy-accent",
      pillLabel: isIndo ? "Mediasi Admin" : "Admin Mediation",
      summaryText: isIndo
        ? role === "admin"
          ? "Penjual menolak pengajuan. Tinjau alasan pembeli & sanggahan toko untuk putusan final."
          : "Sanggahan toko diteruskan ke tim TP Preneurs untuk peninjauan objektif."
        : "Store disputed the request. TP Preneurs platform team is reviewing both sides.",
    };
  }

  if (status === "RETURN_APPROVED") {
    return {
      status,
      tone: "green",
      accentClass: "is-green-accent",
      pillLabel: isIndo ? "Disetujui Toko" : "Approved by Store",
      summaryText: isIndo
        ? "Pengembalian disetujui toko. Dana transaksi diselesaikan sistem ke pembeli."
        : "Return approved by store. Refund is processed back to the buyer.",
    };
  }

  if (status === "REFUNDED") {
    return {
      status,
      tone: "green",
      accentClass: "is-green-accent",
      pillLabel: isIndo ? "Refund Selesai" : "Refunded",
      summaryText: isIndo
        ? "Dana telah disetujui untuk dikembalikan ke rekening/e-wallet tujuan pembeli."
        : "Refund approved and settled to the buyer's refund destination.",
    };
  }

  if (status === "RETURN_REJECTED") {
    return {
      status,
      tone: "red",
      accentClass: "is-red-accent",
      pillLabel: isIndo ? "Pengajuan Ditolak" : "Rejected",
      summaryText: isIndo
        ? "Berdasarkan evaluasi mediasi Admin, pengajuan ditolak dan dana dilepaskan ke toko."
        : "Return claim rejected after mediation; transaction funds released to store.",
    };
  }

  return {
    status,
    tone: "orange",
    accentClass: "",
    pillLabel: status,
    summaryText: "",
  };
}

/**
 * Builds unified 3-stage return progression for Buyer, Seller, and Admin.
 */
export function buildReturnSteps(dispute = {}, isIndo = true) {
  const status = String(dispute?.returnStatus || "NONE").toUpperCase();
  const reqTime = formatDisputeTime(dispute?.returnRequestedAt, isIndo);
  const sellerTime = formatDisputeTime(dispute?.returnSellerRespondedAt, isIndo);
  const adminTime = formatDisputeTime(dispute?.returnAdminDecidedAt, isIndo);

  const step1 = {
    num: 1,
    label: isIndo ? "1. Pengajuan Pembeli" : "1. Buyer Request",
    state: reqTime || (isIndo ? "Tercatat" : "Submitted"),
    status: "done",
  };

  let step2;
  if (status === "RETURN_REQUESTED") {
    step2 = {
      num: 2,
      label: isIndo ? "2. Respon Penjual" : "2. Seller Response",
      state: isIndo ? "Menunggu (maks. 3 hari)" : "Awaiting (3d max)",
      status: "active",
    };
  } else if (status === "RETURN_DISPUTED") {
    step2 = {
      num: 2,
      label: isIndo ? "2. Respon Penjual" : "2. Seller Response",
      state: sellerTime
        ? `${isIndo ? "Banding" : "Disputed"} • ${sellerTime}`
        : isIndo
        ? "Banding ke Admin"
        : "Disputed to Admin",
      status: "done",
    };
  } else if (status === "RETURN_APPROVED") {
    step2 = {
      num: 2,
      label: isIndo ? "2. Respon Penjual" : "2. Seller Response",
      state: sellerTime
        ? `${isIndo ? "Disetujui" : "Approved"} • ${sellerTime}`
        : isIndo
        ? "Disetujui Toko"
        : "Approved",
      status: "done",
    };
  } else {
    step2 = {
      num: 2,
      label: isIndo ? "2. Respon Penjual" : "2. Seller Response",
      state: sellerTime || (dispute?.returnSellerNotes ? (isIndo ? "Ditanggapi" : "Responded") : isIndo ? "Selesai" : "Done"),
      status: "done",
    };
  }

  let step3;
  if (status === "RETURN_DISPUTED") {
    step3 = {
      num: 3,
      label: isIndo ? "3. Mediasi Admin" : "3. Admin Mediation",
      state: isIndo ? "Meninjau bukti" : "Under review",
      status: "active",
    };
  } else if (status === "REFUNDED") {
    step3 = {
      num: 3,
      label: isIndo ? "3. Keputusan Final" : "3. Final Decision",
      state: adminTime
        ? `${isIndo ? "Refund Disetujui" : "Refunded"} • ${adminTime}`
        : isIndo
        ? "Refund Disetujui"
        : "Refund Approved",
      status: "done",
    };
  } else if (status === "RETURN_APPROVED") {
    step3 = {
      num: 3,
      label: isIndo ? "3. Keputusan Final" : "3. Final Decision",
      state: isIndo ? "Diproses ke Pembeli" : "Settling to Buyer",
      status: "done",
    };
  } else if (status === "RETURN_REJECTED") {
    step3 = {
      num: 3,
      label: isIndo ? "3. Keputusan Final" : "3. Final Decision",
      state: adminTime
        ? `${isIndo ? "Ditolak" : "Rejected"} • ${adminTime}`
        : isIndo
        ? "Ditolak Admin"
        : "Rejected",
      status: "rejected",
    };
  } else {
    step3 = {
      num: 3,
      label: isIndo ? "3. Mediasi / Selesai" : "3. Mediation / Final",
      state: isIndo ? "Menunggu tahap 2" : "Pending step 2",
      status: "pending",
    };
  }

  return [step1, step2, step3];
}

/**
 * Unified Return & Dispute card synced across Client, Seller, and Admin.
 */
export function ReturnDisputeCard({
  dispute,
  role = "buyer",
  isIndo = true,
  storeLabel = "",
  suborderNumber = "",
  title = "",
  actions = null,
}) {
  if (!dispute || !dispute.returnStatus || dispute.returnStatus === "NONE") {
    return null;
  }

  const meta = getReturnStatusMeta(dispute.returnStatus, role, isIndo);
  const steps = buildReturnSteps(dispute, isIndo);
  const requestedTime = formatDisputeTime(dispute.returnRequestedAt, isIndo);
  const sellerTime = formatDisputeTime(dispute.returnSellerRespondedAt, isIndo);
  const adminTime = formatDisputeTime(dispute.returnAdminDecidedAt, isIndo);

  const defaultTitle =
    role === "admin"
      ? isIndo
        ? "Mediasi Pengembalian Barang & Dana"
        : "Return & Refund Dispute Mediation"
      : role === "seller"
      ? isIndo
        ? "Pengajuan Pengembalian Pembeli"
        : "Buyer Return & Refund Request"
      : isIndo
      ? "Status Pengajuan Pengembalian"
      : "Return & Refund Status";

  const SummaryIcon =
    meta.tone === "green"
      ? CheckCircle2
      : meta.tone === "red"
      ? AlertTriangle
      : meta.tone === "navy"
      ? Scale
      : Clock3;

  return (
    <section className={`tp-dispute-card ${meta.accentClass}`}>
      <header className="tp-dispute-card__head">
        <div className="tp-dispute-card__head-left">
          <div className="tp-dispute-card__icon-box">
            <RotateCcw size={18} />
          </div>
          <div className="tp-dispute-card__titles">
            <h2 className="tp-dispute-card__title">
              <span>{title || defaultTitle}</span>
            </h2>
            {(storeLabel || suborderNumber || requestedTime) && (
              <p className="tp-dispute-card__subtitle">
                {[
                  storeLabel ? `${isIndo ? "Toko" : "Store"}: ${storeLabel}` : "",
                  suborderNumber || "",
                  requestedTime ? `${isIndo ? "Diajukan" : "Requested"} ${requestedTime}` : "",
                ]
                  .filter(Boolean)
                  .join(" • ")}
              </p>
            )}
          </div>
        </div>

        <span className={`tp-dispute-pill tp-dispute-pill--${meta.tone}`}>
          <span className="tp-dispute-pill__dot" />
          {meta.pillLabel}
        </span>
      </header>

      <div className="tp-dispute-card__body">
        {meta.summaryText && (
          <div className={`tp-dispute-summary is-${meta.tone}`}>
            <SummaryIcon size={16} style={{ flexShrink: 0, marginTop: "2px" }} />
            <span>{meta.summaryText}</span>
          </div>
        )}

        {/* Synchronized 3-stage progression */}
        <div className="tp-dispute-steps" aria-label={isIndo ? "Alur Pengembalian" : "Return Progress"}>
          {steps.map((step) => (
            <div key={step.num} className={`tp-dispute-step is-${step.status}`}>
              <span className="tp-dispute-step__num">{step.num}</span>
              <div className="tp-dispute-step__info">
                <span className="tp-dispute-step__label">{step.label}</span>
                <span className="tp-dispute-step__state">{step.state}</span>
              </div>
            </div>
          ))}
        </div>

        {/* Concise 3-column metrics */}
        <div className="tp-dispute-metrics">
          <div className="tp-dispute-metric">
            <span className="tp-dispute-metric__label">
              {isIndo ? "Alasan Komplain" : "Complaint Reason"}
            </span>
            <strong className="tp-dispute-metric__val">{dispute.returnReason || "-"}</strong>
          </div>

          <div className="tp-dispute-metric">
            <span className="tp-dispute-metric__label">
              {isIndo ? "Solusi Diajukan" : "Requested Solution"}
            </span>
            <strong className="tp-dispute-metric__val">
              {getReturnSolutionLabel(dispute.returnSolutionType, isIndo)}
            </strong>
          </div>

          <div className="tp-dispute-metric">
            <span className="tp-dispute-metric__label">
              {isIndo ? "Rekening Tujuan Refund" : "Refund Account"}
            </span>
            <strong className="tp-dispute-metric__val">{dispute.returnBankDetails || "-"}</strong>
          </div>
        </div>

        {/* Layered 3-party notes */}
        {(dispute.returnNotes || dispute.returnSellerNotes || dispute.returnAdminNotes) && (
          <div className="tp-dispute-notes">
            {dispute.returnNotes && (
              <div className="tp-dispute-note">
                <div className="tp-dispute-note__head">
                  <span className="tp-dispute-note__role">
                    {role === "buyer"
                      ? isIndo
                        ? "Catatan Anda (Pembeli)"
                        : "Your Note (Buyer)"
                      : isIndo
                      ? "Catatan Pembeli"
                      : "Buyer Note"}
                  </span>
                  {requestedTime && <span className="tp-dispute-note__time">{requestedTime}</span>}
                </div>
                <p className="tp-dispute-note__text">{dispute.returnNotes}</p>
              </div>
            )}

            {dispute.returnSellerNotes && (
              <div className="tp-dispute-note is-seller">
                <div className="tp-dispute-note__head">
                  <span className="tp-dispute-note__role">
                    {role === "seller"
                      ? isIndo
                        ? "Tanggapan / Sanggahan Toko Anda"
                        : "Your Store Response"
                      : isIndo
                      ? "Tanggapan / Sanggahan Toko"
                      : "Store Response"}
                  </span>
                  {sellerTime && <span className="tp-dispute-note__time">{sellerTime}</span>}
                </div>
                <p className="tp-dispute-note__text">{dispute.returnSellerNotes}</p>
              </div>
            )}

            {dispute.returnAdminNotes && (
              <div className="tp-dispute-note is-admin">
                <div className="tp-dispute-note__head">
                  <span className="tp-dispute-note__role">
                    {isIndo ? "Keputusan Mediasi Admin" : "Admin Arbitration Decision"}
                  </span>
                  {adminTime && <span className="tp-dispute-note__time">{adminTime}</span>}
                </div>
                <p className="tp-dispute-note__text">{dispute.returnAdminNotes}</p>
              </div>
            )}
          </div>
        )}

        {actions ? <div className="tp-dispute-actions">{actions}</div> : null}
      </div>
    </section>
  );
}

/**
 * Shared responsive Light/Dark modal shell for Seller Response & Admin Arbitration.
 */
export function ReturnActionModalShell({
  open,
  onClose,
  title,
  icon = null,
  closeLabel = "Close",
  children,
  footer,
}) {
  if (!open) return null;

  return (
    <div className="tp-dispute-modal-backdrop" onClick={onClose}>
      <div
        className="tp-dispute-modal"
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="tp-dispute-modal__head">
          <div className="tp-dispute-modal__head-left">
            {icon}
            <h3 className="tp-dispute-modal__title">{title}</h3>
          </div>
          <button
            type="button"
            className="tp-dispute-modal__close"
            onClick={onClose}
            aria-label={closeLabel}
          >
            <X size={18} />
          </button>
        </header>

        <div className="tp-dispute-modal__body">{children}</div>

        {footer ? <footer className="tp-dispute-modal__foot">{footer}</footer> : null}
      </div>
    </div>
  );
}
