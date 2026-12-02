import { api } from "../axios.ts";

export type KycDecision = "approved" | "rejected" | "pending";
export type KycStatus = "none" | "pending" | "approved" | "rejected" | "incomplete";
export type KycPayload = Record<string, any>;

export type KycCompleteness = {
  hasFullName: boolean;
  hasIdentityNumber: boolean;
  hasTaxId: boolean;
  hasAddress: boolean;
  scoreCount: number;
  totalChecks: number;
  isComplete: boolean;
};

export type KycRequest = {
  id: string;
  requestRecordId?: number | null;
  storeId: number | string;
  storeName?: string;
  storeSlug?: string;
  storeStatus?: string;
  owner?: { id: number; name: string; email: string } | null;
  status: KycStatus;
  source?: "request" | "legacy_store";
  data: KycPayload | null;
  verifiedData?: KycPayload | null;
  currentStoreData?: KycPayload | null;
  previousSnapshot?: KycPayload | null;
  completeness?: KycCompleteness;
  submittedAt: string;
  reviewReason?: string | null;
  reviewedAt?: string | null;
  reviewer?: { id: number; name: string; email: string } | null;
  history?: Array<{
    id: number;
    status: string;
    reviewReason?: string | null;
    reviewedAt?: string | null;
    createdAt?: string | null;
  }>;
};

export type AdminKycListResponse = {
  items: KycRequest[];
  summary: {
    total: number;
    pending: number;
    approved: number;
    rejected: number;
    incomplete: number;
  };
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
};

export async function fetchSellerKycRequest(storeId: number | string): Promise<KycRequest> {
  const { data } = await api.get<{ success?: boolean; data?: KycRequest }>(
    `/seller/stores/${storeId}/kyc`
  );
  if (data?.data) return data.data;
  return {
    id: `kyc-store-${storeId}`,
    storeId,
    status: "none",
    data: null,
    submittedAt: new Date().toISOString(),
  };
}

export async function submitSellerKycRequest(
  storeId: number | string,
  payload: KycPayload
): Promise<KycRequest> {
  const { data } = await api.post<{ success?: boolean; data?: KycRequest }>(
    `/seller/stores/${storeId}/kyc`,
    payload
  );
  if (!data?.data) {
    throw new Error("Failed to submit KYC request.");
  }
  return data.data;
}

export async function fetchAdminKycRequests(params: {
  page?: number;
  limit?: number;
  status?: string;
  search?: string;
} = {}): Promise<AdminKycListResponse> {
  const query: Record<string, string | number> = {};
  if (params.page) query.page = params.page;
  if (params.limit) query.limit = params.limit;
  if (params.status && params.status !== "ALL") query.status = params.status;
  if (params.search) query.search = params.search;

  const { data } = await api.get<{ success?: boolean; data?: AdminKycListResponse }>(
    "/admin/kyc-requests",
    { params: query }
  );

  return (
    data?.data || {
      items: [],
      summary: { total: 0, pending: 0, approved: 0, rejected: 0, incomplete: 0 },
      pagination: { page: 1, limit: 15, total: 0, totalPages: 1 },
    }
  );
}

export async function fetchAdminKycDetail(requestId: string): Promise<KycRequest> {
  const { data } = await api.get<{ success?: boolean; data?: KycRequest }>(
    `/admin/kyc-requests/${encodeURIComponent(requestId)}`
  );
  if (!data?.data) {
    throw new Error("KYC audit request not found.");
  }
  return data.data;
}

export async function reviewAdminKycRequest(
  requestId: string,
  decision: KycDecision,
  reason = ""
): Promise<KycRequest> {
  const { data } = await api.post<{ success?: boolean; data?: KycRequest }>(
    `/admin/kyc-requests/${encodeURIComponent(requestId)}/review`,
    { decision, reason }
  );
  if (!data?.data) {
    throw new Error("Failed to save KYC review decision.");
  }
  return data.data;
}
