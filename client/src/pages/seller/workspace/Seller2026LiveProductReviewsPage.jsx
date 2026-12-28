import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { toast } from "react-hot-toast";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Filter,
  Flag,
  Image as ImageIcon,
  Loader2,
  MessageCircle,
  MessageSquareText,
  MoreHorizontal,
  PackageOpen,
  RefreshCw,
  Search,
  Send,
  Star,
  Trash2,
  TrendingUp,
  X,
} from "lucide-react";
import { useSellerWorkspaceRoute } from "../../../utils/sellerWorkspaceRoute.js";
import {
  useSeller2026ReviewDetail,
  useSeller2026ReviewMutations,
  useSeller2026Reviews,
} from "../../../hooks/seller2026/useSeller2026Reviews.ts";
import { formatReviewDateLabel } from "../../../api/seller2026/reviews.adapter.ts";
import { useSeller2026Products } from "../../../hooks/seller2026/useSeller2026Products.ts";
import { downloadCsvFile } from "../../../utils/exportFiles.js";
import { getSeller2026PagePermissions } from "./seller2026PagePermissions.js";
import "../../../features/sellerWorkspace2026/Seller2026Reviews.css";

const isIndonesianLanguage = (i18nInstance) => {
  const current = String(
    i18nInstance?.language ||
      localStorage.getItem("store_language") ||
      localStorage.getItem("seller_language") ||
      localStorage.getItem("app_lang") ||
      localStorage.getItem("i18nextLng") ||
      "en"
  ).toLowerCase();
  return current.startsWith("id");
};

const SELLER_REVIEWS_I18N = {
  id: {
    pageTitle: "Ulasan Produk",
    pageSubtitle: "Pantau, moderasi, dan tanggapi ulasan dari pembeli secara realtime.",
    refresh: "Segarkan",
    exportCsv: "Ekspor CSV",
    exportSuccess: "Daftar ulasan berhasil diekspor ke CSV.",
    exportEmpty: "Tidak ada ulasan untuk diekspor.",
    totalReviews: "Total Ulasan",
    totalReviewsHelper: "Semua ulasan produk",
    averageRating: "Rata-rata Penilaian",
    averageRatingHelper: "Berdasarkan ulasan dipublikasikan",
    pendingReplies: "Menunggu Balasan",
    pendingRepliesHelper: "Klik untuk lihat yang belum dibalas",
    responseRate: "Tingkat Balasan",
    responseRateHelper: "Cakupan respon ulasan aktif",
    allReviews: "Semua Ulasan",
    pending: "Menunggu",
    published: "Dipublikasikan",
    hidden: "Disembunyikan",
    searchPlaceholder: "Cari produk, pembeli, atau isi ulasan...",
    clearSearch: "Hapus pencarian",
    filters: "Filter",
    sortPrefix: "Urutkan:",
    newest: "Terbaru",
    oldest: "Terlama",
    ratingHigh: "Rating Tertinggi",
    ratingLow: "Rating Terendah",
    allProducts: "Semua Produk",
    allRatings: "Semua Rating",
    replyStateLabel: "Status Balasan",
    allReplyStates: "Semua Balasan",
    unrepliedOnly: "Belum Dibalas",
    repliedOnly: "Sudah Dibalas",
    rowsPerPage: "Baris per halaman",
    resetFilters: "Atur Ulang Filter",
    activeFilters: "Filter Aktif:",
    clearAll: "Hapus Semua",
    clearFilters: "Hapus Filter",
    noReviewsFound: "Belum ada ulasan ditemukan",
    noReviewsDescEmpty: "Ulasan pembeli untuk toko ini akan muncul di sini.",
    noReviewsDescFiltered: "Coba ubah kata kunci pencarian atau filter ulasan.",
    tableProduct: "Produk",
    tableReviewer: "Pembeli",
    tableRating: "Penilaian",
    tableComment: "Ulasan",
    tableDate: "Tanggal",
    tableStatus: "Status",
    tableActions: "Aksi",
    replyBtn: "Balas",
    viewBtn: "Lihat",
    storeReplied: "Toko membalas",
    verifiedBuyer: "Pembeli Terverifikasi",
    noComment: "Tidak ada komentar tertulis.",
    showing: "Menampilkan",
    to: "hingga",
    of: "dari",
    reviews: "ulasan",
    detailTitle: "Detail & Tanggapan Ulasan",
    backToReviews: "Kembali ke Ulasan",
    catalogLabel: "Katalog",
    reviewsLabel: "Ulasan",
    loadingReview: "Memuat detail ulasan...",
    unableLoadDetail: "Gagal memuat detail ulasan.",
    sku: "SKU",
    viewProduct: "Lihat Produk di Etalase",
    storeReplyTitle: "Balasan Toko",
    deleteReply: "Hapus Balasan",
    deleteReplyConfirm: "Hapus balasan toko dari ulasan ini?",
    deleteReplySuccess: "Balasan toko berhasil dihapus.",
    deleteReplyError: "Gagal menghapus balasan toko.",
    helpful: "Membantu",
    notHelpful: "Tidak Membantu",
    reviewStatus: "Visibilitas & Moderasi",
    publishReview: "Publikasikan Ulasan",
    hideReview: "Sembunyikan Ulasan",
    hideReasonPlaceholder: "Alasan menyembunyikan (opsional)...",
    moderationReasonLabel: "Alasan moderasi:",
    replyToCustomer: "Balas Ulasan Pembeli",
    editReplyTitle: "Edit Balasan Toko",
    replyPlaceholder: "Tulis balasan yang ramah dan solutif untuk pembeli...",
    replyHint: "Balasan akan langsung tampil di halaman produk & mengirim notifikasi ke pembeli.",
    sendReply: "Kirim Balasan",
    updateReply: "Perbarui Balasan",
    sendingReply: "Mengirim...",
    platformReport: "Laporan ke Platform",
    reported: "Dilaporkan",
    reportReview: "Laporkan Ulasan",
    reportPlaceholder: "Jelaskan mengapa ulasan ini perlu ditinjau oleh admin platform...",
    cancel: "Batal",
    submitReport: "Kirim Laporan",
    latestReason: "Alasan laporan terakhir:",
    writeReplyError: "Tulis balasan sebelum mengirim.",
    replySentSuccess: "Balasan berhasil dikirim dan notifikasi diteruskan ke pembeli.",
    replySendError: "Gagal mengirimkan balasan.",
    hideSuccess: "Ulasan berhasil disembunyikan dari etalase.",
    publishSuccess: "Ulasan berhasil dipublikasikan ke etalase.",
    statusError: "Gagal memperbarui visibilitas ulasan.",
    reportSuccess: "Ulasan berhasil dilaporkan dan notifikasi dikirim ke Admin.",
    reportReasonError: "Tuliskan alasan pelaporan ulasan.",
    reportError: "Gagal melaporkan ulasan.",
    retry: "Coba Lagi",
    filterByProduct: "Filter berdasarkan produk ini",
    perPage: "/ halaman",
    close: "Tutup",
    prevPage: "Halaman sebelumnya",
    nextPage: "Halaman berikutnya",
    reviewsPerPage: "Ulasan per halaman",
    moreActions: "Aksi ulasan lainnya",
    viewReviewAria: "Lihat detail ulasan",
    starsOutOf: "dari 5 bintang",
    starUnit: "Bintang",
    photoCount: "foto",
    quickViewDetail: "Lihat Detail Ulasan",
    quickReply: "Balas Ulasan",
    quickPublish: "Publikasikan Ulasan",
    quickHide: "Sembunyikan Ulasan",
    quickReport: "Laporkan ke Platform",
  },
  en: {
    pageTitle: "Product Reviews",
    pageSubtitle: "Monitor, moderate, and respond to customer feedback in real time.",
    refresh: "Refresh",
    exportCsv: "Export CSV",
    exportSuccess: "Reviews exported to CSV.",
    exportEmpty: "No reviews available to export.",
    totalReviews: "Total Reviews",
    totalReviewsHelper: "All time reviews",
    averageRating: "Average Rating",
    averageRatingHelper: "Based on published reviews",
    pendingReplies: "Pending Replies",
    pendingRepliesHelper: "Click to view unreplied reviews",
    responseRate: "Response Rate",
    responseRateHelper: "Active review response coverage",
    allReviews: "All Reviews",
    pending: "Pending",
    published: "Published",
    hidden: "Hidden",
    searchPlaceholder: "Search product, buyer, or review comment...",
    clearSearch: "Clear search",
    filters: "Filters",
    sortPrefix: "Sort:",
    newest: "Newest",
    oldest: "Oldest",
    ratingHigh: "Rating High",
    ratingLow: "Rating Low",
    allProducts: "All Products",
    allRatings: "All Ratings",
    replyStateLabel: "Reply Status",
    allReplyStates: "All Replies",
    unrepliedOnly: "Unreplied Only",
    repliedOnly: "Replied Only",
    rowsPerPage: "Rows per page",
    resetFilters: "Reset filters",
    activeFilters: "Active Filters:",
    clearAll: "Clear All",
    clearFilters: "Clear filters",
    noReviewsFound: "No reviews found",
    noReviewsDescEmpty: "Customer reviews for this store will appear here.",
    noReviewsDescFiltered: "Try another search keyword or review filter.",
    tableProduct: "Product",
    tableReviewer: "Reviewer",
    tableRating: "Rating",
    tableComment: "Comment",
    tableDate: "Date",
    tableStatus: "Status",
    tableActions: "Actions",
    replyBtn: "Reply",
    viewBtn: "View",
    storeReplied: "Store replied",
    verifiedBuyer: "Verified Buyer",
    noComment: "No written comment.",
    showing: "Showing",
    to: "to",
    of: "of",
    reviews: "reviews",
    detailTitle: "Review Detail & Response",
    backToReviews: "Back to Reviews",
    catalogLabel: "Catalog",
    reviewsLabel: "Reviews",
    loadingReview: "Loading review detail...",
    unableLoadDetail: "Unable to load review detail.",
    sku: "SKU",
    viewProduct: "View Product in Storefront",
    storeReplyTitle: "Store Reply",
    deleteReply: "Delete Reply",
    deleteReplyConfirm: "Remove your store reply from this review?",
    deleteReplySuccess: "Store reply removed.",
    deleteReplyError: "Unable to remove store reply.",
    helpful: "Helpful",
    notHelpful: "Not Helpful",
    reviewStatus: "Visibility & Moderation",
    publishReview: "Publish Review",
    hideReview: "Hide Review",
    hideReasonPlaceholder: "Reason for hiding (optional)...",
    moderationReasonLabel: "Moderation reason:",
    replyToCustomer: "Reply to Customer",
    editReplyTitle: "Edit Store Reply",
    replyPlaceholder: "Write a thoughtful and helpful reply to your customer...",
    replyHint: "Your reply appears live on the product page and notifies the customer.",
    sendReply: "Send Reply",
    updateReply: "Update Reply",
    sendingReply: "Sending...",
    platformReport: "Platform Report",
    reported: "Reported",
    reportReview: "Report Review",
    reportPlaceholder: "Explain why this review needs admin platform review...",
    cancel: "Cancel",
    submitReport: "Submit Report",
    latestReason: "Latest report reason:",
    writeReplyError: "Write a reply before sending.",
    replySentSuccess: "Reply sent and customer notified.",
    replySendError: "Unable to send the reply.",
    hideSuccess: "Review hidden from the storefront.",
    publishSuccess: "Review published to the storefront.",
    statusError: "Unable to update review visibility.",
    reportSuccess: "Review reported and Admin notified.",
    reportReasonError: "Add a reason for the report.",
    reportError: "Unable to report the review.",
    retry: "Retry",
    filterByProduct: "Filter by this product",
    perPage: "/ page",
    close: "Close",
    prevPage: "Previous page",
    nextPage: "Next page",
    reviewsPerPage: "Reviews per page",
    moreActions: "More review actions",
    viewReviewAria: "View review detail",
    starsOutOf: "out of 5 stars",
    starUnit: "Stars",
    photoCount: "photos",
    quickViewDetail: "View Review Detail",
    quickReply: "Reply to Review",
    quickPublish: "Publish Review",
    quickHide: "Hide Review",
    quickReport: "Report to Platform",
  },
};

const readPositive = (value, fallback) => {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
};

const message = (error, fallback) =>
  error?.response?.data?.message || error?.message || fallback;

const rupiah = (value) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);

function Stars({ rating, compact = false, t }) {
  const starsLabel = `${rating} ${t?.starsOutOf || "out of 5 stars"}`;
  return (
    <span className="s26-reviews-stars" aria-label={starsLabel}>
      {[0, 1, 2, 3, 4].map((index) => (
        <Star
          key={index}
          size={compact ? 15 : 18}
          fill={index < rating ? "currentColor" : "none"}
          className={index < rating ? "is-filled" : ""}
        />
      ))}
    </span>
  );
}

function StatCard({ icon: Icon, label, value, helper, tone, onClick, selected = false, children }) {
  return (
    <article
      className={`s26-reviews-stat is-${tone}${onClick ? " is-clickable" : ""}${selected ? " is-selected" : ""}`}
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      onClick={onClick}
      onKeyDown={(event) => {
        if (onClick && (event.key === "Enter" || event.key === " ")) {
          event.preventDefault();
          onClick();
        }
      }}
    >
      <span className="s26-reviews-stat__icon"><Icon size={22} /></span>
      <div>
        <span>{label}</span>
        <strong>{value}{children}</strong>
        <small>{helper}</small>
      </div>
    </article>
  );
}

function ProductThumb({ review, large = false }) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [review?.productImageUrl]);

  if (!review?.productImageUrl || failed) {
    return (
      <span className={large ? "s26-review-product-image is-large is-empty" : "s26-review-product-image is-empty"}>
        <ImageIcon size={large ? 30 : 20} />
      </span>
    );
  }

  return (
    <img
      className={large ? "s26-review-product-image is-large" : "s26-review-product-image"}
      src={review.productImageUrl}
      alt={review.productName}
      onError={() => setFailed(true)}
    />
  );
}

function ReviewPhotoThumb({ src, alt, onOpen }) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return null;
  }

  return (
    <button
      type="button"
      onClick={() => onOpen(src)}
      style={{ padding: 0, border: "none", background: "transparent", display: "block", width: "100%" }}
      aria-label={alt}
    >
      <img src={src} alt={alt} onError={() => setFailed(true)} />
    </button>
  );
}

function ReviewStatus({ review, t }) {
  const label =
    review.status === "pending"
      ? (t?.pending || "Pending")
      : review.status === "hidden"
        ? (t?.hidden || "Hidden")
        : (t?.published || "Published");
  return <span className={`s26-review-status is-${review.status}`}>{label}</span>;
}

function LoadingState() {
  return (
    <div className="s26-reviews-loading" aria-label="Loading product reviews">
      <div className="s26-review-skeleton is-title" />
      <div className="s26-reviews-stats">
        {[0, 1, 2, 3].map((item) => <div className="s26-review-skeleton is-card" key={item} />)}
      </div>
      <div className="s26-review-skeleton is-table" />
    </div>
  );
}

function ReviewDetailFullPage({
  storeId,
  reviewId,
  initialFocus = "view",
  canMutate,
  isIndo,
  onClose,
  t,
}) {
  const detailQuery = useSeller2026ReviewDetail(storeId, reviewId);
  const { replyMutation, deleteReplyMutation, statusMutation, reportMutation, isMutating } =
    useSeller2026ReviewMutations(storeId);
  const [reply, setReply] = useState("");
  const [hideReason, setHideReason] = useState("");
  const [showReport, setShowReport] = useState(initialFocus === "report");
  const [reportReason, setReportReason] = useState("");
  const [lightboxImage, setLightboxImage] = useState("");
  const textareaRef = useRef(null);
  const reportRef = useRef(null);
  const review = detailQuery.data;

  useEffect(() => {
    if (review) {
      setReply(review.reply || "");
      setHideReason(review.moderationReason || "");
    }
  }, [review]);

  useEffect(() => {
    if (!review) return;
    if (initialFocus === "reply") {
      window.setTimeout(() => textareaRef.current?.focus(), 60);
    } else if (initialFocus === "report") {
      setShowReport(true);
      window.setTimeout(() => reportRef.current?.focus(), 60);
    }
  }, [initialFocus, review?.id]);

  useEffect(() => {
    if (!lightboxImage) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") setLightboxImage("");
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [lightboxImage]);

  const sendReply = async () => {
    const value = reply.trim();
    if (!value) return toast.error(t.writeReplyError);
    try {
      await replyMutation.mutateAsync({ reviewId, payload: { reply: value } });
      toast.success(t.replySentSuccess);
      void detailQuery.refetch();
    } catch (error) {
      toast.error(message(error, t.replySendError));
    }
  };

  const handleDeleteReply = async () => {
    if (!review?.reply) return;
    if (!window.confirm(t.deleteReplyConfirm)) return;
    try {
      await deleteReplyMutation.mutateAsync({ reviewId });
      setReply("");
      toast.success(t.deleteReplySuccess);
      void detailQuery.refetch();
    } catch (error) {
      toast.error(message(error, t.deleteReplyError));
    }
  };

  const setVisibility = async (nextStatus) => {
    if (!review) return;
    try {
      await statusMutation.mutateAsync({
        reviewId,
        payload: {
          status: nextStatus,
          reason: nextStatus === "hidden" ? hideReason.trim() : "",
        },
      });
      toast.success(nextStatus === "hidden" ? t.hideSuccess : t.publishSuccess);
      void detailQuery.refetch();
    } catch (error) {
      toast.error(message(error, t.statusError));
    }
  };

  const submitReport = async () => {
    const reason = reportReason.trim();
    if (!reason) return toast.error(t.reportReasonError);
    try {
      await reportMutation.mutateAsync({ reviewId, payload: { reason } });
      toast.success(t.reportSuccess);
      setShowReport(false);
      setReportReason("");
      void detailQuery.refetch();
    } catch (error) {
      toast.error(message(error, t.reportError));
    }
  };

  return (
    <div className="seller2026-reviews-page">
      <div className="s26-review-fullpage">
        <header className="s26-review-fullpage__header">
          <div>
            <nav className="s26-review-fullpage__breadcrumb" aria-label="Breadcrumb">
              <span>{t.catalogLabel}</span>
              <ChevronRight size={13} />
              <button type="button" onClick={onClose}>{t.reviewsLabel}</button>
              <ChevronRight size={13} />
              <strong>{t.detailTitle}</strong>
            </nav>
            <h1>{t.detailTitle}</h1>
          </div>
          <button type="button" className="s26-reviews-header-btn" onClick={onClose}>
            <ArrowLeft size={16} />
            <span>{t.backToReviews}</span>
          </button>
        </header>

        {detailQuery.isLoading ? (
          <div className="s26-review-drawer__loading">
            <Loader2 className="animate-spin" /> {t.loadingReview}
          </div>
        ) : detailQuery.isError || !review ? (
          <div className="s26-review-drawer__error">
            <p>{message(detailQuery.error, t.unableLoadDetail)}</p>
            <button type="button" onClick={() => detailQuery.refetch()}>
              <RefreshCw size={16} /> {t.retry}
            </button>
          </div>
        ) : (
          <div className="s26-review-fullpage__grid">
            {/* Left Column: Product & Buyer Review Content */}
            <div className="s26-review-fullpage__main">
              <section className="s26-review-detail-card">
                <div className="s26-review-detail-product">
                  <ProductThumb review={review} large />
                  <div>
                    <span>{t.tableProduct}</span>
                    <h3>{review.productName}</h3>
                    <p>{t.sku}: {review.productSku || "-"}</p>
                    <strong>{rupiah(review.productPrice)}</strong>
                    {review.productSlug ? (
                      <Link
                        to={`/product/${encodeURIComponent(review.productSlug)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {t.viewProduct}
                      </Link>
                    ) : null}
                  </div>
                </div>

                <div className="s26-review-detail-reviewer">
                  <span className="s26-review-avatar">{review.reviewerInitials}</span>
                  <div>
                    <strong>{review.reviewerName}</strong>
                    <span>{t.verifiedBuyer}</span>
                  </div>
                  <time>{formatReviewDateLabel(review.createdAt, isIndo)}</time>
                </div>

                <Stars rating={review.rating} t={t} />

                <p className="s26-review-detail-comment">{review.comment || t.noComment}</p>

                {review.images.length > 0 ? (
                  <div className="s26-review-detail-images">
                    {review.images.map((image, index) => (
                      <ReviewPhotoThumb
                        key={`${review.id}-${index}`}
                        src={image}
                        alt={`${t.detailTitle} ${index + 1}`}
                        onOpen={(src) => setLightboxImage(src)}
                      />
                    ))}
                  </div>
                ) : null}

                {review.reply ? (
                  <div className="s26-review-existing-reply">
                    <div className="s26-review-reply-meta">
                      <strong>{t.storeReplyTitle}</strong>
                      <div style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                        {review.repliedAt ? (
                          <time>{formatReviewDateLabel(review.repliedAt, isIndo)}</time>
                        ) : null}
                        {canMutate ? (
                          <button
                            type="button"
                            className="s26-review-delete-reply-btn"
                            disabled={isMutating}
                            onClick={handleDeleteReply}
                          >
                            <Trash2 size={12} />
                            {t.deleteReply}
                          </button>
                        ) : null}
                      </div>
                    </div>
                    <p>{review.reply}</p>
                  </div>
                ) : null}

                <div className="s26-review-votes">
                  {t.helpful} ({review.helpfulCount}) <span>•</span> {t.notHelpful} ({review.notHelpfulCount})
                </div>
              </section>
            </div>

            {/* Right Column: Visibility Moderation, Store Reply Form, Platform Report */}
            <div className="s26-review-fullpage__side">
              <section className="s26-review-action-card">
                <div className="s26-review-action-card__title">
                  <h3>{t.reviewStatus}</h3>
                  <ReviewStatus review={review} t={t} />
                </div>

                {review.isPending ? (
                  <div className="s26-review-visibility-group">
                    <input
                      type="text"
                      className="s26-review-reason-input"
                      value={hideReason}
                      maxLength={300}
                      onChange={(event) => setHideReason(event.target.value)}
                      placeholder={t.hideReasonPlaceholder}
                      disabled={!canMutate || isMutating}
                    />
                    <div className="s26-review-visibility-row">
                      <button
                        type="button"
                        className="s26-review-visibility is-publish"
                        onClick={() => setVisibility("published")}
                        disabled={!canMutate || isMutating}
                      >
                        <Eye size={17} /> {t.publishReview}
                      </button>
                      <button
                        type="button"
                        className="s26-review-visibility"
                        onClick={() => setVisibility("hidden")}
                        disabled={!canMutate || isMutating}
                      >
                        <EyeOff size={17} /> {t.hideReview}
                      </button>
                    </div>
                  </div>
                ) : review.isHidden ? (
                  <div className="s26-review-visibility-group">
                    {review.moderationReason ? (
                      <p className="s26-review-report-note">
                        {t.moderationReasonLabel} {review.moderationReason}
                      </p>
                    ) : null}
                    <button
                      type="button"
                      className="s26-review-visibility is-publish"
                      onClick={() => setVisibility("published")}
                      disabled={!canMutate || isMutating}
                    >
                      <Eye size={18} /> {t.publishReview}
                    </button>
                  </div>
                ) : (
                  <div className="s26-review-visibility-group">
                    <input
                      type="text"
                      className="s26-review-reason-input"
                      value={hideReason}
                      maxLength={300}
                      onChange={(event) => setHideReason(event.target.value)}
                      placeholder={t.hideReasonPlaceholder}
                      disabled={!canMutate || isMutating}
                    />
                    <button
                      type="button"
                      className="s26-review-visibility"
                      onClick={() => setVisibility("hidden")}
                      disabled={!canMutate || isMutating}
                    >
                      <EyeOff size={18} /> {t.hideReview}
                    </button>
                  </div>
                )}
              </section>

              <section className="s26-review-action-card">
                <div className="s26-review-action-card__title">
                  <h3>{review.reply ? t.editReplyTitle : t.replyToCustomer}</h3>
                  <span>{reply.length}/500</span>
                </div>
                <textarea
                  ref={textareaRef}
                  value={reply}
                  maxLength={500}
                  onChange={(event) => setReply(event.target.value)}
                  placeholder={t.replyPlaceholder}
                  disabled={!canMutate || isMutating}
                />
                <div className="s26-review-action-card__footer">
                  <small>{t.replyHint}</small>
                  <button
                    type="button"
                    onClick={sendReply}
                    disabled={!canMutate || isMutating || !reply.trim()}
                  >
                    {replyMutation.isPending ? (
                      <Loader2 size={17} className="animate-spin" />
                    ) : (
                      <Send size={17} />
                    )}
                    {replyMutation.isPending
                      ? t.sendingReply
                      : review.reply
                        ? t.updateReply
                        : t.sendReply}
                  </button>
                </div>
              </section>

              <section className="s26-review-action-card">
                <div className="s26-review-action-card__title">
                  <h3>{t.platformReport}</h3>
                  {review.isReported ? <span className="is-reported">{t.reported}</span> : null}
                </div>
                {showReport ? (
                  <>
                    <textarea
                      ref={reportRef}
                      value={reportReason}
                      maxLength={1000}
                      onChange={(event) => setReportReason(event.target.value)}
                      placeholder={t.reportPlaceholder}
                      disabled={!canMutate || isMutating}
                    />
                    <div className="s26-review-report-actions">
                      <button
                        type="button"
                        onClick={() => setShowReport(false)}
                        disabled={isMutating}
                      >
                        {t.cancel}
                      </button>
                      <button
                        type="button"
                        onClick={submitReport}
                        disabled={!canMutate || isMutating || !reportReason.trim()}
                      >
                        {reportMutation.isPending ? (
                          <Loader2 size={16} className="animate-spin" />
                        ) : (
                          <Flag size={16} />
                        )}{" "}
                        {t.submitReport}
                      </button>
                    </div>
                  </>
                ) : (
                  <button
                    type="button"
                    className="s26-review-report"
                    onClick={() => setShowReport(true)}
                    disabled={!canMutate || isMutating}
                  >
                    <Flag size={17} /> {t.reportReview}
                  </button>
                )}
                {review.isReported && review.reportReason ? (
                  <p className="s26-review-report-note">
                    {t.latestReason} {review.reportReason}
                  </p>
                ) : null}
              </section>
            </div>
          </div>
        )}
      </div>

      {lightboxImage ? (
        <div
          className="s26-review-lightbox-backdrop"
          onClick={() => setLightboxImage("")}
          role="dialog"
          aria-modal="true"
          aria-label="Review photo preview"
        >
          <div className="s26-review-lightbox-content" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="s26-review-lightbox-close"
              onClick={() => setLightboxImage("")}
              aria-label={t.close}
            >
              <X size={18} />
            </button>
            <img src={lightboxImage} alt="Review full preview" />
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default function Seller2026LiveProductReviewsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [selectedReviewId, setSelectedReviewId] = useState(null);
  const [detailFocus, setDetailFocus] = useState("view");
  const [openRowMenuId, setOpenRowMenuId] = useState(null);
  const [searchDraft, setSearchDraft] = useState(searchParams.get("search") || "");
  const rowMenuContainerRef = useRef(null);

  const { sellerContext, workspaceStoreId: storeId } = useSellerWorkspaceRoute();
  const { can } = getSeller2026PagePermissions(sellerContext);
  const canView = can("CATALOG_PRODUCT_READ");
  const canMutate = can("CATALOG_PRODUCT_UPDATE");

  const { i18n } = useTranslation();
  const [, setLangSync] = useState(0);

  useEffect(() => {
    const handleSync = () => setLangSync((c) => c + 1);
    i18n?.on?.("languageChanged", handleSync);
    window.addEventListener("storage", handleSync);
    window.addEventListener("seller_language_changed", handleSync);
    window.addEventListener("store_language_changed", handleSync);
    return () => {
      i18n?.off?.("languageChanged", handleSync);
      window.removeEventListener("storage", handleSync);
      window.removeEventListener("seller_language_changed", handleSync);
      window.removeEventListener("store_language_changed", handleSync);
    };
  }, [i18n]);

  const isIndo = isIndonesianLanguage(i18n);
  const t = isIndo ? SELLER_REVIEWS_I18N.id : SELLER_REVIEWS_I18N.en;

  const STATUS_TABS = useMemo(
    () => [
      { id: "all", label: t.allReviews, countKey: "totalReviews" },
      { id: "pending", label: t.pending, countKey: "pending" },
      { id: "published", label: t.published, countKey: "published" },
      { id: "hidden", label: t.hidden, countKey: "hidden" },
    ],
    [t]
  );

  const SORT_OPTIONS = useMemo(
    () => [
      ["newest", t.newest],
      ["oldest", t.oldest],
      ["rating_high", t.ratingHigh],
      ["rating_low", t.ratingLow],
    ],
    [t]
  );

  const status = ["pending", "published", "hidden"].includes(searchParams.get("status"))
    ? searchParams.get("status")
    : "all";
  const replyState = ["unreplied", "replied"].includes(searchParams.get("replyState"))
    ? searchParams.get("replyState")
    : "all";
  const sort = ["newest", "oldest", "rating_high", "rating_low"].includes(searchParams.get("sort"))
    ? searchParams.get("sort")
    : "newest";
  const page = readPositive(searchParams.get("page"), 1);
  const limit = Math.min(50, readPositive(searchParams.get("limit"), 10));
  const productId = readPositive(searchParams.get("productId"), 0);
  const rating = readPositive(searchParams.get("rating"), 0);
  const search = searchParams.get("search") || "";

  const query = useMemo(
    () => ({
      status,
      replyState: replyState !== "all" ? replyState : undefined,
      sort,
      page,
      limit,
      search: search || undefined,
      productId: productId || undefined,
      rating: rating || undefined,
    }),
    [limit, page, search, sort, status, replyState, productId, rating]
  );

  const reviewsQuery = useSeller2026Reviews(storeId, query);
  const { statusMutation, isMutating } = useSeller2026ReviewMutations(storeId);
  const view = reviewsQuery.data;
  const productsQuery = useSeller2026Products(storeId, { limit: 100 });
  const products = useMemo(
    () => productsQuery.data?.products || productsQuery.data?.items || [],
    [productsQuery.data]
  );

  const selectedProductName = useMemo(() => {
    if (!productId) return "";
    const match = products.find((p) => Number(p.id) === Number(productId));
    if (match?.name) return match.name;
    const fromReview = view?.items?.find((r) => Number(r.productId) === Number(productId));
    return fromReview?.productName || `#${productId}`;
  }, [productId, products, view?.items]);

  useEffect(() => {
    setSearchDraft(search);
  }, [search]);

  // Realtime debounced search (300ms)
  useEffect(() => {
    const trimmed = searchDraft.trim();
    if (trimmed === search) return undefined;
    const timer = window.setTimeout(() => {
      updateQuery({ search: trimmed, page: 1 });
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchDraft]);

  useEffect(() => {
    if (!openRowMenuId) return undefined;
    const handleOutside = (event) => {
      if (rowMenuContainerRef.current && !rowMenuContainerRef.current.contains(event.target)) {
        setOpenRowMenuId(null);
      }
    };
    const handleEsc = (event) => {
      if (event.key === "Escape") setOpenRowMenuId(null);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [openRowMenuId]);

  const updateQuery = (updates) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(updates).forEach(([key, value]) => {
      const isDefault =
        value === "" ||
        value == null ||
        (key === "status" && value === "all") ||
        (key === "replyState" && value === "all") ||
        (key === "sort" && value === "newest") ||
        (key === "page" && Number(value) === 1) ||
        (key === "limit" && Number(value) === 10) ||
        (key === "productId" && Number(value) === 0) ||
        (key === "rating" && Number(value) === 0);
      if (isDefault) next.delete(key);
      else next.set(key, String(value));
    });
    if (!Object.prototype.hasOwnProperty.call(updates, "page")) next.delete("page");
    setSearchParams(next);
  };

  const submitSearch = (event) => {
    event.preventDefault();
    updateQuery({ search: searchDraft.trim(), page: 1 });
  };

  const openReviewDetail = (reviewId, focus = "view") => {
    setOpenRowMenuId(null);
    setDetailFocus(focus);
    setSelectedReviewId(reviewId);
  };

  const handleQuickVisibility = async (review, nextStatus) => {
    setOpenRowMenuId(null);
    try {
      await statusMutation.mutateAsync({
        reviewId: review.id,
        payload: { status: nextStatus, reason: "" },
      });
      toast.success(nextStatus === "hidden" ? t.hideSuccess : t.publishSuccess);
    } catch (error) {
      toast.error(message(error, t.statusError));
    }
  };

  const handleExportCsv = () => {
    const rows = view?.items || [];
    if (!rows.length) {
      toast.error(t.exportEmpty);
      return;
    }
    const columns = [
      { key: "product", label: t.tableProduct },
      { key: "sku", label: t.sku },
      { key: "reviewer", label: t.tableReviewer },
      { key: "rating", label: t.tableRating },
      { key: "comment", label: t.tableComment },
      { key: "reply", label: t.storeReplyTitle },
      { key: "status", label: t.tableStatus },
      { key: "date", label: t.tableDate },
    ];
    const exportRows = rows.map((r) => ({
      product: r.productName,
      sku: r.productSku || "-",
      reviewer: r.reviewerName,
      rating: r.rating,
      comment: r.comment || "",
      reply: r.reply || "",
      status: r.status,
      date: formatReviewDateLabel(r.createdAt, isIndo),
    }));
    downloadCsvFile(columns, exportRows, `seller-reviews-${new Date().toISOString().slice(0, 10)}.csv`);
    toast.success(t.exportSuccess);
  };

  if (!canView) {
    return (
      <div className="seller2026-reviews-page">
        <section className="s26-reviews-state is-error">
          <h2>{isIndo ? "Akses Ulasan Tidak Tersedia" : "Reviews unavailable"}</h2>
          <p>
            {isIndo
              ? "Anda tidak memiliki izin untuk melihat ulasan produk."
              : "You do not have permission to view product reviews."}
          </p>
        </section>
      </div>
    );
  }

  if (selectedReviewId) {
    return (
      <ReviewDetailFullPage
        storeId={storeId}
        reviewId={selectedReviewId}
        initialFocus={detailFocus}
        canMutate={canMutate}
        isIndo={isIndo}
        onClose={() => setSelectedReviewId(null)}
        t={t}
      />
    );
  }

  if (reviewsQuery.isLoading) {
    return (
      <div className="seller2026-reviews-page">
        <LoadingState />
      </div>
    );
  }

  const stats = view?.stats || {};
  const pagination = view?.pagination || { page: 1, totalPages: 1, total: 0, from: 0, to: 0 };
  const pages = Array.from({ length: Math.min(5, pagination.totalPages) }, (_, index) => {
    const start = Math.max(1, Math.min(pagination.page - 2, pagination.totalPages - 4));
    return start + index;
  }).filter((value) => value <= pagination.totalPages);

  const hasAnyFilter = Boolean(search || status !== "all" || productId || rating || replyState !== "all");

  return (
    <div className="seller2026-reviews-page">
      <header className="s26-reviews-heading">
        <div>
          <h1>{t.pageTitle}</h1>
          <p>{t.pageSubtitle}</p>
        </div>
        <div className="s26-reviews-heading__actions">
          <button
            type="button"
            className="s26-reviews-header-btn"
            onClick={() => reviewsQuery.refetch()}
            disabled={reviewsQuery.isFetching}
          >
            <RefreshCw size={15} className={reviewsQuery.isFetching ? "animate-spin" : ""} />
            <span>{t.refresh}</span>
          </button>
          <button
            type="button"
            className="s26-reviews-header-btn"
            onClick={handleExportCsv}
            disabled={!view?.items?.length}
          >
            <Download size={15} />
            <span>{t.exportCsv}</span>
          </button>
        </div>
      </header>

      <section className="s26-reviews-stats">
        <StatCard
          icon={MessageSquareText}
          label={t.totalReviews}
          value={stats.totalReviews || 0}
          helper={t.totalReviewsHelper}
          tone="primary"
        />
        <StatCard
          icon={Star}
          label={t.averageRating}
          value={(stats.averageRating || 0).toFixed(1)}
          helper={t.averageRatingHelper}
          tone="accent"
        >
          <Stars rating={Math.round(stats.averageRating || 0)} compact t={t} />
        </StatCard>
        <StatCard
          icon={MessageCircle}
          label={t.pendingReplies}
          value={stats.pendingReplies || 0}
          helper={t.pendingRepliesHelper}
          tone="orange"
          selected={replyState === "unreplied"}
          onClick={() =>
            updateQuery({
              replyState: replyState === "unreplied" ? "all" : "unreplied",
              page: 1,
            })
          }
        />
        <StatCard
          icon={TrendingUp}
          label={t.responseRate}
          value={`${stats.responseRate || 0}%`}
          helper={t.responseRateHelper}
          tone="rate"
        />
      </section>

      <section className="s26-reviews-toolbar">
        <div className="s26-reviews-tabs" role="tablist" aria-label="Review status">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={status === tab.id}
              className={status === tab.id ? "is-active" : ""}
              onClick={() => updateQuery({ status: tab.id, page: 1 })}
            >
              {tab.label} <span>{stats[tab.countKey] || 0}</span>
            </button>
          ))}
        </div>
        <div className="s26-reviews-controls">
          <form onSubmit={submitSearch} className="s26-reviews-search">
            <Search size={18} />
            <input
              value={searchDraft}
              onChange={(event) => setSearchDraft(event.target.value)}
              placeholder={t.searchPlaceholder}
              aria-label={t.searchPlaceholder}
            />
            {searchDraft ? (
              <button
                type="button"
                className="s26-reviews-search-clear"
                aria-label={t.clearSearch}
                onClick={() => {
                  setSearchDraft("");
                  updateQuery({ search: "", page: 1 });
                }}
              >
                <X size={14} />
              </button>
            ) : null}
          </form>
          <button
            type="button"
            className={filtersOpen ? "is-active" : ""}
            onClick={() => setFiltersOpen((value) => !value)}
          >
            <Filter size={18} /> {t.filters}
          </button>
          <select
            value={sort}
            onChange={(event) => updateQuery({ sort: event.target.value, page: 1 })}
            aria-label="Sort reviews"
          >
            {SORT_OPTIONS.map(([value, label]) => (
              <option value={value} key={value}>
                {t.sortPrefix} {label}
              </option>
            ))}
          </select>
        </div>
      </section>

      {filtersOpen ? (
        <section className="s26-reviews-filter-panel">
          <label>
            {t.tableStatus}
            <select
              value={status}
              onChange={(event) => updateQuery({ status: event.target.value, page: 1 })}
            >
              {STATUS_TABS.map((tab) => (
                <option value={tab.id} key={tab.id}>
                  {tab.label}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t.replyStateLabel}
            <select
              value={replyState}
              onChange={(event) => updateQuery({ replyState: event.target.value, page: 1 })}
            >
              <option value="all">{t.allReplyStates}</option>
              <option value="unreplied">{t.unrepliedOnly}</option>
              <option value="replied">{t.repliedOnly}</option>
            </select>
          </label>
          <label>
            {t.tableProduct}
            <select
              value={productId || ""}
              onChange={(event) => updateQuery({ productId: event.target.value, page: 1 })}
            >
              <option value="">{t.allProducts}</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t.tableRating}
            <select
              value={rating || ""}
              onChange={(event) => updateQuery({ rating: event.target.value, page: 1 })}
            >
              <option value="">{t.allRatings}</option>
              {[5, 4, 3, 2, 1].map((value) => (
                <option value={value} key={value}>
                  {value} {isIndo ? t.starUnit : value > 1 ? "Stars" : "Star"}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t.rowsPerPage}
            <select
              value={limit}
              onChange={(event) => updateQuery({ limit: Number(event.target.value), page: 1 })}
            >
              {[10, 20, 50].map((value) => (
                <option value={value} key={value}>
                  {value}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            onClick={() => {
              setSearchDraft("");
              setSearchParams({});
            }}
          >
            {t.resetFilters}
          </button>
        </section>
      ) : null}

      {productId || rating || replyState !== "all" ? (
        <div
          className="s26-reviews-active-filters"
          style={{ display: "flex", gap: "8px", alignItems: "center", margin: "4px 0", flexWrap: "wrap" }}
        >
          <span style={{ fontSize: "13px", color: "var(--review-muted)" }}>{t.activeFilters}</span>
          {productId ? (
            <button
              type="button"
              className="s26-review-status is-published"
              style={{ display: "inline-flex", alignItems: "center", gap: "4px", border: "none" }}
              onClick={() => updateQuery({ productId: "" })}
            >
              {selectedProductName} <X size={13} />
            </button>
          ) : null}
          {rating ? (
            <button
              type="button"
              className="s26-review-status is-published"
              style={{ display: "inline-flex", alignItems: "center", gap: "4px", border: "none" }}
              onClick={() => updateQuery({ rating: "" })}
            >
              {rating} {isIndo ? t.starUnit : rating > 1 ? "Stars" : "Star"} <X size={13} />
            </button>
          ) : null}
          {replyState !== "all" ? (
            <button
              type="button"
              className="s26-review-status is-pending"
              style={{ display: "inline-flex", alignItems: "center", gap: "4px", border: "none" }}
              onClick={() => updateQuery({ replyState: "all" })}
            >
              {replyState === "unreplied" ? t.unrepliedOnly : t.repliedOnly} <X size={13} />
            </button>
          ) : null}
          <button
            type="button"
            className="s26-reviews-clear-all-btn"
            onClick={() => {
              setSearchDraft("");
              setSearchParams({});
            }}
          >
            {t.clearAll}
          </button>
        </div>
      ) : null}

      {reviewsQuery.isError ? (
        <section className="s26-reviews-state is-error">
          <MessageSquareText size={34} />
          <h2>{isIndo ? "Gagal memuat ulasan" : "Unable to load reviews"}</h2>
          <p>{message(reviewsQuery.error, isIndo ? "Silakan coba lagi." : "Please try again.")}</p>
          <button type="button" onClick={() => reviewsQuery.refetch()}>
            <RefreshCw size={16} /> {t.retry}
          </button>
        </section>
      ) : view?.items.length === 0 ? (
        <section className="s26-reviews-state">
          <PackageOpen size={38} />
          <h2>{t.noReviewsFound}</h2>
          <p>{hasAnyFilter ? t.noReviewsDescFiltered : t.noReviewsDescEmpty}</p>
          {hasAnyFilter ? (
            <button
              type="button"
              onClick={() => {
                setSearchDraft("");
                setSearchParams({});
              }}
            >
              {t.clearFilters}
            </button>
          ) : null}
        </section>
      ) : (
        <section className="s26-reviews-table-wrap" ref={rowMenuContainerRef}>
          <table className="s26-reviews-table">
            <thead>
              <tr>
                <th>{t.tableProduct}</th>
                <th>{t.tableReviewer}</th>
                <th>{t.tableRating}</th>
                <th>{t.tableComment}</th>
                <th>{t.tableDate}</th>
                <th>{t.tableStatus}</th>
                <th>{t.tableActions}</th>
              </tr>
            </thead>
            <tbody>
              {view.items.map((review) => {
                const isMenuOpen = String(openRowMenuId) === String(review.id);
                return (
                  <tr key={review.id}>
                    <td data-label={t.tableProduct}>
                      <div
                        className="s26-review-product"
                        style={{ cursor: "pointer" }}
                        onClick={() => updateQuery({ productId: review.productId, page: 1 })}
                        title={t.filterByProduct}
                      >
                        <ProductThumb review={review} />
                        <div>
                          <strong>{review.productName}</strong>
                          <span>{t.sku}: {review.productSku || "-"}</span>
                          <small>{rupiah(review.productPrice)}</small>
                        </div>
                      </div>
                    </td>
                    <td data-label={t.tableReviewer}>
                      <div className="s26-review-reviewer">
                        <span className="s26-review-avatar">{review.reviewerInitials}</span>
                        <div>
                          <strong>{review.reviewerName}</strong>
                          {review.verifiedBuyer ? <span>{t.verifiedBuyer}</span> : null}
                        </div>
                      </div>
                    </td>
                    <td data-label={t.tableRating}>
                      <Stars rating={review.rating} compact t={t} />
                    </td>
                    <td
                      data-label={t.tableComment}
                      className="s26-review-comment-cell"
                      onClick={() => openReviewDetail(review.id, "view")}
                      style={{ cursor: "pointer" }}
                    >
                      <p className="s26-review-comment">{review.comment || t.noComment}</p>
                      <div className="s26-review-meta-badges">
                        {review.reply ? (
                          <small className="s26-review-replied">{t.storeReplied}</small>
                        ) : null}
                        {review.images?.length > 0 ? (
                          <span className="s26-review-photo-badge">
                            <ImageIcon size={11} /> {review.images.length} {t.photoCount}
                          </span>
                        ) : null}
                        {review.isReported ? (
                          <span className="s26-review-reported-badge">
                            <Flag size={11} /> {t.reported}
                          </span>
                        ) : null}
                      </div>
                    </td>
                    <td data-label={t.tableDate}>
                      <time className="s26-review-date">
                        {formatReviewDateLabel(review.createdAt, isIndo)}
                      </time>
                    </td>
                    <td data-label={t.tableStatus}>
                      <ReviewStatus review={review} t={t} />
                    </td>
                    <td data-label={t.tableActions}>
                      <div className="s26-review-row-actions">
                        <button
                          type="button"
                          onClick={() =>
                            openReviewDetail(review.id, review.reply ? "view" : "reply")
                          }
                        >
                          <MessageCircle size={16} /> {review.reply ? t.viewBtn : t.replyBtn}
                        </button>
                        <button
                          type="button"
                          aria-label={t.viewReviewAria}
                          title={t.viewReviewAria}
                          onClick={() => openReviewDetail(review.id, "view")}
                        >
                          <Eye size={17} />
                        </button>
                        <div className="s26-review-row-menu-wrap">
                          <button
                            type="button"
                            aria-label={t.moreActions}
                            aria-haspopup="menu"
                            aria-expanded={isMenuOpen}
                            onClick={() =>
                              setOpenRowMenuId((cur) =>
                                String(cur) === String(review.id) ? null : review.id
                              )
                            }
                          >
                            <MoreHorizontal size={17} />
                          </button>
                          {isMenuOpen ? (
                            <div className="s26-review-row-menu" role="menu">
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => openReviewDetail(review.id, "view")}
                              >
                                <Eye size={14} /> {t.quickViewDetail}
                              </button>
                              <button
                                type="button"
                                role="menuitem"
                                disabled={!canMutate}
                                onClick={() => openReviewDetail(review.id, "reply")}
                              >
                                <MessageCircle size={14} /> {t.quickReply}
                              </button>
                              {review.isPending || review.isHidden ? (
                                <button
                                  type="button"
                                  role="menuitem"
                                  disabled={!canMutate || isMutating}
                                  onClick={() => handleQuickVisibility(review, "published")}
                                >
                                  <Eye size={14} /> {t.quickPublish}
                                </button>
                              ) : null}
                              {review.isPending || review.isPublished ? (
                                <button
                                  type="button"
                                  role="menuitem"
                                  disabled={!canMutate || isMutating}
                                  onClick={() => handleQuickVisibility(review, "hidden")}
                                >
                                  <EyeOff size={14} /> {t.quickHide}
                                </button>
                              ) : null}
                              <button
                                type="button"
                                role="menuitem"
                                className="is-danger"
                                disabled={!canMutate}
                                onClick={() => openReviewDetail(review.id, "report")}
                              >
                                <Flag size={14} /> {t.quickReport}
                              </button>
                              {review.productSlug ? (
                                <Link
                                  to={`/product/${encodeURIComponent(review.productSlug)}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  role="menuitem"
                                  onClick={() => setOpenRowMenuId(null)}
                                >
                                  <ExternalLink size={14} /> {t.viewProduct}
                                </Link>
                              ) : null}
                            </div>
                          ) : null}
                        </div>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      )}

      {!reviewsQuery.isError && pagination.total > 0 ? (
        <footer className="s26-reviews-pagination">
          <span>
            {t.showing} {pagination.from} {t.to} {pagination.to} {t.of} {pagination.total}{" "}
            {t.reviews}
          </span>
          <div>
            <button
              type="button"
              disabled={pagination.page <= 1}
              onClick={() => updateQuery({ page: pagination.page - 1 })}
              aria-label={t.prevPage}
            >
              <ChevronLeft size={17} />
            </button>
            {pages.map((number) => (
              <button
                type="button"
                key={number}
                className={number === pagination.page ? "is-active" : ""}
                onClick={() => updateQuery({ page: number })}
              >
                {number}
              </button>
            ))}
            <button
              type="button"
              disabled={pagination.page >= pagination.totalPages}
              onClick={() => updateQuery({ page: pagination.page + 1 })}
              aria-label={t.nextPage}
            >
              <ChevronRight size={17} />
            </button>
            <select
              value={limit}
              onChange={(event) => updateQuery({ limit: Number(event.target.value), page: 1 })}
              aria-label={t.reviewsPerPage}
            >
              {[10, 20, 50].map((value) => (
                <option value={value} key={value}>
                  {value} {t.perPage}
                </option>
              ))}
            </select>
          </div>
        </footer>
      ) : null}
    </div>
  );
}
