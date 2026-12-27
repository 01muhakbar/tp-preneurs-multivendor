import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate, useOutletContext } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { getSellerInvitations } from "../../api/sellerInvitations.ts";
import { listSellerWorkspaceStores } from "../../api/sellerWorkspace.ts";
import { fetchStoreMyOrders } from "../../api/storeOrders.ts";
import { listAddresses } from "../../api/userAddresses.ts";
import { fetchUserUnreadNotificationCount } from "../../api/userNotifications.ts";
import {
  enterApprovedStoreWorkspace,
  getCurrentUserStoreApplication,
} from "../../api/userStoreApplications.ts";
import { useAccountAuth } from "../../auth/authDomainHooks.js";
import { getOrderTruthStatus } from "../../utils/orderTruth.js";
import { buildSellerWorkspacePath } from "../../utils/sellerWorkspaceRoute.js";
import {
  presentStoreApplicationStatus,
  presentStoreReadiness,
} from "../../utils/storeOnboardingPresentation.ts";
import AccountDashboard2026View from "./AccountDashboard2026View.jsx";

const isUnauthorized = (error) => Number(error?.response?.status || 0) === 401;

const listOptionalSellerWorkspaceStores = async () => {
  try {
    return await listSellerWorkspaceStores();
  } catch (error) {
    if (isUnauthorized(error)) return [];
    throw error;
  }
};

const getOptionalSellerInvitations = async () => {
  try {
    return await getSellerInvitations();
  } catch (error) {
    if (isUnauthorized(error)) return { items: [], total: 0 };
    throw error;
  }
};

const getOrderDateValue = (order) =>
  order?.createdAt || order?.created_at || order?.orderTime || null;

const getOrderTimestamp = (order) => {
  const value = getOrderDateValue(order);
  if (!value) return 0;
  const time = new Date(value).getTime();
  return Number.isNaN(time) ? 0 : time;
};

const unwrapOrders = (response) => {
  if (Array.isArray(response?.data)) return response.data;
  return Array.isArray(response) ? response : [];
};

const resolveOnboarding = ({ application, sellerStores }) => {
  const ownerStore =
    sellerStores.find((entry) => entry?.access?.isOwner) || sellerStores[0] || null;
  const approvedStoreSlug =
    application?.status === "approved"
      ? String(application?.activation?.storeSlug || "").trim()
      : "";
  const applicationStatus = application
    ? presentStoreApplicationStatus(application.statusMeta, application.status)
    : null;
  const hasStore = Boolean(
    ownerStore ||
      application?.activation?.storeId ||
      approvedStoreSlug
  );
  const readinessStatus = presentStoreReadiness({
    storeStatus: ownerStore?.store?.status || application?.activation?.storeStatus || null,
    hasStore,
    sellerAccessReady: Boolean(application?.activation?.sellerAccessReady || ownerStore),
  });
  const workspaceHref = ownerStore?.store
    ? buildSellerWorkspacePath(ownerStore.store)
    : approvedStoreSlug
      ? buildSellerWorkspacePath(approvedStoreSlug)
      : null;

  return {
    applicationId: application?.id || null,
    hasApplication: Boolean(application),
    status: application?.status || null,
    workflow: application?.workflow || {},
    applicationStatus,
    readinessStatus,
    description:
      application?.revisionNote ||
      application?.rejectReason ||
      applicationStatus?.description ||
      (hasStore
        ? "Your seller access is ready. Review the application details or continue setup."
        : "Complete your store details and submit them for review."),
    completedFields: Number(application?.completeness?.completedFields || 0),
    totalFields: Number(application?.completeness?.totalFields || 0),
    updatedAt:
      application?.updatedAt ||
      application?.reviewedAt ||
      application?.submittedAt ||
      null,
    workspaceHref,
    needsWorkspaceBridge: Boolean(!ownerStore && application?.status === "approved" && application?.id),
  };
};

export default function AccountDashboardPage() {
  const navigate = useNavigate();
  const { i18n } = useTranslation();
  const { refreshSession } = useAccountAuth();
  const { user, dashboardSettingCopy } = useOutletContext() || {};
  const [isOpeningWorkspace, setIsOpeningWorkspace] = useState(false);
  const [workspaceBridgeError, setWorkspaceBridgeError] = useState("");
  const isId =
    String(i18n.language || "").toLowerCase().startsWith("id") ||
    (typeof window !== "undefined" && localStorage.getItem("store_language") === "Indonesia");

  const ordersQuery = useQuery({
    queryKey: ["account", "orders", "my", "dashboard"],
    queryFn: () => fetchStoreMyOrders({ limit: 100 }),
    staleTime: 15_000,
    refetchOnWindowFocus: true,
  });
  const applicationQuery = useQuery({
    queryKey: ["user", "store-application", "current"],
    queryFn: getCurrentUserStoreApplication,
    staleTime: 15_000,
    refetchOnWindowFocus: true,
    retry: false,
  });
  const sellerStoresQuery = useQuery({
    queryKey: ["seller", "workspace", "stores"],
    queryFn: listOptionalSellerWorkspaceStores,
    staleTime: 30_000,
    retry: false,
  });
  const notificationsQuery = useQuery({
    queryKey: ["user", "notifications", "unread-count"],
    queryFn: fetchUserUnreadNotificationCount,
    staleTime: 15_000,
    refetchOnWindowFocus: true,
    retry: false,
  });
  const invitationsQuery = useQuery({
    queryKey: ["seller", "invitations"],
    queryFn: getOptionalSellerInvitations,
    staleTime: 30_000,
    refetchOnWindowFocus: true,
    retry: false,
  });
  const addressesQuery = useQuery({
    queryKey: ["user", "addresses"],
    queryFn: listAddresses,
    staleTime: 30_000,
    retry: false,
  });

  const orderSnapshots = useMemo(
    () =>
      unwrapOrders(ordersQuery.data).map((order) => ({
        order,
        truthStatus: getOrderTruthStatus(order),
      })),
    [ordersQuery.data]
  );
  const recentOrders = useMemo(
    () =>
      [...orderSnapshots]
        .sort((left, right) => getOrderTimestamp(right.order) - getOrderTimestamp(left.order))
        .slice(0, 5),
    [orderSnapshots]
  );
  const stats = useMemo(() => {
    const metaTotal = Number(ordersQuery.data?.meta?.total || 0);
    return {
      total: Math.max(orderSnapshots.length, Number.isFinite(metaTotal) ? metaTotal : 0),
      pending: orderSnapshots.filter(({ truthStatus }) => truthStatus.bucket === "pending")
        .length,
      processing: orderSnapshots.filter(
        ({ truthStatus }) =>
          truthStatus.bucket === "processing" || truthStatus.bucket === "shipping"
      ).length,
      completed: orderSnapshots.filter(({ truthStatus }) => truthStatus.bucket === "complete")
        .length,
    };
  }, [orderSnapshots, ordersQuery.data]);
  const sellerStores = Array.isArray(sellerStoresQuery.data)
    ? sellerStoresQuery.data
    : [];
  const onboarding = resolveOnboarding({
    application: applicationQuery.data || null,
    sellerStores,
  });
  const invitationItems = Array.isArray(invitationsQuery.data?.items)
    ? invitationsQuery.data.items
    : [];

  const handleOpenWorkspace = async () => {
    setWorkspaceBridgeError("");
    if (!onboarding.workspaceHref) {
      navigate("/seller/store-application");
      return;
    }
    if (!onboarding.applicationId) {
      navigate(onboarding.workspaceHref);
      return;
    }
    setIsOpeningWorkspace(true);
    try {
      const handoff = await enterApprovedStoreWorkspace(onboarding.applicationId);
      await refreshSession({}, "seller");
      navigate(handoff.redirectTo || onboarding.workspaceHref);
    } catch {
      setWorkspaceBridgeError(
        isId
          ? "Gagal membuka Ruang Kerja Penjual otomatis. Silakan masuk melalui Login Seller."
          : "Could not open Seller Workspace automatically. Please sign in via Seller Login."
      );
      navigate("/seller/login");
    } finally {
      setIsOpeningWorkspace(false);
    }
  };

  const nonBlockingErrors = [
    workspaceBridgeError,
    ordersQuery.isError
      ? isId
        ? "Pesanan terbaru sementara tidak dapat dimuat."
        : "Recent orders could not be loaded."
      : "",
    applicationQuery.isError || sellerStoresQuery.isError
      ? isId
        ? "Status pendaftaran toko sementara tidak dapat dimuat."
        : "Store application status could not be loaded."
      : "",
    notificationsQuery.isError
      ? isId
        ? "Jumlah notifikasi sementara tidak tersedia."
        : "Notification count is temporarily unavailable."
      : "",
    invitationsQuery.isError
      ? isId
        ? "Jumlah undangan toko sementara tidak tersedia."
        : "Invitation count is temporarily unavailable."
      : "",
    addressesQuery.isError
      ? isId
        ? "Jumlah alamat sementara tidak tersedia."
        : "Address count is temporarily unavailable."
      : "",
  ].filter(Boolean);

  return (
    <AccountDashboard2026View
      user={user}
      dashboardSettingCopy={dashboardSettingCopy}
      stats={stats}
      recentOrders={recentOrders}
      onboarding={onboarding}
      onOpenWorkspace={handleOpenWorkspace}
      isOpeningWorkspace={isOpeningWorkspace}
      notificationCount={Number(notificationsQuery.data || 0)}
      invitationCount={invitationItems.filter((item) => item?.isActionable).length}
      addressCount={Array.isArray(addressesQuery.data) ? addressesQuery.data.length : 0}
      isOrdersLoading={ordersQuery.isLoading}
      isOnboardingLoading={applicationQuery.isLoading || sellerStoresQuery.isLoading}
      errors={nonBlockingErrors}
    />
  );
}
