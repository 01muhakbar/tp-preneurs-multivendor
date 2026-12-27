import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { ArrowLeft, ChevronRight } from "lucide-react";
import {
  createAdminCategory,
  fetchAdminCategories,
  uploadAdminImage,
} from "../../lib/adminApi.js";
import {
  buildAdminCategoryPayload,
  CategoryFormPanel,
  createAdminCategoryFormState,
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

export default function AdminCategoryCreatePage() {
  const { i18n } = useTranslation("admin");
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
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

  const parentId = text(searchParams.get("parentId"));
  const [form, setForm] = useState(() =>
    createAdminCategoryFormState({ parent_id: parentId })
  );
  const [formError, setFormError] = useState("");
  const [imageFileName, setImageFileName] = useState("");
  const [localPreviewUrl, setLocalPreviewUrl] = useState("");
  const [uploadError, setUploadError] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => nameRef.current?.focus(), 50);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    setForm((prev) => ({ ...prev, parent_id: parentId }));
  }, [parentId]);

  useEffect(() => {
    return () => {
      if (text(localPreviewUrl).startsWith("blob:")) URL.revokeObjectURL(localPreviewUrl);
    };
  }, [localPreviewUrl]);

  const parentOptionsQuery = useQuery({
    queryKey: ["admin-categories", "parent-options"],
    queryFn: () => fetchAdminCategories({ page: 1, limit: 500 }),
    staleTime: 5 * 60 * 1000,
  });

  const parentOptions = parentOptionsQuery.data?.data || [];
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
            : "Upload succeeded but no URL was returned."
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

  const createMutation = useMutation({
    mutationFn: createAdminCategory,
    onSuccess: () => {
      invalidateAdminCategorySurfaces(queryClient);
      toast.success(isId ? "Kategori baru berhasil dibuat." : "Category created.");
      navigate("/admin/catalog/categories", { replace: true });
    },
    onError: (error) =>
      setFormError(
        getAdminCategoryMessage(
          error,
          isId ? "Gagal membuat kategori." : "Failed to create category."
        )
      ),
  });

  const isSubmitting = createMutation.isPending || uploadMutation.isPending;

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
    createMutation.mutate(buildAdminCategoryPayload(form));
  };

  return (
    <div className="apf26-shell acf26-shell">
      <header className="acf26-header-wrap">
        <div>
          <span className="acf26-mode-pill is-create">
            {isId ? "Tambah Baru" : "Create New"}
          </span>
          <h1 className="mt-2 text-xl sm:text-2xl font-black tracking-tight acf26-heading">
            {isId ? "Tambah Kategori" : "Add Category"}
          </h1>
          <nav className="acf26-breadcrumb" aria-label="Breadcrumb">
            <Link to="/admin/catalog/products">{isId ? "Katalog" : "Catalog"}</Link>
            <ChevronRight size={14} />
            <Link to="/admin/catalog/categories">{isId ? "Kategori" : "Categories"}</Link>
            <ChevronRight size={14} />
            <span>{isId ? "Tambah Kategori" : "Add Category"}</span>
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
          <CategoryFormPanel
            formId="category-create-form"
            layoutMode="page"
            editing={null}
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
          />
        </div>
      </main>
    </div>
  );
}
