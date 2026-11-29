import React, { useState, useEffect } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock3,
  RotateCcw,
  Scale,
  X,
  Truck,
  FileText,
  Check,
  Copy,
  ExternalLink,
  Image as ImageIcon,
  HelpCircle,
  ArrowRight,
  ShieldCheck,
  RefreshCw,
  Eye,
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
    return isIndo ? "Barang & Dana (Kirim Balik)" : "Return Item & Refund";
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
          ? "Tinjau pengajuan pembeli dan berikan respon (Setujui, Tawarkan Refund Sebagian, atau Banding) dalam SLA 2x24 Jam."
          : role === "admin"
          ? "Menunggu tanggapan toko (SLA 2x24 Jam). Dana pesanan aman dibekukan di Escrow TP Preneurs."
          : "Penjual memiliki waktu maksimal 2x24 jam untuk merespon. Dana pesanan aman ditahan oleh sistem TP Preneurs."
        : "Seller has up to 2x24 hours to respond while funds remain securely in escrow.",
    };
  }

  if (status === "SELLER_OFFERED_PARTIAL") {
    return {
      status,
      tone: "orange",
      accentClass: "",
      pillLabel: isIndo ? "Tawaran Refund Sebagian" : "Partial Refund Offer",
      summaryText: isIndo
        ? role === "buyer"
          ? "Penjual menawarkan kompensasi refund sebagian tanpa retur barang fisik. Silakan tinjau dan putuskan."
          : role === "seller"
          ? "Penawaran kompensasi sebagian telah dikirimkan ke pembeli. Menunggu persetujuan pembeli (SLA 2x24 Jam)."
          : "Dalam tahap negosiasi kompensasi parsial antara penjual dan pembeli."
        : "Seller offered a partial refund without physical return. Awaiting buyer decision.",
    };
  }

  if (status === "WAITING_RETURN_SHIPPING") {
    return {
      status,
      tone: "orange",
      accentClass: "",
      pillLabel: isIndo ? "Menunggu Kirim Balik" : "Awaiting Return Shipping",
      summaryText: isIndo
        ? role === "buyer"
          ? "Pengembalian barang disetujui! Segera kemas barang, kirim via ekspedisi, dan masukkan nomor resi sebelum batas SLA 4x24 Jam."
          : role === "seller"
          ? "Pengembalian barang disetujui. Menunggu pembeli mengirimkan paket retur fisik dan memasukkan nomor resi (SLA 4x24 Jam)."
          : "Pembeli diberikan batas waktu 4 hari untuk mengirim paket retur fisik ke penjual."
        : "Buyer has up to 4 days to ship the returned items back and submit the tracking number.",
    };
  }

  if (status === "RETURN_IN_TRANSIT") {
    return {
      status,
      tone: "navy",
      accentClass: "is-navy-accent",
      pillLabel: isIndo ? "Retur Sedang Dikirim" : "Return In Transit",
      summaryText: isIndo
        ? role === "buyer"
          ? "Barang retur sedang dalam perjalanan kurir menuju alamat penjual."
          : role === "seller"
          ? "Barang retur sedang dikirim oleh pembeli. Saat paket tiba, periksa kondisi fisik barang (SLA 3x24 Jam)."
          : "Paket retur sedang dalam perjalanan kurir menuju penjual."
        : "Return package is in transit back to the seller.",
    };
  }

  if (status === "NEED_MORE_INFO") {
    return {
      status,
      tone: "orange",
      accentClass: "",
      pillLabel: isIndo ? "Butuh Bukti Tambahan" : "Need More Info",
      summaryText: isIndo
        ? "Admin TP Preneurs meminta bukti atau informasi tambahan sebelum menetapkan keputusan mediasi."
        : "Admin requested additional information/evidence from one of the parties.",
    };
  }

  if (status === "RETURN_DISPUTED") {
    return {
      status,
      tone: "navy",
      accentClass: "is-navy-accent",
      pillLabel: isIndo ? "Mediasi Admin Platform" : "Admin Mediation",
      summaryText: isIndo
        ? role === "admin"
          ? "Sengketa aktif. Tinjau perbandingan bukti pembeli vs penjual dan tentukan keputusan mediasi final."
          : "Kasus sengketa sedang dimediasi secara objektif dan independen oleh tim Admin Platform TP Preneurs."
        : "Dispute is currently under objective review by the TP Preneurs platform mediation team.",
    };
  }

  if (status === "PARTIAL_REFUNDED") {
    return {
      status,
      tone: "green",
      accentClass: "is-green-accent",
      pillLabel: isIndo ? "Refund Sebagian Selesai" : "Partial Refunded",
      summaryText: isIndo
        ? "Kesepakatan refund sebagian selesai. Dana kompensasi telah ditransfer ke pembeli, dan sisa saldo dilepas ke penjual."
        : "Partial refund agreed and settled. Remaining funds released to seller balance.",
    };
  }

  if (status === "RETURN_APPROVED") {
    return {
      status,
      tone: "green",
      accentClass: "is-green-accent",
      pillLabel: isIndo ? "Disetujui Toko" : "Approved by Store",
      summaryText: isIndo
        ? "Pengembalian disetujui toko. Dana transaksi diselesaikan sistem ke rekening pembeli."
        : "Return approved by store. Refund is processed back to the buyer.",
    };
  }

  if (status === "REFUNDED") {
    return {
      status,
      tone: "green",
      accentClass: "is-green-accent",
      pillLabel: isIndo ? "Refund Penuh Selesai" : "Refunded",
      summaryText: isIndo
        ? "Dana penuh telah berhasil disetujui dan dikembalikan ke rekening/e-wallet pembeli."
        : "Full refund approved and settled to the buyer's refund destination.",
    };
  }

  if (status === "RETURN_REJECTED") {
    return {
      status,
      tone: "red",
      accentClass: "is-red-accent",
      pillLabel: isIndo ? "Pengajuan Ditolak" : "Rejected",
      summaryText: isIndo
        ? "Berdasarkan evaluasi mediasi Admin TP Preneurs, pengajuan ditolak dan seluruh dana transaksi dilepaskan ke penjual."
        : "Return claim rejected after mediation; transaction funds released to store balance.",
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
 * Builds synchronized 4-stage progression for Buyer, Seller, and Admin.
 */
export function buildReturnSteps(dispute = {}, isIndo = true) {
  const status = String(dispute?.returnStatus || "NONE").toUpperCase();
  const reqTime = formatDisputeTime(dispute?.returnRequestedAt, isIndo);
  const sellerTime = formatDisputeTime(dispute?.returnSellerRespondedAt, isIndo);
  const shippedTime = formatDisputeTime(dispute?.returnShippedAt, isIndo);
  const adminTime = formatDisputeTime(dispute?.returnAdminDecidedAt, isIndo);

  // Step 1: Pengajuan Pembeli
  const step1 = {
    num: 1,
    label: isIndo ? "1. Pengajuan Komplain" : "1. Complaint Filed",
    state: reqTime || (isIndo ? "Diajukan" : "Submitted"),
    status: "done",
  };

  // Step 2: Respon Penjual
  let step2;
  if (status === "RETURN_REQUESTED") {
    step2 = {
      num: 2,
      label: isIndo ? "2. Respon Penjual" : "2. Seller Response",
      state: isIndo ? "Menunggu (SLA 2x24 Jam)" : "Awaiting (2x24h SLA)",
      status: "active",
    };
  } else if (status === "SELLER_OFFERED_PARTIAL") {
    step2 = {
      num: 2,
      label: isIndo ? "2. Respon Penjual" : "2. Seller Response",
      state: isIndo ? "Menawarkan Refund Sebagian" : "Offered Partial Refund",
      status: "done",
    };
  } else if (sellerTime || ["WAITING_RETURN_SHIPPING", "RETURN_IN_TRANSIT", "RETURN_DISPUTED", "NEED_MORE_INFO", "REFUNDED", "PARTIAL_REFUNDED", "RETURN_REJECTED", "RETURN_APPROVED"].includes(status)) {
    step2 = {
      num: 2,
      label: isIndo ? "2. Respon Penjual" : "2. Seller Response",
      state: sellerTime
        ? `${isIndo ? "Direspon" : "Responded"} • ${sellerTime}`
        : isIndo
        ? "Direspon Penjual"
        : "Responded",
      status: "done",
    };
  } else {
    step2 = {
      num: 2,
      label: isIndo ? "2. Respon Penjual" : "2. Seller Response",
      state: isIndo ? "Menunggu tahap 1" : "Pending step 1",
      status: "pending",
    };
  }

  // Step 3: Kirim Balik / Mediasi
  let step3;
  if (status === "WAITING_RETURN_SHIPPING") {
    step3 = {
      num: 3,
      label: isIndo ? "3. Kirim Barang Retur" : "3. Return Shipping",
      state: isIndo ? "Menunggu Resi (SLA 4 Hari)" : "Awaiting Tracking (4d)",
      status: "active",
    };
  } else if (status === "RETURN_IN_TRANSIT") {
    step3 = {
      num: 3,
      label: isIndo ? "3. Kirim Barang Retur" : "3. Return Shipping",
      state: shippedTime ? `${isIndo ? "Dikirim" : "Shipped"} • ${shippedTime}` : isIndo ? "Dalam Pengiriman" : "In Transit",
      status: "done",
    };
  } else if (status === "RETURN_DISPUTED" || status === "NEED_MORE_INFO") {
    step3 = {
      num: 3,
      label: isIndo ? "3. Mediasi Admin" : "3. Admin Dispute",
      state: status === "NEED_MORE_INFO" ? (isIndo ? "Klarifikasi Bukti" : "Need Info") : isIndo ? "Meninjau Bukti" : "Reviewing Evidence",
      status: "active",
    };
  } else if (["REFUNDED", "PARTIAL_REFUNDED", "RETURN_REJECTED", "RETURN_APPROVED"].includes(status)) {
    step3 = {
      num: 3,
      label: isIndo ? "3. Proses Retur / Mediasi" : "3. Return / Dispute",
      state: isIndo ? "Selesai" : "Completed",
      status: "done",
    };
  } else {
    step3 = {
      num: 3,
      label: isIndo ? "3. Kirim Retur / Mediasi" : "3. Return / Dispute",
      state: isIndo ? "Menunggu tahap 2" : "Pending step 2",
      status: "pending",
    };
  }

  // Step 4: Keputusan Final & Eksekusi Dana
  let step4;
  if (status === "REFUNDED") {
    step4 = {
      num: 4,
      label: isIndo ? "4. Eksekusi Dana" : "4. Settlement",
      state: adminTime ? `Refund • ${adminTime}` : isIndo ? "Refund Penuh Selesai" : "Full Refund Settled",
      status: "done",
    };
  } else if (status === "PARTIAL_REFUNDED") {
    step4 = {
      num: 4,
      label: isIndo ? "4. Eksekusi Dana" : "4. Settlement",
      state: isIndo ? "Refund Sebagian Selesai" : "Partial Refund Settled",
      status: "done",
    };
  } else if (status === "RETURN_REJECTED") {
    step4 = {
      num: 4,
      label: isIndo ? "4. Eksekusi Dana" : "4. Settlement",
      state: adminTime ? `${isIndo ? "Ditolak" : "Rejected"} • ${adminTime}` : isIndo ? "Ditolak Admin" : "Rejected",
      status: "rejected",
    };
  } else if (status === "RETURN_APPROVED") {
    step4 = {
      num: 4,
      label: isIndo ? "4. Eksekusi Dana" : "4. Settlement",
      state: isIndo ? "Menunggu Pencairan Refund" : "Awaiting Payout",
      status: "active",
    };
  } else {
    step4 = {
      num: 4,
      label: isIndo ? "4. Eksekusi Dana" : "4. Settlement",
      state: isIndo ? "Menunggu tahap 3" : "Pending step 3",
      status: "pending",
    };
  }

  return [step1, step2, step3, step4];
}

/**
 * Live SLA Countdown Timer Badge with automated SLA status indication.
 */
export function SlaCountdownBadge({ deadline, stage, isIndo = true }) {
  const [timeLeft, setTimeLeft] = useState(null);

  useEffect(() => {
    if (!deadline) {
      setTimeLeft(null);
      return;
    }

    const calcTime = () => {
      const target = new Date(deadline).getTime();
      const now = Date.now();
      const diff = target - now;

      if (diff <= 0) {
        setTimeLeft({ expired: true, text: isIndo ? "Batas SLA Berakhir • Menunggu Eksekusi Otomatis Sistem" : "SLA Expired • Awaiting System Sweep" });
        return;
      }

      const days = Math.floor(diff / (1000 * 60 * 60 * 24));
      const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((diff % (1000 * 60)) / 1000);

      const parts = [];
      if (days > 0) parts.push(`${days}h`);
      parts.push(`${String(hours).padStart(2, "0")}j`);
      parts.push(`${String(minutes).padStart(2, "0")}m`);
      parts.push(`${String(seconds).padStart(2, "0")}d`);

      setTimeLeft({ expired: false, text: parts.join(" ") });
    };

    calcTime();
    const interval = setInterval(calcTime, 1000);
    return () => clearInterval(interval);
  }, [deadline, isIndo]);

  if (!deadline || !timeLeft) return null;

  const stageLabels = {
    SELLER_RESPONSE: isIndo ? "SLA Respons Penjual (2x24 Jam)" : "Seller Response SLA (48h)",
    BUYER_SHIPPING: isIndo ? "SLA Kirim Balik Pembeli (4 Hari)" : "Buyer Shipping SLA (96h)",
    BUYER_OFFER_REVIEW: isIndo ? "SLA Respon Penawaran (2x24 Jam)" : "Buyer Offer SLA (48h)",
    SELLER_INSPECTION: isIndo ? "SLA Cek Fisik Penjual (3x24 Jam)" : "Seller Inspection SLA (72h)",
    ADMIN_DISPUTE: isIndo ? "SLA Mediasi Admin TP Preneurs" : "Admin Mediation SLA",
    BUYER_MORE_INFO: isIndo ? "SLA Bukti Tambahan Pembeli (2x24 Jam)" : "Buyer Additional Info SLA",
    SELLER_MORE_INFO: isIndo ? "SLA Bukti Tambahan Penjual (2x24 Jam)" : "Seller Additional Info SLA",
  };

  const currentStageLabel = stageLabels[stage] || (isIndo ? "Batas Waktu SLA Sistem" : "System SLA Deadline");

  return (
    <div className={`tp-dispute-sla-bar ${timeLeft.expired ? "is-overdue" : ""}`}>
      <div className="tp-dispute-sla-bar__left">
        <span className="tp-dispute-sla-bar__pulse" />
        <Clock3 size={15} style={{ flexShrink: 0 }} />
        <span>{currentStageLabel}:</span>
      </div>
      <div className="tp-dispute-sla-bar__countdown">
        <span>{timeLeft.text}</span>
      </div>
    </div>
  );
}

/**
 * Gallery for Evidence (Buyer & Seller unboxing/packing proofs).
 */
export function ReturnEvidenceGallery({ evidence = [], label = "Bukti Foto / Video", onImageClick, isIndo = true }) {
  if (!Array.isArray(evidence) || evidence.length === 0) return null;

  return (
    <div className="tp-dispute-evidence-box">
      <div className="tp-dispute-evidence-box__header">
        <span className="tp-dispute-evidence-box__title">
          <ImageIcon size={14} />
          {label} ({evidence.length})
        </span>
      </div>
      <div className="tp-dispute-evidence-box__grid">
        {evidence.map((url, idx) => (
          <button
            key={idx}
            type="button"
            className="tp-dispute-evidence-box__thumb"
            onClick={() => onImageClick && onImageClick(url)}
            title={isIndo ? "Klik untuk memperbesar bukti" : "Click to view full preview"}
          >
            <img src={url} alt={`Bukti ${idx + 1}`} className="tp-dispute-evidence-box__img" loading="lazy" />
            <div className="tp-dispute-evidence-box__overlay">
              <Eye size={16} />
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

/**
 * Physical Return Courier & Tracking Card.
 */
export function ReturnShippingCard({ dispute, role = "buyer", onInputShipping, isIndo = true }) {
  const [copied, setCopied] = useState(false);
  const status = String(dispute?.returnStatus || "").toUpperCase();

  const hasTracking = Boolean(dispute?.returnTrackingNumber);
  const isAwaitingShipping = status === "WAITING_RETURN_SHIPPING";

  if (!hasTracking && !isAwaitingShipping) return null;

  const handleCopy = () => {
    if (!dispute?.returnTrackingNumber) return;
    navigator.clipboard.writeText(dispute.returnTrackingNumber);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const shippedDate = formatDisputeTime(dispute?.returnShippedAt, isIndo);

  return (
    <div className="tp-dispute-shipping-card">
      <div className="tp-dispute-shipping-card__head">
        <div className="tp-dispute-shipping-card__title">
          <Truck size={16} />
          <span>{isIndo ? "Pengiriman Barang Retur Fisik" : "Return Shipment Details"}</span>
        </div>
        {hasTracking && (
          <span className="tp-dispute-pill tp-dispute-pill--navy">
            <span className="tp-dispute-pill__dot" />
            {dispute?.returnReceivedBySellerAt ? (isIndo ? "Retur Tiba di Penjual" : "Returned to Seller") : (isIndo ? "Dalam Perjalanan" : "In Transit")}
          </span>
        )}
      </div>

      {hasTracking ? (
        <div className="tp-dispute-shipping-card__grid">
          <div>
            <div className="tp-dispute-shipping-card__field-label">{isIndo ? "Kurir Ekspedisi" : "Courier"}</div>
            <strong>{dispute?.returnCourier || "-"}</strong>
          </div>
          <div>
            <div className="tp-dispute-shipping-card__field-label">{isIndo ? "Nomor Resi Retur" : "Tracking Number"}</div>
            <div className="tp-dispute-shipping-card__tracking-row">
              <span className="tp-dispute-shipping-card__resi">{dispute?.returnTrackingNumber}</span>
              <button type="button" className="tp-dispute-copy-btn" onClick={handleCopy}>
                {copied ? <Check size={12} color="#10b981" /> : <Copy size={12} />}
                <span>{copied ? (isIndo ? "Disalin!" : "Copied!") : isIndo ? "Salin" : "Copy"}</span>
              </button>
            </div>
          </div>
          {shippedDate && (
            <div>
              <div className="tp-dispute-shipping-card__field-label">{isIndo ? "Waktu Dikirim Balik" : "Shipped At"}</div>
              <span>{shippedDate}</span>
            </div>
          )}
        </div>
      ) : isAwaitingShipping && role === "buyer" ? (
        <div>
          <p style={{ margin: "0 0 10px 0", fontSize: "0.82rem", color: "var(--rdp-text-soft)" }}>
            {isIndo
              ? "Penjual telah menyetujui pengembalian fisik barang. Silakan kirimkan barang ke alamat penjual dan masukkan nomor resi di bawah ini."
              : "Store approved return. Please ship package back and input tracking number."}
          </p>
          <button
            type="button"
            className="tp-dispute-btn is-primary"
            onClick={onInputShipping}
            style={{ fontSize: "0.82rem", padding: "7px 14px" }}
          >
            <Truck size={14} />
            <span>{isIndo ? "Input Nomor Resi Pengiriman Retur" : "Enter Return Tracking Number"}</span>
          </button>
        </div>
      ) : null}
    </div>
  );
}

/**
 * Partial Refund Offer Box (Shopee-Style Negotiation).
 */
export function ReturnPartialOfferCard({ dispute, role = "buyer", onRespondOffer, isSubmitting = false, isIndo = true }) {
  const status = String(dispute?.returnStatus || "").toUpperCase();
  const offerAmount = Number(dispute?.returnSellerOfferAmount || 0);

  if (status !== "SELLER_OFFERED_PARTIAL" || offerAmount <= 0) return null;

  return (
    <div className="tp-dispute-partial-box">
      <div className="tp-dispute-partial-box__head">
        <div className="tp-dispute-partial-box__title">
          <RotateCcw size={16} />
          <span>{isIndo ? "Penawaran Refund Sebagian dari Penjual" : "Partial Refund Offer from Seller"}</span>
        </div>
      </div>
      <p style={{ margin: "0 0 6px 0", fontSize: "0.83rem", color: "var(--rdp-text-soft)" }}>
        {isIndo
          ? "Penjual menawarkan solusi pengembalian dana sebagian tanpa perlu mengirimkan barang fisik kembali ke toko:"
          : "Seller offered partial refund without returning item:"}
      </p>
      <div className="tp-dispute-partial-box__amount">
        Rp {offerAmount.toLocaleString("id-ID")}
      </div>
      {dispute?.returnSellerNotes && (
        <div style={{ marginTop: "6px", fontSize: "0.8rem", color: "var(--rdp-muted)", fontStyle: "italic" }}>
          &ldquo;{dispute.returnSellerNotes}&rdquo;
        </div>
      )}

      {role === "buyer" && (
        <div className="tp-dispute-partial-box__actions">
          <button
            type="button"
            className="tp-dispute-btn is-primary"
            disabled={isSubmitting}
            onClick={() => onRespondOffer && onRespondOffer(true)}
          >
            <Check size={14} />
            <span>{isIndo ? "Terima Tawaran Sebagian" : "Accept Partial Refund"}</span>
          </button>
          <button
            type="button"
            className="tp-dispute-btn is-secondary"
            disabled={isSubmitting}
            onClick={() => onRespondOffer && onRespondOffer(false)}
          >
            <Scale size={14} />
            <span>{isIndo ? "Tolak & Minta Mediasi Admin" : "Reject & Escalate to Admin"}</span>
          </button>
        </div>
      )}
    </div>
  );
}

/**
 * Need More Info Box (Admin mediation clarification requests).
 */
export function ReturnNeedMoreInfoCard({ dispute, role = "buyer", onSubmitInfo, isIndo = true }) {
  const status = String(dispute?.returnStatus || "").toUpperCase();
  if (status !== "NEED_MORE_INFO") return null;

  const target = String(dispute?.returnAdminInfoTarget || "BUYER").toUpperCase();
  const isTargetParty = (role === "buyer" && target === "BUYER") || (role === "seller" && target === "SELLER");

  return (
    <div className="tp-dispute-info-box">
      <div className="tp-dispute-info-box__head">
        <div className="tp-dispute-info-box__title">
          <HelpCircle size={16} />
          <span>
            {isIndo
              ? `Admin TP Preneurs Meminta Bukti Tambahan dari ${target === "SELLER" ? "Penjual" : "Pembeli"}`
              : `Admin Requested Additional Info from ${target}`}
          </span>
        </div>
      </div>
      <div className="tp-dispute-info-box__note">
        <strong>{isIndo ? "Instruksi Tim Mediasi Admin:" : "Admin Instructions:"}</strong>
        <p style={{ margin: "4px 0 0 0" }}>{dispute?.returnAdminInfoNote || "-"}</p>
      </div>

      {isTargetParty && (
        <div style={{ marginTop: "10px" }}>
          <button
            type="button"
            className="tp-dispute-btn is-primary"
            onClick={onSubmitInfo}
            style={{ fontSize: "0.82rem", padding: "7px 14px" }}
          >
            <FileText size={14} />
            <span>{isIndo ? "Unggah Bukti Klarifikasi Tambahan" : "Submit Additional Proof"}</span>
          </button>
        </div>
      )}
    </div>
  );
}

/**
 * Lightbox Modal for Evidence Images.
 */
export function EvidenceLightboxModal({ imageUrl, onClose }) {
  if (!imageUrl) return null;

  return (
    <div className="tp-dispute-lightbox" onClick={onClose}>
      <div className="tp-dispute-lightbox__content" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="tp-dispute-lightbox__close" onClick={onClose} aria-label="Tutup">
          <X size={20} />
        </button>
        <img src={imageUrl} alt="Bukti Full" className="tp-dispute-lightbox__img" />
      </div>
    </div>
  );
}

/**
 * Unified Return & Dispute Card synced across Client, Seller, and Admin.
 */
export function ReturnDisputeCard({
  dispute,
  role = "buyer",
  isIndo = true,
  storeLabel = "",
  suborderNumber = "",
  title = "",
  actions = null,
  onInputShipping = null,
  onRespondOffer = null,
  onSubmitInfo = null,
  isSubmitting = false,
}) {
  const [lightboxImg, setLightboxImg] = useState(null);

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

  const requestedAmount = Number(dispute?.returnRequestedAmount || dispute?.totalAmount || 0);
  const approvedRefundAmount = Number(dispute?.returnApprovedRefundAmount || 0);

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
        {/* SLA Countdown Timer */}
        <SlaCountdownBadge
          deadline={dispute.returnSlaDeadline}
          stage={dispute.returnSlaStage}
          isIndo={isIndo}
        />

        {meta.summaryText && (
          <div className={`tp-dispute-summary is-${meta.tone}`}>
            <SummaryIcon size={16} style={{ flexShrink: 0, marginTop: "2px" }} />
            <span>{meta.summaryText}</span>
          </div>
        )}

        {/* Synchronized 4-stage progression */}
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

        {/* Partial Refund Offer Box */}
        <ReturnPartialOfferCard
          dispute={dispute}
          role={role}
          onRespondOffer={onRespondOffer}
          isSubmitting={isSubmitting}
          isIndo={isIndo}
        />

        {/* Need More Info Alert Box */}
        <ReturnNeedMoreInfoCard
          dispute={dispute}
          role={role}
          onSubmitInfo={onSubmitInfo}
          isIndo={isIndo}
        />

        {/* Physical Return Shipping Card */}
        <ReturnShippingCard
          dispute={dispute}
          role={role}
          onInputShipping={onInputShipping}
          isIndo={isIndo}
        />

        {/* Concise Metrics */}
        <div className="tp-dispute-metrics">
          <div className="tp-dispute-metric">
            <span className="tp-dispute-metric__label">
              {isIndo ? "Alasan Komplain" : "Complaint Reason"}
            </span>
            <strong className="tp-dispute-metric__val">{dispute.returnReason || "-"}</strong>
          </div>

          <div className="tp-dispute-metric">
            <span className="tp-dispute-metric__label">
              {isIndo ? "Solusi Pengembalian" : "Requested Solution"}
            </span>
            <strong className="tp-dispute-metric__val">
              {getReturnSolutionLabel(dispute.returnSolutionType, isIndo)}
            </strong>
          </div>

          <div className="tp-dispute-metric">
            <span className="tp-dispute-metric__label">
              {approvedRefundAmount > 0
                ? isIndo
                  ? "Refund Disetujui"
                  : "Approved Refund"
                : isIndo
                ? "Nominal Diajukan"
                : "Requested Amount"}
            </span>
            <strong className="tp-dispute-metric__val" style={{ color: "var(--rdp-orange)" }}>
              Rp {(approvedRefundAmount > 0 ? approvedRefundAmount : requestedAmount).toLocaleString("id-ID")}
            </strong>
          </div>

          <div className="tp-dispute-metric">
            <span className="tp-dispute-metric__label">
              {isIndo ? "Rekening Tujuan Refund" : "Refund Destination"}
            </span>
            <strong className="tp-dispute-metric__val">{dispute.returnBankDetails || "-"}</strong>
          </div>
        </div>

        {/* Buyer Evidence Preview */}
        {dispute.returnBuyerEvidence && (
          <ReturnEvidenceGallery
            evidence={dispute.returnBuyerEvidence}
            label={isIndo ? "Bukti Unboxing Pembeli" : "Buyer Unboxing Proof"}
            onImageClick={(url) => setLightboxImg(url)}
            isIndo={isIndo}
          />
        )}

        {/* Seller Evidence Preview */}
        {dispute.returnSellerEvidence && (
          <ReturnEvidenceGallery
            evidence={dispute.returnSellerEvidence}
            label={isIndo ? "Bukti Packing / Sanggahan Penjual" : "Seller Packing / Dispute Proof"}
            onImageClick={(url) => setLightboxImg(url)}
            isIndo={isIndo}
          />
        )}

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

      {/* Lightbox Preview Modal */}
      {lightboxImg && (
        <EvidenceLightboxModal
          imageUrl={lightboxImg}
          onClose={() => setLightboxImg(null)}
        />
      )}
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
