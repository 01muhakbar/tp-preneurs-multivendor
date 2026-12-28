import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { ChevronRight, X } from "lucide-react";
import { createAdminAttribute } from "../../lib/adminApi.js";
import { AttributeFormPanel } from "../../components/admin/attributes/AttributeModal.jsx";
import "./productForm2026/admin-product-form-2026.css";
import "./attributeForm2026/admin-attribute-form-2026.css";

const invalidateAttributeSurfaces = (queryClient) => {
  queryClient.invalidateQueries({ queryKey: ["admin", "attributes"] });
  queryClient.invalidateQueries({ queryKey: ["admin-product-attributes"] });
  queryClient.invalidateQueries({ queryKey: ["seller2026", "attributes"] });
  queryClient.invalidateQueries({ queryKey: ["seller2026", "product-editor", "attributes"] });
  queryClient.invalidateQueries({ queryKey: ["seller-attributes"] });
  queryClient.invalidateQueries({ queryKey: ["attributes"] });
  queryClient.invalidateQueries({ queryKey: ["product"] });
  queryClient.invalidateQueries({ queryKey: ["storefront", "products"] });
};

export default function AdminAttributeCreatePage() {
  const { t, i18n } = useTranslation("admin");
  const isId =
    String(i18n.language || "").toLowerCase().startsWith("id") ||
    (typeof window !== "undefined" &&
      String(window.localStorage.getItem("adminLanguage") || "").toLowerCase().includes("id"));
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [submitError, setSubmitError] = useState("");

  const createMutation = useMutation({
    mutationFn: createAdminAttribute,
    onSuccess: () => {
      invalidateAttributeSurfaces(queryClient);
      toast.success(
        isId
          ? "Atribut baru berhasil dibuat."
          : t("attributes.Attribute created successfully.", "Attribute created successfully.")
      );
      navigate("/admin/catalog/attributes", { replace: true });
    },
    onError: (error) => {
      setSubmitError(
        error?.response?.data?.message ||
          (isId
            ? "Gagal menyimpan atribut."
            : t("attributes.Failed to save attribute.", "Failed to save attribute."))
      );
    },
  });

  const handleCancel = () => {
    if (createMutation.isPending) return;
    navigate("/admin/catalog/attributes");
  };

  const handleSubmit = (payload) => {
    setSubmitError("");
    createMutation.mutate(payload);
  };

  return (
    <div className="apf26-shell aaf26-shell">
      <header className="apf26-header aaf26-header">
        <div className="min-w-0">
          <h1>{isId ? "Tambah Atribut Baru" : t("attributes.New Attribute", "New Attribute")}</h1>
          <nav className="aaf26-breadcrumb" aria-label="Breadcrumb">
            <span>{isId ? "Katalog" : t("attributes.Catalog", "Catalog")}</span>
            <ChevronRight size={14} />
            <Link to="/admin/catalog/attributes" className="hover:underline">
              {isId ? "Atribut" : t("attributes.Attributes", "Attributes")}
            </Link>
            <ChevronRight size={14} />
            <span>{isId ? "Atribut Baru" : t("attributes.New Attribute", "New Attribute")}</span>
          </nav>
        </div>

        <div className="aaf26-header-actions">
          <button
            type="button"
            className="apf26-close"
            onClick={handleCancel}
            aria-label={isId ? "Tutup" : t("attributes.Close", "Close")}
            disabled={createMutation.isPending}
          >
            <X size={20} />
          </button>
        </div>
      </header>

      <main className="apf26-content aaf26-content">
        <div className="aaf26-layout">
          <AttributeFormPanel
            mode="create"
            attribute={null}
            onSubmit={handleSubmit}
            onCancel={handleCancel}
            isSubmitting={createMutation.isPending}
            submitError={submitError}
            formId="attribute-create-form"
            bodyClassName="aaf26-form-body"
            footerClassName="aaf26-footer"
          />
        </div>
      </main>
    </div>
  );
}
