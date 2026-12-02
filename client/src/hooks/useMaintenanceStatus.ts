import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  getMaintenanceStatus,
  type MaintenanceStatusResponse,
  type PublicMaintenanceScopeState,
  type PublicMaintenanceStatus,
} from "../api/storeCustomizationPublic.ts";

export const MAINTENANCE_EVENT_NAME = "tp:maintenance-mode-triggered";

const DEFAULT_SCOPE: PublicMaintenanceScopeState = {
  enabled: false,
  title: "",
  message: "",
  estimatedEndAt: "",
  supportContact: "",
};

const DEFAULT_MAINTENANCE_STATUS: PublicMaintenanceStatus = {
  client: { ...DEFAULT_SCOPE },
  seller: { ...DEFAULT_SCOPE },
  updatedAt: "",
};

export type MaintenanceEventDetail = {
  scope?: "client" | "seller";
  maintenance?: Partial<PublicMaintenanceScopeState>;
  updatedAt?: string;
};

export function dispatchMaintenanceTriggered(payload?: MaintenanceEventDetail) {
  if (typeof window === "undefined") return;
  try {
    window.dispatchEvent(
      new CustomEvent<MaintenanceEventDetail>(MAINTENANCE_EVENT_NAME, {
        detail: payload || {},
      })
    );
  } catch {
    // ignore browser custom event errors
  }
}

export default function useMaintenanceStatus(options: Record<string, unknown> = {}) {
  const queryClient = useQueryClient();

  const query = useQuery<MaintenanceStatusResponse>({
    queryKey: ["maintenance-status"],
    queryFn: getMaintenanceStatus,
    staleTime: 15_000,
    refetchOnWindowFocus: true,
    retry: 1,
    ...options,
  });

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const handleTriggered = (event: Event) => {
      const detail = (event as CustomEvent<MaintenanceEventDetail>)?.detail || {};
      const scope =
        detail?.scope === "seller"
          ? "seller"
          : detail?.scope === "client"
            ? "client"
            : null;
      const scopeData = detail?.maintenance;
      if (scope && scopeData && typeof scopeData === "object") {
        queryClient.setQueryData<MaintenanceStatusResponse>(
          ["maintenance-status"],
          (prev) => {
            const prevData = prev?.data || DEFAULT_MAINTENANCE_STATUS;
            return {
              success: true,
              data: {
                ...prevData,
                [scope]: {
                  ...DEFAULT_SCOPE,
                  ...scopeData,
                  enabled: true,
                },
                updatedAt: detail?.updatedAt || prevData.updatedAt || "",
              },
            };
          }
        );
      } else {
        queryClient.invalidateQueries({ queryKey: ["maintenance-status"] });
      }
    };

    window.addEventListener(MAINTENANCE_EVENT_NAME, handleTriggered);
    return () => window.removeEventListener(MAINTENANCE_EVENT_NAME, handleTriggered);
  }, [queryClient]);

  const status = query.data?.data || DEFAULT_MAINTENANCE_STATUS;

  return {
    ...query,
    status,
    clientMaintenance: status.client || DEFAULT_SCOPE,
    sellerMaintenance: status.seller || DEFAULT_SCOPE,
  };
}
