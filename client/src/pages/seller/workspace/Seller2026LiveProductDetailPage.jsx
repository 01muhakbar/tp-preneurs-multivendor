import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import {
  AlertTriangle,
  ArrowLeft,
  Box,
  Briefcase,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  Globe,
  Image,
  MessageSquare,
  PackageOpen,
  Ruler,
  Scale,
  Send,
  ShieldCheck,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import { resolveAssetUrl } from "../../../lib/assetUrl.js";
import { sanitizeRichTextHtml } from "../../../utils/sanitizeRichTextHtml.js";
import {
  deleteSellerProduct,
  duplicateSellerProduct,
  setSellerProductPublished,
  submitSellerProductDraftForReview,
} from "../../../api/sellerProducts.ts";
import { adaptSeller2026ProductDetailPresentation } from "../../../api/seller2026/productDetail.adapter.ts";
import { useSeller2026ProductDetail } from "../../../hooks/seller2026/useSeller2026ProductDetail.ts";
import { useSellerWorkspaceRoute } from "../../../utils/sellerWorkspaceRoute.js";
import { getSeller2026PagePermissions } from "./seller2026PagePermissions.js";
import "../../../features/sellerWorkspace2026/SellerWorkspace2026.css";

const currency = (value) =>
  `Rp ${new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 }).format(Number(value || 0))}`;

const formatDate = (value, isId) => {
  const parsed = new Date(value);
  if (!value || Number.isNaN(parsed.getTime())) {
    return isId ? "Belum tersedia" : "Not available";
  }
  return new Intl.DateTimeFormat(isId ? "id-ID" : "en-US", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: !isId,
  }).format(parsed);
};

const tone = (label) => {
  const value = String(label).toLowerCase();
  if (
    ["active", "aktif", "approved", "disetujui", "visible", "tayang", "in stock", "tersedia", "listed"].some((item) =>
      value.includes(item)
    )
  ) {
    return "success";
  }
  if (
    ["low", "menipis", "habis", "out of stock", "draft", "draf", "revision", "revisi", "blocked", "terblokir"].some(
      (item) => value.includes(item)
    )
  ) {
    return "warning";
  }
  if (["pending", "submitted", "menunggu", "diajukan"].some((item) => value.includes(item))) {
    return "info";
  }
  return "neutral";
};

function Pill({ children, toneOverride }) {
  return (
    <span className={`seller2026-pill seller2026-pill--${toneOverride || tone(children)}`}>
      {children}
    </span>
  );
}

const hasHtmlTag = (text) => /<\/?[a-z][\s\S]*>/i.test(String(text || ""));

const toErrorMessage = (error, fallback) =>
  error?.response?.data?.message || error?.message || fallback;

export default function Seller2026LiveProductDetailPage() {
  const { productId } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { i18n } = useTranslation();
  const {
    sellerContext,
    workspaceStoreId: storeId,
    workspaceRoutes,
    isId: outletIsId = false,
  } = useSellerWorkspaceRoute();
  const isId = Boolean(outletIsId || String(i18n.language || "").toLowerCase().startsWith("id"));
  const { can } = getSeller2026PagePermissions(sellerContext);
  const canView = can("CATALOG_PRODUCT_READ");
  const canEdit = can("CATALOG_PRODUCT_UPDATE");
  const canCreate = can("CATALOG_PRODUCT_CREATE");
  const canDelete = can("CATALOG_PRODUCT_DELETE");
  const canSubmit = can("CATALOG_PRODUCT_SUBMIT");
  const canPublish = can("CATALOG_PRODUCT_PUBLISH");

  const query = useSeller2026ProductDetail(storeId, productId, { enabled: canView });
  const data = useMemo(() => adaptSeller2026ProductDetailPresentation(query.data), [query.data]);
  const [activeImage, setActiveImage] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [notice, setNotice] = useState(null);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const invalidateAllProductCaches = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["seller2026", "products", storeId] }),
      queryClient.invalidateQueries({ queryKey: ["seller2026", "product-detail", storeId] }),
      queryClient.invalidateQueries({ queryKey: ["seller2026", "product-detail"] }),
      queryClient.invalidateQueries({ queryKey: ["admin-products"] }),
      queryClient.invalidateQueries({ queryKey: ["storefront", "products"] }),
      queryClient.invalidateQueries({ queryKey: ["storefront", "product"] }),
      queryClient.invalidateQueries({ queryKey: ["public-products"] }),
    ]);
  };

  const publishMutation = useMutation({
    mutationFn: (published) => setSellerProductPublished(storeId, productId, published),
    onSuccess: async (_res, published) => {
      await invalidateAllProductCaches();
      setNotice({
        type: "success",
        text: published
          ? isId
            ? "Produk sekarang ditayangkan di etalase."
            : "Product is now published to the storefront."
          : isId
            ? "Produk disembunyikan dari etalase."
            : "Product is now hidden from the storefront.",
      });
    },
    onError: (err) => {
      setNotice({
        type: "error",
        text: toErrorMessage(
          err,
          isId ? "Gagal mengubah status tayang produk." : "Failed to update publish visibility."
        ),
      });
    },
  });

  const submitReviewMutation = useMutation({
    mutationFn: () => submitSellerProductDraftForReview(storeId, productId),
    onSuccess: async () => {
      await invalidateAllProductCaches();
      setNotice({
        type: "success",
        text: isId
          ? "Produk berhasil diajukan untuk tinjauan Admin."
          : "Product submitted for Admin review.",
      });
    },
    onError: (err) => {
      setNotice({
        type: "error",
        text: toErrorMessage(
          err,
          isId ? "Gagal mengajukan tinjauan produk." : "Failed to submit product for review."
        ),
      });
    },
  });

  const duplicateMutation = useMutation({
    mutationFn: () => duplicateSellerProduct(storeId, productId),
    onSuccess: async (res) => {
      await invalidateAllProductCaches();
      const newId = res?.id ?? res?.data?.id ?? null;
      setNotice({
        type: "success",
        text: isId
          ? "Produk berhasil diduplikasi sebagai draf baru."
          : "Product duplicated as a new draft.",
      });
      if (newId) {
        navigate(workspaceRoutes.productEdit(newId));
      }
    },
    onError: (err) => {
      setNotice({
        type: "error",
        text: toErrorMessage(
          err,
          isId ? "Gagal menduplikasi produk." : "Failed to duplicate product."
        ),
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => deleteSellerProduct(storeId, productId),
    onSuccess: async (res) => {
      setConfirmDeleteOpen(false);
      await invalidateAllProductCaches();
      if (res?.archived && !res?.deleted) {
        setNotice({
          type: "info",
          text:
            res?.message ||
            (isId
              ? "Produk diarsipkan (status Nonaktif) karena memiliki riwayat publikasi/pesanan."
              : "Product was archived (Inactive) because it has publication or order history."),
        });
      } else {
        navigate(workspaceRoutes.catalog(), { replace: true });
      }
    },
    onError: (err) => {
      setConfirmDeleteOpen(false);
      setNotice({
        type: "error",
        text: toErrorMessage(
          err,
          isId ? "Gagal menghapus produk." : "Failed to delete product."
        ),
      });
    },
  });

  useEffect(() => {
    if (!isFullscreen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === "Escape") setIsFullscreen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isFullscreen]);

  useEffect(() => {
    setActiveImage(0);
  }, [productId]);

  const product = data?.product || null;
  const sanitizedDescriptionHtml = useMemo(() => {
    const raw = String(product?.description || "").trim();
    if (!raw || raw === "Product description is not available yet.") return "";
    if (hasHtmlTag(raw)) {
      return sanitizeRichTextHtml(raw);
    }
    return "";
  }, [product?.description]);

  if (!canView) {
    return (
      <div className="seller2026-dashboard">
        <div className="seller2026-error">
          <ShieldCheck size={18} />
          {isId
            ? "Anda tidak memiliki izin untuk melihat detail produk ini."
            : "You do not have permission to view this product."}
        </div>
      </div>
    );
  }
  if (query.isLoading) {
    return (
      <div className="seller2026-dashboard seller2026-product-detail">
        <div className="seller2026-skeleton seller2026-skeleton--hero" />
      </div>
    );
  }
  if (query.isError || !data || !product) {
    return (
      <div className="seller2026-dashboard">
        <div className="seller2026-error">
          {isId ? "Gagal memuat detail produk." : "Unable to load product."}
          <button type="button" onClick={query.refetch}>
            {isId ? "Coba Lagi" : "Retry"}
          </button>
        </div>
      </div>
    );
  }

  const images = product.gallery || [];
  const isStorefrontLive = Boolean(product.storefrontVisible && product.slug);
  const publicUrl = isStorefrontLive ? `/product/${encodeURIComponent(product.slug)}` : null;

  const isLockedForReview =
    product.status === "draft" &&
    (product.submissionStatus === "submitted" || product.submissionStatus === "review_queue");
  const isNeedsRevision = product.submissionStatus === "needs_revision";
  const revisionNoteMessage =
    product.revisionNote || data.revisionNotes?.[0]?.message || "";

  const lifecycleLabel =
    product.status === "active"
      ? isId
        ? "Aktif"
        : "Active"
      : product.status === "submitted"
        ? isId
          ? "Diajukan"
          : "Submitted"
        : product.status === "needs_revision"
          ? isId
            ? "Perlu Revisi"
            : "Needs Revision"
          : product.status === "inactive"
            ? isId
              ? "Diarsipkan"
              : "Archived"
            : isId
              ? "Draf"
              : "Draft";

  const visibilityLabel = product.storefrontVisible
    ? isId
      ? "Tayang di Etalase"
      : "Visible in Storefront"
    : product.isPublished
      ? isId
        ? "Dipublikasi (Terblokir)"
        : "Published (Blocked)"
      : isId
        ? "Tersembunyi"
        : "Hidden";

  const inventoryLabel =
    product.stock <= 0
      ? isId
        ? "Stok Habis"
        : "Out of Stock"
      : product.stock <= Math.max(product.lowStockThreshold || 10, 1)
        ? isId
          ? "Stok Menipis"
          : "Low Stock"
        : isId
          ? "Stok Tersedia"
          : "In Stock";

  const reviewLabel =
    product.submissionStatus === "submitted" || product.submissionStatus === "review_queue"
      ? isId
        ? "Menunggu Review Admin"
        : "Pending Admin Review"
      : product.submissionStatus === "needs_revision"
        ? isId
          ? "Perlu Revisi"
          : "Needs Revision"
        : product.status === "active"
          ? isId
            ? "Disetujui"
            : "Approved"
          : isId
            ? "Belum Diajukan"
            : "Not Submitted";

  const formattedWeight = (() => {
    if (product.weight != null && product.weight > 0) {
      return `${product.weight} ${product.weightUnit || "kg"}`;
    }
    if (product.weightGrams != null && product.weightGrams > 0) {
      return product.weightGrams >= 1000
        ? `${(product.weightGrams / 1000).toFixed(2).replace(/\.?0+$/, "")} kg (${product.weightGrams} g)`
        : `${product.weightGrams} g`;
    }
    return isId ? "Belum diatur" : "Not set";
  })();

  const formattedDimensions = (() => {
    const d = product.dimensions;
    if (!d) return isId ? "Belum diatur" : "Not set";
    const parts = [d.length, d.width, d.height].map((v) => (v != null && v > 0 ? v : "-"));
    return `${parts.join(" × ")} ${d.unit || "cm"}`;
  })();

  const isBusyAction =
    publishMutation.isPending ||
    submitReviewMutation.isPending ||
    duplicateMutation.isPending ||
    deleteMutation.isPending;

  return (
    <div className="seller2026-dashboard seller2026-product-detail">
      <div className="seller2026-detail__breadcrumbs">
        <Link to={workspaceRoutes.catalog()}>{isId ? "Katalog" : "Catalog"}</Link>
        <ChevronRight size={14} />
        <Link to={workspaceRoutes.catalog()}>{isId ? "Produk" : "Products"}</Link>
        <ChevronRight size={14} />
        <span>{product.name}</span>
      </div>

      <header className="seller2026-detail__header">
        <div>
          <h1>{isId ? "Detail Produk" : "Product Details"}</h1>
          <p>
            {isId
              ? "Spesifikasi produk, stok inventori, status tinjauan, dan pratinjau etalase."
              : "Product specifications, inventory, review status, and storefront preview."}
          </p>
          <div style={{ display: "flex", gap: "6px", alignItems: "center", flexWrap: "wrap", marginTop: "6px" }}>
            <Pill>{lifecycleLabel}</Pill>
            {product.productType === "service" ? (
              <span
                className="seller2026-pill"
                style={{
                  background: "rgba(249, 115, 22, 0.2)",
                  color: "#f97316",
                  borderColor: "rgba(249, 115, 22, 0.4)",
                  fontWeight: 600,
                }}
              >
                🛠️ {isId ? "Layanan (Jasa)" : "Service"}
              </span>
            ) : product.productType === "digital" ? (
              <span
                className="seller2026-pill"
                style={{
                  background: "rgba(168, 85, 247, 0.2)",
                  color: "#c084fc",
                  borderColor: "rgba(168, 85, 247, 0.4)",
                  fontWeight: 600,
                }}
              >
                ⚡ {isId ? "Produk Digital" : "Digital Product"}
              </span>
            ) : (
              <span
                className="seller2026-pill"
                style={{
                  background: "rgba(59, 130, 246, 0.2)",
                  color: "#60a5fa",
                  borderColor: "rgba(59, 130, 246, 0.4)",
                  fontWeight: 600,
                }}
              >
                📦 {isId ? "Produk Fisik" : "Physical Product"}
              </span>
            )}
            <Pill>{visibilityLabel}</Pill>
            <Pill>{inventoryLabel}</Pill>
            <Pill>{reviewLabel}</Pill>
          </div>
        </div>
        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
          <Link to={workspaceRoutes.catalog()}>
            <ArrowLeft size={16} />
            {isId ? "Kembali" : "Back to Catalog"}
          </Link>
          {publicUrl ? (
            <a href={publicUrl} target="_blank" rel="noreferrer">
              <Eye size={16} />
              {isId ? "Lihat di Toko" : "View in Store"}
              <ExternalLink size={14} />
            </a>
          ) : (
            <span
              className="is-disabled"
              title={
                isId
                  ? "Produk belum tayang aktif di etalase publik."
                  : "Product is not currently visible on the public storefront."
              }
            >
              <Eye size={16} />
              {isId ? "Belum Tayang" : "Not Live"}
            </span>
          )}
          {canSubmit && product.canSubmitReview ? (
            <button
              type="button"
              onClick={() => submitReviewMutation.mutate()}
              disabled={isBusyAction}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                padding: "8px 14px",
                borderRadius: "10px",
                border: "1px solid rgba(56, 189, 248, 0.45)",
                background: "rgba(14, 165, 233, 0.16)",
                color: "#7dd3fc",
                fontWeight: 600,
                cursor: isBusyAction ? "not-allowed" : "pointer",
              }}
            >
              <Send size={15} />
              {submitReviewMutation.isPending
                ? isId
                  ? "Mengajukan..."
                  : "Submitting..."
                : product.submitReviewAction === "resubmit_review"
                  ? isId
                    ? "Ajukan Ulang Review"
                    : "Resubmit Review"
                  : isId
                    ? "Ajukan Review"
                    : "Submit for Review"}
            </button>
          ) : null}
          {canPublish && product.status === "active" ? (
            <button
              type="button"
              onClick={() => publishMutation.mutate(!product.isPublished)}
              disabled={isBusyAction}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                padding: "8px 14px",
                borderRadius: "10px",
                border: "1px solid rgba(148, 163, 184, 0.3)",
                background: product.isPublished
                  ? "rgba(245, 158, 11, 0.14)"
                  : "rgba(34, 197, 94, 0.16)",
                color: product.isPublished ? "#fbbf24" : "#4ade80",
                fontWeight: 600,
                cursor: isBusyAction ? "not-allowed" : "pointer",
              }}
            >
              {product.isPublished ? <EyeOff size={15} /> : <Eye size={15} />}
              {publishMutation.isPending
                ? isId
                  ? "Memproses..."
                  : "Updating..."
                : product.isPublished
                  ? isId
                    ? "Sembunyikan"
                    : "Hide"
                  : isId
                    ? "Tayangkan"
                    : "Publish"}
            </button>
          ) : null}
          {canCreate ? (
            <button
              type="button"
              onClick={() => duplicateMutation.mutate()}
              disabled={isBusyAction}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                padding: "8px 12px",
                borderRadius: "10px",
                border: "1px solid rgba(148, 163, 184, 0.25)",
                background: "rgba(255, 255, 255, 0.04)",
                color: "inherit",
                fontWeight: 600,
                cursor: isBusyAction ? "not-allowed" : "pointer",
              }}
              title={isId ? "Duplikasi produk sebagai draf baru" : "Duplicate as new draft"}
            >
              <Copy size={15} />
              {isId ? "Duplikasi" : "Duplicate"}
            </button>
          ) : null}
          {canDelete ? (
            <button
              type="button"
              onClick={() => setConfirmDeleteOpen(true)}
              disabled={isBusyAction}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                padding: "8px 12px",
                borderRadius: "10px",
                border: "1px solid rgba(239, 68, 68, 0.35)",
                background: "rgba(239, 68, 68, 0.12)",
                color: "#f87171",
                fontWeight: 600,
                cursor: isBusyAction ? "not-allowed" : "pointer",
              }}
              title={isId ? "Hapus atau arsipkan produk" : "Delete or archive product"}
            >
              <Trash2 size={15} />
              {isId ? "Hapus" : "Delete"}
            </button>
          ) : null}
          {canEdit ? (
            <Link
              className="is-primary"
              to={workspaceRoutes.productEdit(product.id)}
              title={
                isLockedForReview
                  ? isId
                    ? "Produk sedang menunggu review Admin (mode baca)"
                    : "Product is pending Admin review (read-only)"
                  : undefined
              }
            >
              <Edit3 size={16} />
              {isId ? "Edit Produk" : "Edit Product"}
            </Link>
          ) : null}
        </div>
      </header>

      {notice ? (
        <div
          role={notice.type === "error" ? "alert" : "status"}
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "12px",
            padding: "12px 16px",
            borderRadius: "12px",
            marginBottom: "16px",
            border:
              notice.type === "error"
                ? "1px solid rgba(239, 68, 68, 0.45)"
                : notice.type === "info"
                  ? "1px solid rgba(56, 189, 248, 0.45)"
                  : "1px solid rgba(34, 197, 94, 0.45)",
            background:
              notice.type === "error"
                ? "rgba(239, 68, 68, 0.12)"
                : notice.type === "info"
                  ? "rgba(14, 165, 233, 0.12)"
                  : "rgba(34, 197, 94, 0.12)",
            color:
              notice.type === "error"
                ? "#fca5a5"
                : notice.type === "info"
                  ? "#7dd3fc"
                  : "#86efac",
            fontSize: "13.5px",
            fontWeight: 500,
          }}
        >
          <span style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
            {notice.type === "error" ? <AlertTriangle size={16} /> : <CheckCircle2 size={16} />}
            {notice.text}
          </span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            style={{ background: "none", border: "none", color: "inherit", cursor: "pointer" }}
            aria-label={isId ? "Tutup notifikasi" : "Dismiss notice"}
          >
            <X size={16} />
          </button>
        </div>
      ) : null}

      {isNeedsRevision ? (
        <div
          role="alert"
          style={{
            display: "flex",
            alignItems: "flex-start",
            justifyContent: "space-between",
            gap: "14px",
            flexWrap: "wrap",
            padding: "14px 18px",
            borderRadius: "12px",
            marginBottom: "16px",
            border: "1px solid rgba(245, 158, 11, 0.5)",
            background: "rgba(245, 158, 11, 0.12)",
          }}
        >
          <div style={{ display: "flex", alignItems: "flex-start", gap: "10px", flex: 1 }}>
            <AlertTriangle size={18} style={{ color: "#f59e0b", flexShrink: 0, marginTop: "2px" }} />
            <div>
              <strong style={{ color: "#fbbf24", display: "block", marginBottom: "4px" }}>
                {isId ? "Admin Meminta Revisi Produk" : "Admin Requested Product Revisions"}
              </strong>
              <p style={{ margin: 0, fontSize: "13.5px", whiteSpace: "pre-line", opacity: 0.92 }}>
                {revisionNoteMessage ||
                  (isId
                    ? "Silakan periksa kelengkapan detail produk Anda, perbaiki, lalu ajukan ulang tinjauan."
                    : "Please review your product details, apply the requested fixes, and resubmit for review.")}
              </p>
            </div>
          </div>
          {canEdit ? (
            <Link
              to={workspaceRoutes.productEdit(product.id)}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                padding: "8px 14px",
                borderRadius: "8px",
                background: "#f59e0b",
                color: "#0f172a",
                fontWeight: 700,
                fontSize: "13px",
                textDecoration: "none",
              }}
            >
              <Edit3 size={14} />
              {isId ? "Perbaiki Sekarang" : "Fix Now"}
            </Link>
          ) : null}
        </div>
      ) : isLockedForReview ? (
        <div
          role="status"
          style={{
            display: "flex",
            alignItems: "flex-start",
            gap: "10px",
            padding: "12px 16px",
            borderRadius: "12px",
            marginBottom: "16px",
            border: "1px solid rgba(56, 189, 248, 0.45)",
            background: "rgba(14, 165, 233, 0.12)",
          }}
        >
          <Clock size={18} style={{ color: "#38bdf8", flexShrink: 0, marginTop: "2px" }} />
          <div>
            <strong style={{ color: "#7dd3fc", display: "block", marginBottom: "2px" }}>
              {isId
                ? "Sedang Menunggu Persetujuan Admin"
                : "Pending Admin Approval"}
            </strong>
            <span style={{ fontSize: "13px", opacity: 0.9 }}>
              {isId
                ? "Pengeditan dikunci sementara hingga Admin menyetujui atau memberikan catatan revisi."
                : "Editing is temporarily locked until Admin approves or requests revisions."}
            </span>
          </div>
        </div>
      ) : null}

      <section className="seller2026-detail__overview">
        <div className="seller2026-product-gallery">
          <div className="seller2026-product-gallery__main">
            {images[activeImage] ? (
              <img
                src={resolveAssetUrl(images[activeImage])}
                alt={product.name}
                onClick={() => setIsFullscreen(true)}
                style={{ cursor: "zoom-in" }}
              />
            ) : (
              <div>
                <Image size={42} />
                <span>{isId ? "Belum ada gambar" : "No image"}</span>
              </div>
            )}
            {images.length > 1 ? (
              <>
                <button
                  type="button"
                  className="is-prev"
                  onClick={() => setActiveImage((activeImage - 1 + images.length) % images.length)}
                  aria-label={isId ? "Gambar sebelumnya" : "Previous image"}
                >
                  <ChevronLeft />
                </button>
                <button
                  type="button"
                  className="is-next"
                  onClick={() => setActiveImage((activeImage + 1) % images.length)}
                  aria-label={isId ? "Gambar berikutnya" : "Next image"}
                >
                  <ChevronRight />
                </button>
              </>
            ) : null}
          </div>
          {images.length ? (
            <div className="seller2026-product-gallery__thumbs">
              {images.slice(0, 5).map((url, index) => (
                <button
                  type="button"
                  className={index === activeImage ? "is-active" : ""}
                  onClick={() => setActiveImage(index)}
                  key={url}
                  aria-label={isId ? `Lihat gambar ${index + 1}` : `View image ${index + 1}`}
                >
                  <img src={resolveAssetUrl(url)} alt="" />
                </button>
              ))}
              {images.length > 5 ? <span>+{images.length - 5}</span> : null}
            </div>
          ) : null}
        </div>

        <div className="seller2026-product-summary">
          <div className="seller2026-product-summary__content">
            <h2>{product.name}</h2>
            <small>{product.slug || product.sku}</small>
            <div className="seller2026-product-summary__price">
              <strong>{currency(data.pricing.effectivePrice)}</strong>
              {data.pricing.discount ? <del>{currency(data.pricing.regularPrice)}</del> : null}
            </div>
            <div className="seller2026-product-summary__stock">
              <Pill>
                {isId ? `Stok: ${product.stock}` : `Stock: ${product.stock}`}
              </Pill>
              <Pill>{inventoryLabel}</Pill>
              {product.lowStockThreshold ? (
                <Pill toneOverride="neutral">
                  {isId
                    ? `Batas Rendah: ${product.lowStockThreshold}`
                    : `Low Threshold: ${product.lowStockThreshold}`}
                </Pill>
              ) : null}
            </div>
            {sanitizedDescriptionHtml ? (
              <div
                className="seller2026-product-summary__description-html"
                style={{
                  fontSize: "13.5px",
                  lineHeight: 1.65,
                  color: "var(--prod-muted, #cbd5e1)",
                  margin: "12px 0",
                }}
                dangerouslySetInnerHTML={{ __html: sanitizedDescriptionHtml }}
              />
            ) : (
              <p style={{ whiteSpace: "pre-line" }}>
                {product.description && product.description !== "Product description is not available yet."
                  ? product.description
                  : isId
                    ? "Deskripsi produk belum diisi."
                    : "Product description is not available yet."}
              </p>
            )}
            <dl>
              <div>
                <dt>
                  <Box size={16} />
                  {isId ? "Kategori" : "Category"}
                </dt>
                <dd>
                  {product.category === "Uncategorized"
                    ? isId
                      ? "Tanpa Kategori"
                      : "Uncategorized"
                    : product.category}
                </dd>
              </div>
              {product.brand ? (
                <div>
                  <dt>
                    <ShieldCheck size={16} />
                    {isId ? "Merek / Brand" : "Brand"}
                  </dt>
                  <dd>{product.brand}</dd>
                </div>
              ) : null}
              <div>
                <dt>
                  <Tag size={16} />
                  {isId ? "Tag" : "Tags"}
                </dt>
                <dd>
                  {product.tags.length
                    ? product.tags.map((item) => <span key={item}>{item}</span>)
                    : "—"}
                </dd>
              </div>
            </dl>
          </div>
          <aside className="seller2026-product-summary__meta">
            <div>
              <span>SKU</span>
              <strong>{product.sku}</strong>
            </div>
            {product.barcode ? (
              <div>
                <span>Barcode</span>
                <strong>{product.barcode}</strong>
              </div>
            ) : null}
            <div>
              <span>{isId ? "Visibilitas" : "Visibility"}</span>
              <strong>
                <Eye size={14} />
                {visibilityLabel}
              </strong>
            </div>
            <div>
              <span>{isId ? "Dibuat" : "Created"}</span>
              <strong>{formatDate(product.createdAt, isId)}</strong>
            </div>
            <div>
              <span>{isId ? "Diperbarui" : "Updated"}</span>
              <strong>{formatDate(product.updatedAt, isId)}</strong>
            </div>
            <div>
              <span>{isId ? "Status Tinjauan" : "Review Status"}</span>
              <Pill>{reviewLabel}</Pill>
            </div>
          </aside>
        </div>
      </section>

      <section className="seller2026-detail__lower">
        <div className="seller2026-detail-card">
          <h2>
            <PackageOpen size={17} />
            {isId ? `Daftar Varian (${data.variants.length})` : `Variant List (${data.variants.length})`}
          </h2>
          {data.variants.length ? (
            data.variants.map((variant) => (
              <div className="seller2026-detail-card__variant" key={variant.id}>
                <strong>{variant.name}</strong>
                <span>{variant.sku}</span>
                <span>{currency(variant.price)}</span>
                <span>
                  {isId ? `Stok ${variant.stock}` : `Stock ${variant.stock}`}
                </span>
              </div>
            ))
          ) : (
            <div className="seller2026-detail-card__empty">
              <PackageOpen size={38} />
              <strong>{isId ? "Tidak ada varian" : "No variants available"}</strong>
              <span>{isId ? "Produk tunggal tanpa kombinasi varian" : "Single SKU product"}</span>
            </div>
          )}
        </div>

        <div className="seller2026-detail-card">
          <h2>
            <Tag size={17} />
            {isId ? "Ringkasan Harga" : "Pricing Snapshot"}
          </h2>
          <dl className="seller2026-detail-card__pricing">
            <div>
              <dt>{isId ? "Harga Normal" : "Regular Price"}</dt>
              <dd>{currency(data.pricing.regularPrice)}</dd>
            </div>
            <div>
              <dt>{isId ? "Harga Promo" : "Sale Price"}</dt>
              <dd className="is-sale">
                {data.pricing.discount ? currency(data.pricing.effectivePrice) : "-"}
              </dd>
            </div>
            <div>
              <dt>{isId ? "Diskon" : "Discount"}</dt>
              <dd>{data.pricing.discount}%</dd>
            </div>
          </dl>
          {data.pricing.discount ? (
            <p>
              {isId
                ? `Diskon ${data.pricing.discount}% sedang aktif.`
                : `${data.pricing.discount}% discount active.`}
            </p>
          ) : null}
        </div>

        <div className="seller2026-detail-card">
          <h2>
            <Eye size={17} />
            {isId ? "Pratinjau Etalase & Kelengkapan" : "Storefront Preview & Health"}
          </h2>
          <div className="seller2026-detail-card__preview">
            {images[0] ? <img src={resolveAssetUrl(images[0])} alt="" /> : <Box size={24} />}
            <div>
              <Pill>
                {publicUrl
                  ? isId
                    ? "Tayang di Etalase"
                    : "Listed on Storefront"
                  : isId
                    ? "Belum Tayang"
                    : "Not Listed"}
              </Pill>
              <span>
                {publicUrl
                  ? isId
                    ? "Produk dapat ditemukan dan dibeli pelanggan di etalase."
                    : "Visible and purchasable on the storefront."
                  : product.status !== "active"
                    ? isId
                      ? "Menunggu persetujuan Admin agar dapat ditayangkan."
                      : "Admin approval is required before publishing."
                    : isId
                      ? "Aktifkan status Tayang untuk menampilkan di etalase."
                      : "Enable Publish visibility to show on the storefront."}
              </span>
              {publicUrl ? (
                <a href={publicUrl} target="_blank" rel="noreferrer">
                  {isId ? "Buka di Etalase" : "Preview in Store"} <ExternalLink size={13} />
                </a>
              ) : null}
            </div>
          </div>
          <div className="seller2026-detail-card__health">
            <span>{isId ? "Kelengkapan Listing" : "Listing Health"}</span>
            <i>
              <b style={{ width: `${data.listingHealth}%` }} />
            </i>
            <strong>{data.listingHealth}%</strong>
          </div>
        </div>

        <div className="seller2026-detail-card">
          {product.productType === "service" ? (
            <>
              <h2>
                <Briefcase size={17} />
                {isId ? "Informasi Layanan & Jasa" : "Service Delivery Details"}
              </h2>
              <dl className="seller2026-detail-card__pricing" style={{ gridTemplateColumns: "1fr" }}>
                <div style={{ display: "flex", justifyContent: "space-between", padding: "6px 0", borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
                  <dt style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                    <Globe size={14} /> {isId ? "Mode Pelaksanaan" : "Delivery Mode"}
                  </dt>
                  <dd style={{ fontWeight: 600 }}>
                    {product.serviceDeliveryType === "onsite"
                      ? isId
                        ? "📍 On-Site (Datang ke Lokasi)"
                        : "📍 On-Site"
                      : isId
                        ? "🌐 Online / Jarak Jauh"
                        : "🌐 Online / Remote"}
                  </dd>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", padding: "6px 0", borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
                  <dt>{isId ? "Estimasi Durasi" : "Estimated Duration"}</dt>
                  <dd style={{ fontWeight: 600 }}>
                    {product.serviceDuration || (isId ? "Sesuai Kesepakatan" : "By Agreement")}
                  </dd>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", padding: "6px 0", borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
                  <dt style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                    <MessageSquare size={14} /> {isId ? "WhatsApp Hotline" : "WhatsApp Contact"}
                  </dt>
                  <dd style={{ fontWeight: 600 }}>
                    {product.serviceContactWhatsapp || (isId ? "Sama dengan nomor toko" : "Same as store contact")}
                  </dd>
                </div>
              </dl>
              {product.serviceInstructions ? (
                <div style={{ marginTop: "10px", fontSize: "12.5px", background: "rgba(255,255,255,0.03)", padding: "10px", borderRadius: "8px", border: "1px solid rgba(255,255,255,0.06)" }}>
                  <strong style={{ display: "block", marginBottom: "4px", color: "var(--prod-text)" }}>
                    {isId ? "Instruksi untuk Pembeli:" : "Buyer Instructions:"}
                  </strong>
                  <p style={{ margin: 0, color: "var(--prod-muted)", whiteSpace: "pre-line" }}>
                    {product.serviceInstructions}
                  </p>
                </div>
              ) : null}
            </>
          ) : product.productType === "digital" ? (
            <>
              <h2>
                <Download size={17} />
                {isId ? "Informasi Berkas Digital" : "Digital Asset Details"}
              </h2>
              <dl className="seller2026-detail-card__pricing" style={{ gridTemplateColumns: "1fr" }}>
                <div style={{ display: "flex", flexDirection: "column", gap: "4px", padding: "6px 0", borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
                  <dt>{isId ? "Tautan Berkas Digital" : "Digital Download URL"}</dt>
                  <dd style={{ wordBreak: "break-all", fontWeight: 600 }}>
                    {product.digitalAssetUrl ? (
                      <a href={product.digitalAssetUrl} target="_blank" rel="noreferrer" style={{ color: "#38bdf8" }}>
                        {product.digitalAssetUrl}
                      </a>
                    ) : (
                      "-"
                    )}
                  </dd>
                </div>
              </dl>
              {product.digitalInstructions ? (
                <div style={{ marginTop: "10px", fontSize: "12.5px", background: "rgba(255,255,255,0.03)", padding: "10px", borderRadius: "8px", border: "1px solid rgba(255,255,255,0.06)" }}>
                  <strong style={{ display: "block", marginBottom: "4px", color: "var(--prod-text)" }}>
                    {isId ? "Petunjuk Akses / Lisensi:" : "Access / License Instructions:"}
                  </strong>
                  <p style={{ margin: 0, color: "var(--prod-muted)", whiteSpace: "pre-line" }}>
                    {product.digitalInstructions}
                  </p>
                </div>
              ) : null}
            </>
          ) : (
            <>
              <h2>
                <Box size={17} />
                {isId ? "Informasi Logistik Fisik" : "Physical Logistics Details"}
              </h2>
              <dl className="seller2026-detail-card__pricing" style={{ gridTemplateColumns: "1fr" }}>
                <div style={{ display: "flex", justifyContent: "space-between", padding: "6px 0", borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
                  <dt style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                    <Scale size={14} /> {isId ? "Berat Paket" : "Package Weight"}
                  </dt>
                  <dd style={{ fontWeight: 600 }}>{formattedWeight}</dd>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", padding: "6px 0", borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
                  <dt style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                    <Ruler size={14} /> {isId ? "Dimensi (P × L × T)" : "Dimensions (L × W × H)"}
                  </dt>
                  <dd style={{ fontWeight: 600 }}>{formattedDimensions}</dd>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", padding: "6px 0", borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
                  <dt>{isId ? "Metode Pengiriman" : "Shipping Method"}</dt>
                  <dd style={{ fontWeight: 600 }}>
                    {isId ? "Kurir Logistik (Nomor Resi)" : "Logistics Courier (Tracking)"}
                  </dd>
                </div>
              </dl>
              {product.notes ? (
                <div style={{ marginTop: "10px", fontSize: "12.5px", background: "rgba(255,255,255,0.03)", padding: "10px", borderRadius: "8px", border: "1px solid rgba(255,255,255,0.06)" }}>
                  <strong style={{ display: "block", marginBottom: "4px", color: "var(--prod-text)" }}>
                    {isId ? "Catatan Tambahan:" : "Additional Notes:"}
                  </strong>
                  <p style={{ margin: 0, color: "var(--prod-muted)", whiteSpace: "pre-line" }}>
                    {product.notes}
                  </p>
                </div>
              ) : null}
            </>
          )}
        </div>
      </section>

      {confirmDeleteOpen ? (
        <div
          className="apd26-fullscreen-modal"
          style={{ background: "rgba(2, 6, 23, 0.72)" }}
          onClick={() => !deleteMutation.isPending && setConfirmDeleteOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "min(440px, 92vw)",
              background: "#0f172a",
              border: "1px solid rgba(148, 163, 184, 0.22)",
              borderRadius: "16px",
              padding: "22px",
              color: "#f8fafc",
            }}
          >
            <h3 style={{ margin: "0 0 8px", fontSize: "17px" }}>
              {isId ? "Hapus atau Arsipkan Produk?" : "Delete or Archive Product?"}
            </h3>
            <p style={{ margin: "0 0 18px", fontSize: "13.5px", color: "#94a3b8", lineHeight: 1.55 }}>
              {isId
                ? `Yakin ingin menghapus "${product.name}"? Jika produk ini pernah dipublikasikan atau memiliki riwayat transaksi, sistem akan mengarsipkannya (Nonaktif) untuk menjaga histori pesanan.`
                : `Are you sure you want to delete "${product.name}"? If this product was previously published or has order history, it will be archived (Inactive) to preserve order records.`}
            </p>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px" }}>
              <button
                type="button"
                disabled={deleteMutation.isPending}
                onClick={() => setConfirmDeleteOpen(false)}
                style={{
                  padding: "8px 16px",
                  borderRadius: "10px",
                  border: "1px solid rgba(148, 163, 184, 0.3)",
                  background: "transparent",
                  color: "#e2e8f0",
                  cursor: "pointer",
                }}
              >
                {isId ? "Batal" : "Cancel"}
              </button>
              <button
                type="button"
                disabled={deleteMutation.isPending}
                onClick={() => deleteMutation.mutate()}
                style={{
                  padding: "8px 16px",
                  borderRadius: "10px",
                  border: "none",
                  background: "#ef4444",
                  color: "#ffffff",
                  fontWeight: 600,
                  cursor: deleteMutation.isPending ? "not-allowed" : "pointer",
                }}
              >
                {deleteMutation.isPending
                  ? isId
                    ? "Memproses..."
                    : "Processing..."
                  : isId
                    ? "Ya, Hapus / Arsipkan"
                    : "Yes, Delete / Archive"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {isFullscreen && images[activeImage] ? (
        <div className="apd26-fullscreen-modal" onClick={() => setIsFullscreen(false)}>
          <button
            type="button"
            className="apd26-fullscreen-close"
            aria-label={isId ? "Tutup layar penuh" : "Close fullscreen"}
          >
            <X size={28} />
          </button>
          <img
            src={resolveAssetUrl(images[activeImage])}
            alt={`${product.name} fullscreen`}
            onClick={(e) => e.stopPropagation()}
          />
          {images.length > 1 ? (
            <>
              <button
                type="button"
                className="apd26-fullscreen-nav left"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveImage((activeImage - 1 + images.length) % images.length);
                }}
                aria-label={isId ? "Gambar sebelumnya" : "Previous fullscreen image"}
              >
                <ChevronLeft size={36} />
              </button>
              <button
                type="button"
                className="apd26-fullscreen-nav right"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveImage((activeImage + 1) % images.length);
                }}
                aria-label={isId ? "Gambar berikutnya" : "Next fullscreen image"}
              >
                <ChevronRight size={36} />
              </button>
            </>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
