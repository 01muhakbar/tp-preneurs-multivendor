import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  ChevronDown,
  X,
  Star,
  Globe,
  ShieldAlert,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
} from "lucide-react";
import {
  fetchAdminLanguages,
  createAdminLanguage,
  updateAdminLanguage,
  deleteAdminLanguage,
  bulkDeleteAdminLanguages,
  bulkActionAdminLanguages,
} from "../lib/adminApi.js";
import { useAuth } from "../auth/useAuth.js";
import { can } from "../constants/permissions.js";
import "./admin/admin-languages.css";

const UI_READY_LOCALES = new Set(["id", "en"]);

const LANGUAGE_PRESETS = [
  { name: "English", displayName: "English", isoCode: "en", flag: "US", direction: "ltr" },
  { name: "Indonesian", displayName: "Bahasa Indonesia", isoCode: "id", flag: "ID", direction: "ltr" },
  { name: "Arabic", displayName: "Arabic", isoCode: "ar", flag: "SA", direction: "rtl" },
  { name: "German", displayName: "German", isoCode: "de", flag: "DE", direction: "ltr" },
  { name: "French", displayName: "French", isoCode: "fr", flag: "FR", direction: "ltr" },
  { name: "Urdu", displayName: "Urdu", isoCode: "ur", flag: "PK", direction: "rtl" },
  { name: "Bengali", displayName: "Bengali", isoCode: "bn", flag: "BD", direction: "ltr" },
  { name: "Hindi", displayName: "Hindi", isoCode: "hi", flag: "IN", direction: "ltr" },
];

const defaultForm = {
  selectedPreset: "",
  name: "",
  isoCode: "",
  flag: "",
  direction: "ltr",
  published: true,
  isDefault: false,
};

const normalizeLanguage = (item) => ({
  id: Number(item?.id || 0),
  name: String(item?.name || ""),
  isoCode: String(item?.isoCode || "").toLowerCase(),
  flag: item?.flag == null ? "" : String(item.flag).toUpperCase(),
  published: Boolean(item?.published),
  isDefault: Boolean(item?.isDefault),
  direction: String(item?.direction || "").toLowerCase() === "rtl" ? "rtl" : "ltr",
  createdAt: item?.createdAt || null,
  updatedAt: item?.updatedAt || null,
});

const toPayload = (form) => ({
  name: String(form.name || "").trim(),
  isoCode: String(form.isoCode || "").trim().toLowerCase(),
  flag: String(form.flag || "").trim().toUpperCase(),
  direction: form.direction === "rtl" ? "rtl" : "ltr",
  published: form.isDefault ? true : Boolean(form.published),
  isDefault: Boolean(form.isDefault),
});

export default function LanguagesPage() {
  const { t } = useTranslation("admin");
  const { user } = useAuth();
  const canManageLanguages = can(user, "SETTINGS_MANAGE");

  const queryClient = useQueryClient();
  const presetMenuRef = useRef(null);

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [bulkAction, setBulkAction] = useState("");
  const [feedback, setFeedback] = useState(null);
  const [formError, setFormError] = useState("");
  const [pendingToggleId, setPendingToggleId] = useState(null);
  const [pendingDefaultId, setPendingDefaultId] = useState(null);

  const [drawer, setDrawer] = useState({
    open: false,
    mode: "add",
    languageId: null,
    initialIsoCode: "",
    wasDefault: false,
    initialSnapshot: "",
  });
  const [form, setForm] = useState(defaultForm);
  const [presetMenuOpen, setPresetMenuOpen] = useState(false);

  const [confirmState, setConfirmState] = useState(null);

  useEffect(() => {
    const timeout = setTimeout(() => {
      setSearch(searchInput.trim());
    }, 300);
    return () => clearTimeout(timeout);
  }, [searchInput]);

  useEffect(() => {
    if (!feedback) return undefined;
    const timer = setTimeout(() => setFeedback(null), 5000);
    return () => clearTimeout(timer);
  }, [feedback]);

  const languagesQuery = useQuery({
    queryKey: ["admin-languages", search],
    queryFn: () => fetchAdminLanguages(search ? { search } : {}),
  });

  // Always know full list of existing ISO codes to mark registered presets accurately
  const allLanguagesQuery = useQuery({
    queryKey: ["admin-languages-all"],
    queryFn: () => fetchAdminLanguages({}),
  });

  const languages = useMemo(() => {
    const raw = Array.isArray(languagesQuery.data?.data) ? languagesQuery.data.data : [];
    return raw.map(normalizeLanguage);
  }, [languagesQuery.data]);

  const allLanguages = useMemo(() => {
    const raw = Array.isArray(allLanguagesQuery.data?.data)
      ? allLanguagesQuery.data.data
      : languages;
    return raw.map(normalizeLanguage);
  }, [allLanguagesQuery.data, languages]);

  const existingIsoSet = useMemo(
    () => new Set(allLanguages.map((item) => item.isoCode)),
    [allLanguages]
  );

  const summary = useMemo(() => {
    const publishedCount = allLanguages.filter((l) => l.published).length;
    const defaultLang = allLanguages.find((l) => l.isDefault) || null;
    return {
      total: allLanguages.length,
      published: publishedCount,
      defaultName: defaultLang?.name || "-",
    };
  }, [allLanguages]);

  const allSelected =
    languages.length > 0 && languages.every((item) => selectedIds.has(item.id));

  const invalidateAllLanguageQueries = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["admin-languages"] }),
      queryClient.invalidateQueries({ queryKey: ["admin-languages-all"] }),
      queryClient.invalidateQueries({ queryKey: ["admin-navbar-languages"] }),
      queryClient.invalidateQueries({ queryKey: ["store-navbar-languages"] }),
      queryClient.invalidateQueries({ queryKey: ["seller-navbar-languages"] }),
    ]);
  };

  const createMutation = useMutation({
    mutationFn: (payload) => createAdminLanguage(payload),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }) => updateAdminLanguage(id, payload),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => deleteAdminLanguage(id),
  });

  const bulkActionMutation = useMutation({
    mutationFn: ({ ids, action }) =>
      action === "delete"
        ? bulkDeleteAdminLanguages(ids)
        : bulkActionAdminLanguages({ ids, action }),
  });

  const isDrawerDirty = useMemo(() => {
    if (!drawer.open) return false;
    return JSON.stringify(toPayload(form)) !== drawer.initialSnapshot;
  }, [drawer.open, drawer.initialSnapshot, form]);

  const resetAndCloseDrawer = () => {
    setDrawer({
      open: false,
      mode: "add",
      languageId: null,
      initialIsoCode: "",
      wasDefault: false,
      initialSnapshot: "",
    });
    setForm(defaultForm);
    setFormError("");
    setPresetMenuOpen(false);
  };

  const requestCloseDrawer = () => {
    if (isDrawerDirty) {
      setConfirmState({
        type: "unsaved",
        title: t("languages.confirm.unsavedTitle"),
        message: t("languages.confirm.unsavedMessage"),
        confirmLabel: t("languages.confirm.unsavedLeave"),
        cancelLabel: t("languages.confirm.unsavedStay"),
        danger: true,
        onConfirm: () => {
          setConfirmState(null);
          resetAndCloseDrawer();
        },
      });
      return;
    }
    resetAndCloseDrawer();
  };

  const openAddDrawer = () => {
    if (!canManageLanguages) return;
    setFeedback(null);
    setFormError("");
    setPresetMenuOpen(false);
    // Pick the first preset not yet added so admin never hits immediate 409 conflict
    const firstAvailable = LANGUAGE_PRESETS.find((preset) => !existingIsoSet.has(preset.isoCode));
    const nextForm = firstAvailable
      ? {
          selectedPreset: firstAvailable.isoCode,
          name: firstAvailable.name,
          isoCode: firstAvailable.isoCode,
          flag: firstAvailable.flag,
          direction: firstAvailable.direction || "ltr",
          published: true,
          isDefault: allLanguages.length === 0,
        }
      : { ...defaultForm, isDefault: allLanguages.length === 0 };
    setForm(nextForm);
    setDrawer({
      open: true,
      mode: "add",
      languageId: null,
      initialIsoCode: "",
      wasDefault: false,
      initialSnapshot: JSON.stringify(toPayload(nextForm)),
    });
  };

  const openEditDrawer = (language) => {
    if (!canManageLanguages) return;
    setFeedback(null);
    setFormError("");
    setPresetMenuOpen(false);
    const nextForm = {
      selectedPreset: language.isoCode,
      name: language.name,
      isoCode: language.isoCode,
      flag: language.flag || "",
      direction: language.direction || "ltr",
      published: Boolean(language.published),
      isDefault: Boolean(language.isDefault),
    };
    setForm(nextForm);
    setDrawer({
      open: true,
      mode: "edit",
      languageId: language.id,
      initialIsoCode: language.isoCode,
      wasDefault: Boolean(language.isDefault),
      initialSnapshot: JSON.stringify(toPayload(nextForm)),
    });
  };

  const handleSelectAll = () => {
    setSelectedIds((prev) => {
      if (allSelected) return new Set();
      return new Set(languages.map((item) => item.id));
    });
  };

  const toggleSelectOne = (id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handlePresetChange = (isoCode) => {
    const preset = LANGUAGE_PRESETS.find((item) => item.isoCode === isoCode);
    if (!preset) {
      setPresetMenuOpen(false);
      return;
    }
    setForm((prev) => ({
      ...prev,
      selectedPreset: preset.isoCode,
      name: preset.name,
      isoCode: preset.isoCode,
      flag: preset.flag,
      direction: preset.direction || "ltr",
    }));
    setFormError("");
    setPresetMenuOpen(false);
  };

  const selectedPreset = LANGUAGE_PRESETS.find(
    (item) => item.isoCode === form.selectedPreset
  );

  const selectedPresetLabel = selectedPreset
    ? `${selectedPreset.flag} — ${selectedPreset.displayName} (${selectedPreset.isoCode})`
    : t("languages.drawer.selectPresetPlaceholder");

  const handleDeleteOne = (language) => {
    if (!canManageLanguages) return;
    setConfirmState({
      type: "delete-one",
      title: t("languages.confirm.deleteOneTitle"),
      message: t("languages.confirm.deleteOneMessage", {
        name: language.name,
        isoCode: language.isoCode.toUpperCase(),
      }),
      confirmLabel: t("languages.confirm.deleteConfirmBtn"),
      cancelLabel: t("languages.confirm.cancel"),
      danger: true,
      onConfirm: () => {
        setConfirmState(null);
        setFeedback(null);
        deleteMutation.mutate(language.id, {
          onSuccess: async () => {
            await invalidateAllLanguageQueries();
            setSelectedIds((prev) => {
              const next = new Set(prev);
              next.delete(language.id);
              return next;
            });
            setFeedback({
              type: "success",
              message: t("languages.feedback.deleted", { name: language.name }),
            });
          },
          onError: (error) => {
            setFeedback({
              type: "error",
              message:
                error?.response?.data?.message ||
                error?.message ||
                t("languages.errors.deleteFailed"),
            });
          },
        });
      },
    });
  };

  const runBulkAction = (actionType) => {
    if (!canManageLanguages || selectedIds.size === 0 || !actionType) return;
    const ids = Array.from(selectedIds);
    const count = ids.length;

    const modalConfig =
      actionType === "delete"
        ? {
            title: t("languages.confirm.bulkDeleteTitle", { count }),
            message: t("languages.confirm.bulkDeleteMessage"),
            confirmLabel: t("languages.confirm.deleteConfirmBtn"),
            danger: true,
            successKey: "languages.feedback.bulkDeleted",
          }
        : actionType === "publish"
          ? {
              title: t("languages.confirm.bulkPublishTitle", { count }),
              message: t("languages.confirm.bulkPublishMessage"),
              confirmLabel: t("languages.confirm.proceed"),
              danger: false,
              successKey: "languages.feedback.bulkPublished",
            }
          : {
              title: t("languages.confirm.bulkUnpublishTitle", { count }),
              message: t("languages.confirm.bulkUnpublishMessage"),
              confirmLabel: t("languages.confirm.proceed"),
              danger: false,
              successKey: "languages.feedback.bulkUnpublished",
            };

    setConfirmState({
      type: `bulk-${actionType}`,
      title: modalConfig.title,
      message: modalConfig.message,
      confirmLabel: modalConfig.confirmLabel,
      cancelLabel: t("languages.confirm.cancel"),
      danger: modalConfig.danger,
      onConfirm: () => {
        setConfirmState(null);
        setFeedback(null);
        bulkActionMutation.mutate(
          { ids, action: actionType },
          {
            onSuccess: async (res) => {
              setSelectedIds(new Set());
              setBulkAction("");
              await invalidateAllLanguageQueries();
              setFeedback({
                type: "success",
                message: t(modalConfig.successKey, {
                  count: Number(res?.affected ?? count),
                }),
              });
            },
            onError: (error) => {
              setFeedback({
                type: "error",
                message:
                  error?.response?.data?.message ||
                  error?.message ||
                  t("languages.errors.bulkFailed"),
              });
            },
          }
        );
      },
    });
  };

  const handleTogglePublished = (language) => {
    if (!canManageLanguages || language.isDefault) return;
    setPendingToggleId(language.id);
    setFeedback(null);
    updateMutation.mutate(
      { id: language.id, payload: { published: !language.published } },
      {
        onSuccess: async () => {
          await invalidateAllLanguageQueries();
          setFeedback({
            type: "success",
            message: !language.published
              ? t("languages.feedback.publishedOn", { name: language.name })
              : t("languages.feedback.publishedOff", { name: language.name }),
          });
        },
        onError: (error) => {
          setFeedback({
            type: "error",
            message:
              error?.response?.data?.message ||
              error?.message ||
              t("languages.errors.toggleFailed"),
          });
        },
        onSettled: () => {
          setPendingToggleId(null);
        },
      }
    );
  };

  const handleSetDefault = (language) => {
    if (!canManageLanguages || language.isDefault) return;
    setPendingDefaultId(language.id);
    setFeedback(null);
    updateMutation.mutate(
      { id: language.id, payload: { isDefault: true, published: true } },
      {
        onSuccess: async () => {
          await invalidateAllLanguageQueries();
          setFeedback({
            type: "success",
            message: t("languages.feedback.defaultUpdated", { name: language.name }),
          });
        },
        onError: (error) => {
          setFeedback({
            type: "error",
            message:
              error?.response?.data?.message ||
              error?.message ||
              t("languages.errors.defaultFailed"),
          });
        },
        onSettled: () => {
          setPendingDefaultId(null);
        },
      }
    );
  };

  const handleSubmitDrawer = (event) => {
    event.preventDefault();
    setFormError("");
    const payload = toPayload(form);

    if (!payload.name) {
      setFormError(t("languages.errors.nameRequired"));
      return;
    }
    if (!payload.isoCode) {
      setFormError(t("languages.errors.isoRequired"));
      return;
    }
    if (!/^[a-z0-9-]{2,10}$/.test(payload.isoCode)) {
      setFormError(t("languages.errors.isoFormat"));
      return;
    }

    if (drawer.mode === "add") {
      createMutation.mutate(payload, {
        onSuccess: async () => {
          await invalidateAllLanguageQueries();
          resetAndCloseDrawer();
          setFeedback({
            type: "success",
            message: t("languages.feedback.created", { name: payload.name }),
          });
        },
        onError: (error) => {
          setFormError(
            error?.response?.data?.message ||
              error?.message ||
              t("languages.errors.createFailed")
          );
        },
      });
      return;
    }

    updateMutation.mutate(
      { id: drawer.languageId, payload },
      {
        onSuccess: async () => {
          await invalidateAllLanguageQueries();
          resetAndCloseDrawer();
          setFeedback({
            type: "success",
            message: t("languages.feedback.updated", { name: payload.name }),
          });
        },
        onError: (error) => {
          setFormError(
            error?.response?.data?.message ||
              error?.message ||
              t("languages.errors.updateFailed")
          );
        },
      }
    );
  };

  const isSubmittingDrawer = createMutation.isPending || updateMutation.isPending;

  useEffect(() => {
    if (!presetMenuOpen) return undefined;
    const onMouseDown = (event) => {
      if (!presetMenuRef.current) return;
      if (!presetMenuRef.current.contains(event.target)) {
        setPresetMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onMouseDown);
    return () => document.removeEventListener("mousedown", onMouseDown);
  }, [presetMenuOpen]);

  const renderCoverageBadge = (isoCode) => {
    const isUiReady = UI_READY_LOCALES.has(isoCode);
    return (
      <span className={`alang26-coverage-pill ${isUiReady ? "is-ready" : "is-fallback"}`}>
        {isUiReady
          ? t("languages.coverage.uiReady")
          : t("languages.coverage.contentFallback")}
      </span>
    );
  };

  const renderPublishedSwitch = (language) => {
    const lockedByDefault = language.isDefault;
    const disabled =
      !canManageLanguages ||
      lockedByDefault ||
      pendingToggleId === language.id ||
      updateMutation.isPending;

    return (
      <button
        type="button"
        onClick={() => handleTogglePublished(language)}
        disabled={disabled}
        title={
          !canManageLanguages
            ? t("languages.noPermissionHint")
            : lockedByDefault
              ? t("languages.lockedDefaultHint")
              : t("languages.actions.toggle")
        }
        className={`relative inline-flex h-6 w-11 items-center rounded-full transition ${
          language.published
            ? "bg-emerald-500 ring-1 ring-emerald-500"
            : "bg-slate-400 ring-1 ring-slate-400"
        } disabled:cursor-not-allowed disabled:opacity-55`}
        aria-label={t("languages.actions.toggle")}
      >
        <span
          className={`inline-block h-[18px] w-[18px] transform rounded-full bg-white shadow transition ${
            language.published ? "translate-x-[22px]" : "translate-x-1"
          }`}
        />
      </button>
    );
  };

  const renderDefaultControl = (language) => {
    if (language.isDefault) {
      return (
        <span className="alang26-default-badge">
          <Star size={12} fill="currentColor" />
          <span>{t("languages.defaultBadge")}</span>
        </span>
      );
    }

    return (
      <button
        type="button"
        className="alang26-set-default-btn"
        disabled={!canManageLanguages || pendingDefaultId === language.id || updateMutation.isPending}
        title={!canManageLanguages ? t("languages.noPermissionHint") : t("languages.setDefault")}
        onClick={() => handleSetDefault(language)}
      >
        {t("languages.setDefault")}
      </button>
    );
  };

  return (
    <div className="alang26-root">
      {/* Header Bar */}
      <div className="alang26-header">
        <div className="alang26-title-group">
          <h1 className="alang26-title">{t("languages.title")}</h1>
          <p className="alang26-subtitle">{t("languages.subtitle")}</p>
          <div className="alang26-summary-pills">
            <span className="alang26-summary-pill">
              <Globe size={12} />
              <span>{t("languages.summaryTotal", { count: summary.total })}</span>
            </span>
            <span className="alang26-summary-pill is-green">
              <span>{t("languages.summaryPublished", { count: summary.published })}</span>
            </span>
            <span className="alang26-summary-pill is-primary">
              <Star size={12} />
              <span>{t("languages.summaryDefault", { name: summary.defaultName })}</span>
            </span>
          </div>
        </div>

        <div className="alang26-header-actions">
          <div className="alang26-bulk-wrap">
            <div className="relative">
              <select
                value={bulkAction}
                disabled={!canManageLanguages || selectedIds.size === 0 || bulkActionMutation.isPending}
                onChange={(event) => setBulkAction(event.target.value)}
                className="alang26-select"
                aria-label={t("languages.bulk.placeholderIdle")}
              >
                <option value="">
                  {selectedIds.size > 0
                    ? t("languages.bulk.placeholder", { count: selectedIds.size })
                    : t("languages.bulk.placeholderIdle")}
                </option>
                <option value="publish">{t("languages.bulk.publish")}</option>
                <option value="unpublish">{t("languages.bulk.unpublish")}</option>
                <option value="delete">{t("languages.bulk.delete")}</option>
              </select>
              <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            </div>

            {bulkAction ? (
              <button
                type="button"
                onClick={() => runBulkAction(bulkAction)}
                disabled={!canManageLanguages || selectedIds.size === 0 || bulkActionMutation.isPending}
                className="alang26-btn alang26-btn-outline"
              >
                {t("languages.bulk.apply")}
              </button>
            ) : null}
          </div>

          {selectedIds.size > 0 ? (
            <button
              type="button"
              onClick={() => runBulkAction("delete")}
              disabled={!canManageLanguages || bulkActionMutation.isPending}
              className="alang26-btn alang26-btn-danger"
            >
              <Trash2 size={15} />
              <span>{t("languages.bulk.deleteSelectedBtn", { count: selectedIds.size })}</span>
            </button>
          ) : null}

          <button
            type="button"
            onClick={openAddDrawer}
            disabled={!canManageLanguages}
            title={!canManageLanguages ? t("languages.noPermissionHint") : undefined}
            className="alang26-btn alang26-btn-primary"
          >
            <Plus size={16} />
            <span>{t("languages.addLanguage")}</span>
          </button>
        </div>
      </div>

      {/* Role Guard Notice */}
      {!canManageLanguages ? (
        <div className="alang26-readonly-banner">
          <ShieldAlert size={18} />
          <span>{t("languages.readOnlyNotice")}</span>
        </div>
      ) : null}

      {/* Feedback Banner */}
      {feedback ? (
        <div
          className={`alang26-feedback ${
            feedback.type === "error" ? "is-error" : "is-success"
          }`}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            {feedback.type === "error" ? (
              <AlertTriangle size={16} />
            ) : (
              <CheckCircle2 size={16} />
            )}
            <span>{feedback.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            style={{ background: "transparent", border: "none", color: "inherit", cursor: "pointer" }}
          >
            <X size={15} />
          </button>
        </div>
      ) : null}

      {/* Search Card */}
      <div className="alang26-search-card">
        <div className="alang26-search-wrap">
          <Search size={16} className="alang26-search-icon" />
          <input
            type="text"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder={t("languages.searchPlaceholder")}
            className="alang26-search-input"
          />
          {searchInput ? (
            <button
              type="button"
              className="alang26-search-clear"
              onClick={() => {
                setSearchInput("");
                setSearch("");
              }}
              aria-label={t("languages.clearSearch")}
            >
              <X size={15} />
            </button>
          ) : null}
        </div>
      </div>

      {/* Content */}
      {languagesQuery.isLoading ? (
        <div className="alang26-table-card" style={{ padding: 28, textAlign: "center" }}>
          <RefreshCw size={20} style={{ display: "inline", marginBottom: 8 }} className="animate-spin" />
          <div style={{ fontSize: 13.5, opacity: 0.75 }}>{t("languages.states.loading")}</div>
        </div>
      ) : languagesQuery.isError ? (
        <div className="alang26-table-card" style={{ padding: 28, textAlign: "center" }}>
          <AlertTriangle size={24} color="#ef4444" style={{ display: "inline", marginBottom: 8 }} />
          <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 10 }}>
            {languagesQuery.error?.response?.data?.message || t("languages.states.loadError")}
          </div>
          <button
            type="button"
            className="alang26-btn alang26-btn-outline"
            onClick={() => languagesQuery.refetch()}
          >
            <RefreshCw size={14} />
            <span>{t("languages.states.retry")}</span>
          </button>
        </div>
      ) : (
        <div className="alang26-table-card">
          {/* Desktop Table */}
          <div className="alang26-table-responsive">
            <table className="alang26-table">
              <thead>
                <tr>
                  <th style={{ width: 44 }}>
                    <input
                      type="checkbox"
                      aria-label={t("languages.columns.selectAll")}
                      checked={allSelected}
                      disabled={!canManageLanguages || languages.length === 0}
                      onChange={handleSelectAll}
                      className="h-4 w-4 cursor-pointer rounded border-slate-400 text-emerald-600 focus:ring-emerald-400"
                    />
                  </th>
                  <th>{t("languages.columns.name")}</th>
                  <th>{t("languages.columns.isoCode")}</th>
                  <th>{t("languages.columns.flag")}</th>
                  <th>{t("languages.columns.coverage")}</th>
                  <th style={{ textAlign: "center" }}>{t("languages.columns.default")}</th>
                  <th style={{ textAlign: "center" }}>{t("languages.columns.published")}</th>
                  <th style={{ textAlign: "center" }}>{t("languages.columns.actions")}</th>
                </tr>
              </thead>
              <tbody>
                {languages.length === 0 ? (
                  <tr>
                    <td colSpan={8} style={{ padding: 36, textAlign: "center" }}>
                      <div style={{ fontWeight: 700, marginBottom: 4 }}>
                        {t("languages.states.emptyTitle")}
                      </div>
                      <div style={{ fontSize: 12.5, opacity: 0.7 }}>
                        {t("languages.states.emptyHint")}
                      </div>
                    </td>
                  </tr>
                ) : (
                  languages.map((language) => {
                    const deleteLocked =
                      !canManageLanguages ||
                      language.isDefault ||
                      allLanguages.length <= 1 ||
                      deleteMutation.isPending;

                    return (
                      <tr key={language.id}>
                        <td>
                          <input
                            type="checkbox"
                            aria-label={`Select ${language.name}`}
                            checked={selectedIds.has(language.id)}
                            disabled={!canManageLanguages}
                            onChange={() => toggleSelectOne(language.id)}
                            className="h-4 w-4 cursor-pointer rounded border-slate-400 text-emerald-600 focus:ring-emerald-400"
                          />
                        </td>
                        <td>
                          <div className="alang26-lang-name-cell">
                            <span>{language.name}</span>
                            {language.direction === "rtl" ? (
                              <span
                                style={{
                                  fontSize: 10,
                                  fontWeight: 800,
                                  padding: "2px 6px",
                                  borderRadius: 4,
                                  background: "rgba(148,163,184,0.18)",
                                }}
                              >
                                RTL
                              </span>
                            ) : null}
                          </div>
                        </td>
                        <td>
                          <span className="alang26-iso-pill">{language.isoCode}</span>
                        </td>
                        <td>
                          <span className="alang26-flag-badge">{language.flag || "-"}</span>
                        </td>
                        <td>{renderCoverageBadge(language.isoCode)}</td>
                        <td style={{ textAlign: "center" }}>{renderDefaultControl(language)}</td>
                        <td style={{ textAlign: "center" }}>{renderPublishedSwitch(language)}</td>
                        <td style={{ textAlign: "center" }}>
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => openEditDrawer(language)}
                              disabled={!canManageLanguages}
                              className="alang26-icon-btn"
                              title={
                                !canManageLanguages
                                  ? t("languages.noPermissionHint")
                                  : t("languages.actions.update")
                              }
                            >
                              <Pencil size={15} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteOne(language)}
                              disabled={deleteLocked}
                              className="alang26-icon-btn is-danger"
                              title={
                                !canManageLanguages
                                  ? t("languages.noPermissionHint")
                                  : language.isDefault
                                    ? t("languages.lockedDefaultHint")
                                    : t("languages.actions.delete")
                              }
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Mobile Card View */}
          <div className="alang26-mobile-list">
            {languages.length === 0 ? (
              <div style={{ padding: 24, textAlign: "center" }}>
                <div style={{ fontWeight: 700, marginBottom: 4 }}>
                  {t("languages.states.emptyTitle")}
                </div>
                <div style={{ fontSize: 12.5, opacity: 0.7 }}>
                  {t("languages.states.emptyHint")}
                </div>
              </div>
            ) : (
              languages.map((language) => {
                const deleteLocked =
                  !canManageLanguages ||
                  language.isDefault ||
                  allLanguages.length <= 1 ||
                  deleteMutation.isPending;

                return (
                  <div key={`mobile-${language.id}`} className="alang26-mobile-card">
                    <div className="alang26-mobile-row">
                      <div className="alang26-lang-name-cell">
                        <input
                          type="checkbox"
                          checked={selectedIds.has(language.id)}
                          disabled={!canManageLanguages}
                          onChange={() => toggleSelectOne(language.id)}
                          className="h-4 w-4 rounded border-slate-400 text-emerald-600"
                        />
                        <span>{language.name}</span>
                        <span className="alang26-iso-pill">{language.isoCode}</span>
                        <span className="alang26-flag-badge">{language.flag || "-"}</span>
                      </div>
                      {renderPublishedSwitch(language)}
                    </div>
                    <div className="alang26-mobile-row">
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                        {renderCoverageBadge(language.isoCode)}
                        {renderDefaultControl(language)}
                      </div>
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditDrawer(language)}
                          disabled={!canManageLanguages}
                          className="alang26-icon-btn"
                          title={t("languages.actions.update")}
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteOne(language)}
                          disabled={deleteLocked}
                          className="alang26-icon-btn is-danger"
                          title={
                            language.isDefault
                              ? t("languages.lockedDefaultHint")
                              : t("languages.actions.delete")
                          }
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Slide-Over Add / Update Language Drawer */}
      {drawer.open ? (
        <>
          <div
            className="alang26-backdrop"
            aria-label={t("languages.drawer.closeAria")}
            onClick={requestCloseDrawer}
          />
          <aside className="alang26-drawer">
            <form
              className="flex h-full flex-col"
              onSubmit={handleSubmitDrawer}
              id="language-drawer"
            >
              <div className="alang26-drawer-header">
                <div>
                  <h2 className="alang26-drawer-title">
                    {drawer.mode === "add"
                      ? t("languages.drawer.addTitle")
                      : t("languages.drawer.editTitle")}
                  </h2>
                  <p className="alang26-drawer-subtitle">
                    {drawer.mode === "add"
                      ? t("languages.drawer.addSubtitle")
                      : t("languages.drawer.editSubtitle")}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={requestCloseDrawer}
                  className="alang26-icon-btn"
                  aria-label={t("languages.drawer.closeAria")}
                >
                  <X size={16} />
                </button>
              </div>

              <div className="alang26-drawer-body">
                {/* Preset Selector (Outside <label> so HTML/layout is clean) */}
                <div>
                  <div className="alang26-field-label">
                    {drawer.mode === "add"
                      ? t("languages.drawer.selectPresetLabel")
                      : t("languages.drawer.selectPresetOptionalLabel")}
                  </div>
                  <div className="relative" ref={presetMenuRef}>
                    <button
                      type="button"
                      onClick={() => setPresetMenuOpen((prev) => !prev)}
                      className="alang26-preset-trigger"
                    >
                      <span className="truncate">{selectedPresetLabel}</span>
                      <ChevronDown
                        size={16}
                        className={`shrink-0 transition ${presetMenuOpen ? "rotate-180" : ""}`}
                      />
                    </button>

                    {presetMenuOpen ? (
                      <div className="alang26-preset-menu">
                        {LANGUAGE_PRESETS.map((preset) => {
                          const alreadyRegistered =
                            existingIsoSet.has(preset.isoCode) &&
                            (drawer.mode === "add" || preset.isoCode !== drawer.initialIsoCode);

                          return (
                            <button
                              key={preset.isoCode}
                              type="button"
                              disabled={alreadyRegistered}
                              onClick={() => handlePresetChange(preset.isoCode)}
                              className={`alang26-preset-option ${
                                form.selectedPreset === preset.isoCode ? "is-active" : ""
                              }`}
                            >
                              <span>
                                {preset.flag} — {preset.displayName} ({preset.isoCode})
                              </span>
                              {alreadyRegistered ? (
                                <span
                                  style={{
                                    fontSize: 10.5,
                                    fontWeight: 700,
                                    padding: "2px 7px",
                                    borderRadius: 9999,
                                    background: "rgba(148,163,184,0.2)",
                                  }}
                                >
                                  {t("languages.drawer.presetAddedTag")}
                                </span>
                              ) : null}
                            </button>
                          );
                        })}
                      </div>
                    ) : null}
                  </div>
                </div>

                {/* Name */}
                <div>
                  <label htmlFor="lang-name-input" className="alang26-field-label">
                    {t("languages.drawer.nameLabel")}
                  </label>
                  <input
                    id="lang-name-input"
                    type="text"
                    value={form.name}
                    placeholder={t("languages.drawer.namePlaceholder")}
                    onChange={(event) =>
                      setForm((prev) => ({ ...prev, name: event.target.value }))
                    }
                    className="alang26-input"
                  />
                </div>

                {/* ISO Code */}
                <div>
                  <label htmlFor="lang-iso-input" className="alang26-field-label">
                    {t("languages.drawer.isoCodeLabel")}
                  </label>
                  <input
                    id="lang-iso-input"
                    type="text"
                    value={form.isoCode}
                    onChange={(event) =>
                      setForm((prev) => ({ ...prev, isoCode: event.target.value }))
                    }
                    className="alang26-input lowercase"
                  />
                  <p className="alang26-field-hint">{t("languages.drawer.isoCodeHint")}</p>
                  {drawer.mode === "edit" &&
                  drawer.initialIsoCode &&
                  form.isoCode.trim().toLowerCase() !== drawer.initialIsoCode ? (
                    <div className="alang26-warning-box">
                      {t("languages.drawer.isoCodeEditWarning")}
                    </div>
                  ) : null}
                </div>

                {/* Flag Code */}
                <div>
                  <label htmlFor="lang-flag-input" className="alang26-field-label">
                    {t("languages.drawer.flagLabel")}
                  </label>
                  <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                    <input
                      id="lang-flag-input"
                      type="text"
                      value={form.flag}
                      onChange={(event) =>
                        setForm((prev) => ({ ...prev, flag: event.target.value }))
                      }
                      className="alang26-input uppercase"
                    />
                    <span className="alang26-flag-badge" style={{ height: 42, padding: "0 14px" }}>
                      {(form.flag || form.isoCode || "--").toUpperCase()}
                    </span>
                  </div>
                  <p className="alang26-field-hint">{t("languages.drawer.flagHint")}</p>
                </div>

                {/* Direction */}
                <div>
                  <div className="alang26-field-label">{t("languages.drawer.directionLabel")}</div>
                  <div className="alang26-segment">
                    {[
                      { value: "ltr", label: t("languages.drawer.directionLtr") },
                      { value: "rtl", label: t("languages.drawer.directionRtl") },
                    ].map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() =>
                          setForm((prev) => ({ ...prev, direction: opt.value }))
                        }
                        className={`alang26-segment-btn ${
                          form.direction === opt.value ? "is-active" : ""
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Published */}
                <div>
                  <div className="alang26-field-label">{t("languages.drawer.publishedLabel")}</div>
                  <div className="alang26-segment">
                    <button
                      type="button"
                      disabled={form.isDefault}
                      onClick={() =>
                        setForm((prev) => ({ ...prev, published: true }))
                      }
                      className={`alang26-segment-btn ${form.published ? "is-active" : ""}`}
                    >
                      {t("languages.drawer.yes")}
                    </button>
                    <button
                      type="button"
                      disabled={form.isDefault}
                      onClick={() =>
                        setForm((prev) => ({ ...prev, published: false }))
                      }
                      className={`alang26-segment-btn ${!form.published ? "is-active" : ""}`}
                    >
                      {t("languages.drawer.no")}
                    </button>
                  </div>
                  {form.isDefault ? (
                    <p className="alang26-field-hint">
                      {t("languages.drawer.defaultForcedActiveHint")}
                    </p>
                  ) : null}
                </div>

                {/* Set Default */}
                <div>
                  <label
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 10,
                      fontSize: 13.5,
                      fontWeight: 700,
                      cursor: drawer.wasDefault ? "not-allowed" : "pointer",
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={form.isDefault}
                      disabled={drawer.wasDefault}
                      onChange={(event) => {
                        const checked = event.target.checked;
                        setForm((prev) => ({
                          ...prev,
                          isDefault: checked,
                          published: checked ? true : prev.published,
                        }));
                      }}
                      className="h-4 w-4 rounded border-slate-400 text-emerald-600"
                    />
                    <span>{t("languages.drawer.setDefaultLabel")}</span>
                  </label>
                </div>

                {formError ? (
                  <div className="alang26-feedback is-error">
                    <span>{formError}</span>
                  </div>
                ) : null}
              </div>

              <div className="alang26-drawer-footer">
                <button
                  type="button"
                  className="alang26-btn alang26-btn-outline"
                  onClick={requestCloseDrawer}
                >
                  {t("languages.drawer.cancel")}
                </button>
                <button
                  type="submit"
                  disabled={
                    isSubmittingDrawer || (drawer.mode === "edit" && !isDrawerDirty)
                  }
                  className="alang26-btn alang26-btn-primary"
                >
                  {isSubmittingDrawer
                    ? t("languages.drawer.saving")
                    : drawer.mode === "add"
                      ? t("languages.drawer.submitAdd")
                      : t("languages.drawer.submitEdit")}
                </button>
              </div>
            </form>
          </aside>
        </>
      ) : null}

      {/* Confirmation Modal (replaces window.confirm) */}
      {confirmState ? (
        <div
          className="alang26-modal-overlay"
          onClick={() => setConfirmState(null)}
        >
          <div
            className="alang26-modal-card"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 style={{ margin: "0 0 8px", fontSize: 17, fontWeight: 800 }}>
              {confirmState.title}
            </h3>
            <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.55, opacity: 0.85 }}>
              {confirmState.message}
            </p>
            <div className="alang26-modal-actions">
              <button
                type="button"
                className="alang26-btn alang26-btn-outline"
                onClick={() => setConfirmState(null)}
              >
                {confirmState.cancelLabel}
              </button>
              <button
                type="button"
                className={`alang26-btn ${
                  confirmState.danger ? "alang26-btn-danger" : "alang26-btn-primary"
                }`}
                onClick={confirmState.onConfirm}
              >
                {confirmState.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
