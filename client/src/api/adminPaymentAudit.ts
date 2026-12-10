import { api } from "./axios";
import type { PaymentCollectionDto } from "./paymentCollectionDto";

type StatusMeta = {
  code?: string;
  label?: string;
  tone?: string;
  description?: string | null;
  isFinal?: boolean;
};

type ReviewMeta = {
  code?: string;
  label?: string;
  tone?: string;
};

export type AdminPaymentAuditListItem = {
  orderId: number;
  orderNumber: string;
  invoiceNo: string;
  compactOrderNo?: string;
  checkoutMode: string;
  buyerName: string;
  buyerEmail?: string | null;
  buyerPhone?: string | null;
  totalStores: number;
  stores?: Array<{
    id: number;
    name: string;
    slug?: string | null;
    phone?: string | null;
    whatsapp?: string | null;
  }>;
  grandTotal: number;
  orderStatus: string;
  orderStatusMeta?: StatusMeta;
  paymentStatus: string;
  paymentStatusMeta?: StatusMeta;
  splitStatus?: string;
  proofReviewStatus?: string;
  hasMismatch?: boolean;
  risk?: string;
  createdAt?: string | null;
  updatedAt?: string | null;
  collection?: PaymentCollectionDto;
  collectionRail?: string | null;
  claimState?: string | null;
  attemptStatus?: string | null;
  paymentUrl?: string | null;
  callbackState?: string | null;
  manualReviewReason?: string | null;
  counts: {
    paidSuborders: number;
    pendingSuborders: number;
    unpaidSuborders: number;
    rejectedPayments: number;
  };
  operationalCounts?: {
    paidSuborders: number;
    pendingSuborders: number;
    unpaidSuborders: number;
    rejectedPayments: number;
    shipmentLaneSuborders?: number;
    finalNegativeSuborders?: number;
  };
};

export type AdminPaymentAuditListResponse = {
  success: boolean;
  data: {
    items: AdminPaymentAuditListItem[];
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
    summary?: Record<string, number>;
    storeOptions?: Array<{ id: number; name: string; slug?: string | null }>;
    lastSyncedAt?: string | null;
    filters: {
      search?: string;
      paymentStatus?: string;
      reviewStatus?: string;
      checkoutMode?: string;
      storeId?: number | null;
      risk?: string;
    };
  };
};

const asRecord = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};

const asNumber = (value: unknown, fallback = 0) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const getListPayload = (payload: unknown) => {
  const envelope = asRecord(payload);
  const dataEnvelope = asRecord(envelope.data);
  const source = dataEnvelope.data ?? envelope.data ?? payload;
  const sourceRecord = asRecord(source);

  if (Array.isArray(source)) {
    return { items: source, meta: sourceRecord };
  }

  for (const key of ["items", "rows", "orders", "auditRows", "payments"]) {
    if (Array.isArray(sourceRecord[key])) {
      return { items: sourceRecord[key] as AdminPaymentAuditListItem[], meta: sourceRecord };
    }
  }

  return { items: [] as AdminPaymentAuditListItem[], meta: sourceRecord };
};

const normalizeListResponse = (payload: unknown) => {
  const { items, meta } = getListPayload(payload);
  const metaRecord = {
    ...asRecord(meta.pagination),
    ...asRecord(meta.meta),
    ...meta,
  };
  const page = Math.max(1, asNumber(metaRecord.page ?? metaRecord.currentPage, 1));
  const pageSize = Math.max(1, asNumber(metaRecord.pageSize ?? metaRecord.perPage ?? metaRecord.limit, 10));
  const total = Math.max(0, asNumber(metaRecord.total ?? metaRecord.count, items.length));
  const totalPages = Math.max(
    1,
    asNumber(metaRecord.totalPages ?? metaRecord.pages, Math.ceil(total / pageSize) || 1)
  );

  return {
    items,
    total,
    page,
    pageSize,
    totalPages,
    summary: asRecord(metaRecord.summary),
    storeOptions: Array.isArray(metaRecord.storeOptions) ? metaRecord.storeOptions : [],
    lastSyncedAt: typeof metaRecord.lastSyncedAt === "string" ? metaRecord.lastSyncedAt : null,
    filters: asRecord(metaRecord.filters),
  };
};

export type AdminPaymentAuditDetailResponse = {
  success: boolean;
  data: {
    parent: {
      orderId: number;
      orderNumber: string;
      invoiceNo: string;
      checkoutMode: string;
      paymentStatus: string;
      paymentStatusMeta?: StatusMeta;
      orderStatus: string;
      orderStatusMeta?: StatusMeta;
      paymentMethod?: string | null;
      customerName: string;
      customerPhone?: string | null;
      customerAddress?: string | null;
      buyer?: {
        id?: number | null;
        name: string;
        email?: string | null;
        role?: string | null;
      } | null;
      summary: {
        totalItems: number;
        subtotalAmount: number;
        shippingAmount: number;
        serviceFeeAmount: number;
        grandTotal: number;
      };
      collection?: PaymentCollectionDto;
      collectionRail?: string | null;
      claimState?: string | null;
      attemptStatus?: string | null;
      paymentUrl?: string | null;
      callbackState?: string | null;
      manualReviewReason?: string | null;
      createdAt?: string | null;
      updatedAt?: string | null;
    };
    counts: {
      paidSuborders: number;
      pendingSuborders: number;
      unpaidSuborders: number;
      rejectedPayments: number;
    };
    split: {
      orderId: number;
      ref: string;
      invoiceNo: string;
      checkoutMode: string;
      paymentStatus: string;
      orderStatus: string;
      paymentMethod?: string | null;
      createdAt?: string | null;
      summary: {
        totalItems: number;
        subtotalAmount: number;
        shippingAmount: number;
        serviceFeeAmount: number;
        grandTotal: number;
      };
      groups: Array<{
        legacy?: boolean;
        storeId?: number | null;
        storeName: string;
        storeSlug?: string | null;
        suborderId?: number | null;
        suborderNumber?: string | null;
        subtotalAmount: number;
        shippingAmount: number;
        serviceFeeAmount: number;
        totalAmount: number;
        paymentMethod?: string | null;
        paymentStatus: string;
        fulfillmentStatus: string;
        paymentProfileStatus: string;
        paymentAvailable: boolean;
        warning?: string | null;
        items: Array<{
          id?: number | null;
          productId: number;
          productName: string;
          slug?: string;
          qty: number;
          price: number;
          lineTotal: number;
        }>;
        payment?: {
          id: number;
          internalReference: string;
          externalReference?: string | null;
          paymentChannel: string;
          paymentType: string;
          amount: number;
          qrImageUrl?: string | null;
          qrPayload?: string | null;
          status: string;
          expiresAt?: string | null;
          paidAt?: string | null;
          proofSubmitted?: boolean;
          proof?: {
            id: number;
            proofImageUrl: string;
            senderName: string;
            senderBankOrWallet: string;
            transferAmount: number;
            transferTime?: string | null;
            note?: string | null;
            reviewNote?: string | null;
            reviewStatus: string;
            reviewedByUserId?: number | null;
            reviewedByName?: string | null;
            uploadedByUserId?: number | null;
            uploadedByName?: string | null;
            reviewedAt?: string | null;
            createdAt?: string | null;
          } | null;
        } | null;
      }>;
    };
    suborders: Array<{
      suborderId: number;
      suborderNumber: string;
      store: {
        id?: number | null;
        ownerUserId?: number | null;
        name: string;
        slug?: string | null;
        status?: string | null;
      };
      subtotalAmount: number;
      shippingAmount: number;
      serviceFeeAmount: number;
      totalAmount: number;
      paymentMethod: string;
      paymentStatus: string;
      paymentStatusMeta?: StatusMeta;
      fulfillmentStatus: string;
      fulfillmentStatusMeta?: StatusMeta;
      paidAt?: string | null;
      collection?: PaymentCollectionDto;
      collectionRail?: string | null;
      claimState?: string | null;
      attemptStatus?: string | null;
      paymentUrl?: string | null;
      callbackState?: string | null;
      manualReviewReason?: string | null;
      shippingStatus?: string | null;
      shippingStatusMeta?: StatusMeta;
      latestTrackingEvent?: {
        status?: string | null;
        statusMeta?: StatusMeta | null;
        note?: string | null;
        happenedAt?: string | null;
      } | null;
      operationalTruth?: {
        payment?: {
          status?: string;
          statusMeta?: StatusMeta;
          settlementStatus?: string;
          settlementStatusMeta?: StatusMeta;
        };
        shipment?: {
          status?: string;
          statusMeta?: StatusMeta;
          blockedReason?: string | null;
          isBlockedByPayment?: boolean;
        };
        bridge?: {
          currentLane?: string;
          paymentToShipment?: string;
          shipmentBlocked?: boolean;
          shipmentBlockedReason?: string | null;
        };
        finality?: {
          isFinal?: boolean;
          isFinalNegative?: boolean;
        };
        statusSummary?: StatusMeta & {
          lane?: string;
        };
      } | null;
      paymentProfile?: {
        id: number;
        providerCode: string;
        paymentType: string;
        accountName: string;
        merchantName: string;
        merchantId?: string | null;
        isActive: boolean;
        verificationStatus: string;
        instructionText?: string | null;
      } | null;
      items: Array<{
        id: number;
        productId: number;
        productName: string;
        slug?: string;
        sku?: string | null;
        qty: number;
        price: number;
        totalPrice: number;
      }>;
      payments: Array<{
        id: number;
        internalReference: string;
        externalReference?: string | null;
        paymentChannel: string;
        paymentType: string;
        amount: number;
        status: string;
        statusMeta?: StatusMeta;
        qrImageUrl?: string | null;
        qrPayload?: string | null;
        expiresAt?: string | null;
        paidAt?: string | null;
        collection?: PaymentCollectionDto;
        collectionRail?: string | null;
        claimState?: string | null;
        attemptStatus?: string | null;
        paymentUrl?: string | null;
        callbackState?: string | null;
        manualReviewReason?: string | null;
        proofSubmitted?: boolean;
        proof?: {
          id: number;
          proofImageUrl: string;
          senderName: string;
          senderBankOrWallet: string;
          transferAmount: number;
          transferTime?: string | null;
          note?: string | null;
          reviewNote?: string | null;
          reviewStatus: string;
          reviewMeta?: ReviewMeta;
          reviewedByUserId?: number | null;
          reviewedByName?: string | null;
          uploadedByUserId?: number | null;
          uploadedByName?: string | null;
          reviewedAt?: string | null;
          createdAt?: string | null;
        } | null;
        logs?: Array<{
          id: number;
          oldStatus?: string | null;
          oldStatusMeta?: StatusMeta | null;
          newStatus: string;
          newStatusMeta?: StatusMeta | null;
          actorType: string;
          actorId?: number | null;
          actorName?: string | null;
          note?: string | null;
          createdAt?: string | null;
        }>;
      }>;
    }>;
  };
};

export const fetchAdminPaymentAudit = async (params: Record<string, unknown>) => {
  const { data } = await api.get<AdminPaymentAuditListResponse>("/admin/payments/audit", {
    params,
  });
  return normalizeListResponse(data);
};

export const fetchAdminPaymentAuditDetail = async (orderId: string | number) => {
  const { data } = await api.get<AdminPaymentAuditDetailResponse>(
    `/admin/payments/audit/${encodeURIComponent(String(orderId))}`
  );
  return data?.data ?? null;
};

export const reconcileAdminPaymentAudit = async (
  orderId: string | number,
  payload?: { note?: string }
) => {
  const { data } = await api.post<AdminPaymentAuditDetailResponse>(
    `/admin/payments/audit/${encodeURIComponent(String(orderId))}/reconcile`,
    payload || {}
  );
  return data?.data ?? null;
};

export const confirmAdminDirectPaySession = async (
  sessionId: string | number,
  payload?: { note?: string }
) => {
  const { data } = await api.post(
    `/payments/direct/admin/sessions/${encodeURIComponent(String(sessionId))}/confirm`,
    payload || {}
  );
  return data?.data ?? data;
};
