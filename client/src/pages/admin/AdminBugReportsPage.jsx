import { useState, useEffect, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import {
  Bug,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Search,
  ExternalLink,
  Copy,
  Check,
  Mail,
  Send,
  Terminal,
  User as UserIcon,
  RefreshCw,
  X,
  FileCode,
  ShieldCheck,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
} from "lucide-react";
import {
  fetchAdminBugReports,
  fetchAdminBugReportDetail,
  updateAdminBugReportStatus,
  resolveAdminBugReport,
} from "../../api/adminBugReports.ts";
import "./admin-bug-reports.css";

const STATUS_STYLE = {
  NEW: {
    bg: "rgba(239, 68, 68, 0.12)",
    color: "#ef4444",
    border: "rgba(239, 68, 68, 0.25)",
  },
  INVESTIGATING: {
    bg: "rgba(245, 158, 11, 0.12)",
    color: "#f59e0b",
    border: "rgba(245, 158, 11, 0.25)",
  },
  FIXED: {
    bg: "rgba(16, 185, 129, 0.12)",
    color: "#10b981",
    border: "rgba(16, 185, 129, 0.25)",
  },
  CLOSED: {
    bg: "rgba(100, 116, 139, 0.12)",
    color: "#64748b",
    border: "rgba(100, 116, 139, 0.25)",
  },
};

const PRIORITY_STYLE = {
  LOW: {
    bg: "rgba(100, 116, 139, 0.12)",
    color: "#64748b",
    border: "rgba(100, 116, 139, 0.25)",
  },
  MEDIUM: {
    bg: "rgba(56, 189, 248, 0.12)",
    color: "#0284c7",
    border: "rgba(56, 189, 248, 0.28)",
  },
  HIGH: {
    bg: "rgba(245, 158, 11, 0.14)",
    color: "#d97706",
    border: "rgba(245, 158, 11, 0.3)",
  },
  CRITICAL: {
    bg: "rgba(239, 68, 68, 0.15)",
    color: "#ef4444",
    border: "rgba(239, 68, 68, 0.35)",
  },
};

const PRIORITY_OPTIONS = ["LOW", "MEDIUM", "HIGH", "CRITICAL"];

export default function AdminBugReportsPage() {
  const { t, i18n } = useTranslation("admin");
  const queryClient = useQueryClient();

  const currentUiLang = (i18n.resolvedLanguage || i18n.language || "id")
    .toLowerCase()
    .startsWith("en")
    ? "en"
    : "id";
  const dateLocale = currentUiLang === "en" ? "en-US" : "id-ID";

  const [activeTab, setActiveTab] = useState("ALL");
  const [priorityFilter, setPriorityFilter] = useState("ALL");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const limit = 20;

  const [selectedReportId, setSelectedReportId] = useState(null);
  const [resolutionNoteInput, setResolutionNoteInput] = useState("");
  const [sendEmailChecked, setSendEmailChecked] = useState(true);
  const [emailLang, setEmailLang] = useState(currentUiLang);
  const [copiedStack, setCopiedStack] = useState(false);
  const [copiedBundle, setCopiedBundle] = useState(false);
  const [actionSuccessMsg, setActionSuccessMsg] = useState("");
  const [actionErrorMsg, setActionErrorMsg] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    setEmailLang(currentUiLang);
  }, [currentUiLang]);

  const { data, isLoading, isError, refetch, isFetching } = useQuery({
    queryKey: ["admin-bug-reports", activeTab, priorityFilter, search, page],
    queryFn: () =>
      fetchAdminBugReports({
        page,
        limit,
        status: activeTab,
        priority: priorityFilter,
        search,
      }),
    keepPreviousData: true,
  });

  const { data: detailData, isLoading: isLoadingDetail } = useQuery({
    queryKey: ["admin-bug-report-detail", selectedReportId],
    queryFn: () => fetchAdminBugReportDetail(selectedReportId),
    enabled: !!selectedReportId,
  });

  const showSuccessBanner = (message) => {
    setActionErrorMsg("");
    setActionSuccessMsg(message);
    setTimeout(() => setActionSuccessMsg(""), 5000);
  };

  const showErrorBanner = (message) => {
    setActionSuccessMsg("");
    setActionErrorMsg(message);
    setTimeout(() => setActionErrorMsg(""), 5000);
  };

  const resolveMutation = useMutation({
    mutationFn: ({ id, resolutionNote, sendEmailNotification, emailLang: targetLang }) =>
      resolveAdminBugReport(id, {
        resolutionNote,
        sendEmailNotification,
        emailLang: targetLang,
      }),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["admin-bug-reports"] });
      queryClient.invalidateQueries({ queryKey: ["admin-bug-report-detail", selectedReportId] });
      const baseMsg = t("bugReports.toasts.resolvedSuccess");
      const emailMsg = result?.emailSent ? ` ${t("bugReports.toasts.resolvedEmailSent")}` : "";
      showSuccessBanner(`${baseMsg}${emailMsg}`);
    },
    onError: (err) => {
      showErrorBanner(err?.response?.data?.message || t("bugReports.toasts.genericError"));
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status, priority }) => updateAdminBugReportStatus(id, { status, priority }),
    onSuccess: (_result, variables) => {
      queryClient.invalidateQueries({ queryKey: ["admin-bug-reports"] });
      queryClient.invalidateQueries({ queryKey: ["admin-bug-report-detail", selectedReportId] });
      showSuccessBanner(
        variables?.priority && !variables?.status
          ? t("bugReports.toasts.priorityUpdated")
          : t("bugReports.toasts.statusUpdated")
      );
    },
    onError: (err) => {
      showErrorBanner(err?.response?.data?.message || t("bugReports.toasts.genericError"));
    },
  });

  const templates = useMemo(() => {
    const raw = t("bugReports.drawer.templates", { returnObjects: true });
    return Array.isArray(raw) ? raw : [];
  }, [t]);

  const handleOpenDetail = (item) => {
    setSelectedReportId(item.id);
    setResolutionNoteInput(item.resolutionNote || templates[0]?.text || "");
    setSendEmailChecked(Boolean(item.reporterEmail));
    setEmailLang(currentUiLang);
    setActionSuccessMsg("");
    setActionErrorMsg("");
  };

  const handleCloseDetail = () => {
    setSelectedReportId(null);
    setActionSuccessMsg("");
    setActionErrorMsg("");
  };

  const handleCopyStack = (stackText) => {
    if (!stackText || !navigator?.clipboard) return;
    navigator.clipboard.writeText(stackText).then(() => {
      setCopiedStack(true);
      setTimeout(() => setCopiedStack(false), 2000);
    });
  };

  const handleCopyDebugBundle = (report) => {
    if (!report || !navigator?.clipboard) return;
    const bundle = [
      `Ticket: #${report.ticketNumber}`,
      `Status: ${report.status} | Priority: ${report.priority || "MEDIUM"}`,
      `Page URL: ${report.pageUrl}`,
      `Error: ${report.errorName}: ${report.errorMessage}`,
      `Reporter: ${report.reporterEmail || "-"} (${report.reporter?.role || "Guest"})`,
      `Reported At: ${report.createdAt}`,
      `User Agent: ${report.userAgent || "-"}`,
      report.userNote ? `Reporter Note: ${report.userNote}` : "",
      report.stackTrace || report.errorStack
        ? `\n--- Stack Trace ---\n${report.stackTrace || report.errorStack}`
        : "",
    ]
      .filter(Boolean)
      .join("\n");

    navigator.clipboard.writeText(bundle).then(() => {
      setCopiedBundle(true);
      setTimeout(() => setCopiedBundle(false), 2000);
    });
  };

  const handleTabChange = (nextTab) => {
    setActiveTab(nextTab);
    setPage(1);
  };

  const handlePriorityChange = (nextPriority) => {
    setPriorityFilter(nextPriority);
    setPage(1);
  };

  const handleResetFilters = () => {
    setActiveTab("ALL");
    setPriorityFilter("ALL");
    setSearchInput("");
    setSearch("");
    setPage(1);
  };

  const activeReport = detailData || data?.items?.find((r) => r.id === selectedReportId) || null;
  const items = data?.items || [];
  const summary = data?.summary || { total: 0, new: 0, investigating: 0, fixed: 0, closed: 0 };
  const pagination = data?.pagination || {
    page,
    limit,
    total: items.length,
    totalPages: 1,
  };

  const fromItem = pagination.total === 0 ? 0 : (pagination.page - 1) * pagination.limit + 1;
  const toItem = Math.min(pagination.total, pagination.page * pagination.limit);

  const renderStatusPill = (status) => {
    const style = STATUS_STYLE[status] || STATUS_STYLE.NEW;
    const label = t(`bugReports.statusLabels.${status}`, { defaultValue: status });
    return (
      <span
        className="abr26-status-pill"
        style={{
          backgroundColor: style.bg,
          color: style.color,
          borderColor: style.border,
        }}
      >
        {label}
      </span>
    );
  };

  const renderPriorityPill = (priority) => {
    const key = priority || "MEDIUM";
    const style = PRIORITY_STYLE[key] || PRIORITY_STYLE.MEDIUM;
    const label = t(`bugReports.priority.${key}`, { defaultValue: key });
    return (
      <span
        className="abr26-priority-pill"
        style={{
          backgroundColor: style.bg,
          color: style.color,
          borderColor: style.border,
        }}
      >
        {label}
      </span>
    );
  };

  return (
    <div className="abr26-root">
      {/* Header Bar */}
      <div className="abr26-header">
        <div>
          <div className="abr26-badge">
            <ShieldCheck size={14} />
            <span>{t("bugReports.badge")}</span>
          </div>
          <h1 className="abr26-title">{t("bugReports.title")}</h1>
          <p className="abr26-subtitle">{t("bugReports.subtitle")}</p>
        </div>

        <button
          type="button"
          className="abr26-refresh-btn"
          onClick={() => refetch()}
          disabled={isFetching}
        >
          <RefreshCw size={15} className={isFetching ? "abr26-spin" : ""} />
          <span>{t("bugReports.refresh")}</span>
        </button>
      </div>

      {/* Summary KPI Cards */}
      <div className="abr26-kpis">
        <div className="abr26-kpi-card">
          <div className="abr26-kpi-icon is-blue">
            <Bug size={20} />
          </div>
          <div>
            <div className="abr26-kpi-value">{summary.total}</div>
            <div className="abr26-kpi-label">{t("bugReports.kpis.total")}</div>
          </div>
        </div>

        <div className="abr26-kpi-card">
          <div className="abr26-kpi-icon is-red">
            <AlertTriangle size={20} />
          </div>
          <div>
            <div className="abr26-kpi-value">{summary.new}</div>
            <div className="abr26-kpi-label">{t("bugReports.kpis.new")}</div>
          </div>
        </div>

        <div className="abr26-kpi-card">
          <div className="abr26-kpi-icon is-amber">
            <Clock size={20} />
          </div>
          <div>
            <div className="abr26-kpi-value">{summary.investigating}</div>
            <div className="abr26-kpi-label">{t("bugReports.kpis.investigating")}</div>
          </div>
        </div>

        <div className="abr26-kpi-card">
          <div className="abr26-kpi-icon is-green">
            <CheckCircle2 size={20} />
          </div>
          <div>
            <div className="abr26-kpi-value">{summary.fixed}</div>
            <div className="abr26-kpi-label">{t("bugReports.kpis.fixed")}</div>
          </div>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="abr26-toolbar">
        <div className="abr26-tabs">
          {[
            { id: "ALL", label: `${t("bugReports.tabs.all")} (${summary.total})` },
            { id: "NEW", label: `${t("bugReports.tabs.new")} (${summary.new})` },
            {
              id: "INVESTIGATING",
              label: `${t("bugReports.tabs.investigating")} (${summary.investigating})`,
            },
            { id: "FIXED", label: `${t("bugReports.tabs.fixed")} (${summary.fixed})` },
            { id: "CLOSED", label: `${t("bugReports.tabs.closed")} (${summary.closed})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleTabChange(tab.id)}
              className={`abr26-tab ${activeTab === tab.id ? "is-active" : ""}`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="abr26-toolbar-controls">
          <select
            aria-label={t("bugReports.priority.label")}
            value={priorityFilter}
            onChange={(e) => handlePriorityChange(e.target.value)}
            className="abr26-priority-select"
          >
            <option value="ALL">{t("bugReports.priority.all")}</option>
            {PRIORITY_OPTIONS.map((prio) => (
              <option key={prio} value={prio}>
                {t(`bugReports.priority.${prio}`)}
              </option>
            ))}
          </select>

          <div className="abr26-search-wrap">
            <Search size={15} className="abr26-search-icon" />
            <input
              type="text"
              placeholder={t("bugReports.searchPlaceholder")}
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="abr26-search-input"
            />
            {searchInput ? (
              <button
                type="button"
                className="abr26-search-clear"
                onClick={() => {
                  setSearchInput("");
                  setSearch("");
                  setPage(1);
                }}
                aria-label={t("bugReports.clearSearch")}
              >
                <X size={14} />
              </button>
            ) : null}
          </div>
        </div>
      </div>

      {/* Main Content Card */}
      <div className="abr26-table-card">
        {isLoading ? (
          <div className="abr26-empty-state">
            <RefreshCw size={24} className="abr26-spin" />
            <p>{t("bugReports.states.loading")}</p>
          </div>
        ) : isError ? (
          <div className="abr26-empty-state">
            <AlertTriangle size={36} strokeWidth={1.5} color="#ef4444" />
            <h3>{t("bugReports.states.errorTitle")}</h3>
            <p>{t("bugReports.states.errorHint")}</p>
            <button
              type="button"
              className="abr26-refresh-btn"
              onClick={() => refetch()}
              style={{ marginTop: 12 }}
            >
              <RefreshCw size={14} />
              <span>{t("bugReports.states.retry")}</span>
            </button>
          </div>
        ) : items.length === 0 ? (
          <div className="abr26-empty-state">
            <Bug size={40} strokeWidth={1.5} />
            <h3>{t("bugReports.states.emptyTitle")}</h3>
            <p>{t("bugReports.states.emptyHint")}</p>
            {(activeTab !== "ALL" || priorityFilter !== "ALL" || search) ? (
              <button
                type="button"
                className="abr26-btn-secondary"
                onClick={handleResetFilters}
                style={{ marginTop: 12 }}
              >
                {t("bugReports.states.resetFilters")}
              </button>
            ) : null}
          </div>
        ) : (
          <>
            {/* Desktop / Tablet Table */}
            <div className="abr26-table-responsive">
              <table className="abr26-table">
                <thead>
                  <tr>
                    <th>{t("bugReports.columns.ticket")}</th>
                    <th>{t("bugReports.columns.page")}</th>
                    <th>{t("bugReports.columns.error")}</th>
                    <th>{t("bugReports.columns.priority")}</th>
                    <th>{t("bugReports.columns.reporter")}</th>
                    <th>{t("bugReports.columns.status")}</th>
                    <th>{t("bugReports.columns.createdAt")}</th>
                    <th style={{ textAlign: "right" }}>{t("bugReports.columns.actions")}</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => {
                    const isSelected = selectedReportId === item.id;
                    return (
                      <tr
                        key={item.id}
                        className={isSelected ? "is-selected" : ""}
                        onClick={() => handleOpenDetail(item)}
                      >
                        <td>
                          <span className="abr26-ticket-chip">#{item.ticketNumber}</span>
                        </td>
                        <td>
                          <div className="abr26-page-url" title={item.pageUrl}>
                            {item.pageUrl}
                          </div>
                        </td>
                        <td>
                          <div className="abr26-error-name">{item.errorName}</div>
                        </td>
                        <td>{renderPriorityPill(item.priority)}</td>
                        <td>
                          <div className="abr26-reporter">
                            <span className="abr26-reporter-email">
                              {item.reporterEmail || "-"}
                            </span>
                            {item.reporter?.role ? (
                              <span className="abr26-role-pill">{item.reporter.role}</span>
                            ) : (
                              <span className="abr26-guest-pill">
                                {item.reporterUserId
                                  ? t("bugReports.reporter.registeredUser")
                                  : t("bugReports.reporter.guestBrowser")}
                              </span>
                            )}
                          </div>
                        </td>
                        <td>{renderStatusPill(item.status)}</td>
                        <td className="abr26-date">
                          {new Date(item.createdAt).toLocaleString(dateLocale, {
                            dateStyle: "short",
                            timeStyle: "short",
                          })}
                        </td>
                        <td style={{ textAlign: "right" }}>
                          <button
                            type="button"
                            className="abr26-action-btn"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleOpenDetail(item);
                            }}
                          >
                            {t("bugReports.actions.reviewAndResolve")}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Card Feed */}
            <div className="abr26-mobile-list">
              {items.map((item) => (
                <div
                  key={`mobile-${item.id}`}
                  className="abr26-mobile-card"
                  onClick={() => handleOpenDetail(item)}
                >
                  <div className="abr26-mobile-card-top">
                    <span className="abr26-ticket-chip">#{item.ticketNumber}</span>
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      {renderPriorityPill(item.priority)}
                      {renderStatusPill(item.status)}
                    </div>
                  </div>
                  <div className="abr26-error-name">{item.errorName}</div>
                  <div className="abr26-page-url" style={{ maxWidth: "100%" }}>
                    {item.pageUrl}
                  </div>
                  <div className="abr26-mobile-card-top">
                    <span className="abr26-reporter-email">
                      {item.reporterEmail || t("bugReports.reporter.guestBrowser")}
                    </span>
                    <span className="abr26-date">
                      {new Date(item.createdAt).toLocaleString(dateLocale, {
                        dateStyle: "short",
                        timeStyle: "short",
                      })}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {/* Pagination Footer */}
            <div className="abr26-pagination">
              <span>
                {t("bugReports.pagination.summary", {
                  from: fromItem,
                  to: toItem,
                  total: pagination.total,
                })}
              </span>
              <div className="abr26-pagination-actions">
                <button
                  type="button"
                  className="abr26-page-btn"
                  disabled={pagination.page <= 1 || isFetching}
                  onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                >
                  <ChevronLeft size={14} />
                  <span>{t("bugReports.pagination.previous")}</span>
                </button>
                <span className="abr26-page-indicator">
                  {t("bugReports.pagination.pageOf", {
                    page: pagination.page,
                    totalPages: Math.max(1, pagination.totalPages || 1),
                  })}
                </span>
                <button
                  type="button"
                  className="abr26-page-btn"
                  disabled={pagination.page >= (pagination.totalPages || 1) || isFetching}
                  onClick={() => setPage((prev) => prev + 1)}
                >
                  <span>{t("bugReports.pagination.next")}</span>
                  <ChevronRight size={14} />
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Resolution Detail Drawer */}
      {selectedReportId && activeReport ? (
        <div className="abr26-modal-backdrop" onClick={handleCloseDetail}>
          <div className="abr26-modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="abr26-modal-header">
              <div>
                <div className="abr26-modal-ticket">
                  <span className="abr26-ticket-chip">#{activeReport.ticketNumber}</span>
                  {renderStatusPill(activeReport.status)}
                  {renderPriorityPill(activeReport.priority)}
                </div>
                <h2 className="abr26-modal-title">{activeReport.errorName}</h2>
              </div>
              <div className="abr26-modal-header-actions">
                <button
                  type="button"
                  className="abr26-copy-bundle-btn"
                  onClick={() => handleCopyDebugBundle(activeReport)}
                >
                  {copiedBundle ? <Check size={13} color="#10b981" /> : <ClipboardList size={13} />}
                  <span>
                    {copiedBundle
                      ? t("bugReports.drawer.copiedDebugBundle")
                      : t("bugReports.drawer.copyDebugBundle")}
                  </span>
                </button>
                <button
                  type="button"
                  className="abr26-modal-close"
                  onClick={handleCloseDetail}
                  aria-label={t("bugReports.drawer.closeLabel")}
                >
                  <X size={20} />
                </button>
              </div>
            </div>

            <div className="abr26-modal-body">
              {actionSuccessMsg ? (
                <div className="abr26-alert-success">
                  <CheckCircle2 size={16} />
                  <span>{actionSuccessMsg}</span>
                </div>
              ) : null}

              {actionErrorMsg ? (
                <div className="abr26-alert-error">
                  <AlertTriangle size={16} />
                  <span>{actionErrorMsg}</span>
                </div>
              ) : null}

              {/* Triage & Priority Controls */}
              <div className="abr26-detail-section">
                <h4 className="abr26-section-label">
                  <ShieldCheck size={14} />
                  <span>{t("bugReports.drawer.sections.workflow")}</span>
                </h4>
                <div className="abr26-workflow-grid">
                  <div>
                    <div className="abr26-info-label">{t("bugReports.drawer.fields.priority")}</div>
                    <select
                      aria-label={t("bugReports.drawer.fields.priority")}
                      value={activeReport.priority || "MEDIUM"}
                      disabled={statusMutation.isPending}
                      onChange={(e) =>
                        statusMutation.mutate({
                          id: activeReport.id,
                          priority: e.target.value,
                        })
                      }
                      className="abr26-priority-select"
                      style={{ width: "100%", marginTop: 4 }}
                    >
                      {PRIORITY_OPTIONS.map((prio) => (
                        <option key={prio} value={prio}>
                          {t(`bugReports.priority.${prio}`)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <div className="abr26-info-label">{t("bugReports.drawer.fields.status")}</div>
                    <div style={{ marginTop: 8 }}>{renderStatusPill(activeReport.status)}</div>
                  </div>
                </div>
              </div>

              {/* Technical Error Details */}
              <div className="abr26-detail-section">
                <h4 className="abr26-section-label">
                  <Terminal size={14} />
                  <span>{t("bugReports.drawer.sections.diagnostics")}</span>
                </h4>
                <div className="abr26-info-grid">
                  <div className="abr26-info-item">
                    <span className="abr26-info-label">{t("bugReports.drawer.fields.pageUrl")}:</span>
                    <a
                      href={activeReport.pageUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="abr26-link"
                    >
                      {activeReport.pageUrl} <ExternalLink size={12} />
                    </a>
                  </div>
                  <div className="abr26-info-item">
                    <span className="abr26-info-label">
                      {t("bugReports.drawer.fields.reportedAt")}:
                    </span>
                    <span>
                      {new Date(activeReport.createdAt).toLocaleString(dateLocale, {
                        dateStyle: "long",
                        timeStyle: "medium",
                      })}
                    </span>
                  </div>
                  <div className="abr26-info-item">
                    <span className="abr26-info-label">{t("bugReports.drawer.fields.browser")}:</span>
                    <span className="abr26-ua-text">{activeReport.userAgent || "-"}</span>
                  </div>
                </div>

                <div className="abr26-error-msg-box">
                  <strong>{activeReport.errorName}:</strong> {activeReport.errorMessage}
                </div>
              </div>

              {/* User Note if any */}
              {activeReport.userNote ? (
                <div className="abr26-detail-section">
                  <h4 className="abr26-section-label">
                    <UserIcon size={14} />
                    <span>{t("bugReports.drawer.sections.userNote")}</span>
                  </h4>
                  <div className="abr26-user-note">"{activeReport.userNote}"</div>
                </div>
              ) : null}

              {/* Stack Trace */}
              <div className="abr26-detail-section">
                <div className="abr26-section-header">
                  <h4 className="abr26-section-label">
                    <FileCode size={14} />
                    <span>{t("bugReports.drawer.sections.stackTrace")}</span>
                  </h4>
                  <button
                    type="button"
                    className="abr26-copy-btn"
                    onClick={() => handleCopyStack(activeReport.errorStack || activeReport.stackTrace)}
                  >
                    {copiedStack ? <Check size={12} color="#10b981" /> : <Copy size={12} />}
                    <span>{copiedStack ? "Copied" : "Copy Trace"}</span>
                  </button>
                </div>
                {isLoadingDetail ? (
                  <pre className="abr26-stack-trace">...</pre>
                ) : (
                  <pre className="abr26-stack-trace">
                    {activeReport.errorStack ||
                      activeReport.stackTrace ||
                      t("bugReports.drawer.fields.noStackTrace")}
                  </pre>
                )}
              </div>

              {/* Reporter Info */}
              <div className="abr26-detail-section">
                <h4 className="abr26-section-label">
                  <Mail size={14} />
                  <span>{t("bugReports.drawer.sections.reporter")}</span>
                </h4>
                <div className="abr26-reporter-box">
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 13 }}>
                      {activeReport.reporterEmail || t("bugReports.reporter.guestBrowser")}
                    </div>
                    <div style={{ fontSize: 11, color: "var(--admin-muted)" }}>
                      {activeReport.reporter?.name
                        ? `${activeReport.reporter.name} (${activeReport.reporter.role})`
                        : activeReport.reporterUserId
                          ? t("bugReports.reporter.registeredUser")
                          : t("bugReports.reporter.guestBrowser")}
                    </div>
                  </div>
                </div>
              </div>

              {/* Resolution History (if previously resolved) */}
              {activeReport.resolvedAt || activeReport.resolver?.name ? (
                <div className="abr26-detail-section">
                  <h4 className="abr26-section-label">
                    <CheckCircle2 size={14} />
                    <span>{t("bugReports.drawer.sections.resolutionHistory")}</span>
                  </h4>
                  <div className="abr26-history-box">
                    <div>
                      <div className="abr26-info-label">
                        {t("bugReports.drawer.fields.resolvedAt")}
                      </div>
                      <div style={{ fontSize: 12.5, fontWeight: 700, marginTop: 2 }}>
                        {activeReport.resolvedAt
                          ? new Date(activeReport.resolvedAt).toLocaleString(dateLocale, {
                              dateStyle: "medium",
                              timeStyle: "short",
                            })
                          : "-"}
                      </div>
                    </div>
                    <div>
                      <div className="abr26-info-label">
                        {t("bugReports.drawer.fields.resolvedBy")}
                      </div>
                      <div style={{ fontSize: 12.5, fontWeight: 700, marginTop: 2 }}>
                        {activeReport.resolver?.name ||
                          (activeReport.resolvedBy ? `Admin #${activeReport.resolvedBy}` : "-")}
                      </div>
                    </div>
                  </div>
                </div>
              ) : null}

              {/* Resolution Form */}
              <div className="abr26-resolve-card">
                <h4 className="abr26-section-label" style={{ marginBottom: 10 }}>
                  <CheckCircle2 size={15} color="#10b981" />
                  <span>{t("bugReports.drawer.sections.resolutionForm")}</span>
                </h4>

                {templates.length > 0 ? (
                  <div className="abr26-template-wrap" style={{ marginBottom: 12 }}>
                    <span className="abr26-info-label">{t("bugReports.drawer.templatesLabel")}</span>
                    <div className="abr26-template-chips">
                      {templates.map((tpl) => (
                        <button
                          key={tpl.label}
                          type="button"
                          className="abr26-template-chip"
                          onClick={() => setResolutionNoteInput(tpl.text)}
                        >
                          + {tpl.label}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}

                <div className="abr26-form-group">
                  <label className="abr26-label">
                    {t("bugReports.drawer.resolutionNoteLabel")}
                  </label>
                  <textarea
                    rows={3}
                    className="abr26-textarea"
                    placeholder={t("bugReports.drawer.resolutionNotePlaceholder")}
                    value={resolutionNoteInput}
                    onChange={(e) => setResolutionNoteInput(e.target.value)}
                  />
                </div>

                <div className="abr26-lang-row" style={{ marginBottom: 12 }}>
                  <span className="abr26-info-label">
                    {t("bugReports.drawer.emailLanguageLabel")}
                  </span>
                  <div className="abr26-lang-toggle">
                    {["id", "en"].map((langCode) => (
                      <button
                        key={langCode}
                        type="button"
                        onClick={() => setEmailLang(langCode)}
                        className={`abr26-lang-btn ${emailLang === langCode ? "is-active" : ""}`}
                      >
                        {t(`bugReports.drawer.emailLanguages.${langCode}`)}
                      </button>
                    ))}
                  </div>
                </div>

                {activeReport.reporterEmail ? (
                  <div
                    className="abr26-form-group"
                    style={{ display: "flex", alignItems: "center", gap: 8 }}
                  >
                    <input
                      type="checkbox"
                      id="sendEmailChk"
                      checked={sendEmailChecked}
                      onChange={(e) => setSendEmailChecked(e.target.checked)}
                      className="abr26-checkbox"
                    />
                    <label
                      htmlFor="sendEmailChk"
                      style={{ fontSize: 13, fontWeight: 600, cursor: "pointer" }}
                    >
                      {t("bugReports.drawer.sendEmailLabel", { email: activeReport.reporterEmail })}
                    </label>
                  </div>
                ) : (
                  <p style={{ fontSize: 12, color: "var(--admin-muted)", marginBottom: 12 }}>
                    {t("bugReports.drawer.noEmailHint")}
                  </p>
                )}

                <div className="abr26-resolve-actions">
                  {activeReport.status === "NEW" ? (
                    <button
                      type="button"
                      className="abr26-btn-secondary"
                      disabled={statusMutation.isPending}
                      onClick={() =>
                        statusMutation.mutate({
                          id: activeReport.id,
                          status: "INVESTIGATING",
                        })
                      }
                    >
                      {t("bugReports.drawer.buttons.markInvestigating")}
                    </button>
                  ) : null}

                  {(activeReport.status === "FIXED" || activeReport.status === "CLOSED") ? (
                    <button
                      type="button"
                      className="abr26-btn-reopen"
                      disabled={statusMutation.isPending}
                      onClick={() =>
                        statusMutation.mutate({
                          id: activeReport.id,
                          status: "INVESTIGATING",
                        })
                      }
                    >
                      <RotateCcw size={13} />
                      <span>{t("bugReports.drawer.buttons.reopenTicket")}</span>
                    </button>
                  ) : null}

                  {activeReport.status !== "CLOSED" ? (
                    <button
                      type="button"
                      className="abr26-btn-secondary"
                      disabled={statusMutation.isPending}
                      onClick={() =>
                        statusMutation.mutate({
                          id: activeReport.id,
                          status: "CLOSED",
                        })
                      }
                    >
                      {t("bugReports.drawer.buttons.closeWithoutEmail")}
                    </button>
                  ) : null}

                  <button
                    type="button"
                    className="abr26-btn-resolve"
                    disabled={resolveMutation.isPending}
                    onClick={() => {
                      const trimmed = resolutionNoteInput.trim();
                      if (!trimmed) {
                        showErrorBanner(t("bugReports.toasts.resolutionNoteRequired"));
                        return;
                      }
                      resolveMutation.mutate({
                        id: activeReport.id,
                        resolutionNote: trimmed,
                        sendEmailNotification: sendEmailChecked,
                        emailLang,
                      });
                    }}
                  >
                    <Send size={14} />
                    <span>
                      {resolveMutation.isPending
                        ? t("bugReports.drawer.buttons.resolving")
                        : sendEmailChecked && activeReport.reporterEmail
                          ? t("bugReports.drawer.buttons.resolveAndNotify")
                          : t("bugReports.drawer.buttons.resolveOnly")}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
