import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { getStoreSettings } from "../api/storeCustomizationPublic.ts";
import {
  getCachedClientLogoUrl,
  getCachedStoreBranding,
  setCachedStoreBranding,
  getCachedStoreSettings,
  setCachedStoreSettings,
} from "../lib/branding.js";

const getEmptyBranding = () => ({
  clientLogoUrl: getCachedClientLogoUrl(),
  adminLogoUrl: "",
  sellerLogoUrl: "",
  adminLoginHeroUrl: "",
  adminForgotPasswordHeroUrl: "",
  adminCreateAccountHeroUrl: "",
  workspaceBrandName: "TP PRENEURS",
});

export default function useStoreBranding(options = {}) {
  const query = useQuery({
    queryKey: ["store-settings", "public", "branding"],
    queryFn: getStoreSettings,
    staleTime: 10_000,
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
    retry: 1,
    placeholderData: () => getCachedStoreSettings(),
    ...options,
  });

  const liveBranding = query.data?.data?.storeSettings?.branding;

  useEffect(() => {
    if (query.data && !query.isPlaceholderData) {
      setCachedStoreSettings(query.data);
      if (liveBranding) {
        setCachedStoreBranding(liveBranding);
      }
    }
  }, [query.data, query.isPlaceholderData, liveBranding]);

  return {
    ...query,
    branding: liveBranding || getCachedStoreBranding() || getEmptyBranding(),
  };
}
