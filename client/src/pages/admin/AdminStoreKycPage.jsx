import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  ShieldCheck,
  Clock,
  FileText,
  CheckCircle2,
  XCircle,
  Search,
  RefreshCw,
  AlertTriangle,
  X,
  ChevronLeft,
  ChevronRight,
  Store as StoreIcon,
  FileWarning,
} from "lucide-react";
import { fetchAdminKycRequests } from "../../api/seller2026/kyc.ts";
import "./admin-kyc.css";

const StatusPill = ({ status, t }) => {
  const key = ["pending", "approved", "rejected", "incomplete"].includes(status)
    ? status
    : "incomplete";
  const Icon =
    key === "pending"
      ? Clock
      : key === "approved"
        ? CheckCircle2
        : key === "rejected"
          ? XCircle
          : FileWarning;

  return (
    <span className={`akyc26-status-pill is-${key}`}>
      <Icon size={12} />
      <span>{t(`kycAudit.statuses.${key}`)}</span>
    </span>
  );
};

export default function AdminStoreKycPage() {
  const { t, i18n } = useTranslation("admin");
  const dateLocale = (i18n.resolvedLanguage || i18n.language || "id")
    .toLowerCase()
    .startsWith("en")
    ? "en-US"
    : "id-ID";

  const [statusTab, setStatusTab] = useState("ALL");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const limit = 15;

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const { data, isLoading, isError, isFetching, refetch } = useQuery({
    queryKey: ["admin-kyc-requests", statusTab, search, page],
    queryFn: () =>
      fetchAdminKycRequests({
        page,
        limit,
        status: statusTab,
        search,
      }),
    keepPreviousData: true,
  });

  const items = data?.items || [];
  const summary = data?.summary || {
    total: 0,
    pending: 0,
    approved: 0,
    rejected: 0,
    incomplete: 0,
  };
  const pagination = data?.pagination || {
    page,
    limit,
    total: items.length,
    totalPages: 1,
  };

  const fromItem = pagination.total === 0 ? 0 : (pagination.page - 1) * pagination.limit + 1;
  const toItem = Math.min(pagination.total, pagination.page * pagination.limit);

  const handleResetFilters = () => {
    setStatusTab("ALL");
    setSearchInput("");
    setSearch("");
    setPage(1);
  };

  const renderBusinessTypeLabel = (raw) => {
    const key = String(raw || "individual").toLowerCase();
    return t(`kycAudit.businessTypes.${key}`, { defaultValue: raw || "-" });
  };

  return (
    <div className="akyc26-root">
      {/* Header */}
      <div className="akyc26-header">
        <div>
          <h1 className="akyc26-title">
            <ShieldCheck size={26} color="#10b981" />
            <span>{t("kycAudit.title")}</span>
          </h1>
          <p className="akyc26-subtitle">{t("kycAudit.subtitle")}</p>
        </div>

        <button
          type="button"
          className="akyc26-btn akyc26-btn-outline"
          onClick={() => refetch()}
          disabled={isFetching}
        >
          <RefreshCw size={14} className={isFetching ? "animate-spin" : ""} />
          <span>{t("kycAudit.refresh")}</span>
        </button>
      </div>

      {/* KPI Summary Cards */}
      <div className="akyc26-kpis">
        <div className="akyc26-kpi-card">
          <div className="akyc26-kpi-icon is-blue">
            <StoreIcon size={18} />
          </div>
          <div>
            <div className="akyc26-kpi-value">{summary.total}</div>
            <div className="akyc26-kpi-label">{t("kycAudit.kpis.total")}</div>
          </div>
        </div>

        <div className="akyc26-kpi-card">
          <div className="akyc26-kpi-icon is-amber">
            <Clock size={18} />
          </div>
          <div>
            <div className="akyc26-kpi-value">{summary.pending}</div>
            <div className="akyc26-kpi-label">{t("kycAudit.kpis.pending")}</div>
          </div>
        </div>

        <div className="akyc26-kpi-card">
          <div className="akyc26-kpi-icon is-green">
            <CheckCircle2 size={18} />
          </div>
          <div>
            <div className="akyc26-kpi-value">{summary.approved}</div>
            <div className="akyc26-kpi-label">{t("kycAudit.kpis.approved")}</div>
          </div>
        </div>

        <div className="akyc26-kpi-card">
          <div className="akyc26-kpi-icon is-red">
            <XCircle size={18} />
          </div>
          <div>
            <div className="akyc26-kpi-value">{summary.rejected}</div>
            <div className="akyc26-kpi-label">{t("kycAudit.kpis.rejected")}</div>
          </div>
        </div>

        <div className="akyc26-kpi-card">
          <div className="akyc26-kpi-icon is-slate">
            <FileWarning size={18} />
          </div>
          <div>
            <div className="akyc26-kpi-value">{summary.incomplete}</div>
            <div className="akyc26-kpi-label">{t("kycAudit.kpis.incomplete")}</div>
          </div>
        </div>
      </div>

      {/* Filter Tabs & Search Toolbar */}
      <div className="akyc26-toolbar">
        <div className="akyc26-tabs">
          {[
            { id: "ALL", label: `${t("kycAudit.tabs.all")} (${summary.total})` },
            { id: "pending", label: `${t("kycAudit.tabs.pending")} (${summary.pending})` },
            { id: "approved", label: `${t("kycAudit.tabs.approved")} (${summary.approved})` },
            { id: "rejected", label: `${t("kycAudit.tabs.rejected")} (${summary.rejected})` },
            { id: "incomplete", label: `${t("kycAudit.tabs.incomplete")} (${summary.incomplete})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setStatusTab(tab.id);
                setPage(1);
              }}
              className={`akyc26-tab ${statusTab === tab.id ? "is-active" : ""}`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="akyc26-search-wrap">
          <Search size={15} className="akyc26-search-icon" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder={t("kycAudit.searchPlaceholder")}
            className="akyc26-search-input"
          />
          {searchInput ? (
            <button
              type="button"
              className="akyc26-search-clear"
              onClick={() => {
                setSearchInput("");
                setSearch("");
                setPage(1);
              }}
              aria-label={t("kycAudit.clearSearch")}
            >
              <X size={14} />
            </button>
          ) : null}
        </div>
      </div>

      {/* Main Table Card */}
      <div className="akyc26-card">
        {isLoading ? (
          <div style={{ padding: 40, textAlign: "center" }}>
            <RefreshCw size={22} className="animate-spin" style={{ display: "inline", marginBottom: 8 }} />
            <div style={{ fontSize: 13.5, opacity: 0.75 }}>{t("kycAudit.states.loading")}</div>
          </div>
        ) : isError ? (
          <div style={{ padding: 40, textAlign: "center" }}>
            <AlertTriangle size={28} color="#ef4444" style={{ display: "inline", marginBottom: 8 }} />
            <div style={{ fontWeight: 700, marginBottom: 10 }}>{t("kycAudit.states.loadError")}</div>
            <button
              type="button"
              className="akyc26-btn akyc26-btn-outline"
              onClick={() => refetch()}
            >
              <RefreshCw size={14} />
              <span>{t("kycAudit.states.retry")}</span>
            </button>
          </div>
        ) : items.length === 0 ? (
          <div style={{ padding: 40, textAlign: "center" }}>
            <FileText size={32} style={{ display: "inline", marginBottom: 8, opacity: 0.5 }} />
            <div style={{ fontWeight: 700, fontSize: 15 }}>{t("kycAudit.states.emptyTitle")}</div>
            <div style={{ fontSize: 13, opacity: 0.7, marginTop: 4 }}>{t("kycAudit.states.emptyHint")}</div>
            {(statusTab !== "ALL" || search) ? (
              <button
                type="button"
                className="akyc26-btn akyc26-btn-outline"
                style={{ marginTop: 12 }}
                onClick={handleResetFilters}
              >
                {t("kycAudit.states.resetFilters")}
              </button>
            ) : null}
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="akyc26-table-responsive">
              <table className="akyc26-table">
                <thead>
                  <tr>
                    <th>{t("kycAudit.columns.requestId")}</th>
                    <th>{t("kycAudit.columns.store")}</th>
                    <th>{t("kycAudit.columns.owner")}</th>
                    <th>{t("kycAudit.columns.businessType")}</th>
                    <th>{t("kycAudit.columns.documents")}</th>
                    <th>{t("kycAudit.columns.status")}</th>
                    <th>{t("kycAudit.columns.submitted")}</th>
                    <th style={{ textAlign: "right" }}>{t("kycAudit.columns.actions")}</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((req) => {
                    const comp = req.completeness || {
                      hasIdentityNumber: false,
                      hasTaxId: false,
                    };
                    return (
                      <tr key={req.id}>
                        <td>
                          <span className="akyc26-id-chip">{req.id}</span>
                        </td>
                        <td>
                          <div style={{ fontWeight: 700 }}>{req.storeName || `Store #${req.storeId}`}</div>
                          <div style={{ fontSize: 11, opacity: 0.7 }}>ID #{req.storeId}</div>
                        </td>
                        <td>
                          <div style={{ fontWeight: 600 }}>{req.data?.fullName || req.owner?.name || "-"}</div>
                          <div style={{ fontSize: 11, opacity: 0.7 }}>{req.owner?.email || "-"}</div>
                        </td>
                        <td>{renderBusinessTypeLabel(req.data?.businessType)}</td>
                        <td>
                          <div className="akyc26-doc-chips">
                            <span className={`akyc26-doc-chip ${comp.hasIdentityNumber ? "is-ok" : "is-missing"}`}>
                              {comp.hasIdentityNumber ? t("kycAudit.docs.nikOk") : t("kycAudit.docs.nikMissing")}
                            </span>
                            <span className={`akyc26-doc-chip ${comp.hasTaxId ? "is-ok" : "is-missing"}`}>
                              {comp.hasTaxId ? t("kycAudit.docs.npwpOk") : t("kycAudit.docs.npwpMissing")}
                            </span>
                          </div>
                        </td>
                        <td>
                          <StatusPill status={req.status} t={t} />
                        </td>
                        <td style={{ whiteSpace: "nowrap", fontSize: 12, opacity: 0.8 }}>
                          {new Date(req.submittedAt).toLocaleDateString(dateLocale)}
                        </td>
                        <td style={{ textAlign: "right" }}>
                          <Link
                            to={`/admin/online-store/kyc-audit/${req.id}`}
                            className="akyc26-btn akyc26-btn-outline"
                            style={{ height: 32, padding: "0 12px", fontSize: 12 }}
                          >
                            {t("kycAudit.actions.review")}
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Card Feed */}
            <div className="akyc26-mobile-list">
              {items.map((req) => {
                const comp = req.completeness || {
                  hasIdentityNumber: false,
                  hasTaxId: false,
                };
                return (
                  <div key={`mobile-${req.id}`} className="akyc26-mobile-card">
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                      <span className="akyc26-id-chip">{req.id}</span>
                      <StatusPill status={req.status} t={t} />
                    </div>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 14 }}>
                        {req.storeName || `Store #${req.storeId}`}
                      </div>
                      <div style={{ fontSize: 12, opacity: 0.8 }}>
                        {req.data?.fullName || req.owner?.name || "-"} • {renderBusinessTypeLabel(req.data?.businessType)}
                      </div>
                    </div>
                    <div className="akyc26-doc-chips">
                      <span className={`akyc26-doc-chip ${comp.hasIdentityNumber ? "is-ok" : "is-missing"}`}>
                        {comp.hasIdentityNumber ? t("kycAudit.docs.nikOk") : t("kycAudit.docs.nikMissing")}
                      </span>
                      <span className={`akyc26-doc-chip ${comp.hasTaxId ? "is-ok" : "is-missing"}`}>
                        {comp.hasTaxId ? t("kycAudit.docs.npwpOk") : t("kycAudit.docs.npwpMissing")}
                      </span>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 4 }}>
                      <span style={{ fontSize: 11.5, opacity: 0.7 }}>
                        {new Date(req.submittedAt).toLocaleDateString(dateLocale)}
                      </span>
                      <Link
                        to={`/admin/online-store/kyc-audit/${req.id}`}
                        className="akyc26-btn akyc26-btn-emerald"
                        style={{ height: 32, padding: "0 12px", fontSize: 12 }}
                      >
                        {t("kycAudit.actions.review")}
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Pagination Footer */}
            <div className="akyc26-pagination">
              <span>
                {t("kycAudit.pagination.summary", {
                  from: fromItem,
                  to: toItem,
                  total: pagination.total,
                })}
              </span>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <button
                  type="button"
                  className="akyc26-btn akyc26-btn-outline"
                  style={{ height: 32, padding: "0 10px" }}
                  disabled={pagination.page <= 1 || isFetching}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft size={14} />
                  <span>{t("kycAudit.pagination.previous")}</span>
                </button>
                <span style={{ fontWeight: 700 }}>
                  {t("kycAudit.pagination.pageOf", {
                    page: pagination.page,
                    totalPages: Math.max(1, pagination.totalPages || 1),
                  })}
                </span>
                <button
                  type="button"
                  className="akyc26-btn akyc26-btn-outline"
                  style={{ height: 32, padding: "0 10px" }}
                  disabled={pagination.page >= (pagination.totalPages || 1) || isFetching}
                  onClick={() => setPage((p) => p + 1)}
                >
                  <span>{t("kycAudit.pagination.next")}</span>
                  <ChevronRight size={14} />
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
