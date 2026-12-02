import { Outlet } from "react-router-dom";
import useMaintenanceStatus from "../../hooks/useMaintenanceStatus.ts";
import MaintenanceView from "../common/MaintenanceView.jsx";

export default function MaintenanceRouteGuard({ scope = "client" }) {
  const { clientMaintenance, sellerMaintenance, refetch, isFetching } =
    useMaintenanceStatus();

  const scopeState = scope === "seller" ? sellerMaintenance : clientMaintenance;

  if (scopeState?.enabled) {
    return (
      <MaintenanceView
        scope={scope}
        maintenance={scopeState}
        isRetrying={isFetching}
        onRetry={() => refetch()}
      />
    );
  }

  return <Outlet />;
}
