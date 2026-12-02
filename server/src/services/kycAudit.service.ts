import { QueryTypes } from "sequelize";
import { Store, StoreAuditLog, User, sequelize } from "../models/index.js";
import {
  normalizeStoredProfileObject,
  STORE_PROFILE_ATTRIBUTES,
} from "./sharedContracts/storeProfileGovernance.js";

export type KycAuditStatus = "pending" | "approved" | "rejected" | "incomplete";
export type KycReviewDecision = "approved" | "rejected" | "pending";

export interface KycDataPayload {
  fullName: string;
  dateOfBirth: string;
  identityNumber: string;
  residentialAddress: string;
  businessType: string;
  legalEntityName: string;
  taxId: string;
  businessAddress: string;
}

type RawKycRow = {
  id: number;
  storeId: number;
  submittedByUserId: number | null;
  status: string;
  payloadJson: any;
  previousSnapshotJson: any;
  reviewReason: string | null;
  reviewedByUserId: number | null;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

let kycTableReady = false;

export const ensureKycRequestsTable = async () => {
  if (kycTableReady) return;
  await sequelize.query(`
    CREATE TABLE IF NOT EXISTS store_kyc_requests (
      id INT UNSIGNED NOT NULL AUTO_INCREMENT,
      store_id INT UNSIGNED NOT NULL,
      submitted_by_user_id INT UNSIGNED NULL,
      status VARCHAR(24) NOT NULL DEFAULT 'pending',
      payload_json LONGTEXT NOT NULL,
      previous_snapshot_json LONGTEXT NULL,
      review_reason VARCHAR(500) NULL,
      reviewed_by_user_id INT UNSIGNED NULL,
      reviewed_at DATETIME NULL,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      KEY idx_kyc_store_status (store_id, status),
      KEY idx_kyc_created_at (created_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  kycTableReady = true;
};

const safeText = (value: unknown, fallback = "") => {
  const s = String(value ?? "").trim();
  return s || fallback;
};

const parseJsonObject = (value: unknown): Record<string, any> | null => {
  if (!value) return null;
  if (typeof value === "object" && !Array.isArray(value)) return value as Record<string, any>;
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : null;
    } catch {
      return null;
    }
  }
  return null;
};

export const extractKycFromStore = (store: any, owner?: any): KycDataPayload => {
  const ownerIdentity = (normalizeStoredProfileObject(store?.ownerIdentity) || {}) as Record<string, any>;
  const businessDetails = (normalizeStoredProfileObject(store?.businessDetails) || {}) as Record<string, any>;
  return {
    fullName: safeText(ownerIdentity.fullName || owner?.name || ""),
    dateOfBirth: safeText(ownerIdentity.birthDate || ""),
    identityNumber: safeText(ownerIdentity.identityNumber || ""),
    residentialAddress: safeText(ownerIdentity.residentialAddress || ""),
    businessType: safeText(businessDetails.businessType || "individual"),
    legalEntityName: safeText(businessDetails.legalEntity || store?.name || ""),
    taxId: safeText(ownerIdentity.taxNumber || ""),
    businessAddress: safeText(businessDetails.businessAddress || store?.addressLine1 || ""),
  };
};

const normalizeKycPayload = (raw: unknown, fallbackStore?: any, owner?: any): KycDataPayload => {
  const src = parseJsonObject(raw) || {};
  const fromStore = fallbackStore ? extractKycFromStore(fallbackStore, owner) : null;
  return {
    fullName: safeText(src.fullName, fromStore?.fullName || ""),
    dateOfBirth: safeText(src.dateOfBirth, fromStore?.dateOfBirth || ""),
    identityNumber: safeText(src.identityNumber, fromStore?.identityNumber || ""),
    residentialAddress: safeText(src.residentialAddress, fromStore?.residentialAddress || ""),
    businessType: safeText(src.businessType, fromStore?.businessType || "individual"),
    legalEntityName: safeText(src.legalEntityName, fromStore?.legalEntityName || ""),
    taxId: safeText(src.taxId, fromStore?.taxId || ""),
    businessAddress: safeText(src.businessAddress, fromStore?.businessAddress || ""),
  };
};

const computeCompleteness = (data: KycDataPayload) => {
  const isMeaningful = (val: string) => Boolean(val && val !== "-" && val.length >= 2);
  const hasFullName = isMeaningful(data.fullName);
  const hasIdentityNumber = isMeaningful(data.identityNumber);
  const hasTaxId = isMeaningful(data.taxId);
  const hasAddress = isMeaningful(data.residentialAddress) || isMeaningful(data.businessAddress);
  const scoreCount = [hasFullName, hasIdentityNumber, hasTaxId, hasAddress].filter(Boolean).length;

  return {
    hasFullName,
    hasIdentityNumber,
    hasTaxId,
    hasAddress,
    scoreCount,
    totalChecks: 4,
    isComplete: hasFullName && hasIdentityNumber && hasTaxId,
  };
};

const inferLegacyStatus = (data: KycDataPayload): KycAuditStatus => {
  const comp = computeCompleteness(data);
  if (comp.hasFullName && comp.hasIdentityNumber && comp.hasTaxId) {
    return "approved";
  }
  return "incomplete";
};

const parseStoreOrRequestId = (
  rawId: string
): { numericRequestId: number | null; storeId: number | null } => {
  const str = String(rawId || "").trim();
  const reqMatch = /^kyc-req-(\d+)$/i.exec(str);
  if (reqMatch) {
    return { numericRequestId: Number(reqMatch[1]), storeId: null };
  }
  const storeMatch = /^kyc-store-(\d+)$/i.exec(str);
  if (storeMatch) {
    return { numericRequestId: null, storeId: Number(storeMatch[1]) };
  }
  if (/^\d+$/.test(str)) {
    return { numericRequestId: Number(str), storeId: null };
  }
  return { numericRequestId: null, storeId: null };
};

const fetchLatestKycRowPerStore = async (storeIds?: number[]) => {
  await ensureKycRequestsTable();
  let sql = `
    SELECT
      r.id,
      r.store_id AS storeId,
      r.submitted_by_user_id AS submittedByUserId,
      r.status,
      r.payload_json AS payloadJson,
      r.previous_snapshot_json AS previousSnapshotJson,
      r.review_reason AS reviewReason,
      r.reviewed_by_user_id AS reviewedByUserId,
      r.reviewed_at AS reviewedAt,
      r.created_at AS createdAt,
      r.updated_at AS updatedAt
    FROM store_kyc_requests r
    INNER JOIN (
      SELECT store_id, MAX(id) AS latest_id
      FROM store_kyc_requests
      GROUP BY store_id
    ) latest ON latest.latest_id = r.id
  `;
  const replacements: any[] = [];
  if (Array.isArray(storeIds) && storeIds.length > 0) {
    const placeholders = storeIds.map(() => "?").join(", ");
    sql += ` WHERE r.store_id IN (${placeholders})`;
    replacements.push(...storeIds);
  }
  const rows = (await sequelize.query(sql, {
    type: QueryTypes.SELECT,
    replacements,
  })) as RawKycRow[];

  const map = new Map<number, RawKycRow>();
  for (const row of rows) {
    map.set(Number(row.storeId), row);
  }
  return map;
};

const buildAuditItem = (
  storePlain: any,
  latestRow: RawKycRow | null,
  reviewerMap: Map<number, { id: number; name: string; email: string }>
) => {
  const storeId = Number(storePlain.id);
  const owner = storePlain.owner
    ? {
        id: Number(storePlain.owner.id),
        name: safeText(storePlain.owner.name),
        email: safeText(storePlain.owner.email),
      }
    : null;

  const storeSnapshot = extractKycFromStore(storePlain, owner);

  if (latestRow) {
    const proposedData = normalizeKycPayload(latestRow.payloadJson, storePlain, owner);
    const previousSnapshot = parseJsonObject(latestRow.previousSnapshotJson)
      ? normalizeKycPayload(latestRow.previousSnapshotJson)
      : storeSnapshot;
    const rawStatus = safeText(latestRow.status, "pending").toLowerCase();
    const status: KycAuditStatus =
      rawStatus === "approved" || rawStatus === "rejected" || rawStatus === "incomplete"
        ? rawStatus
        : "pending";
    const reviewer = latestRow.reviewedByUserId
      ? reviewerMap.get(Number(latestRow.reviewedByUserId)) || null
      : null;

    return {
      id: `kyc-store-${storeId}`,
      requestRecordId: Number(latestRow.id),
      storeId,
      storeName: safeText(storePlain.name, `Store #${storeId}`),
      storeSlug: safeText(storePlain.slug),
      storeStatus: safeText(storePlain.status, "ACTIVE"),
      owner,
      status,
      source: "request" as const,
      data: proposedData,
      currentStoreData: storeSnapshot,
      previousSnapshot,
      completeness: computeCompleteness(proposedData),
      submittedAt: latestRow.createdAt || storePlain.updatedAt || new Date().toISOString(),
      reviewedAt: latestRow.reviewedAt || null,
      reviewReason: safeText(latestRow.reviewReason) || null,
      reviewer,
    };
  }

  const inferredStatus = inferLegacyStatus(storeSnapshot);
  return {
    id: `kyc-store-${storeId}`,
    requestRecordId: null,
    storeId,
    storeName: safeText(storePlain.name, `Store #${storeId}`),
    storeSlug: safeText(storePlain.slug),
    storeStatus: safeText(storePlain.status, "ACTIVE"),
    owner,
    status: inferredStatus,
    source: "legacy_store" as const,
    data: storeSnapshot,
    currentStoreData: storeSnapshot,
    previousSnapshot: storeSnapshot,
    completeness: computeCompleteness(storeSnapshot),
    submittedAt: storePlain.updatedAt || storePlain.createdAt || new Date().toISOString(),
    reviewedAt: null,
    reviewReason: null,
    reviewer: null,
  };
};

export async function listAdminKycAuditRequests(params: {
  page?: number;
  limit?: number;
  status?: string;
  search?: string;
}) {
  await ensureKycRequestsTable();

  const stores = await Store.findAll({
    attributes: [...STORE_PROFILE_ATTRIBUTES, "createdAt", "updatedAt"],
    include: [
      { model: User, as: "owner", attributes: ["id", "name", "email", "role"], required: false },
    ],
    order: [
      ["updatedAt", "DESC"],
      ["id", "DESC"],
    ],
  });

  // Deduplicate by storeId
  const uniqueStoreMap = new Map<number, any>();
  for (const store of stores) {
    const plain = store.get({ plain: true }) as any;
    const id = Number(plain.id);
    if (!uniqueStoreMap.has(id)) {
      uniqueStoreMap.set(id, plain);
    }
  }

  const latestRowMap = await fetchLatestKycRowPerStore();
  const reviewerIds = Array.from(
    new Set(
      Array.from(latestRowMap.values())
        .map((r) => Number(r.reviewedByUserId || 0))
        .filter((id) => id > 0)
    )
  );
  const reviewerMap = new Map<number, { id: number; name: string; email: string }>();
  if (reviewerIds.length > 0) {
    const reviewers = await User.findAll({
      where: { id: reviewerIds },
      attributes: ["id", "name", "email"],
    });
    for (const u of reviewers) {
      const p = u.get({ plain: true }) as any;
      reviewerMap.set(Number(p.id), {
        id: Number(p.id),
        name: safeText(p.name),
        email: safeText(p.email),
      });
    }
  }

  const allItems = Array.from(uniqueStoreMap.values()).map((storePlain) =>
    buildAuditItem(storePlain, latestRowMap.get(Number(storePlain.id)) || null, reviewerMap)
  );

  // Sort: pending first, then rejected, incomplete, approved, then newest submittedAt
  const rank: Record<KycAuditStatus, number> = {
    pending: 0,
    rejected: 1,
    incomplete: 2,
    approved: 3,
  };
  allItems.sort((a, b) => {
    const rDiff = rank[a.status] - rank[b.status];
    if (rDiff !== 0) return rDiff;
    return Date.parse(b.submittedAt) - Date.parse(a.submittedAt) || b.storeId - a.storeId;
  });

  const summary = {
    total: allItems.length,
    pending: allItems.filter((i) => i.status === "pending").length,
    approved: allItems.filter((i) => i.status === "approved").length,
    rejected: allItems.filter((i) => i.status === "rejected").length,
    incomplete: allItems.filter((i) => i.status === "incomplete").length,
  };

  const statusFilter = safeText(params.status, "ALL").toLowerCase();
  const searchTerm = safeText(params.search).toLowerCase();

  let filtered = allItems;
  if (statusFilter && statusFilter !== "all") {
    filtered = filtered.filter((item) => item.status === statusFilter);
  }
  if (searchTerm) {
    filtered = filtered.filter((item) => {
      const haystack = [
        item.id,
        String(item.storeId),
        item.storeName,
        item.owner?.name || "",
        item.owner?.email || "",
        item.data?.fullName || "",
        item.data?.identityNumber || "",
        item.data?.taxId || "",
        item.data?.legalEntityName || "",
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(searchTerm);
    });
  }

  const page = Math.max(1, Number(params.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(params.limit) || 15));
  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * limit;
  const pagedItems = filtered.slice(start, start + limit);

  return {
    items: pagedItems,
    summary,
    pagination: {
      page: safePage,
      limit,
      total,
      totalPages,
    },
  };
}

export async function getAdminKycAuditDetail(rawId: string) {
  await ensureKycRequestsTable();
  const parsed = parseStoreOrRequestId(rawId);

  let targetStoreId = parsed.storeId;
  let explicitRow: RawKycRow | null = null;

  if (parsed.numericRequestId) {
    const rows = (await sequelize.query(
      `
        SELECT
          id, store_id AS storeId, submitted_by_user_id AS submittedByUserId, status,
          payload_json AS payloadJson, previous_snapshot_json AS previousSnapshotJson,
          review_reason AS reviewReason, reviewed_by_user_id AS reviewedByUserId,
          reviewed_at AS reviewedAt, created_at AS createdAt, updated_at AS updatedAt
        FROM store_kyc_requests
        WHERE id = :id
        LIMIT 1
      `,
      { type: QueryTypes.SELECT, replacements: { id: parsed.numericRequestId } }
    )) as RawKycRow[];
    if (rows[0]) {
      explicitRow = rows[0];
      targetStoreId = Number(rows[0].storeId);
    }
  }

  if (!targetStoreId) return null;

  const store = await Store.findByPk(targetStoreId, {
    attributes: [...STORE_PROFILE_ATTRIBUTES, "createdAt", "updatedAt"],
    include: [
      { model: User, as: "owner", attributes: ["id", "name", "email", "role"], required: false },
    ],
  });
  if (!store) return null;

  const storePlain = store.get({ plain: true }) as any;
  if (!explicitRow) {
    const rowMap = await fetchLatestKycRowPerStore([targetStoreId]);
    explicitRow = rowMap.get(targetStoreId) || null;
  }

  const reviewerMap = new Map<number, { id: number; name: string; email: string }>();
  if (explicitRow?.reviewedByUserId) {
    const rev = await User.findByPk(Number(explicitRow.reviewedByUserId), {
      attributes: ["id", "name", "email"],
    });
    if (rev) {
      const p = rev.get({ plain: true }) as any;
      reviewerMap.set(Number(p.id), {
        id: Number(p.id),
        name: safeText(p.name),
        email: safeText(p.email),
      });
    }
  }

  const detail = buildAuditItem(storePlain, explicitRow, reviewerMap);

  const historyRows = (await sequelize.query(
    `
      SELECT
        id, status, review_reason AS reviewReason,
        reviewed_by_user_id AS reviewedByUserId, reviewed_at AS reviewedAt,
        created_at AS createdAt
      FROM store_kyc_requests
      WHERE store_id = :storeId
      ORDER BY id DESC
      LIMIT 10
    `,
    { type: QueryTypes.SELECT, replacements: { storeId: targetStoreId } }
  )) as Array<any>;

  return {
    ...detail,
    history: historyRows,
  };
}

export async function reviewAdminKycAudit(params: {
  rawId: string;
  decision: KycReviewDecision;
  reason?: string;
  adminUserId?: number | null;
}) {
  await ensureKycRequestsTable();
  const detail = await getAdminKycAuditDetail(params.rawId);
  if (!detail) {
    return { notFound: true as const };
  }

  const decision = params.decision;
  const reason = safeText(params.reason);
  if (decision === "rejected" && !reason) {
    return { validationError: "Rejection reason is required." as const };
  }

  const store = await Store.findByPk(detail.storeId);
  if (!store) {
    return { notFound: true as const };
  }

  const proposed = detail.data;
  const beforeSnapshot = extractKycFromStore(store.get({ plain: true }), detail.owner);

  if (detail.requestRecordId) {
    await sequelize.query(
      `
        UPDATE store_kyc_requests
        SET status = :status,
            review_reason = :reviewReason,
            reviewed_by_user_id = :reviewedBy,
            reviewed_at = NOW(),
            updated_at = NOW()
        WHERE id = :id
      `,
      {
        replacements: {
          id: detail.requestRecordId,
          status: decision,
          reviewReason: decision === "approved" ? null : reason || null,
          reviewedBy: params.adminUserId || null,
        },
      }
    );
  } else {
    await sequelize.query(
      `
        INSERT INTO store_kyc_requests (
          store_id, submitted_by_user_id, status, payload_json, previous_snapshot_json,
          review_reason, reviewed_by_user_id, reviewed_at, created_at, updated_at
        ) VALUES (
          :storeId, :submittedBy, :status, :payloadJson, :prevJson,
          :reviewReason, :reviewedBy, NOW(), NOW(), NOW()
        )
      `,
      {
        replacements: {
          storeId: detail.storeId,
          submittedBy: detail.owner?.id || null,
          status: decision,
          payloadJson: JSON.stringify(proposed),
          prevJson: JSON.stringify(beforeSnapshot),
          reviewReason: decision === "approved" ? null : reason || null,
          reviewedBy: params.adminUserId || null,
        },
      }
    );
  }

  if (decision === "approved") {
    const existingOwner = (normalizeStoredProfileObject(store.get("ownerIdentity")) || {}) as Record<string, any>;
    const existingBusiness = (normalizeStoredProfileObject(store.get("businessDetails")) || {}) as Record<string, any>;

    await store.update({
      ownerIdentity: {
        ...existingOwner,
        fullName: proposed.fullName || existingOwner.fullName || null,
        birthDate: proposed.dateOfBirth || existingOwner.birthDate || null,
        identityType: existingOwner.identityType || "KTP",
        identityNumber: proposed.identityNumber || existingOwner.identityNumber || null,
        taxNumber: proposed.taxId || existingOwner.taxNumber || null,
        residentialAddress: proposed.residentialAddress || existingOwner.residentialAddress || null,
      },
      businessDetails: {
        ...existingBusiness,
        businessType: proposed.businessType || existingBusiness.businessType || "individual",
        legalEntity: proposed.legalEntityName || existingBusiness.legalEntity || null,
        businessAddress: proposed.businessAddress || existingBusiness.businessAddress || null,
      },
    } as any);
  }

  try {
    await StoreAuditLog.create({
      storeId: detail.storeId,
      actorUserId: params.adminUserId || null,
      targetUserId: detail.owner?.id || null,
      action:
        decision === "approved"
          ? "KYC_APPROVED"
          : decision === "rejected"
            ? "KYC_REJECTED"
            : "KYC_REVERIFY_REQUESTED",
      beforeState: JSON.stringify(beforeSnapshot),
      afterState: JSON.stringify({
        status: decision,
        reason: reason || null,
        data: proposed,
      }),
    });
  } catch (auditErr) {
    console.warn("[KYC] Failed to write StoreAuditLog:", auditErr);
  }

  const updated = await getAdminKycAuditDetail(detail.id);
  return { data: updated };
}

export async function getSellerKycState(storeId: number) {
  await ensureKycRequestsTable();
  const store = await Store.findByPk(storeId, {
    attributes: [...STORE_PROFILE_ATTRIBUTES, "createdAt", "updatedAt"],
  });
  if (!store) return null;

  const storePlain = store.get({ plain: true }) as any;
  const rowMap = await fetchLatestKycRowPerStore([storeId]);
  const latestRow = rowMap.get(storeId) || null;
  const storeSnapshot = extractKycFromStore(storePlain);

  if (latestRow) {
    const data = normalizeKycPayload(latestRow.payloadJson, storePlain);
    return {
      id: `kyc-store-${storeId}`,
      requestRecordId: Number(latestRow.id),
      storeId,
      status: safeText(latestRow.status, "pending").toLowerCase(),
      data,
      verifiedData: storeSnapshot,
      reviewReason: safeText(latestRow.reviewReason) || undefined,
      reviewedAt: latestRow.reviewedAt || undefined,
      submittedAt: latestRow.createdAt || new Date().toISOString(),
    };
  }

  const comp = computeCompleteness(storeSnapshot);
  if (!comp.hasFullName && !comp.hasIdentityNumber) {
    return {
      id: `kyc-store-${storeId}`,
      storeId,
      status: "none" as const,
      data: null,
      verifiedData: null,
      submittedAt: new Date().toISOString(),
    };
  }

  return {
    id: `kyc-store-${storeId}`,
    storeId,
    status: comp.isComplete ? ("approved" as const) : ("none" as const),
    data: storeSnapshot,
    verifiedData: storeSnapshot,
    submittedAt: storePlain.updatedAt || new Date().toISOString(),
  };
}

export async function submitSellerKycUpdate(params: {
  storeId: number;
  actorUserId?: number | null;
  payload: Partial<KycDataPayload>;
}) {
  await ensureKycRequestsTable();
  const store = await Store.findByPk(params.storeId, {
    attributes: [...STORE_PROFILE_ATTRIBUTES],
  });
  if (!store) return null;

  const storePlain = store.get({ plain: true }) as any;
  const previousSnapshot = extractKycFromStore(storePlain);
  const nextPayload = normalizeKycPayload(params.payload);

  await sequelize.query(
    `
      INSERT INTO store_kyc_requests (
        store_id, submitted_by_user_id, status, payload_json, previous_snapshot_json,
        review_reason, reviewed_by_user_id, reviewed_at, created_at, updated_at
      ) VALUES (
        :storeId, :submittedBy, 'pending', :payloadJson, :prevJson,
        NULL, NULL, NULL, NOW(), NOW()
      )
    `,
    {
      replacements: {
        storeId: params.storeId,
        submittedBy: params.actorUserId || null,
        payloadJson: JSON.stringify(nextPayload),
        prevJson: JSON.stringify(previousSnapshot),
      },
    }
  );

  try {
    await StoreAuditLog.create({
      storeId: params.storeId,
      actorUserId: params.actorUserId || null,
      action: "KYC_SUBMITTED",
      beforeState: JSON.stringify(previousSnapshot),
      afterState: JSON.stringify(nextPayload),
    });
  } catch (auditErr) {
    console.warn("[KYC] Failed to write StoreAuditLog on submit:", auditErr);
  }

  return getSellerKycState(params.storeId);
}
