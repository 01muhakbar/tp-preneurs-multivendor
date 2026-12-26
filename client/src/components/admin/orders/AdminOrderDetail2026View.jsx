import React, { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  Ban,
  Box,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock3,
  Copy,
  ExternalLink,
  FileText,
  MapPin,
  MessageCircle,
  Package,
  Printer,
  Scale,
  ShieldCheck,
  Truck,
  UserRound,
  WalletCards,
  AlertTriangle,
  RotateCcw,
  Sparkles,
  HelpCircle,
  X,
} from "lucide-react";
import { resolveAssetUrl } from "../../../lib/assetUrl.js";
import "../../../pages/seller/workspace/seller-suborder-detail-2026.css";
import "./admin-order-detail-2026.css";
import { decideAdminReturnDispute } from "../../../api/adminOrders.ts";
import { reconcileAdminPaymentAudit } from "../../../api/adminPaymentAudit.ts";
import { correctAdminShipmentException } from "../../../lib/adminApi.js";
import {
  ReturnDisputeCard,
  ReturnActionModalShell,
} from "../../Orders/ReturnDisputeSection.jsx";

const I18N = {
  id: {
    back: "Kembali ke Pesanan",
    title: "Rincian Pesanan",
    orderNo: "No. Pesanan",
    suborderNo: "No. Suborder",
    copy: "Salin",
    copied: "Berhasil disalin",
    customer: "Pelanggan",
    address: "Alamat Pengiriman",
    whatsapp: "WhatsApp",
    items: "Produk Pesanan",
    product: "Produk",
    variant: "Varian",
    qty: "Jumlah",
    price: "Harga",
    subtotal: "Subtotal",
    shipping: "Pengiriman & Ekspedisi",
    courier: "Kurir",
    service: "Layanan",
    shippingFee: "Total Ongkir",
    serviceFee: "Biaya Layanan",
    discount: "Diskon",
    totalWeight: "Berat Total Paket",
    autoCalculated: "Hitungan Otomatis",
    trackingNo: "Nomor Resi / Pelacakan",
    noTracking: "Belum ada resi",
    paymentSummary: "Ringkasan Pembayaran",
    method: "Metode Pembayaran",
    paymentStatus: "Status Bayar",
    totalPayment: "Total Pembayaran",
    notes: "Catatan Pesanan",
    buyerNote: "Catatan Pembeli",
    printLabel: "Invoice / Ringkasan",
    messageBuyer: "Hubungi Pembeli",
    openSellerStore: "Buka di Seller Toko",
    adminActions: "Kelola Status Pesanan",
    updateStatus: "Perbarui Status",
    updating: "Memperbarui...",
    statusUpdated: "Status pesanan berhasil diperbarui.",
    orderCancelled: "Pesanan Dibatalkan",
    orderCancelledDesc: "Pesanan dibatalkan atau waktu pembayaran telah kedaluwarsa.",
    orderUnpaid: "Menunggu Pembayaran",
    orderUnpaidDesc: "Menunggu konfirmasi pembayaran dari pembeli.",
    orderProcessing: "Pesanan Sedang Diproses",
    orderProcessingDesc: "Pembayaran telah diverifikasi, pesanan siap diproses.",
    orderShipped: "Pesanan Sedang Dikirim",
    orderShippedDesc: "Paket telah diserahkan ke pihak ekspedisi untuk pengiriman.",
    orderCompleted: "Pesanan Selesai",
    orderCompletedDesc: "Pesanan telah diterima oleh pembeli.",
    steps: {
      new: "Baru",
      paid: "Dibayar",
      packed: "Dikemas",
      inTransit: "Sedang Dikirim",
      outForDelivery: "Menuju Alamat",
      orderArrived: "Pesanan Tiba",
      pending: "Menunggu",
      done: "Selesai",
    },
    statusBadge: {
      paid: "Lunas",
      unpaid: "Belum Bayar",
      processing: "Diproses",
      shipped: "Dikirim",
      delivered: "Selesai",
      cancelled: "Dibatalkan",
      expired: "Kedaluwarsa",
    },
  },
  en: {
    back: "Back to Orders",
    title: "Order Details",
    orderNo: "Order No.",
    suborderNo: "Suborder No.",
    copy: "Copy",
    copied: "Copied",
    customer: "Customer",
    address: "Shipping Address",
    whatsapp: "WhatsApp",
    items: "Order Items",
    product: "Product",
    variant: "Variant",
    qty: "Qty",
    price: "Price",
    subtotal: "Subtotal",
    shipping: "Shipping & Courier",
    courier: "Courier",
    service: "Service",
    shippingFee: "Shipping Fee",
    serviceFee: "Service Fee",
    discount: "Discount",
    totalWeight: "Total Package Weight",
    autoCalculated: "Auto Calculated",
    trackingNo: "Tracking / Airway Bill No.",
    noTracking: "No tracking yet",
    paymentSummary: "Payment Summary",
    method: "Payment Method",
    paymentStatus: "Payment Status",
    totalPayment: "Total Payment",
    notes: "Order Notes",
    buyerNote: "Buyer Note",
    printLabel: "Invoice / Receipt",
    messageBuyer: "Message Buyer",
    openSellerStore: "Open in Store Workspace",
    adminActions: "Order Status Actions",
    updateStatus: "Update Status",
    updating: "Updating...",
    statusUpdated: "Order status updated successfully.",
    orderCancelled: "Order Cancelled",
    orderCancelledDesc: "Order was cancelled or payment expired.",
    orderUnpaid: "Waiting Payment",
    orderUnpaidDesc: "Awaiting payment confirmation from buyer.",
    orderProcessing: "Processing Order",
    orderProcessingDesc: "Payment verified, order ready to process.",
    orderShipped: "Order in Transit",
    orderShippedDesc: "Package has been dispatched to courier.",
    orderCompleted: "Order Completed",
    orderCompletedDesc: "Package delivered to customer successfully.",
    steps: {
      new: "New",
      paid: "Paid",
      packed: "Packed",
      inTransit: "In Transit",
      outForDelivery: "Out for Delivery",
      orderArrived: "Order Arrived",
      pending: "Pending",
      done: "Done",
    },
    statusBadge: {
      paid: "Paid",
      unpaid: "Unpaid",
      processing: "Processing",
      shipped: "Shipped",
      delivered: "Delivered",
      cancelled: "Cancelled",
      expired: "Expired",
    },
  },
};

const formatCompactOrderNumber = (invoiceNo, orderId, createdAt) => {
  const raw = String(invoiceNo || "").trim();
  if (/^TP-\d{6}-\w+/i.test(raw)) return raw;
  const d = createdAt ? new Date(createdAt) : null;
  const dateStr =
    d && !Number.isNaN(d.getTime())
      ? `${String(d.getFullYear()).slice(-2)}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`
      : "261111";
  const numPart = String(orderId || "").padStart(4, "0");
  return `TP-${dateStr}-${numPart}`;
};

const formatMoneyRp = (val) => {
  const num = Number(val || 0);
  return `Rp ${num.toLocaleString("id-ID")}`;
};

function StatusPill({ status }) {
  if (!status) return null;
  const tone = status.tone || "slate";
  return (
    <span className={`tpsodp2026-pill tpsodp2026-pill--${tone}`}>
      <span className="tpsodp2026-pill__dot" />
      {status.label || "-"}
    </span>
  );
}

function ProgressRail({ steps }) {
  if (!Array.isArray(steps) || !steps.length) return null;
  return (
    <section className="tpsodp2026-stepper" aria-label="Progress Stepper">
      <div className="tpsodp2026-stepper__track">
        {steps.map((step, idx) => {
          const Icon =
            step.code === "CANCELLED"
              ? Ban
              : step.code === "DELIVERED"
              ? CheckCircle2
              : step.code === "OUT_FOR_DELIVERY"
              ? MapPin
              : step.code === "IN_TRANSIT" || step.code === "SHIPPED"
              ? Truck
              : step.code === "PACKED"
              ? Package
              : step.code === "PAID"
              ? ShieldCheck
              : step.complete
              ? Check
              : Box;

          const isLast = idx === steps.length - 1;
          const statusClass = step.complete
            ? "is-complete"
            : step.active
            ? "is-active"
            : "is-pending";

          return (
            <div key={step.code} className={`tpsodp2026-step ${statusClass}`}>
              <div className="tpsodp2026-step__node">
                <span className="tpsodp2026-step__icon">
                  <Icon size={16} />
                </span>
                {!isLast && <div className="tpsodp2026-step__line" />}
              </div>
              <div className="tpsodp2026-step__content">
                <strong className="tpsodp2026-step__label">{step.label}</strong>
                <span className="tpsodp2026-step__date">{step.dateLabel}</span>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export default function AdminOrderDetail2026View({
  order,
  isIndo = false,
  onUpdateStatus,
  isUpdating = false,
  onPrint,
  onOpenAuditReport,
  onPrintShippingLabel,
  isLoadingShippingLabel = false,
  onRefreshOrder,
  noticeMessage = "",
}) {
  const t = isIndo ? I18N.id : I18N.en;
  const [copiedKey, setCopiedKey] = useState("");
  const [selectedStatus, setSelectedStatus] = useState("");
  const [showAdminDisputeModal, setShowAdminDisputeModal] = useState(false);
  const [adminDecisionType, setAdminDecisionType] = useState("REFUND_BUYER");
  const [adminDecisionGroup, setAdminDecisionGroup] = useState(null);
  const [adminDecisionNotes, setAdminDecisionNotes] = useState("");
  const [adminApprovedRefundAmount, setAdminApprovedRefundAmount] = useState("");
  const [adminInfoTarget, setAdminInfoTarget] = useState("BUYER");
  const [adminInfoNote, setAdminInfoNote] = useState("");
  const [isSubmittingDecision, setIsSubmittingDecision] = useState(false);
  const [adminDecisionError, setAdminDecisionError] = useState("");

  // Shipping Reconciliation states
  const [showShipReconcileModal, setShowShipReconcileModal] = useState(false);
  const [shipReconcileTargetStatus, setShipReconcileTargetStatus] = useState("DELIVERED");
  const [shipReconcileGroup, setShipReconcileGroup] = useState(null);
  const [shipReconcileReason, setShipReconcileReason] = useState("");
  const [isSubmittingShipReconcile, setIsSubmittingShipReconcile] = useState(false);
  const [shipReconcileError, setShipReconcileError] = useState("");
  const [shipReconcileSuccess, setShipReconcileSuccess] = useState("");
  const [isSyncingPaymentAudit, setIsSyncingPaymentAudit] = useState(false);
  const [paymentAuditNotice, setPaymentAuditNotice] = useState(null);

  const handleSyncPaymentAudit = async () => {
    if (!orderId) return;
    try {
      setIsSyncingPaymentAudit(true);
      setPaymentAuditNotice(null);
      await reconcileAdminPaymentAudit(orderId, {
        note: "Sinkronisasi Payment Audit dipicu langsung dari Rincian Pesanan Admin.",
      });
      setPaymentAuditNotice({
        type: "success",
        text: isIndo
          ? "Status Payment Audit berhasil disinkronkan."
          : "Payment Audit status synchronized.",
      });
      if (onRefreshOrder) {
        onRefreshOrder();
      } else {
        window.location.reload();
      }
    } catch (err) {
      setPaymentAuditNotice({
        type: "error",
        text:
          err?.response?.data?.message ||
          err?.message ||
          (isIndo ? "Gagal menyinkronkan Payment Audit." : "Failed to sync Payment Audit."),
      });
    } finally {
      setIsSyncingPaymentAudit(false);
    }
  };

  const handleOpenShipReconcileModal = (group, targetStatus) => {
    setShipReconcileGroup(group);
    setShipReconcileTargetStatus(targetStatus);
    const defaultReasonMap = {
      DELIVERED: isIndo
        ? "Konfirmasi paket telah diterima pembeli berdasarkan bukti pengiriman ekspedisi."
        : "Confirmed shipment delivered to buyer per courier/customer confirmation.",
      FAILED_DELIVERY: isIndo
        ? "Kurir mengalami kendala pengantaran dan membutuhkan koordinasi alamat ulang."
        : "Courier reported delivery failure requiring address verification.",
      RETURNED: isIndo
        ? "Paket resmi diretur oleh pihak ekspedisi kembali ke alamat toko penjual."
        : "Courier returned the package to the seller store.",
      SHIPPED: isIndo
        ? "Pengiriman ulang telah dijadwalkan dengan penjual dan pihak ekspedisi."
        : "Re-dispatch confirmed with seller and courier.",
      CANCELLED: isIndo
        ? "Pengiriman bermasalah ditutup dan dibatalkan untuk proses refund pembeli."
        : "Closed exception shipment as cancelled for buyer refund.",
    };
    setShipReconcileReason(defaultReasonMap[targetStatus] || "");
    setShipReconcileError("");
    setShowShipReconcileModal(true);
  };

  const handleShipReconcileSubmit = async () => {
    const targetSuborderId = shipReconcileGroup?.suborderId || suborderId;
    if (!orderId || !targetSuborderId) return;
    const trimmed = String(shipReconcileReason || "").trim();
    if (trimmed.length < 8) {
      setShipReconcileError(
        isIndo
          ? "Alasan rekonsiliasi minimal 8 karakter agar tercatat jelas di log audit."
          : "Reconciliation reason must be at least 8 characters."
      );
      return;
    }
    try {
      setIsSubmittingShipReconcile(true);
      setShipReconcileError("");
      await correctAdminShipmentException(orderId, targetSuborderId, {
        targetStatus: shipReconcileTargetStatus,
        reason: trimmed,
      });
      setShowShipReconcileModal(false);
      setShipReconcileSuccess(
        isIndo
          ? `Rekonsiliasi pengiriman (${shipReconcileTargetStatus}) berhasil diterapkan dan disinkronkan ke Penjual & Pembeli.`
          : `Shipping reconciliation (${shipReconcileTargetStatus}) applied and synced.`
      );
      if (onRefreshOrder) {
        onRefreshOrder();
      } else {
        window.location.reload();
      }
    } catch (err) {
      setShipReconcileError(
        err?.response?.data?.message ||
          err?.message ||
          (isIndo ? "Gagal menerapkan rekonsiliasi pengiriman." : "Failed to apply shipping reconciliation.")
      );
    } finally {
      setIsSubmittingShipReconcile(false);
    }
  };

  const handleOpenDisputeModal = (decision, group = null) => {
    const targetGroup = group || primaryGroup || null;
    setAdminDecisionType(decision);
    setAdminDecisionGroup(targetGroup);
    setAdminDecisionNotes("");
    setAdminApprovedRefundAmount(
      decision === "PARTIAL_REFUND" && targetGroup?.returnRequestedAmount
        ? String(targetGroup.returnRequestedAmount)
        : ""
    );
    setAdminInfoTarget("BUYER");
    setAdminInfoNote("");
    setAdminDecisionError("");
    setShowAdminDisputeModal(true);
  };

  const handleAdminDecisionSubmit = async () => {
    const targetSuborderId = adminDecisionGroup?.suborderId || suborderId;
    if (!targetSuborderId) return;

    if (adminDecisionType === "PARTIAL_REFUND") {
      const parsed = Number(adminApprovedRefundAmount);
      const maxTotal = Number(adminDecisionGroup?.totalAmount || order?.totalAmount || 0);
      if (!Number.isFinite(parsed) || parsed <= 0 || parsed > maxTotal) {
        setAdminDecisionError(
          isIndo
            ? `Nominal refund parsial harus valid (antara Rp 1 hingga Rp ${maxTotal.toLocaleString("id-ID")}).`
            : "Please enter a valid partial refund amount."
        );
        return;
      }
    }

    const noteToValidate =
      adminDecisionType === "NEED_MORE_INFO"
        ? adminInfoNote.trim() || adminDecisionNotes.trim()
        : adminDecisionNotes.trim();

    if (noteToValidate.length < 5) {
      setAdminDecisionError(
        isIndo
          ? "Catatan pertimbangan / instruksi mediasi wajib diisi minimal 5 karakter."
          : "Arbitration reasoning must be at least 5 characters."
      );
      return;
    }

    try {
      setIsSubmittingDecision(true);
      setAdminDecisionError("");
      await decideAdminReturnDispute(orderId, targetSuborderId, {
        decision: adminDecisionType,
        adminNotes: adminDecisionNotes.trim() || adminInfoNote.trim(),
        approvedRefundAmount:
          adminDecisionType === "PARTIAL_REFUND"
            ? Number(adminApprovedRefundAmount)
            : undefined,
        infoTarget: adminDecisionType === "NEED_MORE_INFO" ? adminInfoTarget : undefined,
        infoNote:
          adminDecisionType === "NEED_MORE_INFO"
            ? adminInfoNote.trim() || adminDecisionNotes.trim()
            : undefined,
      });
      setShowAdminDisputeModal(false);
      if (onRefreshOrder) {
        onRefreshOrder();
      } else {
        window.location.reload();
      }
    } catch (err) {
      setAdminDecisionError(
        err?.response?.data?.message || err?.message || "Gagal menyimpan keputusan mediasi admin."
      );
    } finally {
      setIsSubmittingDecision(false);
    }
  };

  const groups = Array.isArray(order?.groups) ? order.groups : [];
  const primaryGroup = groups[0] || null;
  const disputedGroups = useMemo(
    () => groups.filter((g) => g?.returnStatus && String(g.returnStatus).toUpperCase() !== "NONE"),
    [groups]
  );
  const activeDisputeGroup = useMemo(() => {
    return (
      disputedGroups.find((g) =>
        ["RETURN_DISPUTED", "RETURN_REQUESTED"].includes(String(g?.returnStatus || "").toUpperCase())
      ) ||
      disputedGroups[0] ||
      null
    );
  }, [disputedGroups]);

  const orderId = order?.id || order?.orderId || 0;
  const createdAt = order?.createdAt || order?.orderTime;
  const invoiceNo = order?.invoiceNo || order?.ref || "";
  const compactOrderNo = formatCompactOrderNumber(invoiceNo, orderId, createdAt);

  // Clean suborder code: never display raw STORE-IDEMP in subtitle!
  const cleanSuborderNo = useMemo(() => {
    const raw = String(primaryGroup?.suborderNumber || "").trim();
    if (!raw || raw.includes("STORE-IDEMP") || !raw.startsWith("TP-")) {
      return `${compactOrderNo}-S01`;
    }
    return raw;
  }, [primaryGroup?.suborderNumber, compactOrderNo]);

  const storeSlug = primaryGroup?.storeSlug || "";
  const suborderId = primaryGroup?.suborderId || null;
  const storeName = primaryGroup?.storeName || "";

  const rawStatus = String(order?.rawStatus || order?.status || "pending").toLowerCase();
  const paymentStatus = String(order?.paymentStatus || "UNPAID").toUpperCase();

  useEffect(() => {
    setSelectedStatus(rawStatus);
  }, [rawStatus]);

  const handleCopy = async (val, key) => {
    if (!val || typeof navigator === "undefined") return;
    try {
      await navigator.clipboard.writeText(String(val));
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(""), 2000);
    } catch {
      // ignore
    }
  };

  const formatDateFull = (iso) => {
    if (!iso) return "—";
    try {
      const d = new Date(iso);
      return d.toLocaleDateString(isIndo ? "id-ID" : "en-US", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return String(iso);
    }
  };

  const formatDateShort = (iso) => {
    if (!iso) return "";
    try {
      const d = new Date(iso);
      return d.toLocaleDateString(isIndo ? "id-ID" : "en-US", {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return "";
    }
  };

  // Customer info & WhatsApp
  const customerName = order?.customerName || order?.customer?.name || "Customer";
  const customerPhone = order?.customerPhone || order?.customer?.phone || "";
  const customerEmail = order?.customerEmail || order?.customer?.email || "";
  const rawCustomerAddress =
    order?.customerAddress ||
    order?.shippingAddress ||
    order?.customer?.address ||
    "";
  const customerAddress = useMemo(() => {
    const cleaned = String(rawCustomerAddress || "")
      .split(",")
      .map((part) => part.replace(/\s*[-–—]\s*$/, "").trim())
      .filter((part) => part && part !== "-")
      .join(", ");
    return cleaned || "—";
  }, [rawCustomerAddress]);

  const avatarInitials = useMemo(() => {
    const parts = customerName.trim().split(/\s+/);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return (parts[0]?.slice(0, 2) || "CL").toUpperCase();
  }, [customerName]);

  const whatsAppLink = useMemo(() => {
    const raw = String(customerPhone).replace(/\D/g, "");
    if (!raw) return null;
    let clean = raw;
    if (clean.startsWith("0")) clean = "62" + clean.slice(1);
    if (!clean.startsWith("62")) clean = "62" + clean;
    const msg = encodeURIComponent(
      isIndo
        ? `Halo ${customerName}, kami dari Admin TP Preneurs terkait pesanan #${compactOrderNo}.`
        : `Hello ${customerName}, contacting you from TP Preneurs Admin regarding order #${compactOrderNo}.`
    );
    return `https://wa.me/${clean}?text=${msg}`;
  }, [customerPhone, customerName, compactOrderNo, isIndo]);

  // Stepper calculations
  const isCancelled =
    rawStatus.includes("cancel") ||
    paymentStatus === "CANCELLED" ||
    paymentStatus === "EXPIRED";
  const isPaid = paymentStatus === "PAID" || paymentStatus === "SETTLED";
  const isPacked = ["processing", "packed", "shipped", "delivered"].includes(rawStatus);
  const isShipped = ["shipped", "delivered"].includes(rawStatus);
  const isDelivered = rawStatus === "delivered" || rawStatus === "complete";
  const isNonPhysicalOrder = Boolean(order?.isNonPhysicalOrder);
  const isCodOrder = ["COD", "CASH"].includes(
    String(order?.paymentMethod || order?.method || "").toUpperCase()
  );
  const canShowShippingLabel = !isNonPhysicalOrder && !isCancelled && (isPaid || isCodOrder);

  const timelineSteps = isCancelled
    ? [
        {
          code: "NEW",
          label: t.steps.new,
          dateLabel: formatDateShort(createdAt),
          complete: true,
          active: false,
        },
        {
          code: "CANCELLED",
          label: t.statusBadge.cancelled,
          dateLabel: formatDateShort(order?.updatedAt) || t.statusBadge.cancelled,
          complete: false,
          active: true,
        },
      ]
    : [
        {
          code: "NEW",
          label: t.steps.new,
          dateLabel: formatDateShort(createdAt),
          complete: true,
          active: false,
        },
        {
          code: "PAID",
          label: t.steps.paid,
          dateLabel: isPaid ? t.steps.done : t.steps.pending,
          complete: isPaid,
          active: !isPaid && !isCancelled,
        },
        {
          code: "PACKED",
          label: t.steps.packed,
          dateLabel: isPacked ? t.steps.done : t.steps.pending,
          complete: isPacked,
          active: isPaid && !isPacked && !isCancelled,
        },
        {
          code: "IN_TRANSIT",
          label: t.steps.inTransit,
          dateLabel: isShipped ? (isIndo ? "Dikirim" : "Dispatched") : t.steps.pending,
          complete: isShipped,
          active: isPacked && !isShipped && !isCancelled,
        },
        {
          code: "OUT_FOR_DELIVERY",
          label: t.steps.outForDelivery,
          dateLabel: isShipped ? (isIndo ? "Dalam Rute" : "In Route") : t.steps.pending,
          complete: isDelivered,
          active: isShipped && !isDelivered && !isCancelled,
        },
        {
          code: "DELIVERED",
          label: t.steps.orderArrived,
          dateLabel: isDelivered ? t.steps.done : t.steps.pending,
          complete: isDelivered,
          active: false,
        },
      ];

  // Contextual Guidance Banner (prioritizes active Return/Dispute over completed status)
  const statusBanner = useMemo(() => {
    const activeReturnStatus = String(activeDisputeGroup?.returnStatus || "").toUpperCase();
    if (activeReturnStatus === "RETURN_DISPUTED") {
      return {
        bucket: "shipping",
        tone: "blue",
        badge: isIndo ? "Mediasi Admin" : "Admin Mediation",
        title: isIndo ? "Sengketa Retur Menunggu Putusan Admin" : "Dispute Awaiting Admin Decision",
        desc: isIndo
          ? "Penjual mengajukan sanggahan terhadap pengajuan pembeli. Tinjau bukti kedua pihak di Panel Mediasi di bawah."
          : "Store disputed the return request. Review both sides in the Mediation Panel below.",
        Icon: Scale,
      };
    }
    if (activeReturnStatus === "RETURN_REQUESTED") {
      return {
        bucket: "to_pack",
        tone: "orange",
        badge: isIndo ? "Retur Diajukan" : "Return Requested",
        title: isIndo ? "Pengajuan Pengembalian Barang & Dana Aktif" : "Active Return & Refund Request",
        desc: isIndo
          ? "Menunggu tanggapan penjual (maks. 3 hari). Admin dapat mengintervensi langsung melalui panel di bawah."
          : "Awaiting seller response (up to 3 days). Admin may intervene from the panel below.",
        Icon: RotateCcw,
      };
    }
    if (activeReturnStatus === "REFUNDED") {
      return {
        bucket: "completed",
        tone: "green",
        badge: isIndo ? "Refund Selesai" : "Refunded",
        title: isIndo ? "Pengembalian Dana Disetujui Admin" : "Refund Approved by Admin",
        desc: isIndo
          ? "Keputusan mediasi telah final dan dana disetujui kembali ke rekening tujuan pembeli."
          : "Arbitration finalized and refund approved for buyer.",
        Icon: CheckCircle2,
      };
    }
    if (activeReturnStatus === "RETURN_APPROVED") {
      return {
        bucket: "completed",
        tone: "green",
        badge: isIndo ? "Disetujui Toko" : "Store Approved",
        title: isIndo ? "Pengembalian Disetujui Toko" : "Return Approved by Store",
        desc: isIndo
          ? "Penjual menyetujui pengajuan pengembalian barang & dana dari pembeli."
          : "Seller approved buyer's return & refund request.",
        Icon: CheckCircle2,
      };
    }
    if (activeReturnStatus === "RETURN_REJECTED") {
      return {
        bucket: "cancelled",
        tone: "red",
        badge: isIndo ? "Retur Ditolak" : "Return Rejected",
        title: isIndo ? "Komplain Retur Ditolak • Dana Dilepas ke Toko" : "Return Rejected • Released to Store",
        desc: isIndo
          ? "Berdasarkan keputusan mediasi Admin, klaim ditolak dan dana transaksi dilepaskan ke toko."
          : "Per Admin mediation decision, return claim was rejected and funds released to store.",
        Icon: AlertTriangle,
      };
    }
    if (isCancelled) {
      return {
        bucket: "cancelled",
        tone: "red",
        badge: t.statusBadge.cancelled,
        title: t.orderCancelled,
        desc: t.orderCancelledDesc,
        Icon: Ban,
      };
    }
    if (!isPaid) {
      return {
        bucket: "unpaid",
        tone: "amber",
        badge: t.statusBadge.unpaid,
        title: t.orderUnpaid,
        desc: t.orderUnpaidDesc,
        Icon: AlertTriangle,
      };
    }
    if (isDelivered) {
      return {
        bucket: "completed",
        tone: "green",
        badge: t.statusBadge.delivered,
        title: t.orderCompleted,
        desc: t.orderCompletedDesc,
        Icon: CheckCircle2,
      };
    }
    if (isShipped) {
      return {
        bucket: "shipping",
        tone: "blue",
        badge: t.statusBadge.shipped,
        title: t.orderShipped,
        desc: t.orderShippedDesc,
        Icon: Truck,
      };
    }
    return {
      bucket: "to_pack",
      tone: "orange",
      badge: t.statusBadge.processing,
      title: t.orderProcessing,
      desc: t.orderProcessingDesc,
      Icon: Package,
    };
  }, [activeDisputeGroup, isCancelled, isPaid, isDelivered, isShipped, isIndo, t]);

  // Order items (supports both single-store and multi-store orders)
  const items = useMemo(() => {
    if (Array.isArray(order?.items) && order.items.length > 0) {
      return order.items;
    }
    if (groups.length > 0) {
      return groups.flatMap((g) =>
        (Array.isArray(g?.items) ? g.items : []).map((it) => ({
          ...it,
          storeName: g.storeName || it.storeName || null,
        }))
      );
    }
    return [];
  }, [groups, order]);

  // Financial totals
  const subtotal = Number(order?.subtotal || primaryGroup?.subtotalAmount || 0);
  const shippingFee = Number(order?.shipping || primaryGroup?.shippingAmount || 0);
  const serviceFee = Number(
    order?.serviceFeeAmount ?? order?.tax ?? primaryGroup?.serviceFeeAmount ?? 0
  );
  const discount = Number(order?.discount || 0);
  const totalAmount = Number(order?.totalAmount || primaryGroup?.totalAmount || 0);

  const paymentMethodLabel = useMemo(() => {
    const resolved =
      order?.paymentMethodLabel ||
      order?.methodLabel ||
      order?.collection?.paymentMethodLabel ||
      primaryGroup?.paymentMethodLabel ||
      "";
    if (resolved) return resolved;
    const raw = String(order?.paymentMethod || order?.method || "").trim().toLowerCase();
    if (raw === "ipaymu") return "iPaymu";
    if (raw === "platform_direct" || raw === "direct_pay") return "Platform Direct Pay";
    if (raw === "duitku") return "Duitku POP";
    if (raw === "qris") return "Static QRIS";
    if (raw === "cod" || raw === "cash") return "COD";
    return raw ? raw.toUpperCase() : "-";
  }, [order, primaryGroup]);

  const collectionRailDisplay = useMemo(() => {
    const explicit = order?.collectionRail || order?.collection?.collectionRail || "";
    if (explicit) return explicit;
    const provider = String(order?.collection?.provider || "").toUpperCase();
    if (provider) return provider;
    const raw = String(order?.paymentMethod || order?.method || "").toUpperCase();
    if (raw.includes("IPAYMU")) return "IPAYMU";
    if (raw.includes("PLATFORM_DIRECT") || raw.includes("DIRECT")) return "PLATFORM_DIRECT";
    if (raw.includes("DUITKU")) return "DUITKU_POP";
    if (raw.includes("QRIS")) return "STATIC_QRIS";
    return raw || "-";
  }, [order]);

  // Courier & Shipping details
  const courierName =
    order?.shippingDetails?.courier ||
    order?.shippingDetails?.courierCode ||
    primaryGroup?.courierName ||
    primaryGroup?.courierCode ||
    (order?.shipments?.[0]?.courierCode) ||
    (typeof order?.shipping === "object" ? order?.shipping?.courier : null) ||
    (isIndo ? "Belum ditentukan" : "Pending assignment");

  const courierService =
    order?.shippingDetails?.service ||
    order?.shippingDetails?.courierService ||
    primaryGroup?.courierService ||
    (order?.shipments?.[0]?.courierService) ||
    (typeof order?.shipping === "object" ? order?.shipping?.service : null) ||
    "-";

  const trackingNumber =
    order?.shippingDetails?.trackingNumber ||
    order?.shippingDetails?.trackingNo ||
    primaryGroup?.trackingNumber ||
    primaryGroup?.trackingNo ||
    (order?.shipments?.[0]?.trackingNumber) ||
    (typeof order?.shipping === "object" ? order?.shipping?.trackingNumber : "") ||
    "";

  const totalPackageWeight = useMemo(() => {
    const fromShipment = Number(
      order?.shippingDetails?.totalWeight ||
      primaryGroup?.packageWeight ||
      primaryGroup?.totalWeight ||
      order?.packageWeight ||
      0
    );
    if (fromShipment > 0) {
      return fromShipment % 1 === 0 ? String(fromShipment) : fromShipment.toFixed(2).replace(/\.?0+$/, "");
    }
    const calc = items.reduce((sum, it) => {
      if (it.isDigital || it.isService) return sum;
      const w = Number(it.weight || it.weightKg || it.product?.weight || 0);
      const q = Number(it.qty || it.quantity || 1);
      return sum + (w > 0 ? w * q : 0);
    }, 0);
    return calc > 0 ? (calc % 1 === 0 ? String(calc) : calc.toFixed(2).replace(/\.?0+$/, "")) : null;
  }, [order, primaryGroup, items]);

  // Payment status pill
  const paymentStatusPill = useMemo(() => {
    if (paymentStatus === "EXPIRED") return { label: t.statusBadge.expired, tone: "red" };
    if (paymentStatus === "PAID" || paymentStatus === "SETTLED") return { label: t.statusBadge.paid, tone: "green" };
    if (paymentStatus === "CANCELLED") return { label: t.statusBadge.cancelled, tone: "red" };
    return { label: t.statusBadge.unpaid, tone: "amber" };
  }, [paymentStatus, t]);

  return (
    <div className="admin-order-detail-root">
      <div className="tpsodp2026-page">
        {/* Top Header / Breadcrumb & Action Buttons */}
        <div className="tpsodp2026-topbar">
          <Link to="/admin/orders" className="tpsodp2026-btn-back">
            <ArrowLeft size={16} />
            <span>{t.back}</span>
          </Link>

          <div className="tpsodp2026-topbar__actions">
            {onPrint && (
              <button
                type="button"
                className="tpsodp2026-btn-outline"
                onClick={onPrint}
                title={t.printLabel}
              >
                <FileText size={15} />
                <span>{t.printLabel}</span>
              </button>
            )}

            {onOpenAuditReport && (
              <button
                type="button"
                className="tpsodp2026-btn-outline"
                onClick={onOpenAuditReport}
                title={isIndo ? "Laporan Audit & Rekonsiliasi (PDF Internal)" : "Audit & Reconciliation Report (Internal PDF)"}
              >
                <ShieldCheck size={15} />
                <span>{isIndo ? "Laporan Audit" : "Audit Report"}</span>
              </button>
            )}

            {onPrintShippingLabel && canShowShippingLabel && (
              <button
                type="button"
                className="tpsodp2026-btn-outline"
                onClick={() => onPrintShippingLabel(suborderId)}
                disabled={isLoadingShippingLabel}
                title={isIndo ? "Cetak Label Pengiriman Thermal 100×150 mm" : "Print 100×150 mm Thermal Shipping Label"}
              >
                <Printer size={15} />
                <span>
                  {isLoadingShippingLabel
                    ? isIndo
                      ? "Memuat Label..."
                      : "Loading Label..."
                    : isIndo
                      ? "Label (100×150)"
                      : "Shipping Label"}
                </span>
              </button>
            )}

            {!isCancelled && !isNonPhysicalOrder && (isPaid || Boolean(trackingNumber)) && (
              <a
                href={`/order/tracking/${encodeURIComponent(compactOrderNo || invoiceNo)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="tpsodp2026-btn-outline"
                title={isIndo ? "Lacak Pesanan Publik" : "Public Order Tracking"}
              >
                <Truck size={15} />
                <span>{isIndo ? "Lacak Pesanan" : "Track Order"}</span>
              </a>
            )}

            {whatsAppLink && (
              <a
                href={whatsAppLink}
                target="_blank"
                rel="noopener noreferrer"
                className="tpsodp2026-btn-outline"
                title={t.messageBuyer}
              >
                <MessageCircle size={15} />
                <span>{t.messageBuyer}</span>
              </a>
            )}

            {storeSlug && (suborderId || compactOrderNo) && (
              <a
                href={`/seller/stores/${storeSlug}/orders/${encodeURIComponent(compactOrderNo || suborderId)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="tpsodp2026-btn-primary"
                title={storeName ? `Toko: ${storeName}` : t.openSellerStore}
              >
                <span>{storeName ? `${t.openSellerStore}: ${storeName}` : t.openSellerStore}</span>
                <ExternalLink size={14} />
              </a>
            )}

            {storeSlug && (
              <a
                href={`/store/${encodeURIComponent(storeSlug)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="admin-storefront-pill"
                title={isIndo ? `Lihat Etalase Pembeli: ${storeName || storeSlug}` : `View Public Storefront: ${storeName || storeSlug}`}
              >
                <ExternalLink size={14} />
                <span>{isIndo ? "Etalase Toko" : "Storefront"}</span>
              </a>
            )}
          </div>
        </div>

        {noticeMessage ? (() => {
          const isNoticeObj = typeof noticeMessage === "object" && noticeMessage !== null;
          const noticeText = isNoticeObj ? noticeMessage.text : String(noticeMessage);
          const isErrorNotice = isNoticeObj && noticeMessage.type === "error";
          return (
            <div className={`tpsodp2026-notice ${isErrorNotice ? "tpsodp2026-notice--error" : "tpsodp2026-notice--success"}`}>
              {isErrorNotice ? <AlertTriangle size={16} /> : <Check size={16} />}
              <span>{noticeText}</span>
            </div>
          );
        })() : null}

        {/* Hero Header Card */}
        <header className="tpsodp2026-hero-card">
          <div className="tpsodp2026-hero-card__main">
            <div className="tpsodp2026-hero-card__meta-row">
              <span className="tpsodp2026-eyebrow">{t.title}</span>
              {orderId ? (
                <span
                  className="tpsodp2026-order-id-badge"
                  title={copiedKey === "orderId" ? t.copied : `Order #${orderId}`}
                  onClick={() => handleCopy(String(orderId), "orderId")}
                >
                  {copiedKey === "orderId" ? `✓ #${orderId}` : `#${orderId}`}
                </span>
              ) : null}
              <div className="tpsodp2026-hero-card__chips">
                <StatusPill status={paymentStatusPill} />
                {isCancelled ? (
                  <StatusPill status={{ label: t.statusBadge.cancelled, tone: "red" }} />
                ) : isDelivered ? (
                  <StatusPill status={{ label: t.statusBadge.delivered, tone: "green" }} />
                ) : isShipped ? (
                  <StatusPill status={{ label: t.statusBadge.shipped, tone: "blue" }} />
                ) : rawStatus === "processing" ? (
                  <StatusPill status={{ label: t.statusBadge.processing, tone: "orange" }} />
                ) : null}
              </div>
            </div>

            <div className="tpsodp2026-hero-card__title-row">
              <h1>{compactOrderNo}</h1>
              <button
                type="button"
                className="tpsodp2026-btn-icon-copy"
                onClick={() => handleCopy(compactOrderNo, "orderNo")}
                title={copiedKey === "orderNo" ? t.copied : t.copy}
                aria-label={t.copy}
              >
                {copiedKey === "orderNo" ? <Check size={16} style={{ color: "#10b981" }} /> : <Copy size={16} />}
              </button>
            </div>

            <div className="tpsodp2026-hero-card__sub-row">
              <span className="tpsodp2026-time-stamp">
                <CalendarDays size={14} />
                {formatDateFull(createdAt)}
              </span>
              <span className="tpsodp2026-divider">•</span>
              <span className="tpsodp2026-suborder-no">
                {cleanSuborderNo}
                <button
                  type="button"
                  className="tpsodp2026-btn-mini-copy"
                  onClick={() => handleCopy(cleanSuborderNo, "suborderNo")}
                  title={copiedKey === "suborderNo" ? t.copied : t.copy}
                >
                  {copiedKey === "suborderNo" ? <Check size={12} style={{ color: "#10b981" }} /> : <Copy size={12} />}
                </button>
              </span>
            </div>
          </div>
        </header>

        {/* 6-Step Visual Progress Rail */}
        <ProgressRail steps={timelineSteps} />

        {/* Prominent Next Step Guidance Card */}
        {statusBanner && (
          <section className={`tpsodp2026-next-step-card tpsodp2026-next-step-card--${statusBanner.bucket}`}>
            <div className="tpsodp2026-next-step-card__icon-wrap">
              <statusBanner.Icon size={22} className={`tpsodp2026-icon-${statusBanner.tone === "green" ? "success" : statusBanner.tone === "orange" ? "accent" : statusBanner.tone === "blue" ? "primary" : "muted"}`} />
            </div>
            <div className="tpsodp2026-next-step-card__content">
              <div className="tpsodp2026-next-step-card__title-row">
                <h3>{statusBanner.title}</h3>
                <span className={`tpsodp2026-pill tpsodp2026-pill--${statusBanner.tone}`}>
                  <span className="tpsodp2026-pill__dot" />
                  {statusBanner.badge}
                </span>
              </div>
              <p className="tpsodp2026-next-step-card__desc">{statusBanner.desc}</p>
            </div>
          </section>
        )}

        {/* Synchronized Admin Dispute Mediation Cards (supports single & multi-store orders) */}
        {disputedGroups.map((group, idx) => {
          const statusUpper = String(group.returnStatus || "").toUpperCase();
          const canArbitrate = [
            "RETURN_DISPUTED",
            "RETURN_REQUESTED",
            "SELLER_OFFERED_PARTIAL",
            "WAITING_RETURN_SHIPPING",
            "RETURN_IN_TRANSIT",
            "NEED_MORE_INFO",
          ].includes(statusUpper);
          return (
            <div key={group.suborderId || group.suborderNumber || idx} style={{ marginBottom: "18px" }}>
              <ReturnDisputeCard
                dispute={group}
                role="admin"
                isIndo={isIndo}
                storeLabel={group.storeName || ""}
                suborderNumber={group.suborderNumber || ""}
                actions={
                  canArbitrate ? (
                    <>
                      <button
                        type="button"
                        className="tp-dispute-btn tp-dispute-btn--green"
                        onClick={() => handleOpenDisputeModal("REFUND_BUYER", group)}
                        title={isIndo ? "Kembalikan dana 100% ke pembeli" : "Full refund to buyer"}
                      >
                        <Check size={15} />
                        <span>
                          {isIndo ? "Setujui Refund Penuh" : "Approve Full Refund"}
                        </span>
                      </button>

                      <button
                        type="button"
                        className="tp-dispute-btn tp-dispute-btn--orange"
                        onClick={() => handleOpenDisputeModal("PARTIAL_REFUND", group)}
                        title={isIndo ? "Bagi dana refund sebagian ke pembeli dan sisa ke toko" : "Partial split refund"}
                      >
                        <RotateCcw size={15} />
                        <span>
                          {isIndo ? "Refund Sebagian (Split)" : "Split Refund"}
                        </span>
                      </button>

                      <button
                        type="button"
                        className="tp-dispute-btn tp-dispute-btn--danger-outline"
                        onClick={() => handleOpenDisputeModal("RELEASE_TO_SELLER", group)}
                        title={isIndo ? "Tolak retur dan cairkan dana ke toko" : "Reject claim and release to seller"}
                      >
                        <X size={15} />
                        <span>
                          {isIndo ? "Tolak & Lepas ke Toko" : "Reject & Release to Store"}
                        </span>
                      </button>

                      <button
                        type="button"
                        className="tp-dispute-btn tp-dispute-btn--navy-outline"
                        onClick={() => handleOpenDisputeModal("NEED_MORE_INFO", group)}
                        title={isIndo ? "Minta bukti atau penjelasan tambahan ke pembeli/toko" : "Request more evidence"}
                      >
                        <HelpCircle size={15} />
                        <span>
                          {isIndo ? "Minta Bukti Tambahan" : "Request More Info"}
                        </span>
                      </button>

                      {whatsAppLink && (
                        <a
                          href={whatsAppLink}
                          target="_blank"
                          rel="noreferrer"
                          className="tp-dispute-btn tp-dispute-btn--wa-outline"
                        >
                          <MessageCircle size={15} />
                          <span>{isIndo ? "Hubungi Pembeli" : "WhatsApp Buyer"}</span>
                        </a>
                      )}
                    </>
                  ) : null
                }
              />
            </div>
          );
        })}

        {/* 2-Column Responsive Dashboard Layout */}
        <main className="tpsodp2026-grid">
          {/* Left Column: Products, Shipping & Courier, Notes */}
          <div className="tpsodp2026-col-main">
            {/* Products Card */}
            <section className="tpsodp2026-card">
              <header className="tpsodp2026-card__header">
                <div className="tpsodp2026-card__header-title">
                  <Package size={18} className="tpsodp2026-icon-primary" />
                  <h2>{t.items}</h2>
                </div>
                <span className="tpsodp2026-badge-count">{items.length}</span>
              </header>

              <div className="tpsodp2026-items-list">
                {items.map((item, idx) => {
                  const img = resolveAssetUrl(
                    item.image || item.imageSnapshot || "/uploads/products/default.jpg"
                  );
                  const name = item.productName || item.name || item.product?.name || "Product";
                  const variant = item.variantLabel || item.variantKey || "Standard item";
                  const qty = Number(item.qty || item.quantity || 1);
                  const price = Number(item.price || item.priceSnapshot || 0);
                  const lineTotal = Number(item.lineTotal || item.totalPrice || price * qty);
                  const itemProductType = String(item.productTypeSnapshot || item.productType || "physical").trim().toLowerCase();
                  const isItemService = itemProductType === "service" || item.isService;
                  const isItemDigital = itemProductType === "digital" || item.isDigital;

                  const itemWeight = Number(item.weight || item.weightKg || item.product?.weight || 0);
                  const formattedItemWeight =
                    itemWeight > 0
                      ? `${itemWeight % 1 === 0 ? itemWeight : itemWeight.toFixed(2).replace(/\.?0+$/, "")} kg / unit`
                      : null;

                  return (
                    <article key={item.id || idx} className="tpsodp2026-item-row">
                      <div className="tpsodp2026-item-row__media">
                        <img
                          src={img}
                          alt={name}
                          onError={(e) => {
                            e.currentTarget.src =
                              "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='56' height='56' viewBox='0 0 24 24' fill='none' stroke='%2394a3b8' stroke-width='1.5'><rect width='20' height='20' x='2' y='2' rx='5'/><circle cx='8.5' cy='8.5' r='1.5'/><polyline points='21 15 16 10 5 21'/></svg>";
                          }}
                        />
                      </div>
                      <div className="tpsodp2026-item-row__info">
                        <h3 className="tpsodp2026-item-row__name">
                          {name}
                          {groups.length > 1 && item.storeName ? (
                            <span style={{ marginLeft: "8px", fontSize: "0.72rem", fontWeight: 600, color: "#38bdf8" }}>
                              • {item.storeName}
                            </span>
                          ) : null}
                        </h3>
                        <div className="tpsodp2026-item-row__submeta">
                          <span className="tpsodp2026-item-row__variant">{variant}</span>
                          {isItemService ? (
                            <span className="tpsodp2026-item-row__weight" style={{ color: "#ea580c", fontWeight: "700" }}>
                              {isIndo ? "Layanan Jasa (Non-Fisik)" : "Service Item (No Shipping)"}
                            </span>
                          ) : isItemDigital ? (
                            <span className="tpsodp2026-item-row__weight" style={{ color: "#9333ea", fontWeight: "700" }}>
                              {isIndo ? "Produk Digital (Non-Fisik)" : "Digital Product (No Shipping)"}
                            </span>
                          ) : formattedItemWeight ? (
                            <span className="tpsodp2026-item-row__weight">
                              <Scale size={11} />
                              {formattedItemWeight}
                            </span>
                          ) : null}
                        </div>
                        <div className="tpsodp2026-item-row__pricing">
                          <span className="tpsodp2026-item-row__qty">
                            {formatMoneyRp(price)} × {qty}
                          </span>
                        </div>
                      </div>
                      <div className="tpsodp2026-item-row__total">
                        <strong>{formatMoneyRp(lineTotal)}</strong>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>

            {/* Shipping & Courier Card (hidden for pure digital/service orders) */}
            {!isNonPhysicalOrder && (
            <section className="tpsodp2026-card">
              <header className="tpsodp2026-card__header">
                <div className="tpsodp2026-card__header-title">
                  <Truck size={18} className="tpsodp2026-icon-primary" />
                  <h2>{t.shipping}</h2>
                </div>
                {isCancelled && (
                  <StatusPill status={{ label: t.statusBadge.cancelled, tone: "red" }} />
                )}
              </header>

              <div className="tpsodp2026-shipping-grid">
                <div className="tpsodp2026-field">
                  <label className="tpsodp2026-field__label">{t.courier}</label>
                  <div className="tpsodp2026-field__value">{courierName}</div>
                </div>

                <div className="tpsodp2026-field">
                  <label className="tpsodp2026-field__label">{t.service}</label>
                  <div className="tpsodp2026-field__value">{courierService}</div>
                </div>

                <div className="tpsodp2026-field">
                  <label className="tpsodp2026-field__label">{t.shippingFee}</label>
                  <div className="tpsodp2026-field__value">{formatMoneyRp(shippingFee)}</div>
                </div>

                <div className="tpsodp2026-field">
                  <div className="tpsodp2026-field__label-row">
                    <label className="tpsodp2026-field__label">{t.totalWeight}</label>
                    {totalPackageWeight ? (
                      <span className="tpsodp2026-badge-synced">
                        <Sparkles size={11} />
                        {t.autoCalculated}
                      </span>
                    ) : null}
                  </div>
                  <div className="tpsodp2026-weight-display">
                    <Scale size={15} className="tpsodp2026-icon-weight" />
                    <strong className="tpsodp2026-weight-val">
                      {totalPackageWeight ? `${totalPackageWeight} kg` : "—"}
                    </strong>
                  </div>
                </div>

                <div className="tpsodp2026-field tpsodp2026-field--full">
                  <label className="tpsodp2026-field__label">{t.trackingNo}</label>
                  <div className="tpsodp2026-tracking-display">
                    <span>
                      {trackingNumber ||
                        (order?.isNonPhysicalOrder || primaryGroup?.isNonPhysicalSuborder
                          ? (isIndo ? "⚡ Bebas Resi Fisik (Digital / Layanan)" : "⚡ No physical tracking required (Digital / Service)")
                          : t.noTracking)}
                    </span>
                    {trackingNumber ? (
                      <button
                        type="button"
                        className="tpsodp2026-btn-mini-copy"
                        onClick={() => handleCopy(trackingNumber, "tracking")}
                        title={copiedKey === "tracking" ? t.copied : t.copy}
                      >
                        {copiedKey === "tracking" ? (
                          <Check size={13} style={{ color: "#10b981" }} />
                        ) : (
                          <Copy size={13} />
                        )}
                      </button>
                    ) : null}
                  </div>
                </div>
              </div>
            </section>
            )}

            {/* Shipping Reconciliation & Tracking Timeline Card */}
            {groups.length > 0 && (
              <section className="tpsodp2026-card" style={{ borderLeft: "4px solid #034c85" }}>
                <header className="tpsodp2026-card__header" style={{ justifyContent: "space-between", flexWrap: "wrap", gap: "10px" }}>
                  <div className="tpsodp2026-card__header-title">
                    <ShieldCheck size={18} style={{ color: "#fe6f05" }} />
                    <h2>
                      {isIndo
                        ? "Rekonsiliasi Pengiriman & Riwayat Pelacakan"
                        : "Shipping Reconciliation & Tracking History"}
                    </h2>
                  </div>
                  <Link
                    to="/admin/online-store/shipping-reconciliation"
                    style={{
                      fontSize: "0.78rem",
                      fontWeight: 600,
                      color: "#38bdf8",
                      textDecoration: "none",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "4px",
                    }}
                  >
                    <span>{isIndo ? "Buka Antrean Rekonsiliasi" : "Open Queue"}</span>
                    <ExternalLink size={12} />
                  </Link>
                </header>

                {shipReconcileSuccess && (
                  <div
                    style={{
                      margin: "0 0 14px",
                      padding: "10px 14px",
                      borderRadius: "8px",
                      backgroundColor: "rgba(22, 163, 74, 0.14)",
                      border: "1px solid rgba(34, 197, 94, 0.35)",
                      color: "#86efac",
                      fontSize: "0.84rem",
                      display: "flex",
                      alignItems: "center",
                      gap: "8px",
                    }}
                  >
                    <CheckCircle2 size={16} />
                    <span>{shipReconcileSuccess}</span>
                  </div>
                )}

                <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                  {groups.map((grp, grpIdx) => {
                    const shipStatus = String(grp.shippingStatus || grp.fulfillmentStatus || "WAITING_PAYMENT").toUpperCase();
                    const isException = ["FAILED_DELIVERY", "RETURNED"].includes(shipStatus);
                    const hasMismatch = grp.compatibilityMatchesStorage === false;
                    const hasDataGap =
                      !grp.isNonPhysicalSuborder &&
                      (grp.missingTrackingTimeline || grp.incompleteTrackingData);
                    const events = Array.isArray(grp.trackingEvents) ? grp.trackingEvents : [];
                    const subIsPaid = String(grp.paymentStatus || paymentStatus).toUpperCase() === "PAID";
                    const canReconcileDelivered = subIsPaid && ["FAILED_DELIVERY", "SHIPPED", "IN_TRANSIT", "OUT_FOR_DELIVERY"].includes(shipStatus);
                    const canFlagFailed = subIsPaid && ["SHIPPED", "IN_TRANSIT", "OUT_FOR_DELIVERY"].includes(shipStatus);
                    const canReDispatch = subIsPaid && ["FAILED_DELIVERY", "RETURNED"].includes(shipStatus);
                    const canMarkReturned = subIsPaid && ["FAILED_DELIVERY", "SHIPPED", "IN_TRANSIT", "OUT_FOR_DELIVERY"].includes(shipStatus);
                    const canCancelException = subIsPaid && ["FAILED_DELIVERY", "RETURNED"].includes(shipStatus);

                    const statusBadgeColors = {
                      DELIVERED: { bg: "rgba(34,197,94,0.16)", border: "rgba(34,197,94,0.35)", text: "#86efac", label: isIndo ? "Pesanan Tiba" : "Delivered" },
                      FAILED_DELIVERY: { bg: "rgba(254,111,5,0.16)", border: "rgba(254,111,5,0.45)", text: "#fdba74", label: isIndo ? "Kendala / Gagal Antar" : "Failed Delivery" },
                      RETURNED: { bg: "rgba(239,68,68,0.16)", border: "rgba(239,68,68,0.4)", text: "#fca5a5", label: isIndo ? "Retur ke Penjual" : "Returned" },
                      CANCELLED: { bg: "rgba(100,116,139,0.2)", border: "rgba(100,116,139,0.4)", text: "#cbd5e1", label: isIndo ? "Dibatalkan" : "Cancelled" },
                      SHIPPED: { bg: "rgba(56,189,248,0.15)", border: "rgba(56,189,248,0.35)", text: "#7dd3fc", label: isIndo ? "Sedang Dikirim" : "In Transit" },
                    };
                    const badgeStyle = statusBadgeColors[shipStatus] || {
                      bg: "rgba(148,163,184,0.15)",
                      border: "rgba(148,163,184,0.3)",
                      text: "#cbd5e1",
                      label: shipStatus,
                    };

                    return (
                      <div
                        key={grp.suborderId || grpIdx}
                        className={`admin-reconcile-subcard ${isException ? "is-exception" : ""}`}
                      >
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px", marginBottom: "10px" }}>
                          <div>
                            <strong className="admin-reconcile-store-title">
                              {grp.storeName || `Toko #${grp.storeId || grpIdx + 1}`}
                            </strong>
                            <span className="admin-reconcile-sub-text">
                              {grp.suborderNumber && !String(grp.suborderNumber).includes("STORE-IDEMP")
                                ? grp.suborderNumber
                                : `${compactOrderNo}-S0${grpIdx + 1}`}
                              {grp.courierCode || grp.trackingNumber
                                ? ` • ${[grp.courierCode, grp.courierService, grp.trackingNumber].filter(Boolean).join(" / ")}`
                                : ""}
                            </span>
                          </div>
                          <span
                            style={{
                              padding: "4px 10px",
                              borderRadius: "999px",
                              fontSize: "0.75rem",
                              fontWeight: 700,
                              backgroundColor: badgeStyle.bg,
                              border: `1px solid ${badgeStyle.border}`,
                              color: badgeStyle.text,
                            }}
                          >
                            {badgeStyle.label}
                          </span>
                        </div>

                        {(isException || hasMismatch || hasDataGap) && (
                          <div
                            style={{
                              padding: "10px 12px",
                              borderRadius: "8px",
                              backgroundColor: "rgba(254, 111, 5, 0.1)",
                              border: "1px solid rgba(254, 111, 5, 0.35)",
                              color: "#fdba74",
                              fontSize: "0.8rem",
                              marginBottom: "12px",
                              lineHeight: 1.45,
                            }}
                          >
                            <strong>
                              {isException
                                ? (isIndo ? "⚠ Membutuhkan Rekonsiliasi Pengiriman: " : "⚠ Shipping Reconciliation Required: ")
                                : hasMismatch
                                  ? (isIndo ? "⚠ Selisih Status Pengiriman Terdeteksi: " : "⚠ Shipment Status Mismatch: ")
                                  : (isIndo ? "⚠ Data Resi / Timeline Belum Lengkap: " : "⚠ Tracking Data Gap: ")}
                            </strong>
                            <span>
                              {isException
                                ? (isIndo
                                    ? "Status kurir tercatat gagal antar atau retur. Dana penjual ditahan sementara. Silakan pilih putusan rekonsiliasi yang sesuai setelah verifikasi penjual & pembeli."
                                    : "Courier flagged delivery failure or return. Escrow settlement is paused pending reconciliation.")
                                : hasMismatch
                                  ? (isIndo
                                      ? `Status shipment (${shipStatus}) berbeda dengan fulfillment tersimpan (${grp.fulfillmentStatus}).`
                                      : `Shipment (${shipStatus}) differs from stored fulfillment (${grp.fulfillmentStatus}).`)
                                  : (isIndo
                                      ? "Pengiriman fisik belum dilengkapi nomor resi atau riwayat timeline kurir."
                                      : "Physical shipment is missing tracking number or timeline.")}
                            </span>
                          </div>
                        )}

                        {/* Tracking Timeline */}
                        <div style={{ marginBottom: "12px" }}>
                          <div style={{ fontSize: "0.76rem", fontWeight: 700, color: "#94a3b8", textTransform: "uppercase", letterSpacing: "0.04em", marginBottom: "8px" }}>
                            {isIndo ? `Riwayat Pelacakan (${events.length})` : `Tracking Events (${events.length})`}
                          </div>
                          {events.length > 0 ? (
                            <div style={{ display: "flex", flexDirection: "column", gap: "8px", paddingLeft: "8px", borderLeft: "2px solid #1e3a5f" }}>
                              {events.slice(0, 6).map((ev, evIdx) => (
                                <div key={ev.id || evIdx} style={{ position: "relative", paddingLeft: "10px", fontSize: "0.8rem" }}>
                                  <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                                    <strong style={{ color: evIdx === 0 ? "#38bdf8" : "#e2e8f0" }}>
                                      {ev.eventLabel || ev.eventType || "Update"}
                                    </strong>
                                    {ev.source && (
                                      <span
                                        style={{
                                          fontSize: "0.68rem",
                                          padding: "1px 6px",
                                          borderRadius: "4px",
                                          backgroundColor: ev.source === "ADMIN" ? "rgba(254,111,5,0.2)" : "rgba(56,189,248,0.15)",
                                          color: ev.source === "ADMIN" ? "#fdba74" : "#7dd3fc",
                                          fontWeight: 700,
                                        }}
                                      >
                                        {ev.source}
                                      </span>
                                    )}
                                    <span style={{ color: "#64748b", fontSize: "0.74rem" }}>
                                      {formatDateFull(ev.occurredAt || ev.createdAt)}
                                    </span>
                                  </div>
                                  {ev.eventDescription && (
                                    <p style={{ margin: "2px 0 0", color: "#94a3b8", fontSize: "0.78rem", lineHeight: 1.4 }}>
                                      {ev.eventDescription}
                                    </p>
                                  )}
                                </div>
                              ))}
                            </div>
                          ) : (
                            <p style={{ margin: 0, fontSize: "0.78rem", color: "#64748b", fontStyle: "italic" }}>
                              {isIndo ? "Belum ada riwayat kejadian pengiriman tercatat." : "No tracking timeline events recorded yet."}
                            </p>
                          )}
                        </div>

                        {/* Admin Reconciliation Buttons */}
                        {!grp.isNonPhysicalSuborder &&
                          (canReconcileDelivered || canFlagFailed || canReDispatch || canMarkReturned || canCancelException) && (
                            <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", paddingTop: "10px", borderTop: "1px solid #1e293b" }}>
                              {canReconcileDelivered && (
                                <button
                                  type="button"
                                  className="tpsodp2026-btn-accent"
                                  style={{
                                    backgroundColor: "#16a34a",
                                    borderColor: "#16a34a",
                                    color: "#ffffff",
                                    padding: "6px 12px",
                                    fontSize: "0.78rem",
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "5px",
                                  }}
                                  onClick={() => handleOpenShipReconcileModal(grp, "DELIVERED")}
                                >
                                  <CheckCircle2 size={14} />
                                  <span>{isIndo ? "Reconcile: Sudah Diterima" : "Reconcile Delivered"}</span>
                                </button>
                              )}

                              {canReDispatch && (
                                <button
                                  type="button"
                                  className="tpsodp2026-btn-accent"
                                  style={{
                                    backgroundColor: "#034c85",
                                    borderColor: "#38bdf8",
                                    color: "#ffffff",
                                    padding: "6px 12px",
                                    fontSize: "0.78rem",
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "5px",
                                  }}
                                  onClick={() => handleOpenShipReconcileModal(grp, "SHIPPED")}
                                >
                                  <RotateCcw size={14} />
                                  <span>{isIndo ? "Reconcile: Kirim Ulang" : "Re-dispatch"}</span>
                                </button>
                              )}

                              {canFlagFailed && (
                                <button
                                  type="button"
                                  className="tpsodp2026-btn-outline"
                                  style={{
                                    borderColor: "#fe6f05",
                                    color: "#fe6f05",
                                    padding: "6px 12px",
                                    fontSize: "0.78rem",
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "5px",
                                  }}
                                  onClick={() => handleOpenShipReconcileModal(grp, "FAILED_DELIVERY")}
                                >
                                  <AlertTriangle size={14} />
                                  <span>{isIndo ? "Tandai Gagal Antar" : "Mark Failed Delivery"}</span>
                                </button>
                              )}

                              {canMarkReturned && (
                                <button
                                  type="button"
                                  className="tpsodp2026-btn-outline"
                                  style={{
                                    borderColor: "#f59e0b",
                                    color: "#fbbf24",
                                    padding: "6px 12px",
                                    fontSize: "0.78rem",
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "5px",
                                  }}
                                  onClick={() => handleOpenShipReconcileModal(grp, "RETURNED")}
                                >
                                  <RotateCcw size={14} />
                                  <span>{isIndo ? "Tandai Retur ke Toko" : "Mark Returned"}</span>
                                </button>
                              )}

                              {canCancelException && (
                                <button
                                  type="button"
                                  className="tpsodp2026-btn-outline"
                                  style={{
                                    borderColor: "#ef4444",
                                    color: "#f87171",
                                    padding: "6px 12px",
                                    fontSize: "0.78rem",
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "5px",
                                  }}
                                  onClick={() => handleOpenShipReconcileModal(grp, "CANCELLED")}
                                >
                                  <X size={14} />
                                  <span>{isIndo ? "Batalkan & Refund" : "Cancel & Refund"}</span>
                                </button>
                              )}
                            </div>
                          )}
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Notes Section (if customer note exists) */}
            {order?.notes || order?.customerNote ? (
              <section className="tpsodp2026-card">
                <header className="tpsodp2026-card__header">
                  <h2>{t.notes}</h2>
                </header>
                <div className="tpsodp2026-buyer-note-box">
                  <span className="tpsodp2026-note-tag">{t.buyerNote}</span>
                  <p>{order?.notes || order?.customerNote}</p>
                </div>
              </section>
            ) : null}
          </div>

          {/* Right Column: Customer, Payment Summary, Admin Actions */}
          <div className="tpsodp2026-col-side">
            {/* Customer Card */}
            <section className="tpsodp2026-card">
              <header className="tpsodp2026-card__header">
                <div className="tpsodp2026-card__header-title">
                  <UserRound size={18} className="tpsodp2026-icon-primary" />
                  <h2>{t.customer}</h2>
                </div>
              </header>

              <div className="tpsodp2026-customer-box">
                <div className="tpsodp2026-customer-box__avatar">
                  {avatarInitials}
                </div>
                <div className="tpsodp2026-customer-box__details">
                  <h3 className="tpsodp2026-customer-box__name">{customerName}</h3>
                  {customerEmail ? (
                    <span className="tpsodp2026-suborder-no">{customerEmail}</span>
                  ) : null}
                  <div className="tpsodp2026-customer-box__contact-row">
                    <span className="tpsodp2026-customer-box__phone">
                      {customerPhone || "—"}
                    </span>
                    {whatsAppLink && (
                      <a
                        href={whatsAppLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="tpsodp2026-badge-wa"
                      >
                        <MessageCircle size={13} />
                        <span>{t.whatsapp}</span>
                      </a>
                    )}
                  </div>
                </div>
              </div>

              <div className="tpsodp2026-address-box">
                <MapPin size={15} className="tpsodp2026-address-box__icon" />
                <p className="tpsodp2026-address-box__text">{customerAddress}</p>
              </div>
            </section>

            {/* Payment Summary */}
            <section className="tpsodp2026-card">
              <header className="tpsodp2026-card__header">
                <div className="tpsodp2026-card__header-title">
                  <WalletCards size={18} className="tpsodp2026-icon-primary" />
                  <h2>{t.paymentSummary}</h2>
                </div>
                <StatusPill status={paymentStatusPill} />
              </header>

              <div className="tpsodp2026-payment-info">
                <div className="tpsodp2026-info-row">
                  <span className="tpsodp2026-info-row__label">{t.method}</span>
                  <span className="tpsodp2026-info-row__value">{paymentMethodLabel}</span>
                </div>
              </div>

              <div className="tpsodp2026-totals-list">
                <div className="tpsodp2026-total-line">
                  <span>{t.subtotal} ({items.length} {isIndo ? "Item" : "Items"})</span>
                  <strong>{formatMoneyRp(subtotal)}</strong>
                </div>
                <div className="tpsodp2026-total-line">
                  <span>{t.shippingFee}</span>
                  <strong>{formatMoneyRp(shippingFee)}</strong>
                </div>
                <div className="tpsodp2026-total-line">
                  <span>{t.serviceFee}</span>
                  <strong>{formatMoneyRp(serviceFee)}</strong>
                </div>
                {discount > 0 && (
                  <div className="tpsodp2026-total-line tpsodp2026-total-line--discount">
                    <span>{t.discount}</span>
                    <strong>-{formatMoneyRp(discount)}</strong>
                  </div>
                )}
                <div className="tpsodp2026-total-line tpsodp2026-total-line--grand">
                  <strong>{t.totalPayment}</strong>
                  <strong className="tpsodp2026-grand-amount">
                    {formatMoneyRp(totalAmount)}
                  </strong>
                </div>
              </div>

              {/* Payment Audit Diagnostics Bridge */}
              {orderId ? (
                <div
                  style={{
                    marginTop: "14px",
                    paddingTop: "12px",
                    borderTop: "1px solid #1e293b",
                    display: "flex",
                    flexDirection: "column",
                    gap: "8px",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
                    <span style={{ fontSize: "0.75rem", fontWeight: 700, color: "#94a3b8", textTransform: "uppercase", letterSpacing: "0.04em" }}>
                      {isIndo ? "Diagnostik Payment Audit" : "Payment Audit Diagnostics"}
                    </span>
                    <Link
                      to={`/admin/online-store/payment-audit/${encodeURIComponent(compactOrderNo || orderId)}`}
                      style={{
                        fontSize: "0.76rem",
                        fontWeight: 600,
                        color: "#38bdf8",
                        textDecoration: "none",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "4px",
                      }}
                    >
                      <span>{isIndo ? "Buka Payment Audit" : "Open Payment Audit"}</span>
                      <ExternalLink size={12} />
                    </Link>
                  </div>

                  <div className="admin-diag-box">
                    <div>
                      <span className="admin-diag-label">Collection Rail</span>
                      <strong className="admin-diag-val">
                        {collectionRailDisplay}
                      </strong>
                    </div>
                    <div>
                      <span className="admin-diag-label">Claim / Callback</span>
                      <strong className="admin-diag-val">
                        {order?.claimState || order?.collection?.claimState || "-"} /{" "}
                        {order?.callbackState || order?.collection?.callbackState || "NONE"}
                      </strong>
                    </div>
                  </div>

                  {paymentAuditNotice && (() => {
                    const isErr = paymentAuditNotice.type === "error";
                    return (
                      <div
                        style={{
                          fontSize: "0.76rem",
                          color: isErr ? "#fca5a5" : "#86efac",
                          backgroundColor: isErr
                            ? "rgba(239, 68, 68, 0.14)"
                            : "rgba(22, 163, 74, 0.14)",
                          border: isErr
                            ? "1px solid rgba(239, 68, 68, 0.35)"
                            : "1px solid rgba(34, 197, 94, 0.3)",
                          borderRadius: "6px",
                          padding: "6px 10px",
                        }}
                      >
                        {paymentAuditNotice.text}
                      </div>
                    );
                  })()}

                  <button
                    type="button"
                    className="admin-btn-sync-audit"
                    disabled={isSyncingPaymentAudit}
                    onClick={handleSyncPaymentAudit}
                  >
                    <RotateCcw size={13} className={isSyncingPaymentAudit ? "animate-spin" : ""} />
                    <span>
                      {isSyncingPaymentAudit
                        ? (isIndo ? "Menyinkronkan..." : "Syncing...")
                        : (isIndo ? "Sinkronkan Status Payment Audit" : "Sync Payment Audit Status")}
                    </span>
                  </button>
                </div>
              ) : null}
            </section>

            {/* Admin Order Status Actions */}
            {onUpdateStatus && (() => {
              const contractActions = Array.isArray(order?.contract?.availableActions)
                ? order.contract.availableActions
                : [];
              const statusOptions = [
                { value: "pending", contractCode: "pending", label: isIndo ? "Menunggu" : "Pending" },
                { value: "processing", contractCode: "processing", label: isIndo ? "Diproses" : "Processing" },
                { value: "shipped", contractCode: "shipping", label: isIndo ? "Dikirim" : "Shipped" },
                { value: "delivered", contractCode: "delivered", label: isIndo ? "Selesai" : "Delivered" },
                { value: "cancelled", contractCode: "cancel", label: isIndo ? "Dibatalkan" : "Cancelled" },
              ].map((opt) => {
                const match = contractActions.find(
                  (a) => a.code === opt.contractCode || a.nextStatus === opt.value
                );
                const isCurrent = opt.value === rawStatus;
                const enabled = isCurrent ? true : match ? match.enabled !== false : !isCancelled && !isDelivered;
                return {
                  ...opt,
                  enabled,
                  reason: match?.reason || null,
                };
              });
              const hasAnyAllowedTransition = statusOptions.some(
                (opt) => opt.value !== rawStatus && opt.enabled
              );

              return (
                <section className="tpsodp2026-card">
                  <header className="tpsodp2026-card__header">
                    <div className="tpsodp2026-card__header-title">
                      <RotateCcw size={18} className="tpsodp2026-icon-primary" />
                      <h2>{t.adminActions}</h2>
                    </div>
                  </header>

                  <div className="admin-status-control">
                    <select
                      className="tpsodp2026-select"
                      value={selectedStatus}
                      onChange={(e) => setSelectedStatus(e.target.value)}
                      disabled={isUpdating || !hasAnyAllowedTransition}
                    >
                      {statusOptions.map((opt) => (
                        <option key={opt.value} value={opt.value} disabled={!opt.enabled}>
                          {opt.label}
                        </option>
                      ))}
                    </select>

                    {!hasAnyAllowedTransition ? (
                      <p style={{ margin: 0, fontSize: "0.78rem", color: "#94a3b8" }}>
                        {isIndo
                          ? "Pesanan sudah berada pada status final dan tidak dapat diubah lagi."
                          : "Order is already in a final state and cannot be transitioned further."}
                      </p>
                    ) : null}

                    <button
                      type="button"
                      className="admin-btn-order-status"
                      onClick={() => {
                        if (selectedStatus === "cancelled") {
                          const confirmed = window.confirm(
                            isIndo
                              ? `Batalkan pesanan ${compactOrderNo}? Suborder dan pengiriman terkait yang belum selesai juga akan dibatalkan.`
                              : `Cancel order ${compactOrderNo}? Linked unpaid suborders and active shipments will also be cancelled.`
                          );
                          if (!confirmed) return;
                        }
                        onUpdateStatus(selectedStatus);
                      }}
                      disabled={isUpdating || !hasAnyAllowedTransition || selectedStatus === rawStatus}
                    >
                      {isUpdating ? t.updating : t.updateStatus}
                    </button>
                  </div>
                </section>
              );
            })()}
          </div>
        </main>

        {/* Admin Dispute Decision Dialog / Modal */}
        <ReturnActionModalShell
          open={showAdminDisputeModal}
          onClose={() => setShowAdminDisputeModal(false)}
          closeLabel={isIndo ? "Tutup modal" : "Close modal"}
          icon={
            adminDecisionType === "REFUND_BUYER" ? (
              <CheckCircle2 size={20} style={{ color: "#16a34a", flexShrink: 0 }} />
            ) : adminDecisionType === "PARTIAL_REFUND" ? (
              <RotateCcw size={20} style={{ color: "#fe6f05", flexShrink: 0 }} />
            ) : adminDecisionType === "NEED_MORE_INFO" ? (
              <HelpCircle size={20} style={{ color: "#034c85", flexShrink: 0 }} />
            ) : (
              <AlertTriangle size={20} style={{ color: "#ef4444", flexShrink: 0 }} />
            )
          }
          title={
            adminDecisionType === "REFUND_BUYER"
              ? isIndo
                ? "Putusan Mediasi: Setujui Refund Penuh ke Pembeli"
                : "Arbitration Decision: Full Refund to Buyer"
              : adminDecisionType === "PARTIAL_REFUND"
              ? isIndo
                ? "Putusan Mediasi: Refund Sebagian (Split Settlement)"
                : "Arbitration Decision: Partial Split Refund"
              : adminDecisionType === "NEED_MORE_INFO"
              ? isIndo
                ? "Instruksi Mediasi: Minta Bukti Tambahan"
                : "Arbitration Action: Request Additional Evidence"
              : isIndo
              ? "Putusan Mediasi: Tolak Retur & Lepas Dana ke Toko"
              : "Arbitration Decision: Reject & Release to Store"
          }
          footer={
            <>
              <button
                type="button"
                className="tp-dispute-btn tp-dispute-btn--navy-outline"
                onClick={() => setShowAdminDisputeModal(false)}
                disabled={isSubmittingDecision}
              >
                {isIndo ? "Batal" : "Cancel"}
              </button>
              <button
                type="button"
                className={`tp-dispute-btn ${
                  adminDecisionType === "REFUND_BUYER"
                    ? "tp-dispute-btn--green"
                    : adminDecisionType === "PARTIAL_REFUND"
                    ? "tp-dispute-btn--orange"
                    : adminDecisionType === "NEED_MORE_INFO"
                    ? "tp-dispute-btn--navy"
                    : "tp-dispute-btn--danger"
                }`}
                onClick={handleAdminDecisionSubmit}
                disabled={
                  isSubmittingDecision ||
                  (adminDecisionType !== "NEED_MORE_INFO" && adminDecisionNotes.trim().length < 5) ||
                  (adminDecisionType === "NEED_MORE_INFO" &&
                    (adminInfoNote.trim() || adminDecisionNotes.trim()).length < 5) ||
                  (adminDecisionType === "PARTIAL_REFUND" &&
                    (!Number(adminApprovedRefundAmount) || Number(adminApprovedRefundAmount) <= 0))
                }
              >
                {isSubmittingDecision
                  ? isIndo
                    ? "Menyimpan..."
                    : "Saving..."
                  : adminDecisionType === "REFUND_BUYER"
                  ? isIndo
                    ? "Setujui Refund Penuh"
                    : "Approve Full Refund"
                  : adminDecisionType === "PARTIAL_REFUND"
                  ? isIndo
                    ? "Eksekusi Split Refund"
                    : "Execute Split Refund"
                  : adminDecisionType === "NEED_MORE_INFO"
                  ? isIndo
                    ? "Kirim Permintaan Bukti"
                    : "Send Request"
                  : isIndo
                  ? "Tolak & Lepas ke Toko"
                  : "Reject & Release"}
              </button>
            </>
          }
        >
          {adminDecisionGroup?.storeName && (
            <div className="tp-dispute-summary is-navy">
              <Scale size={16} style={{ flexShrink: 0, marginTop: "2px" }} />
              <span>
                {isIndo ? "Toko terkait:" : "Store:"}{" "}
                <strong>{adminDecisionGroup.storeName}</strong>
                {adminDecisionGroup.suborderNumber ? ` (${adminDecisionGroup.suborderNumber})` : ""}
              </span>
            </div>
          )}

          <div
            className={`tp-dispute-summary ${
              adminDecisionType === "REFUND_BUYER"
                ? "is-green"
                : adminDecisionType === "PARTIAL_REFUND" || adminDecisionType === "NEED_MORE_INFO"
                ? "is-yellow"
                : "is-red"
            }`}
          >
            <span>
              {adminDecisionType === "REFUND_BUYER"
                ? isIndo
                  ? "Dana transaksi 100% akan dikembalikan ke pembeli. Saldo toko tidak akan dicairkan."
                  : "Order funds will be 100% refunded to buyer; seller balance will not be credited."
                : adminDecisionType === "PARTIAL_REFUND"
                ? isIndo
                  ? "Dana transaksi akan dibagi: nominal tertentu dikembalikan ke pembeli, dan sisa dana bersih dilepaskan ke saldo penjual."
                  : "Order funds will be split: partial amount refunded to buyer, remaining released to seller."
                : adminDecisionType === "NEED_MORE_INFO"
                ? isIndo
                  ? "Status sengketa diubah menjadi Butuh Klarifikasi dengan SLA 2x24 jam untuk pihak terkait mengunggah bukti tambahan."
                  : "Dispute status set to Need More Info with a 48h SLA timer for parties to provide evidence."
                : isIndo
                ? "Klaim retur pembeli ditolak dan seluruh sisa dana transaksi dilepaskan ke saldo toko penjual."
                : "Buyer's return claim will be rejected and funds released to store balance."}
            </span>
          </div>

          {adminDecisionError && (
            <div className="tp-dispute-summary is-red">{adminDecisionError}</div>
          )}

          {/* Partial Refund Nominal Inputs */}
          {adminDecisionType === "PARTIAL_REFUND" && (
            <div style={{ marginBottom: "1rem" }}>
              <label className="tp-dispute-modal__label" htmlFor="tp-admin-split-amount">
                {isIndo ? "Nominal Refund ke Pembeli (Rp) *" : "Refund Amount to Buyer (Rp) *"}
              </label>
              <input
                id="tp-admin-split-amount"
                type="number"
                min="1"
                max={adminDecisionGroup?.totalAmount || order?.totalAmount || undefined}
                className="tp-dispute-input"
                value={adminApprovedRefundAmount}
                onChange={(e) => setAdminApprovedRefundAmount(e.target.value)}
                placeholder="Contoh: 15000"
              />
              <div style={{ display: "flex", justifyContent: "space-between", marginTop: "4px", fontSize: "0.78rem" }}>
                <span style={{ color: "#64748b" }}>
                  {isIndo ? "Maksimal:" : "Max:"}{" "}
                  Rp {(Number(adminDecisionGroup?.totalAmount || order?.totalAmount) || 0).toLocaleString("id-ID")}
                </span>
                {Number(adminApprovedRefundAmount) > 0 && (
                  <span style={{ color: "#16a34a", fontWeight: 600 }}>
                    {isIndo ? "Sisa ke Toko:" : "Store Balance:"}{" "}
                    Rp {Math.max(0, (Number(adminDecisionGroup?.totalAmount || order?.totalAmount) || 0) - Number(adminApprovedRefundAmount)).toLocaleString("id-ID")}
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Target Selector for Need More Info */}
          {adminDecisionType === "NEED_MORE_INFO" && (
            <div style={{ marginBottom: "1rem" }}>
              <label className="tp-dispute-modal__label" htmlFor="tp-admin-info-target">
                {isIndo ? "Klarifikasi / Bukti Diminta Kepada *" : "Request Evidence From *"}
              </label>
              <select
                id="tp-admin-info-target"
                className="tp-dispute-select"
                value={adminInfoTarget}
                onChange={(e) => setAdminInfoTarget(e.target.value)}
              >
                <option value="BUYER">{isIndo ? "Pembeli Saja (Client)" : "Buyer Only"}</option>
                <option value="SELLER">{isIndo ? "Penjual Saja (Seller)" : "Seller Only"}</option>
                <option value="BOTH">{isIndo ? "Kedua Pihak (Pembeli & Penjual)" : "Both Parties"}</option>
              </select>
            </div>
          )}

          {/* Notes / Reason Textarea */}
          <div>
            <label className="tp-dispute-modal__label" htmlFor="tp-admin-decision-notes">
              {adminDecisionType === "NEED_MORE_INFO"
                ? isIndo
                  ? "Instruksi Rincian Bukti yang Harus Diunggah (min. 5 karakter) *"
                  : "Required Clarification / Evidence Instructions (min 5 chars) *"
                : isIndo
                ? "Catatan Putusan Resmi Admin (min. 5 karakter) *"
                : "Official Admin Arbitration Note (min 5 chars) *"}
            </label>
            <textarea
              id="tp-admin-decision-notes"
              className="tp-dispute-modal__textarea"
              value={adminDecisionType === "NEED_MORE_INFO" ? (adminInfoNote || adminDecisionNotes) : adminDecisionNotes}
              onChange={(e) => {
                if (adminDecisionType === "NEED_MORE_INFO") {
                  setAdminInfoNote(e.target.value);
                  setAdminDecisionNotes(e.target.value);
                } else {
                  setAdminDecisionNotes(e.target.value);
                }
              }}
              rows={4}
              placeholder={
                adminDecisionType === "NEED_MORE_INFO"
                  ? isIndo
                    ? "Contoh: Mohon unggah foto label barcode paket luar dan video unboxing tanpa jeda..."
                    : "E.g. Please provide uninterrupted unboxing video and clear photo of shipping label..."
                  : isIndo
                  ? "Tuliskan ringkasan pertimbangan bukti dari pembeli dan penjual..."
                  : "Summarize evidence evaluation from buyer and seller..."
              }
            />
          </div>
        </ReturnActionModalShell>

        {/* Shipping Reconciliation Decision Modal */}
        {showShipReconcileModal && (
          <div
            onClick={() => setShowShipReconcileModal(false)}
            style={{
              position: "fixed",
              inset: 0,
              backgroundColor: "rgba(0, 0, 0, 0.75)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              zIndex: 9999,
              padding: "16px",
            }}
          >
            <div
              className="tpsodp2026-card"
              role="dialog"
              aria-modal="true"
              onClick={(e) => e.stopPropagation()}
              style={{
                maxWidth: "520px",
                width: "100%",
                backgroundColor: "#0d1b2e",
                border: "1px solid #1e293b",
                borderRadius: "12px",
                boxShadow: "0 20px 40px rgba(0,0,0,0.5)",
                color: "#f8fafc",
                padding: "20px",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <Truck size={20} style={{ color: "#fe6f05" }} />
                  <h3 style={{ margin: 0, fontSize: "1.05rem", fontWeight: 700, color: "#f8fafc" }}>
                    {isIndo
                      ? `Rekonsiliasi Pengiriman → ${shipReconcileTargetStatus}`
                      : `Shipping Reconciliation → ${shipReconcileTargetStatus}`}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowShipReconcileModal(false)}
                  style={{ background: "none", border: "none", color: "#94a3b8", cursor: "pointer" }}
                >
                  <X size={20} />
                </button>
              </div>

              <div
                style={{
                  padding: "10px 14px",
                  borderRadius: "8px",
                  backgroundColor: "rgba(3, 76, 133, 0.2)",
                  border: "1px solid rgba(56, 189, 248, 0.3)",
                  color: "#cbd5e1",
                  fontSize: "0.84rem",
                  marginBottom: "14px",
                  lineHeight: 1.5,
                }}
              >
                {isIndo
                  ? `Tindakan ini akan menyinkronkan status pengiriman toko ${shipReconcileGroup?.storeName || ""} ke "${shipReconcileTargetStatus}", mencatat log audit pelacakan resmi Admin, serta mengirim notifikasi pembaruan ke Pembeli.`
                  : `This will synchronize shipment status for ${shipReconcileGroup?.storeName || "store"} to "${shipReconcileTargetStatus}", append an official Admin tracking event, and notify the buyer.`}
              </div>

              {shipReconcileError && (
                <div
                  style={{
                    padding: "8px 12px",
                    backgroundColor: "rgba(239, 68, 68, 0.15)",
                    border: "1px solid #ef4444",
                    borderRadius: "6px",
                    color: "#fca5a5",
                    fontSize: "0.82rem",
                    marginBottom: "12px",
                  }}
                >
                  {shipReconcileError}
                </div>
              )}

              <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 600, color: "#cbd5e1", marginBottom: "6px" }}>
                {isIndo ? "Alasan & Catatan Rekonsiliasi (min. 8 karakter) *:" : "Official Reconciliation Reason (min 8 chars) *:"}
              </label>
              <textarea
                value={shipReconcileReason}
                onChange={(e) => setShipReconcileReason(e.target.value)}
                rows={3}
                style={{
                  width: "100%",
                  padding: "10px 12px",
                  borderRadius: "8px",
                  backgroundColor: "#0b1526",
                  border: "1px solid #334155",
                  color: "#f8fafc",
                  fontSize: "0.85rem",
                  marginBottom: "16px",
                  resize: "vertical",
                  boxSizing: "border-box",
                }}
              />

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px" }}>
                <button
                  type="button"
                  className="tpsodp2026-btn-outline"
                  onClick={() => setShowShipReconcileModal(false)}
                  disabled={isSubmittingShipReconcile}
                >
                  {isIndo ? "Batal" : "Cancel"}
                </button>
                <button
                  type="button"
                  className="tpsodp2026-btn-accent"
                  style={{
                    backgroundColor: "#fe6f05",
                    borderColor: "#fe6f05",
                    color: "#ffffff",
                  }}
                  onClick={handleShipReconcileSubmit}
                  disabled={isSubmittingShipReconcile || shipReconcileReason.trim().length < 8}
                >
                  {isSubmittingShipReconcile
                    ? (isIndo ? "Menyimpan..." : "Saving...")
                    : (isIndo ? "Terapkan Rekonsiliasi" : "Apply Reconciliation")}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
