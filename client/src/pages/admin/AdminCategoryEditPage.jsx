import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import {
  ArrowLeft,
  ChevronRight,
  ExternalLink,
  FolderTree,
  Layers3,
  Package,
  Store,
} from "lucide-react";
import {
  fetchAdminCategories,
  fetchAdminCategory,
  updateAdminCategory,
  uploadAdminImage,
} from "../../lib/adminApi.js";
import {
  buildAdminCategoryPayload,
  CategoryFormPanel,
  createAdminCategoryFormState,
  generateCategorySlug,
  getAdminCategoryMessage,
  invalidateAdminCategorySurfaces,
  isImagePath,
  resolveAdminIsIndonesian,
  validateAdminCategoryImageFile,
} from "./AdminCategoriesPage.jsx";
import { resolveAssetUrl } from "../../lib/assetUrl.js";
import "./productForm2026/admin-product-form-2026.css";
import "./categoryForm2026/admin-category-form-2026.css";

const text = (value) => String(value ?? "").trim();

export default function AdminCategoryEditPage() {
  const { id } = useParams();
  const { i18n } = useTranslation("admin");
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const nameRef = useRef(null);
  const [langTick, setLangTick] = useState(0);

  useEffect(() => {
    const sync = () => setLangTick((prev) => prev + 1);
    i18n.on("languageChanged", sync);
    window.addEventListener("adminLanguageChange", sync);
    window.addEventListener("storage", sync);
    return () => {
      i18n.off("languageChanged", sync);
      window.removeEventListener("adminLanguageChange", sync);
      window.removeEventListener("storage", sync);
    };
  }, [i18n]);

  const isId = useMemo(
    () => resolveAdminIsIndonesian(i18n.language),
    [i18n.language, langTick]
  );

  const categoryId = Number(id);
  const isValidId = Number.isFinite(categoryId) && categoryId > 0;

  const categoryQuery = useQuery({
    queryKey: ["admin-category", id],
    queryFn: () => fetchAdminCategory(categoryId),
    enabled: isValidId,
  });

  const parentOptionsQuery = useQuery({
    queryKey: ["admin-categories", "parent-options"],
    queryFn: () => fetchAdminCategories({ page: 1, limit: 500 }),
    staleTime: 5 * 60 * 1000,
  });

  const category = categoryQuery.data?.data || null;
  const parentOptions = parentOptionsQuery.data?.data || [];

  const [form, setForm] = useState(() => createAdminCategoryFormState());
  const [initializedForId, setInitializedForId] = useState(null);
  const [formError, setFormError] = useState("");
  const [imageFileName, setImageFileName] = useState("");
  const [localPreviewUrl, setLocalPreviewUrl] = useState("");
  const [uploadError, setUploadError] = useState("");

  useEffect(() => {
    if (!category || Number(category.id) === initializedForId) return;
    const parentVal =
      category.parentId ?? category.parent_id ?? category.parent?.id ?? "";
    setForm(
      createAdminCategoryFormState({
        name: category.name || "",
        code: category.code || "",
        description: category.description || "",
        icon: category.icon || "",
        parent_id: parentVal ? String(parentVal) : "",
        published: Boolean(category.published ?? true),
      })
    );
    setInitializedForId(Number(category.id));
    setFormError("");
    setUploadError("");
    setImageFileName("");
    setLocalPreviewUrl("");
  }, [category, initializedForId]);

  useEffect(() => {
    if (category) {
      const timer = setTimeout(() => nameRef.current?.focus(), 60);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [category]);

  useEffect(() => {
    return () => {
      if (text(localPreviewUrl).startsWith("blob:")) URL.revokeObjectURL(localPreviewUrl);
    };
  }, [localPreviewUrl]);

  const previewImageUrl =
    localPreviewUrl || (isImagePath(form.icon) ? resolveAssetUrl(form.icon) : "");

  const clearLocalPreview = () => {
    setLocalPreviewUrl((prev) => {
      if (text(prev).startsWith("blob:")) URL.revokeObjectURL(prev);
      return "";
    });
  };

  const uploadMutation = useMutation({
    mutationFn: uploadAdminImage,
    onSuccess: (response) => {
      const url = response?.data?.url || response?.url;
      if (!url) {
        clearLocalPreview();
        setImageFileName("");
        setUploadError(
          isId
            ? "Upload berhasil tetapi URL gambar tidak tersedia."
            : "Upload succeeded but no image URL was returned."
        );
        return;
      }
      setForm((prev) => ({ ...prev, icon: url }));
      clearLocalPreview();
      setUploadError("");
      toast.success(isId ? "Gambar kategori berhasil diunggah." : "Category image uploaded.");
    },
    onError: (error) => {
      clearLocalPreview();
      setImageFileName("");
      setUploadError(
        getAdminCategoryMessage(
          error,
          isId ? "Gagal mengunggah gambar." : "Failed to upload image."
        )
      );
    },
  });

  const updateMutation = useMutation({
    mutationFn: (payload) => updateAdminCategory(categoryId, payload),
    onSuccess: () => {
      invalidateAdminCategorySurfaces(queryClient);
      queryClient.invalidateQueries({ queryKey: ["admin-category", id] });
      toast.success(
        isId ? "Perubahan kategori berhasil disimpan." : "Category updated successfully."
      );
      navigate("/admin/catalog/categories", { replace: true });
    },
    onError: (error) =>
      setFormError(
        getAdminCategoryMessage(
          error,
          isId ? "Gagal memperbarui kategori." : "Failed to update category."
        )
      ),
  });

  const isSubmitting = updateMutation.isPending || uploadMutation.isPending;

  const handleCancel = () => {
    if (isSubmitting) return;
    navigate("/admin/catalog/categories");
  };

  const handleRemoveImage = () => {
    clearLocalPreview();
    setImageFileName("");
    setUploadError("");
    setForm((prev) => ({ ...prev, icon: "" }));
  };

  const handleFileChange = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const validationError = validateAdminCategoryImageFile(file, isId);
    if (validationError) {
      clearLocalPreview();
      setImageFileName("");
      setUploadError(validationError);
      return;
    }
    setUploadError("");
    setImageFileName(file.name || "");
    setLocalPreviewUrl((prev) => {
      if (text(prev).startsWith("blob:")) URL.revokeObjectURL(prev);
      return URL.createObjectURL(file);
    });
    uploadMutation.mutate(file);
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!text(form.name)) {
      setFormError(isId ? "Nama kategori wajib diisi." : "Category name is required.");
      return;
    }
    setFormError("");
    updateMutation.mutate(
      buildAdminCategoryPayload(form, {
        includeEmptyParent: true,
        includeNullables: true,
      })
    );
  };

  const effectiveSlug =
    text(form.code) ||
    generateCategorySlug(form.name) ||
    text(category?.code) ||
    String(categoryId || "");
  const subcategoriesHref = category
    ? `/admin/catalog/categories/${encodeURIComponent(String(category.id))}/${encodeURIComponent(
        generateCategorySlug(category.code || category.name) || `category-${category.id}`
      )}/subcategories`
    : "/admin/catalog/categories";
  const storefrontCategoryHref = `/shop?category=${encodeURIComponent(effectiveSlug)}`;

  const syncSummaryCard = category ? (
    <section className="acf26-panel rounded-2xl border p-5 shadow-sm space-y-3">
      <div className="flex items-center gap-2">
        <Store className="h-4 w-4 text-[#034c85] dark:text-sky-400" />
        <h3 className="text-sm font-extrabold acf26-heading">
          {isId ? "Sinkronisasi 3 Sisi" : "3-Side Sync Impact"}
        </h3>
      </div>

      <div className="grid gap-2">
        <div className="ace26-sync-row">
          <span className="inline-flex items-center gap-1.5 acf26-subtext">
            <Package className="h-3.5 w-3.5" />
            {isId ? "Produk Terkait" : "Assigned Products"}
          </span>
          <strong>{Number(category.productCount || 0).toLocaleString()}</strong>
        </div>

        <div className="ace26-sync-row">
          <span className="inline-flex items-center gap-1.5 acf26-subtext">
            <Layers3 className="h-3.5 w-3.5" />
            {isId ? "Subkategori" : "Subcategories"}
          </span>
          <strong>{Number(category.childrenCount || 0).toLocaleString()}</strong>
        </div>

        <div className="ace26-sync-row">
          <span className="inline-flex items-center gap-1.5 acf26-subtext">
            <FolderTree className="h-3.5 w-3.5" />
            {isId ? "Sisi Seller & Pembeli" : "Seller & Buyer View"}
          </span>
          <strong className={form.published ? "text-[#034c85] dark:text-sky-300" : "acf26-subtext"}>
            {form.published ? (isId ? "Tampil Aktif" : "Published") : isId ? "Draf" : "Hidden"}
          </strong>
        </div>
      </div>

      <div className="pt-1 space-y-2">
        <Link to={subcategoriesHref} className="ace26-sync-link">
          <FolderTree className="h-3.5 w-3.5" />
          <span>{isId ? "Kelola Subkategori" : "Manage Subcategories"}</span>
        </Link>
        {form.published ? (
          <a
            href={storefrontCategoryHref}
            target="_blank"
            rel="noreferrer"
            className="ace26-sync-link"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span>{isId ? "Pratinjau di Katalog /shop" : "Preview in /shop Catalog"}</span>
          </a>
        ) : null}
      </div>
    </section>
  ) : null;

  return (
    <div className="apf26-shell acf26-shell">
      <header className="acf26-header-wrap">
        <div>
          <span className="acf26-mode-pill is-edit">
            {isId ? "Mode Edit" : "Edit Mode"}
          </span>
          <h1 className="mt-2 text-xl sm:text-2xl font-black tracking-tight acf26-heading">
            {isId ? "Edit Kategori" : "Edit Category"}
            {category?.name ? ` — ${category.name}` : ""}
          </h1>
          <nav className="acf26-breadcrumb" aria-label="Breadcrumb">
            <Link to="/admin/catalog/products">{isId ? "Katalog" : "Catalog"}</Link>
            <ChevronRight size={14} />
            <Link to="/admin/catalog/categories">{isId ? "Kategori" : "Categories"}</Link>
            <ChevronRight size={14} />
            <span>{category?.name || `#${id}`}</span>
          </nav>
        </div>

        <button
          type="button"
          className="acf26-btn-secondary inline-flex h-10 items-center gap-2 rounded-xl px-4 text-xs font-bold transition cursor-pointer"
          onClick={handleCancel}
          disabled={isSubmitting}
        >
          <ArrowLeft size={15} />
          <span>{isId ? "Kembali ke Daftar" : "Back to Categories"}</span>
        </button>
      </header>

      <main className="acf26-content">
        <div className="acf26-layout">
          {!isValidId ? (
            <div className="acf26-panel rounded-2xl border p-6 text-center space-y-3">
              <p className="text-sm font-bold text-rose-600 dark:text-rose-400">
                {isId ? "ID kategori tidak valid." : "Invalid category identifier."}
              </p>
              <Link
                to="/admin/catalog/categories"
                className="acf26-btn-secondary inline-flex h-10 items-center justify-center rounded-xl px-4 text-xs font-bold"
              >
                {isId ? "Kembali ke Kategori" : "Back to Categories"}
              </Link>
            </div>
          ) : categoryQuery.isLoading ? (
            <div className="acf26-panel rounded-2xl border p-10 text-center text-sm acf26-subtext">
              {isId ? "Memuat detail kategori..." : "Loading category details..."}
            </div>
          ) : categoryQuery.isError || !category ? (
            <div className="acf26-panel rounded-2xl border p-6 text-center space-y-3">
              <p className="text-sm font-bold text-rose-600 dark:text-rose-400">
                {getAdminCategoryMessage(
                  categoryQuery.error,
                  isId ? "Kategori tidak ditemukan." : "Category not found."
                )}
              </p>
              <Link
                to="/admin/catalog/categories"
                className="acf26-btn-secondary inline-flex h-10 items-center justify-center rounded-xl px-4 text-xs font-bold"
              >
                {isId ? "Kembali ke Kategori" : "Back to Categories"}
              </Link>
            </div>
          ) : (
            <CategoryFormPanel
              formId="category-edit-form"
              layoutMode="page"
              editing={category}
              form={form}
              setForm={setForm}
              parentOptions={parentOptions}
              parentOptionsLoading={parentOptionsQuery.isLoading}
              previewImageUrl={previewImageUrl}
              imageFileName={imageFileName}
              uploadPending={uploadMutation.isPending}
              uploadError={uploadError}
              onFileChange={handleFileChange}
              onRemoveImage={handleRemoveImage}
              onCancel={handleCancel}
              onSubmit={handleSubmit}
              isSubmitting={isSubmitting}
              formError={formError}
              nameRef={nameRef}
              formClassName="acf26-form-body"
              footerClassName="acf26-footer"
              extraSidebarContent={syncSummaryCard}
            />
          )}
        </div>
      </main>
    </div>
  );
}
