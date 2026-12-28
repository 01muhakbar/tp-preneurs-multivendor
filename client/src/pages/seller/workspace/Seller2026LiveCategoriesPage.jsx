import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Check,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  FolderTree,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { useSellerShowcases } from "../../../hooks/seller2026/useSellerShowcases.ts";
import { resolveProductImageUrl } from "../../../utils/productImage.js";
import { formatCurrency } from "../../../utils/format.js";
import { useSellerWorkspaceRoute } from "../../../utils/sellerWorkspaceRoute.js";
import { getSeller2026PagePermissions } from "./seller2026PagePermissions.js";
import "./Seller2026LiveCategoriesPage.css";

const resolveEffectiveProductPrice = (product) => {
  const effective = Number(product?.pricing?.effectivePrice);
  if (Number.isFinite(effective) && effective > 0) return effective;
  const price = Number(product?.pricing?.price ?? product?.price ?? 0);
  const sale = Number(product?.pricing?.salePrice ?? product?.salePrice ?? 0);
  if (Number.isFinite(sale) && sale > 0 && (price <= 0 || sale < price)) return sale;
  return Number.isFinite(price) ? price : 0;
};

const isProductLiveOnStorefront = (product) => {
  const status = String(product?.status || "").toLowerCase();
  const published = Boolean(product?.published ?? product?.isPublished);
  const visState = String(
    product?.visibility?.stateCode ?? product?.storefrontVisibilityState ?? ""
  ).toLowerCase();
  if (visState) return visState === "storefront_visible";
  return status === "active" && published;
};

function ShowcaseModal({
  open,
  mode,
  form,
  storeProducts = [],
  onChange,
  onClose,
  onSubmit,
  isSubmitting,
  isId = true,
}) {
  const [productSearch, setProductSearch] = useState("");

  useEffect(() => {
    if (!open) {
      setProductSearch("");
      return undefined;
    }
    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !isSubmitting) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, isSubmitting, onClose]);

  if (!open) return null;
  const isEdit = mode === "edit";
  const title = isEdit
    ? isId
      ? "Edit Etalase Toko"
      : "Edit Store Showcase"
    : isId
      ? "Tambah Etalase Baru"
      : "Add New Showcase";
  const subtitle = isEdit
    ? isId
      ? "Perbarui nama, deskripsi, dan produk yang tergabung di etalase ini."
      : "Update showcase details and assigned products."
    : isId
      ? "Buat koleksi produk khusus yang tampil sebagai tab di halaman toko Anda."
      : "Create a curated collection tab for your public storefront.";
  const actionLabel = isEdit
    ? isId
      ? "Simpan Perubahan"
      : "Save Changes"
    : isId
      ? "Simpan Etalase"
      : "Save Showcase";

  const selectedIds = new Set((form.productIds || []).map((id) => Number(id)));

  const toggleProduct = (productId) => {
    const next = new Set(selectedIds);
    if (next.has(productId)) {
      next.delete(productId);
    } else {
      next.add(productId);
    }
    onChange({ productIds: Array.from(next) });
  };

  const filteredStoreProducts = storeProducts.filter((p) => {
    if (!productSearch.trim()) return true;
    const needle = productSearch.toLowerCase().trim();
    const name = String(p.name || p.title || "").toLowerCase();
    const sku = String(p.sku || "").toLowerCase();
    return name.includes(needle) || sku.includes(needle);
  });

  const selectAllProducts = () => {
    const next = new Set(selectedIds);
    filteredStoreProducts.forEach((p) => next.add(Number(p.id)));
    onChange({ productIds: Array.from(next) });
  };

  const clearAllProducts = () => {
    onChange({ productIds: [] });
  };

  const selectedUnpublishedCount = storeProducts.filter(
    (p) => selectedIds.has(Number(p.id)) && !isProductLiveOnStorefront(p)
  ).length;

  return (
    <div
      className="seller2026-showcase-modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="showcase-modal-title"
      onClick={() => !isSubmitting && onClose()}
    >
      <div
        className="seller2026-showcase-modal-panel"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="seller2026-modal-header">
          <div className="seller2026-modal-header-info">
            <h2 id="showcase-modal-title" className="seller2026-modal-title">
              {title}
            </h2>
            <p className="seller2026-modal-subtitle">{subtitle}</p>
          </div>
          <button
            type="button"
            className="seller2026-modal-btn-close"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label={isId ? "Tutup" : "Close"}
          >
            <X size={18} />
          </button>
        </header>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSubmit();
          }}
          style={{ display: "flex", flexDirection: "column", minHeight: 0 }}
        >
          <div className="seller2026-modal-body">
            {/* Showcase Name */}
            <div className="seller2026-form-group">
              <label htmlFor="showcase-name-input" className="seller2026-form-label" style={{ display: "flex", justifyContent: "space-between" }}>
                <span>{isId ? "Nama Etalase *" : "Showcase Name *"}</span>
                <span style={{ fontSize: "0.72rem", opacity: 0.65 }}>
                  {(form.name || "").length}/120
                </span>
              </label>
              <input
                id="showcase-name-input"
                type="text"
                required
                maxLength={120}
                className="seller2026-form-input"
                placeholder={
                  isId
                    ? "Contoh: Best Seller, Cemilan Renyah, Paket Hemat"
                    : "e.g. Best Sellers, Crispy Snacks"
                }
                value={form.name || ""}
                onChange={(e) => onChange({ name: e.target.value })}
                autoFocus
              />
            </div>

            {/* Showcase Description */}
            <div className="seller2026-form-group">
              <label htmlFor="showcase-desc-input" className="seller2026-form-label" style={{ display: "flex", justifyContent: "space-between" }}>
                <span>{isId ? "Deskripsi Singkat (Opsional)" : "Description (Optional)"}</span>
                <span style={{ fontSize: "0.72rem", opacity: 0.65 }}>
                  {(form.description || "").length}/255
                </span>
              </label>
              <input
                id="showcase-desc-input"
                type="text"
                maxLength={255}
                className="seller2026-form-input"
                placeholder={
                  isId
                    ? "Jelaskan keunggulan koleksi produk ini..."
                    : "Brief description of this collection..."
                }
                value={form.description || ""}
                onChange={(e) => onChange({ description: e.target.value })}
              />
            </div>

            {/* Product Picker Checklist */}
            <div className="seller2026-form-group seller2026-product-picker-group">
              <div className="seller2026-product-picker-header">
                <span className="seller2026-form-label">
                  {isId ? "Pilih Produk" : "Select Products"}
                  <span style={{ marginLeft: "6px", color: "var(--ssc-accent)", fontWeight: 700 }}>
                    ({selectedIds.size} {isId ? "terpilih" : "selected"})
                  </span>
                </span>
                <div className="seller2026-product-picker-actions">
                  <button
                    type="button"
                    className="seller2026-btn-link-action"
                    onClick={selectAllProducts}
                    disabled={filteredStoreProducts.length === 0}
                  >
                    {isId ? "Pilih Semua" : "Select All"}
                  </button>
                  <span style={{ color: "var(--ssc-text-muted)", fontSize: "0.75rem" }}>•</span>
                  <button
                    type="button"
                    className="seller2026-btn-link-action"
                    onClick={clearAllProducts}
                    disabled={selectedIds.size === 0}
                    style={{ color: "var(--ssc-text-muted)" }}
                  >
                    {isId ? "Kosongkan" : "Clear"}
                  </button>
                </div>
              </div>

              {storeProducts.length > 2 && (
                <div style={{ position: "relative", marginBottom: "6px" }}>
                  <Search
                    size={14}
                    style={{
                      position: "absolute",
                      left: "10px",
                      top: "50%",
                      transform: "translateY(-50%)",
                      color: "var(--ssc-text-muted)",
                    }}
                  />
                  <input
                    type="text"
                    className="seller2026-form-input"
                    style={{ padding: "6px 30px 6px 30px", fontSize: "0.8rem" }}
                    placeholder={isId ? "Cari nama atau SKU produk..." : "Search product name or SKU..."}
                    value={productSearch}
                    onChange={(e) => setProductSearch(e.target.value)}
                  />
                  {productSearch ? (
                    <button
                      type="button"
                      onClick={() => setProductSearch("")}
                      aria-label={isId ? "Hapus pencarian produk" : "Clear product search"}
                      style={{
                        position: "absolute",
                        right: "8px",
                        top: "50%",
                        transform: "translateY(-50%)",
                        background: "none",
                        border: "none",
                        color: "var(--ssc-text-muted)",
                        cursor: "pointer",
                        display: "inline-flex",
                      }}
                    >
                      <X size={13} />
                    </button>
                  ) : null}
                </div>
              )}

              <div className="seller2026-product-picker-list">
                {filteredStoreProducts.length === 0 ? (
                  <div
                    style={{
                      padding: "1.25rem",
                      textAlign: "center",
                      color: "var(--ssc-text-muted)",
                      fontSize: "0.825rem",
                    }}
                  >
                    {storeProducts.length === 0
                      ? isId
                        ? "Toko belum memiliki produk."
                        : "No products in your store yet."
                      : isId
                        ? "Tidak ada produk yang cocok."
                        : "No matching products found."}
                  </div>
                ) : (
                  filteredStoreProducts.map((product) => {
                    const pId = Number(product.id);
                    const isChecked = selectedIds.has(pId);
                    const imageUrl = resolveProductImageUrl(product);
                    const effectivePrice = resolveEffectiveProductPrice(product);
                    const isLive = isProductLiveOnStorefront(product);

                    return (
                      <div
                        key={pId}
                        className={`seller2026-product-item-row ${isChecked ? "is-selected" : ""}`}
                        onClick={() => toggleProduct(pId)}
                        role="checkbox"
                        aria-checked={isChecked}
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === " " || e.key === "Enter") {
                            e.preventDefault();
                            toggleProduct(pId);
                          }
                        }}
                      >
                        <input
                          type="checkbox"
                          className="seller2026-checkbox-custom"
                          checked={isChecked}
                          onChange={() => {}}
                          tabIndex={-1}
                        />
                        {imageUrl ? (
                          <img src={imageUrl} alt="" className="seller2026-product-thumb" />
                        ) : (
                          <div className="seller2026-product-thumb">
                            <Package size={18} color="var(--ssc-text-muted)" />
                          </div>
                        )}
                        <div className="seller2026-product-info">
                          <span
                            className="seller2026-product-name"
                            title={product.name || product.title}
                            style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}
                          >
                            <span>{product.name || product.title}</span>
                            <span
                              style={{
                                fontSize: "0.68rem",
                                fontWeight: 700,
                                padding: "1px 6px",
                                borderRadius: "999px",
                                background: isLive
                                  ? "rgba(34, 197, 94, 0.16)"
                                  : "rgba(245, 158, 11, 0.16)",
                                color: isLive ? "#4ade80" : "#fbbf24",
                              }}
                            >
                              {isLive
                                ? isId
                                  ? "Tayang"
                                  : "Live"
                                : isId
                                  ? "Belum Tayang"
                                  : "Not Live"}
                            </span>
                          </span>
                          <span className="seller2026-product-sub">
                            <strong className="seller2026-product-price">
                              {formatCurrency(effectivePrice)}
                            </strong>
                            {product.stock != null && (
                              <span className="seller2026-product-stock">
                                · {isId ? "Stok" : "Stock"}: {product.stock}
                              </span>
                            )}
                          </span>
                        </div>
                        {isChecked && (
                          <span className="seller2026-product-selected-check" aria-hidden="true">
                            <Check size={16} />
                          </span>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              {selectedUnpublishedCount > 0 ? (
                <p
                  style={{
                    margin: "6px 0 0",
                    fontSize: "0.75rem",
                    color: "#fbbf24",
                    display: "flex",
                    alignItems: "center",
                    gap: "6px",
                  }}
                >
                  <AlertTriangle size={13} style={{ flexShrink: 0 }} />
                  <span>
                    {isId
                      ? `${selectedUnpublishedCount} produk terpilih berstatus belum tayang — hanya produk Aktif & Tayang yang muncul ke pembeli di halaman toko.`
                      : `${selectedUnpublishedCount} selected product(s) are not live yet — only Active & Published products are visible to buyers on your storefront.`}
                  </span>
                </p>
              ) : null}
            </div>

            {/* Visibility Switch Card */}
            <div
              className="seller2026-visibility-card"
              onClick={() => onChange({ isActive: form.isActive === false ? true : false })}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === " " || e.key === "Enter") {
                  e.preventDefault();
                  onChange({ isActive: form.isActive === false ? true : false });
                }
              }}
            >
              <div className="seller2026-visibility-card-left">
                <div className="seller2026-visibility-card-icon">
                  {form.isActive !== false ? <Eye size={20} /> : <EyeOff size={20} />}
                </div>
                <div>
                  <div className="seller2026-visibility-card-title">
                    {isId ? "Tampilkan Etalase di Halaman Toko" : "Display Showcase on Storefront"}
                  </div>
                  <div className="seller2026-visibility-card-desc">
                    {form.isActive !== false
                      ? isId
                        ? "Etalase dapat dilihat oleh pengunjung toko Anda."
                        : "Showcase is visible to storefront visitors."
                      : isId
                        ? "Etalase disembunyikan sementara dari pembeli."
                        : "Showcase is temporarily hidden from buyers."}
                  </div>
                </div>
              </div>
              <input
                type="checkbox"
                className="seller2026-checkbox-custom"
                checked={form.isActive !== false}
                onChange={() => {}}
                tabIndex={-1}
              />
            </div>
          </div>

          <footer className="seller2026-modal-footer">
            <button
              type="button"
              className="seller2026-btn-modal-cancel"
              onClick={onClose}
              disabled={isSubmitting}
            >
              {isId ? "Batal" : "Cancel"}
            </button>
            <button
              type="submit"
              className="seller2026-btn-cta-orange"
              disabled={isSubmitting || !form.name?.trim()}
            >
              {isSubmitting ? (isId ? "Menyimpan..." : "Saving...") : actionLabel}
            </button>
          </footer>
        </form>
      </div>
    </div>
  );
}

function DeleteShowcaseModal({ target, isDeleting, onCancel, onConfirm, isId }) {
  useEffect(() => {
    if (!target) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !isDeleting) onCancel();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [target, isDeleting, onCancel]);

  if (!target) return null;

  return (
    <div
      className="seller2026-showcase-modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-showcase-title"
      onClick={() => !isDeleting && onCancel()}
    >
      <div
        className="seller2026-showcase-modal-panel"
        style={{ maxWidth: "440px" }}
        onClick={(event) => event.stopPropagation()}
      >
        <header className="seller2026-modal-header">
          <div className="seller2026-modal-header-info">
            <h2 id="delete-showcase-title" className="seller2026-modal-title">
              {isId ? "Hapus Etalase Toko?" : "Delete Store Showcase?"}
            </h2>
            <p className="seller2026-modal-subtitle">
              {isId
                ? `Etalase "${target.name}" akan dihapus permanen. Produk di dalamnya tetap aman di katalog Anda.`
                : `Showcase "${target.name}" will be permanently removed. Your products will remain safe in your catalog.`}
            </p>
          </div>
          <button
            type="button"
            className="seller2026-modal-btn-close"
            onClick={onCancel}
            disabled={isDeleting}
            aria-label={isId ? "Tutup" : "Close"}
          >
            <X size={18} />
          </button>
        </header>
        <footer className="seller2026-modal-footer">
          <button
            type="button"
            className="seller2026-btn-modal-cancel"
            onClick={onCancel}
            disabled={isDeleting}
          >
            {isId ? "Batal" : "Cancel"}
          </button>
          <button
            type="button"
            className="seller2026-btn-cta-orange"
            style={{ background: "#ef4444" }}
            onClick={onConfirm}
            disabled={isDeleting}
          >
            {isDeleting
              ? isId
                ? "Menghapus..."
                : "Deleting..."
              : isId
                ? "Ya, Hapus Etalase"
                : "Yes, Delete Showcase"}
          </button>
        </footer>
      </div>
    </div>
  );
}

export default function Seller2026LiveCategoriesPage({ initialCreateOpen = false }) {
  const {
    sellerContext,
    workspaceStoreId: storeId,
    workspaceStoreSlug,
    workspaceRoutes,
    isId: outletIsId,
    selectedLanguage,
  } = useSellerWorkspaceRoute();
  const location = useLocation();
  const navigate = useNavigate();
  const { i18n } = useTranslation();

  const isId = Boolean(
    outletIsId !== undefined
      ? outletIsId
      : String(selectedLanguage?.isoCode || "").toLowerCase() === "id" ||
        String(i18n?.language || "").toLowerCase().startsWith("id") ||
        String(localStorage.getItem("seller_language") || "").toLowerCase().includes("id")
  );

  const { can } = getSeller2026PagePermissions(sellerContext);
  const canView = can("CATALOG_CATEGORY_READ");
  const canCreate = can("CATALOG_CATEGORY_CREATE");
  const canUpdate = can("CATALOG_CATEGORY_UPDATE");
  const canToggleStatus = can("CATALOG_CATEGORY_STATUS_MANAGE");
  const canDelete = can("CATALOG_CATEGORY_DELETE");

  const {
    showcases,
    allShowcases,
    storeProducts,
    stats,
    filters,
    setFilters,
    isLoading,
    isError,
    error,
    refetch,
    createShowcase,
    updateShowcase,
    deleteShowcase,
    toggleActive,
    reorderShowcases,
    isMutating,
  } = useSellerShowcases(storeId, { enabled: canView });

  const [notice, setNotice] = useState(null);
  const [modalOpen, setModalOpen] = useState(
    (initialCreateOpen || location.pathname.endsWith("/categories/new")) && canCreate
  );
  const [modalMode, setModalMode] = useState("create");
  const [form, setForm] = useState({ name: "", description: "", isActive: true, productIds: [] });
  const [deleteTarget, setDeleteTarget] = useState(null);

  const openCreate = () => {
    if (!canCreate) {
      setNotice({
        type: "error",
        text: isId
          ? "Anda tidak memiliki izin untuk membuat etalase toko."
          : "You do not have permission to create showcases.",
      });
      return;
    }
    setModalMode("create");
    setForm({ name: "", description: "", isActive: true, productIds: [] });
    setNotice(null);
    setModalOpen(true);
  };

  const openEdit = (showcase) => {
    if (!canUpdate) return;
    setModalMode("edit");
    setForm({
      id: showcase.id,
      name: showcase.name,
      description: showcase.description || "",
      isActive: showcase.isActive,
      productIds: showcase.productIds || [],
    });
    setNotice(null);
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    if (location.pathname.endsWith("/categories/new")) {
      navigate(workspaceRoutes.categories(), { replace: true });
    }
  };

  const handleFormSubmit = async () => {
    if (!form.name?.trim()) return;
    try {
      if (modalMode === "edit" && form.id) {
        await updateShowcase({
          id: form.id,
          payload: {
            name: form.name.trim(),
            description: form.description?.trim() || null,
            isActive: form.isActive !== false,
            productIds: (form.productIds || []).map((id) => Number(id)),
          },
        });
        setNotice({
          type: "success",
          text: isId ? "Etalase toko berhasil diperbarui." : "Showcase updated successfully.",
        });
      } else {
        await createShowcase({
          name: form.name.trim(),
          description: form.description?.trim() || null,
          isActive: form.isActive !== false,
          productIds: (form.productIds || []).map((id) => Number(id)),
        });
        setNotice({
          type: "success",
          text: isId ? "Etalase baru berhasil dibuat." : "New showcase created successfully.",
        });
      }
      closeModal();
    } catch (err) {
      setNotice({
        type: "error",
        text:
          err?.response?.data?.message ||
          err?.message ||
          (isId ? "Gagal menyimpan etalase." : "Failed to save showcase."),
      });
    }
  };

  const handleToggleActive = async (showcase) => {
    if (!canToggleStatus) return;
    try {
      await toggleActive({ id: showcase.id, isActive: !showcase.isActive });
      setNotice({
        type: "success",
        text: showcase.isActive
          ? isId
            ? "Etalase berhasil disembunyikan dari toko."
            : "Showcase hidden from storefront."
          : isId
            ? "Etalase berhasil diaktifkan di toko."
            : "Showcase activated on storefront.",
      });
    } catch (err) {
      setNotice({
        type: "error",
        text:
          err?.response?.data?.message ||
          err?.message ||
          (isId ? "Gagal mengubah status etalase." : "Failed to update status."),
      });
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || !canDelete) return;
    try {
      await deleteShowcase(deleteTarget.id);
      setNotice({
        type: "success",
        text: isId
          ? `Etalase "${deleteTarget.name}" berhasil dihapus.`
          : `Showcase "${deleteTarget.name}" deleted.`,
      });
      setDeleteTarget(null);
    } catch (err) {
      setNotice({
        type: "error",
        text:
          err?.response?.data?.message ||
          err?.message ||
          (isId ? "Gagal menghapus etalase." : "Failed to delete showcase."),
      });
      setDeleteTarget(null);
    }
  };

  const handleMoveShowcase = async (index, direction) => {
    if (!canUpdate || isMutating) return;
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= allShowcases.length) return;
    const reordered = [...allShowcases];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIndex, 0, moved);
    const items = reordered.map((sc, idx) => ({ id: Number(sc.id), sortOrder: idx }));
    try {
      await reorderShowcases(items);
      setNotice({
        type: "success",
        text: isId ? "Urutan etalase berhasil diperbarui." : "Showcase order updated.",
      });
    } catch (err) {
      setNotice({
        type: "error",
        text:
          err?.response?.data?.message ||
          err?.message ||
          (isId ? "Gagal mengubah urutan etalase." : "Failed to reorder showcases."),
      });
    }
  };

  const isFiltered = Boolean(filters.search.trim() || filters.status !== "all");
  const canReorder = canUpdate && !isFiltered && allShowcases.length > 1;
  const storefrontHref = workspaceStoreSlug
    ? `/store/${encodeURIComponent(workspaceStoreSlug)}`
    : null;

  const summaryCards = useMemo(
    () => [
      {
        key: "total",
        label: isId ? "Total Etalase" : "Total Showcases",
        value: stats.total,
        Icon: FolderTree,
        tone: "blue",
        active: filters.status === "all",
        onClick: () => setFilters((f) => ({ ...f, status: "all" })),
      },
      {
        key: "active",
        label: isId ? "Etalase Aktif" : "Active Showcases",
        value: stats.active,
        Icon: CheckCircle2,
        tone: "green",
        active: filters.status === "active",
        onClick: () => setFilters((f) => ({ ...f, status: "active" })),
      },
      {
        key: "assigned",
        label: isId ? "Produk Masuk Etalase" : "Curated Items",
        value: stats.totalAssigned,
        Icon: Sparkles,
        tone: "orange",
      },
      {
        key: "unassigned",
        label: isId ? "Tanpa Etalase" : "Unassigned",
        value: stats.unassigned,
        Icon: Package,
        tone: "slate",
      },
    ],
    [filters.status, isId, setFilters, stats]
  );

  if (!canView) {
    return (
      <div className="seller2026-categories-container">
        <div className="seller2026-notice-banner seller2026-notice-banner--error">
          <ShieldCheck size={18} />
          <span>
            {isId
              ? "Anda tidak memiliki izin untuk melihat etalase toko ini."
              : "You do not have permission to view store showcases."}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="seller2026-categories-container">
      {/* Header */}
      <header className="seller2026-categories-header">
        <div className="seller2026-categories-header-left">
          <div className="seller2026-categories-eyebrow">
            <Sparkles size={13} />
            <span>{isId ? "Katalog Toko" : "Store Catalog"}</span>
          </div>
          <h1 className="seller2026-categories-title">
            {isId ? "Etalase Toko" : "Store Showcases"}
          </h1>
          <p className="seller2026-categories-desc">
            {isId
              ? "Kelompokkan produk menjadi etalase khusus yang tampil sebagai tab koleksi di halaman toko publik Anda (hanya produk Aktif & Tayang yang tampil ke pembeli)."
              : "Organize products into curated collection tabs on your public storefront (only Active & Published products are visible to buyers)."}
          </p>
        </div>
        <div className="seller2026-categories-header-actions" style={{ display: "flex", gap: "10px", flexWrap: "wrap", alignItems: "center" }}>
          {storefrontHref ? (
            <a
              href={storefrontHref}
              target="_blank"
              rel="noreferrer"
              className="seller2026-btn-reset"
              style={{ textDecoration: "none", padding: "10px 14px", display: "inline-flex", alignItems: "center", gap: "6px" }}
            >
              <ExternalLink size={15} />
              <span>{isId ? "Lihat Halaman Toko" : "View Storefront"}</span>
            </a>
          ) : null}
          {canCreate ? (
            <button type="button" className="seller2026-btn-cta-orange" onClick={openCreate}>
              <Plus size={18} />
              <span>{isId ? "Tambah Etalase" : "Add Showcase"}</span>
            </button>
          ) : null}
        </div>
      </header>

      {/* Notifications */}
      {notice && (
        <div
          className={`seller2026-notice-banner seller2026-notice-banner--${notice.type}`}
          style={{ justifyContent: "space-between" }}
        >
          <span style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
            {notice.type === "success" ? <Check size={18} /> : <AlertTriangle size={18} />}
            <span>{notice.text}</span>
          </span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label={isId ? "Tutup notifikasi" : "Dismiss notice"}
            style={{ background: "none", border: "none", color: "inherit", cursor: "pointer", display: "inline-flex" }}
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* KPI Cards Grid */}
      <section className="seller2026-kpi-grid">
        {summaryCards.map(({ key, label, value, Icon, tone, active, onClick }) => (
          <article
            className="seller2026-kpi-card"
            key={key}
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
                    outline: active ? "2px solid var(--ssc-accent, #fe6f05)" : undefined,
                    outlineOffset: active ? "2px" : undefined,
                  }
                : undefined
            }
          >
            <div className={`seller2026-kpi-icon-wrap is-${tone}`}>
              <Icon size={22} />
            </div>
            <div className="seller2026-kpi-data">
              <span className="seller2026-kpi-label">{label}</span>
              <strong className="seller2026-kpi-value">{value}</strong>
            </div>
          </article>
        ))}
      </section>

      {/* Main Table Card */}
      <section className="seller2026-table-card">
        {/* Toolbar */}
        <div className="seller2026-toolbar">
          <div className="seller2026-toolbar-left">
            <div className="seller2026-search-box" style={{ position: "relative" }}>
              <Search size={16} className="seller2026-search-icon" />
              <input
                className="seller2026-search-input"
                placeholder={isId ? "Cari etalase toko..." : "Search showcases..."}
                value={filters.search}
                onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
                style={{ paddingRight: filters.search ? "32px" : undefined }}
              />
              {filters.search ? (
                <button
                  type="button"
                  onClick={() => setFilters((f) => ({ ...f, search: "" }))}
                  aria-label={isId ? "Hapus pencarian" : "Clear search"}
                  style={{
                    position: "absolute",
                    right: "8px",
                    top: "50%",
                    transform: "translateY(-50%)",
                    background: "none",
                    border: "none",
                    color: "var(--ssc-text-muted)",
                    cursor: "pointer",
                    display: "inline-flex",
                  }}
                >
                  <X size={14} />
                </button>
              ) : null}
            </div>
            <select
              className="seller2026-select-filter"
              value={filters.status}
              onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))}
            >
              <option value="all">{isId ? "Semua Status" : "All Status"}</option>
              <option value="active">{isId ? "Aktif di Toko" : "Active"}</option>
              <option value="inactive">{isId ? "Disembunyikan" : "Hidden"}</option>
            </select>
          </div>
          <div>
            <button
              type="button"
              className="seller2026-btn-reset"
              onClick={() => setFilters({ search: "", status: "all" })}
              title={isId ? "Atur ulang filter" : "Reset filter"}
            >
              <RotateCcw size={14} />
              <span>{isId ? "Atur Ulang" : "Reset"}</span>
            </button>
          </div>
        </div>

        {/* Loading, Error, Empty, or Table Content */}
        {isLoading ? (
          <div className="seller2026-empty-state" role="status">
            <div className="seller2026-empty-icon-wrap">
              <RefreshCw size={26} style={{ animation: "spin 1s linear infinite" }} />
            </div>
            <h2 className="seller2026-empty-title">
              {isId ? "Memuat Etalase Toko..." : "Loading Store Showcases..."}
            </h2>
            <p className="seller2026-empty-text">
              {isId
                ? "Sedang mengambil daftar koleksi etalase dan produk toko Anda."
                : "Fetching your store showcases and assigned products."}
            </p>
          </div>
        ) : isError ? (
          <div className="seller2026-empty-state" role="alert">
            <div className="seller2026-empty-icon-wrap" style={{ color: "#f87171" }}>
              <AlertTriangle size={28} />
            </div>
            <h2 className="seller2026-empty-title">
              {isId ? "Gagal Memuat Etalase Toko" : "Unable to Load Store Showcases"}
            </h2>
            <p className="seller2026-empty-text">
              {error?.response?.data?.message ||
                error?.message ||
                (isId
                  ? "Terjadi kendala saat mengambil data etalase. Silakan coba lagi."
                  : "Something went wrong while fetching showcases. Please try again.")}
            </p>
            <button type="button" className="seller2026-btn-cta-orange" onClick={refetch}>
              <RefreshCw size={15} />
              <span>{isId ? "Coba Lagi" : "Retry"}</span>
            </button>
          </div>
        ) : allShowcases.length === 0 ? (
          <div className="seller2026-empty-state">
            <div className="seller2026-empty-icon-wrap">
              <FolderTree size={30} />
            </div>
            <h2 className="seller2026-empty-title">
              {isId ? "Belum Ada Etalase Toko" : "No Store Showcases Yet"}
            </h2>
            <p className="seller2026-empty-text">
              {isId
                ? "Kelompokkan produk Anda ke dalam etalase seperti 'Menu Favorit', 'Produk Baru', atau 'Promo Kampus' agar pembeli lebih mudah menemukan apa yang mereka cari."
                : "Curate your products into collections like 'Best Sellers' or 'New Arrivals' to help buyers find what they want faster."}
            </p>
            {canCreate ? (
              <button type="button" className="seller2026-btn-cta-orange" onClick={openCreate}>
                <Plus size={16} />
                <span>{isId ? "Tambah Etalase Pertama" : "Create First Showcase"}</span>
              </button>
            ) : null}
          </div>
        ) : showcases.length === 0 ? (
          <div className="seller2026-empty-state">
            <div className="seller2026-empty-icon-wrap">
              <Search size={28} />
            </div>
            <h2 className="seller2026-empty-title">
              {isId ? "Etalase Tidak Ditemukan" : "No Matching Showcases"}
            </h2>
            <p className="seller2026-empty-text">
              {isId
                ? "Tidak ada etalase yang sesuai dengan kata kunci pencarian atau filter status saat ini."
                : "No showcases match your current search or status filter."}
            </p>
            <button
              type="button"
              className="seller2026-btn-reset"
              onClick={() => setFilters({ search: "", status: "all" })}
            >
              <RotateCcw size={15} />
              <span>{isId ? "Atur Ulang Filter" : "Reset Filters"}</span>
            </button>
          </div>
        ) : (
          <div className="seller2026-table-wrap">
            <table className="seller2026-table">
              <thead>
                <tr>
                  <th style={{ width: "42%" }}>{isId ? "Etalase Toko" : "Store Showcase"}</th>
                  <th style={{ width: "18%" }}>{isId ? "Produk" : "Products"}</th>
                  <th style={{ width: "18%" }}>{isId ? "Status Tampil" : "Visibility"}</th>
                  <th style={{ width: "22%", textAlign: "right" }}>{isId ? "Aksi" : "Actions"}</th>
                </tr>
              </thead>
              <tbody>
                {showcases.map((sc, index) => (
                  <tr key={sc.id}>
                    <td>
                      <div className="seller2026-td-identity">
                        <div className="seller2026-showcase-icon-badge">
                          <FolderTree size={18} />
                        </div>
                        <div className="seller2026-showcase-meta">
                          {canUpdate ? (
                            <button
                              type="button"
                              className="seller2026-showcase-title-link"
                              onClick={() => openEdit(sc)}
                              title={isId ? "Klik untuk mengedit" : "Click to edit"}
                            >
                              {sc.name}
                            </button>
                          ) : (
                            <span className="seller2026-showcase-title-link" style={{ cursor: "default" }}>
                              {sc.name}
                            </span>
                          )}
                          <span className="seller2026-showcase-desc-sub">
                            {sc.description || (isId ? "Tanpa deskripsi" : "No description")}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className={`seller2026-pill-count ${sc.productCount > 0 ? "has-items" : ""}`}>
                        <Package size={13} />
                        <span>
                          {sc.productCount || 0} {isId ? "Produk" : "Items"}
                        </span>
                      </span>
                    </td>
                    <td>
                      <span className={`seller2026-status-badge ${sc.isActive ? "is-active" : "is-hidden"}`}>
                        <span className="seller2026-status-dot" />
                        <span>
                          {sc.isActive
                            ? isId
                              ? "Aktif di Toko"
                              : "Active"
                            : isId
                              ? "Disembunyikan"
                              : "Hidden"}
                        </span>
                      </span>
                    </td>
                    <td>
                      <div className="seller2026-actions-cell">
                        {canReorder ? (
                          <>
                            <button
                              type="button"
                              className="seller2026-btn-icon-action"
                              disabled={index === 0 || isMutating}
                              onClick={() => handleMoveShowcase(index, -1)}
                              title={isId ? "Naikkan urutan" : "Move up"}
                              aria-label={isId ? "Naikkan urutan" : "Move up"}
                            >
                              <ArrowUp size={14} />
                            </button>
                            <button
                              type="button"
                              className="seller2026-btn-icon-action"
                              disabled={index === showcases.length - 1 || isMutating}
                              onClick={() => handleMoveShowcase(index, 1)}
                              title={isId ? "Turunkan urutan" : "Move down"}
                              aria-label={isId ? "Turunkan urutan" : "Move down"}
                            >
                              <ArrowDown size={14} />
                            </button>
                          </>
                        ) : null}
                        {canUpdate ? (
                          <button
                            type="button"
                            className="seller2026-btn-icon-action"
                            onClick={() => openEdit(sc)}
                            disabled={isMutating}
                            title={isId ? "Edit Etalase" : "Edit Showcase"}
                            aria-label={isId ? "Edit Etalase" : "Edit Showcase"}
                          >
                            <Pencil size={15} />
                          </button>
                        ) : null}
                        {canToggleStatus ? (
                          <button
                            type="button"
                            className="seller2026-btn-icon-action"
                            onClick={() => handleToggleActive(sc)}
                            disabled={isMutating}
                            title={sc.isActive ? (isId ? "Sembunyikan" : "Hide") : isId ? "Tampilkan" : "Show"}
                            aria-label={sc.isActive ? (isId ? "Sembunyikan" : "Hide") : isId ? "Tampilkan" : "Show"}
                          >
                            {sc.isActive ? <EyeOff size={15} /> : <Eye size={15} />}
                          </button>
                        ) : null}
                        {canDelete ? (
                          <button
                            type="button"
                            className="seller2026-btn-icon-action is-danger"
                            onClick={() => setDeleteTarget(sc)}
                            disabled={isMutating}
                            title={isId ? "Hapus Etalase" : "Delete Showcase"}
                            aria-label={isId ? "Hapus Etalase" : "Delete Showcase"}
                          >
                            <Trash2 size={15} />
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Modernized Showcase Modal */}
      <ShowcaseModal
        open={modalOpen}
        mode={modalMode}
        form={form}
        storeProducts={storeProducts}
        onChange={(patch) => setForm((curr) => ({ ...curr, ...patch }))}
        onClose={closeModal}
        onSubmit={handleFormSubmit}
        isSubmitting={isMutating}
        isId={isId}
      />

      {/* Modernized Delete Confirmation Modal */}
      <DeleteShowcaseModal
        target={deleteTarget}
        isDeleting={isMutating}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        isId={isId}
      />
    </div>
  );
}
