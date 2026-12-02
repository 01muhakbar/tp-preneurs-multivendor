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
  Coins,
  ShieldAlert,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
} from "lucide-react";
import {
  bulkDeleteAdminCurrencies,
  bulkActionAdminCurrencies,
  createAdminCurrency,
  deleteAdminCurrency,
  fetchAdminCurrencies,
  updateAdminCurrency,
} from "../lib/adminApi.js";
import { setStoreCurrencyCatalog } from "../utils/storeMoneyFormatters.js";
import { useAuth } from "../auth/useAuth.js";
import { can } from "../constants/permissions.js";
import "./admin/admin-currencies.css";

const CURRENCY_PRESETS = [
  {
    name: "Indonesian Rupiah",
    displayName: "Indonesian Rupiah",
    code: "IDR",
    symbol: "Rp",
    exchangeRate: "1",
    decimalPlaces: 0,
    symbolPosition: "left",
  },
  {
    name: "US Dollar",
    displayName: "US Dollar",
    code: "USD",
    symbol: "$",
    exchangeRate: "0.000062",
    decimalPlaces: 2,
    symbolPosition: "left",
  },
  {
    name: "Singapore Dollar",
    displayName: "Singapore Dollar",
    code: "SGD",
    symbol: "S$",
    exchangeRate: "0.000084",
    decimalPlaces: 2,
    symbolPosition: "left",
  },
  {
    name: "Euro",
    displayName: "Euro",
    code: "EUR",
    symbol: "€",
    exchangeRate: "0.000057",
    decimalPlaces: 2,
    symbolPosition: "left",
  },
  {
    name: "British Pound",
    displayName: "British Pound",
    code: "GBP",
    symbol: "£",
    exchangeRate: "0.000049",
    decimalPlaces: 2,
    symbolPosition: "left",
  },
];

const defaultForm = {
  selectedPreset: "",
  name: "",
  code: "",
  symbol: "",
  exchangeRate: "1",
  decimalPlaces: 2,
  symbolPosition: "left",
  published: true,
  isDefault: false,
};

const normalizeCurrency = (item) => {
  const code = String(item?.code || "").toUpperCase();
  const rawDecimals = Number(item?.decimalPlaces);
  const decimalPlaces = Number.isInteger(rawDecimals)
    ? Math.max(0, Math.min(4, rawDecimals))
    : code === "IDR"
      ? 0
      : 2;

  return {
    id: Number(item?.id || 0),
    name: String(item?.name || ""),
    code,
    symbol: String(item?.symbol || ""),
    exchangeRate: String(item?.exchangeRate || "1"),
    published: Boolean(item?.published),
    isDefault: Boolean(item?.isDefault),
    decimalPlaces,
    symbolPosition:
      String(item?.symbolPosition || "").toLowerCase() === "right" ? "right" : "left",
    createdAt: item?.createdAt || null,
    updatedAt: item?.updatedAt || null,
  };
};

const toPayload = (form) => {
  const code = String(form.code || "").trim().toUpperCase();
  const isDefault = Boolean(form.isDefault);
  return {
    name: String(form.name || "").trim(),
    code,
    symbol: String(form.symbol || "").trim(),
    exchangeRate: isDefault ? "1" : String(form.exchangeRate || "").trim(),
    decimalPlaces: Math.max(0, Math.min(4, Number(form.decimalPlaces ?? (code === "IDR" ? 0 : 2)) || 0)),
    symbolPosition: form.symbolPosition === "right" ? "right" : "left",
    published: isDefault ? true : Boolean(form.published),
    isDefault,
  };
};

const formatSampleAmount = (value, symbol, decimals, symbolPosition, code) => {
  const formattedNumber = Number(value || 0).toLocaleString(
    code === "IDR" ? "id-ID" : "en-US",
    {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }
  );
  const sym = symbol || code || "";
  return symbolPosition === "right" ? `${formattedNumber} ${sym}` : `${sym} ${formattedNumber}`;
};

export default function CurrenciesPage() {
  const { t } = useTranslation("admin");
  const { user } = useAuth();
  const canManageCurrencies = can(user, "SETTINGS_MANAGE");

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
    currencyId: null,
    initialCode: "",
    wasDefault: false,
    initialSnapshot: "",
  });
  const [form, setForm] = useState(defaultForm);
  const [presetMenuOpen, setPresetMenuOpen] = useState(false);
  const [confirmState, setConfirmState] = useState(null);

  useEffect(() => {
    const timeout = setTimeout(() => setSearch(searchInput.trim()), 300);
    return () => clearTimeout(timeout);
  }, [searchInput]);

  useEffect(() => {
    if (!feedback) return undefined;
    const timer = setTimeout(() => setFeedback(null), 5000);
    return () => clearTimeout(timer);
  }, [feedback]);

  const currenciesQuery = useQuery({
    queryKey: ["admin-currencies", search],
    queryFn: () => fetchAdminCurrencies(search ? { search } : {}),
  });

  const allCurrenciesQuery = useQuery({
    queryKey: ["admin-currencies-all"],
    queryFn: () => fetchAdminCurrencies({}),
  });

  const currencies = useMemo(
    () => (Array.isArray(currenciesQuery.data?.data) ? currenciesQuery.data.data : []).map(normalizeCurrency),
    [currenciesQuery.data]
  );

  const allCurrencies = useMemo(() => {
    const raw = Array.isArray(allCurrenciesQuery.data?.data)
      ? allCurrenciesQuery.data.data
      : currencies;
    return raw.map(normalizeCurrency);
  }, [allCurrenciesQuery.data, currencies]);

  useEffect(() => {
    const publishedRows = allCurrencies.filter((c) => c.published);
    if (publishedRows.length > 0) {
      setStoreCurrencyCatalog(publishedRows);
    }
  }, [allCurrencies]);

  useEffect(() => {
    const existing = new Set(currencies.map((item) => item.id));
    setSelectedIds((prev) => {
      const next = new Set();
      prev.forEach((id) => {
        if (existing.has(id)) next.add(id);
      });
      return next;
    });
  }, [currencies]);

  const existingCodeSet = useMemo(
    () => new Set(allCurrencies.map((item) => item.code)),
    [allCurrencies]
  );

  const summary = useMemo(() => {
    const publishedCount = allCurrencies.filter((c) => c.published).length;
    const baseCurrency =
      allCurrencies.find((c) => c.isDefault) ||
      allCurrencies.find((c) => c.code === "IDR") ||
      allCurrencies[0] ||
      null;
    return {
      total: allCurrencies.length,
      published: publishedCount,
      baseCode: baseCurrency?.code || "IDR",
      baseSymbol: baseCurrency?.symbol || "Rp",
      baseDecimals: baseCurrency?.decimalPlaces ?? 0,
      baseSymbolPosition: baseCurrency?.symbolPosition || "left",
    };
  }, [allCurrencies]);

  const allSelected =
    currencies.length > 0 && currencies.every((item) => selectedIds.has(item.id));

  const invalidateAllCurrencyQueries = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["admin-currencies"] }),
      queryClient.invalidateQueries({ queryKey: ["admin-currencies-all"] }),
      queryClient.invalidateQueries({ queryKey: ["admin-currencies-settings"] }),
    ]);
  };

  const createMutation = useMutation({ mutationFn: createAdminCurrency });
  const updateMutation = useMutation({
    mutationFn: ({ id, payload }) => updateAdminCurrency(id, payload),
  });
  const deleteMutation = useMutation({ mutationFn: deleteAdminCurrency });
  const bulkActionMutation = useMutation({
    mutationFn: ({ ids, action }) =>
      action === "delete"
        ? bulkDeleteAdminCurrencies(ids)
        : bulkActionAdminCurrencies({ ids, action }),
  });

  const isDrawerDirty = useMemo(() => {
    if (!drawer.open) return false;
    return JSON.stringify(toPayload(form)) !== drawer.initialSnapshot;
  }, [drawer.open, drawer.initialSnapshot, form]);

  const resetAndCloseDrawer = () => {
    setDrawer({
      open: false,
      mode: "add",
      currencyId: null,
      initialCode: "",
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
        title: t("currencies.confirm.unsavedTitle"),
        message: t("currencies.confirm.unsavedMessage"),
        confirmLabel: t("currencies.confirm.unsavedLeave"),
        cancelLabel: t("currencies.confirm.unsavedStay"),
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
    if (!canManageCurrencies) return;
    setFeedback(null);
    setFormError("");
    setPresetMenuOpen(false);
    // Pre-select first unregistered preset to prevent immediate 409 conflict
    const firstAvailable = CURRENCY_PRESETS.find((preset) => !existingCodeSet.has(preset.code));
    const nextForm = firstAvailable
      ? {
          selectedPreset: firstAvailable.code,
          name: firstAvailable.name,
          code: firstAvailable.code,
          symbol: firstAvailable.symbol,
          exchangeRate: firstAvailable.exchangeRate,
          decimalPlaces: firstAvailable.decimalPlaces,
          symbolPosition: firstAvailable.symbolPosition,
          published: true,
          isDefault: allCurrencies.length === 0,
        }
      : { ...defaultForm, isDefault: allCurrencies.length === 0 };
    setForm(nextForm);
    setDrawer({
      open: true,
      mode: "add",
      currencyId: null,
      initialCode: "",
      wasDefault: false,
      initialSnapshot: JSON.stringify(toPayload(nextForm)),
    });
  };

  const openEditDrawer = (currency) => {
    if (!canManageCurrencies) return;
    setFeedback(null);
    setFormError("");
    setPresetMenuOpen(false);
    const nextForm = {
      selectedPreset: currency.code,
      name: currency.name,
      code: currency.code,
      symbol: currency.symbol,
      exchangeRate: currency.isDefault ? "1" : currency.exchangeRate || "1",
      decimalPlaces: currency.decimalPlaces ?? 2,
      symbolPosition: currency.symbolPosition || "left",
      published: Boolean(currency.published),
      isDefault: Boolean(currency.isDefault),
    };
    setForm(nextForm);
    setDrawer({
      open: true,
      mode: "edit",
      currencyId: currency.id,
      initialCode: currency.code,
      wasDefault: Boolean(currency.isDefault),
      initialSnapshot: JSON.stringify(toPayload(nextForm)),
    });
  };

  const handleSelectAll = () => {
    setSelectedIds((prev) => {
      if (allSelected) return new Set();
      return new Set(currencies.map((item) => item.id));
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

  const handlePresetChange = (code) => {
    const preset = CURRENCY_PRESETS.find((item) => item.code === code);
    if (!preset) {
      setPresetMenuOpen(false);
      return;
    }
    setForm((prev) => ({
      ...prev,
      selectedPreset: preset.code,
      name: preset.name,
      code: preset.code,
      symbol: preset.symbol,
      exchangeRate: prev.isDefault ? "1" : preset.exchangeRate,
      decimalPlaces: preset.decimalPlaces,
      symbolPosition: preset.symbolPosition,
    }));
    setFormError("");
    setPresetMenuOpen(false);
  };

  const selectedPreset = CURRENCY_PRESETS.find(
    (item) => item.code === form.selectedPreset
  );

  const selectedPresetLabel = selectedPreset
    ? `${selectedPreset.code} — ${selectedPreset.displayName} (${selectedPreset.symbol})`
    : t("currencies.drawer.selectPresetPlaceholder");

  const handleDeleteOne = (currency) => {
    if (!canManageCurrencies) return;
    setConfirmState({
      title: t("currencies.confirm.deleteOneTitle"),
      message: t("currencies.confirm.deleteOneMessage", {
        name: currency.name,
        code: currency.code,
      }),
      confirmLabel: t("currencies.confirm.deleteConfirmBtn"),
      cancelLabel: t("currencies.confirm.cancel"),
      danger: true,
      onConfirm: () => {
        setConfirmState(null);
        setFeedback(null);
        deleteMutation.mutate(currency.id, {
          onSuccess: async () => {
            await invalidateAllCurrencyQueries();
            setSelectedIds((prev) => {
              const next = new Set(prev);
              next.delete(currency.id);
              return next;
            });
            setFeedback({
              type: "success",
              message: t("currencies.feedback.deleted", { name: currency.name }),
            });
          },
          onError: (error) => {
            setFeedback({
              type: "error",
              message:
                error?.response?.data?.message ||
                error?.message ||
                t("currencies.errors.deleteFailed"),
            });
          },
        });
      },
    });
  };

  const runBulkAction = (actionType) => {
    if (!canManageCurrencies || selectedIds.size === 0 || !actionType) return;
    const ids = Array.from(selectedIds);
    const count = ids.length;

    const modalConfig =
      actionType === "delete"
        ? {
            title: t("currencies.confirm.bulkDeleteTitle", { count }),
            message: t("currencies.confirm.bulkDeleteMessage"),
            confirmLabel: t("currencies.confirm.deleteConfirmBtn"),
            danger: true,
            successKey: "currencies.feedback.bulkDeleted",
          }
        : actionType === "publish"
          ? {
              title: t("currencies.confirm.bulkPublishTitle", { count }),
              message: t("currencies.confirm.bulkPublishMessage"),
              confirmLabel: t("currencies.confirm.proceed"),
              danger: false,
              successKey: "currencies.feedback.bulkPublished",
            }
          : {
              title: t("currencies.confirm.bulkUnpublishTitle", { count }),
              message: t("currencies.confirm.bulkUnpublishMessage"),
              confirmLabel: t("currencies.confirm.proceed"),
              danger: false,
              successKey: "currencies.feedback.bulkUnpublished",
            };

    setConfirmState({
      title: modalConfig.title,
      message: modalConfig.message,
      confirmLabel: modalConfig.confirmLabel,
      cancelLabel: t("currencies.confirm.cancel"),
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
              await invalidateAllCurrencyQueries();
              const resolvedCount = Number(res?.affected ?? res?.deleted ?? count);
              setFeedback({
                type: "success",
                message: t(modalConfig.successKey, { count: resolvedCount }),
              });
            },
            onError: (error) => {
              setFeedback({
                type: "error",
                message:
                  error?.response?.data?.message ||
                  error?.message ||
                  t("currencies.errors.bulkFailed"),
              });
            },
          }
        );
      },
    });
  };

  const handleTogglePublished = (currency) => {
    if (!canManageCurrencies || currency.isDefault) return;
    setPendingToggleId(currency.id);
    setFeedback(null);
    updateMutation.mutate(
      { id: currency.id, payload: { published: !currency.published } },
      {
        onSuccess: async () => {
          await invalidateAllCurrencyQueries();
          setFeedback({
            type: "success",
            message: !currency.published
              ? t("currencies.feedback.publishedOn", { name: currency.name })
              : t("currencies.feedback.publishedOff", { name: currency.name }),
          });
        },
        onError: (error) => {
          setFeedback({
            type: "error",
            message:
              error?.response?.data?.message ||
              error?.message ||
              t("currencies.errors.toggleFailed"),
          });
        },
        onSettled: () => setPendingToggleId(null),
      }
    );
  };

  const handleSetDefault = (currency) => {
    if (!canManageCurrencies || currency.isDefault) return;
    setPendingDefaultId(currency.id);
    setFeedback(null);
    updateMutation.mutate(
      { id: currency.id, payload: { isDefault: true, published: true } },
      {
        onSuccess: async () => {
          await invalidateAllCurrencyQueries();
          setFeedback({
            type: "success",
            message: t("currencies.feedback.defaultUpdated", {
              name: currency.name,
              code: currency.code,
            }),
          });
        },
        onError: (error) => {
          setFeedback({
            type: "error",
            message:
              error?.response?.data?.message ||
              error?.message ||
              t("currencies.errors.defaultFailed"),
          });
        },
        onSettled: () => setPendingDefaultId(null),
      }
    );
  };

  const handleSubmitDrawer = (event) => {
    event.preventDefault();
    setFormError("");
    const payload = toPayload(form);

    if (!payload.name) return setFormError(t("currencies.errors.nameRequired"));
    if (!payload.code) return setFormError(t("currencies.errors.codeRequired"));
    if (!/^[A-Z0-9]{2,8}$/.test(payload.code)) {
      return setFormError(t("currencies.errors.codeFormat"));
    }
    if (!payload.symbol) return setFormError(t("currencies.errors.symbolRequired"));

    const rateNum = Number(payload.exchangeRate);
    if (!Number.isFinite(rateNum) || rateNum <= 0) {
      return setFormError(t("currencies.errors.ratePositive"));
    }

    if (drawer.mode === "add") {
      createMutation.mutate(payload, {
        onSuccess: async () => {
          await invalidateAllCurrencyQueries();
          resetAndCloseDrawer();
          setFeedback({
            type: "success",
            message: t("currencies.feedback.created", {
              name: payload.name,
              code: payload.code,
            }),
          });
        },
        onError: (error) => {
          setFormError(
            error?.response?.data?.message ||
              error?.message ||
              t("currencies.errors.createFailed")
          );
        },
      });
      return;
    }

    updateMutation.mutate(
      { id: drawer.currencyId, payload },
      {
        onSuccess: async () => {
          await invalidateAllCurrencyQueries();
          resetAndCloseDrawer();
          setFeedback({
            type: "success",
            message: t("currencies.feedback.updated", { name: payload.name }),
          });
        },
        onError: (error) => {
          setFormError(
            error?.response?.data?.message ||
              error?.message ||
              t("currencies.errors.updateFailed")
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

  // Live conversion calculation in drawer
  const conversionPreview = useMemo(() => {
    const rate = form.isDefault ? 1 : Number(form.exchangeRate);
    if (!Number.isFinite(rate) || rate <= 0) {
      return { valid: false };
    }
    const baseSampleValue = summary.baseCode === "IDR" ? 100000 : 100;
    const baseFormatted = formatSampleAmount(
      baseSampleValue,
      summary.baseSymbol,
      summary.baseDecimals,
      summary.baseSymbolPosition,
      summary.baseCode
    );
    const convertedValue = baseSampleValue * rate;
    const convertedFormatted = formatSampleAmount(
      convertedValue,
      form.symbol,
      Math.max(0, Math.min(4, Number(form.decimalPlaces ?? 2) || 0)),
      form.symbolPosition,
      form.code
    );
    const inverseRaw = 1 / rate;
    const inverseFormatted = Number(inverseRaw).toLocaleString("id-ID", {
      minimumFractionDigits: summary.baseDecimals,
      maximumFractionDigits: Math.max(summary.baseDecimals, 2),
    });

    return {
      valid: true,
      baseFormatted,
      convertedFormatted,
      inverseFormatted,
    };
  }, [form, summary]);

  const renderPublishedSwitch = (currency) => {
    const lockedByDefault = currency.isDefault;
    const disabled =
      !canManageCurrencies ||
      lockedByDefault ||
      pendingToggleId === currency.id ||
      updateMutation.isPending;

    return (
      <button
        type="button"
        onClick={() => handleTogglePublished(currency)}
        disabled={disabled}
        title={
          !canManageCurrencies
            ? t("currencies.noPermissionHint")
            : lockedByDefault
              ? t("currencies.lockedBaseHint")
              : t("currencies.actions.toggle")
        }
        className={`relative inline-flex h-6 w-11 items-center rounded-full transition ${
          currency.published
            ? "bg-emerald-500 ring-1 ring-emerald-500"
            : "bg-slate-400 ring-1 ring-slate-400"
        } disabled:cursor-not-allowed disabled:opacity-55`}
        aria-label={t("currencies.actions.toggle")}
      >
        <span
          className={`inline-block h-[18px] w-[18px] transform rounded-full bg-white shadow transition ${
            currency.published ? "translate-x-[22px]" : "translate-x-1"
          }`}
        />
      </button>
    );
  };

  const renderDefaultControl = (currency) => {
    if (currency.isDefault) {
      return (
        <span className="alang26-default-badge">
          <Star size={12} fill="currentColor" />
          <span>{t("currencies.baseBadge")}</span>
        </span>
      );
    }

    return (
      <button
        type="button"
        className="alang26-set-default-btn"
        disabled={!canManageCurrencies || pendingDefaultId === currency.id || updateMutation.isPending}
        title={!canManageCurrencies ? t("currencies.noPermissionHint") : t("currencies.setDefault")}
        onClick={() => handleSetDefault(currency)}
      >
        {t("currencies.setDefault")}
      </button>
    );
  };

  return (
    <div className="alang26-root">
      {/* Header Bar */}
      <div className="alang26-header">
        <div className="alang26-title-group">
          <h1 className="alang26-title">{t("currencies.title")}</h1>
          <p className="alang26-subtitle">{t("currencies.subtitle")}</p>
          <div className="alang26-summary-pills">
            <span className="alang26-summary-pill">
              <Coins size={12} />
              <span>{t("currencies.summaryTotal", { count: summary.total })}</span>
            </span>
            <span className="alang26-summary-pill is-green">
              <span>{t("currencies.summaryPublished", { count: summary.published })}</span>
            </span>
            <span className="alang26-summary-pill is-primary">
              <Star size={12} />
              <span>{t("currencies.summaryBase", { code: summary.baseCode })}</span>
            </span>
          </div>
        </div>

        <div className="alang26-header-actions">
          <div className="alang26-bulk-wrap">
            <div className="relative">
              <select
                value={bulkAction}
                disabled={!canManageCurrencies || selectedIds.size === 0 || bulkActionMutation.isPending}
                onChange={(event) => setBulkAction(event.target.value)}
                className="alang26-select"
                aria-label={t("currencies.bulk.placeholderIdle")}
              >
                <option value="">
                  {selectedIds.size > 0
                    ? t("currencies.bulk.placeholder", { count: selectedIds.size })
                    : t("currencies.bulk.placeholderIdle")}
                </option>
                <option value="publish">{t("currencies.bulk.publish")}</option>
                <option value="unpublish">{t("currencies.bulk.unpublish")}</option>
                <option value="delete">{t("currencies.bulk.delete")}</option>
              </select>
              <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            </div>

            {bulkAction ? (
              <button
                type="button"
                onClick={() => runBulkAction(bulkAction)}
                disabled={!canManageCurrencies || selectedIds.size === 0 || bulkActionMutation.isPending}
                className="alang26-btn alang26-btn-outline"
              >
                {t("currencies.bulk.apply")}
              </button>
            ) : null}
          </div>

          {selectedIds.size > 0 ? (
            <button
              type="button"
              onClick={() => runBulkAction("delete")}
              disabled={!canManageCurrencies || bulkActionMutation.isPending}
              className="alang26-btn alang26-btn-danger"
            >
              <Trash2 size={15} />
              <span>{t("currencies.bulk.deleteSelectedBtn", { count: selectedIds.size })}</span>
            </button>
          ) : null}

          <button
            type="button"
            onClick={openAddDrawer}
            disabled={!canManageCurrencies}
            title={!canManageCurrencies ? t("currencies.noPermissionHint") : undefined}
            className="alang26-btn alang26-btn-primary"
          >
            <Plus size={16} />
            <span>{t("currencies.addCurrency")}</span>
          </button>
        </div>
      </div>

      {/* Role Guard Notice */}
      {!canManageCurrencies ? (
        <div className="alang26-readonly-banner">
          <ShieldAlert size={18} />
          <span>{t("currencies.readOnlyNotice")}</span>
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
            {feedback.type === "error" ? <AlertTriangle size={16} /> : <CheckCircle2 size={16} />}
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
            placeholder={t("currencies.searchPlaceholder")}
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
              aria-label={t("currencies.clearSearch")}
            >
              <X size={15} />
            </button>
          ) : null}
        </div>
      </div>

      {/* Main Card */}
      {currenciesQuery.isLoading ? (
        <div className="alang26-table-card" style={{ padding: 28, textAlign: "center" }}>
          <RefreshCw size={20} style={{ display: "inline", marginBottom: 8 }} className="animate-spin" />
          <div style={{ fontSize: 13.5, opacity: 0.75 }}>{t("currencies.states.loading")}</div>
        </div>
      ) : currenciesQuery.isError ? (
        <div className="alang26-table-card" style={{ padding: 28, textAlign: "center" }}>
          <AlertTriangle size={24} color="#ef4444" style={{ display: "inline", marginBottom: 8 }} />
          <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 10 }}>
            {currenciesQuery.error?.response?.data?.message || t("currencies.states.loadError")}
          </div>
          <button
            type="button"
            className="alang26-btn alang26-btn-outline"
            onClick={() => currenciesQuery.refetch()}
          >
            <RefreshCw size={14} />
            <span>{t("currencies.states.retry")}</span>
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
                      aria-label={t("currencies.columns.selectAll")}
                      checked={allSelected}
                      disabled={!canManageCurrencies || currencies.length === 0}
                      onChange={handleSelectAll}
                      className="h-4 w-4 cursor-pointer rounded border-slate-400 text-emerald-600 focus:ring-emerald-400"
                    />
                  </th>
                  <th>{t("currencies.columns.name")}</th>
                  <th>{t("currencies.columns.code")}</th>
                  <th>{t("currencies.columns.symbol")}</th>
                  <th>{t("currencies.columns.exchangeRate", { baseCode: summary.baseCode })}</th>
                  <th style={{ textAlign: "center" }}>{t("currencies.columns.default")}</th>
                  <th style={{ textAlign: "center" }}>{t("currencies.columns.published")}</th>
                  <th style={{ textAlign: "center" }}>{t("currencies.columns.actions")}</th>
                </tr>
              </thead>
              <tbody>
                {currencies.length === 0 ? (
                  <tr>
                    <td colSpan={8} style={{ padding: 36, textAlign: "center" }}>
                      <div style={{ fontWeight: 700, marginBottom: 4 }}>
                        {t("currencies.states.emptyTitle")}
                      </div>
                      <div style={{ fontSize: 12.5, opacity: 0.7 }}>
                        {t("currencies.states.emptyHint")}
                      </div>
                    </td>
                  </tr>
                ) : (
                  currencies.map((currency) => {
                    const deleteLocked =
                      !canManageCurrencies ||
                      currency.isDefault ||
                      allCurrencies.length <= 1 ||
                      deleteMutation.isPending;

                    return (
                      <tr key={currency.id}>
                        <td>
                          <input
                            type="checkbox"
                            aria-label={`Select ${currency.name}`}
                            checked={selectedIds.has(currency.id)}
                            disabled={!canManageCurrencies}
                            onChange={() => toggleSelectOne(currency.id)}
                            className="h-4 w-4 cursor-pointer rounded border-slate-400 text-emerald-600 focus:ring-emerald-400"
                          />
                        </td>
                        <td>
                          <div className="alang26-lang-name-cell">{currency.name}</div>
                        </td>
                        <td>
                          <span className="alang26-iso-pill">{currency.code}</span>
                        </td>
                        <td>
                          <span className="alang26-flag-badge">{currency.symbol}</span>
                          <div className="acurr26-rate-sub">
                            {t("currencies.decimalsSuffix", { count: currency.decimalPlaces })}
                          </div>
                        </td>
                        <td>
                          <span className="acurr26-rate-pill">{currency.exchangeRate}</span>
                          {!currency.isDefault ? (
                            <div className="acurr26-rate-sub">
                              {t("currencies.rateRelativeHint", {
                                baseCode: summary.baseCode,
                                rate: currency.exchangeRate,
                                code: currency.code,
                              })}
                            </div>
                          ) : null}
                        </td>
                        <td style={{ textAlign: "center" }}>{renderDefaultControl(currency)}</td>
                        <td style={{ textAlign: "center" }}>{renderPublishedSwitch(currency)}</td>
                        <td style={{ textAlign: "center" }}>
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => openEditDrawer(currency)}
                              disabled={!canManageCurrencies}
                              className="alang26-icon-btn"
                              title={
                                !canManageCurrencies
                                  ? t("currencies.noPermissionHint")
                                  : t("currencies.actions.update")
                              }
                            >
                              <Pencil size={15} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteOne(currency)}
                              disabled={deleteLocked}
                              className="alang26-icon-btn is-danger"
                              title={
                                !canManageCurrencies
                                  ? t("currencies.noPermissionHint")
                                  : currency.isDefault
                                    ? t("currencies.lockedBaseHint")
                                    : t("currencies.actions.delete")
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
            {currencies.length === 0 ? (
              <div style={{ padding: 24, textAlign: "center" }}>
                <div style={{ fontWeight: 700, marginBottom: 4 }}>
                  {t("currencies.states.emptyTitle")}
                </div>
                <div style={{ fontSize: 12.5, opacity: 0.7 }}>
                  {t("currencies.states.emptyHint")}
                </div>
              </div>
            ) : (
              currencies.map((currency) => {
                const deleteLocked =
                  !canManageCurrencies ||
                  currency.isDefault ||
                  allCurrencies.length <= 1 ||
                  deleteMutation.isPending;

                return (
                  <div key={`mobile-${currency.id}`} className="alang26-mobile-card">
                    <div className="alang26-mobile-row">
                      <div className="alang26-lang-name-cell">
                        <input
                          type="checkbox"
                          checked={selectedIds.has(currency.id)}
                          disabled={!canManageCurrencies}
                          onChange={() => toggleSelectOne(currency.id)}
                          className="h-4 w-4 rounded border-slate-400 text-emerald-600"
                        />
                        <span>{currency.name}</span>
                        <span className="alang26-iso-pill">{currency.code}</span>
                        <span className="alang26-flag-badge">{currency.symbol}</span>
                      </div>
                      {renderPublishedSwitch(currency)}
                    </div>
                    <div className="alang26-mobile-row">
                      <div>
                        <span className="acurr26-rate-pill">{currency.exchangeRate}</span>
                        <div className="acurr26-rate-sub">
                          {t("currencies.rateRelativeHint", {
                            baseCode: summary.baseCode,
                            rate: currency.exchangeRate,
                            code: currency.code,
                          })}
                        </div>
                      </div>
                      {renderDefaultControl(currency)}
                    </div>
                    <div className="alang26-mobile-row" style={{ justifyContent: "flex-end" }}>
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditDrawer(currency)}
                          disabled={!canManageCurrencies}
                          className="alang26-icon-btn"
                          title={t("currencies.actions.update")}
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteOne(currency)}
                          disabled={deleteLocked}
                          className="alang26-icon-btn is-danger"
                          title={
                            currency.isDefault
                              ? t("currencies.lockedBaseHint")
                              : t("currencies.actions.delete")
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

      {/* Slide-Over Add / Update Currency Drawer */}
      {drawer.open ? (
        <>
          <div
            className="alang26-backdrop"
            aria-label={t("currencies.drawer.closeAria")}
            onClick={requestCloseDrawer}
          />
          <aside className="alang26-drawer">
            <form className="flex h-full flex-col" onSubmit={handleSubmitDrawer}>
              <div className="alang26-drawer-header">
                <div>
                  <h2 className="alang26-drawer-title">
                    {drawer.mode === "add"
                      ? t("currencies.drawer.addTitle")
                      : t("currencies.drawer.editTitle")}
                  </h2>
                  <p className="alang26-drawer-subtitle">
                    {drawer.mode === "add"
                      ? t("currencies.drawer.addSubtitle")
                      : t("currencies.drawer.editSubtitle")}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={requestCloseDrawer}
                  className="alang26-icon-btn"
                  aria-label={t("currencies.drawer.closeAria")}
                >
                  <X size={16} />
                </button>
              </div>

              <div className="alang26-drawer-body">
                {/* Preset Dropdown (clean layout outside <label>) */}
                <div>
                  <div className="alang26-field-label">
                    {drawer.mode === "add"
                      ? t("currencies.drawer.selectPresetLabel")
                      : t("currencies.drawer.selectPresetOptionalLabel")}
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
                        {CURRENCY_PRESETS.map((preset) => {
                          const alreadyRegistered =
                            existingCodeSet.has(preset.code) &&
                            (drawer.mode === "add" || preset.code !== drawer.initialCode);

                          return (
                            <button
                              key={preset.code}
                              type="button"
                              disabled={alreadyRegistered}
                              onClick={() => handlePresetChange(preset.code)}
                              className={`alang26-preset-option ${
                                form.selectedPreset === preset.code ? "is-active" : ""
                              }`}
                            >
                              <span>
                                {preset.code} — {preset.displayName} ({preset.symbol})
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
                                  {t("currencies.drawer.presetAddedTag")}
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
                  <label htmlFor="curr-name-input" className="alang26-field-label">
                    {t("currencies.drawer.nameLabel")}
                  </label>
                  <input
                    id="curr-name-input"
                    type="text"
                    value={form.name}
                    placeholder={t("currencies.drawer.namePlaceholder")}
                    onChange={(event) =>
                      setForm((prev) => ({ ...prev, name: event.target.value }))
                    }
                    className="alang26-input"
                  />
                </div>

                {/* Code & Symbol */}
                <div className="acurr26-grid-2">
                  <div>
                    <label htmlFor="curr-code-input" className="alang26-field-label">
                      {t("currencies.drawer.codeLabel")}
                    </label>
                    <input
                      id="curr-code-input"
                      type="text"
                      value={form.code}
                      onChange={(event) =>
                        setForm((prev) => ({ ...prev, code: event.target.value }))
                      }
                      className="alang26-input uppercase"
                    />
                    <p className="alang26-field-hint">{t("currencies.drawer.codeHint")}</p>
                  </div>

                  <div>
                    <label htmlFor="curr-symbol-input" className="alang26-field-label">
                      {t("currencies.drawer.symbolLabel")}
                    </label>
                    <input
                      id="curr-symbol-input"
                      type="text"
                      value={form.symbol}
                      onChange={(event) =>
                        setForm((prev) => ({ ...prev, symbol: event.target.value }))
                      }
                      className="alang26-input"
                    />
                  </div>
                </div>

                {drawer.mode === "edit" &&
                drawer.initialCode &&
                form.code.trim().toUpperCase() !== drawer.initialCode ? (
                  <div className="alang26-warning-box">{t("currencies.drawer.codeEditWarning")}</div>
                ) : null}

                {/* Symbol Position & Decimal Places */}
                <div className="acurr26-grid-2">
                  <div>
                    <label htmlFor="curr-sympos-select" className="alang26-field-label">
                      {t("currencies.drawer.symbolPositionLabel")}
                    </label>
                    <select
                      id="curr-sympos-select"
                      value={form.symbolPosition}
                      onChange={(event) =>
                        setForm((prev) => ({ ...prev, symbolPosition: event.target.value }))
                      }
                      className="alang26-input"
                    >
                      <option value="left">{t("currencies.drawer.symbolLeft")}</option>
                      <option value="right">{t("currencies.drawer.symbolRight")}</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="curr-decimals-select" className="alang26-field-label">
                      {t("currencies.drawer.decimalPlacesLabel")}
                    </label>
                    <select
                      id="curr-decimals-select"
                      value={form.decimalPlaces}
                      onChange={(event) =>
                        setForm((prev) => ({ ...prev, decimalPlaces: Number(event.target.value) }))
                      }
                      className="alang26-input"
                    >
                      {[0, 1, 2, 3, 4].map((dec) => (
                        <option key={dec} value={dec}>
                          {dec}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Exchange Rate */}
                <div>
                  <label htmlFor="curr-rate-input" className="alang26-field-label">
                    {t("currencies.drawer.exchangeRateLabel", { baseCode: summary.baseCode })}
                  </label>
                  <input
                    id="curr-rate-input"
                    type="number"
                    min="0.000001"
                    step="0.000001"
                    disabled={form.isDefault}
                    value={form.isDefault ? "1" : form.exchangeRate}
                    onChange={(event) =>
                      setForm((prev) => ({ ...prev, exchangeRate: event.target.value }))
                    }
                    className="alang26-input"
                  />
                  {form.isDefault ? (
                    <p className="alang26-field-hint">{t("currencies.drawer.baseRateLockedHint")}</p>
                  ) : null}
                </div>

                {/* Live Conversion Preview */}
                <div className="acurr26-preview-card">
                  <div className="acurr26-preview-title">{t("currencies.drawer.previewHeading")}</div>
                  {conversionPreview.valid ? (
                    <>
                      <div className="acurr26-preview-main">
                        {t("currencies.drawer.previewSample", {
                          baseAmount: conversionPreview.baseFormatted,
                          convertedAmount: conversionPreview.convertedFormatted,
                        })}
                      </div>
                      {!form.isDefault && form.code ? (
                        <div className="acurr26-preview-sub">
                          {t("currencies.drawer.previewInverse", {
                            code: form.code.trim().toUpperCase(),
                            inverse: conversionPreview.inverseFormatted,
                            baseCode: summary.baseCode,
                          })}
                        </div>
                      ) : null}
                    </>
                  ) : (
                    <div className="acurr26-preview-sub">{t("currencies.drawer.previewInvalid")}</div>
                  )}
                </div>

                {/* Published */}
                <div>
                  <div className="alang26-field-label">{t("currencies.drawer.publishedLabel")}</div>
                  <div className="alang26-segment">
                    <button
                      type="button"
                      disabled={form.isDefault}
                      onClick={() => setForm((prev) => ({ ...prev, published: true }))}
                      className={`alang26-segment-btn ${form.published ? "is-active" : ""}`}
                    >
                      {t("currencies.drawer.yes")}
                    </button>
                    <button
                      type="button"
                      disabled={form.isDefault}
                      onClick={() => setForm((prev) => ({ ...prev, published: false }))}
                      className={`alang26-segment-btn ${!form.published ? "is-active" : ""}`}
                    >
                      {t("currencies.drawer.no")}
                    </button>
                  </div>
                  {form.isDefault ? (
                    <p className="alang26-field-hint">
                      {t("currencies.drawer.defaultForcedActiveHint")}
                    </p>
                  ) : null}
                </div>

                {/* Set Base Default */}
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
                          exchangeRate: checked ? "1" : prev.exchangeRate,
                        }));
                      }}
                      className="h-4 w-4 rounded border-slate-400 text-emerald-600"
                    />
                    <span>{t("currencies.drawer.setDefaultLabel")}</span>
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
                  {t("currencies.drawer.cancel")}
                </button>
                <button
                  type="submit"
                  disabled={
                    isSubmittingDrawer || (drawer.mode === "edit" && !isDrawerDirty)
                  }
                  className="alang26-btn alang26-btn-primary"
                >
                  {isSubmittingDrawer
                    ? t("currencies.drawer.saving")
                    : drawer.mode === "add"
                      ? t("currencies.drawer.submitAdd")
                      : t("currencies.drawer.submitEdit")}
                </button>
              </div>
            </form>
          </aside>
        </>
      ) : null}

      {/* Confirmation Modal */}
      {confirmState ? (
        <div className="alang26-modal-overlay" onClick={() => setConfirmState(null)}>
          <div className="alang26-modal-card" onClick={(e) => e.stopPropagation()}>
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
