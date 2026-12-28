import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  CheckCircle,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Eye,
  Grid2X2,
  List,
  MoreHorizontal,
  MoreVertical,
  Package,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import {
  FALLBACK_PRODUCT_IMAGE,
  getProducts2026PageWindow,
} from "./adminProducts2026Adapter.js";
import { resolveAssetUrl } from "../../../lib/assetUrl.js";
import "./admin-products-2026.css";

function AdminProductThumbnail({ product, alt = "" }) {
  const candidates = useMemo(() => {
    const rawImagePaths = product?.raw?.imagePaths;
    let parsedRawPaths = [];
    if (Array.isArray(rawImagePaths)) {
      parsedRawPaths = rawImagePaths;
    } else if (typeof rawImagePaths === "string") {
      try {
        const p = JSON.parse(rawImagePaths);
        if (Array.isArray(p)) parsedRawPaths = p;
        else if (rawImagePaths.trim()) parsedRawPaths = [rawImagePaths.trim()];
      } catch {
        if (rawImagePaths.trim()) parsedRawPaths = [rawImagePaths.trim()];
      }
    }

    const list = [
      product?.imageUrl,
      product?.raw?.imageUrl,
      product?.raw?.image,
      product?.raw?.thumbnailUrl,
      product?.raw?.mediaPreviewUrl,
      ...(product?.imageUrls || []),
      ...(product?.imagePaths || []),
      ...parsedRawPaths,
      product?.raw?.promoImagePath,
    ]
      .filter(Boolean)
      .map((src) => resolveAssetUrl(src));

    return Array.from(new Set(list));
  }, [product]);

  const [index, setIndex] = useState(0);
  const candidatesKey = candidates.join("|");

  useEffect(() => {
    setIndex(0);
  }, [product?.id, candidatesKey]);

  const currentSrc = candidates[index] || FALLBACK_PRODUCT_IMAGE;

  return (
    <img
      src={currentSrc}
      alt={alt || product?.name || ""}
      onError={() => {
        if (index + 1 < candidates.length) {
          setIndex((prev) => prev + 1);
        } else {
          setIndex(candidates.length);
        }
      }}
    />
  );
}

const getStatusOptions = (t) => [
  { value: "all", label: t("products.All") },
  { value: "published", label: t("products.Published") },
  { value: "unpublished", label: t("products.Draft") },
  { value: "review_queue", label: t("products.Review Queue") },
];

const getStockOptions = (t) => [
  { value: "all", label: t("products.All") },
  { value: "selling", label: t("products.In Stock") },
  { value: "out_of_stock", label: t("products.Out of Stock") },
];

const getSortOptions = (t) => [
  { value: "date_added", label: t("products.Date Added") },
  { value: "date_updated", label: t("products.Recently Updated") },
  { value: "price_asc", label: t("products.Price Low to High") },
  { value: "price_desc", label: t("products.Price High to Low") },
];

const getProductTypeOptions = (t) => [
  { value: "all", label: t("products.All Types", "All Types") },
  { value: "physical", label: "📦 " + t("products.Physical", "Physical") },
  { value: "digital", label: "⚡ " + t("products.Digital", "Digital") },
  { value: "service", label: "🛠️ " + t("products.Service", "Service") },
];

function ProductTypeBadge({ product }) {
  if (product?.isService || product?.productType === "service") {
    return (
      <span className="ap26-type-badge ap26-type-badge--service" title="Produk Layanan / Jasa">
        🛠️ Layanan{product?.serviceDeliveryType ? ` · ${product.serviceDeliveryType === "online" ? "Online" : "On-Site"}` : ""}
      </span>
    );
  }
  if (product?.isDigital || product?.productType === "digital") {
    return (
      <span className="ap26-type-badge ap26-type-badge--digital" title="Produk Digital Berkas">
        ⚡ Digital
      </span>
    );
  }
  return (
    <span className="ap26-type-badge ap26-type-badge--physical" title="Produk Fisik">
      📦 Fisik
    </span>
  );
}

function IconButton({ children, label, className = "", ...props }) {
  return (
    <button
      type="button"
      className={`ap26-icon-button ${className}`.trim()}
      title={label}
      aria-label={label}
      {...props}
    >
      {children}
    </button>
  );
}

function ActionButton({ children, icon: Icon, tone = "default", ...props }) {
  return (
    <button type="button" className={`ap26-action ap26-action--${tone}`} {...props}>
      {Icon ? <Icon size={16} /> : null}
      <span>{children}</span>
    </button>
  );
}

function FieldSelect({ label, value, onChange, options, id, name }) {
  const selectId = id || `ap26-select-${String(label || "").toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  const selectName = name || String(label || "").toLowerCase().replace(/[^a-z0-9]+/g, "_");
  return (
    <label className="ap26-select-field" htmlFor={selectId}>
      <span>{label}</span>
      <select id={selectId} name={selectName} value={value} onChange={(event) => onChange(event.target.value)}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <ChevronDown size={16} aria-hidden="true" />
    </label>
  );
}

function KpiCard({ label, value, icon: Icon, tone, active = false, onClick }) {
  return (
    <article
      className={`ap26-kpi ap26-kpi--${tone} ${active ? "is-active" : ""}`.trim()}
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      onClick={onClick}
      onKeyDown={
        onClick
          ? (event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      style={
        onClick
          ? {
              cursor: "pointer",
              outline: active ? "2px solid var(--admin-primary, #034c85)" : undefined,
              outlineOffset: active ? "2px" : undefined,
            }
          : undefined
      }
    >
      <div>
        <p>{label}</p>
        <strong>{value}</strong>
      </div>
      <span className="ap26-kpi__icon">
        <Icon size={22} />
      </span>
    </article>
  );
}

function ProductSkeleton() {
  return (
    <div className="ap26-table-card">
      <div className="ap26-skeleton-head" />
      {Array.from({ length: 6 }).map((_, index) => (
        <div key={index} className="ap26-skeleton-row">
          <span />
          <span />
          <span />
          <span />
        </div>
      ))}
    </div>
  );
}

function StatusBadge({ statusCode, statusLabel }) {
  const { t } = useTranslation("admin");
  return (
    <span className={`ap26-status ap26-status--${statusCode}`}>
      {t(`products.${statusLabel}`, statusLabel)}
    </span>
  );
}

function PublishToggle({ checked, disabled, busy, onChange }) {
  const { t } = useTranslation("admin");
  return (
    <button
      type="button"
      className={`ap26-toggle ${checked ? "is-on" : ""} ${busy ? "is-busy" : ""}`}
      aria-pressed={checked}
      aria-label={checked ? t("products.Unpublish product") : t("products.Publish product")}
      disabled={disabled || busy}
      onClick={onChange}
    >
      <span />
    </button>
  );
}

function MoreActionsMenu({
  product,
  open,
  disabled,
  permissions,
  onToggle,
  onClose,
  onManageInventory,
  onManageVariants,
  onDuplicateProduct,
  onApproveProduct,
  onRequestRevision,
  onTogglePublished,
  onDeleteProduct,
}) {
  const { t } = useTranslation("admin");
  const runAction = (handler) => {
    if (typeof handler !== "function") return;
    onClose();
    handler(product);
  };

  return (
    <div className="ap26-more-actions">
      <IconButton
        label={`${t("products.More actions for")} ${product.name}`}
        aria-haspopup="menu"
        aria-expanded={open}
        className={open ? "is-active" : ""}
        onClick={onToggle}
      >
        <MoreVertical size={16} />
      </IconButton>
      {open ? (
        <div className="ap26-more-menu" role="menu" aria-label={`${t("products.More actions for")} ${product.name}`}>
          <button
            type="button"
            role="menuitem"
            disabled={!permissions.canUpdate}
            onClick={() => runAction(onManageInventory)}
          >
            <Package size={15} />
            <span>{t("products.Manage Inventory")}</span>
          </button>
          <button
            type="button"
            role="menuitem"
            disabled={!permissions.canUpdate}
            onClick={() => runAction(onManageVariants)}
          >
            <Grid2X2 size={15} />
            <span>{t("products.Manage Variants")}</span>
          </button>
          <span className="ap26-more-menu__divider" aria-hidden="true" />
          {product.canApproveReview ? (
            <>
              <button
                type="button"
                role="menuitem"
                disabled={disabled || !permissions.canUpdate}
                onClick={() => runAction(onApproveProduct)}
              >
                <CheckCircle size={15} />
                <span>{t("products.Approve Product")}</span>
              </button>
              <button
                type="button"
                role="menuitem"
                disabled={disabled || !permissions.canUpdate}
                onClick={() => runAction(onRequestRevision)}
              >
                <RotateCcw size={15} />
                <span>{t("products.Request Revision")}</span>
              </button>
              <span className="ap26-more-menu__divider" aria-hidden="true" />
            </>
          ) : null}
          <button
            type="button"
            role="menuitem"
            disabled={disabled || !permissions.canCreate || product.sellerSubmissionStatus === "submitted"}
            onClick={() => runAction(onDuplicateProduct)}
          >
            <Copy size={15} />
            <span>{t("products.Duplicate Product")}</span>
          </button>
          <button
            type="button"
            role="menuitem"
            disabled={disabled || !permissions.canUpdate || !product.canUseListToggle}
            onClick={() => runAction(onTogglePublished)}
          >
            <Upload size={15} />
            <span>{product.published ? t("products.Unpublish Product") : t("products.Publish Product")}</span>
          </button>
          <button
            type="button"
            role="menuitem"
            className="is-danger"
            disabled={disabled || !permissions.canDelete}
            onClick={() => runAction(onDeleteProduct)}
          >
            <Trash2 size={15} />
            <span>{t("products.Delete Product")}</span>
          </button>
        </div>
      ) : null}
    </div>
  );
}

function BulkActionsMenu({ open, onToggle, onClose, disabled, permissions, onBulkAction }) {
  const { t } = useTranslation("admin");
  const menuRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        onClose();
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onClose]);

  const runAction = (action) => {
    onClose();
    onBulkAction(action);
  };

  return (
    <div className="ap26-more-actions" ref={menuRef}>
      <ActionButton
        icon={ChevronDown}
        disabled={disabled || (!permissions.canUpdate && !permissions.canDelete)}
        onClick={onToggle}
      >
        {t("products.Bulk Action")}
      </ActionButton>
      {open ? (
        <div className="ap26-more-menu" role="menu" style={{ left: 0, right: 'auto', top: 'calc(100% + 4px)', bottom: 'auto', minWidth: 160, zIndex: 100 }}>
          <button
            type="button"
            role="menuitem"
            disabled={disabled || !permissions.canUpdate}
            onClick={() => runAction("publish")}
          >
            <Upload size={15} />
            <span>{t("products.Bulk Publish")}</span>
          </button>
          <button
            type="button"
            role="menuitem"
            disabled={disabled || !permissions.canUpdate}
            onClick={() => runAction("unpublish")}
          >
            <Download size={15} />
            <span>{t("products.Bulk Unpublish")}</span>
          </button>
          <span className="ap26-more-menu__divider" aria-hidden="true" />
          <button
            type="button"
            role="menuitem"
            className="is-danger"
            disabled={disabled || !permissions.canDelete}
            onClick={() => runAction("delete")}
          >
            <Trash2 size={15} />
            <span>{t("products.Bulk Delete")}</span>
          </button>
        </div>
      ) : null}
    </div>
  );
}

function Pagination({ meta, onPageChange, disabled }) {
  const { t } = useTranslation("admin");
  const pageWindow = getProducts2026PageWindow(meta);
  const pages = useMemo(() => {
    const candidates = new Set([1, pageWindow.page - 1, pageWindow.page, pageWindow.page + 1, pageWindow.totalPages]);
    return Array.from(candidates)
      .filter((page) => page >= 1 && page <= pageWindow.totalPages)
      .sort((left, right) => left - right);
  }, [pageWindow.page, pageWindow.totalPages]);

  return (
    <div className="ap26-pagination">
      <p>
        {t("products.Showing")} {pageWindow.start} {t("products.to")} {pageWindow.end} {t("products.of")} {pageWindow.total} {t("products.products")}
      </p>
      <div>
        <IconButton
          label={t("products.Previous page")}
          disabled={disabled || pageWindow.page <= 1}
          onClick={() => onPageChange(pageWindow.page - 1)}
        >
          <ChevronLeft size={18} />
        </IconButton>
        {pages.map((page, index) => {
          const previous = pages[index - 1];
          const showGap = index > 0 && page - previous > 1;
          return (
            <span key={page} className="ap26-page-group">
              {showGap ? <span className="ap26-page-gap">...</span> : null}
              <button
                type="button"
                className={page === pageWindow.page ? "is-active" : ""}
                disabled={disabled || page === pageWindow.page}
                onClick={() => onPageChange(page)}
              >
                {page}
              </button>
            </span>
          );
        })}
        <IconButton
          label={t("products.Next page")}
          disabled={disabled || pageWindow.page >= pageWindow.totalPages}
          onClick={() => onPageChange(pageWindow.page + 1)}
        >
          <ChevronRight size={18} />
        </IconButton>
      </div>
    </div>
  );
}

export default function AdminProducts2026View({
  products,
  categories,
  filters,
  stats,
  meta,
  permissions,
  selectedIds,
  updatingIds,
  operationState,
  isLoading,
  isFetching,
  isError,
  errorMessage,
  onRetry,
  onFilterChange,
  onResetFilters,
  onSelectOne,
  onSelectAll,
  onAddProduct,
  onViewProduct,
  onEditProduct,
  onManageInventory,
  onManageVariants,
  onDuplicateProduct,
  onApproveProduct,
  onRequestRevision,
  onDeleteProduct,
  onTogglePublished,
  onExport,
  onImportFile,
  onBulkAction,
  onPageChange,
  deleteDialog = null,
  onCloseDeleteDialog,
  onConfirmDelete,
  revisionDialog = null,
  onCloseRevisionDialog,
  onConfirmRevision,
  importDialogOpen = false,
  importResult = null,
  onOpenImportDialog,
  onCloseImportDialog,
}) {
  const { t, i18n } = useTranslation("admin");
  const isId = String(i18n.language || "").toLowerCase().startsWith("id");
  const fileInputRef = useRef(null);
  const openMenuRef = useRef(null);
  const exportMenuRef = useRef(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [openActionMenuId, setOpenActionMenuId] = useState(null);
  const [bulkMenuOpen, setBulkMenuOpen] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [revisionNoteDraft, setRevisionNoteDraft] = useState("");
  const [selectedImportFile, setSelectedImportFile] = useState(null);
  const [viewMode, setViewMode] = useState("table");
  const [searchDraft, setSearchDraft] = useState(() => filters.q || "");
  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const allSelected = products.length > 0 && products.every((product) => selectedSet.has(Number(product.id)));
  const anySelected = selectedSet.size > 0;
  const disableMutations = operationState.busy;

  useEffect(() => {
    setSearchDraft(filters.q || "");
  }, [filters.q]);

  useEffect(() => {
    if (searchDraft === (filters.q || "")) return undefined;
    const timer = window.setTimeout(() => {
      onFilterChange({ q: searchDraft.trim() });
    }, 350);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchDraft]);

  useEffect(() => {
    if (revisionDialog) setRevisionNoteDraft(revisionDialog.note || "");
  }, [revisionDialog]);

  useEffect(() => {
    if (!importDialogOpen) setSelectedImportFile(null);
  }, [importDialogOpen]);

  useEffect(() => {
    if (!exportMenuOpen) return undefined;
    const handlePointerDown = (event) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(event.target)) {
        setExportMenuOpen(false);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === "Escape") setExportMenuOpen(false);
    };
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [exportMenuOpen]);

  const handleDownloadAdminCsvTemplate = () => {
    const csvContent = [
      "name,sku,price,salePrice,stock,status,published,description,tags",
      '"Contoh Produk Admin","ADM-SKU-001",35000,29000,25,"active","true","Deskripsi singkat produk","kampus,unggulan"',
    ].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "tp-preneurs-admin-import-template.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  useEffect(() => {
    if (!openActionMenuId) return undefined;

    const handlePointerDown = (event) => {
      if (openMenuRef.current?.contains(event.target)) return;
      setOpenActionMenuId(null);
    };
    const handleKeyDown = (event) => {
      if (event.key === "Escape") setOpenActionMenuId(null);
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [openActionMenuId]);

  useEffect(() => {
    setOpenActionMenuId(null);
  }, [products, filters]);

  const handleImportChange = (event) => {
    const file = event.target.files?.[0] || null;
    event.target.value = "";
    if (file) onImportFile(file);
  };

  return (
    <div className="ap26-page">
      <input ref={fileInputRef} id="admin-products-file-import" name="importFile" type="file" className="ap26-file-input" accept=".json,.csv" onChange={handleImportChange} />

      <section className="ap26-header">
        <div>
          <h1>{t("products.Products")}</h1>
          <nav aria-label="Breadcrumb">
            <span>{t("products.Catalog")}</span>
            <ChevronRight size={14} />
            <span>{t("products.Products")}</span>
          </nav>
        </div>
        <div className="ap26-header__actions">
          <div className="ap26-more-actions" ref={exportMenuRef}>
            <ActionButton
              icon={Download}
              disabled={operationState.exporting}
              onClick={() => setExportMenuOpen((prev) => !prev)}
            >
              {operationState.exporting ? t("products.Exporting") : t("products.Export")}
            </ActionButton>
            {exportMenuOpen ? (
              <div
                className="ap26-more-menu"
                role="menu"
                style={{ left: 0, right: "auto", top: "calc(100% + 4px)", bottom: "auto", minWidth: 180, zIndex: 100 }}
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setExportMenuOpen(false);
                    onExport("csv");
                  }}
                >
                  <Download size={15} />
                  <span>{isId ? "Ekspor CSV (Excel)" : "Export CSV (Excel)"}</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setExportMenuOpen(false);
                    onExport("json");
                  }}
                >
                  <Download size={15} />
                  <span>{isId ? "Ekspor JSON" : "Export JSON"}</span>
                </button>
              </div>
            ) : null}
          </div>
          <ActionButton
            icon={Upload}
            disabled={operationState.importing || !permissions.canCreate}
            onClick={() => (onOpenImportDialog ? onOpenImportDialog() : fileInputRef.current?.click())}
          >
            {operationState.importing ? t("products.Importing") : t("products.Import")}
          </ActionButton>
          <BulkActionsMenu
            open={bulkMenuOpen}
            disabled={disableMutations || !anySelected}
            permissions={permissions}
            onToggle={() => setBulkMenuOpen((o) => !o)}
            onClose={() => setBulkMenuOpen(false)}
            onBulkAction={onBulkAction}
          />
          <ActionButton
            icon={Trash2}
            tone="danger"
            disabled={disableMutations || !permissions.canDelete || !anySelected}
            onClick={() => onBulkAction("delete")}
          >
            {t("products.Delete")}
          </ActionButton>
          <ActionButton icon={Plus} tone="primary" disabled={!permissions.canCreate} onClick={onAddProduct}>
            {t("products.Add Product")}
          </ActionButton>
        </div>
      </section>

      <section className="ap26-kpis" aria-label="Product summary">
        <KpiCard
          label={t("products.Total Products")}
          value={stats.total}
          icon={Package}
          tone="blue"
          active={filters.published === "all"}
          onClick={() => onFilterChange({ published: "all" })}
        />
        <KpiCard
          label={t("products.Published")}
          value={stats.published}
          icon={Package}
          tone="green"
          active={filters.published === "published"}
          onClick={() => onFilterChange({ published: "published" })}
        />
        <KpiCard
          label={t("products.Draft")}
          value={stats.draft}
          icon={Pencil}
          tone="orange"
          active={filters.published === "unpublished"}
          onClick={() => onFilterChange({ published: "unpublished" })}
        />
        <KpiCard
          label={t("products.Review Queue")}
          value={stats.reviewQueue}
          icon={ShieldCheck}
          tone="blue"
          active={filters.published === "review_queue"}
          onClick={() => onFilterChange({ published: "review_queue" })}
        />
      </section>

      <section className="ap26-toolbar">
        <label className="ap26-search" htmlFor="admin-products-search" style={{ position: "relative" }}>
          <Search size={20} />
          <input
            id="admin-products-search"
            name="search"
            value={searchDraft}
            onChange={(event) => setSearchDraft(event.target.value)}
            placeholder={t("products.Search...", "Search products...")}
          />
          {searchDraft ? (
            <button
              type="button"
              onClick={() => {
                setSearchDraft("");
                onFilterChange({ q: "" });
              }}
              aria-label={isId ? "Hapus pencarian" : "Clear search"}
              style={{
                background: "none",
                border: "none",
                color: "inherit",
                cursor: "pointer",
                padding: "2px 4px",
                display: "inline-flex",
                alignItems: "center",
                opacity: 0.7,
              }}
            >
              <X size={15} />
            </button>
          ) : null}
        </label>
        <FieldSelect
          label={t("products.Category", "Category")}
          value={filters.categoryId}
          onChange={(value) => onFilterChange({ categoryId: value })}
          options={[{ value: "all", label: t("products.All", "All") }, ...categories.map((category) => ({ value: category.id, label: category.name }))]}
        />
        <FieldSelect
          label={t("products.Type", "Type")}
          value={filters.productType || "all"}
          onChange={(value) => onFilterChange({ productType: value })}
          options={getProductTypeOptions(t)}
        />
        <FieldSelect
          label={t("products.Status")}
          value={filters.published}
          onChange={(value) => onFilterChange({ published: value })}
          options={getStatusOptions(t)}
        />
        <FieldSelect
          label={t("products.Stock")}
          value={filters.stock}
          onChange={(value) => onFilterChange({ stock: value })}
          options={getStockOptions(t)}
        />
        <button type="button" className="ap26-filter-button" onClick={() => setFiltersOpen((open) => !open)}>
          <SlidersHorizontal size={17} />
          <span>{t("products.More")}</span>
        </button>
        <div className="ap26-view-toggles">
          <IconButton label={t("products.Table View")} className={viewMode === "table" ? "is-active" : ""} onClick={() => setViewMode("table")}>
            <List size={18} />
          </IconButton>
          <IconButton label={t("products.Grid View")} className={viewMode === "grid" ? "is-active" : ""} onClick={() => setViewMode("grid")}>
            <Grid2X2 size={18} />
          </IconButton>
        </div>
        {filtersOpen ? (
          <div className="ap26-filter-drawer">
            <FieldSelect
              label={t("products.Sort")}
              value={filters.sort}
              onChange={(value) => onFilterChange({ sort: value })}
              options={getSortOptions(t)}
            />
            <button
              type="button"
              onClick={() => {
                setSearchDraft("");
                onResetFilters();
              }}
            >
              <X size={16} />
              {t("products.Reset filters")}
            </button>
          </div>
        ) : null}
      </section>

      {isError ? (
        <section className="ap26-state">
          <strong>{t("products.Products could not be loaded.")}</strong>
          <p>{errorMessage}</p>
          <button type="button" onClick={onRetry}>{t("products.Retry")}</button>
        </section>
      ) : isLoading ? (
        <ProductSkeleton />
      ) : products.length === 0 ? (
        <section className="ap26-state">
          <strong>{t("products.No products found.")}</strong>
          <p>{t("products.No products match the selected criteria.")}</p>
          <button type="button" disabled={!permissions.canCreate} onClick={onAddProduct}>{t("products.Add Product")}</button>
        </section>
      ) : viewMode === "grid" ? (
        <section className={`ap26-grid-card ${isFetching ? "is-fetching" : ""}`}>
          <div className="ap26-grid-view">
            {products.map((product) => {
              const productId = Number(product.id);
              const selected = selectedSet.has(productId);
              const updating = updatingIds.includes(productId);
              
              return (
                <div key={product.id} className={`ap26-grid-item ${selected ? "is-selected" : ""}`}>
                  <div className="ap26-grid-item-header">
                    <input
                      id={`admin-grid-select-${productId}`}
                      name={`gridSelectProduct_${productId}`}
                      type="checkbox"
                      aria-label={`Select ${product.name}`}
                      checked={selected}
                      onChange={() => onSelectOne(productId)}
                    />
                    <div ref={openActionMenuId === productId ? openMenuRef : null}>
                      <MoreActionsMenu
                        product={product}
                        open={openActionMenuId === productId}
                        disabled={disableMutations}
                        permissions={permissions}
                        onToggle={() =>
                          setOpenActionMenuId((current) => (current === productId ? null : productId))
                        }
                        onClose={() => setOpenActionMenuId(null)}
                        onManageInventory={onManageInventory}
                        onManageVariants={onManageVariants}
                        onDuplicateProduct={onDuplicateProduct}
                        onApproveProduct={onApproveProduct}
                        onRequestRevision={onRequestRevision}
                        onTogglePublished={onTogglePublished}
                        onDeleteProduct={onDeleteProduct}
                      />
                    </div>
                  </div>
                  
                  <div
                    className="ap26-grid-item-image"
                    role="button"
                    tabIndex={0}
                    style={{ cursor: "pointer" }}
                    onClick={() => onViewProduct(product)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") onViewProduct(product);
                    }}
                  >
                    <AdminProductThumbnail product={product} />
                  </div>
                  
                  <div className="ap26-grid-item-details">
                    <strong
                      role="button"
                      tabIndex={0}
                      style={{ cursor: "pointer" }}
                      onClick={() => onViewProduct(product)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") onViewProduct(product);
                      }}
                    >
                      {product.name}
                    </strong>
                    <span className="ap26-grid-sku">
                      {t("products.SKU")}: {product.sku}
                    </span>
                    <span className="ap26-grid-category">
                      {product.category}
                      {product.storeName ? ` · ${product.storeName}` : " · Global (Admin)"}
                    </span>
                    <ProductTypeBadge product={product} />
                    
                    <div className="ap26-grid-prices">
                      <span className="ap26-grid-price">{product.priceLabel}</span>
                      {product.salePrice && <span className="ap26-grid-sale">{product.salePriceLabel}</span>}
                    </div>
                  </div>
                  
                  <div className="ap26-grid-item-footer">
                    <div className="ap26-grid-stock-status">
                      <span className="ap26-grid-stock">{t("products.Stock")}: {product.stock}</span>
                      <StatusBadge statusCode={product.statusCode} statusLabel={product.statusLabel} />
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                      <IconButton label={t("products.View product")} onClick={() => onViewProduct(product)}>
                        <Eye size={15} />
                      </IconButton>
                      <IconButton
                        label={t("products.Edit product")}
                        disabled={!permissions.canUpdate}
                        onClick={() => onEditProduct(product)}
                      >
                        <Pencil size={15} />
                      </IconButton>
                      <PublishToggle
                        checked={product.published}
                        busy={updating}
                        disabled={!permissions.canUpdate || !product.canUseListToggle}
                        onChange={() => onTogglePublished(product)}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          <Pagination meta={meta} onPageChange={onPageChange} disabled={isFetching} />
        </section>
      ) : (
        <section className={`ap26-table-card ${isFetching ? "is-fetching" : ""}`}>
          <div className="ap26-table-scroll">
            <table className="ap26-table">
              <colgroup>
                <col className="ap26-col-select" />
                <col className="ap26-col-product" />
                <col className="ap26-col-category" />
                <col className="ap26-col-price" />
                <col className="ap26-col-sale" />
                <col className="ap26-col-stock" />
                <col className="ap26-col-status" />
                <col className="ap26-col-published" />
                <col className="ap26-col-actions" />
              </colgroup>
              <thead>
                <tr>
                  <th>
                    <input
                      id="admin-products-select-all"
                      name="selectAll"
                      type="checkbox"
                      aria-label="Select all visible products"
                      checked={allSelected}
                      onChange={() => onSelectAll(products.map((product) => Number(product.id)), !allSelected)}
                    />
                  </th>
                  <th>{t("products.Product")}</th>
                  <th>{t("products.Category")}</th>
                  <th>{t("products.Price")}</th>
                  <th>{t("products.Sale Price")}</th>
                  <th>{t("products.Stock")}</th>
                  <th>{t("products.Status")}</th>
                  <th>{t("products.Published")}</th>
                  <th>{t("products.Actions")}</th>
                </tr>
              </thead>
              <tbody>
                {products.map((product) => {
                  const productId = Number(product.id);
                  const selected = selectedSet.has(productId);
                  const updating = updatingIds.includes(productId);

                  return (
                    <tr key={product.id}>
                      <td className="ap26-cell-select">
                        <input
                          id={`admin-select-product-${productId}`}
                          name={`selectProduct_${productId}`}
                          type="checkbox"
                          aria-label={`Select ${product.name}`}
                          checked={selected}
                          onChange={() => onSelectOne(productId)}
                        />
                      </td>
                      <td className="ap26-cell-product" data-label={t("products.Product")}>
                        <div className="ap26-product-cell">
                          <div
                            role="button"
                            tabIndex={0}
                            style={{ cursor: "pointer", display: "inline-flex" }}
                            onClick={() => onViewProduct(product)}
                            onKeyDown={(event) => {
                              if (event.key === "Enter" || event.key === " ") onViewProduct(product);
                            }}
                          >
                            <AdminProductThumbnail product={product} />
                          </div>
                          <div>
                            <strong
                              role="button"
                              tabIndex={0}
                              style={{ cursor: "pointer" }}
                              onClick={() => onViewProduct(product)}
                              onKeyDown={(event) => {
                                if (event.key === "Enter" || event.key === " ") onViewProduct(product);
                              }}
                            >
                              {product.name}
                            </strong>
                            <span>
                              {t("products.SKU")}: {product.sku} · {product.storeName || "Global (Admin)"}
                            </span>
                            <ProductTypeBadge product={product} />
                          </div>
                        </div>
                      </td>
                      <td data-label={t("products.Category")}>{product.category}</td>
                      <td data-label={t("products.Price")}>{product.priceLabel}</td>
                      <td data-label={t("products.Sale Price")} className={product.salePrice ? "ap26-sale-price" : ""}>{product.salePriceLabel}</td>
                      <td data-label={t("products.Stock")}>{product.stock}</td>
                      <td data-label={t("products.Status")}><StatusBadge statusCode={product.statusCode} statusLabel={product.statusLabel} /></td>
                      <td data-label={t("products.Published")}>
                        <PublishToggle
                          checked={product.published}
                          busy={updating}
                          disabled={!permissions.canUpdate || !product.canUseListToggle}
                          onChange={() => onTogglePublished(product)}
                        />
                      </td>
                      <td className="ap26-cell-actions" data-label={t("products.Actions")}>
                        <div className="ap26-row-actions">
                          <IconButton label={t("products.View product")} onClick={() => onViewProduct(product)}>
                            <Eye size={16} />
                          </IconButton>
                          <IconButton label={t("products.Edit product")} disabled={!permissions.canUpdate} onClick={() => onEditProduct(product)}>
                            <Pencil size={16} />
                          </IconButton>
                          <div ref={openActionMenuId === productId ? openMenuRef : null}>
                            <MoreActionsMenu
                              product={product}
                              open={openActionMenuId === productId}
                              disabled={disableMutations}
                              permissions={permissions}
                              onToggle={() =>
                                setOpenActionMenuId((current) => (current === productId ? null : productId))
                              }
                              onClose={() => setOpenActionMenuId(null)}
                              onManageInventory={onManageInventory}
                              onManageVariants={onManageVariants}
                              onDuplicateProduct={onDuplicateProduct}
                              onApproveProduct={onApproveProduct}
                              onRequestRevision={onRequestRevision}
                              onTogglePublished={onTogglePublished}
                              onDeleteProduct={onDeleteProduct}
                            />
                          </div>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Pagination meta={meta} onPageChange={onPageChange} disabled={isFetching} />
        </section>
      )}

      <div className="ap26-bulk-bar" data-visible={anySelected ? "true" : "false"}>
        <span>{selectedSet.size} {t("products.selected")}</span>
        <button type="button" disabled={!permissions.canUpdate || disableMutations} onClick={() => onBulkAction("publish")}>
          <Upload size={14} />
          <span>{t("products.Publish")}</span>
        </button>
        <button type="button" disabled={!permissions.canUpdate || disableMutations} onClick={() => onBulkAction("unpublish")}>
          <Download size={14} />
          <span>{t("products.Unpublish")}</span>
        </button>
        <button type="button" disabled={!permissions.canDelete || disableMutations} onClick={() => onBulkAction("delete")}>
          <Trash2 size={14} />
          <span>{t("products.Delete")}</span>
        </button>
      </div>

      {/* Delete Confirmation Modal */}
      {deleteDialog ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          onClick={() => !disableMutations && onCloseDeleteDialog?.()}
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
                disabled={disableMutations}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X size={18} />
              </button>
            </div>
            <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
              {deleteDialog.mode === "bulk"
                ? isId
                  ? `Anda yakin ingin menghapus ${deleteDialog.ids?.length || 0} produk terpilih? Tindakan ini tidak dapat dibatalkan.`
                  : `Are you sure you want to delete ${deleteDialog.ids?.length || 0} selected product(s)? This action cannot be undone.`
                : isId
                  ? `Anda yakin ingin menghapus "${deleteDialog.product?.name}"? Tindakan ini tidak dapat dibatalkan.`
                  : `Are you sure you want to delete "${deleteDialog.product?.name}"? This action cannot be undone.`}
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={disableMutations}
                onClick={onCloseDeleteDialog}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                {isId ? "Batal" : "Cancel"}
              </button>
              <button
                type="button"
                disabled={disableMutations}
                onClick={onConfirmDelete}
                className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
              >
                {disableMutations
                  ? isId
                    ? "Menghapus..."
                    : "Deleting..."
                  : isId
                    ? "Ya, Hapus"
                    : "Yes, Delete"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Request Revision Modal */}
      {revisionDialog ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          onClick={() => !disableMutations && onCloseRevisionDialog?.()}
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
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {revisionDialog.product?.name}
                </p>
              </div>
              <button
                type="button"
                onClick={onCloseRevisionDialog}
                disabled={disableMutations}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X size={18} />
              </button>
            </div>
            <label className="mt-4 block text-xs font-semibold text-slate-700 dark:text-slate-200">
              {isId ? "Catatan Revisi untuk Seller (Opsional)" : "Revision Note for Seller (Optional)"}
            </label>
            <textarea
              rows={4}
              maxLength={1000}
              value={revisionNoteDraft}
              onChange={(event) => setRevisionNoteDraft(event.target.value)}
              placeholder={
                isId
                  ? "Jelaskan bagian yang perlu diperbaiki (misal: foto produk buram, kategori kurang sesuai, deskripsi belum lengkap)..."
                  : "Explain what the seller should revise before resubmitting..."
              }
              className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#034c85] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={disableMutations}
                onClick={onCloseRevisionDialog}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                {isId ? "Batal" : "Cancel"}
              </button>
              <button
                type="button"
                disabled={disableMutations}
                onClick={() => onConfirmRevision?.(revisionNoteDraft)}
                className="rounded-lg bg-[#fe6f05] px-4 py-2 text-sm font-semibold text-white hover:bg-[#e56200] disabled:opacity-60"
              >
                {disableMutations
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

      {/* Import CSV / JSON Modal */}
      {importDialogOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          onClick={() => !operationState.importing && onCloseImportDialog?.()}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-slate-900"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {isId ? "Impor Produk (CSV / JSON)" : "Import Products (CSV / JSON)"}
              </h3>
              <button
                type="button"
                onClick={onCloseImportDialog}
                disabled={operationState.importing}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X size={18} />
              </button>
            </div>
            <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
              {isId
                ? "Unggah file CSV atau JSON hasil ekspor katalog untuk menambahkan atau memperbarui produk secara massal."
                : "Upload a CSV or exported JSON file to bulk create or update catalog products."}
            </p>
            <div className="mt-3">
              <button
                type="button"
                onClick={handleDownloadAdminCsvTemplate}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Download size={14} />
                <span>{isId ? "Unduh Contoh Template CSV" : "Download Sample CSV Template"}</span>
              </button>
            </div>
            <div className="mt-4">
              <input
                type="file"
                accept=".csv,.json,text/csv,application/json"
                onChange={(event) => setSelectedImportFile(event.target.files?.[0] || null)}
                className="block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-[#034c85] file:px-3 file:py-2 file:text-xs file:font-semibold file:text-white hover:file:bg-[#023b68] dark:text-slate-300"
              />
            </div>
            {importResult ? (
              <div className="mt-4 rounded-xl border border-sky-200 bg-sky-50/70 p-3 text-xs text-slate-800 dark:border-sky-800/60 dark:bg-sky-950/40 dark:text-sky-100">
                <p className="font-bold">
                  {isId
                    ? `Ringkasan Impor: Dibuat ${Number(importResult.created ?? importResult.inserted ?? 0)} • Diperbarui ${Number(importResult.updated ?? 0)} • Dilewati/Gagal ${Number(importResult.failed ?? importResult.skipped ?? 0)}`
                    : `Import Summary: Created ${Number(importResult.created ?? importResult.inserted ?? 0)} • Updated ${Number(importResult.updated ?? 0)} • Skipped/Failed ${Number(importResult.failed ?? importResult.skipped ?? 0)}`}
                </p>
                {Array.isArray(importResult.errors) && importResult.errors.length > 0 ? (
                  <ul className="mt-2 list-disc pl-4 space-y-0.5">
                    {importResult.errors.slice(0, 5).map((err, idx) => (
                      <li key={idx}>
                        {typeof err === "string"
                          ? err
                          : `${err.row ? `Row ${err.row}: ` : ""}${err.message || JSON.stringify(err)}`}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ) : null}
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={operationState.importing}
                onClick={onCloseImportDialog}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                {isId ? "Tutup" : "Close"}
              </button>
              <button
                type="button"
                disabled={!selectedImportFile || operationState.importing}
                onClick={() => selectedImportFile && onImportFile?.(selectedImportFile)}
                className="rounded-lg bg-[#034c85] px-4 py-2 text-sm font-semibold text-white hover:bg-[#023b68] disabled:opacity-60"
              >
                {operationState.importing
                  ? isId
                    ? "Mengimpor..."
                    : "Importing..."
                  : isId
                    ? "Mulai Impor"
                    : "Start Import"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
