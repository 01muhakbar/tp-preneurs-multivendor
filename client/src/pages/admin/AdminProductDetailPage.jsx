import { useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import toast from "react-hot-toast";
import {
  approveAdminProductReview,
  deleteAdminProduct,
  duplicateAdminProduct,
  fetchAdminProduct,
  requestAdminProductRevision,
  toggleAdminProductPublish,
} from "../../lib/adminApi.js";
import { useAuth } from "../../auth/useAuth.js";
import { can } from "../../constants/permissions.js";
import AdminProductDetail2026View from "./productDetail2026/AdminProductDetail2026View.jsx";
import {
  getDuplicatedProductId,
  normalizeAdminProductDetail2026,
} from "./productDetail2026/adminProductDetail2026Adapter.js";

const productListPath = "/admin/catalog/products";

const errorMessage = (error, fallback) =>
  error?.response?.data?.message || error?.message || fallback;

export default function AdminProductDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { i18n } = useTranslation("admin");
  const isId = String(i18n.language || "").toLowerCase().startsWith("id");
  const { user } = useAuth() || {};
  const detailKey = useMemo(() => ["admin", "products", "detail", String(id || "")], [id]);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [revisionDialogOpen, setRevisionDialogOpen] = useState(false);

  const permissions = useMemo(
    () => ({
      canUpdate: can(user, "PRODUCTS_UPDATE"),
      canDelete: can(user, "PRODUCTS_DELETE"),
    }),
    [user]
  );

  const detailQuery = useQuery({
    queryKey: detailKey,
    queryFn: () => fetchAdminProduct(id),
    enabled: Boolean(id),
    retry: 1,
  });

  const product = useMemo(
    () => normalizeAdminProductDetail2026(detailQuery.data),
    [detailQuery.data]
  );

  const invalidateProductQueries = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["admin", "products"] }),
      queryClient.invalidateQueries({ queryKey: ["admin-products"] }),
      queryClient.invalidateQueries({ queryKey: ["admin-product", String(id || "")] }),
      queryClient.invalidateQueries({ queryKey: ["seller2026", "products"] }),
      queryClient.invalidateQueries({ queryKey: ["seller2026", "product-detail"] }),
      queryClient.invalidateQueries({ queryKey: ["seller", "products"] }),
      queryClient.invalidateQueries({ queryKey: ["sellerProducts"] }),
      queryClient.invalidateQueries({ queryKey: ["storefront", "products"] }),
      queryClient.invalidateQueries({ queryKey: ["storefront", "product"] }),
      queryClient.invalidateQueries({ queryKey: ["public-products"] }),
      queryClient.invalidateQueries({ queryKey: ["products"] }),
      queryClient.invalidateQueries({ queryKey: detailKey }),
    ]);
  };

  const publishMutation = useMutation({
    mutationFn: ({ productId, published }) =>
      toggleAdminProductPublish(productId, published),
    onSuccess: async (_payload, variables) => {
      toast.success(
        variables.published
          ? isId
            ? "Produk berhasil ditayangkan."
            : "Product published."
          : isId
            ? "Produk disembunyikan dari etalase."
            : "Product unpublished."
      );
      await invalidateProductQueries();
    },
    onError: (error) =>
      toast.error(
        errorMessage(
          error,
          isId ? "Gagal memperbarui status publikasi." : "Failed to update the publication status."
        )
      ),
  });

  const approveMutation = useMutation({
    mutationFn: approveAdminProductReview,
    onSuccess: async () => {
      toast.success(
        isId
          ? "Pengajuan produk disetujui. Produk kini aktif dan siap ditayangkan."
          : "Product review approved. Product is active and ready to publish."
      );
      await invalidateProductQueries();
    },
    onError: (error) =>
      toast.error(
        errorMessage(
          error,
          isId ? "Gagal menyetujui pengajuan produk." : "Failed to approve product review."
        )
      ),
  });

  const duplicateMutation = useMutation({
    mutationFn: duplicateAdminProduct,
    onSuccess: async (payload) => {
      const duplicatedId = getDuplicatedProductId(payload);
      toast.success(
        isId ? "Produk berhasil diduplikasi sebagai draf baru." : "Product duplicated as a new draft."
      );
      await invalidateProductQueries();
      if (duplicatedId) {
        navigate(`${productListPath}/${encodeURIComponent(String(duplicatedId))}`);
      }
    },
    onError: (error) =>
      toast.error(
        errorMessage(error, isId ? "Gagal menduplikasi produk." : "Failed to duplicate product.")
      ),
  });

  const revisionMutation = useMutation({
    mutationFn: ({ productId, note }) => requestAdminProductRevision(productId, note),
    onSuccess: async () => {
      setRevisionDialogOpen(false);
      toast.success(
        isId ? "Permintaan revisi telah dikirim ke Seller." : "Revision request sent to the seller."
      );
      await invalidateProductQueries();
    },
    onError: (error) =>
      toast.error(
        errorMessage(
          error,
          isId ? "Gagal mengirim permintaan revisi." : "Failed to request a product revision."
        )
      ),
  });

  const deleteMutation = useMutation({
    mutationFn: deleteAdminProduct,
    onSuccess: async (payload) => {
      setDeleteDialogOpen(false);
      await invalidateProductQueries();
      if (payload?.archived) {
        toast.success(
          payload?.message ||
            (isId
              ? "Produk diarsipkan (disembunyikan) karena sudah memiliki riwayat transaksi/ulasan."
              : "Product was archived (hidden) because it has order or review history.")
        );
        return;
      }
      toast.success(isId ? "Produk berhasil dihapus." : "Product deleted.");
      navigate(productListPath, { replace: true });
    },
    onError: (error) => {
      setDeleteDialogOpen(false);
      toast.error(
        errorMessage(error, isId ? "Gagal menghapus produk." : "Failed to delete product.")
      );
    },
  });

  const requireUpdate = (callback) => {
    if (!permissions.canUpdate) {
      toast.error(
        isId
          ? "Anda tidak memiliki izin untuk memperbarui produk."
          : "You do not have permission to update products."
      );
      return;
    }
    callback();
  };

  const requireDelete = (callback) => {
    if (!permissions.canDelete) {
      toast.error(
        isId
          ? "Anda tidak memiliki izin untuk menghapus produk."
          : "You do not have permission to delete products."
      );
      return;
    }
    callback();
  };

  const encodedId = encodeURIComponent(String(product?.id ?? id ?? ""));
  const editPath = `${productListPath}/${encodedId}/edit`;
  const operation = {
    busy:
      publishMutation.isPending ||
      approveMutation.isPending ||
      duplicateMutation.isPending ||
      revisionMutation.isPending ||
      deleteMutation.isPending,
    label: publishMutation.isPending
      ? isId
        ? "Memperbarui status publikasi…"
        : "Updating publication status…"
      : approveMutation.isPending
        ? isId
          ? "Menyetujui produk…"
          : "Approving product…"
        : duplicateMutation.isPending
          ? isId
            ? "Menduplikasi produk…"
            : "Duplicating product…"
          : revisionMutation.isPending
            ? isId
              ? "Mengirim permintaan revisi…"
              : "Sending revision request…"
            : deleteMutation.isPending
              ? isId
                ? "Menghapus produk…"
                : "Deleting product…"
              : "",
  };

  const actions = {
    onRetry: () => detailQuery.refetch(),
    onBack: () => navigate(productListPath),
    onEdit: () => requireUpdate(() => navigate(editPath)),
    onManageVariants: () => requireUpdate(() => navigate(`${editPath}#variants`)),
    onManageInventory: () => requireUpdate(() => navigate(`${editPath}#pricing-stock`)),
    onViewStore: () => {
      if (!product?.slug || !product?.storefrontVisible) {
        toast.error(
          isId
            ? "Produk ini belum tayang di etalase publik (pastikan status Aktif, Dipublikasi, dan terhubung ke toko aktif)."
            : "This product is not currently visible on the public storefront."
        );
        return;
      }
      window.open(`/product/${encodeURIComponent(product.slug)}`, "_blank", "noopener,noreferrer");
    },
    onTogglePublish: () =>
      requireUpdate(() =>
        publishMutation.mutate({ productId: product.id, published: !product.published })
      ),
    onApprove: () =>
      requireUpdate(() => {
        if (product.submissionStatus !== "submitted") {
          toast.error(
            isId
              ? "Hanya produk Seller berstatus Menunggu Review yang dapat disetujui."
              : "Only submitted seller products can be approved."
          );
          return;
        }
        approveMutation.mutate(product.id);
      }),
    onDuplicate: () => requireUpdate(() => duplicateMutation.mutate(product.id)),
    onRequestRevision: () =>
      requireUpdate(() => {
        if (product.submissionStatus !== "submitted") {
          toast.error(
            isId
              ? "Hanya produk Seller berstatus Menunggu Review yang dapat diminta revisi."
              : "Only submitted seller products can be moved into revision."
          );
          return;
        }
        setRevisionDialogOpen(true);
      }),
    onConfirmRevision: (noteText) =>
      requireUpdate(() => {
        const normalizedNote = String(noteText || "").trim();
        if (!normalizedNote) {
          toast.error(
            isId ? "Catatan revisi wajib diisi." : "A revision note is required."
          );
          return;
        }
        revisionMutation.mutate({ productId: product.id, note: normalizedNote });
      }),
    onDelete: () => requireDelete(() => setDeleteDialogOpen(true)),
    onConfirmDelete: () => requireDelete(() => deleteMutation.mutate(product.id)),
  };

  return (
    <AdminProductDetail2026View
      product={product}
      loading={detailQuery.isLoading}
      error={
        detailQuery.isError
          ? errorMessage(
              detailQuery.error,
              isId ? "Gagal memuat detail produk." : "Failed to load product details."
            )
          : ""
      }
      permissions={permissions}
      operation={operation}
      actions={actions}
      deleteDialogOpen={deleteDialogOpen}
      onCloseDeleteDialog={() => setDeleteDialogOpen(false)}
      revisionDialogOpen={revisionDialogOpen}
      onCloseRevisionDialog={() => setRevisionDialogOpen(false)}
    />
  );
}
