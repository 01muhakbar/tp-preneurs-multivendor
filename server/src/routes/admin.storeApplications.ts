import { Op } from "sequelize";
import { Router } from "express";
import { z } from "zod";
import { Store, StoreApplication, User } from "../models/index.js";
import {
  buildStoreApplicationCompleteness,
  buildStoreApplicationMutationMetadata,
  canTransitionStoreApplicationStatus,
  normalizeStoreApplicationSnapshots,
} from "../services/storeApplication.js";
import {
  provisionApprovedStoreApplication,
  StoreApplicationActivationError,
} from "../services/storeApplicationActivation.js";

const router = Router();

const LISTABLE_STATUSES = new Set([
  "draft",
  "submitted",
  "under_review",
  "revision_requested",
  "approved",
  "rejected",
  "cancelled",
]);

const applicationInclude = [
  {
    model: User,
    as: "applicantUser",
    attributes: ["id", "name", "email", "phoneNumber", "role", "status"],
    required: false,
  },
  {
    model: User,
    as: "reviewedByUser",
    attributes: ["id", "name", "email", "role"],
    required: false,
  },
];

const approveSchema = z
  .object({
    internalAdminNote: z.string().trim().max(4_000).nullable().optional(),
  })
  .strict();

const revisionRequestSchema = z
  .object({
    revisionNote: z.string().trim().min(4).max(4_000),
    revisionSummary: z.string().trim().max(2_000).nullable().optional(),
    internalAdminNote: z.string().trim().max(4_000).nullable().optional(),
  })
  .strict();

const rejectSchema = z
  .object({
    rejectReason: z.string().trim().min(4).max(4_000),
    internalAdminNote: z.string().trim().max(4_000).nullable().optional(),
  })
  .strict();

const getAttr = (row: any, key: string) =>
  row?.getDataValue?.(key) ?? row?.get?.(key) ?? row?.dataValues?.[key] ?? row?.[key];

const toIsoString = (value: unknown) => {
  if (!value) return null;
  const parsed = new Date(String(value));
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
};

const toText = (value: unknown) => {
  const normalized = String(value || "").trim();
  return normalized || null;
};

const textOrFallback = (value: unknown, fallback = "") => {
  const normalized = String(value || "").trim();
  return normalized || fallback;
};

const toNumber = (value: unknown) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const normalizeObject = (value: unknown) => {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, any>;
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return {};
    try {
      const parsed = JSON.parse(trimmed);
      return parsed && typeof parsed === "object" && !Array.isArray(parsed)
        ? (parsed as Record<string, any>)
        : {};
    } catch {
      return {};
    }
  }
  return {};
};

const getInternalMetadata = (application: any) =>
  normalizeObject(getAttr(application, "internalMetadata"));

const getAdminReviewMetadata = (application: any) =>
  normalizeObject(getInternalMetadata(application)?.adminReview);

const getActivationMetadata = (application: any) =>
  normalizeObject(getInternalMetadata(application)?.activation);

const maskAccountNumber = (value: unknown) => {
  const digits = String(value || "").replace(/\s+/g, "");
  if (!digits) return null;
  if (digits.length <= 4) return digits;
  return `${"*".repeat(Math.max(digits.length - 4, 2))}${digits.slice(-4)}`;
};

const normalizeComparableText = (value: unknown) =>
  String(value || "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();

const normalizeComparablePhone = (value: unknown) => {
  const digits = String(value || "").replace(/\D+/g, "");
  if (!digits) return "";
  if (digits.startsWith("62")) return `0${digits.slice(2)}`;
  if (digits.startsWith("8")) return `0${digits}`;
  return digits;
};

const normalizeAssetEntry = (value: unknown, fallbackKey?: string) => {
  if (!value) return null;
  if (typeof value === "string") {
    const url = toText(value);
    if (!url) return null;
    return {
      key: fallbackKey || "asset",
      url,
      fileName: null,
      mimeType: null,
      size: null,
      uploadedAt: null,
    };
  }
  if (typeof value === "object" && !Array.isArray(value)) {
    const obj = value as Record<string, any>;
    const url = toText(obj.url || obj.src || obj.href);
    if (!url) return null;
    return {
      key: fallbackKey || toText(obj.key) || "asset",
      url,
      fileName: toText(obj.fileName || obj.name),
      mimeType: toText(obj.mimeType || obj.type),
      size: toNumber(obj.size),
      uploadedAt: toText(obj.uploadedAt),
    };
  }
  return null;
};

const buildApplicantIdentityMatch = (application: any, applicantUser: any) => {
  const snapshots = normalizeStoreApplicationSnapshots(application);
  const accountName = toText(getAttr(applicantUser, "name"));
  const accountEmail = toText(getAttr(applicantUser, "email"));
  const accountPhone = toText(getAttr(applicantUser, "phoneNumber"));
  const identityName = toText(snapshots.ownerIdentitySnapshot.fullName);
  const identityEmail = toText(snapshots.ownerIdentitySnapshot.email);
  const identityPhone =
    toText(snapshots.ownerIdentitySnapshot.phoneNumber) ||
    toText(snapshots.operationalAddressSnapshot.phoneNumber);

  const normAccountPhone = normalizeComparablePhone(accountPhone);
  const normIdentityPhone = normalizeComparablePhone(identityPhone);

  const matches = [
    {
      key: "name",
      label: "Account name vs identity name",
      matched: Boolean(
        accountName &&
          identityName &&
          normalizeComparableText(accountName) === normalizeComparableText(identityName)
      ),
      accountValue: accountName,
      applicationValue: identityName,
    },
    {
      key: "email",
      label: "Account email vs application email",
      matched: Boolean(
        accountEmail &&
          identityEmail &&
          normalizeComparableText(accountEmail) === normalizeComparableText(identityEmail)
      ),
      accountValue: accountEmail,
      applicationValue: identityEmail,
    },
    {
      key: "phone",
      label: "Account phone vs application phone",
      matched: Boolean(
        normAccountPhone &&
          normIdentityPhone &&
          normAccountPhone === normIdentityPhone
      ),
      accountValue: accountPhone,
      applicationValue: identityPhone,
    },
  ];

  const matchedCount = matches.filter((entry) => entry.matched).length;
  const totalComparable = matches.filter(
    (entry) => entry.accountValue || entry.applicationValue
  ).length;

  return {
    matchedCount,
    totalComparable,
    summaryLabel:
      totalComparable === 0
        ? "No comparable identity fields"
        : matchedCount === totalComparable
          ? "Exact match"
          : matchedCount === 0
            ? "No match"
            : "Partial match",
    fields: matches,
  };
};

const buildAdminActionGovernance = (application: any) => {
  const status = textOrFallback(getAttr(application, "status"), "draft");
  const canReview = ["submitted", "under_review"].includes(status);

  return {
    canApprove: canReview && canTransitionStoreApplicationStatus(status as any, "approved"),
    canRequestRevision:
      canReview && canTransitionStoreApplicationStatus(status as any, "revision_requested"),
    canReject: canReview && canTransitionStoreApplicationStatus(status as any, "rejected"),
    boundaryNote:
      "Approval provisions a seller store boundary and owner membership. Public storefront visibility stays gated by Store.status and backend operational readiness.",
  };
};

const serializeStatusMeta = (application: any) => {
  const status = textOrFallback(getAttr(application, "status"), "draft");
  const labelMap: Record<string, string> = {
    draft: "Draft",
    submitted: "Submitted",
    under_review: "Under review",
    revision_requested: "Revision requested",
    approved: "Approved",
    rejected: "Rejected",
    cancelled: "Cancelled",
  };
  const toneMap: Record<string, string> = {
    draft: "stone",
    submitted: "amber",
    under_review: "sky",
    revision_requested: "rose",
    approved: "emerald",
    rejected: "rose",
    cancelled: "stone",
  };

  return {
    code: status,
    label: labelMap[status] || "Draft",
    tone: toneMap[status] || "stone",
  };
};

const serializeCurrentStepMeta = (application: any) => {
  const currentStep = textOrFallback(getAttr(application, "currentStep"), "owner_identity");
  const labelMap: Record<string, string> = {
    owner_identity: "Owner identity",
    store_information: "Store information",
    operational_address: "Operational address",
    payout_payment: "Payment profile",
    compliance: "Compliance",
    review: "Review",
  };

  return {
    code: currentStep,
    label: labelMap[currentStep] || "Owner identity",
  };
};

const serializeAdminStoreApplicationDetail = (application: any) => {
  if (!application) return null;

  const applicantUser = application?.applicantUser ?? application?.get?.("applicantUser") ?? null;
  const reviewedByUser =
    application?.reviewedByUser ?? application?.get?.("reviewedByUser") ?? null;
  const snapshots = normalizeStoreApplicationSnapshots(application);
  const completeness = buildStoreApplicationCompleteness(application);
  const metadata = getInternalMetadata(application);
  const onboarding = normalizeObject(metadata.sellerOnboarding2026);
  const adminReview = getAdminReviewMetadata(application);
  const activation = getActivationMetadata(application);
  const applicantIdentityMatch = buildApplicantIdentityMatch(application, applicantUser);
  const accountStatus = textOrFallback(getAttr(applicantUser, "status"), "active");

  return {
    id: Number(getAttr(application, "id") || 0),
    status: textOrFallback(getAttr(application, "status"), "draft"),
    statusMeta: serializeStatusMeta(application),
    currentStep: textOrFallback(getAttr(application, "currentStep"), "owner_identity"),
    currentStepMeta: serializeCurrentStepMeta(application),
    applicant: {
      userId: Number(getAttr(application, "applicantUserId") || 0),
      accountName: toText(getAttr(applicantUser, "name")),
      accountEmail: toText(getAttr(applicantUser, "email")),
      accountPhone: toText(getAttr(applicantUser, "phoneNumber")),
      accountRole: toText(getAttr(applicantUser, "role")),
      accountStatus,
      identityMatch: applicantIdentityMatch,
    },
    ownerIdentity: {
      fullName: toText(snapshots.ownerIdentitySnapshot.fullName),
      operationalContactName: toText(snapshots.ownerIdentitySnapshot.operationalContactName),
      identityType: toText(snapshots.ownerIdentitySnapshot.identityType),
      identityNumber: toText(snapshots.complianceSnapshot?.identityNumber),
      identityLegalName: toText(snapshots.ownerIdentitySnapshot.identityLegalName),
      birthDate: toText(snapshots.ownerIdentitySnapshot.birthDate),
      residentialAddress: toText(onboarding.residentialAddress),
      country: toText(onboarding.ownerCountry) || "Indonesia",
      province: toText(onboarding.ownerProvince),
      city: toText(onboarding.ownerCity),
      subdistrict: toText(onboarding.ownerSubdistrict),
      postalCode: toText(onboarding.ownerPostalCode),
    },
    storeInformation: {
      storeName: toText(snapshots.storeInformationSnapshot.storeName),
      storeSlug: toText(snapshots.storeInformationSnapshot.storeSlug),
      storeCategory: toText(snapshots.storeInformationSnapshot.storeCategory),
      description: toText(snapshots.storeInformationSnapshot.description),
      sellerType: toText(snapshots.storeInformationSnapshot.sellerType),
      isSelfProduced: Boolean(snapshots.storeInformationSnapshot.isSelfProduced),
      initialProductCount: toNumber(snapshots.storeInformationSnapshot.initialProductCount),
    },
    operationalVerification: {
      contactName: toText(snapshots.operationalAddressSnapshot.contactName),
      phoneNumber: toText(snapshots.operationalAddressSnapshot.phoneNumber),
      addressLine1: toText(snapshots.operationalAddressSnapshot.addressLine1),
      addressLine2: toText(snapshots.operationalAddressSnapshot.addressLine2),
      province: toText(snapshots.operationalAddressSnapshot.province),
      city: toText(snapshots.operationalAddressSnapshot.city),
      district: toText(snapshots.operationalAddressSnapshot.district),
      postalCode: toText(snapshots.operationalAddressSnapshot.postalCode),
      country: toText(snapshots.operationalAddressSnapshot.country),
      addressNotes: toText(snapshots.operationalAddressSnapshot.notes),
      fullAddress: [
        toText(snapshots.operationalAddressSnapshot.addressLine1),
        toText(snapshots.operationalAddressSnapshot.addressLine2),
        toText(snapshots.operationalAddressSnapshot.district),
        toText(snapshots.operationalAddressSnapshot.city),
        toText(snapshots.operationalAddressSnapshot.province),
        toText(snapshots.operationalAddressSnapshot.postalCode),
        toText(snapshots.operationalAddressSnapshot.country),
      ]
        .filter(Boolean)
        .join(", "),
    },
    financialVerification: {
      providerCode: toText(snapshots.payoutPaymentSnapshot.providerCode),
      paymentType: toText(snapshots.payoutPaymentSnapshot.paymentType),
      accountName: toText(snapshots.payoutPaymentSnapshot.accountName),
      merchantName: toText(snapshots.payoutPaymentSnapshot.merchantName),
      merchantId: toText(snapshots.payoutPaymentSnapshot.merchantId),
      qrisImageUrl: toText(snapshots.payoutPaymentSnapshot.qrisImageUrl),
      qrisPayload: toText(snapshots.payoutPaymentSnapshot.qrisPayload),
      instructionText: toText(snapshots.payoutPaymentSnapshot.instructionText),
      sellerNote: toText(snapshots.payoutPaymentSnapshot.sellerNote),
      payoutMethod: toText(snapshots.payoutPaymentSnapshot.payoutMethod),
      accountHolderName: toText(snapshots.payoutPaymentSnapshot.accountHolderName),
      bankChannel: toText(snapshots.payoutPaymentSnapshot.bankName),
      accountNumberMasked: maskAccountNumber(snapshots.payoutPaymentSnapshot.accountNumber),
      accountHolderMatchesIdentity: Boolean(
        snapshots.payoutPaymentSnapshot.accountHolderMatchesIdentity
      ),
      taxId: toText(snapshots.complianceSnapshot.taxId),
    },
    complianceRisk: {
      productTypes: toText(snapshots.complianceSnapshot.productTypes),
      brandOwnershipType: toText(snapshots.complianceSnapshot.brandOwnershipType),
      authenticityConfirmed: Boolean(snapshots.complianceSnapshot.authenticityConfirmed),
      prohibitedGoodsConfirmed: Boolean(
        snapshots.complianceSnapshot.prohibitedGoodsConfirmed
      ),
      websiteUrl: toText(snapshots.complianceSnapshot.websiteUrl),
      socialMediaUrl: toText(snapshots.complianceSnapshot.socialMediaUrl),
      supportEmail: toText(snapshots.complianceSnapshot.supportEmail),
      supportPhone: toText(snapshots.complianceSnapshot.supportPhone),
      additionalNotes: toText(snapshots.complianceSnapshot.notes),
    },
    assetsAndDocuments: {
      storeLogo: normalizeAssetEntry(onboarding.storeLogo, "storeLogo"),
      storeBanner: normalizeAssetEntry(onboarding.storeBanner, "storeBanner"),
      qrisImage:
        normalizeAssetEntry(onboarding.paymentQrisImage, "qrisImage") ||
        normalizeAssetEntry(snapshots.payoutPaymentSnapshot.qrisImageUrl, "qrisImage"),
      documents: Object.entries(normalizeObject(onboarding.documents))
        .map(([docKey, docValue]) => normalizeAssetEntry(docValue, docKey))
        .filter(Boolean),
    },
    workflowSummary: {
      applicationStatus: textOrFallback(getAttr(application, "status"), "draft"),
      currentStep: textOrFallback(getAttr(application, "currentStep"), "owner_identity"),
      completeness,
      submittedAt: toIsoString(getAttr(application, "submittedAt")),
      reviewedAt: toIsoString(getAttr(application, "reviewedAt")),
      reviewedBy: reviewedByUser
        ? {
            id: Number(getAttr(reviewedByUser, "id") || 0) || null,
            name: textOrFallback(getAttr(reviewedByUser, "name")),
            email: toText(getAttr(reviewedByUser, "email")),
          }
        : null,
      revisionNote: toText(getAttr(application, "revisionNote")),
      rejectReason: toText(getAttr(application, "rejectReason")),
      internalAdminNote: toText(adminReview.internalAdminNote),
      revisionSummary: toText(adminReview.revisionSummary),
      actionGovernance: buildAdminActionGovernance(application),
      activation: {
        storeId: toNumber(activation.storeId),
        storeSlug: toText(activation.storeSlug),
        storeStatus: toText(activation.storeStatus),
        ownerMembershipId: toNumber(activation.ownerMembershipId),
        ownerMembershipStatus: toText(activation.ownerMembershipStatus),
        sellerAccessReady: Boolean(activation.sellerAccessReady),
        provisionedAt: toText(activation.provisionedAt),
        provisionedMode: toText(activation.provisionedMode),
        paymentProfileRequestId: toNumber(activation.paymentProfileRequestId),
        paymentProfileRequestStatus: toText(activation.paymentProfileRequestStatus),
        paymentProfileHandoffSource: toText(activation.paymentProfileHandoffSource),
      },
    },
    reviewSummary: {
      revisionNote: toText(getAttr(application, "revisionNote")),
      rejectReason: toText(getAttr(application, "rejectReason")),
      internalAdminNote: toText(adminReview.internalAdminNote),
      revisionSummary: toText(adminReview.revisionSummary),
    },
    contract: {
      sourceOfTruth: "store_application_admin_review",
      notes: [
        "Admin review reads normalized snapshots from the store application orchestration layer.",
        "Approve provisions the existing Store + StoreMember domain without creating a parallel seller system.",
        "Internal admin note stays private to admin review and is not exposed on public storefront flows.",
      ],
    },
    metadata: {
      submittedCount: Number(metadata?.submittedCount || 0),
      lastSubmittedAt: toText(metadata?.lastSubmittedAt),
      lastResubmittedAt: toText(metadata?.lastResubmittedAt),
      createdFrom: toText(metadata?.createdFrom),
    },
    createdAt: toIsoString(getAttr(application, "createdAt")),
    updatedAt: toIsoString(getAttr(application, "updatedAt")),
  };
};

const serializeAdminStoreApplicationListItem = (application: any) => {
  const detail = serializeAdminStoreApplicationDetail(application);
  if (!detail) return null;

  return {
    id: detail.id,
    status: detail.status,
    statusMeta: detail.statusMeta,
    currentStep: detail.currentStep,
    currentStepMeta: detail.currentStepMeta,
    applicant: {
      userId: detail.applicant.userId,
      accountName: detail.applicant.accountName,
      accountEmail: detail.applicant.accountEmail,
      accountPhone: detail.applicant.accountPhone,
      identityMatch: {
        matchedCount: detail.applicant.identityMatch.matchedCount,
        totalComparable: detail.applicant.identityMatch.totalComparable,
        summaryLabel: detail.applicant.identityMatch.summaryLabel,
      },
    },
    storeInformation: {
      storeName: detail.storeInformation.storeName,
      storeSlug: detail.storeInformation.storeSlug,
      storeCategory: detail.storeInformation.storeCategory,
      sellerType: detail.storeInformation.sellerType,
    },
    completeness: detail.workflowSummary.completeness,
    submittedAt: detail.workflowSummary.submittedAt,
    reviewedAt: detail.workflowSummary.reviewedAt,
    reviewedBy: detail.workflowSummary.reviewedBy,
    reviewSummary: {
      revisionNote: detail.workflowSummary.revisionNote,
      rejectReason: detail.workflowSummary.rejectReason,
      internalAdminNote: detail.workflowSummary.internalAdminNote,
    },
    actionGovernance: detail.workflowSummary.actionGovernance,
    createdAt: detail.createdAt,
    updatedAt: detail.updatedAt,
  };
};

const sendNotFound = (res: any) =>
  res.status(404).json({
    success: false,
    code: "STORE_APPLICATION_NOT_FOUND",
    message: "Store application not found.",
  });

const loadStoreApplicationById = async (applicationId: number) =>
  StoreApplication.findByPk(applicationId, {
    include: applicationInclude as any,
  });

const buildAdminReviewMetadata = (
  application: any,
  input: {
    action: "approved" | "revision_requested" | "rejected";
    internalAdminNote?: string | null;
    revisionSummary?: string | null;
  }
) => {
  const currentMetadata = getInternalMetadata(application);
  const currentAdminReview = getAdminReviewMetadata(application);

  return buildStoreApplicationMutationMetadata(currentMetadata, {
    adminReview: {
      ...currentAdminReview,
      internalAdminNote:
        input.internalAdminNote !== undefined
          ? input.internalAdminNote || null
          : currentAdminReview.internalAdminNote || null,
      revisionSummary:
        input.revisionSummary !== undefined
          ? input.revisionSummary || null
          : currentAdminReview.revisionSummary || null,
      lastAction: input.action,
      lastActionAt: new Date().toISOString(),
    },
  });
};

router.get("/store-applications", async (req, res) => {
  try {
    const page = Math.max(Number(req.query.page || 1) || 1, 1);
    const limit = Math.min(Math.max(Number(req.query.limit || 10) || 10, 1), 100);
    const statusParam = textOrFallback(req.query.status);
    const completenessParam = textOrFallback(req.query.completeness).toLowerCase();
    const searchParam = textOrFallback(req.query.search).toLowerCase();

    const allRows = await StoreApplication.findAll({
      include: applicationInclude as any,
      order: [
        ["submittedAt", "DESC"],
        ["updatedAt", "DESC"],
        ["id", "DESC"],
      ],
    });

    const serializedAll = allRows
      .map((row: any) => serializeAdminStoreApplicationListItem(row))
      .filter((item): item is NonNullable<typeof item> => Boolean(item));

    const countsByStatus: Record<string, number> = {
      all: serializedAll.length,
      draft: 0,
      submitted: 0,
      under_review: 0,
      revision_requested: 0,
      approved: 0,
      rejected: 0,
      cancelled: 0,
    };

    let globalNeedsAction = 0;
    let globalVerified = 0;
    let globalApproved = 0;

    for (const item of serializedAll) {
      const st = String(item.status || "draft").toLowerCase();
      if (Object.prototype.hasOwnProperty.call(countsByStatus, st)) {
        countsByStatus[st] += 1;
      }
      if (["submitted", "under_review", "revision_requested"].includes(st)) {
        globalNeedsAction += 1;
      }
      if (item.completeness?.isComplete) {
        globalVerified += 1;
      }
      if (st === "approved") {
        globalApproved += 1;
      }
    }

    const filtered = serializedAll.filter((item) => {
      const st = String(item.status || "draft").toLowerCase();
      if (statusParam && LISTABLE_STATUSES.has(statusParam) && st !== statusParam) {
        return false;
      }
      if (completenessParam === "complete" && !item.completeness?.isComplete) {
        return false;
      }
      if (completenessParam === "incomplete" && item.completeness?.isComplete) {
        return false;
      }
      if (
        completenessParam === "needs_action" &&
        !["submitted", "under_review", "revision_requested"].includes(st)
      ) {
        return false;
      }
      if (searchParam) {
        const haystack = [
          `#${item.id}`,
          String(item.id),
          item.applicant?.accountName,
          item.applicant?.accountEmail,
          item.applicant?.accountPhone,
          item.storeInformation?.storeName,
          item.storeInformation?.storeSlug,
          item.storeInformation?.storeCategory,
          item.reviewedBy?.name,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(searchParam)) return false;
      }
      return true;
    });

    const total = filtered.length;
    const totalPages = Math.max(Math.ceil(total / limit), 1);
    const safePage = Math.min(page, totalPages);
    const offset = (safePage - 1) * limit;
    const paginatedItems = filtered.slice(offset, offset + limit);

    return res.json({
      success: true,
      data: paginatedItems,
      meta: {
        page: safePage,
        limit,
        total,
        totalAll: serializedAll.length,
        totalPages,
        statusFilter: statusParam || null,
        completenessFilter: completenessParam || null,
        search: searchParam || null,
        needsAction: globalNeedsAction,
        verified: globalVerified,
        approved: globalApproved,
        ready: globalApproved,
        countsByStatus,
      },
    });
  } catch (error) {
    console.error("[admin.store-applications:list] error", error);
    return res.status(500).json({
      success: false,
      message: "Failed to load store applications.",
    });
  }
});

router.get("/store-applications/:applicationId", async (req, res) => {
  try {
    const applicationId = Number(req.params.applicationId);
    if (!Number.isInteger(applicationId) || applicationId <= 0) {
      return res.status(400).json({
        success: false,
        code: "INVALID_STORE_APPLICATION_ID",
        message: "Invalid store application id.",
      });
    }

    const application = await loadStoreApplicationById(applicationId);
    if (!application) return sendNotFound(res);

    const detail: any = serializeAdminStoreApplicationDetail(application);
    if (detail) {
      const applicantUserId = Number(detail.applicant?.userId || 0);
      const storeIdFromMeta = Number(detail.workflowSummary?.activation?.storeId || 0);
      const isApproved = String(detail.status || "").toLowerCase() === "approved";

      let liveStore = null;
      if (storeIdFromMeta > 0) {
        liveStore = await Store.findByPk(storeIdFromMeta);
      }
      if (!liveStore && applicantUserId > 0) {
        liveStore = await Store.findOne({ where: { ownerUserId: applicantUserId } as any });
      }

      if (liveStore) {
        const serializedStore = {
          id: Number(liveStore.id),
          name: String(liveStore.name || ""),
          slug: String(liveStore.slug || ""),
          status: String(liveStore.status || "INACTIVE").toUpperCase(),
          ownerIdentity: (liveStore as any).ownerIdentity || null,
          businessDetails: (liveStore as any).businessDetails || null,
        };

        if (isApproved || storeIdFromMeta > 0) {
          detail.workflowSummary.activation.storeId = serializedStore.id;
          detail.workflowSummary.activation.storeSlug = serializedStore.slug;
          detail.workflowSummary.activation.storeStatus = serializedStore.status;
          detail.liveStore = serializedStore;
        } else {
          // Do NOT overwrite readiness activation on unapproved applications; expose separately as informational context
          detail.existingOwnerStore = serializedStore;
        }
      }
    }

    return res.json({
      success: true,
      data: detail,
    });
  } catch (error) {
    console.error("[admin.store-applications:detail] error", error);
    return res.status(500).json({
      success: false,
      message: "Failed to load the store application detail.",
    });
  }
});

router.patch("/store-applications/:applicationId/activate-store", async (req, res) => {
  try {
    const applicationId = Number(req.params.applicationId);
    if (!Number.isInteger(applicationId) || applicationId <= 0) {
      return res.status(400).json({ success: false, message: "Invalid application id." });
    }
    const application = await loadStoreApplicationById(applicationId);
    if (!application) return sendNotFound(res);

    const currentStatus = textOrFallback(getAttr(application, "status"), "draft").toLowerCase();
    if (currentStatus !== "approved") {
      return res.status(409).json({
        success: false,
        code: "STORE_APPLICATION_NOT_APPROVED",
        message: "Only approved store applications can activate a store.",
      });
    }

    const applicantUserId = Number(getAttr(application, "applicantUserId") || 0);
    const meta = getInternalMetadata(application);
    const storeIdFromMeta = Number(meta?.activation?.storeId || 0);

    let store = storeIdFromMeta > 0 ? await Store.findByPk(storeIdFromMeta) : null;
    if (!store && applicantUserId > 0) {
      store = await Store.findOne({ where: { ownerUserId: applicantUserId } as any });
    }
    if (!store) {
      return res.status(404).json({ success: false, message: "No store found linked to this application." });
    }

    await store.update({ status: "ACTIVE" } as any);

    if (meta?.activation) {
      meta.activation.storeStatus = "ACTIVE";
      await application.update({ internalMetadata: meta } as any);
    }

    return res.json({
      success: true,
      message: "Store successfully activated.",
      store: {
        id: store.id,
        name: store.name,
        slug: store.slug,
        status: "ACTIVE",
      },
    });
  } catch (error) {
    console.error("[admin.store-applications:activate-store] error", error);
    return res.status(500).json({ success: false, message: "Failed to activate store." });
  }
});

router.patch("/store-applications/:applicationId/approve", async (req, res) => {
  try {
    const applicationId = Number(req.params.applicationId);
    const adminUserId = Number((req as any).user?.id || 0);
    if (!Number.isInteger(applicationId) || applicationId <= 0) {
      return res.status(400).json({
        success: false,
        code: "INVALID_STORE_APPLICATION_ID",
        message: "Invalid store application id.",
      });
    }
    if (!Number.isInteger(adminUserId) || adminUserId <= 0) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }

    const parsed = approveSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        code: "INVALID_STORE_APPLICATION_REVIEW_PAYLOAD",
        message: "Invalid admin review payload.",
        errors: parsed.error.flatten(),
      });
    }

    const application = await loadStoreApplicationById(applicationId);
    if (!application) return sendNotFound(res);

    const currentStatus = textOrFallback(getAttr(application, "status"), "draft");
    const existingActivation = getActivationMetadata(application);
    if (
      currentStatus === "approved" &&
      Number(existingActivation.paymentProfileRequestId || 0) > 0
    ) {
      return res.json({
        success: true,
        message: "Store application was already approved.",
        data: serializeAdminStoreApplicationDetail(application),
      });
    }
    if (!canTransitionStoreApplicationStatus(currentStatus as any, "approved")) {
      return res.status(409).json({
        success: false,
        code: "STORE_APPLICATION_APPROVE_NOT_ALLOWED",
        message: "This store application cannot be approved from its current status.",
        data: serializeAdminStoreApplicationDetail(application),
      });
    }

    await provisionApprovedStoreApplication(application, {
      adminUserId,
      internalAdminNote: parsed.data.internalAdminNote || null,
    });

    const updated = await loadStoreApplicationById(applicationId);

    return res.json({
      success: true,
      message: "Store application approved.",
      data: serializeAdminStoreApplicationDetail(updated),
    });
  } catch (error) {
    if (error instanceof StoreApplicationActivationError) {
      return res.status(error.status).json({
        success: false,
        code: error.code,
        message: error.message,
      });
    }
    console.error("[admin.store-applications:approve] error", error);
    return res.status(500).json({
      success: false,
      message: "Failed to approve the store application.",
    });
  }
});

router.patch("/store-applications/:applicationId/revision-request", async (req, res) => {
  try {
    const applicationId = Number(req.params.applicationId);
    const adminUserId = Number((req as any).user?.id || 0);
    if (!Number.isInteger(applicationId) || applicationId <= 0) {
      return res.status(400).json({
        success: false,
        code: "INVALID_STORE_APPLICATION_ID",
        message: "Invalid store application id.",
      });
    }
    if (!Number.isInteger(adminUserId) || adminUserId <= 0) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }

    const parsed = revisionRequestSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        code: "INVALID_STORE_APPLICATION_REVIEW_PAYLOAD",
        message: "Invalid admin review payload.",
        errors: parsed.error.flatten(),
      });
    }

    const application = await loadStoreApplicationById(applicationId);
    if (!application) return sendNotFound(res);

    const currentStatus = textOrFallback(getAttr(application, "status"), "draft");
    if (!canTransitionStoreApplicationStatus(currentStatus as any, "revision_requested")) {
      return res.status(409).json({
        success: false,
        code: "STORE_APPLICATION_REVISION_NOT_ALLOWED",
        message: "This store application cannot be sent back for revision from its current status.",
        data: serializeAdminStoreApplicationDetail(application),
      });
    }

    await application.update({
      status: "revision_requested",
      reviewedAt: new Date(),
      reviewedByUserId: adminUserId,
      revisionNote: parsed.data.revisionNote,
      rejectReason: null,
      internalMetadata: buildAdminReviewMetadata(application, {
        action: "revision_requested",
        internalAdminNote: parsed.data.internalAdminNote || null,
        revisionSummary: parsed.data.revisionSummary || null,
      }),
    } as any);

    const updated = await loadStoreApplicationById(applicationId);

    return res.json({
      success: true,
      message: "Store application sent back for revision.",
      data: serializeAdminStoreApplicationDetail(updated),
    });
  } catch (error) {
    console.error("[admin.store-applications:revision-request] error", error);
    return res.status(500).json({
      success: false,
      message: "Failed to request a revision for the store application.",
    });
  }
});

router.patch("/store-applications/:applicationId/reject", async (req, res) => {
  try {
    const applicationId = Number(req.params.applicationId);
    const adminUserId = Number((req as any).user?.id || 0);
    if (!Number.isInteger(applicationId) || applicationId <= 0) {
      return res.status(400).json({
        success: false,
        code: "INVALID_STORE_APPLICATION_ID",
        message: "Invalid store application id.",
      });
    }
    if (!Number.isInteger(adminUserId) || adminUserId <= 0) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }

    const parsed = rejectSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        code: "INVALID_STORE_APPLICATION_REVIEW_PAYLOAD",
        message: "Invalid admin review payload.",
        errors: parsed.error.flatten(),
      });
    }

    const application = await loadStoreApplicationById(applicationId);
    if (!application) return sendNotFound(res);

    const currentStatus = textOrFallback(getAttr(application, "status"), "draft");
    if (!canTransitionStoreApplicationStatus(currentStatus as any, "rejected")) {
      return res.status(409).json({
        success: false,
        code: "STORE_APPLICATION_REJECT_NOT_ALLOWED",
        message: "This store application cannot be rejected from its current status.",
        data: serializeAdminStoreApplicationDetail(application),
      });
    }

    await application.update({
      status: "rejected",
      reviewedAt: new Date(),
      reviewedByUserId: adminUserId,
      revisionNote: null,
      rejectReason: parsed.data.rejectReason,
      internalMetadata: buildAdminReviewMetadata(application, {
        action: "rejected",
        internalAdminNote: parsed.data.internalAdminNote || null,
      }),
    } as any);

    const updated = await loadStoreApplicationById(applicationId);

    return res.json({
      success: true,
      message: "Store application rejected.",
      data: serializeAdminStoreApplicationDetail(updated),
    });
  } catch (error) {
    console.error("[admin.store-applications:reject] error", error);
    return res.status(500).json({
      success: false,
      message: "Failed to reject the store application.",
    });
  }
});

export default router;
