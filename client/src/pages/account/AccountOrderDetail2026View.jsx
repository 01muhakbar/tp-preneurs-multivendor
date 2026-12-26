import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Clock,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  FileText,
  Headphones,
  HelpCircle,
  Loader2,
  MapPin,
  MessageCircle,
  Package,
  QrCode,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  Truck,
  Upload,
  Wallet,
  X,
} from "lucide-react";
import { toast } from "react-hot-toast";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { fetchStoreProducts } from "../../api/storeProducts.ts";
import {
  requestStoreOrderReturn,
  submitReturnShipping,
  respondReturnOffer,
  submitReturnAdditionalEvidence,
} from "../../api/storeOrders.ts";
import { getStorePublicIdentityBySlug } from "../../api/storePublicIdentity.ts";
import { resolveAssetUrl } from "../../lib/assetUrl.js";
import { formatCurrency } from "../../utils/format.js";
import {
  buildStoreWhatsAppUrl,
  isIndonesianLanguage,
  DUITKU_PAYMENT_METHODS,
} from "./accountOrderDetail2026Adapter.js";
import { buildAccountOrderInvoiceModel } from "./invoice/accountOrderInvoiceAdapter.js";
import AccountOrderInvoicePrint, {
  AccountOrderInvoiceModal,
} from "./invoice/AccountOrderInvoicePrint.jsx";
import { useCart } from "../../hooks/useCart.ts";
import useStoreBranding from "../../hooks/useStoreBranding.js";
import {
  CANONICAL_CLIENT_LOGO_URL,
  getCachedClientLogoUrl,
} from "../../lib/branding.js";
import {
  ReturnDisputeCard,
  ReturnActionModalShell,
  buildReturnSteps,
  formatDisputeTime,
  getReturnSolutionLabel,
  getReturnStatusMeta,
} from "../../components/Orders/ReturnDisputeSection.jsx";
import "./account-order-detail-2026.css";

const DETAIL_I18N = {
  en: {
    title: "Order Details",
    orderCompleted: "Order Completed",
    orderInTransit: "Order in Transit",
    orderPacking: "Order is Being Packed",
    orderUnpaid: "Awaiting Payment",
    orderCancelled: "Order Cancelled",
    guaranteeNotice: "Arrival Guarantee: On-time delivery guarantee protected by TP Preneurs.",
    shippingInfo: "Shipping Information",
    shippingStepDefault: "Package is on the way to destination address.",
    shippingDelivered: "Package arrived at destination address.",
    shippingAddress: "Shipping Address",
    store: "Store",
    visitStore: "Visit {{name}}",
    totalOrder: "Order Total",
    subtotalProducts: "Product Subtotal",
    shippingFee: "Shipping Fee",
    serviceFee: "Service Fee",
    discount: "Total Discount",
    totalPayment: "Total Payment",
    needHelp: "Need Help?",
    requestReturn: "Request Return / Refund",
    contactSeller: "Contact Seller",
    customerService: "Priority Customer Support",
    orderNo: "Order No.",
    copy: "Copy",
    copied: "Order number copied.",
    gatewayOrderId: "Gateway Order ID",
    gatewayOrderHint: "Matches reference in your payment gateway receipt",
    gatewayOrderCopied: "Gateway Order ID copied.",
    paymentMethod: "Payment Method",
    sellerNote: "Note to Seller",
    invoice: "Order Invoice / Receipt",
    cancellationReceipt: "Cancellation Receipt",
    refundReceipt: "Refund Receipt",
    view: "View",
    orderTime: "Order Time",
    paymentTime: "Payment Time",
    shippingTime: "Shipping Time",
    completedTime: "Completion Time",
    cancelledTime: "Cancelled Time",
    viewAll: "View More",
    viewLess: "View Less",
    youMayAlsoLike: "You May Also Like",
    buyAgain: "Buy Again",
    addingToCart: "Adding...",
    review: "Review",
    viewReview: "View Review",
    payNow: "Pay Now",
    paying: "Opening Payment...",
    cancelOrder: "Cancel Order",
    cancelling: "Cancelling...",
    cancelModalTitle: "Cancel Order?",
    cancelModalBody: "Are you sure you want to cancel this order? Cancelled orders cannot be resumed and reserved items will be returned to store stock.",
    cancelModalConfirm: "Yes, Cancel Order",
    cancelModalBack: "Back",
    track: "Track",
    details: "Details",
    loading: "Loading order details...",
    errorTitle: "Order details unavailable",
    tryAgain: "Try Again",
    backToOrders: "Back to Orders",
    paymentSuccessTitle: "Payment Successfully Received!",
    paymentSuccessDesc: "Your payment has been verified. The seller is preparing your order.",
    nextStepsTitle: "Next Steps",
    step1Title: "Packing Order",
    step1Desc: "Seller is preparing and packing your package.",
    step2Title: "Courier Tracking",
    step2Desc: "Tracking info updates automatically on this page.",
    btnTrackOrder: "Track Order Status",
    btnViewDetails: "View Details",
    btnContinueShopping: "Continue Shopping",
    paymentReference: "Payment Reference",
    changePaymentMethod: "Change Payment Method",
    changeMethod: "Change Method",
    selectPaymentMethodTitle: "Select Payment Method",
    selectPaymentMethodDesc: "Choose an official payment channel to complete your order.",
    confirmAndPay: "Confirm & Pay Now",
    currentPaymentMethod: "Current Method:",
  },
  id: {
    title: "Rincian Pesanan",
    orderCompleted: "Pesanan Selesai",
    orderInTransit: "Pesanan Sedang Dikirim",
    orderPacking: "Pesanan Sedang Dikemas",
    orderUnpaid: "Menunggu Pembayaran",
    orderCancelled: "Pesanan Dibatalkan",
    guaranteeNotice: "Garansi Tiba: Jaminan pesanan tepat waktu dilindungi TP Preneurs.",
    shippingInfo: "Info Pengiriman",
    shippingStepDefault: "Paket sedang dalam perjalanan menuju alamat tujuan.",
    shippingDelivered: "Pesanan tiba di alamat tujuan.",
    shippingAddress: "Alamat Pengiriman",
    store: "Toko",
    visitStore: "Kunjungi {{name}}",
    totalOrder: "Total Pesanan",
    subtotalProducts: "Subtotal Produk",
    shippingFee: "Total Ongkos Kirim",
    serviceFee: "Biaya Layanan",
    discount: "Total Diskon",
    totalPayment: "Total Pembayaran",
    needHelp: "Butuh Bantuan?",
    requestReturn: "Ajukan Pengembalian",
    contactSeller: "Hubungi Penjual",
    customerService: "Customer Service Prioritas",
    orderNo: "No. Pesanan",
    copy: "Salin",
    copied: "Nomor pesanan disalin.",
    gatewayOrderId: "ID Pembayaran Gateway",
    gatewayOrderHint: "Sesuai nomor referensi pada struk payment gateway Anda",
    gatewayOrderCopied: "ID Pembayaran Gateway disalin.",
    paymentMethod: "Metode Pembayaran",
    sellerNote: "Catatan untuk Penjual",
    invoice: "Nota Pesanan / Faktur",
    cancellationReceipt: "Bukti Pembatalan",
    refundReceipt: "Bukti Pengembalian Dana",
    view: "Lihat",
    orderTime: "Waktu Pemesanan",
    paymentTime: "Waktu Pembayaran",
    shippingTime: "Waktu Pengiriman",
    completedTime: "Waktu Pesanan Selesai",
    cancelledTime: "Waktu Dibatalkan",
    viewAll: "Lihat Semua",
    viewLess: "Lihat Lebih Sedikit",
    youMayAlsoLike: "Kamu Mungkin Juga Suka",
    buyAgain: "Beli Lagi",
    addingToCart: "Menambahkan...",
    review: "Nilai",
    viewReview: "Lihat Penilaian",
    payNow: "Bayar Sekarang",
    paying: "Membuka Pembayaran...",
    cancelOrder: "Batalkan Pesanan",
    cancelling: "Membatalkan...",
    cancelModalTitle: "Batalkan Pesanan?",
    cancelModalBody: "Apakah Anda yakin ingin membatalkan pesanan ini? Pesanan yang dibatalkan tidak dapat diproses lagi dan stok barang akan dikembalikan ke toko.",
    cancelModalConfirm: "Ya, Batalkan Pesanan",
    cancelModalBack: "Kembali",
    track: "Lacak",
    details: "Rincian",
    loading: "Memuat rincian pesanan...",
    errorTitle: "Rincian pesanan tidak tersedia",
    tryAgain: "Coba Lagi",
    backToOrders: "Kembali ke Pesanan",
    paymentSuccessTitle: "Pembayaran Berhasil Diterima!",
    paymentSuccessDesc: "Pembayaran terverifikasi. Penjual segera menyiapkan pesanan Anda.",
    nextStepsTitle: "Langkah Selanjutnya",
    step1Title: "Pesanan Dikemas",
    step1Desc: "Penjual sedang menyiapkan dan mengemas produk Anda.",
    step2Title: "Pelacakan Otomatis",
    step2Desc: "Nomor resi otomatis terlacak di linimasa pengiriman.",
    btnTrackOrder: "Lacak Status Pesanan",
    btnViewDetails: "Lihat Rincian",
    btnContinueShopping: "Lanjut Belanja",
    paymentReference: "Referensi Pembayaran",
    changePaymentMethod: "Ubah Metode Pembayaran",
    changeMethod: "Ubah Metode",
    selectPaymentMethodTitle: "Pilih Metode Pembayaran",
    selectPaymentMethodDesc: "Pilih salah satu saluran pembayaran resmi untuk menyelesaikan pesanan Anda.",
    confirmAndPay: "Konfirmasi & Bayar Sekarang",
    currentPaymentMethod: "Metode Saat Ini:",
  },
};

function ProductRecommendationGrid({ isIndo }) {
  const [products, setProducts] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetchStoreProducts({ limit: 6 })
      .then((res) => {
        if (!active) return;
        const list = Array.isArray(res?.products)
          ? res.products
          : Array.isArray(res?.data)
            ? res.data
            : Array.isArray(res?.items)
              ? res.items
              : Array.isArray(res)
                ? res
                : [];
        setProducts(list.slice(0, 4));
      })
      .catch(() => { })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (isLoading && products.length === 0) return null;
  if (!products.length) return null;

  return (
    <div className="tp-shopee-detail__rec-section">
      <div className="tp-shopee-detail__rec-header">
        <span className="tp-shopee-detail__rec-line" />
        <span className="tp-shopee-detail__rec-title">
          {isIndo ? DETAIL_I18N.id.youMayAlsoLike : DETAIL_I18N.en.youMayAlsoLike}
        </span>
        <span className="tp-shopee-detail__rec-line" />
      </div>

      <div className="tp-shopee-detail__rec-grid">
        {products.map((item) => {
          const imageSrc = resolveAssetUrl(item.image || item.images?.[0] || item.thumbnail || "");
          const name = item.name || item.title || "Produk";
          const basePrice = Number(item.price || 0);
          const salePrice = Number(item.salePrice || 0);
          const hasRealDiscount = salePrice > 0 && basePrice > salePrice;
          const discountPercent =
            item.discountPercent ||
            (hasRealDiscount ? Math.round(((basePrice - salePrice) / basePrice) * 100) : null);
          const displayPrice = hasRealDiscount ? salePrice : basePrice;
          const slug = item.slug || item.id;

          return (
            <Link
              key={item.id}
              to={`/product/${slug}`}
              className="tp-shopee-detail__rec-card"
            >
              <div className="tp-shopee-detail__rec-card-thumb">
                {imageSrc ? (
                  <img src={imageSrc} alt={name} loading="lazy" />
                ) : (
                  <div className="tp-shopee-detail__rec-card-thumb-fallback">
                    <Package size={24} />
                  </div>
                )}
                {discountPercent ? (
                  <span className="tp-shopee-detail__rec-card-badge">-{discountPercent}%</span>
                ) : null}
              </div>
              <div className="tp-shopee-detail__rec-card-body">
                <h4 className="tp-shopee-detail__rec-card-title">{name}</h4>
                <div className="tp-shopee-detail__rec-card-price">
                  {formatCurrency(displayPrice)}
                </div>
                <div className="tp-shopee-detail__rec-card-meta">
                  <span className="tp-shopee-detail__rec-card-rating">
                    <Star size={11} fill="#fe6f05" color="#fe6f05" />
                    <span>5.0</span>
                  </span>
                  <span className="tp-shopee-detail__rec-card-loc">
                    <Truck size={11} />
                    <span>Kota Makassar</span>
                  </span>
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

export default function AccountOrderDetail2026View({
  orderDetail,
  isLoading,
  error,
  LinkComponent = Link,
  fromTab: fromTabProp,
  onPrint,
  onInvoice,
  onTrack,
  onTimeline,
  onContactSupport,
  onCancelOrder,
  isCancelling = false,
  onConfirmReceipt,
  isConfirmingReceipt = false,
  onPayNow,
  isPaying = false,
  onCopy,
  onRetry,
  rawOrder,
  groupedOrder,
  user,
  dashboardSettingCopy,
  isIndo: isIndoProp,
  showPaymentSuccessModal = false,
  onCloseSuccessModal,
  onTrackFromSuccessModal,
  returnReference = "",
  isPaymentSuccessReturn = false,
  isIpaymuOrder = false,
  ipaymuChannels = [],
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const { i18n } = useTranslation();
  const [, setLangSync] = useState(0);

  const VALID_TABS = useMemo(
    () => ["all", "unpaid", "to_pack", "shipping", "completed", "returns", "cancelled"],
    []
  );

  const fromTab = useMemo(() => {
    const raw =
      fromTabProp ||
      location.state?.fromTab ||
      location.state?.tab ||
      new URLSearchParams(location.search).get("fromTab");
    if (raw && VALID_TABS.includes(raw.toLowerCase())) return raw.toLowerCase();
    try {
      const stored = sessionStorage.getItem("tp_my_orders_last_tab");
      if (stored && VALID_TABS.includes(stored.toLowerCase())) return stored.toLowerCase();
    } catch (_) {}
    return "all";
  }, [fromTabProp, location.state, location.search, VALID_TABS]);

  const backTargetUrl = useMemo(() => {
    return fromTab && fromTab !== "all"
      ? `/user/my-orders?tab=${encodeURIComponent(fromTab)}`
      : "/user/my-orders";
  }, [fromTab]);

  const handleGoBack = (e) => {
    if (e && e.preventDefault) e.preventDefault();
    try {
      sessionStorage.setItem("tp_my_orders_last_tab", fromTab);
    } catch (_) {}
    navigate(backTargetUrl, { state: { fromTab, tab: fromTab } });
  };

  useEffect(() => {
    const handleSync = () => setLangSync((prev) => prev + 1);
    i18n?.on?.("languageChanged", handleSync);
    window.addEventListener("storage", handleSync);
    window.addEventListener("store_language_changed", handleSync);
    return () => {
      i18n?.off?.("languageChanged", handleSync);
      window.removeEventListener("storage", handleSync);
      window.removeEventListener("store_language_changed", handleSync);
    };
  }, [i18n]);

  const isIndo = typeof isIndoProp === "boolean" ? isIndoProp : isIndonesianLanguage(i18n);
  const t = isIndo ? DETAIL_I18N.id : DETAIL_I18N.en;

  const [isPriceBreakdownOpen, setIsPriceBreakdownOpen] = useState(false);
  const [isTimestampsOpen, setIsTimestampsOpen] = useState(false);
  const [isAddressExpanded, setIsAddressExpanded] = useState(false);
  const [isBuyingAgain, setIsBuyingAgain] = useState(false);
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [showInvoiceModal, setShowInvoiceModal] = useState(false);
  const [showConfirmReceiptModal, setShowConfirmReceiptModal] = useState(false);
  const [showReturnModal, setShowReturnModal] = useState(false);
  const [returnReason, setReturnReason] = useState("DAMAGED");
  const [returnNotes, setReturnNotes] = useState("");
  const [returnSolutionType, setReturnSolutionType] = useState("REFUND_ONLY");
  const [returnBankDetails, setReturnBankDetails] = useState("");
  const [returnRequestedAmount, setReturnRequestedAmount] = useState("");
  const [returnEvidence, setReturnEvidence] = useState([]);
  const [isUploadingEvidence, setIsUploadingEvidence] = useState(false);
  const [isSubmittingReturn, setIsSubmittingReturn] = useState(false);
  const [returnSubmitError, setReturnSubmitError] = useState("");

  const [showShippingModal, setShowShippingModal] = useState(false);
  const [shippingCourier, setShippingCourier] = useState("JNE");
  const [shippingTrackingNumber, setShippingTrackingNumber] = useState("");
  const [isSubmittingShipping, setIsSubmittingShipping] = useState(false);

  const [showAdditionalEvidenceModal, setShowAdditionalEvidenceModal] = useState(false);
  const [additionalEvidenceList, setAdditionalEvidenceList] = useState([]);
  const [additionalEvidenceNotes, setAdditionalEvidenceNotes] = useState("");
  const [isSubmittingAdditionalEvidence, setIsSubmittingAdditionalEvidence] = useState(false);

  const [isSubmittingOffer, setIsSubmittingOffer] = useState(false);
  const [showChangePaymentModal, setShowChangePaymentModal] = useState(false);
  const [selectedPaymentCode, setSelectedPaymentCode] = useState("");

  useEffect(() => {
    if (showChangePaymentModal) {
      setSelectedPaymentCode("");
    }
  }, [showChangePaymentModal]);

  const { add: addToCart } = useCart();
  const { branding } = useStoreBranding();
  const invoiceBrandLogoUrl = resolveAssetUrl(
    branding?.clientLogoUrl || getCachedClientLogoUrl() || CANONICAL_CLIENT_LOGO_URL
  );
  const invoiceBrandName = branding?.workspaceBrandName || "TP PRENEURS";

  const shopee = orderDetail?.shopeeDetail || null;
  const storeSlug =
    shopee?.storeProducts?.storeSlug ||
    orderDetail?.storeProducts?.storeSlug ||
    rawOrder?.storeSlug ||
    rawOrder?.store?.slug ||
    "";

  // Must be called unconditionally at top of component according to React Rules of Hooks
  const { data: storeIdentityData } = useQuery({
    queryKey: ["public-store-identity", storeSlug],
    queryFn: () => getStorePublicIdentityBySlug(storeSlug),
    enabled: Boolean(storeSlug),
    staleTime: 60_000,
  });

  const formattedTotalPayment = useMemo(() => {
    const rawVal =
      orderDetail?.summary?.total ??
      orderDetail?.total ??
      orderDetail?.totalAmount ??
      rawOrder?.totalAmount ??
      shopee?.pricing?.total ??
      shopee?.storeProducts?.summary?.total;
    if (typeof rawVal === "number" && rawVal > 0) {
      return formatCurrency(rawVal);
    }
    if (typeof rawVal === "string" && /^\d+$/.test(rawVal.trim())) {
      return formatCurrency(Number(rawVal.trim()));
    }
    if (orderDetail?.summary?.totalDisplay) {
      return orderDetail.summary.totalDisplay;
    }
    return "-";
  }, [orderDetail, rawOrder, shopee]);

  const handleCopyOrderNo = async (val, customMsg) => {
    if (!val) return;
    const msg = customMsg || t.copied;
    if (onCopy) {
      onCopy(val, msg);
      return;
    }
    try {
      await navigator.clipboard.writeText(val);
      toast.success(msg);
    } catch {
      toast.error(isIndo ? "Gagal menyalin teks." : "Copy failed.");
    }
  };

  const handleUploadEvidenceFile = async (e, isAdditional = false) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      toast.error(isIndo ? "Ukuran file maksimal 5MB." : "Maximum file size is 5MB.");
      return;
    }

    try {
      setIsUploadingEvidence(true);
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();

      if (data?.success && data?.data?.url) {
        const fullUrl = data.data.url;
        if (isAdditional) {
          setAdditionalEvidenceList((prev) => [...prev, fullUrl]);
        } else {
          setReturnEvidence((prev) => [...prev, fullUrl]);
        }
        toast.success(isIndo ? "Bukti foto/video berhasil diunggah." : "Evidence uploaded successfully.");
      } else {
        toast.error(data?.message || (isIndo ? "Gagal mengunggah file." : "Upload failed."));
      }
    } catch (err) {
      console.error("[AccountOrderDetail2026View] upload evidence error", err);
      toast.error(isIndo ? "Gagal mengunggah file bukti." : "Failed to upload file.");
    } finally {
      setIsUploadingEvidence(false);
      e.target.value = "";
    }
  };

  const handleSendReturnRequest = async () => {
    if (!returnBankDetails.trim()) {
      setReturnSubmitError(
        isIndo
          ? "Harap cantumkan informasi rekening bank atau e-wallet untuk pengembalian dana."
          : "Please specify your bank or e-wallet account details for the refund."
      );
      return;
    }
    try {
      setIsSubmittingReturn(true);
      setReturnSubmitError("");
      const resolvedReason =
        returnReason === "DAMAGED"
          ? (isIndo ? "Barang rusak cacat saat diterima" : "Item damaged or defective upon arrival")
          : returnReason === "NOT_MATCH"
          ? (isIndo ? "Produk tidak sesuai foto/deskripsi" : "Product doesn't match description or photo")
          : returnReason === "INCOMPLETE"
          ? (isIndo ? "Jumlah barang kurang / paket tidak lengkap" : "Incomplete package / missing items")
          : returnReason === "WRONG_ITEM"
          ? (isIndo ? "Salah kirim barang atau beda varian" : "Wrong item or different variant received")
          : (isIndo ? "Kendala pengiriman lainnya" : "Other shipping issue");

      const suborderId = shopee?.returnDispute?.suborderId || null;
      const orderId = orderDetail?.id || rawOrder?.id;
      const parsedReqAmount = Number(returnRequestedAmount);

      await requestStoreOrderReturn(orderId, {
        suborderId,
        reason: resolvedReason,
        solutionType: returnSolutionType,
        notes: returnNotes,
        bankDetails: returnBankDetails.trim(),
        requestedAmount: Number.isFinite(parsedReqAmount) && parsedReqAmount > 0 ? parsedReqAmount : undefined,
        evidence: returnEvidence,
      });

      toast.success(
        isIndo
          ? "Pengajuan pengembalian berhasil dikirim ke Penjual (SLA 2x24 Jam)!"
          : "Return request submitted successfully to the seller (48h SLA)!"
      );
      setShowReturnModal(false);
      if (onRetry) {
        onRetry();
      } else {
        window.location.reload();
      }
    } catch (err) {
      console.error("[AccountOrderDetail2026View] submit return error", err);
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        (isIndo ? "Gagal mengirim pengajuan pengembalian." : "Failed to submit return request.");
      setReturnSubmitError(msg);
      toast.error(msg);
    } finally {
      setIsSubmittingReturn(false);
    }
  };

  const handleSubmitReturnShipping = async () => {
    if (!shippingCourier.trim() || !shippingTrackingNumber.trim()) {
      toast.error(isIndo ? "Kurir dan nomor resi wajib diisi." : "Courier and tracking number are required.");
      return;
    }

    try {
      setIsSubmittingShipping(true);
      const suborderId = shopee?.returnDispute?.suborderId || null;
      const orderId = orderDetail?.id || rawOrder?.id;

      await submitReturnShipping(orderId, {
        suborderId,
        courier: shippingCourier.trim(),
        trackingNumber: shippingTrackingNumber.trim(),
      });

      toast.success(isIndo ? "Nomor resi retur berhasil dikirim ke penjual!" : "Return tracking submitted successfully!");
      setShowShippingModal(false);
      if (onRetry) {
        onRetry();
      } else {
        window.location.reload();
      }
    } catch (err) {
      console.error("[AccountOrderDetail2026View] shipping submit error", err);
      toast.error(err?.response?.data?.message || err?.message || (isIndo ? "Gagal mengirim nomor resi." : "Failed to submit tracking."));
    } finally {
      setIsSubmittingShipping(false);
    }
  };

  const handleRespondPartialOffer = async (accept) => {
    try {
      setIsSubmittingOffer(true);
      const suborderId = shopee?.returnDispute?.suborderId || null;
      const orderId = orderDetail?.id || rawOrder?.id;

      await respondReturnOffer(orderId, {
        suborderId,
        accept,
      });

      toast.success(
        accept
          ? (isIndo ? "Tawaran refund sebagian diterima. Pengembalian dana segera diproses!" : "Partial offer accepted!")
          : (isIndo ? "Tawaran ditolak. Kasus sengketa dialihkan ke Admin TP Preneurs!" : "Offer rejected, escalated to Admin!")
      );
      if (onRetry) {
        onRetry();
      } else {
        window.location.reload();
      }
    } catch (err) {
      console.error("[AccountOrderDetail2026View] respond offer error", err);
      toast.error(err?.response?.data?.message || err?.message || (isIndo ? "Gagal merespon penawaran." : "Failed to respond to offer."));
    } finally {
      setIsSubmittingOffer(false);
    }
  };

  const handleSubmitAdditionalEvidence = async () => {
    if (additionalEvidenceList.length === 0 && !additionalEvidenceNotes.trim()) {
      toast.error(isIndo ? "Harap lampirkan bukti foto atau catatan keterangan." : "Please attach evidence or note.");
      return;
    }

    try {
      setIsSubmittingAdditionalEvidence(true);
      const suborderId = shopee?.returnDispute?.suborderId || null;
      const orderId = orderDetail?.id || rawOrder?.id;

      await submitReturnAdditionalEvidence(orderId, {
        suborderId,
        evidence: additionalEvidenceList,
        notes: additionalEvidenceNotes.trim(),
      });

      toast.success(isIndo ? "Bukti klarifikasi berhasil dikirim ke Admin TP Preneurs!" : "Evidence submitted to Admin!");
      setShowAdditionalEvidenceModal(false);
      if (onRetry) {
        onRetry();
      } else {
        window.location.reload();
      }
    } catch (err) {
      console.error("[AccountOrderDetail2026View] additional evidence submit error", err);
      toast.error(err?.response?.data?.message || err?.message || (isIndo ? "Gagal mengirim bukti tambahan." : "Failed to submit additional evidence."));
    } finally {
      setIsSubmittingAdditionalEvidence(false);
    }
  };

  if (isLoading) {
    return (
      <div className="tp-shopee-detail tp-shopee-detail--loading">
        <div className="tp-shopee-detail__skeleton-banner" />
        <div className="tp-shopee-detail__skeleton-card" />
        <div className="tp-shopee-detail__skeleton-card" />
      </div>
    );
  }

  if (error || !orderDetail) {
    return (
      <div className="tp-shopee-detail tp-shopee-detail--error">
        <Package size={48} className="tp-shopee-detail__error-icon" />
        <h2>{t.errorTitle}</h2>
        <p>{error?.message || t.errorTitle}</p>
        <div className="tp-shopee-detail__error-actions">
          {onRetry && (
            <button type="button" onClick={onRetry} className="tp-btn-secondary">
              {t.tryAgain}
            </button>
          )}
          <LinkComponent
            to={backTargetUrl}
            state={{ fromTab, tab: fromTab }}
            className="tp-btn-primary"
            onClick={handleGoBack}
          >
            {t.backToOrders}
          </LinkComponent>
        </div>
      </div>
    );
  }

  const invoiceData = rawOrder
    ? buildAccountOrderInvoiceModel({
        order: rawOrder,
        groupedOrder,
        user,
        isIndo,
        orderDetail: { ...orderDetail, ...shopee },
        brandLogoUrl: invoiceBrandLogoUrl,
        brandName: invoiceBrandName,
      })
    : null;

  const banner = shopee?.banner || {
    title: t.orderCompleted,
    tone: "success",
    subnote: t.guaranteeNotice,
    isDelivered: true,
  };

  const shippingInfo = shopee?.shippingInfo || {
    courier: "Standard Delivery",
    trackingNumber: orderDetail.order?.code || "-",
    statusText: t.shippingDelivered,
    timestamp: orderDetail.order?.placedAtDisplay || "-",
  };

  const isDigitalOrder = Boolean(shopee?.isDigitalOrder || shippingInfo?.isDigital);
  const isOrderPaid = !banner.isUnpaid && !banner.isCancelled;
  const isCompleted =
    Boolean(banner?.isCompleted) ||
    /complete|selesai/i.test(
      String(orderDetail?.status?.code || rawOrder?.status || banner?.title || "")
    );
  const isDelivered =
    Boolean(banner?.isDelivered) ||
    isCompleted ||
    /delivered|tiba/i.test(
      String(orderDetail?.status?.code || rawOrder?.status || banner?.title || "")
    );
  const isCancelled =
    Boolean(banner?.isCancelled) ||
    /cancel|batal|fail|kadaluarsa|expired/i.test(
      String(orderDetail?.status?.code || rawOrder?.status || banner?.title || "")
    );

  const returnDispute = shopee?.returnDispute || null;
  const hasActiveReturn = Boolean(returnDispute?.isActive);
  const isReturnApproved = Boolean(returnDispute?.isApproved);
  const isRefunded = Boolean(returnDispute?.isRefunded);
  const isReturnRejected = Boolean(returnDispute?.isRejected);
  const hasReturnHistory = Boolean(returnDispute && returnDispute.returnStatus && returnDispute.returnStatus !== "NONE");

  const returnPolicy = shopee?.returnPolicy || null;
  const isReturnExpired = Boolean(returnPolicy?.isReturnExpired);
  const canConfirmReceipt = isOrderPaid && isDelivered && !isCompleted && !hasActiveReturn;
  const canRequestReturn = isOrderPaid && (isDelivered || isCompleted) && !isReturnExpired && !hasReturnHistory;

  const shippingAddress = shopee?.shippingAddress || {
    name: orderDetail.account?.customerName || "Pelanggan",
    phone: orderDetail.account?.customerPhone || "-",
    address: orderDetail.account?.customerAddress || "-",
  };

  const storeProducts = shopee?.storeProducts || {
    storeName: t.store,
    storeSlug: "",
    storeBadge: "Star",
    items: orderDetail.items || [],
    summary: {
      subtotal: orderDetail.summary?.subtotal,
      subtotalDisplay: orderDetail.summary?.subtotalDisplay,
      shipping: orderDetail.summary?.shipping,
      shippingDisplay: orderDetail.summary?.shippingDisplay,
      serviceFee: orderDetail.summary?.serviceFee,
      serviceFeeDisplay: orderDetail.summary?.serviceFeeDisplay,
      discount: orderDetail.summary?.discount,
      discountDisplay: orderDetail.summary?.discountDisplay,
      total: orderDetail.summary?.total,
      totalDisplay: orderDetail.summary?.totalDisplay,
    },
  };

  const orderMeta = shopee?.orderMeta || {
    orderNo: orderDetail.order?.code || "-",
    paymentMethod: orderDetail.payment?.method || "-",
    sellerNote: "",
    timeline: {
      orderPlaced: orderDetail.order?.placedAtDisplay || "-",
      paidAt: "-",
      shippedAt: "-",
      deliveredAt: "-",
    },
  };

  const effectiveWhatsapp =
    storeIdentityData?.data?.whatsapp ||
    storeIdentityData?.data?.phone ||
    storeProducts?.storeWhatsapp ||
    "0895800536593";

  const totalOrderAmount =
    orderDetail?.summary?.total ??
    rawOrder?.totalAmount ??
    orderDetail?.totalAmount ??
    orderDetail?.total ??
    storeProducts?.summary?.total ??
    0;

  const orderPlacedDate =
    orderDetail?.order?.placedAt ||
    rawOrder?.createdAt ||
    orderDetail?.order?.createdAt ||
    null;

  const canonicalOrderStatus = (() => {
    if (fromTab === "returns" || /return|refund|kembali/i.test(String(rawOrder?.status || orderDetail?.status?.code || ""))) {
      return "returns";
    }
    if (banner.isCancelled || fromTab === "cancelled" || /cancel|batal/i.test(String(rawOrder?.status || orderDetail?.status?.code || ""))) {
      return "cancelled";
    }
    if (banner.isUnpaid || fromTab === "unpaid" || /unpaid|pending|belum.*bayar/i.test(String(rawOrder?.status || orderDetail?.status?.code || ""))) {
      return "unpaid";
    }
    if (isCompleted || isDelivered || fromTab === "completed" || /complete|selesai|delivered|tiba/i.test(String(rawOrder?.status || orderDetail?.status?.code || ""))) {
      return "completed";
    }
    if (banner.isShipping || fromTab === "shipping" || /shipped|in_transit|dikirim/i.test(String(rawOrder?.status || orderDetail?.status?.code || ""))) {
      return "shipping";
    }
    return "to_pack";
  })();

  const sellerChatUrl =
    buildStoreWhatsAppUrl({
      whatsappNumber: effectiveWhatsapp,
      orderRef: orderMeta?.orderNo || orderDetail?.order?.code || "",
      storeName: storeProducts?.storeName || "",
      orderDate: orderPlacedDate,
      paymentMethod: orderMeta?.paymentMethod || orderDetail?.payment?.method || "",
      totalAmount: totalOrderAmount,
      items: storeProducts?.items || orderDetail?.items || [],
      isIndo,
      orderStatus: canonicalOrderStatus,
      courier: shippingInfo?.courier || shippingInfo?.courierName,
      trackingNumber: shippingInfo?.trackingNumber,
    }) || shopee?.helpActions?.chatUrl || "https://wa.me/62895800536593";

  const fullShippingAddress = String(shippingAddress?.address || "-");

  return (
    <>
      <div className="tp-shopee-detail">
        {/* Top Header Bar */}
        <header className="tp-shopee-detail__header">
          <LinkComponent
            to={backTargetUrl}
            state={{ fromTab, tab: fromTab }}
            className="tp-shopee-detail__back-btn"
            title={t.backToOrders}
            onClick={handleGoBack}
          >
            <ArrowLeft size={20} />
          </LinkComponent>
          <h1 className="tp-shopee-detail__header-title">{t.title}</h1>
        </header>

        {/* 1. Status Banner */}
        <section className={`tp-shopee-detail__banner tp-shopee-detail__banner--${banner.tone}`}>
          <div className="tp-shopee-detail__banner-main">
            <h2 className="tp-shopee-detail__banner-title">{banner.title}</h2>
          </div>
          <div className="tp-shopee-detail__banner-sub">
            <ShieldCheck size={16} className="tp-shopee-detail__banner-icon" />
            <span className="tp-shopee-detail__banner-text">
              {banner.subnote || t.guaranteeNotice}
            </span>
          </div>
        </section>

        {/* 2. Info Pengiriman */}
        <section
          className={`tp-shopee-detail__card tp-shopee-detail__card--shipping ${
            shippingInfo.isUnpaid ? "tp-shopee-detail__card--shipping-unpaid" : ""
          }`}
          onClick={() => {
            if (shippingInfo.isUnpaid || shippingInfo.isCancelled) return;
            if (onTrack && orderDetail?.actionability?.track) {
              onTrack(orderDetail.actionability.track);
            } else if (onTimeline) {
              onTimeline();
            }
          }}
          style={{ cursor: shippingInfo.isUnpaid || shippingInfo.isCancelled ? "default" : "pointer" }}
        >
          <div className="tp-shopee-detail__card-header-link">
            <div className="tp-shopee-detail__card-heading">
              {isDigitalOrder ? (
                <Download size={17} className="tp-shopee-detail__icon-primary" />
              ) : (
                <Truck size={17} className="tp-shopee-detail__icon-primary" />
              )}
              <h3 className="tp-shopee-detail__card-title">
                {isDigitalOrder
                  ? (isIndo ? "Informasi Pengiriman Digital" : "Digital Delivery Info")
                  : t.shippingInfo}
              </h3>
            </div>
            {!(shippingInfo.isUnpaid || shippingInfo.isCancelled || isDigitalOrder) && (
              <ChevronRight size={16} className="tp-shopee-detail__chevron" />
            )}
          </div>

          <div className="tp-shopee-detail__shipping-courier">
            <span>{shippingInfo.courier}</span>:{" "}
            {/^https?:\/\//i.test(String(shippingInfo.trackingNumber || "").trim()) ? (
              <a
                href={shippingInfo.trackingNumber}
                target="_blank"
                rel="noopener noreferrer"
                className="tp-shopee-detail__live-tracking-link"
                onClick={(e) => e.stopPropagation()}
                title="Buka Peta Pelacakan Langsung Driver"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "4px",
                  padding: "3px 8px",
                  borderRadius: "12px",
                  background: "#034c85",
                  color: "#ffffff",
                  fontSize: "11.5px",
                  fontWeight: 600,
                  textDecoration: "none",
                  marginLeft: "4px",
                }}
              >
                <ExternalLink size={12} />
                <span>{isIndo ? "Lacak Live Driver (Peta)" : "Live Driver Map"}</span>
              </a>
            ) : (
              <span style={{ display: "inline-flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                <strong className="tp-shopee-detail__tracking-code">{shippingInfo.trackingNumber}</strong>
                {shippingInfo.officialTrackingUrl && (
                  <a
                    href={shippingInfo.officialTrackingUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="tp-shopee-detail__live-tracking-link"
                    onClick={(e) => e.stopPropagation()}
                    title={isIndo ? "Lacak di Website Resmi Kurir" : "Track on Official Courier Website"}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "4px",
                      padding: "2px 8px",
                      borderRadius: "10px",
                      background: "rgba(254, 111, 5, 0.15)",
                      color: "#fe6f05",
                      border: "1px solid rgba(254, 111, 5, 0.35)",
                      fontSize: "11px",
                      fontWeight: 600,
                      textDecoration: "none",
                    }}
                  >
                    <ExternalLink size={11} />
                    <span>{isIndo ? `Lacak di Web Resmi ${shippingInfo.courierName || shippingInfo.courier || "Kurir"}` : `Track via ${shippingInfo.courierName || shippingInfo.courier || "Courier"}`}</span>
                  </a>
                )}
              </span>
            )}
          </div>

          <div className="tp-shopee-detail__shipping-status-row">
            <span
              className={`tp-shopee-detail__shipping-bullet ${
                shippingInfo.isDelivered
                  ? "tp-shopee-detail__shipping-bullet--delivered"
                  : shippingInfo.isUnpaid
                    ? "tp-shopee-detail__shipping-bullet--unpaid"
                    : shippingInfo.isCancelled
                      ? "tp-shopee-detail__shipping-bullet--cancelled"
                      : "tp-shopee-detail__shipping-bullet--active"
              }`}
            >
              ●
            </span>
            <div className="tp-shopee-detail__shipping-status-content">
              <p
                className={`tp-shopee-detail__shipping-status-label ${
                  shippingInfo.isUnpaid
                    ? "tp-shopee-detail__shipping-status-label--unpaid"
                    : shippingInfo.isCancelled
                      ? "tp-shopee-detail__shipping-status-label--cancelled"
                      : shippingInfo.isDelivered
                        ? "tp-shopee-detail__shipping-status-label--delivered"
                        : "tp-shopee-detail__shipping-status-label--active"
                }`}
              >
                {shippingInfo.statusText}
              </p>
              {shippingInfo.description && (
                <p className="tp-shopee-detail__shipping-status-desc">{shippingInfo.description}</p>
              )}
              {shippingInfo.timestamp && shippingInfo.timestamp !== "-" && (
                <time className="tp-shopee-detail__shipping-status-time">{shippingInfo.timestamp}</time>
              )}
            </div>
          </div>

          {shippingInfo.isShippingException && !isDigitalOrder && (
            <div
              style={{
                marginTop: "12px",
                padding: "10px 12px",
                borderRadius: "8px",
                backgroundColor: "rgba(254, 111, 5, 0.1)",
                border: "1px solid rgba(254, 111, 5, 0.35)",
                display: "flex",
                flexDirection: "column",
                gap: "8px",
                fontSize: "0.82rem",
                lineHeight: 1.5,
              }}
            >
              <div style={{ display: "flex", alignItems: "flex-start", gap: "8px", color: "#fe6f05", fontWeight: 700 }}>
                <ShieldCheck size={16} style={{ marginTop: "2px", flexShrink: 0 }} />
                <span>
                  {shippingInfo.isReturnedShipment
                    ? (isIndo
                        ? "Paket Retur ke Toko • Dana Anda Aman Dilindungi Proteksi TP"
                        : "Package Returned to Seller • Payment Protected by TP")
                    : (isIndo
                        ? "Kendala Pengantaran Kurir • Masa Garansi Diperpanjang Otomatis"
                        : "Delivery Issue • TP Warranty Extended Automatically")}
                </span>
              </div>
              <p style={{ margin: 0, color: "#cbd5e1" }}>
                {shippingInfo.isReturnedShipment
                  ? (isIndo
                      ? "Paket sedang atau telah dikembalikan ekspedisi ke toko. Tim Admin TP Preneurs sedang merekonsiliasi pesanan ini untuk proses pengembalian dana atau penjadwalan ulang."
                      : "Courier returned the package to the seller store. Admin is reconciling refund or re-delivery.")
                  : (isIndo
                      ? "Kurir mengalami kendala saat pengantaran ke alamat Anda. Dana tetap aman ditahan platform. Silakan hubungi penjual untuk konfirmasi patokan alamat, atau klik 'Konfirmasi Pesanan Diterima' jika paket sebenarnya sudah Anda terima."
                      : "Courier encountered a delivery issue. Your payment remains safely held. Contact seller to verify address details, or click 'Confirm Received' if you already have the package.")}
              </p>
              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                <a
                  href={sellerChatUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "5px",
                    padding: "5px 10px",
                    borderRadius: "6px",
                    backgroundColor: "#034c85",
                    color: "#ffffff",
                    fontSize: "0.78rem",
                    fontWeight: 600,
                    textDecoration: "none",
                  }}
                >
                  <MessageCircle size={13} />
                  <span>{isIndo ? "Konfirmasi Alamat ke Penjual (WA)" : "Verify Address with Seller"}</span>
                </a>
              </div>
            </div>
          )}
        </section>

        {/* 3. Alamat Pengiriman */}
        <section className="tp-shopee-detail__card tp-shopee-detail__card--address">
          <div className="tp-shopee-detail__card-heading">
            <MapPin size={17} className="tp-shopee-detail__icon-primary" />
            <h3 className="tp-shopee-detail__card-title">{t.shippingAddress}</h3>
          </div>
          <div className="tp-shopee-detail__address-content">
            <div className="tp-shopee-detail__address-recipient">
              <strong>{shippingAddress.name}</strong>
              <span className="tp-shopee-detail__address-phone">{shippingAddress.phone}</span>
            </div>
            <p className="tp-shopee-detail__address-text">
              {isAddressExpanded
                ? fullShippingAddress
                : fullShippingAddress.length > 85
                  ? `${fullShippingAddress.slice(0, 85)}... `
                  : fullShippingAddress}
              {fullShippingAddress.length > 85 && (
                <button
                  type="button"
                  className="tp-shopee-detail__inline-expand"
                  onClick={() => setIsAddressExpanded(!isAddressExpanded)}
                >
                  {isAddressExpanded ? t.viewLess : t.view}
                </button>
              )}
            </p>
          </div>
        </section>

        {/* 4. Produk Pesanan yang Dipesan */}
        <section className="tp-shopee-detail__card tp-shopee-detail__card--products">
          <header className="tp-shopee-detail__store-header">
            {storeProducts.storeSlug ? (
              <Link
                to={`/store/${storeProducts.storeSlug}`}
                className="tp-shopee-detail__store-btn"
                title={(t.visitStore || "Kunjungi {{name}}").replace("{{name}}", storeProducts.storeName)}
                aria-label={(t.visitStore || "Kunjungi {{name}}").replace("{{name}}", storeProducts.storeName)}
              >
                <span className="tp-shopee-detail__store-tag">{storeProducts.storeBadge || "Star"}</span>
                <strong className="tp-shopee-detail__store-name">{storeProducts.storeName}</strong>
                <ChevronRight size={14} className="tp-shopee-detail__store-chevron" />
              </Link>
            ) : (
              <span className="tp-shopee-detail__store-btn" style={{ cursor: "default" }}>
                <span className="tp-shopee-detail__store-tag">{storeProducts.storeBadge || "Star"}</span>
                <strong className="tp-shopee-detail__store-name">{storeProducts.storeName}</strong>
              </span>
            )}
          </header>

          <div className="tp-shopee-detail__items-list">
            {(storeProducts.items || []).map((item, idx) => {
              const itemImg = resolveAssetUrl(item.image || item.imageUrl);
              return (
                <div key={item.id || idx} className="tp-shopee-detail__item-row">
                  <div className="tp-shopee-detail__item-thumb">
                    {itemImg ? (
                      <img src={itemImg} alt={item.name} loading="lazy" />
                    ) : (
                      <div className="tp-shopee-detail__item-thumb-fallback">
                        <Package size={22} />
                      </div>
                    )}
                  </div>
                  <div className="tp-shopee-detail__item-info">
                    <h4 className="tp-shopee-detail__item-name" title={item.name}>
                      {item.name}
                    </h4>
                    <div className="tp-shopee-detail__item-variant-row">
                      {item.isDigital ? (
                        <span className="tp-shopee-detail__item-digital-badge">
                          <Download size={11} />
                          <span>{isIndo ? "Produk Digital" : "Digital Product"}</span>
                        </span>
                      ) : (
                        <span className="tp-shopee-detail__item-variant">
                          {item.variant || item.variantLabel || "Standard"}
                        </span>
                      )}
                      <span className="tp-shopee-detail__item-qty">x{item.quantity || item.qty || 1}</span>
                    </div>
                    <div className="tp-shopee-detail__item-price">
                      {formatCurrency(
                        item.price ||
                        item.unitPrice ||
                        (item.lineTotal && item.quantity ? Math.round(item.lineTotal / item.quantity) : 0) ||
                        (storeProducts?.items?.length === 1 && storeProducts?.summary?.subtotal ? storeProducts.summary.subtotal : 0)
                      )}
                    </div>

                    {/* Digital Asset Access Box */}
                    {item.isDigital && (
                      <div className="tp-shopee-detail__item-digital-box">
                        {item.digitalAssetUrl ? (
                          <div className="tp-shopee-detail__item-digital-actions">
                            <a
                              href={item.digitalAssetUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="tp-shopee-detail__btn-download-asset"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <Download size={13} />
                              <span>{isIndo ? "Unduh File Sekarang" : "Download File Now"}</span>
                            </a>
                            <button
                              type="button"
                              className="tp-shopee-detail__btn-copy-asset"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleCopyOrderNo(
                                  item.digitalAssetUrl,
                                  isIndo ? "Tautan unduhan disalin." : "Download link copied."
                                );
                              }}
                              title={isIndo ? "Salin Link Unduhan" : "Copy Download Link"}
                            >
                              <Copy size={12} />
                              <span>{isIndo ? "Salin Link" : "Copy"}</span>
                            </button>
                          </div>
                        ) : (
                          <div className="tp-shopee-detail__item-digital-locked">
                            <Clock size={12} />
                            <span>
                              {isOrderPaid
                                ? isIndo
                                  ? "Tautan file unduhan sedang disiapkan oleh penjual."
                                  : "Download file link is being prepared by the seller."
                                : isIndo
                                  ? "Selesaikan pembayaran untuk membuka akses unduhan file digital."
                                  : "Complete payment to unlock digital file download."}
                            </span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Total Pesanan with breakdown toggle */}
          <div className="tp-shopee-detail__total-summary">
            <div
              className="tp-shopee-detail__total-row"
              role="button"
              tabIndex={0}
              aria-expanded={isPriceBreakdownOpen}
              onClick={() => setIsPriceBreakdownOpen(!isPriceBreakdownOpen)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setIsPriceBreakdownOpen((prev) => !prev);
                }
              }}
            >
              <div className="tp-shopee-detail__total-label">
                <span>{t.totalOrder}:</span>
                <strong className="tp-shopee-detail__total-amount">
                  {storeProducts.summary?.totalDisplay ||
                    orderDetail.summary?.totalDisplay ||
                    formattedTotalPayment}
                </strong>
              </div>
              <button
                type="button"
                className="tp-shopee-detail__breakdown-toggle-btn"
                aria-label="Toggle price breakdown"
              >
                {isPriceBreakdownOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
              </button>
            </div>

            {isPriceBreakdownOpen && (
              <div className="tp-shopee-detail__breakdown-box">
                <div className="tp-shopee-detail__breakdown-line">
                  <span>{t.subtotalProducts}</span>
                  <span>
                    {storeProducts.summary?.subtotalDisplay ||
                      orderDetail.summary?.subtotalDisplay ||
                      formatCurrency(storeProducts.summary?.subtotal || 0)}
                  </span>
                </div>
                <div className="tp-shopee-detail__breakdown-line">
                  <span>{t.shippingFee}</span>
                  <span>
                    {isDigitalOrder
                      ? (isIndo ? "Rp 0 (Bebas Ongkir / Digital)" : "Rp 0 (Free / Digital)")
                      : (storeProducts.summary?.shippingDisplay ||
                          orderDetail.summary?.shippingDisplay ||
                          formatCurrency(storeProducts.summary?.shipping || 0))}
                  </span>
                </div>
                {Number(orderDetail.summary?.serviceFee || 0) > 0 && (
                  <div className="tp-shopee-detail__breakdown-line">
                    <span>{t.serviceFee}</span>
                    <span>
                      {storeProducts.summary?.serviceFeeDisplay ||
                        orderDetail.summary?.serviceFeeDisplay ||
                        formatCurrency(orderDetail.summary?.serviceFee || 0)}
                    </span>
                  </div>
                )}
                {Number(orderDetail.summary?.discount || 0) > 0 && (
                  <div className="tp-shopee-detail__breakdown-line tp-shopee-detail__breakdown-line--discount">
                    <span>{t.discount}</span>
                    <span>
                      -
                      {storeProducts.summary?.discountDisplay ||
                        orderDetail.summary?.discountDisplay ||
                        formatCurrency(orderDetail.summary?.discount || 0)}
                    </span>
                  </div>
                )}
                <div className="tp-shopee-detail__breakdown-line tp-shopee-detail__breakdown-line--final">
                  <strong>{t.totalPayment}</strong>
                  <strong className="tp-shopee-detail__highlight-price">
                    {storeProducts.summary?.totalDisplay ||
                      orderDetail.summary?.totalDisplay ||
                      formattedTotalPayment}
                  </strong>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Jaminan & Kebijakan Pengembalian / Status Pengajuan Pengembalian */}
        {isOrderPaid &&
          (isDelivered || isCompleted || shippingInfo.isShippingException) &&
          (hasReturnHistory ? (
            <ReturnDisputeCard
              dispute={returnDispute}
              role="buyer"
              isIndo={isIndo}
              storeLabel={storeProducts.storeName || ""}
              onInputShipping={() => setShowShippingModal(true)}
              onRespondOffer={handleRespondPartialOffer}
              onSubmitInfo={() => setShowAdditionalEvidenceModal(true)}
              isSubmitting={isSubmittingOffer}
              actions={
                <>
                  <button
                    type="button"
                    className="tp-dispute-btn tp-dispute-btn--orange-outline"
                    onClick={() => setShowReturnModal(true)}
                  >
                    <RotateCcw size={15} />
                    <span>{isIndo ? "Lihat Detail Status" : "View Return Details"}</span>
                  </button>
                  {returnDispute?.returnStatus === "WAITING_RETURN_SHIPPING" && !returnDispute?.returnTrackingNumber && (
                    <button
                      type="button"
                      className="tp-dispute-btn is-primary"
                      onClick={() => setShowShippingModal(true)}
                    >
                      <Truck size={15} />
                      <span>{isIndo ? "Input Resi Retur" : "Enter Tracking"}</span>
                    </button>
                  )}
                  {returnDispute?.returnStatus === "NEED_MORE_INFO" &&
                    String(returnDispute?.returnAdminInfoTarget || "").toUpperCase() === "BUYER" && (
                      <button
                        type="button"
                        className="tp-dispute-btn is-primary"
                        onClick={() => setShowAdditionalEvidenceModal(true)}
                      >
                        <FileText size={15} />
                        <span>{isIndo ? "Unggah Bukti Tambahan" : "Submit Additional Proof"}</span>
                      </button>
                    )}
                  <a
                    href={buildStoreWhatsAppUrl({
                      whatsappNumber: storeProducts.storeWhatsapp || effectiveWhatsapp,
                      orderRef: orderMeta.orderNo,
                      storeName: storeProducts.storeName,
                      orderDate: orderPlacedDate || orderDetail?.order?.placedAt,
                      paymentMethod: orderMeta.paymentMethod,
                      totalAmount: totalOrderAmount || storeProducts.summary?.total,
                      items: storeProducts.items,
                      isIndo,
                      orderStatus: "returns",
                      returnReason: returnDispute.returnReason,
                      returnNotes: returnDispute.returnNotes,
                    })}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="tp-dispute-btn tp-dispute-btn--wa-outline"
                  >
                    <MessageCircle size={15} />
                    <span>{isIndo ? "Hubungi Toko (WA)" : "Contact Store (WA)"}</span>
                  </a>
                </>
              }
            />
          ) : (
            <section className="tp-shopee-detail__card tp-shopee-detail__guarantee-card">
              <div className="tp-shopee-detail__guarantee-head">
                <h3 className="tp-shopee-detail__guarantee-title">
                  <ShieldCheck size={18} style={{ color: "var(--tp-navy, #034c85)" }} />
                  <span>
                    {isIndo ? "Jaminan & Kebijakan Pengembalian" : "Return & Guarantee Policy"}
                  </span>
                </h3>
                <span
                  className={`tp-shopee-detail__guarantee-badge ${
                    isReturnExpired ? "tp-shopee-detail__guarantee-badge--expired" : ""
                  }`}
                >
                  {shippingInfo.isShippingException
                    ? isIndo
                      ? "Garansi Diperpanjang (Rekonsiliasi)"
                      : "Warranty Extended (Reconciling)"
                    : isReturnExpired
                    ? isIndo
                      ? "Masa Garansi Berakhir"
                      : "Return Window Expired"
                    : isIndo
                    ? "Proteksi TP Aktif (7 Hari)"
                    : "Active TP Protection (7 Days)"}
                </span>
              </div>

              <div className="tp-shopee-detail__guarantee-body">
                  <div className="tp-shopee-detail__guarantee-row">
                    <Clock size={14} style={{ color: "#fe6f05", marginTop: "3px", flexShrink: 0 }} />
                    <span>
                      {isIndo
                        ? "Dana pembeli ditahan aman oleh TP Preneurs hingga pesanan dipastikan diterima dalam kondisi baik."
                        : "Buyer payment is held securely by TP Preneurs until the order is verified in good condition."}
                    </span>
                  </div>

                  {shippingInfo.isShippingException ? (
                    <div className="tp-shopee-detail__guarantee-notice">
                      <ShieldCheck size={14} style={{ color: "#fe6f05", marginTop: "2px", flexShrink: 0 }} />
                      <span>
                        {isIndo
                          ? "Batas waktu penyelesaian otomatis dibekukan (paused) selama proses rekonsiliasi pengiriman berlangsung agar hak Anda sebagai pembeli tetap terlindungi 100%."
                          : "Automatic completion timer is paused during shipping reconciliation so your buyer protection remains 100% intact."}
                      </span>
                    </div>
                  ) : isReturnExpired ? (
                    <div className="tp-shopee-detail__guarantee-notice tp-shopee-detail__guarantee-notice--expired">
                      <CheckCircle2 size={14} style={{ color: "#64748b", marginTop: "2px", flexShrink: 0 }} />
                      <span>
                        {isIndo
                          ? "Batas waktu pengajuan pengembalian (7 hari) telah berakhir. Pesanan ini telah selesai secara penuh dan dana telah diteruskan ke saldo toko."
                          : "The 7-day return request deadline has passed. This order is fully finalized and funds have been released to the store."}
                      </span>
                    </div>
                  ) : (
                    <div className="tp-shopee-detail__guarantee-notice">
                      <ShieldCheck size={14} style={{ color: "#fe6f05", marginTop: "2px", flexShrink: 0 }} />
                      <span>
                        {isIndo
                          ? `Pengajuan komplain atau retur barang/dana dapat dilakukan maksimal hingga ${returnPolicy?.returnDeadlineDisplay || "7 hari sejak barang tiba"}.`
                          : `Return and refund requests are allowed within ${returnPolicy?.returnDeadlineDisplay ? `until ${returnPolicy.returnDeadlineDisplay}` : "7 days after delivery"}.`}
                      </span>
                    </div>
                  )}

                  <div className="tp-shopee-detail__guarantee-subtext">
                    <CheckCircle2 size={13} style={{ color: "var(--tp-navy, #034c85)", marginTop: "2px", flexShrink: 0 }} />
                    <span>
                      {isIndo
                        ? "Jika Anda tidak mengajukan komplain dalam batas waktu, sistem otomatis menyelesaikan transaksi dan melepaskan dana ke saldo penjual."
                        : "If you do not request a return within the window or click 'Order Received', the system automatically completes the transaction and releases funds to the seller."}
                    </span>
                  </div>
              </div>
            </section>
          ))}

        {/* 5. Butuh Bantuan? */}
        <section className="tp-shopee-detail__card tp-shopee-detail__card--help">
          <h3 className="tp-shopee-detail__card-title tp-shopee-detail__card-title--pad">
            {t.needHelp}
          </h3>
          <div className="tp-shopee-detail__help-list">
            {!isDigitalOrder && canRequestReturn && (
              <button
                type="button"
                onClick={() => setShowReturnModal(true)}
                className="tp-shopee-detail__help-item"
                style={{ width: "100%", background: "none", border: "none", cursor: "pointer", textAlign: "left" }}
              >
                <div className="tp-shopee-detail__help-left">
                  <RotateCcw size={17} className="tp-shopee-detail__help-icon" style={{ color: "#fe6f05" }} />
                  <span>{t.requestReturn}</span>
                </div>
                <ChevronRight size={16} className="tp-shopee-detail__chevron" />
              </button>
            )}

            <a
              href={sellerChatUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="tp-shopee-detail__help-item"
              title={`WhatsApp ${storeProducts.storeName}`}
            >
              <div className="tp-shopee-detail__help-left">
                <MessageCircle size={17} className="tp-shopee-detail__help-icon" />
                <span>{t.contactSeller}</span>
              </div>
              <ChevronRight size={16} className="tp-shopee-detail__chevron" />
            </a>

            <Link
              to={`/contact-us?topic=order&ref=${encodeURIComponent(orderMeta.orderNo)}`}
              className="tp-shopee-detail__help-item"
            >
              <div className="tp-shopee-detail__help-left">
                <Headphones size={17} className="tp-shopee-detail__help-icon" />
                <span>{t.customerService}</span>
              </div>
              <ChevronRight size={16} className="tp-shopee-detail__chevron" />
            </Link>
          </div>
        </section>

        {/* 6. No. Pesanan & Linimasa */}
        <section className="tp-shopee-detail__card tp-shopee-detail__card--meta">
          <div className="tp-shopee-detail__meta-row">
            <span className="tp-shopee-detail__meta-label">{t.orderNo}</span>
            <div className="tp-shopee-detail__meta-val-copy">
              <strong
                className="tp-shopee-detail__order-num"
                title={orderMeta.rawOrderNo ? `Invoice: ${orderMeta.rawOrderNo}` : orderMeta.orderNo}
              >
                {orderMeta.orderNo}
              </strong>
              <button
                type="button"
                className="tp-shopee-detail__copy-pill"
                title={t.copy}
                onClick={() => handleCopyOrderNo(orderMeta.orderNo)}
              >
                {t.copy}
              </button>
            </div>
          </div>

          {/* Synchronized Gateway Order ID / Reference (Duitku) */}
          {Boolean(
            orderMeta.gatewayOrderId &&
            orderMeta.gatewayOrderId !== orderMeta.orderNo &&
            !/^STORE-IDEMP-/i.test(orderMeta.gatewayOrderId) &&
            !/^STORE-\d+/i.test(orderMeta.gatewayOrderId)
          ) && (
            <div className="tp-shopee-detail__meta-row tp-shopee-detail__meta-row--sub">
              <div className="tp-shopee-detail__meta-label-group">
                <span className="tp-shopee-detail__meta-label">{t.gatewayOrderId}</span>
                <span className="tp-shopee-detail__meta-hint">{t.gatewayOrderHint}</span>
              </div>
              <div className="tp-shopee-detail__meta-val-copy">
                <span className="tp-shopee-detail__gateway-id">
                  {orderMeta.gatewayOrderId}
                </span>
                <button
                  type="button"
                  className="tp-shopee-detail__copy-pill"
                  title={t.copy}
                  onClick={() =>
                    handleCopyOrderNo(
                      orderMeta.gatewayOrderId,
                      t.gatewayOrderCopied
                    )
                  }
                >
                  {t.copy}
                </button>
              </div>
            </div>
          )}

          <div className="tp-shopee-detail__meta-row">
            <span className="tp-shopee-detail__meta-label">{t.paymentMethod}</span>
            <div className="tp-shopee-detail__meta-val-wrap">
              <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: "2px" }}>
                <span className="tp-shopee-detail__meta-val">{orderMeta.paymentMethod}</span>
                {(String(orderMeta.paymentMethod || "").toLowerCase().includes("duitku") ||
                  String(orderMeta.paymentMethod || "").toLowerCase().includes("ipaymu") ||
                  isIpaymuOrder) && (
                  <span style={{ fontSize: "0.72rem", color: isOrderPaid ? "#22c55e" : "#94a3b8" }}>
                    {(() => {
                      const gw =
                        isIpaymuOrder ||
                        String(orderMeta.paymentMethod || "").toLowerCase().includes("ipaymu")
                          ? "iPaymu"
                          : "Duitku";
                      return isOrderPaid
                        ? isIndo
                          ? `✓ Terverifikasi otomatis via ${gw} Gateway`
                          : `✓ Auto-verified via ${gw} Gateway`
                        : isIndo
                          ? `Verifikasi otomatis ${gw} (tanpa unggah struk manual)`
                          : `Automated ${gw} verification (no manual receipt needed)`;
                    })()}
                  </span>
                )}
              </div>
              {banner.isUnpaid && (
                <button
                  type="button"
                  className="tp-shopee-detail__change-payment-btn"
                  onClick={() => setShowChangePaymentModal(true)}
                  title={t.changePaymentMethod}
                >
                  <CreditCard size={13} />
                  <span>{t.changeMethod}</span>
                </button>
              )}
            </div>
          </div>

          {orderMeta.sellerNote && (
            <div className="tp-shopee-detail__meta-row">
              <span className="tp-shopee-detail__meta-label">{t.sellerNote}</span>
              <span className="tp-shopee-detail__meta-val">{orderMeta.sellerNote}</span>
            </div>
          )}

          <div className="tp-shopee-detail__meta-row">
            <span className="tp-shopee-detail__meta-label">
              {isCancelled
                ? t.cancellationReceipt
                : isRefunded
                  ? t.refundReceipt
                  : t.invoice}
            </span>
            <button
              type="button"
              className="tp-shopee-detail__invoice-link"
              onClick={() => {
                if (invoiceData) {
                  setShowInvoiceModal(true);
                } else if (onInvoice) {
                  onInvoice(orderDetail.actionability?.invoice);
                } else if (onPrint) {
                  onPrint();
                } else {
                  window.print();
                }
              }}
            >
              <span>{t.view}</span>
              <ChevronRight size={14} />
            </button>
          </div>

          {/* Timestamps */}
          {isTimestampsOpen && (
            <div className="tp-shopee-detail__timestamps-box">
              <div className="tp-shopee-detail__meta-row">
                <span className="tp-shopee-detail__meta-label">{t.orderTime}</span>
                <span className="tp-shopee-detail__meta-val">{orderMeta.timeline?.orderPlaced || "-"}</span>
              </div>
              {orderMeta.timeline?.paidAt && (
                <div className="tp-shopee-detail__meta-row">
                  <span className="tp-shopee-detail__meta-label">{t.paymentTime}</span>
                  <span className="tp-shopee-detail__meta-val">{orderMeta.timeline.paidAt}</span>
                </div>
              )}
              {orderMeta.timeline?.shippedAt && (
                <div className="tp-shopee-detail__meta-row">
                  <span className="tp-shopee-detail__meta-label">{t.shippingTime}</span>
                  <span className="tp-shopee-detail__meta-val">{orderMeta.timeline.shippedAt}</span>
                </div>
              )}
              {orderMeta.timeline?.deliveredAt && (
                <div className="tp-shopee-detail__meta-row">
                  <span className="tp-shopee-detail__meta-label">{t.completedTime}</span>
                  <span className="tp-shopee-detail__meta-val">{orderMeta.timeline.deliveredAt}</span>
                </div>
              )}
              {orderMeta.timeline?.cancelledAt && (
                <div className="tp-shopee-detail__meta-row">
                  <span className="tp-shopee-detail__meta-label">{t.cancelledTime}</span>
                  <span className="tp-shopee-detail__meta-val">{orderMeta.timeline.cancelledAt}</span>
                </div>
              )}
            </div>
          )}

          <div className="tp-shopee-detail__expand-wrap">
            <button
              type="button"
              className="tp-shopee-detail__expand-btn"
              onClick={() => setIsTimestampsOpen(!isTimestampsOpen)}
            >
              <span>{isTimestampsOpen ? t.viewLess : t.viewAll}</span>
              {isTimestampsOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
            </button>
          </div>
        </section>

        {/* 7. Kamu Mungkin Juga Suka */}
        <ProductRecommendationGrid isIndo={isIndo} />

        {/* 8. Bottom Sticky Action Bar */}
        <div className="tp-shopee-detail__bottom-bar">
          {Boolean(isCancelled) && (() => {
            const handleBuyAgain = async () => {
              if (isBuyingAgain) return;
              setIsBuyingAgain(true);
              try {
                const itemsToBuy = Array.isArray(storeProducts?.items) && storeProducts.items.length > 0
                  ? storeProducts.items
                  : Array.isArray(orderDetail?.items)
                    ? orderDetail.items
                    : [];
                const validItems = itemsToBuy.filter((it) => Number(it.productId) > 0);
                if (validItems.length > 0) {
                  for (const it of validItems) {
                    await addToCart(Number(it.productId), Math.max(1, Number(it.quantity || it.qty) || 1), {
                      name: it.name,
                      price: Number(it.unitPrice || it.price) || 0,
                      imageUrl: it.image || null,
                      variantKey: it.variantKey || null,
                      variantLabel: it.variant || it.variantLabel || null,
                      variantSelections: Array.isArray(it.variantSelections) ? it.variantSelections : undefined,
                    });
                  }
                  toast.success(
                    isIndo ? "Produk ditambahkan ke keranjang." : "Items added to cart."
                  );
                  navigate("/cart");
                } else if (itemsToBuy[0]?.slug) {
                  navigate(`/product/${itemsToBuy[0].slug}`);
                } else {
                  navigate("/cart");
                }
              } catch (err) {
                console.error("Failed to buy again:", err);
                toast.error(
                  err?.response?.data?.message ||
                    (isIndo
                      ? "Produk tidak dapat ditambahkan otomatis. Silakan pilih ulang di halaman produk."
                      : "Could not add items automatically. Please re-select on the product page.")
                );
              } finally {
                setIsBuyingAgain(false);
              }
            };

            return (
              <button
                type="button"
                onClick={handleBuyAgain}
                disabled={isBuyingAgain}
                className="tp-shopee-detail__btn-outline inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
              >
                {isBuyingAgain ? t.addingToCart : t.buyAgain}
              </button>
            );
          })()}

          {/* Action: Pesanan Diterima (Confirmation) */}
          {canConfirmReceipt && onConfirmReceipt && (
            <button
              type="button"
              onClick={() => setShowConfirmReceiptModal(true)}
              disabled={isConfirmingReceipt}
              className="tp-shopee-detail__btn-orange inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
              style={{ backgroundColor: "#034c85", borderColor: "#034c85" }}
            >
              {isConfirmingReceipt ? (
                <>
                  <Loader2 size={14} className="tp-spin" />
                  <span>{isIndo ? "Memproses..." : "Processing..."}</span>
                </>
              ) : (
                <>
                  <CheckCircle2 size={14} />
                  <span>{isIndo ? "Konfirmasi Pesanan Diterima" : "Confirm Order Received"}</span>
                </>
              )}
            </button>
          )}

          {/* Action: Ajukan Pengembalian (Return Request) */}
          {canRequestReturn && (
            <button
              type="button"
              onClick={() => setShowReturnModal(true)}
              className="tp-shopee-detail__btn-outline inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
              style={{ borderColor: "#fe6f05", color: "#fe6f05", fontWeight: 600 }}
            >
              <RotateCcw size={14} />
              <span>{isIndo ? "Ajukan Pengembalian" : "Request Return"}</span>
            </button>
          )}

          {hasReturnHistory && (
            <button
              type="button"
              onClick={() => setShowReturnModal(true)}
              className="tp-shopee-detail__btn-outline inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
              style={{
                borderColor: "#fe6f05",
                color: "#fe6f05",
                backgroundColor: "rgba(254, 111, 5, 0.08)",
                fontWeight: 600,
              }}
            >
              <RotateCcw size={14} />
              <span>{isIndo ? "Status Pengembalian" : "Return Status"}</span>
            </button>
          )}

          {banner.isUnpaid && orderDetail.actionability?.cancelOrder?.enabled && (
            <button
              type="button"
              onClick={() => setShowCancelModal(true)}
              disabled={isCancelling}
              className="tp-shopee-detail__btn-outline tp-shopee-detail__btn-outline--danger"
            >
              {isCancelling ? (
                <>
                  <Loader2 size={14} className="tp-spin" />
                  <span>{t.cancelling}</span>
                </>
              ) : (
                <span>{t.cancelOrder}</span>
              )}
            </button>
          )}

          {banner.isUnpaid && (
            <button
              type="button"
              onClick={() => setShowChangePaymentModal(true)}
              className="tp-shopee-detail__btn-outline tp-shopee-detail__btn-outline--change inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
              title={t.changePaymentMethod}
            >
              <CreditCard size={15} className="shrink-0" />
              <span className="whitespace-nowrap">{t.changeMethod}</span>
            </button>
          )}

          {banner.isUnpaid && (orderDetail.actionability?.payment?.url || orderDetail.actionability?.payment?.path || onPayNow) ? (
            <button
              type="button"
              onClick={() => {
                const hasIpaymuDirect = Boolean(
                  groupedOrder?.ipaymuDirectInstruction ||
                    groupedOrder?.collection?.ipaymuDirectInstruction
                );
                if (hasIpaymuDirect && onPayNow) {
                  onPayNow();
                  return;
                }
                const payUrl = orderDetail.actionability?.payment?.url;
                if (payUrl && /^https?:\/\//i.test(payUrl)) {
                  window.location.href = payUrl;
                } else if (onPayNow) {
                  onPayNow();
                } else if (orderDetail.actionability?.payment?.path) {
                  if (/^https?:\/\//i.test(orderDetail.actionability.payment.path)) {
                    window.location.href = orderDetail.actionability.payment.path;
                  } else {
                    navigate(orderDetail.actionability.payment.path);
                  }
                }
              }}
              disabled={isPaying}
              className="tp-shopee-detail__btn-orange"
            >
              {isPaying ? t.paying : t.payNow}
            </button>
          ) : (isDelivered || isCompleted) ? (
            (() => {
              const targetPid =
                orderDetail.items?.find((it) => !it.isReviewed && Number(it.productId) > 0)?.productId ||
                orderDetail.items?.find((it) => Number(it.productId) > 0)?.productId ||
                null;
              const isOrderFullyReviewed =
                orderDetail.isReviewed ||
                (Array.isArray(orderDetail.items) &&
                  orderDetail.items.length > 0 &&
                  orderDetail.items.every((it) => it.isReviewed));

              if (isOrderFullyReviewed) {
                return (
                  <LinkComponent
                    to={`/user/my-reviews?tab=reviewed${targetPid ? `&productId=${targetPid}` : ""}`}
                    className="tp-shopee-detail__btn-outline inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    {t.viewReview}
                  </LinkComponent>
                );
              }

              return (
                <LinkComponent
                  to={`/user/my-reviews${targetPid ? `?productId=${targetPid}` : ""}`}
                  className="tp-shopee-detail__btn-orange inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  {t.review}
                </LinkComponent>
              );
            })()
          ) : !banner.isCancelled && isOrderPaid ? (
            <button
              type="button"
              onClick={() => {
                if (onTrack && orderDetail?.actionability?.track) {
                  onTrack(orderDetail.actionability.track);
                } else if (shippingInfo?.officialTrackingUrl) {
                  window.open(shippingInfo.officialTrackingUrl, "_blank", "noopener,noreferrer");
                } else if (onTimeline) {
                  onTimeline();
                } else {
                  const target = document.querySelector(".tp-shopee-detail__card--shipping");
                  target?.scrollIntoView({ behavior: "smooth", block: "center" });
                }
              }}
              className="tp-shopee-detail__btn-orange"
              title={isIndo ? "Lacak Pengiriman Pesanan" : "Track Order Shipment"}
            >
              <Truck size={15} style={{ marginRight: 6 }} />
              <span>{t.track}</span>
            </button>
          ) : null}
        </div>
      </div>

      <AccountOrderInvoicePrint invoiceData={invoiceData} />

      <AccountOrderInvoiceModal
        isOpen={showInvoiceModal}
        onClose={() => setShowInvoiceModal(false)}
        invoiceData={invoiceData}
      />

      {showCancelModal && (
        <div
          className="tp-cancel-modal-backdrop"
          onClick={() => setShowCancelModal(false)}
        >
          <div
            className="tp-cancel-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="cancel-order-modal-title"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Top row: Warning Icon Badge & Close Button */}
            <div className="tp-cancel-modal__header">
              <div className="tp-cancel-modal__icon-badge">
                <AlertTriangle size={22} className="tp-cancel-modal__alert-svg" />
              </div>
              <button
                type="button"
                className="tp-cancel-modal__close-btn"
                onClick={() => setShowCancelModal(false)}
                aria-label="Tutup"
              >
                <X size={18} />
              </button>
            </div>

            {/* Content: Title, Order Context, Explanation */}
            <div className="tp-cancel-modal__content">
              <h3 id="cancel-order-modal-title" className="tp-cancel-modal__title">
                {t.cancelModalTitle}
              </h3>

              {orderMeta?.orderNo && (
                <div className="tp-cancel-modal__order-badge">
                  <span className="tp-cancel-modal__order-label">{t.orderNo}:</span>
                  <strong className="tp-cancel-modal__order-code">{orderMeta.orderNo}</strong>
                </div>
              )}

              <p className="tp-cancel-modal__desc">{t.cancelModalBody}</p>
            </div>

            {/* Actions: Back (Kembali) & Confirm (Ya, Batalkan Pesanan) */}
            <div className="tp-cancel-modal__actions">
              <button
                type="button"
                className="tp-cancel-modal__btn-back"
                onClick={() => setShowCancelModal(false)}
                disabled={isCancelling}
              >
                {t.cancelModalBack}
              </button>
              <button
                type="button"
                className="tp-cancel-modal__btn-confirm"
                disabled={isCancelling}
                onClick={async () => {
                  setShowCancelModal(false);
                  if (onCancelOrder) await onCancelOrder();
                }}
              >
                {isCancelling ? (
                  <>
                    <Loader2 size={16} className="tp-spin" />
                    <span>{t.cancelling}</span>
                  </>
                ) : (
                  <span>{t.cancelModalConfirm}</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {showConfirmReceiptModal && (
        <div
          className="tp-cancel-modal-backdrop"
          onClick={() => setShowConfirmReceiptModal(false)}
        >
          <div
            className="tp-cancel-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="tp-confirm-receipt-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="tp-cancel-modal__icon">
              <CheckCircle2 size={24} style={{ color: "#034c85" }} />
            </div>
            <h3 id="tp-confirm-receipt-title" className="tp-cancel-modal__title">
              {isIndo ? "Konfirmasi Pesanan Diterima" : "Confirm Order Received"}
            </h3>
            <p className="tp-cancel-modal__desc">
              {isIndo
                ? "Apakah Anda yakin telah menerima semua produk pesanan ini dalam kondisi baik? Setelah dikonfirmasi, status pesanan akan selesai dan dana penjualan akan diteruskan ke Saldo Tersedia penjual."
                : "Are you sure you have received all items in good condition? Once confirmed, the order is marked as completed and funds will be released to the seller's available balance."}
            </p>
            <div className="tp-cancel-modal__actions">
              <button
                type="button"
                className="tp-cancel-modal__btn-back"
                onClick={() => setShowConfirmReceiptModal(false)}
                disabled={isConfirmingReceipt}
              >
                {isIndo ? "Batal" : "Cancel"}
              </button>
              <button
                type="button"
                className="tp-cancel-modal__btn-confirm"
                style={{ backgroundColor: "#034c85", borderColor: "#034c85" }}
                disabled={isConfirmingReceipt}
                onClick={async () => {
                  setShowConfirmReceiptModal(false);
                  if (onConfirmReceipt) await onConfirmReceipt();
                }}
              >
                {isConfirmingReceipt ? (
                  <>
                    <Loader2 size={16} className="tp-spin" />
                    <span>{isIndo ? "Memproses..." : "Processing..."}</span>
                  </>
                ) : (
                  <span>{isIndo ? "Ya, Pesanan Diterima" : "Yes, Order Received"}</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {showReturnModal && (
        <div
          className="tp-cancel-modal-backdrop"
          onClick={() => setShowReturnModal(false)}
        >
          <div
            className="tp-cancel-modal tp-return-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="tp-return-modal-title"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Sticky Header */}
            <div className="tp-return-modal__head">
              <div className="tp-return-modal__head-left">
                <div className="tp-cancel-modal__icon-badge">
                  <RotateCcw size={20} />
                </div>
                <div style={{ minWidth: 0 }}>
                  <h3 id="tp-return-modal-title" className="tp-return-modal__head-title">
                    {hasReturnHistory
                      ? (isIndo ? "Status Pengembalian" : "Return Status")
                      : (isIndo ? "Ajukan Pengembalian" : "Request Return & Refund")}
                  </h3>
                  <p className="tp-return-modal__head-sub">
                    {t.orderNo}: {orderMeta.orderNo}
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="tp-cancel-modal__close-btn"
                onClick={() => setShowReturnModal(false)}
                aria-label={isIndo ? "Tutup modal" : "Close modal"}
              >
                <X size={18} />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="tp-return-modal__body">
              {hasReturnHistory ? (
                (() => {
                  const statusMeta = getReturnStatusMeta(returnDispute?.returnStatus, "buyer", isIndo);
                  const steps = buildReturnSteps(returnDispute, isIndo);
                  const requestedTime = formatDisputeTime(returnDispute?.returnRequestedAt, isIndo);
                  const sellerTime = formatDisputeTime(returnDispute?.returnSellerRespondedAt, isIndo);
                  const adminTime = formatDisputeTime(returnDispute?.returnAdminDecidedAt, isIndo);

                  return (
                    <>
                      <div className={`tp-dispute-summary is-${statusMeta.tone}`}>
                        <div style={{ display: "flex", flexDirection: "column", gap: "4px", width: "100%" }}>
                          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "8px" }}>
                            <strong style={{ fontSize: "0.88rem" }}>{statusMeta.pillLabel}</strong>
                            {requestedTime && (
                              <span style={{ fontSize: "0.72rem", opacity: 0.85 }}>{requestedTime}</span>
                            )}
                          </div>
                          <span style={{ fontSize: "0.8rem", lineHeight: 1.45 }}>{statusMeta.summaryText}</span>
                        </div>
                      </div>

                      <div className="tp-dispute-steps">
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

                      <div className="tp-dispute-metrics" style={{ gridTemplateColumns: "1fr" }}>
                        <div className="tp-dispute-metric">
                          <span className="tp-dispute-metric__label">{isIndo ? "Alasan Komplain" : "Complaint Reason"}</span>
                          <strong className="tp-dispute-metric__val">{returnDispute.returnReason || "-"}</strong>
                        </div>
                        <div className="tp-dispute-metric">
                          <span className="tp-dispute-metric__label">{isIndo ? "Solusi Diajukan" : "Requested Solution"}</span>
                          <strong className="tp-dispute-metric__val">
                            {getReturnSolutionLabel(returnDispute.returnSolutionType, isIndo)}
                          </strong>
                        </div>
                        <div className="tp-dispute-metric">
                          <span className="tp-dispute-metric__label">{isIndo ? "Rekening Refund" : "Refund Account"}</span>
                          <strong className="tp-dispute-metric__val">{returnDispute.returnBankDetails || "-"}</strong>
                        </div>
                      </div>

                      {(returnDispute.returnNotes || returnDispute.returnSellerNotes || returnDispute.returnAdminNotes) && (
                        <div className="tp-dispute-notes">
                          {returnDispute.returnNotes ? (
                            <div className="tp-dispute-note">
                              <div className="tp-dispute-note__head">
                                <span className="tp-dispute-note__role">{isIndo ? "Catatan Anda (Pembeli)" : "Your Note (Buyer)"}</span>
                                {requestedTime && <span className="tp-dispute-note__time">{requestedTime}</span>}
                              </div>
                              <p className="tp-dispute-note__text">{returnDispute.returnNotes}</p>
                            </div>
                          ) : null}
                          {returnDispute.returnSellerNotes ? (
                            <div className="tp-dispute-note is-seller">
                              <div className="tp-dispute-note__head">
                                <span className="tp-dispute-note__role">{isIndo ? "Tanggapan / Sanggahan Toko" : "Store Response"}</span>
                                {sellerTime && <span className="tp-dispute-note__time">{sellerTime}</span>}
                              </div>
                              <p className="tp-dispute-note__text">{returnDispute.returnSellerNotes}</p>
                            </div>
                          ) : null}
                          {returnDispute.returnAdminNotes ? (
                            <div className="tp-dispute-note is-admin">
                              <div className="tp-dispute-note__head">
                                <span className="tp-dispute-note__role">{isIndo ? "Keputusan Mediasi Admin" : "Admin Arbitration Decision"}</span>
                                {adminTime && <span className="tp-dispute-note__time">{adminTime}</span>}
                              </div>
                              <p className="tp-dispute-note__text">{returnDispute.returnAdminNotes}</p>
                            </div>
                          ) : null}
                        </div>
                      )}
                    </>
                  );
                })()
              ) : (
                <>
                  <div className="tp-return-alert">
                    <strong>{isIndo ? "Batas Waktu: " : "Deadline: "}</strong>
                    {isIndo
                      ? "Pengajuan hanya dapat dilakukan maksimal 7 hari setelah pesanan diterima."
                      : "Requests can be submitted up to 7 days after delivery."}
                  </div>

                  {returnSubmitError ? (
                    <div className="tp-return-error">{returnSubmitError}</div>
                  ) : null}

                  <div className="tp-return-field">
                    <label className="tp-return-label" htmlFor="tp-return-reason">
                      {isIndo ? "Alasan Pengembalian" : "Reason for Return"}
                    </label>
                    <select
                      id="tp-return-reason"
                      className="tp-return-control"
                      value={returnReason}
                      onChange={(e) => setReturnReason(e.target.value)}
                    >
                      <option value="DAMAGED">
                        {isIndo ? "Barang rusak / cacat saat diterima" : "Item damaged or defective upon arrival"}
                      </option>
                      <option value="NOT_MATCH">
                        {isIndo ? "Produk tidak sesuai foto / deskripsi" : "Product doesn't match photo/description"}
                      </option>
                      <option value="INCOMPLETE">
                        {isIndo ? "Jumlah barang kurang / tidak lengkap" : "Incomplete package / missing items"}
                      </option>
                      <option value="WRONG_ITEM">
                        {isIndo ? "Salah kirim barang / beda varian" : "Wrong item or different variant received"}
                      </option>
                      <option value="OTHER">
                        {isIndo ? "Kendala pengiriman lainnya" : "Other shipping issue"}
                      </option>
                    </select>
                  </div>

                  <div className="tp-return-field">
                    <span className="tp-return-label">
                      {isIndo ? "Solusi yang Dipilih" : "Preferred Solution"}
                    </span>
                    <div className="tp-return-solution-grid">
                      <label
                        className={`tp-return-solution-card ${
                          returnSolutionType === "REFUND_ONLY" ? "is-selected" : ""
                        }`}
                      >
                        <input
                          type="radio"
                          name="solutionType"
                          value="REFUND_ONLY"
                          checked={returnSolutionType === "REFUND_ONLY"}
                          onChange={() => setReturnSolutionType("REFUND_ONLY")}
                        />
                        <div>
                          <strong>{isIndo ? "Dana Saja" : "Refund Only"}</strong>
                          <small>{isIndo ? "Tanpa kirim balik barang" : "No return shipment"}</small>
                        </div>
                      </label>
                      <label
                        className={`tp-return-solution-card ${
                          returnSolutionType === "RETURN_AND_REFUND" ? "is-selected" : ""
                        }`}
                      >
                        <input
                          type="radio"
                          name="solutionType"
                          value="RETURN_AND_REFUND"
                          checked={returnSolutionType === "RETURN_AND_REFUND"}
                          onChange={() => setReturnSolutionType("RETURN_AND_REFUND")}
                        />
                        <div>
                          <strong>{isIndo ? "Barang & Dana" : "Return & Refund"}</strong>
                          <small>{isIndo ? "Kirim barang balik ke toko" : "Ship item back to store"}</small>
                        </div>
                      </label>
                    </div>
                  </div>

                  <div className="tp-return-field">
                    <label className="tp-return-label" htmlFor="tp-return-bank">
                      {isIndo ? "Rekening / E-Wallet Refund *" : "Refund Bank / E-Wallet Account *"}
                    </label>
                    <input
                      id="tp-return-bank"
                      className="tp-return-control"
                      type="text"
                      value={returnBankDetails}
                      onChange={(e) => setReturnBankDetails(e.target.value)}
                      placeholder={
                        isIndo
                          ? "Cth: BCA 12345678 a/n Nama atau DANA 0812..."
                          : "e.g., Bank Name, Account Number, Account Holder"
                      }
                    />
                  </div>

                  <div className="tp-return-field">
                    <label className="tp-return-label" htmlFor="tp-return-amount">
                      {isIndo ? "Nominal Dana yang Diminta (Rp)" : "Requested Refund Amount (Rp)"}
                    </label>
                    <input
                      id="tp-return-amount"
                      className="tp-return-control"
                      type="number"
                      value={returnRequestedAmount}
                      onChange={(e) => setReturnRequestedAmount(e.target.value)}
                      placeholder={isIndo ? "Kosongkan untuk pengembalian dana penuh" : "Leave blank for full refund"}
                    />
                    <small style={{ fontSize: "0.72rem", color: "var(--rdp-muted)", marginTop: "3px", display: "block" }}>
                      {isIndo ? "Maksimal sebesar total pembayaran pesanan." : "Maximum up to total order payment."}
                    </small>
                  </div>

                  <div className="tp-return-field">
                    <span className="tp-return-label">
                      {isIndo ? "Unggah Bukti (Foto/Video Unboxing) *" : "Upload Evidence (Unboxing Photos/Videos) *"}
                    </span>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center" }}>
                      {returnEvidence.map((url, idx) => (
                        <div
                          key={idx}
                          style={{
                            position: "relative",
                            width: "60px",
                            height: "60px",
                            borderRadius: "8px",
                            overflow: "hidden",
                            border: "1px solid var(--rdp-border)",
                          }}
                        >
                          <img src={url} alt="Bukti" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                          <button
                            type="button"
                            onClick={() => setReturnEvidence((prev) => prev.filter((_, i) => i !== idx))}
                            style={{
                              position: "absolute",
                              top: 2,
                              right: 2,
                              background: "rgba(0,0,0,0.65)",
                              color: "#fff",
                              border: "none",
                              borderRadius: "50%",
                              width: "18px",
                              height: "18px",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              cursor: "pointer",
                              padding: 0,
                            }}
                          >
                            <X size={12} />
                          </button>
                        </div>
                      ))}

                      <label
                        style={{
                          width: "60px",
                          height: "60px",
                          borderRadius: "8px",
                          border: "1.5px dashed var(--rdp-border)",
                          display: "flex",
                          flexDirection: "column",
                          alignItems: "center",
                          justifyContent: "center",
                          cursor: isUploadingEvidence ? "not-allowed" : "pointer",
                          color: "var(--rdp-muted)",
                          fontSize: "0.7rem",
                          background: "var(--rdp-surface-muted)",
                        }}
                      >
                        <input
                          type="file"
                          accept="image/*,video/*"
                          style={{ display: "none" }}
                          disabled={isUploadingEvidence}
                          onChange={(e) => handleUploadEvidenceFile(e, false)}
                        />
                        {isUploadingEvidence ? (
                          <Loader2 size={16} className="tp-spin" />
                        ) : (
                          <>
                            <Upload size={14} />
                            <span style={{ fontSize: "0.65rem", marginTop: "2px" }}>Upload</span>
                          </>
                        )}
                      </label>
                    </div>
                  </div>

                  <div className="tp-return-field">
                    <label className="tp-return-label" htmlFor="tp-return-notes">
                      {isIndo ? "Detail Kendala (Opsional)" : "Issue Details (Optional)"}
                    </label>
                    <textarea
                      id="tp-return-notes"
                      className="tp-return-control"
                      value={returnNotes}
                      onChange={(e) => setReturnNotes(e.target.value)}
                      rows={2}
                      placeholder={
                        isIndo
                          ? "Jelaskan kondisi barang secara singkat..."
                          : "Briefly describe the issue..."
                      }
                      style={{ resize: "vertical" }}
                    />
                  </div>
                </>
              )}
            </div>

            {/* Sticky Footer */}
            <div className="tp-return-modal__foot">
              <button
                type="button"
                className="tp-cancel-modal__btn-back"
                onClick={() => setShowReturnModal(false)}
              >
                {isIndo ? "Tutup" : "Close"}
              </button>
              <div className="tp-return-modal__foot-actions">
                <a
                  href={
                    buildStoreWhatsAppUrl({
                      whatsappNumber: storeProducts.storeWhatsapp || effectiveWhatsapp,
                      orderRef: orderMeta.orderNo,
                      storeName: storeProducts.storeName,
                      orderDate: orderPlacedDate || orderDetail?.order?.placedAt,
                      paymentMethod: orderMeta.paymentMethod,
                      totalAmount: totalOrderAmount || storeProducts.summary?.total,
                      items: storeProducts.items,
                      isIndo,
                      orderStatus: "returns",
                      returnReason,
                      returnNotes,
                    })
                  }
                  target="_blank"
                  rel="noopener noreferrer"
                  className="tp-return-btn-wa"
                >
                  <MessageCircle size={15} />
                  <span>{isIndo ? "WA Penjual" : "WA Seller"}</span>
                </a>

                {!hasReturnHistory && (
                  <button
                    type="button"
                    className="tp-return-btn-submit"
                    onClick={handleSendReturnRequest}
                    disabled={isSubmittingReturn}
                  >
                    {isSubmittingReturn ? (
                      <>
                        <Loader2 size={15} className="tp-spin" />
                        <span>{isIndo ? "Mengirim..." : "Sending..."}</span>
                      </>
                    ) : (
                      <span>{isIndo ? "Kirim Pengajuan" : "Submit Request"}</span>
                    )}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Input Resi Pengiriman Retur Fisik */}
      <ReturnActionModalShell
        open={showShippingModal}
        onClose={() => setShowShippingModal(false)}
        title={isIndo ? "Input Nomor Resi Pengiriman Retur" : "Submit Return Tracking Number"}
        icon={<Truck size={20} color="var(--rdp-orange)" />}
        closeLabel={isIndo ? "Batal" : "Cancel"}
        footer={
          <>
            <button
              type="button"
              className="tp-dispute-btn is-secondary"
              onClick={() => setShowShippingModal(false)}
            >
              {isIndo ? "Batal" : "Cancel"}
            </button>
            <button
              type="button"
              className="tp-dispute-btn is-primary"
              disabled={isSubmittingShipping || !shippingTrackingNumber.trim()}
              onClick={handleSubmitReturnShipping}
            >
              {isSubmittingShipping ? (
                <>
                  <Loader2 size={15} className="tp-spin" />
                  <span>{isIndo ? "Menyimpan..." : "Saving..."}</span>
                </>
              ) : (
                <span>{isIndo ? "Kirim Resi ke Penjual" : "Submit Tracking"}</span>
              )}
            </button>
          </>
        }
      >
        <p style={{ margin: "0 0 12px 0", fontSize: "0.83rem", color: "var(--rdp-text-soft)", lineHeight: 1.45 }}>
          {isIndo
            ? "Pastikan paket dikemas dengan aman dan resi fisik sudah didapatkan dari pihak ekspedisi sebelum memasukkan nomor resi di bawah ini."
            : "Ensure package is securely wrapped and courier tracking number is valid."}
        </p>

        <div className="tp-return-field">
          <label className="tp-return-label" htmlFor="tp-shipping-courier">
            {isIndo ? "Kurir / Ekspedisi Pengiriman *" : "Shipping Courier *"}
          </label>
          <input
            id="tp-shipping-courier"
            className="tp-return-control"
            type="text"
            value={shippingCourier}
            onChange={(e) => setShippingCourier(e.target.value)}
            placeholder="Cth: JNE, J&T, SiCepat, Anteraja, POS"
          />
        </div>

        <div className="tp-return-field">
          <label className="tp-return-label" htmlFor="tp-shipping-tracking">
            {isIndo ? "Nomor Resi / AWB Retur *" : "Tracking Number / AWB *"}
          </label>
          <input
            id="tp-shipping-tracking"
            className="tp-return-control"
            type="text"
            value={shippingTrackingNumber}
            onChange={(e) => setShippingTrackingNumber(e.target.value)}
            placeholder="Cth: JNE1234567890"
            style={{ fontFamily: "monospace", fontWeight: 700 }}
          />
        </div>
      </ReturnActionModalShell>

      {/* Modal Unggah Bukti Tambahan Klarifikasi Admin */}
      <ReturnActionModalShell
        open={showAdditionalEvidenceModal}
        onClose={() => setShowAdditionalEvidenceModal(false)}
        title={isIndo ? "Unggah Bukti Klarifikasi Tambahan" : "Submit Additional Proof to Admin"}
        icon={<FileText size={20} color="var(--rdp-orange)" />}
        closeLabel={isIndo ? "Batal" : "Cancel"}
        footer={
          <>
            <button
              type="button"
              className="tp-dispute-btn is-secondary"
              onClick={() => setShowAdditionalEvidenceModal(false)}
            >
              {isIndo ? "Batal" : "Cancel"}
            </button>
            <button
              type="button"
              className="tp-dispute-btn is-primary"
              disabled={isSubmittingAdditionalEvidence || (additionalEvidenceList.length === 0 && !additionalEvidenceNotes.trim())}
              onClick={handleSubmitAdditionalEvidence}
            >
              {isSubmittingAdditionalEvidence ? (
                <>
                  <Loader2 size={15} className="tp-spin" />
                  <span>{isIndo ? "Mengirim..." : "Sending..."}</span>
                </>
              ) : (
                <span>{isIndo ? "Kirim ke Admin Platform" : "Submit to Admin"}</span>
              )}
            </button>
          </>
        }
      >
        <div className="tp-dispute-info-box" style={{ margin: "0 0 12px 0" }}>
          <strong>{isIndo ? "Permintaan dari Admin:" : "Admin Request:"}</strong>
          <p style={{ margin: "4px 0 0 0", fontSize: "0.82rem" }}>
            {returnDispute?.returnAdminInfoNote || (isIndo ? "Mohon lampirkan bukti pendukung tambahan." : "Please attach additional proofs.")}
          </p>
        </div>

        <div className="tp-return-field">
          <span className="tp-return-label">
            {isIndo ? "Lampirkan Foto/Video Bukti" : "Attach Proof (Photos/Videos)"}
          </span>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center" }}>
            {additionalEvidenceList.map((url, idx) => (
              <div
                key={idx}
                style={{
                  position: "relative",
                  width: "60px",
                  height: "60px",
                  borderRadius: "8px",
                  overflow: "hidden",
                  border: "1px solid var(--rdp-border)",
                }}
              >
                <img src={url} alt="Bukti" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                <button
                  type="button"
                  onClick={() => setAdditionalEvidenceList((prev) => prev.filter((_, i) => i !== idx))}
                  style={{
                    position: "absolute",
                    top: 2,
                    right: 2,
                    background: "rgba(0,0,0,0.65)",
                    color: "#fff",
                    border: "none",
                    borderRadius: "50%",
                    width: "18px",
                    height: "18px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    cursor: "pointer",
                    padding: 0,
                  }}
                >
                  <X size={12} />
                </button>
              </div>
            ))}

            <label
              style={{
                width: "60px",
                height: "60px",
                borderRadius: "8px",
                border: "1.5px dashed var(--rdp-border)",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                cursor: isUploadingEvidence ? "not-allowed" : "pointer",
                color: "var(--rdp-muted)",
                fontSize: "0.7rem",
                background: "var(--rdp-surface-muted)",
              }}
            >
              <input
                type="file"
                accept="image/*,video/*"
                style={{ display: "none" }}
                disabled={isUploadingEvidence}
                onChange={(e) => handleUploadEvidenceFile(e, true)}
              />
              {isUploadingEvidence ? (
                <Loader2 size={16} className="tp-spin" />
              ) : (
                <>
                  <Upload size={14} />
                  <span style={{ fontSize: "0.65rem", marginTop: "2px" }}>Upload</span>
                </>
              )}
            </label>
          </div>
        </div>

        <div className="tp-return-field">
          <label className="tp-return-label" htmlFor="tp-add-evidence-notes">
            {isIndo ? "Penjelasan / Catatan Tambahan" : "Explanation / Clarification Notes"}
          </label>
          <textarea
            id="tp-add-evidence-notes"
            className="tp-return-control"
            value={additionalEvidenceNotes}
            onChange={(e) => setAdditionalEvidenceNotes(e.target.value)}
            rows={3}
            placeholder={isIndo ? "Tuliskan keterangan klarifikasi..." : "Write explanation notes..."}
            style={{ resize: "vertical" }}
          />
        </div>
      </ReturnActionModalShell>

      {showPaymentSuccessModal && (
        <div
          className="tp-payment-success-modal-backdrop"
          onClick={() => {
            if (onCloseSuccessModal) onCloseSuccessModal();
          }}
        >
          <div
            className="tp-payment-success-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="tp-payment-success-title"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Success Header Icon with Animated Glowing Ring */}
            <div className="tp-payment-success-modal__icon-wrap">
              <div className="tp-payment-success-modal__pulse-ring" />
              <div className="tp-payment-success-modal__icon-badge">
                <CheckCircle2 size={30} className="tp-payment-success-modal__check-svg" />
              </div>
            </div>

            <button
              type="button"
              className="tp-payment-success-modal__close-btn"
              onClick={() => {
                if (onCloseSuccessModal) onCloseSuccessModal();
              }}
              aria-label="Tutup"
            >
              &times;
            </button>

            <div className="tp-payment-success-modal__content">
              <h2 id="tp-payment-success-title" className="tp-payment-success-modal__title">
                {t.paymentSuccessTitle}
              </h2>
              <p className="tp-payment-success-modal__desc">
                {t.paymentSuccessDesc}
              </p>

              {/* Receipt / Transaction Overview Card */}
              <div className="tp-payment-success-modal__receipt">
                <div className="tp-payment-success-modal__receipt-row">
                  <span className="tp-payment-success-modal__receipt-label">{t.orderNo}</span>
                  <div className="tp-payment-success-modal__receipt-code-wrap">
                    <strong className="tp-payment-success-modal__receipt-val tp-payment-success-modal__receipt-val--code">
                      {orderMeta.orderNo}
                    </strong>
                    <button
                      type="button"
                      className="tp-payment-success-modal__copy-pill"
                      title={t.copy}
                      onClick={() => handleCopyOrderNo(orderMeta.orderNo)}
                    >
                      <Copy size={11} />
                      <span>{t.copy}</span>
                    </button>
                  </div>
                </div>

                <div className="tp-payment-success-modal__receipt-row">
                  <span className="tp-payment-success-modal__receipt-label">{t.totalPayment}</span>
                  <span className="tp-payment-success-modal__receipt-val tp-payment-success-modal__receipt-val--total">
                    {formattedTotalPayment}
                  </span>
                </div>

                <div className="tp-payment-success-modal__receipt-row">
                  <span className="tp-payment-success-modal__receipt-label">{t.paymentMethod}</span>
                  <span className="tp-payment-success-modal__receipt-val">
                    {orderMeta.paymentMethod || (isIpaymuOrder ? "iPaymu" : "Payment Gateway")}
                  </span>
                </div>

                {returnReference && (
                  <div className="tp-payment-success-modal__receipt-row">
                    <span className="tp-payment-success-modal__receipt-label">{t.paymentReference}</span>
                    <span className="tp-payment-success-modal__receipt-val tp-payment-success-modal__receipt-val--mono">
                      {returnReference}
                    </span>
                  </div>
                )}
              </div>

              {/* Next Steps Guide (Langkah Selanjutnya - Singkat & Padat) */}
              <div className="tp-payment-success-modal__guide">
                <div className="tp-payment-success-modal__guide-header">
                  <Sparkles size={13} className="tp-payment-success-modal__sparkle" />
                  <span className="tp-payment-success-modal__guide-title">{t.nextStepsTitle}</span>
                </div>

                <div className="tp-payment-success-modal__steps">
                  <div className="tp-payment-success-modal__step">
                    <div className="tp-payment-success-modal__step-icon">
                      <Package size={13} />
                    </div>
                    <div className="tp-payment-success-modal__step-body">
                      <strong className="tp-payment-success-modal__step-heading">{t.step1Title}</strong>
                      <p className="tp-payment-success-modal__step-text">{t.step1Desc}</p>
                    </div>
                  </div>

                  <div className="tp-payment-success-modal__step">
                    <div className="tp-payment-success-modal__step-icon">
                      <Truck size={13} />
                    </div>
                    <div className="tp-payment-success-modal__step-body">
                      <strong className="tp-payment-success-modal__step-heading">{t.step2Title}</strong>
                      <p className="tp-payment-success-modal__step-text">{t.step2Desc}</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Action Buttons - Layout Compact & Proporsional */}
              <div className="tp-payment-success-modal__actions">
                <div className="tp-payment-success-modal__btn-row">
                  <button
                    type="button"
                    className="tp-payment-success-modal__btn-primary"
                    onClick={() => {
                      if (onTrackFromSuccessModal) {
                        onTrackFromSuccessModal();
                      } else {
                        if (onCloseSuccessModal) onCloseSuccessModal();
                        if (onTimeline) onTimeline();
                      }
                    }}
                  >
                    <Truck size={15} />
                    <span>{t.btnTrackOrder}</span>
                  </button>

                  <button
                    type="button"
                    className="tp-payment-success-modal__btn-secondary"
                    onClick={() => {
                      if (onCloseSuccessModal) onCloseSuccessModal();
                    }}
                  >
                    <FileText size={15} />
                    <span>{t.btnViewDetails}</span>
                  </button>
                </div>

                <Link
                  to="/shop"
                  className="tp-payment-success-modal__btn-ghost"
                  onClick={() => {
                    if (onCloseSuccessModal) onCloseSuccessModal();
                  }}
                >
                  <ShoppingBag size={14} />
                  <span>{t.btnContinueShopping}</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}

      {showChangePaymentModal && (
        <div
          className="tp-change-payment-modal-backdrop"
          onClick={() => setShowChangePaymentModal(false)}
        >
          <div
            className="tp-change-payment-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="tp-change-payment-title"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="tp-change-payment-modal__header">
              <div className="tp-change-payment-modal__header-left">
                <div className="tp-change-payment-modal__icon-badge">
                  <CreditCard size={20} className="tp-change-payment-modal__header-icon" />
                </div>
                <div>
                  <h3 id="tp-change-payment-title" className="tp-change-payment-modal__title">
                    {t.selectPaymentMethodTitle}
                  </h3>
                  <p className="tp-change-payment-modal__subtitle">
                    {t.selectPaymentMethodDesc}
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="tp-change-payment-modal__close-btn"
                onClick={() => setShowChangePaymentModal(false)}
                aria-label="Tutup"
              >
                <X size={18} />
              </button>
            </div>

            {/* Current Method notice */}
            <div className="tp-change-payment-modal__current-notice">
              <span className="tp-change-payment-modal__current-label">{t.currentPaymentMethod}</span>
              <strong className="tp-change-payment-modal__current-val">{orderMeta.paymentMethod}</strong>
            </div>

            {/* Order No confirmation banner */}
            <div className="tp-change-payment-modal__order-banner">
              <span className="tp-change-payment-modal__order-label">{t.orderNo}</span>
              <strong className="tp-change-payment-modal__order-value">{orderMeta.orderNo}</strong>
            </div>

            {/* Body: Channels grouped by Category (dynamically uses iPaymu channels for iPaymu orders) */}
            <div className="tp-change-payment-modal__body">
              {(() => {
                const useIpaymuList =
                  isIpaymuOrder ||
                  String(orderMeta.paymentMethod || "").toLowerCase().includes("ipaymu");

                const fallbackIpaymuList = [
                  { code: "qris:mpm", label: "QRIS (Semua E-Wallet & M-Banking)", category: "QRIS", desc: "Scan instan dari semua aplikasi bank & e-wallet" },
                  { code: "va:bca", label: "BCA Virtual Account", category: "Virtual Account", desc: "Cek otomatis via iPaymu" },
                  { code: "va:bni", label: "BNI Virtual Account", category: "Virtual Account", desc: "Cek otomatis via iPaymu" },
                  { code: "va:bri", label: "BRI Virtual Account", category: "Virtual Account", desc: "Cek otomatis via iPaymu" },
                  { code: "va:mandiri", label: "Mandiri Virtual Account", category: "Virtual Account", desc: "Cek otomatis via iPaymu" },
                  { code: "va:bsi", label: "BSI Virtual Account", category: "Virtual Account", desc: "Cek otomatis via iPaymu" },
                  { code: "va:permata", label: "Permata Virtual Account", category: "Virtual Account", desc: "Cek otomatis via iPaymu" },
                  { code: "va:cimb", label: "CIMB Niaga Virtual Account", category: "Virtual Account", desc: "Cek otomatis via iPaymu" },
                  { code: "va:danamon", label: "Danamon Virtual Account", category: "Virtual Account", desc: "Cek otomatis via iPaymu" },
                  { code: "va:bmi", label: "Muamalat Virtual Account", category: "Virtual Account", desc: "Cek otomatis via iPaymu" },
                  { code: "va:btn", label: "BTN Virtual Account", category: "Virtual Account", desc: "Cek otomatis via iPaymu" },
                  { code: "va:bag", label: "BAG Virtual Account", category: "Virtual Account", desc: "Cek otomatis via iPaymu" },
                  { code: "cstore:indomaret", label: "Indomaret", category: "Retail", desc: "Bayar tunai di gerai Indomaret" },
                  { code: "cstore:alfamart", label: "Alfamart", category: "Retail", desc: "Bayar tunai di gerai Alfamart" },
                ];

                const sourceMethods = useIpaymuList
                  ? (Array.isArray(ipaymuChannels) && ipaymuChannels.length > 0
                      ? ipaymuChannels.map((ch) => ({
                          code: ch.code,
                          label: ch.label,
                          category:
                            ch.category === "QRIS"
                              ? "qris"
                              : ch.category === "Virtual Account"
                                ? "va"
                                : ch.category === "E-Wallet"
                                  ? "ewallet"
                                  : "retail",
                          desc:
                            ch.category === "QRIS"
                              ? isIndo
                                ? "QRIS Dinamis iPaymu (cek otomatis)"
                                : "iPaymu Dynamic QRIS (auto-verified)"
                              : ch.category === "Virtual Account"
                                ? isIndo
                                  ? "Nomor VA langsung terbit via iPaymu"
                                  : "Instant VA number issued via iPaymu"
                                : isIndo
                                  ? "Pembayaran resmi via iPaymu"
                                  : "Official iPaymu payment channel",
                        }))
                      : fallbackIpaymuList.map((ch) => ({
                          ...ch,
                          category:
                            ch.category === "QRIS"
                              ? "qris"
                              : ch.category === "Virtual Account"
                                ? "va"
                                : "retail",
                        })))
                  : DUITKU_PAYMENT_METHODS;

                const categories = [
                  {
                    id: "qris",
                    title: isIndo ? "QRIS (Semua E-Wallet & Mobile Banking)" : "QRIS (All E-Wallets & Mobile Banking)",
                    icon: <QrCode size={16} />,
                  },
                  {
                    id: "va",
                    title: isIndo ? "Virtual Account (Transfer Otomatis 24 Jam)" : "Virtual Account (Automatic Bank Transfer)",
                    icon: <CreditCard size={16} />,
                  },
                  {
                    id: "ewallet",
                    title: isIndo ? "E-Wallet" : "E-Wallet",
                    icon: <Wallet size={16} />,
                  },
                  {
                    id: "retail",
                    title: isIndo ? "Gerai Retail" : "Retail Store",
                    icon: <ShoppingBag size={16} />,
                  },
                ];

                return categories.map((cat) => {
                  const methods = sourceMethods.filter((m) => m.category === cat.id);
                  if (!methods.length) return null;

                  return (
                    <div key={cat.id} className="tp-change-payment-modal__group">
                      <div className="tp-change-payment-modal__group-title">
                        {cat.icon}
                        <span>{cat.title}</span>
                      </div>
                      <div className="tp-change-payment-modal__group-grid">
                        {methods.map((m) => {
                          const isSelected = selectedPaymentCode === m.code;
                          return (
                            <div
                              key={m.code}
                              className={`tp-change-payment-modal__method-card ${
                                isSelected ? "tp-change-payment-modal__method-card--selected" : ""
                              }`}
                              onClick={() => setSelectedPaymentCode(m.code)}
                              role="button"
                              tabIndex={0}
                              onKeyDown={(e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                  e.preventDefault();
                                  setSelectedPaymentCode(m.code);
                                }
                              }}
                            >
                              <div className="tp-change-payment-modal__radio-wrap">
                                <div
                                  className={`tp-change-payment-modal__radio ${
                                    isSelected ? "tp-change-payment-modal__radio--checked" : ""
                                  }`}
                                />
                              </div>
                              <div className="tp-change-payment-modal__method-info">
                                <div className="tp-change-payment-modal__method-top">
                                  <span className="tp-change-payment-modal__method-label">{m.label}</span>
                                  {m.badge && (
                                    <span className="tp-change-payment-modal__method-badge">{m.badge}</span>
                                  )}
                                </div>
                                <span className="tp-change-payment-modal__method-desc">{m.desc}</span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                });
              })()}
            </div>

            {/* Footer / Actions */}
            <div className="tp-change-payment-modal__actions">
              <button
                type="button"
                className="tp-change-payment-modal__btn-cancel"
                onClick={() => setShowChangePaymentModal(false)}
                disabled={isPaying}
              >
                {t.cancelModalBack}
              </button>
              <button
                type="button"
                className="tp-change-payment-modal__btn-confirm"
                disabled={isPaying || !selectedPaymentCode}
                onClick={async () => {
                  if (!selectedPaymentCode) return;
                  setShowChangePaymentModal(false);
                  if (onPayNow) {
                    await onPayNow(selectedPaymentCode);
                  }
                }}
              >
                {isPaying ? (
                  <>
                    <Loader2 size={16} className="tp-spin" />
                    <span>{t.paying}</span>
                  </>
                ) : (
                  <>
                    <CreditCard size={16} />
                    <span>{t.confirmAndPay}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
