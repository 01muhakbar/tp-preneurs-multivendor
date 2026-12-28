import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Boxes,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  Grid2X2,
  List,
  ListFilter,
  MoreVertical,
  Package,
  Pencil,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import "./admin-attributes-2026.css";

function IconButton({ children, label, className = "", ...props }) {
  return (
    <button
      type="button"
      className={`aa26-icon-button ${className}`.trim()}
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
    <button type="button" className={`aa26-action aa26-action--${tone}`} {...props}>
      {Icon ? <Icon size={16} /> : null}
      <span>{children}</span>
    </button>
  );
}

function FieldSelect({ label, value, onChange, options }) {
  return (
    <label className="aa26-select-field">
      <span>{label}</span>
      <select value={value} onChange={(event) => onChange(event.target.value)}>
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

function KpiCard({ label, value, helper, icon: Icon, tone }) {
  return (
    <article className={`aa26-kpi aa26-kpi--${tone}`}>
      <div>
        <p>{label}</p>
        <strong>{value}</strong>
        {helper ? <span>{helper}</span> : null}
      </div>
      <span className="aa26-kpi__icon">
        <Icon size={22} />
      </span>
    </article>
  );
}

function AttributeSkeleton() {
  return (
    <div className="aa26-table-card">
      <div className="h-12 border-b border-slate-200 bg-slate-50/70" />
      {Array.from({ length: 6 }).map((_, index) => (
        <div key={index} className="flex h-14 items-center gap-4 border-b border-slate-100 px-4">
          <div className="h-4 w-4 rounded bg-slate-200 animate-pulse" />
          <div className="h-4 w-44 rounded bg-slate-200 animate-pulse" />
          <div className="h-5 w-20 rounded-full bg-slate-200 animate-pulse" />
          <div className="h-5 w-16 rounded-full bg-slate-200 animate-pulse" />
          <div className="h-5 w-16 rounded-full bg-slate-200 animate-pulse" />
        </div>
      ))}
    </div>
  );
}

function PublishToggle({ checked, disabled, busy, onChange }) {
  const { t } = useTranslation("admin");
  return (
    <button
      type="button"
      className={`aa26-toggle ${checked ? "is-on" : ""}`}
      disabled={disabled || busy}
      onClick={onChange}
      role="switch"
      aria-checked={checked}
      title={checked ? t("attributes.Published", "Published") : t("attributes.Unpublished", "Unpublished")}
    >
      <span />
    </button>
  );
}

function RowMoreMenu({
  attribute,
  disabled,
  open,
  onToggle,
  onEdit,
  onManageValues,
  onTogglePublished,
  onDelete,
}) {
  const { t } = useTranslation("admin");
  return (
    <div className="aa26-more-actions">
      <IconButton
        label={`${t("attributes.More actions for", "More actions for")} ${attribute.name}`}
        aria-haspopup="menu"
        aria-expanded={open}
        className={open ? "is-active" : ""}
        onClick={onToggle}
      >
        <MoreVertical size={16} />
      </IconButton>
      {open ? (
        <div className="aa26-more-menu" role="menu" aria-label={`${t("attributes.More actions for", "More actions for")} ${attribute.name}`}>
          <button
            type="button"
            role="menuitem"
            disabled={disabled}
            onClick={() => {
              onToggle();
              onEdit(attribute);
            }}
          >
            <Pencil size={15} />
            <span>{t("attributes.Edit Attribute", "Edit Attribute")}</span>
          </button>
          <button
            type="button"
            role="menuitem"
            disabled={disabled}
            onClick={() => {
              onToggle();
              onManageValues(attribute);
            }}
          >
            <ListFilter size={15} />
            <span>{t("attributes.Manage Values", "Manage Values")} ({attribute.valueCount || 0})</span>
          </button>
          <button
            type="button"
            role="menuitem"
            disabled={disabled}
            onClick={() => {
              onToggle();
              onTogglePublished(attribute);
            }}
          >
            <CheckCircle2 size={15} />
            <span>
              {attribute.published
                ? t("attributes.Unpublish Attribute", "Unpublish Attribute")
                : t("attributes.Publish Attribute", "Publish Attribute")}
            </span>
          </button>
          <button
            type="button"
            role="menuitem"
            className="is-danger"
            disabled={disabled}
            onClick={() => {
              onToggle();
              onDelete(attribute);
            }}
          >
            <Trash2 size={15} />
            <span>{t("attributes.Delete Attribute", "Delete Attribute")}</span>
          </button>
        </div>
      ) : null}
    </div>
  );
}

function BulkActionsMenu({ open, onToggle, onClose, disabled, onBulkAction }) {
  const { t } = useTranslation("admin");
  const menuRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;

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
    <div className="aa26-more-actions" ref={menuRef}>
      <ActionButton
        icon={ChevronDown}
        disabled={disabled}
        onClick={onToggle}
        aria-haspopup="menu"
        aria-expanded={open}
      >
        {t("attributes.Bulk Action", "Bulk Action")}
      </ActionButton>
      {open ? (
        <div
          className="aa26-more-menu"
          role="menu"
          style={{ left: 0, right: "auto", top: "calc(100% + 4px)", bottom: "auto", minWidth: 170, zIndex: 100 }}
        >
          <button type="button" role="menuitem" disabled={disabled} onClick={() => runAction("publish")}>
            <Upload size={15} />
            <span>{t("attributes.Bulk Publish", "Bulk Publish")}</span>
          </button>
          <button type="button" role="menuitem" disabled={disabled} onClick={() => runAction("unpublish")}>
            <Download size={15} />
            <span>{t("attributes.Bulk Unpublish", "Bulk Unpublish")}</span>
          </button>
          <span className="aa26-more-menu__divider" aria-hidden="true" />
          <button type="button" role="menuitem" className="is-danger" disabled={disabled} onClick={() => runAction("delete")}>
            <Trash2 size={15} />
            <span>{t("attributes.Bulk Delete", "Bulk Delete")}</span>
          </button>
        </div>
      ) : null}
    </div>
  );
}

function formatRelativeOrDate(dateString, isIndo) {
  if (!dateString) return "-";
  try {
    const date = new Date(dateString);
    const now = new Date();
    const diffSec = Math.floor((now.getTime() - date.getTime()) / 1000);
    if (diffSec < 60) return isIndo ? "Baru saja" : "Just now";
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return isIndo ? `${diffMin} mnt lalu` : `${diffMin}m ago`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return isIndo ? `${diffHr} jam lalu` : `${diffHr}h ago`;
    const diffDay = Math.floor(diffHr / 24);
    if (diffDay <= 30) return isIndo ? `${diffDay} hri lalu` : `${diffDay}d ago`;
    return date.toLocaleDateString(isIndo ? "id-ID" : "en-US", { month: "short", day: "numeric" });
  } catch {
    return "-";
  }
}

export default function AdminAttributes2026View({
  attributes,
  stats,
  meta,
  filters,
  selectedIds,
  isLoading,
  isError,
  errorMessage,
  canManageRow,
  onRetry,
  onFilterChange,
  onResetFilters,
  onSelectOne,
  onSelectAll,
  onAddAttribute,
  onEditAttribute,
  onManageValues,
  onDeleteAttribute,
  onTogglePublished,
  onExport,
  onImportFile,
  onBulkAction,
  onPageChange,
}) {
  const { t, i18n } = useTranslation("admin");
  const isIndo =
    i18n.language === "id" ||
    i18n.language === "id-ID" ||
    i18n.language?.startsWith("id") ||
    (typeof window !== "undefined" && window.localStorage.getItem("adminLanguage")?.includes("id"));

  const fileInputRef = useRef(null);
  const openMenuRef = useRef(null);
  const exportMenuRef = useRef(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [openActionMenuId, setOpenActionMenuId] = useState(null);
  const [bulkMenuOpen, setBulkMenuOpen] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [viewMode, setViewMode] = useState("table");

  const typeOptions = useMemo(
    () => [
      { value: "all", label: t("attributes.All", "All") },
      { value: "dropdown", label: t("attributes.Dropdown", "Dropdown") },
      { value: "radio", label: t("attributes.Radio", "Radio") },
      { value: "checkbox", label: t("attributes.Checkbox", "Checkbox") },
    ],
    [t]
  );

  const scopeOptions = useMemo(
    () => [
      { value: "all", label: t("attributes.All", "All") },
      { value: "global", label: t("attributes.Global", "Global") },
      { value: "store", label: t("attributes.Store", "Store") },
    ],
    [t]
  );

  const statusOptions = useMemo(
    () => [
      { value: "all", label: t("attributes.All", "All") },
      { value: "published", label: t("attributes.Active", "Active") },
      { value: "unpublished", label: t("attributes.Inactive", "Inactive") },
    ],
    [t]
  );

  const createdByOptions = useMemo(
    () => [
      { value: "all", label: t("attributes.All", "All") },
      { value: "admin", label: t("attributes.Admin", "Admin") },
      { value: "seller", label: t("attributes.Seller", "Seller") },
    ],
    [t]
  );

  const sortOptions = useMemo(
    () => [
      { value: "date_added", label: t("attributes.Date Added", "Date Added") },
      { value: "date_updated", label: t("attributes.Recently Updated", "Recently Updated") },
      { value: "name_asc", label: t("attributes.Name A-Z", "Name A-Z") },
      { value: "name_desc", label: t("attributes.Name Z-A", "Name Z-A") },
    ],
    [t]
  );

  const selectedSet = useMemo(() => new Set(selectedIds || []), [selectedIds]);
  const manageableAttributes = useMemo(
    () => attributes.filter((attribute) => canManageRow(attribute)),
    [attributes, canManageRow]
  );
  const allManageableSelected =
    manageableAttributes.length > 0 &&
    manageableAttributes.every((item) => selectedSet.has(Number(item.id)));
  const anySelected = selectedSet.size > 0;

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
    setBulkMenuOpen(false);
    setExportMenuOpen(false);
  }, [attributes, filters]);

  useEffect(() => {
    if (!exportMenuOpen) return undefined;
    const handlePointerDown = (event) => {
      if (exportMenuRef.current?.contains(event.target)) return;
      setExportMenuOpen(false);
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

  const handleImportChange = (event) => {
    const file = event.target.files?.[0] || null;
    event.target.value = "";
    if (file) onImportFile?.(file);
  };

  const startIdx = meta.total === 0 ? 0 : (meta.page - 1) * meta.limit + 1;
  const endIdx = Math.min(meta.total, meta.page * meta.limit);

  return (
    <div className="aa26-page">
      <input
        ref={fileInputRef}
        type="file"
        className="aa26-file-input"
        accept=".json,.csv"
        onChange={handleImportChange}
      />

      <section className="aa26-header">
        <div>
          <h1>{t("attributes.Attributes", "Attributes")}</h1>
          <nav aria-label="Breadcrumb">
            <span>{t("attributes.Catalog", "Catalog")}</span>
            <ChevronRight size={14} />
            <span>{t("attributes.Attributes", "Attributes")}</span>
          </nav>
        </div>
        <div className="aa26-header__actions">
          <div className="aa26-more-actions" ref={exportMenuRef}>
            <ActionButton
              icon={Download}
              onClick={() => setExportMenuOpen((open) => !open)}
              aria-haspopup="menu"
              aria-expanded={exportMenuOpen}
            >
              {t("attributes.Export", "Export")}
            </ActionButton>
            {exportMenuOpen ? (
              <div
                className="aa26-more-menu"
                role="menu"
                style={{ left: 0, right: "auto", top: "calc(100% + 4px)", bottom: "auto", minWidth: 150, zIndex: 100 }}
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setExportMenuOpen(false);
                    onExport("csv");
                  }}
                >
                  <Download size={14} />
                  <span>{isIndo ? "Ekspor CSV" : "Export CSV"}</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setExportMenuOpen(false);
                    onExport("json");
                  }}
                >
                  <Download size={14} />
                  <span>{isIndo ? "Ekspor JSON" : "Export JSON"}</span>
                </button>
              </div>
            ) : null}
          </div>
          <ActionButton icon={Upload} onClick={() => fileInputRef.current?.click()}>
            {t("attributes.Import", "Import")}
          </ActionButton>
          <BulkActionsMenu
            open={bulkMenuOpen}
            onToggle={() => setBulkMenuOpen((open) => !open)}
            onClose={() => setBulkMenuOpen(false)}
            disabled={!anySelected}
            onBulkAction={onBulkAction}
          />
          <ActionButton
            icon={Trash2}
            tone="danger"
            disabled={!anySelected}
            onClick={() => onBulkAction("delete")}
          >
            {t("attributes.Delete", "Delete")}
          </ActionButton>
          <ActionButton icon={Plus} tone="primary" onClick={onAddAttribute}>
            {t("attributes.Add Attribute", "Add Attribute")}
          </ActionButton>
        </div>
      </section>

      <section className="aa26-kpis" aria-label={t("attributes.Attribute summary", "Attribute summary")}>
        <KpiCard
          label={t("attributes.Total Attributes", "Total Attributes")}
          value={stats.total}
          icon={Package}
          tone="blue"
        />
        <KpiCard
          label={t("attributes.Published", "Published")}
          value={stats.published}
          icon={CheckCircle2}
          tone="green"
        />
        <KpiCard
          label={t("attributes.Global Scope", "Global Scope")}
          value={stats.global}
          icon={SlidersHorizontal}
          tone="orange"
        />
        <KpiCard
          label={t("attributes.Store Scope", "Store Scope")}
          value={stats.store}
          icon={Boxes}
          tone="red"
        />
      </section>

      <section className="aa26-toolbar">
        <label className="aa26-search">
          <Search size={20} />
          <input
            value={filters.q || ""}
            onChange={(event) => onFilterChange({ q: event.target.value })}
            placeholder={t("attributes.Search attributes...", "Search attributes...")}
          />
        </label>
        <FieldSelect
          label={t("attributes.Option Type", "Option Type")}
          value={filters.type || "all"}
          onChange={(value) => onFilterChange({ type: value === "all" ? "" : value })}
          options={typeOptions}
        />
        <FieldSelect
          label={t("attributes.Scope", "Scope")}
          value={filters.scope || "all"}
          onChange={(value) => onFilterChange({ scope: value === "all" ? "" : value })}
          options={scopeOptions}
        />
        <FieldSelect
          label={t("attributes.Status", "Status")}
          value={
            filters.published === "true"
              ? "published"
              : filters.published === "false"
                ? "unpublished"
                : "all"
          }
          onChange={(value) =>
            onFilterChange({
              published: value === "all" ? "" : value === "published" ? "true" : "false",
              status: "",
            })
          }
          options={statusOptions}
        />
        <button
          type="button"
          className="aa26-filter-button"
          onClick={() => setFiltersOpen((open) => !open)}
        >
          <SlidersHorizontal size={17} />
          <span>{t("attributes.More", "More")}</span>
        </button>
        <div className="aa26-view-toggles">
          <IconButton
            label={t("attributes.Table View", "Table View")}
            className={viewMode === "table" ? "is-active" : ""}
            onClick={() => setViewMode("table")}
            aria-pressed={viewMode === "table"}
          >
            <List size={18} />
          </IconButton>
          <IconButton
            label={t("attributes.Grid View", "Grid View")}
            className={viewMode === "grid" ? "is-active" : ""}
            onClick={() => setViewMode("grid")}
            aria-pressed={viewMode === "grid"}
          >
            <Grid2X2 size={18} />
          </IconButton>
        </div>
        {filtersOpen ? (
          <div className="aa26-filter-drawer">
            <FieldSelect
              label={t("attributes.Created By", "Created By")}
              value={filters.createdByRole || "all"}
              onChange={(value) => onFilterChange({ createdByRole: value === "all" ? "" : value })}
              options={createdByOptions}
            />
            <FieldSelect
              label={t("attributes.Sort", "Sort")}
              value={filters.sort || "date_added"}
              onChange={(value) => onFilterChange({ sort: value })}
              options={sortOptions}
            />
            <button type="button" onClick={onResetFilters}>
              <X size={16} />
              {t("attributes.Reset filters", "Reset filters")}
            </button>
          </div>
        ) : null}
      </section>

      {isError ? (
        <section className="aa26-state">
          <strong>{t("attributes.Attributes could not be loaded.", "Attributes could not be loaded.")}</strong>
          <p>{errorMessage || t("attributes.Please retry to fetch the latest attributes.", "Please retry to fetch the latest attributes.")}</p>
          <button type="button" className="aa26-action aa26-action--primary" onClick={onRetry}>
            {t("attributes.Retry", "Retry")}
          </button>
        </section>
      ) : isLoading ? (
        <AttributeSkeleton />
      ) : attributes.length === 0 ? (
        <section className="aa26-state">
          <strong>{t("attributes.No attributes found.", "No attributes found.")}</strong>
          <p>{t("attributes.Create your first attribute or adjust the current search and filters.", "Create your first attribute or adjust the current search and filters.")}</p>
          <button type="button" className="aa26-action aa26-action--primary" onClick={onAddAttribute}>
            {t("attributes.Add Attribute", "Add Attribute")}
          </button>
        </section>
      ) : viewMode === "grid" ? (
        <section className="aa26-table-card aa26-grid-card">
          <div className="aa26-grid-view">
            {attributes.map((attribute) => {
              const id = Number(attribute.id);
              const manageable = canManageRow(attribute);
              const isStoreOwned = String(attribute.scope || "global") === "store";
              const valueCount = Number(attribute.valueCount || 0) || (Array.isArray(attribute.values) ? attribute.values.length : 0);
              const typeStr = String(attribute.type || "dropdown").toLowerCase();
              const typeLabel =
                typeStr === "dropdown" ? t("attributes.Dropdown", "Dropdown")
                  : typeStr === "radio" ? t("attributes.Radio", "Radio")
                    : typeStr === "checkbox" ? t("attributes.Checkbox", "Checkbox")
                      : String(attribute.type || "Dropdown").replace(/^[a-z]/, (c) => c.toUpperCase());
              const isPublished = Boolean(attribute.published);
              const statusStr = isPublished ? "active" : "inactive";
              const statusLabel = isPublished ? t("attributes.Active", "Active") : t("attributes.Inactive", "Inactive");

              return (
                <article key={attribute.id} className={`aa26-grid-item ${selectedSet.has(id) ? "is-selected" : ""}`}>
                  <div className="aa26-grid-item__header">
                    <input
                      type="checkbox"
                      disabled={!manageable}
                      checked={selectedSet.has(id)}
                      onChange={() => onSelectOne(id)}
                      aria-label={`${t("attributes.Select attribute", "Select attribute")} ${attribute.name}`}
                    />
                    <div ref={openActionMenuId === id ? openMenuRef : null}>
                      <RowMoreMenu
                        attribute={attribute}
                        disabled={!manageable}
                        open={openActionMenuId === id}
                        onToggle={() =>
                          setOpenActionMenuId((current) => (current === id ? null : id))
                        }
                        onEdit={onEditAttribute}
                        onManageValues={onManageValues}
                        onTogglePublished={onTogglePublished}
                        onDelete={onDeleteAttribute}
                      />
                    </div>
                  </div>
                  <div className="aa26-grid-item__body">
                    <strong>{attribute.name}</strong>
                    {attribute.displayName && attribute.displayName !== attribute.name ? (
                      <span>{attribute.displayName}</span>
                    ) : null}
                    <div className="aa26-grid-item__badges">
                      <span className={`aa26-badge aa26-badge--${typeStr}`}>{typeLabel}</span>
                      <span className={`aa26-badge aa26-badge--${isStoreOwned ? "store" : "global"}`}>
                        {isStoreOwned
                          ? (attribute.storeName ? `${t("attributes.Store", "Store")}: ${attribute.storeName}` : t("attributes.Store", "Store"))
                          : t("attributes.Global", "Global")}
                      </span>
                      <span className={`aa26-status aa26-status--${statusStr}`}>{statusLabel}</span>
                    </div>
                  </div>
                  <div className="aa26-grid-item__footer">
                    <button
                      type="button"
                      className="aa26-values-pill"
                      onClick={() => onManageValues(attribute)}
                    >
                      <span>{valueCount} {t(valueCount === 1 ? "attributes.value" : "attributes.values", valueCount === 1 ? "value" : "values")}</span>
                    </button>
                    <PublishToggle
                      checked={Boolean(attribute.published)}
                      disabled={!manageable}
                      onChange={() => onTogglePublished(attribute)}
                    />
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      ) : (
        <div className="aa26-table-card">
          <div className="aa26-table-wrap">
            <table className="aa26-table">
              <colgroup>
                <col className="aa26-col-select" />
                <col className="aa26-col-attribute" />
                <col className="aa26-col-type" />
                <col className="aa26-col-scope" />
                <col className="aa26-col-values" />
                <col className="aa26-col-status" />
                <col className="aa26-col-published" />
                <col className="aa26-col-actions" />
              </colgroup>
              <thead>
                <tr>
                  <th>
                    <input
                      type="checkbox"
                      aria-label={t("attributes.Select all attributes", "Select all attributes")}
                      checked={allManageableSelected}
                      disabled={manageableAttributes.length === 0}
                      onChange={onSelectAll}
                    />
                  </th>
                  <th>{t("attributes.ATTRIBUTE", "ATTRIBUTE")}</th>
                  <th>{t("attributes.OPTION TYPE", "OPTION TYPE")}</th>
                  <th>{t("attributes.SCOPE", "SCOPE")}</th>
                  <th>{t("attributes.VALUES", "VALUES")}</th>
                  <th>{t("attributes.STATUS", "STATUS")}</th>
                  <th>{t("attributes.PUBLISHED", "PUBLISHED")}</th>
                  <th>{t("attributes.ACTIONS", "ACTIONS")}</th>
                </tr>
              </thead>
              <tbody>
                {attributes.map((attribute) => {
                  const id = Number(attribute.id);
                  const manageable = canManageRow(attribute);
                  const isStoreOwned = String(attribute.scope || "global") === "store";
                  const valueCount = Number(attribute.valueCount || 0) || (Array.isArray(attribute.values) ? attribute.values.length : 0);

                  const typeStr = String(attribute.type || "dropdown").toLowerCase();
                  const typeLabel =
                    typeStr === "dropdown" ? t("attributes.Dropdown", "Dropdown")
                      : typeStr === "radio" ? t("attributes.Radio", "Radio")
                        : typeStr === "checkbox" ? t("attributes.Checkbox", "Checkbox")
                          : String(attribute.type || "Dropdown").replace(/^[a-z]/, (c) => c.toUpperCase());

                  const isPublished = Boolean(attribute.published);
                  const statusStr = isPublished ? "active" : "inactive";
                  const statusLabel = isPublished ? t("attributes.Active", "Active") : t("attributes.Inactive", "Inactive");

                  return (
                    <tr key={attribute.id}>
                      <td>
                        <input
                          type="checkbox"
                          disabled={!manageable}
                          checked={selectedSet.has(id)}
                          onChange={() => onSelectOne(id)}
                          aria-label={`${t("attributes.Select attribute", "Select attribute")} ${attribute.name}`}
                        />
                      </td>
                      <td>
                        <div className="aa26-attribute-cell">
                          <div>
                            <strong>{attribute.name}</strong>
                            {attribute.displayName && attribute.displayName !== attribute.name ? (
                              <span className="text-xs text-slate-400 dark:text-slate-500">{attribute.displayName}</span>
                            ) : null}
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className={`aa26-badge aa26-badge--${typeStr}`}>
                          {typeLabel}
                        </span>
                      </td>
                      <td>
                        <span className={`aa26-badge aa26-badge--${isStoreOwned ? "store" : "global"}`}>
                          {isStoreOwned
                            ? (attribute.storeName ? `${t("attributes.Store", "Store")}: ${attribute.storeName}` : t("attributes.Store", "Store"))
                            : t("attributes.Global", "Global")}
                        </span>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="aa26-values-pill"
                          onClick={() => onManageValues(attribute)}
                          title={
                            Array.isArray(attribute.values) && attribute.values.length > 0
                              ? attribute.values.join(", ")
                              : undefined
                          }
                          style={{
                            display: "inline-flex",
                            flexWrap: "wrap",
                            alignItems: "center",
                            gap: "4px",
                            maxWidth: "100%",
                          }}
                        >
                          {Array.isArray(attribute.values) && attribute.values.length > 0 ? (
                            <>
                              {attribute.values.slice(0, 3).map((val) => (
                                <span
                                  key={val}
                                  style={{
                                    padding: "1px 6px",
                                    borderRadius: "6px",
                                    background: "rgba(3, 76, 133, 0.22)",
                                    fontSize: "11px",
                                    fontWeight: 600,
                                  }}
                                >
                                  {val}
                                </span>
                              ))}
                              {attribute.values.length > 3 ? (
                                <span style={{ fontSize: "11px", opacity: 0.85 }}>
                                  +{attribute.values.length - 3}
                                </span>
                              ) : null}
                            </>
                          ) : (
                            <span>
                              {valueCount}{" "}
                              {t(
                                valueCount === 1 ? "attributes.value" : "attributes.values",
                                valueCount === 1 ? "value" : "values"
                              )}
                            </span>
                          )}
                        </button>
                      </td>
                      <td>
                        <span className={`aa26-status aa26-status--${statusStr}`}>
                          {statusLabel}
                        </span>
                      </td>
                      <td>
                        <PublishToggle
                          checked={Boolean(attribute.published)}
                          disabled={!manageable}
                          onChange={() => onTogglePublished(attribute)}
                        />
                      </td>
                      <td className="aa26-cell-actions">
                        <div className="aa26-row-actions" ref={openActionMenuId === id ? openMenuRef : null}>
                          <IconButton
                            label={`${t("attributes.Manage values for", "Manage values for")} ${attribute.name}`}
                            onClick={() => onManageValues(attribute)}
                          >
                            <Eye size={15} />
                          </IconButton>
                          <IconButton
                            label={`${t("attributes.Edit", "Edit")} ${attribute.name}`}
                            disabled={!manageable}
                            onClick={() => onEditAttribute(attribute)}
                          >
                            <Pencil size={15} />
                          </IconButton>
                          <RowMoreMenu
                            attribute={attribute}
                            disabled={!manageable}
                            open={openActionMenuId === id}
                            onToggle={() =>
                              setOpenActionMenuId((current) => (current === id ? null : id))
                            }
                            onEdit={onEditAttribute}
                            onManageValues={onManageValues}
                            onTogglePublished={onTogglePublished}
                            onDelete={onDeleteAttribute}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {attributes.length > 0 ? (
        <div className="aa26-pagination">
          <p>
            {t("attributes.Showing start to end of total attributes", "Showing {{start}} to {{end}} of {{total}} attributes", {
              start: startIdx,
              end: endIdx,
              total: meta.total,
            })}
          </p>
          <div>
            <IconButton
              label={t("attributes.Previous page", "Previous page")}
              disabled={meta.page <= 1}
              onClick={() => onPageChange(meta.page - 1)}
            >
              <ChevronLeft size={18} />
            </IconButton>
            <span className="aa26-page-group">
              <button
                type="button"
                className="is-active"
                disabled
              >
                {meta.page}
              </button>
            </span>
            <IconButton
              label={t("attributes.Next page", "Next page")}
              disabled={meta.page >= (meta.totalPages || 1)}
              onClick={() => onPageChange(meta.page + 1)}
            >
              <ChevronRight size={18} />
            </IconButton>
          </div>
        </div>
      ) : null}
    </div>
  );
}
