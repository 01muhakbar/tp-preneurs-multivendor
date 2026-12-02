import { useMemo, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import {
  ArrowLeft,
  CheckCircle2,
  XCircle,
  Clock,
  Building2,
  User,
  ShieldCheck,
  AlertTriangle,
  ExternalLink,
  RotateCcw,
  FileWarning,
  RefreshCw,
} from "lucide-react";
import toast from "react-hot-toast";
import { fetchAdminKycDetail, reviewAdminKycRequest } from "../../api/seller2026/kyc.ts";
import "./admin-kyc.css";

export default function AdminStoreKycDetailPage() {
  const { id } = useParams();
  const { t, i18n } = useTranslation("admin");
  const queryClient = useQueryClient();

  const dateLocale = (i18n.resolvedLanguage || i18n.language || "id")
    .toLowerCase()
    .startsWith("en")
    ? "en-US"
    : "id-ID";

  const [rejectReason, setRejectReason] = useState("");
  const [showRejectBox, setShowRejectBox] = useState(false);
  const [showApproveModal, setShowApproveModal] = useState(false);
  const [showRevokeModal, setShowRevokeModal] = useState(false);
  const [revokeReason, setRevokeReason] = useState("");

  const { data: request, isLoading, isError, refetch } = useQuery({
    queryKey: ["admin-kyc-detail", id],
    queryFn: () => fetchAdminKycDetail(id),
    enabled: Boolean(id),
  });

  const reviewMutation = useMutation({
    mutationFn: ({ decision, reason }) => reviewAdminKycRequest(id, decision, reason),
    onSuccess: (_result, variables) => {
      queryClient.invalidateQueries({ queryKey: ["admin-kyc-requests"] });
      queryClient.invalidateQueries({ queryKey: ["admin-kyc-detail", id] });
      queryClient.invalidateQueries({ queryKey: ["admin-store-profiles"] });

      setShowRejectBox(false);
      setShowApproveModal(false);
      setShowRevokeModal(false);
      setRejectReason("");
      setRevokeReason("");

      if (variables.decision === "approved") {
        toast.success(t("kycAudit.detail.toasts.approved"));
      } else if (variables.decision === "rejected") {
        toast.success(t("kycAudit.detail.toasts.rejected"));
      } else {
        toast.success(t("kycAudit.detail.toasts.revoked"));
      }
    },
    onError: (error) => {
      toast.error(error?.response?.data?.message || error?.message || t("kycAudit.detail.toasts.failed"));
    },
  });

  const rejectTemplates = useMemo(() => {
    const raw = t("kycAudit.detail.rejectTemplates", { returnObjects: true });
    return Array.isArray(raw) ? raw : [];
  }, [t]);

  const handleConfirmReject = () => {
    const trimmed = rejectReason.trim();
    if (!trimmed) {
      toast.error(t("kycAudit.detail.toasts.reasonRequired"));
      return;
    }
    reviewMutation.mutate({ decision: "rejected", reason: trimmed });
  };

  if (isLoading) {
    return (
      <div className="akyc26-root">
        <div className="akyc26-card" style={{ padding: 48, textAlign: "center" }}>
          <RefreshCw size={22} className="animate-spin" style={{ display: "inline", marginBottom: 8 }} />
          <div style={{ fontSize: 13.5, opacity: 0.75 }}>{t("kycAudit.detail.loading")}</div>
        </div>
      </div>
    );
  }

  if (isError || !request) {
    return (
      <div className="akyc26-root" style={{ maxWidth: 780 }}>
        <div className="akyc26-card" style={{ padding: 48, textAlign: "center" }}>
          <AlertTriangle size={36} color="#f59e0b" style={{ display: "inline", marginBottom: 10 }} />
          <h3 style={{ margin: "0 0 6px", fontSize: 16, fontWeight: 800 }}>
            {t("kycAudit.detail.notFoundTitle")}
          </h3>
          <p style={{ margin: "0 0 18px", fontSize: 13.5, opacity: 0.75 }}>
            {t("kycAudit.detail.notFoundDesc")}
          </p>
          <div style={{ display: "flex", gap: 10, justifyContent: "center" }}>
            <Link to="/admin/online-store/kyc-audit" className="akyc26-btn akyc26-btn-outline">
              <ArrowLeft size={14} />
              <span>{t("kycAudit.detail.backToList")}</span>
            </Link>
            <button type="button" className="akyc26-btn akyc26-btn-outline" onClick={() => refetch()}>
              <RefreshCw size={14} />
              <span>{t("kycAudit.states.retry")}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const proposed = request.data || {};
  const previous = request.previousSnapshot || {};
  const hasDiffContext = request.source === "request" && request.status === "pending";
  const comp = request.completeness || {
    hasFullName: false,
    hasIdentityNumber: false,
    hasTaxId: false,
    hasAddress: false,
  };

  const renderFieldDiff = (fieldKey, formattedValue) => {
    const prevRaw = String(previous?.[fieldKey] || "").trim();
    const currRaw = String(proposed?.[fieldKey] || "").trim();
    const changed = hasDiffContext && prevRaw && prevRaw !== currRaw;

    return (
      <div>
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <span style={{ fontWeight: 600 }}>{formattedValue || "-"}</span>
          {changed ? (
            <span
              style={{
                fontSize: 10.5,
                fontWeight: 800,
                padding: "1px 6px",
                borderRadius: 4,
                background: "rgba(245, 158, 11, 0.16)",
                color: "#d97706",
              }}
            >
              {t("kycAudit.detail.changedBadge")}
            </span>
          ) : null}
        </div>
        {changed ? (
          <div className="akyc26-diff-old">
            {t("kycAudit.detail.oldValueLabel")} {prevRaw}
          </div>
        ) : null}
      </div>
    );
  };

  const statusKey = ["pending", "approved", "rejected", "incomplete"].includes(request.status)
    ? request.status
    : "incomplete";
  const StatusIcon =
    statusKey === "pending"
      ? Clock
      : statusKey === "approved"
        ? CheckCircle2
        : statusKey === "rejected"
          ? XCircle
          : FileWarning;

  return (
    <div className="akyc26-root" style={{ maxWidth: 960 }}>
      {/* Back link */}
      <div>
        <Link
          to="/admin/online-store/kyc-audit"
          className="akyc26-btn akyc26-btn-outline"
          style={{ height: 34, padding: "0 12px" }}
        >
          <ArrowLeft size={14} />
          <span>{t("kycAudit.detail.backToList")}</span>
        </Link>
      </div>

      {/* Header */}
      <div className="akyc26-header">
        <div>
          <h1 className="akyc26-title" style={{ fontSize: "1.45rem" }}>
            <ShieldCheck size={24} color="#10b981" />
            <span>{t("kycAudit.detail.reviewTitle", { id: request.id })}</span>
          </h1>
          <p className="akyc26-subtitle">
            {t("kycAudit.detail.storeMeta", {
              storeName: request.storeName || `Store #${request.storeId}`,
              storeId: request.storeId,
              date: new Date(request.submittedAt).toLocaleString(dateLocale, {
                dateStyle: "medium",
                timeStyle: "short",
              }),
            })}
          </p>
          {request.reviewedAt ? (
            <p style={{ margin: "4px 0 0", fontSize: 12, opacity: 0.75 }}>
              {t("kycAudit.detail.reviewedMeta", {
                date: new Date(request.reviewedAt).toLocaleString(dateLocale, {
                  dateStyle: "medium",
                  timeStyle: "short",
                }),
              })}{" "}
              {request.reviewer?.name
                ? t("kycAudit.detail.reviewedBy", { name: request.reviewer.name })
                : ""}
            </p>
          ) : null}
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <span className={`akyc26-status-pill is-${statusKey}`} style={{ fontSize: 12.5, padding: "5px 12px" }}>
            <StatusIcon size={14} />
            <span>{t(`kycAudit.statuses.${statusKey}`)}</span>
          </span>
          <Link
            to="/admin/online-store/store-profile"
            className="akyc26-btn akyc26-btn-outline"
            style={{ height: 34 }}
          >
            <ExternalLink size={13} />
            <span>{t("kycAudit.detail.viewStoreProfile")}</span>
          </Link>
        </div>
      </div>

      {/* Rejection Reason / Audit Note Box */}
      {request.reviewReason ? (
        <div
          style={{
            padding: "13px 16px",
            borderRadius: 12,
            border: "1px solid rgba(239, 68, 68, 0.35)",
            background: "rgba(239, 68, 68, 0.1)",
          }}
        >
          <div style={{ fontSize: 11.5, fontWeight: 800, textTransform: "uppercase", color: "#ef4444" }}>
            {t("kycAudit.detail.rejectionReasonTitle")}
          </div>
          <div style={{ marginTop: 4, fontSize: 13.5, fontWeight: 600 }}>{request.reviewReason}</div>
        </div>
      ) : null}

      {/* Completeness Checklist */}
      <div className="akyc26-card" style={{ padding: 18 }}>
        <div style={{ fontSize: 12, fontWeight: 800, textTransform: "uppercase", opacity: 0.75, marginBottom: 12 }}>
          {t("kycAudit.detail.checklistTitle")}
        </div>
        <div className="akyc26-checklist">
          {[
            { ok: comp.hasFullName, label: t("kycAudit.detail.checklist.fullName") },
            { ok: comp.hasIdentityNumber, label: t("kycAudit.detail.checklist.identityNumber") },
            { ok: comp.hasTaxId, label: t("kycAudit.detail.checklist.taxId") },
            { ok: comp.hasAddress, label: t("kycAudit.detail.checklist.address") },
          ].map((chk) => (
            <div key={chk.label} className="akyc26-check-item">
              {chk.ok ? (
                <CheckCircle2 size={16} color="#10b981" />
              ) : (
                <XCircle size={16} color="#ef4444" />
              )}
              <span>{chk.label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Submitted Identity & Legal Data */}
      <div className="akyc26-card">
        <div
          style={{
            padding: "15px 22px",
            borderBottom: "1px solid rgba(148, 163, 184, 0.16)",
            display: "flex",
            alignItems: "center",
            gap: 8,
            fontWeight: 800,
            fontSize: 15,
          }}
        >
          <ShieldCheck size={18} color="#10b981" />
          <span>{t("kycAudit.detail.comparisonTitle")}</span>
        </div>

        <div style={{ padding: 22 }}>
          <div className="grid gap-8 md:grid-cols-2">
            <div>
              <h4
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  fontSize: 12,
                  fontWeight: 800,
                  textTransform: "uppercase",
                  opacity: 0.7,
                  paddingBottom: 8,
                  marginBottom: 14,
                  borderBottom: "1px solid rgba(148, 163, 184, 0.16)",
                }}
              >
                <User size={14} />
                <span>{t("kycAudit.detail.ownerSection")}</span>
              </h4>
              <dl className="space-y-4 text-sm">
                <div>
                  <dt style={{ fontSize: 12, opacity: 0.7 }}>{t("kycAudit.detail.fields.fullName")}</dt>
                  <dd className="mt-1">{renderFieldDiff("fullName", proposed.fullName)}</dd>
                </div>
                <div>
                  <dt style={{ fontSize: 12, opacity: 0.7 }}>{t("kycAudit.detail.fields.identityNumber")}</dt>
                  <dd className="mt-1 font-mono">{renderFieldDiff("identityNumber", proposed.identityNumber)}</dd>
                </div>
                {proposed.dateOfBirth ? (
                  <div>
                    <dt style={{ fontSize: 12, opacity: 0.7 }}>{t("kycAudit.detail.fields.dateOfBirth")}</dt>
                    <dd className="mt-1">{renderFieldDiff("dateOfBirth", proposed.dateOfBirth)}</dd>
                  </div>
                ) : null}
                <div>
                  <dt style={{ fontSize: 12, opacity: 0.7 }}>{t("kycAudit.detail.fields.residentialAddress")}</dt>
                  <dd className="mt-1 whitespace-pre-wrap">
                    {renderFieldDiff("residentialAddress", proposed.residentialAddress)}
                  </dd>
                </div>
              </dl>
            </div>

            <div>
              <h4
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  fontSize: 12,
                  fontWeight: 800,
                  textTransform: "uppercase",
                  opacity: 0.7,
                  paddingBottom: 8,
                  marginBottom: 14,
                  borderBottom: "1px solid rgba(148, 163, 184, 0.16)",
                }}
              >
                <Building2 size={14} />
                <span>{t("kycAudit.detail.businessSection")}</span>
              </h4>
              <dl className="space-y-4 text-sm">
                <div>
                  <dt style={{ fontSize: 12, opacity: 0.7 }}>{t("kycAudit.detail.fields.businessType")}</dt>
                  <dd className="mt-1">
                    {renderFieldDiff(
                      "businessType",
                      t(`kycAudit.businessTypes.${String(proposed.businessType || "individual").toLowerCase()}`, {
                        defaultValue: proposed.businessType || "-",
                      })
                    )}
                  </dd>
                </div>
                <div>
                  <dt style={{ fontSize: 12, opacity: 0.7 }}>{t("kycAudit.detail.fields.legalEntityName")}</dt>
                  <dd className="mt-1">{renderFieldDiff("legalEntityName", proposed.legalEntityName)}</dd>
                </div>
                <div>
                  <dt style={{ fontSize: 12, opacity: 0.7 }}>{t("kycAudit.detail.fields.taxId")}</dt>
                  <dd className="mt-1 font-mono">{renderFieldDiff("taxId", proposed.taxId)}</dd>
                </div>
                <div>
                  <dt style={{ fontSize: 12, opacity: 0.7 }}>{t("kycAudit.detail.fields.businessAddress")}</dt>
                  <dd className="mt-1 whitespace-pre-wrap">
                    {renderFieldDiff("businessAddress", proposed.businessAddress)}
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        </div>

        {/* Review Action Bar */}
        <div
          style={{
            padding: "18px 22px",
            borderTop: "1px solid rgba(148, 163, 184, 0.16)",
            display: "flex",
            flexDirection: "column",
            gap: 12,
          }}
        >
          {showRejectBox ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <div style={{ fontSize: 12, fontWeight: 800, color: "#ef4444" }}>
                {t("kycAudit.detail.rejectSectionTitle")}
              </div>
              {rejectTemplates.length > 0 ? (
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
                  <span style={{ fontSize: 11.5, opacity: 0.7 }}>
                    {t("kycAudit.detail.rejectTemplatesLabel")}
                  </span>
                  {rejectTemplates.map((tpl) => (
                    <button
                      key={tpl.label}
                      type="button"
                      className="akyc26-template-chip"
                      onClick={() => setRejectReason(tpl.text)}
                    >
                      + {tpl.label}
                    </button>
                  ))}
                </div>
              ) : null}
              <textarea
                rows={3}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder={t("kycAudit.detail.rejectPlaceholder")}
                className="akyc26-search-input"
                style={{ height: "auto", padding: 12 }}
              />
              <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
                <button
                  type="button"
                  onClick={() => setShowRejectBox(false)}
                  className="akyc26-btn akyc26-btn-outline"
                >
                  {t("kycAudit.detail.buttons.cancel")}
                </button>
                <button
                  type="button"
                  onClick={handleConfirmReject}
                  disabled={reviewMutation.isPending || !rejectReason.trim()}
                  className="akyc26-btn akyc26-btn-danger"
                >
                  {reviewMutation.isPending
                    ? t("kycAudit.detail.buttons.submitting")
                    : t("kycAudit.detail.buttons.confirmReject")}
                </button>
              </div>
            </div>
          ) : (
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, flexWrap: "wrap" }}>
              {request.status === "approved" ? (
                <button
                  type="button"
                  onClick={() => setShowRevokeModal(true)}
                  disabled={reviewMutation.isPending}
                  className="akyc26-btn akyc26-btn-amber"
                >
                  <RotateCcw size={14} />
                  <span>{t("kycAudit.detail.buttons.revoke")}</span>
                </button>
              ) : null}

              {request.status !== "rejected" ? (
                <button
                  type="button"
                  onClick={() => setShowRejectBox(true)}
                  disabled={reviewMutation.isPending}
                  className="akyc26-btn akyc26-btn-danger"
                >
                  <XCircle size={14} />
                  <span>{t("kycAudit.detail.buttons.reject")}</span>
                </button>
              ) : null}

              {request.status !== "approved" ? (
                <button
                  type="button"
                  onClick={() => setShowApproveModal(true)}
                  disabled={reviewMutation.isPending}
                  className="akyc26-btn akyc26-btn-emerald"
                >
                  <CheckCircle2 size={14} />
                  <span>{t("kycAudit.detail.buttons.approve")}</span>
                </button>
              ) : null}
            </div>
          )}
        </div>
      </div>

      {/* Audit History */}
      {Array.isArray(request.history) && request.history.length > 0 ? (
        <div className="akyc26-card" style={{ padding: 18 }}>
          <div style={{ fontSize: 12, fontWeight: 800, textTransform: "uppercase", opacity: 0.75, marginBottom: 10 }}>
            {t("kycAudit.detail.historyTitle")}
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {request.history.map((h) => (
              <div
                key={h.id}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: 8,
                  padding: "8px 12px",
                  borderRadius: 8,
                  border: "1px solid rgba(148, 163, 184, 0.14)",
                  fontSize: 12.5,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <span className={`akyc26-status-pill is-${h.status || "pending"}`}>
                    {t(`kycAudit.statuses.${h.status || "pending"}`)}
                  </span>
                  {h.reviewReason ? <span style={{ opacity: 0.85 }}>{h.reviewReason}</span> : null}
                </div>
                <span style={{ fontSize: 11.5, opacity: 0.7 }}>
                  {new Date(h.reviewedAt || h.createdAt).toLocaleString(dateLocale, {
                    dateStyle: "medium",
                    timeStyle: "short",
                  })}
                </span>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {/* Approve Confirmation Modal */}
      {showApproveModal ? (
        <div className="akyc26-modal-overlay" onClick={() => setShowApproveModal(false)}>
          <div className="akyc26-modal-card" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ margin: "0 0 8px", fontSize: 17, fontWeight: 800 }}>
              {t("kycAudit.detail.modals.approveTitle")}
            </h3>
            <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.55, opacity: 0.85 }}>
              {t("kycAudit.detail.modals.approveDesc", { storeId: request.storeId })}
            </p>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 20 }}>
              <button
                type="button"
                className="akyc26-btn akyc26-btn-outline"
                onClick={() => setShowApproveModal(false)}
              >
                {t("kycAudit.detail.modals.cancel")}
              </button>
              <button
                type="button"
                className="akyc26-btn akyc26-btn-emerald"
                disabled={reviewMutation.isPending}
                onClick={() => reviewMutation.mutate({ decision: "approved", reason: "" })}
              >
                {reviewMutation.isPending
                  ? t("kycAudit.detail.buttons.approving")
                  : t("kycAudit.detail.modals.approveConfirm")}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Revoke / Re-Verification Modal */}
      {showRevokeModal ? (
        <div className="akyc26-modal-overlay" onClick={() => setShowRevokeModal(false)}>
          <div className="akyc26-modal-card" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ margin: "0 0 8px", fontSize: 17, fontWeight: 800 }}>
              {t("kycAudit.detail.modals.revokeTitle")}
            </h3>
            <p style={{ margin: "0 0 12px", fontSize: 13.5, lineHeight: 1.55, opacity: 0.85 }}>
              {t("kycAudit.detail.modals.revokeDesc", { storeId: request.storeId })}
            </p>
            <label style={{ display: "block", fontSize: 12, fontWeight: 700, marginBottom: 6 }}>
              {t("kycAudit.detail.modals.revokeReasonLabel")}
            </label>
            <textarea
              rows={3}
              value={revokeReason}
              onChange={(e) => setRevokeReason(e.target.value)}
              placeholder={t("kycAudit.detail.modals.revokeReasonPlaceholder")}
              className="akyc26-search-input"
              style={{ height: "auto", padding: 10 }}
            />
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 18 }}>
              <button
                type="button"
                className="akyc26-btn akyc26-btn-outline"
                onClick={() => setShowRevokeModal(false)}
              >
                {t("kycAudit.detail.modals.cancel")}
              </button>
              <button
                type="button"
                className="akyc26-btn akyc26-btn-amber"
                disabled={reviewMutation.isPending}
                onClick={() => reviewMutation.mutate({ decision: "pending", reason: revokeReason.trim() })}
              >
                {t("kycAudit.detail.modals.revokeConfirm")}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
