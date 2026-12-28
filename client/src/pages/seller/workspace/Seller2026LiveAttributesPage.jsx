import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { toast } from "react-hot-toast";
import {
  CheckCircle2,
  ChevronDown,
  Circle,
  Download,
  Layers,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Tags,
  Trash2,
  Upload,
} from "lucide-react";
import {
  bulkSellerAttributes,
  deleteSellerAttribute,
  exportSellerAttributes,
  importSellerAttributes,
} from "../../../api/sellerAttributes.ts";
import {
  formatSeller2026AttributeDate,
  getSeller2026AttributeLabels,
} from "../../../api/seller2026/attributes.adapter.ts";
import { useSeller2026Attributes } from "../../../hooks/seller2026/useSeller2026Attributes.ts";
import { Seller2026Shell } from "../../../features/sellerWorkspace2026/components/Seller2026Shell.jsx";
import Seller2026AttributeDrawer from "../../../features/sellerWorkspace2026/components/Seller2026AttributeDrawer.jsx";
import { useSellerWorkspaceRoute } from "../../../utils/sellerWorkspaceRoute.js";
import { getSeller2026PagePermissions } from "./seller2026PagePermissions.js";
import "../../../features/sellerWorkspace2026/SellerWorkspace2026.css";

const readPageNumber = (value, fallback) => {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
};

const statusClass = (status) => (status === "published" || status === "active" ? "published" : "draft");

export default function Seller2026LiveAttributesPage({ initialCreateOpen = false }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const isCreateRoute = initialCreateOpen || location.pathname.endsWith("/attributes/new");
  const importInputRef = useRef(null);
  const bulkMenuRef = useRef(null);
  const { sellerContext, workspaceStoreId: storeId, workspaceRoutes, isId: outletIsId = false } = useSellerWorkspaceRoute();
  const { i18n } = useTranslation();
  const isId = Boolean(outletIsId || String(i18n.language || "").toLowerCase().startsWith("id"));
  const labels = useMemo(() => getSeller2026AttributeLabels(isId), [isId]);

  const { can } = getSeller2026PagePermissions(sellerContext);
  const canView = can("CATALOG_ATTRIBUTE_READ");
  const canCreate = can("CATALOG_ATTRIBUTE_CREATE");
  const canUpdate = can("CATALOG_ATTRIBUTE_UPDATE");
  const canManageStatus = can("CATALOG_ATTRIBUTE_STATUS_MANAGE");
  const canDelete = can("CATALOG_ATTRIBUTE_DELETE");
  const canManageValues = can("CATALOG_ATTRIBUTE_VALUE_UPDATE");

  const query = {
    search: searchParams.get("q") || "",
    type: searchParams.get("type") || "all",
    status: searchParams.get("status") || "all",
    usage: searchParams.get("usage") || "all",
    page: readPageNumber(searchParams.get("page"), 1),
    limit: readPageNumber(searchParams.get("limit"), 10),
  };

  const {
    attributes,
    summary,
    filters,
    selectedIds,
    setSelectedIds,
    pagination,
    isLoading,
    isError,
    refetch,
    createAttribute,
    updateAttribute,
    isCreating,
    isUpdating,
  } = useSeller2026Attributes(storeId, query, {
    enabled: canView,
    permissions: {
      canEdit: canUpdate,
      canManageValues,
      canPublish: canManageStatus,
      canUnpublish: canManageStatus,
      canArchive: canDelete,
    },
  });

  const [drawerOpen, setDrawerOpen] = useState(isCreateRoute);
  const [activeAttribute, setActiveAttribute] = useState(null);
  const [isImporting, setIsImporting] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [bulkMenuOpen, setBulkMenuOpen] = useState(false);
  const [isBulkLoading, setIsBulkLoading] = useState(false);

  useEffect(() => {
    if (isCreateRoute) {
      setActiveAttribute(null);
      setDrawerOpen(true);
    }
  }, [isCreateRoute]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (bulkMenuRef.current && !bulkMenuRef.current.contains(event.target)) {
        setBulkMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleCloseDrawer = () => {
    setDrawerOpen(false);
    setActiveAttribute(null);
    if (isCreateRoute) {
      navigate(workspaceRoutes.attributes(), { replace: true });
    }
  };

  const handleOpenCreate = () => {
    setActiveAttribute(null);
    if (workspaceRoutes?.attributeCreate) {
      navigate(workspaceRoutes.attributeCreate());
    } else {
      setDrawerOpen(true);
    }
  };

  const updateQuery = (key, value) => {
    const next = new URLSearchParams(searchParams);
    const paramKey = key === "search" ? "q" : key;
    const normalized = String(value || "").trim();
    if (!normalized || normalized === "all" || (paramKey === "page" && Number(normalized) <= 1)) {
      next.delete(paramKey);
    } else {
      next.set(paramKey, normalized);
    }
    if (paramKey !== "page") next.delete("page");
    setSearchParams(next);
  };

  const updateQueries = (patch) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(patch).forEach(([key, value]) => {
      const paramKey = key === "search" ? "q" : key;
      const normalized = String(value || "").trim();
      if (!normalized || normalized === "all" || (paramKey === "page" && Number(normalized) <= 1)) {
        next.delete(paramKey);
      } else {
        next.set(paramKey, normalized);
      }
    });
    if (!patch.page) next.delete("page");
    setSearchParams(next);
  };

  const saveAttribute = async (form) => {
    try {
      if (activeAttribute) {
        await updateAttribute({ attributeId: activeAttribute.id, payload: form });
        toast.success(isId ? "Atribut berhasil diperbarui" : "Attribute updated", { id: "seller2026-attribute-updated" });
      } else {
        await createAttribute(form);
        toast.success(isId ? "Atribut berhasil dibuat" : "Attribute created", { id: "seller2026-attribute-created" });
      }
      setDrawerOpen(false);
      setActiveAttribute(null);
      if (isCreateRoute) {
        navigate(workspaceRoutes.attributes(), { replace: true });
      }
    } catch (error) {
      const serverMsg = error?.response?.data?.message || error?.message;
      toast.error(
        serverMsg ||
          (activeAttribute
            ? isId
              ? "Gagal memperbarui atribut"
              : "Unable to update attribute"
            : isId
              ? "Gagal membuat atribut"
              : "Unable to create attribute")
      );
    }
  };

  const editableVisibleAttributes = useMemo(
    () => attributes.filter((attribute) => attribute.permissions.canEdit && !attribute.managedByAdmin),
    [attributes]
  );

  const toggleSelection = (attributeId) => {
    const target = attributes.find((attribute) => attribute.id === attributeId);
    if (!target || !target.permissions.canEdit || target.managedByAdmin) return;
    setSelectedIds((current) =>
      current.includes(attributeId)
        ? current.filter((id) => id !== attributeId)
        : [...current, attributeId]
    );
  };

  const toggleAllVisible = () => {
    const visibleEditableIds = editableVisibleAttributes.map((attribute) => attribute.id);
    if (visibleEditableIds.length === 0) return;
    const allSelected = visibleEditableIds.every((id) => selectedIds.includes(id));
    setSelectedIds(
      allSelected
        ? selectedIds.filter((id) => !visibleEditableIds.includes(id))
        : Array.from(new Set([...selectedIds, ...visibleEditableIds]))
    );
  };

  const handleBulkAction = async (action) => {
    if (!storeId || selectedIds.length === 0) return;
    if (action === "delete") {
      const confirmed = window.confirm(
        isId
          ? `Hapus / arsipkan ${selectedIds.length} atribut toko yang dipilih?`
          : `Delete / archive ${selectedIds.length} selected store attribute(s)?`
      );
      if (!confirmed) return;
    }
    setIsBulkLoading(true);
    try {
      await bulkSellerAttributes(storeId, action, selectedIds.map(Number));
      await refetch();
      setSelectedIds([]);
      setBulkMenuOpen(false);
      toast.success(
        action === "delete"
          ? isId ? "Atribut terpilih berhasil dihapus" : "Selected attributes deleted"
          : action === "publish"
            ? isId ? "Atribut terpilih berhasil dipublikasikan" : "Selected attributes published"
            : isId ? "Atribut terpilih dijadikan draf" : "Selected attributes set to draft"
      );
    } catch (error) {
      toast.error(
        error?.response?.data?.message ||
          (isId ? "Gagal memproses aksi massal" : "Failed to process bulk action")
      );
    } finally {
      setIsBulkLoading(false);
    }
  };

  const handleDeleteRow = async (attribute) => {
    if (!storeId || !attribute?.id || attribute.managedByAdmin) return;
    const confirmed = window.confirm(
      isId
        ? `Hapus atribut "${attribute.name}"? (Jika sudah dipakai produk, atribut akan diarsipkan otomatis)`
        : `Delete attribute "${attribute.name}"? (Used attributes will be archived automatically)`
    );
    if (!confirmed) return;
    try {
      const res = await deleteSellerAttribute(storeId, attribute.id);
      await refetch();
      setSelectedIds((prev) => prev.filter((id) => id !== attribute.id));
      toast.success(
        res?.archived
          ? isId
            ? "Atribut diarsipkan karena sedang digunakan produk"
            : "Attribute archived because it is in use"
          : isId
            ? "Atribut berhasil dihapus"
            : "Attribute deleted"
      );
    } catch (error) {
      toast.error(
        error?.response?.data?.message ||
          (isId ? "Gagal menghapus atribut" : "Failed to delete attribute")
      );
    }
  };

  const exportAttributes = async () => {
    if (!storeId) return;
    setIsExporting(true);
    try {
      const response = await exportSellerAttributes(storeId, { format: "csv" });
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "seller-attributes.csv";
      link.click();
      window.URL.revokeObjectURL(url);
      toast.success(isId ? "Atribut berhasil diekspor" : "Attributes exported");
    } catch (error) {
      toast.error(
        error?.message || (isId ? "Gagal mengekspor atribut" : "Unable to export attributes")
      );
    } finally {
      setIsExporting(false);
    }
  };

  const importAttributes = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !storeId) return;
    setIsImporting(true);
    try {
      const res = await importSellerAttributes(storeId, file);
      await refetch();
      toast.success(
        isId
          ? `Impor selesai (${res?.data?.created || 0} dibuat, ${res?.data?.updated || 0} diperbarui)`
          : `Import completed (${res?.data?.created || 0} created, ${res?.data?.updated || 0} updated)`
      );
    } catch (error) {
      toast.error(
        error?.response?.data?.message ||
          (isId
            ? "Gagal mengimpor atribut. Pastikan format CSV atau JSON valid."
            : "Unable to import attributes. Ensure valid CSV or JSON format.")
      );
    } finally {
      setIsImporting(false);
    }
  };

  if (!canView) {
    return (
      <Seller2026Shell section="taxonomy" mode="embedded" storeContext={sellerContext}>
        <div className="seller2026-state seller2026-state--danger">
          <h1>{isId ? "Akses Ditolak" : "Access Denied"}</h1>
          <p>{isId ? "Membutuhkan izin untuk melihat atribut." : "Requires permission to view attributes."}</p>
        </div>
      </Seller2026Shell>
    );
  }

  const isTotalActive = filters.status === "all" && filters.usage === "all";
  const isPublishedActive = filters.status === "published";
  const isUnusedActive = filters.usage === "unused";
  const isWithValuesActive = filters.usage === "with_values";
  const hasActiveFilters = Boolean(
    filters.search ||
    filters.type !== "all" ||
    filters.status !== "all" ||
    filters.usage !== "all"
  );

  const bulkButtonLabel = selectedIds.length > 0
    ? (isId ? `Aksi Massal (${selectedIds.length})` : `Bulk Actions (${selectedIds.length})`)
    : (isId ? "Aksi Massal" : "Bulk Actions");

  if (drawerOpen) {
    return (
      <Seller2026Shell section="taxonomy" mode="embedded" storeContext={sellerContext} activeNavOverride="attributes">
        <Seller2026AttributeDrawer
          isOpen={true}
          layoutMode="page"
          onClose={handleCloseDrawer}
          attribute={activeAttribute}
          onSave={saveAttribute}
          isSaving={isCreating || isUpdating}
          isId={isId}
        />
      </Seller2026Shell>
    );
  }

  return (
    <Seller2026Shell section="taxonomy" mode="embedded" storeContext={sellerContext} activeNavOverride="attributes">
      <section className="seller2026-attributes" data-seller2026-live-attributes="true">
        <header className="seller2026-attributes-header">
          <div className="seller2026-header-titles">
            <h1>{isId ? "Atribut Produk" : "Product Attributes"}</h1>
            <p>{isId ? "Kelola opsi varian (ukuran, warna, bahan) untuk produk katalog toko Anda." : "Manage variant options (size, color, material) for your catalog products."}</p>
          </div>
          <div className="seller2026-header-actions">
            <button className="seller2026-btn-outline" type="button" onClick={exportAttributes} disabled={isExporting}>
              <Download size={16} /> {isId ? "Ekspor" : "Export"}
            </button>
            {canCreate ? (
              <>
                <button className="seller2026-btn-outline" type="button" onClick={() => importInputRef.current?.click()} disabled={isImporting}>
                  <Upload size={16} /> {isId ? "Impor" : "Import"}
                </button>
                <input ref={importInputRef} type="file" accept=".json,.csv" hidden onChange={importAttributes} />
              </>
            ) : null}

            {/* Bulk Action Popover Menu */}
            <div className="seller2026-bulk-wrap" ref={bulkMenuRef}>
              <button
                className={`seller2026-btn-outline seller2026-btn-bulk ${selectedIds.length > 0 ? "has-selection" : ""}`}
                type="button"
                disabled={selectedIds.length === 0 || isBulkLoading}
                onClick={() => setBulkMenuOpen((prev) => !prev)}
                title={selectedIds.length === 0 ? (isId ? "Pilih atribut di tabel terlebih dahulu" : "Select attributes first") : undefined}
              >
                <Layers size={16} /> {bulkButtonLabel} <ChevronDown size={14} className={bulkMenuOpen ? "is-rotated" : ""} />
              </button>
              {bulkMenuOpen && selectedIds.length > 0 && (
                <div className="seller2026-bulk-dropdown" role="menu">
                  {canManageStatus && (
                    <button type="button" onClick={() => handleBulkAction("publish")} disabled={isBulkLoading}>
                      <CheckCircle2 size={15} color="#10b981" /> {isId ? "Publikasikan Terpilih" : "Publish Selected"}
                    </button>
                  )}
                  {canManageStatus && (
                    <button type="button" onClick={() => handleBulkAction("unpublish")} disabled={isBulkLoading}>
                      <Circle size={15} color="#f59e0b" /> {isId ? "Jadikan Draf" : "Set as Draft"}
                    </button>
                  )}
                  {canDelete && (
                    <button type="button" className="seller2026-bulk-danger" onClick={() => handleBulkAction("delete")} disabled={isBulkLoading}>
                      <Trash2 size={15} /> {isId ? "Hapus Terpilih" : "Delete Selected"}
                    </button>
                  )}
                </div>
              )}
            </div>

            {canCreate ? (
              <button className="seller2026-btn-primary" type="button" onClick={handleOpenCreate}>
                <Plus size={16} /> {isId ? "Tambah Atribut" : "Add Attribute"}
              </button>
            ) : null}
          </div>
        </header>

        {/* Interactive Quick-Filter KPI Cards */}
        <div className="seller2026-attributes-summary">
          <article
            className={`seller2026-kpi-card is-clickable ${isTotalActive ? "is-active" : ""}`}
            role="button"
            tabIndex={0}
            onClick={() => updateQueries({ status: "all", usage: "all" })}
            title={isId ? "Klik untuk melihat semua atribut" : "Click to view all attributes"}
          >
            <div>
              <p className="seller2026-kpi-label">{isId ? "Total Atribut" : "Total Attributes"}</p>
              <p className="seller2026-kpi-value">{summary.total}</p>
            </div>
            <span className="seller2026-kpi-icon icon-gray"><Tags size={24} /></span>
          </article>

          <article
            className={`seller2026-kpi-card is-clickable ${isPublishedActive ? "is-active" : ""}`}
            role="button"
            tabIndex={0}
            onClick={() => updateQueries({ status: isPublishedActive ? "all" : "published" })}
            title={isId ? "Klik untuk menyaring atribut yang dipublikasikan" : "Click to filter published attributes"}
          >
            <div>
              <p className="seller2026-kpi-label">{isId ? "Dipublikasikan" : "Published"}</p>
              <p className="seller2026-kpi-value">{summary.published}</p>
            </div>
            <span className="seller2026-kpi-icon icon-green"><CheckCircle2 size={24} /></span>
          </article>

          <article
            className={`seller2026-kpi-card is-clickable ${isUnusedActive ? "is-active" : ""}`}
            role="button"
            tabIndex={0}
            onClick={() => updateQueries({ usage: isUnusedActive ? "all" : "unused" })}
            title={isId ? "Klik untuk menyaring atribut yang belum digunakan pada produk" : "Click to filter unused attributes"}
          >
            <div>
              <p className="seller2026-kpi-label">{isId ? "Belum Digunakan" : "Unused"}</p>
              <p className="seller2026-kpi-value">{summary.unused}</p>
            </div>
            <span className="seller2026-kpi-icon icon-amber"><Circle size={24} /></span>
          </article>

          <article
            className={`seller2026-kpi-card is-clickable ${isWithValuesActive ? "is-active" : ""}`}
            role="button"
            tabIndex={0}
            onClick={() => updateQueries({ usage: isWithValuesActive ? "all" : "with_values" })}
            title={isId ? "Klik untuk menyaring atribut yang memiliki nilai varian" : "Click to filter attributes with values"}
          >
            <div>
              <p className="seller2026-kpi-label">{isId ? "Memiliki Nilai" : "With Values"}</p>
              <p className="seller2026-kpi-value">{summary.withValues}</p>
            </div>
            <span className="seller2026-kpi-icon icon-blue"><Layers size={24} /></span>
          </article>
        </div>

        {/* Clean Reactive Toolbar */}
        <div className="seller2026-attributes-toolbar">
          <label className="seller2026-search-wrapper">
            <Search className="seller2026-search-icon" size={16} />
            <input
              aria-label={isId ? "Cari atribut" : "Search attributes"}
              className="seller2026-search-input"
              placeholder={isId ? "Cari nama atau tipe atribut..." : "Search attribute name or type..."}
              value={filters.search}
              onChange={(event) => updateQuery("search", event.target.value)}
            />
          </label>
          <div className="seller2026-filters-right">
            <select
              className="seller2026-select-outline"
              aria-label={isId ? "Tipe Opsi" : "Option Type"}
              value={filters.type}
              onChange={(event) => updateQuery("type", event.target.value)}
            >
              <option value="all">{isId ? "Semua Tipe" : "All Types"}</option>
              <option value="dropdown">Dropdown</option>
              <option value="radio">Radio Button</option>
              <option value="checkbox">{isId ? "Kotak Centang" : "Checkbox"}</option>
            </select>
            <select
              className="seller2026-select-outline"
              aria-label={isId ? "Status" : "Status"}
              value={filters.status}
              onChange={(event) => updateQuery("status", event.target.value)}
            >
              <option value="all">{isId ? "Semua Status" : "All Statuses"}</option>
              <option value="published">{isId ? "Dipublikasikan" : "Published"}</option>
              <option value="draft">{isId ? "Draf" : "Draft"}</option>
              <option value="active">{isId ? "Aktif" : "Active"}</option>
              <option value="inactive">{isId ? "Nonaktif" : "Inactive"}</option>
            </select>
            <select
              className="seller2026-select-outline"
              aria-label={isId ? "Penggunaan" : "Usage"}
              value={filters.usage}
              onChange={(event) => updateQuery("usage", event.target.value)}
            >
              <option value="all">{isId ? "Semua Penggunaan" : "All Usage"}</option>
              <option value="in_use">{isId ? "Digunakan" : "In Use"}</option>
              <option value="unused">{isId ? "Belum Digunakan" : "Unused"}</option>
              <option value="with_values">{isId ? "Memiliki Nilai" : "With Values"}</option>
              <option value="no_values">{isId ? "Tanpa Nilai" : "No Values"}</option>
            </select>
            {hasActiveFilters && (
              <button
                className="seller2026-btn-cancel seller2026-btn-reset-filters"
                type="button"
                onClick={() => setSearchParams(new URLSearchParams())}
                title={isId ? "Reset semua filter" : "Reset all filters"}
              >
                <RotateCcw size={14} /> {isId ? "Atur Ulang" : "Reset"}
              </button>
            )}
          </div>
        </div>

        {/* Structured Table */}
        <div className="seller2026-attributes-table-container">
          <table className="seller2026-table seller2026-attributes-table">
            <thead>
              <tr>
                <th style={{ width: "44px" }}>
                  <input
                    aria-label={isId ? "Pilih semua atribut toko" : "Select visible store attributes"}
                    type="checkbox"
                    disabled={editableVisibleAttributes.length === 0}
                    checked={
                      editableVisibleAttributes.length > 0 &&
                      editableVisibleAttributes.every((attribute) => selectedIds.includes(attribute.id))
                    }
                    onChange={toggleAllVisible}
                  />
                </th>
                <th style={{ width: "24%" }}>{isId ? "Nama Atribut" : "Attribute Name"}</th>
                <th style={{ width: "13%" }}>{isId ? "Tipe Opsi" : "Option Type"}</th>
                <th style={{ width: "25%" }}>{isId ? "Nilai Varian" : "Variant Values"}</th>
                <th style={{ width: "13%" }}>{isId ? "Penggunaan" : "Usage"}</th>
                <th style={{ width: "11%" }}>{isId ? "Status" : "Status"}</th>
                <th style={{ width: "10%" }}>{isId ? "Diperbarui" : "Updated"}</th>
                <th style={{ width: "90px" }}>{isId ? "Aksi" : "Actions"}</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr><td colSpan={8} className="seller2026-table-loading">{isId ? "Memuat data atribut..." : "Loading attributes..."}</td></tr>
              ) : isError ? (
                <tr><td colSpan={8} className="seller2026-table-error">{isId ? "Gagal memuat atribut" : "Unable to load attributes"}</td></tr>
              ) : attributes.length === 0 ? (
                <tr>
                  <td colSpan={8} className="seller2026-table-empty">
                    <h2>{isId ? "Belum ada atribut" : "No attributes yet"}</h2>
                    <p>{isId ? "Mulai dengan membuat atribut baru untuk varian produk Anda." : "Start by creating a new attribute for your product variants."}</p>
                    {canCreate ? <button className="seller2026-btn-primary" type="button" onClick={handleOpenCreate}>{isId ? "Tambah Atribut" : "Add Attribute"}</button> : null}
                  </td>
                </tr>
              ) : (
                attributes.map((attribute) => {
                  const formattedDate = formatSeller2026AttributeDate(
                    attribute.rawUpdatedAt || attribute.updatedAt,
                    isId
                  );
                  const optionTypeLabel = labels.optionType[attribute.optionType] || attribute.optionType;
                  const usageLabel = labels.usage[attribute.usageStatus] || attribute.usageStatus;
                  const statusLabel = labels.status[attribute.status] || attribute.status;

                  return (
                    <tr key={attribute.id} className="seller2026-table-row">
                      <td data-label={isId ? "Pilih" : "Select"}>
                        <input
                          aria-label={`Select ${attribute.name}`}
                          type="checkbox"
                          disabled={!attribute.permissions.canEdit || attribute.managedByAdmin}
                          title={
                            attribute.managedByAdmin
                              ? isId
                                ? "Atribut Global dikelola oleh Admin (hanya baca)"
                                : "Global attribute managed by Admin (read-only)"
                              : undefined
                          }
                          checked={selectedIds.includes(attribute.id)}
                          onChange={() => toggleSelection(attribute.id)}
                        />
                      </td>
                      <td data-label={isId ? "Nama" : "Name"} className="seller2026-attr-name-cell">
                        <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                          <strong
                            className={attribute.permissions.canEdit ? "is-clickable" : ""}
                            title={attribute.permissions.canEdit ? (isId ? "Klik untuk mengedit atribut" : "Click to edit attribute") : undefined}
                            onClick={attribute.permissions.canEdit ? () => { setActiveAttribute(attribute); setDrawerOpen(true); } : undefined}
                          >
                            {attribute.name}
                          </strong>
                          <span
                            style={{
                              fontSize: "10px",
                              fontWeight: 700,
                              padding: "1px 6px",
                              borderRadius: "999px",
                              background: attribute.managedByAdmin
                                ? "rgba(56, 189, 248, 0.14)"
                                : "rgba(254, 111, 5, 0.16)",
                              color: attribute.managedByAdmin ? "#38bdf8" : "#fe6f05",
                              border: attribute.managedByAdmin
                                ? "1px solid rgba(56, 189, 248, 0.25)"
                                : "1px solid rgba(254, 111, 5, 0.3)",
                            }}
                          >
                            {attribute.managedByAdmin
                              ? isId
                                ? "Global (Admin)"
                                : "Global (Admin)"
                              : isId
                                ? "Toko"
                                : "Store"}
                          </span>
                        </div>
                        {attribute.displayName && (
                          <span className="seller2026-attr-display-sub">
                            {isId ? "Tampilan:" : "Display:"} <em>{attribute.displayName}</em>
                          </span>
                        )}
                      </td>
                      <td data-label={isId ? "Tipe Opsi" : "Option Type"}>
                        <span className="seller2026-pill-type">{optionTypeLabel}</span>
                      </td>
                      <td data-label={isId ? "Nilai Varian" : "Variant Values"}>
                        {attribute.values && attribute.values.length > 0 ? (
                          <div className="seller2026-table-chips-wrap">
                            {attribute.values.slice(0, 3).map((val, idx) => (
                              <span key={idx} className="seller2026-table-chip" title={val}>
                                {val}
                              </span>
                            ))}
                            {attribute.values.length > 3 && (
                              <span
                                className="seller2026-table-chip-more"
                                title={attribute.values.slice(3).join(", ")}
                              >
                                +{attribute.values.length - 3}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="seller2026-table-chip-empty">
                            {isId ? "Belum ada nilai" : "No values"}
                          </span>
                        )}
                      </td>
                      <td data-label={isId ? "Penggunaan" : "Usage"}>
                        <span className={`seller2026-pill-usage ${attribute.usageStatus === "in_use" ? "in-use" : "unused"}`}>
                          {attribute.usageCount > 0
                            ? `${attribute.usageCount} ${isId ? "Produk" : "Products"}`
                            : usageLabel}
                        </span>
                      </td>
                      <td data-label={isId ? "Status" : "Status"}>
                        <span className={`seller2026-pill-status ${statusClass(attribute.status)}`}>
                          <span className="seller2026-status-dot" />
                          {statusLabel}
                        </span>
                      </td>
                      <td data-label={isId ? "Diperbarui" : "Updated"} className="seller2026-muted">{formattedDate}</td>
                      <td data-label={isId ? "Aksi" : "Actions"}>
                        <div className="seller2026-row-actions">
                          <button
                            className="seller2026-btn-action"
                            type="button"
                            aria-label={isId ? "Edit Atribut" : "Edit Attribute"}
                            title={
                              attribute.managedByAdmin
                                ? isId
                                  ? "Atribut Global dikelola oleh Admin"
                                  : "Global attribute is managed by Admin"
                                : isId
                                  ? "Edit Rincian Atribut"
                                  : "Edit Attribute"
                            }
                            onClick={() => { setActiveAttribute(attribute); setDrawerOpen(true); }}
                            disabled={!attribute.permissions.canEdit}
                          >
                            <Pencil size={15} />
                          </button>
                          <Link
                            className="seller2026-btn-action seller2026-btn-action--values"
                            aria-label={isId ? "Kelola Nilai Varian" : "Manage Variant Values"}
                            title={isId ? "Kelola Nilai Varian Atribut" : "Manage Variant Values"}
                            to={workspaceRoutes.attributeValues(attribute.id)}
                          >
                            <SlidersHorizontal size={15} />
                          </Link>
                          {canDelete && !attribute.managedByAdmin ? (
                            <button
                              className="seller2026-btn-action"
                              type="button"
                              aria-label={isId ? "Hapus Atribut" : "Delete Attribute"}
                              title={isId ? "Hapus / Arsipkan Atribut Toko" : "Delete / Archive Store Attribute"}
                              style={{ color: "#f87171" }}
                              onClick={() => handleDeleteRow(attribute)}
                            >
                              <Trash2 size={15} />
                            </button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <footer className="seller2026-pagination">
          <p className="seller2026-muted">
            {isId
              ? `Menampilkan ${pagination.start} hingga ${pagination.end} dari ${pagination.total} atribut`
              : `Showing ${pagination.start} to ${pagination.end} of ${pagination.total} attributes`}
          </p>
          <div className="seller2026-pagination-controls">
            <span>{isId ? "Baris per halaman" : "Rows per page"}</span>
            <select className="seller2026-select-outline" value={pagination.limit} onChange={(event) => updateQuery("limit", event.target.value)}>
              <option value="10">10</option>
              <option value="20">20</option>
              <option value="50">50</option>
            </select>
            <button type="button" disabled={pagination.page <= 1} onClick={() => updateQuery("page", pagination.page - 1)} title={isId ? "Sebelumnya" : "Previous"}>{"<"}</button>
            {(() => {
              const total = Math.max(1, pagination.totalPages);
              const startPage = Math.max(1, Math.min(pagination.page - 2, total - 4));
              const endPage = Math.min(total, startPage + 4);
              const pages = [];
              for (let p = startPage; p <= endPage; p += 1) pages.push(p);
              return pages.map((page) => (
                <button
                  key={page}
                  type="button"
                  className={pagination.page === page ? "active" : ""}
                  onClick={() => updateQuery("page", page)}
                >
                  {page}
                </button>
              ));
            })()}
            <button type="button" disabled={pagination.page >= pagination.totalPages} onClick={() => updateQuery("page", pagination.page + 1)} title={isId ? "Berikutnya" : "Next"}>{">"}</button>
          </div>
        </footer>
      </section>
    </Seller2026Shell>
  );
}
