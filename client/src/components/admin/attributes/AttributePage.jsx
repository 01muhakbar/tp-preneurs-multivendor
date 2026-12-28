import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { ChevronRight, X } from "lucide-react";
import { useAdminAuth } from "../../../auth/authDomainHooks.js";
import {
  bulkAdminAttributes,
  createAdminAttribute,
  deleteAdminAttribute,
  exportAdminAttributes,
  fetchAdminAttributes,
  importAdminAttributes,
  updateAdminAttribute,
} from "../../../lib/adminApi.js";
import { AttributeFormPanel } from "./AttributeModal.jsx";
import AdminAttributes2026View from "./AdminAttributes2026View.jsx";
import "../../../pages/admin/productForm2026/admin-product-form-2026.css";
import "../../../pages/admin/attributeForm2026/admin-attribute-form-2026.css";

const defaultFilters = {
  q: "",
  type: "",
  published: "",
  scope: "",
  status: "",
  createdByRole: "",
  storeId: "",
  sort: "date_added",
  page: 1,
  limit: 20,
};

const DEFAULT_COLUMN_VISIBILITY = {
  id: true,
  name: true,
  displayName: true,
  optionType: true,
  scope: true,
  store: true,
  published: true,
  values: true,
  actions: true,
};

const btnBase =
  "inline-flex h-10 items-center justify-center gap-2 whitespace-nowrap rounded-lg px-3 text-xs font-semibold transition focus:outline-none focus:ring-2 focus:ring-[#fe6f05]/25";
const btnSoft = `${btnBase} border border-slate-200 bg-white text-slate-700 hover:border-[#034c85]/30 hover:bg-[#034c85]/5`;
const btnAmber = `${btnBase} bg-[#fe6f05] text-white shadow-sm shadow-[#fe6f05]/25 hover:bg-[#e86200]`;
const btnDanger = `${btnBase} border border-slate-200 bg-slate-50 text-slate-400 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-70`;
const btnGreen = `${btnBase} bg-[#034c85] text-white shadow-sm shadow-[#034c85]/25 hover:bg-[#023e6d]`;

const noticeStyles = {
  success: "border-emerald-200 bg-emerald-50 text-emerald-700",
  error: "border-rose-200 bg-rose-50 text-rose-700",
  warning: "border-amber-200 bg-amber-50 text-amber-700",
};

const toText = (value) => String(value ?? "").trim();

export const invalidateAdminAttributeSurfaces = (queryClient) => {
  queryClient.invalidateQueries({ queryKey: ["admin", "attributes"] });
  queryClient.invalidateQueries({ queryKey: ["admin-product-attributes"] });
  queryClient.invalidateQueries({ queryKey: ["seller2026", "attributes"] });
  queryClient.invalidateQueries({ queryKey: ["seller2026", "product-editor", "attributes"] });
  queryClient.invalidateQueries({ queryKey: ["seller-attributes"] });
  queryClient.invalidateQueries({ queryKey: ["attributes"] });
  queryClient.invalidateQueries({ queryKey: ["product"] });
  queryClient.invalidateQueries({ queryKey: ["storefront", "products"] });
};

const parseFilename = (headerValue, fallback) => {
  const match = String(headerValue || "").match(/filename="?([^"]+)"?/i);
  return match?.[1] || fallback;
};

const downloadResponse = async (response, fallbackName) => {
  const blob = await response.blob();
  const filename = parseFilename(
    response.headers.get("content-disposition"),
    fallbackName
  );
  const url = window.URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.URL.revokeObjectURL(url);
};

const validateImportFile = async (file) => {
  const text = await file.text();
  let payload;
  try {
    payload = JSON.parse(text);
  } catch {
    throw new Error("Invalid JSON file.");
  }

  const items = Array.isArray(payload)
    ? payload
    : Array.isArray(payload?.data)
      ? payload.data
      : Array.isArray(payload?.items)
        ? payload.items
        : null;

  if (!Array.isArray(items) || items.length === 0) {
    throw new Error("Import JSON must be a non-empty array.");
  }

  items.forEach((entry, index) => {
    const name = toText(entry?.name);
    const type = toText(entry?.type).toLowerCase();
    const values = Array.isArray(entry?.values) ? entry.values : [];
    if (!name) {
      throw new Error(`Row ${index + 1} is missing name.`);
    }
    if (!["dropdown", "radio", "checkbox"].includes(type)) {
      throw new Error(`Row ${index + 1} has invalid type.`);
    }
    if (values.length === 0) {
      throw new Error(`Row ${index + 1} must include at least one value.`);
    }
  });

  return {
    count: items.length,
  };
};

export default function AttributePage() {
  const { t, i18n } = useTranslation("admin");
  const isId =
    String(i18n.language || "").toLowerCase().startsWith("id") ||
    (typeof window !== "undefined" &&
      String(window.localStorage.getItem("adminLanguage") || "").toLowerCase().includes("id"));
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const bulkMenuRef = useRef(null);
  const { role } = useAdminAuth();
  const isSuperAdmin =
    ["super_admin", "superadmin", "super-admin", "super admin"].includes(
      String(role || "").trim().toLowerCase()
    );

  const [appliedFilters, setAppliedFilters] = useState(defaultFilters);
  const [selectedIds, setSelectedIds] = useState([]);
  const [notice, setNotice] = useState(null);
  const [bulkMenuOpen, setBulkMenuOpen] = useState(false);
  const [editingAttribute, setEditingAttribute] = useState(null);
  const [modalSubmitError, setModalSubmitError] = useState("");

  useEffect(() => {
    if (!notice) return undefined;
    const timer = setTimeout(() => setNotice(null), 6000);
    return () => clearTimeout(timer);
  }, [notice]);

  const queryParams = useMemo(
    () => ({
      page: appliedFilters.page,
      limit: appliedFilters.limit,
      q: toText(appliedFilters.q) || undefined,
      type: toText(appliedFilters.type) || undefined,
      scope: toText(appliedFilters.scope) || undefined,
      status: toText(appliedFilters.status) || undefined,
      createdByRole: toText(appliedFilters.createdByRole) || undefined,
      storeId: toText(appliedFilters.storeId) || undefined,
      sort: toText(appliedFilters.sort) || undefined,
      published:
        appliedFilters.published === ""
          ? undefined
          : appliedFilters.published === "true",
    }),
    [appliedFilters]
  );

  const queryKey = useMemo(() => ["admin", "attributes", queryParams], [queryParams]);

  const attributesQuery = useQuery({
    queryKey,
    queryFn: () => fetchAdminAttributes(queryParams),
    keepPreviousData: true,
  });

  const attributes = Array.isArray(attributesQuery.data?.data) ? attributesQuery.data.data : [];
  const meta = attributesQuery.data?.meta || {
    page: queryParams.page,
    limit: queryParams.limit,
    total: 0,
    totalPages: 1,
    summary: null,
  };
  const canManageAttribute = (attribute) =>
    String(attribute?.scope || "global") !== "store" || isSuperAdmin;
  const globalStats = useMemo(() => {
    if (meta.summary) {
      return {
        total: Number(meta.summary.total || 0),
        published: Number(meta.summary.published || 0),
        global: Number(meta.summary.global || 0),
        store: Number(meta.summary.store || 0),
      };
    }
    const published = attributes.filter((attribute) => Boolean(attribute.published)).length;
    const global = attributes.filter((attribute) => String(attribute.scope || "global") !== "store").length;
    const store = attributes.length - global;
    return {
      total: meta.total || attributes.length,
      published,
      global,
      store,
    };
  }, [attributes, meta.summary, meta.total]);

  useEffect(() => {
    setSelectedIds((prev) =>
      prev.filter((id) =>
        attributes.some(
          (attribute) => Number(attribute.id) === Number(id) && canManageAttribute(attribute)
        )
      )
    );
  }, [attributes, isSuperAdmin]);

  useEffect(() => {
    if (!bulkMenuOpen) return undefined;
    const handleOutsideClick = (event) => {
      if (!bulkMenuRef.current) return;
      if (!bulkMenuRef.current.contains(event.target)) {
        setBulkMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [bulkMenuOpen]);

  const openCreateModal = () => {
    navigate("/admin/catalog/attributes/new");
  };

  const openEditModal = (attribute) => {
    setModalSubmitError("");
    setEditingAttribute(attribute);
  };

  const closeModal = () => {
    setEditingAttribute(null);
    setModalSubmitError("");
  };

  const saveMutation = useMutation({
    mutationFn: ({ mode, attributeId, payload }) =>
      mode === "edit"
        ? updateAdminAttribute(attributeId, payload)
        : createAdminAttribute(payload),
    onSuccess: (_, variables) => {
      closeModal();
      setNotice({
        type: "success",
        message:
          variables.mode === "edit"
            ? isId
              ? "Atribut berhasil diperbarui."
              : "Attribute updated successfully."
            : isId
              ? "Atribut baru berhasil dibuat."
              : "Attribute created successfully.",
      });
      invalidateAdminAttributeSurfaces(queryClient);
    },
    onError: (error) => {
      setModalSubmitError(
        error?.response?.data?.message ||
          (isId ? "Gagal menyimpan atribut." : "Failed to save attribute.")
      );
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => deleteAdminAttribute(id),
    onSuccess: (result) => {
      setNotice({
        type: "success",
        message: result?.archived
          ? isId
            ? "Atribut toko berhasil diarsipkan."
            : "Store attribute archived successfully."
          : isId
            ? "Atribut berhasil dihapus."
            : "Attribute deleted successfully.",
      });
      invalidateAdminAttributeSurfaces(queryClient);
    },
    onError: (error) => {
      setNotice({
        type: "error",
        message:
          error?.response?.data?.message ||
          (isId ? "Gagal menghapus atribut." : "Failed to delete attribute."),
      });
    },
  });

  const bulkMutation = useMutation({
    mutationFn: ({ action, ids }) => bulkAdminAttributes(action, ids),
    onSuccess: (_, variables) => {
      setSelectedIds([]);
      setNotice({
        type: "success",
        message:
          variables.action === "delete"
            ? isId
              ? "Atribut terpilih berhasil dihapus."
              : "Selected attributes deleted successfully."
            : variables.action === "publish"
              ? isId
                ? "Atribut terpilih berhasil dipublikasikan."
                : "Selected attributes published successfully."
              : isId
                ? "Atribut terpilih diubah menjadi draf."
                : "Selected attributes unpublished successfully.",
      });
      invalidateAdminAttributeSurfaces(queryClient);
    },
    onError: (error) => {
      setNotice({
        type: "error",
        message:
          error?.response?.data?.message ||
          (isId ? "Gagal menjalankan aksi massal." : "Failed to run bulk action."),
      });
    },
  });

  const togglePublishedMutation = useMutation({
    mutationFn: ({ id, published }) => updateAdminAttribute(id, { published }),
    onMutate: async ({ id, published }) => {
      setNotice(null);
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData(queryKey);
      queryClient.setQueryData(queryKey, (current) => {
        if (!current || !Array.isArray(current.data)) return current;
        return {
          ...current,
          data: current.data.map((attribute) =>
            Number(attribute.id) === Number(id)
              ? { ...attribute, published: Boolean(published) }
              : attribute
          ),
        };
      });
      return { previous };
    },
    onError: (error, _variables, context) => {
      if (context?.previous) {
        queryClient.setQueryData(queryKey, context.previous);
      }
      setNotice({
        type: "error",
        message:
          error?.response?.data?.message ||
          (isId ? "Gagal mengubah status publikasi." : "Failed to update published state."),
      });
    },
    onSettled: () => {
      invalidateAdminAttributeSurfaces(queryClient);
    },
  });

  const importMutation = useMutation({
    mutationFn: (file) => importAdminAttributes(file),
    onSuccess: (result) => {
      setNotice({
        type: "success",
        message: isId
          ? `Impor selesai. ${result?.data?.created || 0} dibuat, ${result?.data?.updated || 0} diperbarui.`
          : `Import completed. ${result?.data?.created || 0} created, ${result?.data?.updated || 0} updated.`,
      });
      invalidateAdminAttributeSurfaces(queryClient);
    },
    onError: (error) => {
      setNotice({
        type: "error",
        message:
          error?.response?.data?.message ||
          (isId ? "Gagal mengimpor atribut. Pastikan format JSON atau CSV valid." : "Failed to import attributes."),
      });
    },
  });

  const handleResetFilters = () => {
    setAppliedFilters(defaultFilters);
    setSelectedIds([]);
  };

  const handleToggleSelectAll = () => {
    const manageableIds = attributes
      .filter(canManageAttribute)
      .map((attribute) => Number(attribute.id))
      .filter(Boolean);
    if (
      manageableIds.length > 0 &&
      manageableIds.every((id) => selectedIds.includes(Number(id)))
    ) {
      setSelectedIds([]);
      return;
    }
    setSelectedIds(manageableIds);
  };

  const handleToggleSelectRow = (id) => {
    const numericId = Number(id);
    if (!numericId) return;
    const attribute = attributes.find((entry) => Number(entry.id) === numericId);
    if (!attribute || !canManageAttribute(attribute)) return;
    setSelectedIds((prev) =>
      prev.includes(numericId)
        ? prev.filter((entry) => Number(entry) !== numericId)
        : [...prev, numericId]
    );
  };

  const handleModalSubmit = (payload) => {
    saveMutation.mutate({
      mode: editingAttribute ? "edit" : "create",
      attributeId: editingAttribute?.id ?? null,
      payload,
    });
  };

  const handleDeleteAttribute = (attribute) => {
    if (!attribute?.id) return;
    if (!window.confirm(`${t("attributes.Delete Attribute", "Delete Attribute")}: "${attribute.name}"?`)) return;
    deleteMutation.mutate(attribute.id);
  };

  const handleDeleteSelected = () => {
    if (selectedIds.length === 0) return;
    if (!window.confirm(`${t("attributes.Delete", "Delete")} ${selectedIds.length} ${t("attributes.Attributes", "Attributes")}?`)) return;
    bulkMutation.mutate({ action: "delete", ids: selectedIds });
  };

  const handleBulkAction = (action) => {
    if (selectedIds.length === 0) return;
    if (action === "delete") {
      handleDeleteSelected();
      return;
    }
    bulkMutation.mutate({ action, ids: selectedIds });
  };

  const handleExport = async (format) => {
    try {
      const response = await exportAdminAttributes(format, queryParams);
      await downloadResponse(response, `attributes-export.${format}`);
      setNotice({
        type: "success",
        message: isId
          ? `Ekspor atribut (${String(format).toUpperCase()}) berhasil diunduh.`
          : `Attribute ${String(format).toUpperCase()} export downloaded.`,
      });
    } catch (error) {
      setNotice({
        type: "error",
        message:
          error instanceof Error
            ? error.message
            : t("attributes.Failed to export attributes.", "Failed to export attributes."),
      });
    }
  };

  if (editingAttribute) {
    return (
      <div className="apf26-shell aaf26-shell">
        <header className="apf26-header aaf26-header">
          <div className="min-w-0">
            <h1>{isId ? "Perbarui Atribut" : t("attributes.Edit Attribute", "Edit Attribute")}</h1>
            <nav className="aaf26-breadcrumb" aria-label="Breadcrumb">
              <span>{isId ? "Katalog" : t("attributes.Catalog", "Catalog")}</span>
              <ChevronRight size={14} />
              <button
                type="button"
                onClick={closeModal}
                className="hover:underline"
                style={{ background: "none", border: "none", padding: 0, color: "inherit", cursor: "pointer" }}
              >
                {isId ? "Atribut" : t("attributes.Attributes", "Attributes")}
              </button>
              <ChevronRight size={14} />
              <span>{editingAttribute.name}</span>
            </nav>
          </div>

          <div className="aaf26-header-actions">
            <button
              type="button"
              className="apf26-close"
              onClick={closeModal}
              aria-label={isId ? "Tutup" : t("attributes.Close", "Close")}
              disabled={saveMutation.isPending}
            >
              <X size={20} />
            </button>
          </div>
        </header>

        <main className="apf26-content aaf26-content">
          <div className="aaf26-layout">
            <AttributeFormPanel
              mode="edit"
              attribute={editingAttribute}
              onSubmit={handleModalSubmit}
              onCancel={closeModal}
              isSubmitting={saveMutation.isPending}
              submitError={modalSubmitError}
              formId="attribute-edit-form"
              resetSignal={editingAttribute.id}
              bodyClassName="aaf26-form-body"
              footerClassName="aaf26-footer"
            />
          </div>
        </main>
      </div>
    );
  }

  return (
    <>
      {notice ? (
        <div
          className={`mb-4 flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-sm ${
            noticeStyles[notice.type] || noticeStyles.success
          }`}
        >
          <span>{notice.message}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label={isId ? "Tutup notifikasi" : "Dismiss notice"}
            className="opacity-70 hover:opacity-100"
          >
            <X size={15} />
          </button>
        </div>
      ) : null}

      <AdminAttributes2026View
        attributes={attributes}
        stats={globalStats}
        meta={meta}
        filters={appliedFilters}
        selectedIds={selectedIds}
        isLoading={attributesQuery.isLoading}
        isError={attributesQuery.isError}
        errorMessage={attributesQuery.error?.message || ""}
        canManageRow={canManageAttribute}
        onRetry={() => attributesQuery.refetch()}
        onFilterChange={(newFilter) =>
          setAppliedFilters((prev) => ({
            ...prev,
            ...newFilter,
            page: 1,
          }))
        }
        onResetFilters={handleResetFilters}
        onSelectOne={handleToggleSelectRow}
        onSelectAll={handleToggleSelectAll}
        onAddAttribute={openCreateModal}
        onEditAttribute={openEditModal}
        onManageValues={(attribute) =>
          navigate(`/admin/catalog/attributes/${encodeURIComponent(String(attribute.id))}/values`, {
            state: { attribute },
          })
        }
        onDeleteAttribute={handleDeleteAttribute}
        onTogglePublished={(attribute) =>
          togglePublishedMutation.mutate({
            id: attribute.id,
            published: !attribute.published,
          })
        }
        onExport={handleExport}
        onImportFile={(file) => importMutation.mutate(file)}
        onBulkAction={(action) => handleBulkAction(action)}
        onPageChange={(page) =>
          setAppliedFilters((prev) => ({
            ...prev,
            page: Math.max(1, Number(page) || 1),
          }))
        }
      />
    </>
  );
}
