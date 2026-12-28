import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Boxes,
  Briefcase,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
  Clock3,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileText,
  History,
  ImageOff,
  Info,
  Layers3,
  Package,
  Pencil,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Store,
  Tag,
  Trash2,
  Truck,
  UserRound,
  X,
} from "lucide-react";
import { moneyIDR } from "../../../utils/money.js";
import { sanitizeRichTextHtml } from "../../../utils/sanitizeRichTextHtml.js";
import { PRODUCT_DETAIL_FALLBACK_IMAGE } from "./adminProductDetail2026Adapter.js";
import "./admin-product-detail-2026.css";

const formatDate = (value, isId) => {
  if (!value) return "—";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "—";
  return new Intl.DateTimeFormat(isId ? "id-ID" : "en-US", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: !isId,
  }).format(parsed);
};

const hasHtmlTag = (text) => /<\/?[a-z][\s\S]*>/i.test(String(text || ""));

const mutationLabel = (operation, fallback) => (operation?.busy ? operation.label || fallback : fallback);

function resolveLifecycleBadge(product, isId) {
  if (product.submissionStatus === "submitted") {
    return {
      className: "apd26-badge--warning",
      label: isId ? "Menunggu Review" : "Pending Review",
    };
  }
  if (product.submissionStatus === "needs_revision") {
    return {
      className: "apd26-badge--danger",
      label: isId ? "Perlu Revisi" : "Needs Revision",
    };
  }
  if (product.status === "inactive") {
    return {
      className: "apd26-badge--neutral",
      label: isId ? "Diarsipkan" : "Archived",
    };
  }
  if (product.published) {
    return {
      className: "apd26-badge--success",
      label: isId ? "Dipublikasi" : "Published",
    };
  }
  return {
    className: "apd26-badge--neutral",
    label: isId ? "Draf" : "Draft",
  };
}

function StateCard({ mode, message, onRetry }) {
  const { t } = useTranslation("admin");
  const isLoading = mode === "loading";
  return (
    <div className={`apd26-state apd26-state--${mode}`} role={mode === "error" ? "alert" : "status"}>
      <div className="apd26-state__icon">
        {isLoading ? <RefreshCw className="apd26-spin" /> : mode === "error" ? <RotateCcw /> : <Package />}
      </div>
      <h2>
        {isLoading
          ? t("productDetail.Loading product details")
          : mode === "error"
            ? t("productDetail.Product details unavailable")
            : t("productDetail.Product not found")}
      </h2>
      <p>{message}</p>
      {mode === "error" ? (
        <button type="button" className="apd26-button apd26-button--primary" onClick={onRetry}>
          <RefreshCw size={16} /> {t("productDetail.Retry")}
        </button>
      ) : null}
      {isLoading ? (
        <div className="apd26-skeletons" aria-hidden="true">
          <span /><span /><span />
        </div>
      ) : null}
    </div>
  );
}

function CardTitle({ icon: Icon, children, action }) {
  return (
    <div className="apd26-card-title">
      <div><Icon size={18} /><h3>{children}</h3></div>
      {action}
    </div>
  );
}

function MetaItem({ icon: Icon, label, value }) {
  return (
    <div className="apd26-meta-item">
      <span className="apd26-meta-item__icon"><Icon size={17} /></span>
      <div><span>{label}</span><strong>{value || "—"}</strong></div>
    </div>
  );
}

function Gallery({ product }) {
  const { t } = useTranslation("admin");
  const [activeIndex, setActiveIndex] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const images = product.images || [PRODUCT_DETAIL_FALLBACK_IMAGE];

  useEffect(() => setActiveIndex(0), [product.id]);

  const selectRelative = (offset) => {
    setActiveIndex((current) => (current + offset + images.length) % images.length);
  };

  useEffect(() => {
    if (!isFullscreen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === "Escape") setIsFullscreen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isFullscreen]);

  return (
    <div className="apd26-gallery">
      <div className="apd26-gallery__main">
        {images.length > 1 ? (
          <>
            <button type="button" onClick={() => selectRelative(-1)} aria-label={t("productDetail.Previous product image")}>
              <ChevronLeft />
            </button>
            <button type="button" onClick={() => selectRelative(1)} aria-label={t("productDetail.Next product image")}>
              <ChevronRight />
            </button>
          </>
        ) : null}
        <img
          src={images[activeIndex] || PRODUCT_DETAIL_FALLBACK_IMAGE}
          alt={`${product.name} — image ${activeIndex + 1}`}
          onClick={() => setIsFullscreen(true)}
          style={{ cursor: "zoom-in" }}
          onError={(event) => {
            event.currentTarget.onerror = null;
            event.currentTarget.src = PRODUCT_DETAIL_FALLBACK_IMAGE;
          }}
        />
      </div>
      <div className="apd26-gallery__thumbs" aria-label={t("productDetail.Product image gallery")}>
        {images.slice(0, 6).map((image, index) => (
          <button
            type="button"
            key={`${image}-${index}`}
            className={index === activeIndex ? "is-active" : ""}
            onClick={() => setActiveIndex(index)}
            aria-label={t("productDetail.Show product image num", { num: index + 1 })}
            aria-pressed={index === activeIndex}
          >
            <img
              src={image}
              alt=""
              onError={(event) => {
                event.currentTarget.onerror = null;
                event.currentTarget.src = PRODUCT_DETAIL_FALLBACK_IMAGE;
              }}
            />
          </button>
        ))}
        {!images.length ? <ImageOff /> : null}
      </div>

      {isFullscreen ? (
        <div className="apd26-fullscreen-modal" onClick={() => setIsFullscreen(false)}>
          <button type="button" className="apd26-fullscreen-close" aria-label="Close fullscreen">
            <X size={28} />
          </button>
          <img
            src={images[activeIndex] || PRODUCT_DETAIL_FALLBACK_IMAGE}
            alt={`${product.name} fullscreen`}
            onClick={(e) => e.stopPropagation()}
          />
          {images.length > 1 ? (
            <>
              <button type="button" className="apd26-fullscreen-nav left" onClick={(e) => { e.stopPropagation(); selectRelative(-1); }}>
                <ChevronLeft size={36} />
              </button>
              <button type="button" className="apd26-fullscreen-nav right" onClick={(e) => { e.stopPropagation(); selectRelative(1); }}>
                <ChevronRight size={36} />
              </button>
            </>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function MoreMenu({ product, permissions, operation, actions, isId }) {
  const { t } = useTranslation("admin");
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const close = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);

  const run = (callback) => {
    setOpen(false);
    callback();
  };

  return (
    <div className="apd26-more" ref={rootRef}>
      <button
        type="button"
        className="apd26-button"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((value) => !value)}
      >
        {t("productDetail.More")} <ChevronDown size={16} />
      </button>
      {open ? (
        <div className="apd26-more__menu" role="menu">
          {product.submissionStatus === "submitted" ? (
            <button
              type="button"
              role="menuitem"
              disabled={!permissions.canUpdate || operation.busy}
              onClick={() => run(actions.onApprove)}
            >
              <CheckCircle2 size={16} /> {isId ? "Setujui Produk" : "Approve Product"}
            </button>
          ) : null}
          <button
            type="button"
            role="menuitem"
            disabled={!permissions.canUpdate || operation.busy || product.submissionStatus === "submitted"}
            onClick={() => run(actions.onTogglePublish)}
          >
            <Eye size={16} /> {product.published ? t("productDetail.Unpublish product") : t("productDetail.Publish product")}
          </button>
          <button
            type="button"
            role="menuitem"
            disabled={!permissions.canUpdate || operation.busy}
            onClick={() => run(actions.onDuplicate)}
          >
            <Copy size={16} /> {t("productDetail.Duplicate product")}
          </button>
          <button
            className="is-danger"
            type="button"
            role="menuitem"
            disabled={!permissions.canDelete || operation.busy}
            onClick={() => run(actions.onDelete)}
          >
            <Trash2 size={16} /> {t("productDetail.Delete product")}
          </button>
        </div>
      ) : null}
    </div>
  );
}

function Hero({ product, isId }) {
  const { t } = useTranslation("admin");
  const lifecycleBadge = resolveLifecycleBadge(product, isId);
  const sanitizedDescriptionHtml = useMemo(() => {
    const raw = String(product?.description || "").trim();
    if (!raw || raw === "No product description has been added.") return "";
    if (hasHtmlTag(raw)) return sanitizeRichTextHtml(raw);
    return "";
  }, [product?.description]);

  return (
    <section className="apd26-card apd26-hero">
      <Gallery product={product} />
      <div className="apd26-hero__content">
        <div className="apd26-product-heading">
          <div>
            <h2>{product.name}</h2>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap", marginTop: "4px" }}>
              <p style={{ margin: 0 }}>SKU: <strong>{product.sku}</strong></p>
              {product.brand ? (
                <p style={{ margin: 0, opacity: 0.85 }}>· {isId ? "Merek" : "Brand"}: <strong>{product.brand}</strong></p>
              ) : null}
              {product.isService ? (
                <span className="apd26-badge apd26-badge--warning" style={{ display: "inline-flex", alignItems: "center", gap: "4px", fontSize: "11px", fontWeight: "700" }}>
                  🛠️ {isId ? "Layanan / Jasa" : "Service"}{product.serviceDeliveryType ? ` (${product.serviceDeliveryType === "online" ? "Online" : "On-Site"})` : ""}
                </span>
              ) : product.isDigital ? (
                <span className="apd26-badge" style={{ display: "inline-flex", alignItems: "center", gap: "4px", fontSize: "11px", fontWeight: "700", background: "rgba(168,85,247,0.15)", color: "#9333ea", border: "1px solid rgba(168,85,247,0.3)" }}>
                  ⚡ {isId ? "Produk Digital" : "Digital Product"}
                </span>
              ) : (
                <span className="apd26-badge apd26-badge--neutral" style={{ display: "inline-flex", alignItems: "center", gap: "4px", fontSize: "11px", fontWeight: "700" }}>
                  📦 {isId ? "Produk Fisik" : "Physical Product"}
                </span>
              )}
            </div>
          </div>
          <span className={`apd26-badge ${lifecycleBadge.className}`}>
            {lifecycleBadge.label}
          </span>
        </div>
        <div className="apd26-price">
          <strong>{moneyIDR(product.effectivePrice)}</strong>
          {product.salePrice ? <del>{moneyIDR(product.price)}</del> : null}
          {product.discountPercent ? <span>-{product.discountPercent}%</span> : null}
        </div>
        <div className="apd26-stock-row">
          <span className={`apd26-badge ${product.stock > 0 ? "apd26-badge--stock" : "apd26-badge--danger"}`}>
            {product.stock > 0 ? t("productDetail.In Stock") : t("productDetail.Out of Stock")}
          </span>
          <span className="apd26-quantity">{t("productDetail.Quantity: ")} {product.stock}</span>
        </div>
        {sanitizedDescriptionHtml ? (
          <div
            className="apd26-description"
            style={{ lineHeight: 1.6 }}
            dangerouslySetInnerHTML={{ __html: sanitizedDescriptionHtml }}
          />
        ) : (
          <p className="apd26-description" style={{ whiteSpace: "pre-line" }}>
            {product.description === "No product description has been added."
              ? isId
                ? "Deskripsi produk belum ditambahkan."
                : product.description
              : product.description}
          </p>
        )}
        <div className="apd26-meta-grid">
          <MetaItem icon={Layers3} label={t("productDetail.Category")} value={product.category} />
          <MetaItem icon={Tag} label={t("productDetail.Tags")} value={product.tags.length ? product.tags.join(", ") : t("productDetail.No tags")} />
          <MetaItem icon={Store} label={t("productDetail.Store Scope")} value={product.storeName} />
          <MetaItem icon={CalendarDays} label={t("productDetail.Created")} value={formatDate(product.createdAt, isId)} />
          <MetaItem icon={Clock3} label={t("productDetail.Updated")} value={formatDate(product.updatedAt, isId)} />
          <MetaItem icon={UserRound} label={t("productDetail.Created By")} value={product.createdBy} />
        </div>
      </div>
    </section>
  );
}

function StatusPanel({ product, operation, actions, isId }) {
  const { t } = useTranslation("admin");
  const lifecycleBadge = resolveLifecycleBadge(product, isId);
  const canOpenStorefront = Boolean(product.slug && product.storefrontVisible);
  const visibilityText = product.storefrontVisible
    ? isId
      ? "Publik (Tayang)"
      : "Public"
    : product.published
      ? isId
        ? "Dipublikasi (Terblokir)"
        : "Published (Blocked)"
      : isId
        ? "Tersembunyi"
        : "Hidden";

  return (
    <section className="apd26-card apd26-side-card">
      <CardTitle icon={ShieldCheck}>{t("productDetail.Product Status")}</CardTitle>
      <div className="apd26-status-heading">
        <span>{t("productDetail.Publication Status")}</span>
        <span className={`apd26-badge ${lifecycleBadge.className}`}>
          {lifecycleBadge.label}
        </span>
      </div>
      <dl className="apd26-detail-list">
        <div>
          <dt>{t("productDetail.Visibility")}</dt>
          <dd className={product.storefrontVisible ? "is-positive" : ""}>{visibilityText}</dd>
        </div>
        <div><dt>{t("productDetail.Featured")}</dt><dd>{product.featured ? t("productDetail.Yes") : t("productDetail.No")}</dd></div>
        <div><dt>{t("productDetail.Digital Product")}</dt><dd>{product.isDigital ? t("productDetail.Yes") : t("productDetail.No")}</dd></div>
        <div><dt>{t("productDetail.Backorder")}</dt><dd>{product.backorder ? t("productDetail.Allowed") : t("productDetail.Not allowed")}</dd></div>
      </dl>
      <button
        type="button"
        className="apd26-button apd26-button--wide"
        disabled={!canOpenStorefront || operation.busy}
        title={
          !canOpenStorefront
            ? isId
              ? "Produk belum tayang aktif di etalase publik."
              : "Product is not currently visible on the public storefront."
            : undefined
        }
        onClick={actions.onViewStore}
      >
        {canOpenStorefront
          ? t("productDetail.View on Store")
          : isId
            ? "Belum Tayang di Etalase"
            : "Not Live on Store"}
        <ExternalLink size={15} />
      </button>
    </section>
  );
}

function QuickActions({ product, permissions, operation, actions, isId }) {
  const { t } = useTranslation("admin");
  const canOpenStorefront = Boolean(product.slug && product.storefrontVisible);
  return (
    <section className="apd26-card apd26-side-card">
      <CardTitle icon={Boxes}>{t("productDetail.Quick Actions")}</CardTitle>
      <div className="apd26-quick-actions">
        {product.submissionStatus === "submitted" ? (
          <button
            type="button"
            style={{
              background: "rgba(34, 197, 94, 0.14)",
              borderColor: "rgba(34, 197, 94, 0.4)",
              color: "#16a34a",
              fontWeight: 700,
            }}
            disabled={!permissions.canUpdate || operation.busy}
            onClick={actions.onApprove}
          >
            <CheckCircle2 /> {isId ? "Setujui Produk (Approve)" : "Approve Product"}
          </button>
        ) : null}
        <button
          type="button"
          disabled={!canOpenStorefront || operation.busy}
          title={
            !canOpenStorefront
              ? isId
                ? "Produk belum tayang aktif di etalase publik."
                : "Product is not currently visible on the public storefront."
              : undefined
          }
          onClick={actions.onViewStore}
        >
          <ExternalLink /> {t("productDetail.Preview on Store")}
        </button>
        <button type="button" disabled={!permissions.canUpdate || operation.busy} onClick={actions.onDuplicate}>
          <Copy /> {t("productDetail.Duplicate Product")}
        </button>
        <button
          type="button"
          className="is-warning"
          disabled={!permissions.canUpdate || operation.busy || product.submissionStatus !== "submitted"}
          onClick={actions.onRequestRevision}
          title={product.submissionStatus !== "submitted" ? t("productDetail.Revision can only be requested for submitted seller products.") : ""}
        >
          <RotateCcw /> {t("productDetail.Request Revision")}
        </button>
        <button type="button" className="is-danger" disabled={!permissions.canDelete || operation.busy} onClick={actions.onDelete}>
          <Trash2 /> {t("productDetail.Delete Product")}
        </button>
      </div>
    </section>
  );
}

function VariantsCard({ product, permissions, operation, actions }) {
  const { t } = useTranslation("admin");
  return (
    <section className="apd26-card apd26-variants">
      <CardTitle
        icon={Package}
        action={
          <button type="button" className="apd26-mini-action" disabled={!permissions.canUpdate || operation.busy} onClick={actions.onManageVariants}>
            {t("productDetail.+ Manage Variants")}
          </button>
        }
      >
        {t("productDetail.Product Variants")}
      </CardTitle>
      <div className="apd26-table-wrap">
        <table>
          <thead>
            <tr>
              <th>{t("productDetail.Variant")}</th>
              <th>{t("productDetail.SKU")}</th>
              <th>{t("productDetail.Price")}</th>
              <th>{t("productDetail.Stock")}</th>
              <th>{t("productDetail.Status")}</th>
            </tr>
          </thead>
          <tbody>
            {product.variants.map((variant) => (
              <tr key={variant.id}>
                <td>{variant.name}</td>
                <td>{variant.sku}</td>
                <td>{moneyIDR(variant.price)}</td>
                <td>{variant.stock}</td>
                <td>
                  <span className={`apd26-badge ${variant.stock <= 0 ? "apd26-badge--danger" : variant.lowStock ? "apd26-badge--warning" : "apd26-badge--success"}`}>
                    {variant.stock <= 0 ? t("productDetail.Out of Stock") : variant.lowStock ? t("productDetail.Low Stock") : t("productDetail.In Stock")}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="apd26-card-footer">
        <span>
          {product.variants.length === 1
            ? t("productDetail.Showing 1 variant")
            : t("productDetail.Showing count variant(s)", { count: product.variants.length })}
        </span>
        <button type="button" disabled={!permissions.canUpdate || operation.busy} onClick={actions.onManageVariants}>
          {t("productDetail.View All Variants")} <ArrowRight size={15} />
        </button>
      </div>
    </section>
  );
}

function PricingCard({ product, permissions, operation, actions }) {
  const { t } = useTranslation("admin");
  return (
    <section className="apd26-card apd26-pricing">
      <CardTitle icon={CircleDollarSign}>{t("productDetail.Pricing & Stock")}</CardTitle>
      <dl className="apd26-detail-list">
        <div><dt>{t("productDetail.Base Price")}</dt><dd>{moneyIDR(product.price)}</dd></div>
        <div><dt>{t("productDetail.Sale Price")}</dt><dd className="is-accent">{product.salePrice ? moneyIDR(product.salePrice) : "—"}</dd></div>
        <div><dt>{t("productDetail.Discount")}</dt><dd className="is-positive">{product.discountPercent ? `${product.discountPercent}%` : t("productDetail.No")}</dd></div>
        <div><dt>{t("productDetail.Stock Quantity")}</dt><dd>{product.stock}</dd></div>
        <div><dt>{t("productDetail.Low Stock Threshold")}</dt><dd>{product.lowStockThreshold}</dd></div>
        <div><dt>{t("productDetail.Backorder")}</dt><dd className={!product.backorder ? "is-danger" : "is-positive"}>{product.backorder ? t("productDetail.Allowed") : t("productDetail.Not allowed")}</dd></div>
      </dl>
      <button type="button" className="apd26-button apd26-button--wide" disabled={!permissions.canUpdate || operation.busy} onClick={actions.onManageInventory}>
        <Package size={16} /> {t("productDetail.Manage Inventory")}
      </button>
    </section>
  );
}

function TimelineCard({ product, isId }) {
  const { t } = useTranslation("admin");
  return (
    <section className="apd26-card apd26-timeline-card">
      <CardTitle icon={History}>{t("productDetail.Activity Timeline / Audit")}</CardTitle>
      {product.timeline.length ? (
        <ol className="apd26-timeline">
          {product.timeline.map((entry) => (
            <li key={entry.id} className={`is-${entry.tone}`}>
              <span className="apd26-timeline__dot" />
              <strong>{entry.title}</strong>
              <small>{formatDate(entry.date, isId)} {t("productDetail.by")} {entry.actor}</small>
            </li>
          ))}
        </ol>
      ) : (
        <p className="apd26-empty-note">{t("productDetail.No activity recorded", "No activity recorded.")}</p>
      )}
      <div className="apd26-card-footer">
        <span>{t("productDetail.Audit summary")}</span>
        <span>{t("productDetail.Latest count events", { count: product.timeline.length })}</span>
      </div>
    </section>
  );
}

function ProductInfoCard({ product, isId }) {
  const { t } = useTranslation("admin");
  const productTypeLabel = product.isService
    ? `${isId ? "Layanan / Jasa" : "Service"} (${product.serviceDeliveryType === "onsite" ? "On-Site" : "Online"})`
    : product.isDigital
      ? isId
        ? "Berkas Digital"
        : "Digital Asset"
      : isId
        ? "Produk Fisik"
        : "Physical Product";

  return (
    <section className="apd26-card apd26-product-info">
      <CardTitle icon={Info}>{t("productDetail.Product Info")}</CardTitle>
      <dl className="apd26-detail-list">
        <div><dt>{t("productDetail.Product Type")}</dt><dd><strong>{productTypeLabel}</strong></dd></div>
        <div><dt>{t("productDetail.Created By")}</dt><dd>{product.createdBy}<small>{formatDate(product.createdAt, isId)}</small></dd></div>
        <div><dt>{t("productDetail.Last Updated By")}</dt><dd>{product.updatedBy}<small>{formatDate(product.updatedAt, isId)}</small></dd></div>
        <div><dt>{t("productDetail.Product ID")}</dt><dd>#{product.code}</dd></div>
        <div><dt>{t("productDetail.Store Scope")}</dt><dd>{product.storeName}</dd></div>
      </dl>
    </section>
  );
}

function ProductGovernanceSection({ product, isId }) {
  if (product.isService) {
    return (
      <section className="apd26-card">
        <CardTitle icon={Briefcase}>
          {isId ? "Informasi Layanan & Jasa (Audit Moderasi)" : "Service Delivery Details (Moderation Audit)"}
        </CardTitle>
        <div style={{ display: "flex", flexDirection: "column", gap: "14px", marginTop: "14px" }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "12px" }}>
            <div style={{ padding: "12px", borderRadius: "8px", background: "rgba(249, 115, 22, 0.08)", border: "1px solid rgba(249, 115, 22, 0.2)" }}>
              <span style={{ fontSize: "11px", fontWeight: "700", textTransform: "uppercase", color: "#ea580c" }}>
                {isId ? "Mode Pelaksanaan" : "Delivery Mode"}
              </span>
              <p style={{ margin: "4px 0 0", fontSize: "14px", fontWeight: "700" }}>
                {product.serviceDeliveryType === "onsite"
                  ? isId
                    ? "📍 On-Site (Hadir di Lokasi)"
                    : "📍 On-Site"
                  : isId
                    ? "🌐 Online / Remote (Jarak Jauh)"
                    : "🌐 Online / Remote"}
              </p>
            </div>
            <div style={{ padding: "12px", borderRadius: "8px", background: "var(--apd26-surface-soft, rgba(0,0,0,0.03))", border: "1px solid var(--apd26-border, #e2e8f0)" }}>
              <span style={{ fontSize: "11px", fontWeight: "700", textTransform: "uppercase", color: "var(--apd26-muted, #64748b)" }}>
                {isId ? "Estimasi Durasi" : "Estimated Duration"}
              </span>
              <p style={{ margin: "4px 0 0", fontSize: "14px", fontWeight: "700" }}>
                {product.serviceDuration || (isId ? "Sesuai kesepakatan" : "By agreement")}
              </p>
            </div>
            <div style={{ padding: "12px", borderRadius: "8px", background: "rgba(34, 197, 94, 0.08)", border: "1px solid rgba(34, 197, 94, 0.2)" }}>
              <span style={{ fontSize: "11px", fontWeight: "700", textTransform: "uppercase", color: "#16a34a" }}>
                {isId ? "WhatsApp Hotline Toko" : "Store WhatsApp Hotline"}
              </span>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", marginTop: "4px" }}>
                <p style={{ margin: 0, fontSize: "14px", fontWeight: "700" }}>
                  {product.serviceContactWhatsapp || (isId ? "Belum dicantumkan" : "Not provided")}
                </p>
                {product.serviceContactWhatsapp ? (
                  <a
                    href={`https://wa.me/${product.serviceContactWhatsapp.replace(/\D/g, "")}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="apd26-button"
                    style={{ fontSize: "11px", padding: "3px 8px", background: "#22c55e", color: "#fff", textDecoration: "none", borderRadius: "4px", fontWeight: "700" }}
                  >
                    Chat WA <ExternalLink size={11} style={{ display: "inline", marginLeft: "2px" }} />
                  </a>
                ) : null}
              </div>
            </div>
          </div>
          <div>
            <span style={{ fontSize: "12px", fontWeight: "700", color: "var(--apd26-muted, #64748b)" }}>
              {isId ? "Instruksi Brief untuk Pembeli:" : "Buyer Brief Instructions:"}
            </span>
            <div style={{ marginTop: "6px", padding: "12px", borderRadius: "8px", background: "var(--apd26-surface-soft, rgba(0,0,0,0.03))", border: "1px solid var(--apd26-border, #e2e8f0)", fontSize: "13px", lineHeight: "1.5", whiteSpace: "pre-line" }}>
              {product.serviceInstructions ||
                (isId ? "Tidak ada instruksi khusus yang dicantumkan penjual." : "No special buyer instructions provided.")}
            </div>
          </div>
        </div>
      </section>
    );
  }

  if (product.isDigital) {
    return (
      <section className="apd26-card">
        <CardTitle icon={Download}>
          {isId ? "Informasi Berkas Digital (Audit Moderasi)" : "Digital Asset Details (Moderation Audit)"}
        </CardTitle>
        <div style={{ display: "flex", flexDirection: "column", gap: "14px", marginTop: "14px" }}>
          <div style={{ padding: "12px", borderRadius: "8px", background: "rgba(168, 85, 247, 0.08)", border: "1px solid rgba(168, 85, 247, 0.2)" }}>
            <span style={{ fontSize: "11px", fontWeight: "700", textTransform: "uppercase", color: "#9333ea" }}>
              {isId ? "Tautan Unduhan Aset Cloud" : "Cloud Asset Download URL"}
            </span>
            <div style={{ display: "flex", alignItems: "center", gap: "10px", marginTop: "6px", flexWrap: "wrap" }}>
              <span style={{ fontSize: "13px", wordBreak: "break-all", fontFamily: "monospace", flex: "1 1 200px" }}>
                {product.digitalAssetUrl || (isId ? "Belum ada link unduhan yang diinput" : "No download URL provided")}
              </span>
              {product.digitalAssetUrl ? (
                <a
                  href={product.digitalAssetUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="apd26-button apd26-button--primary"
                  style={{ fontSize: "12px", padding: "5px 12px", textDecoration: "none" }}
                >
                  <ExternalLink size={13} style={{ marginRight: "4px" }} />
                  {isId ? "Buka & Periksa Berkas Cloud" : "Open & Inspect Cloud File"}
                </a>
              ) : null}
            </div>
          </div>
          <div>
            <span style={{ fontSize: "12px", fontWeight: "700", color: "var(--apd26-muted, #64748b)" }}>
              {isId ? "Petunjuk Akses & Lisensi:" : "Access & License Instructions:"}
            </span>
            <div style={{ marginTop: "6px", padding: "12px", borderRadius: "8px", background: "var(--apd26-surface-soft, rgba(0,0,0,0.03))", border: "1px solid var(--apd26-border, #e2e8f0)", fontSize: "13px", lineHeight: "1.5", whiteSpace: "pre-line" }}>
              {product.digitalInstructions || (isId ? "Tidak ada petunjuk khusus." : "No access instructions provided.")}
            </div>
          </div>
        </div>
      </section>
    );
  }

  const formattedWeight = (() => {
    if (product.weight != null && Number(product.weight) > 0) {
      const unit = product.weightUnit === "g" ? "g" : "kg";
      return `${product.weight} ${unit}`;
    }
    if (product.weightGrams != null && Number(product.weightGrams) > 0) {
      return Number(product.weightGrams) >= 1000
        ? `${(Number(product.weightGrams) / 1000).toFixed(2).replace(/\.?0+$/, "")} kg (${product.weightGrams} g)`
        : `${product.weightGrams} g`;
    }
    return "—";
  })();

  return (
    <section className="apd26-card">
      <CardTitle icon={Truck}>
        {isId ? "Informasi Logistik & Pengiriman Fisik" : "Physical Logistics & Shipping"}
      </CardTitle>
      <dl className="apd26-detail-list">
        <div>
          <dt>{isId ? "Berat Paket" : "Package Weight"}</dt>
          <dd>{formattedWeight}</dd>
        </div>
        <div>
          <dt>{isId ? "Dimensi (P × L × T)" : "Dimensions (L × W × H)"}</dt>
          <dd>
            {product.length || product.width || product.height
              ? `${product.length || 0} × ${product.width || 0} × ${product.height || 0} cm`
              : "—"}
          </dd>
        </div>
        <div>
          <dt>{isId ? "Tarif Pengiriman" : "Shipping Calculation"}</dt>
          <dd>{isId ? "Sesuai tarif kurir ekspedisi" : "Calculated by logistics courier"}</dd>
        </div>
      </dl>
    </section>
  );
}

function InsightsCard({ product }) {
  const { t } = useTranslation("admin");
  return (
    <section className="apd26-card apd26-insights">
      <CardTitle icon={FileText}>{t("productDetail.Publication Insights & Notes")}</CardTitle>
      <div className="apd26-insights__grid">
        <div>
          <span>{t("productDetail.Short Description (Internal)")}</span>
          <p>{product.shortDescription || "—"}</p>
          <span>{t("productDetail.Target Audience")}</span>
          <p>{product.categories.length ? product.categories.map((item) => item.name).join(", ") : t("productDetail.All categories", "All categories")}</p>
        </div>
        <div>
          <span>{t("productDetail.Key Themes")}</span>
          <div className="apd26-tag-list">
            {(product.tags.length ? product.tags : [t("productDetail.General", "General")]).map((tag) => (
              <em key={tag}>{tag}</em>
            ))}
          </div>
          <span>{t("productDetail.SEO Description")}</span>
          <p>{product.seo.description || "—"}</p>
        </div>
        <div>
          <span>{t("productDetail.Publication Notes")}</span>
          <p>{product.publicationNotes || product.revisionNote || "—"}</p>
          <span>{t("productDetail.SEO Keywords")}</span>
          <div className="apd26-tag-list">
            {(product.seo.keywords.length ? product.seo.keywords : ["—"]).map((tag) => (
              <em key={tag}>{tag}</em>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export default function AdminProductDetail2026View({
  product,
  loading,
  error,
  permissions,
  operation,
  actions,
  deleteDialogOpen = false,
  onCloseDeleteDialog,
  revisionDialogOpen = false,
  onCloseRevisionDialog,
}) {
  const { t, i18n } = useTranslation("admin");
  const isId = String(i18n.language || "").toLowerCase().startsWith("id");
  const [revisionNoteDraft, setRevisionNoteDraft] = useState("");

  useEffect(() => {
    if (revisionDialogOpen) {
      setRevisionNoteDraft(product?.revisionNote || "");
    }
  }, [revisionDialogOpen, product?.revisionNote]);

  if (loading) {
    return (
      <StateCard
        mode="loading"
        message={t("productDetail.Fetching the latest catalog, inventory, and publication data.")}
      />
    );
  }
  if (error) return <StateCard mode="error" message={error} onRetry={actions.onRetry} />;
  if (!product) {
    return (
      <StateCard
        mode="empty"
        message={t("productDetail.This product may have been removed or is no longer available.")}
      />
    );
  }

  return (
    <div className="apd26-page">
      <header className="apd26-header">
        <div>
          <nav aria-label="Breadcrumb">
            <span>{t("productDetail.Catalog")}</span>
            <ChevronRight />
            <span>{t("productDetail.Products")}</span>
            <ChevronRight />
            <strong>{t("productDetail.Product Details")}</strong>
          </nav>
          <h1>{t("productDetail.Product Details")}</h1>
          <p>{t("productDetail.View and manage product information, inventory, and settings.")}</p>
        </div>
        <div className="apd26-header__actions">
          <button type="button" className="apd26-button" onClick={actions.onBack}>
            <ArrowLeft size={16} /> {t("productDetail.Back to Products")}
          </button>
          <button
            type="button"
            className="apd26-button apd26-button--primary"
            disabled={!permissions.canUpdate || operation.busy}
            onClick={actions.onEdit}
          >
            <Pencil size={16} /> {t("productDetail.Edit Product")}
          </button>
          <MoreMenu
            product={product}
            permissions={permissions}
            operation={operation}
            actions={actions}
            isId={isId}
          />
        </div>
      </header>

      {product.submissionStatus === "submitted" ? (
        <div
          role="status"
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "14px",
            flexWrap: "wrap",
            padding: "14px 18px",
            borderRadius: "14px",
            border: "1px solid rgba(56, 189, 248, 0.45)",
            background: "rgba(14, 165, 233, 0.1)",
          }}
        >
          <div style={{ display: "flex", alignItems: "flex-start", gap: "10px", flex: 1 }}>
            <ShieldCheck size={19} style={{ color: "#0284c7", flexShrink: 0, marginTop: "2px" }} />
            <div>
              <strong style={{ display: "block", fontSize: "14px" }}>
                {isId
                  ? "Pengajuan Produk Seller Menunggu Moderasi Admin"
                  : "Seller Product Submission Waiting for Admin Review"}
              </strong>
              <span style={{ fontSize: "13px", opacity: 0.85 }}>
                {isId
                  ? "Periksa kelengkapan foto, deskripsi, harga, dan informasi pengiriman/berkas sebelum menyetujui atau meminta revisi."
                  : "Review product images, description, pricing, and delivery/asset details before approving or requesting revisions."}
              </span>
            </div>
          </div>
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            <button
              type="button"
              className="apd26-button"
              disabled={!permissions.canUpdate || operation.busy}
              onClick={actions.onRequestRevision}
              style={{ borderColor: "rgba(245, 158, 11, 0.5)", color: "#d97706" }}
            >
              <RotateCcw size={15} /> {t("productDetail.Request Revision")}
            </button>
            <button
              type="button"
              className="apd26-button apd26-button--primary"
              disabled={!permissions.canUpdate || operation.busy}
              onClick={actions.onApprove}
              style={{ background: "#16a34a", borderColor: "#16a34a", color: "#ffffff" }}
            >
              <CheckCircle2 size={15} /> {isId ? "Setujui Produk" : "Approve Product"}
            </button>
          </div>
        </div>
      ) : product.submissionStatus === "needs_revision" ? (
        <div
          role="alert"
          style={{
            display: "flex",
            alignItems: "flex-start",
            gap: "10px",
            padding: "14px 18px",
            borderRadius: "14px",
            border: "1px solid rgba(245, 158, 11, 0.45)",
            background: "rgba(245, 158, 11, 0.1)",
          }}
        >
          <AlertTriangle size={18} style={{ color: "#d97706", flexShrink: 0, marginTop: "2px" }} />
          <div>
            <strong style={{ display: "block", fontSize: "14px" }}>
              {isId ? "Menunggu Perbaikan dari Seller (Perlu Revisi)" : "Waiting for Seller Revisions"}
            </strong>
            <p style={{ margin: "4px 0 0", fontSize: "13px", whiteSpace: "pre-line", opacity: 0.9 }}>
              {product.revisionNote ||
                (isId ? "Catatan revisi telah dikirimkan kepada Seller." : "Revision request has been sent to the seller.")}
            </p>
          </div>
        </div>
      ) : null}

      {operation.busy ? (
        <div className="apd26-operation" role="status">
          <RefreshCw className="apd26-spin" /> {mutationLabel(operation, t("productDetail.Updating product…"))}
        </div>
      ) : null}

      <div className="apd26-hero-layout">
        <Hero product={product} isId={isId} />
        <aside className="apd26-side-stack">
          <StatusPanel product={product} operation={operation} actions={actions} isId={isId} />
          <QuickActions
            product={product}
            permissions={permissions}
            operation={operation}
            actions={actions}
            isId={isId}
          />
        </aside>
      </div>

      <div className="apd26-operations-grid">
        <VariantsCard product={product} permissions={permissions} operation={operation} actions={actions} />
        <PricingCard product={product} permissions={permissions} operation={operation} actions={actions} />
        <TimelineCard product={product} isId={isId} />
        <ProductInfoCard product={product} isId={isId} />
      </div>
      <ProductGovernanceSection product={product} isId={isId} />
      <InsightsCard product={product} />

      {!permissions.canUpdate ? (
        <p className="apd26-permission-note">
          <BadgeCheck size={16} />{" "}
          {t("productDetail.You have read-only catalog access. Product mutations require PRODUCTS_UPDATE permission.")}
        </p>
      ) : null}

      {/* Request Revision Modal */}
      {revisionDialogOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          onClick={() => !operation.busy && onCloseRevisionDialog?.()}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-slate-900"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {isId ? "Minta Revisi ke Seller" : "Request Revision from Seller"}
                </h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{product.name}</p>
              </div>
              <button
                type="button"
                onClick={onCloseRevisionDialog}
                disabled={operation.busy}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X size={18} />
              </button>
            </div>
            <label className="mt-4 block text-xs font-semibold text-slate-700 dark:text-slate-200">
              {isId ? "Catatan Revisi untuk Seller *" : "Revision Note for Seller *"}
            </label>
            <textarea
              rows={4}
              maxLength={1000}
              value={revisionNoteDraft}
              onChange={(event) => setRevisionNoteDraft(event.target.value)}
              placeholder={
                isId
                  ? "Jelaskan bagian yang perlu diperbaiki Seller sebelum mengajukan ulang..."
                  : "Describe the changes the seller needs to make before resubmitting..."
              }
              className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#034c85] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={operation.busy}
                onClick={onCloseRevisionDialog}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                {isId ? "Batal" : "Cancel"}
              </button>
              <button
                type="button"
                disabled={operation.busy || !revisionNoteDraft.trim()}
                onClick={() => actions.onConfirmRevision?.(revisionNoteDraft)}
                className="rounded-lg bg-[#fe6f05] px-4 py-2 text-sm font-semibold text-white hover:bg-[#e56200] disabled:opacity-60"
              >
                {operation.busy
                  ? isId
                    ? "Mengirim..."
                    : "Sending..."
                  : isId
                    ? "Kirim Permintaan Revisi"
                    : "Send Revision Request"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Delete Confirmation Modal */}
      {deleteDialogOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          onClick={() => !operation.busy && onCloseDeleteDialog?.()}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-slate-900"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {isId ? "Konfirmasi Hapus Produk" : "Confirm Delete Product"}
              </h3>
              <button
                type="button"
                onClick={onCloseDeleteDialog}
                disabled={operation.busy}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X size={18} />
              </button>
            </div>
            <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
              {isId
                ? `Anda yakin ingin menghapus "${product.name}"? Jika produk sudah memiliki riwayat transaksi/ulasan, Super Admin akan mengarsipkannya secara otomatis agar histori order tetap utuh.`
                : `Are you sure you want to delete "${product.name}"? If this product has order or review history, it will be archived automatically to preserve order records.`}
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={operation.busy}
                onClick={onCloseDeleteDialog}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                {isId ? "Batal" : "Cancel"}
              </button>
              <button
                type="button"
                disabled={operation.busy}
                onClick={actions.onConfirmDelete}
                className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
              >
                {operation.busy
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
    </div>
  );
}
