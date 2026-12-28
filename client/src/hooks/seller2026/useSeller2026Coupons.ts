import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { listSellerCoupons } from "../../api/sellerCoupons.ts";
import {
  archiveSeller2026Coupon,
  bulkSeller2026Coupons,
  createSeller2026Coupon,
  importSeller2026Coupons,
  setSeller2026CouponStatus,
  updateSeller2026Coupon,
  type Seller2026CouponPayload,
} from "../../api/seller2026/coupons.mutations.ts";
import {
  adaptSeller2026Coupons,
  emptySeller2026Coupons,
} from "../../api/seller2026/catalog.adapter.ts";

export type Seller2026CouponsQuery = {
  search?: string;
  status?: string;
  type?: string;
  page?: number;
  limit?: number;
};

type UseSeller2026CouponsOptions = {
  enabled?: boolean;
  permissions?: {
    canCreate?: boolean;
    canUpdate?: boolean;
    canDelete?: boolean;
    canManageStatus?: boolean;
  };
};

export function useSeller2026Coupons(
  storeId: number | string | null | undefined,
  query: Seller2026CouponsQuery = {},
  options: UseSeller2026CouponsOptions = {}
) {
  const enabled = Boolean(storeId) && options.enabled !== false;
  const queryClient = useQueryClient();
  const permissionCanCreate = Boolean(options.permissions?.canCreate);
  const permissionCanUpdate = Boolean(options.permissions?.canUpdate);
  const permissionCanDelete = Boolean(options.permissions?.canDelete);
  const permissionCanManageStatus = Boolean(options.permissions?.canManageStatus);
  const invalidateCoupons = () => {
    void Promise.all([
      queryClient.invalidateQueries({ queryKey: ["seller2026", "coupons"] }),
      queryClient.invalidateQueries({ queryKey: ["seller", "coupons"] }),
      queryClient.invalidateQueries({ queryKey: ["admin-coupons"] }),
      queryClient.invalidateQueries({ queryKey: ["admin-coupon-meta"] }),
      queryClient.invalidateQueries({ queryKey: ["store-coupons"] }),
      queryClient.invalidateQueries({ queryKey: ["storefront", "coupons"] }),
      queryClient.invalidateQueries({ queryKey: ["storefront", "home-page-coupons"] }),
    ]);
  };
  const couponsQuery = useQuery({
    queryKey: ["seller2026", "coupons", storeId],
    queryFn: () => listSellerCoupons(storeId as number | string),
    enabled,
    retry: false,
  });
  const governance = couponsQuery.data?.governance;
  const canCreate = Boolean(governance?.sellerCanCreate || permissionCanCreate);
  const canUpdate = Boolean(governance?.sellerCanEdit || permissionCanUpdate);
  const canManageStatus = Boolean(
    governance?.sellerCanManageStatus || permissionCanManageStatus
  );
  const canDelete = Boolean(canManageStatus || permissionCanDelete);

  const data = useMemo(() => {
    const effectivePermissions = {
      canCreate,
      canUpdate,
      canDelete,
      canManageStatus,
    };
    const adapted =
      enabled || couponsQuery.data
        ? adaptSeller2026Coupons(couponsQuery.data, effectivePermissions)
        : {
          ...emptySeller2026Coupons,
          permissions: effectivePermissions,
        };
    const search = String(query.search || "").trim().toLowerCase();
    const status = String(query.status || "all");
    const type = String(query.type || "all");
    const coupons = adapted.coupons.filter((item) => {
      const matchesSearch = search
        ? `${item.code} ${item.title} ${item.description}`.toLowerCase().includes(search)
        : true;
      const matchesStatus = status === "all" ? true : item.status === status;
      const matchesType = type === "all" ? true : item.type === type;
      return matchesSearch && matchesStatus && matchesType;
    });
    const allCoupons = adapted.coupons;
    const expired = allCoupons.filter((item) => item.status === "expired").length;
    const inactive = allCoupons.filter((item) => item.status === "inactive").length;
    const scheduled = allCoupons.filter((item) => item.status === "scheduled").length;

    return {
      ...adapted,
      allCoupons,
      coupons,
      summary: {
        ...adapted.summary,
        total: allCoupons.length,
        active: allCoupons.filter((item) => item.status === "active").length,
        inactive,
        expired,
        scheduled,
        archived: allCoupons.filter((item) => item.isArchived).length,
        needsAttention: expired + allCoupons.filter((item) => item.code === "NO-CODE" || item.isPlatformCoupon).length,
      },
    };
  }, [
    canCreate,
    canDelete,
    canManageStatus,
    canUpdate,
    couponsQuery.data,
    enabled,
    query.search,
    query.status,
    query.type,
  ]);

  const createMutation = useMutation({
    mutationFn: async (payload: Seller2026CouponPayload) => {
      if (!enabled || !storeId || !canCreate) throw new Error("Coupon create is not available.");
      const result = await createSeller2026Coupon({ storeId, payload });
      if (!result.ok) throw result.error;
      return result.data;
    },
    onSuccess: invalidateCoupons,
  });
  const updateMutation = useMutation({
    mutationFn: async ({ couponId, payload }: { couponId: number | string; payload: Seller2026CouponPayload }) => {
      if (!enabled || !storeId || !canUpdate) throw new Error("Coupon update is not available.");
      const result = await updateSeller2026Coupon({ storeId, couponId, payload });
      if (!result.ok) throw result.error;
      return result.data;
    },
    onSuccess: invalidateCoupons,
  });
  const statusMutation = useMutation({
    mutationFn: async ({ couponId, active }: { couponId: number | string; active: boolean }) => {
      if (!enabled || !storeId || !canManageStatus) throw new Error("Coupon status change is not available.");
      const result = await setSeller2026CouponStatus({ storeId, couponId, active });
      if (!result.ok) throw result.error;
      return result.data;
    },
    onSuccess: invalidateCoupons,
  });
  const archiveMutation = useMutation({
    mutationFn: async (couponId: number | string) => {
      if (!enabled || !storeId || !canDelete) throw new Error("Coupon archive is not available.");
      const result = await archiveSeller2026Coupon({ storeId, couponId });
      if (!result.ok) throw result.error;
      return result.data;
    },
    onSuccess: invalidateCoupons,
  });
  const importMutation = useMutation({
    mutationFn: async (file: File) => {
      if (!enabled || !storeId || !canCreate) throw new Error("Coupon import is not available.");
      const result = await importSeller2026Coupons({ storeId, file });
      if (!result.ok) throw result.error;
      return result.data;
    },
    onSuccess: invalidateCoupons,
  });
  const bulkMutation = useMutation({
    mutationFn: async ({
      action,
      ids,
    }: {
      action: "activate" | "deactivate" | "delete";
      ids: Array<number | string>;
    }) => {
      if (!enabled || !storeId || !canManageStatus) {
        throw new Error("Bulk coupon action is not available.");
      }
      const result = await bulkSeller2026Coupons({ storeId, action, ids });
      if (!result.ok) throw result.error;
      return result.data;
    },
    onSuccess: invalidateCoupons,
  });

  return {
    data,
    isLoading: couponsQuery.isLoading,
    isError: couponsQuery.isError,
    error: couponsQuery.error,
    refetch: couponsQuery.refetch,
    creating: createMutation.isPending,
    updatingId: updateMutation.isPending ? updateMutation.variables?.couponId || null : null,
    statusChangingId: statusMutation.isPending ? statusMutation.variables?.couponId || null : null,
    deletingId: archiveMutation.isPending ? archiveMutation.variables || null : null,
    importing: importMutation.isPending,
    bulking: bulkMutation.isPending,
    mutationError:
      createMutation.error ||
      updateMutation.error ||
      statusMutation.error ||
      archiveMutation.error ||
      importMutation.error ||
      bulkMutation.error,
    createCoupon: createMutation.mutateAsync,
    updateCoupon: updateMutation.mutateAsync,
    changeCouponStatus: statusMutation.mutateAsync,
    deleteOrArchiveCoupon: archiveMutation.mutateAsync,
    importCoupons: importMutation.mutateAsync,
    bulkActionCoupons: bulkMutation.mutateAsync,
    canCreate,
    canUpdate,
    canDelete,
    canManageStatus,
  };
}
