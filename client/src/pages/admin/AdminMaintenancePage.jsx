import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { toast } from "react-hot-toast";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  ExternalLink,
  Eye,
  LockKeyhole,
  Power,
  RotateCcw,
  Save,
  ShieldCheck,
  ShoppingBag,
  Store,
  Wrench,
  X,
} from "lucide-react";
import {
  fetchAdminMaintenance,
  updateAdminMaintenance,
} from "../../lib/adminApi.js";
import {
  AdminOpsErrorState,
  AdminOpsLoadingState,
  AdminOpsPageHeader,
  AdminOpsStatusBadge,
} from "../../components/admin/AdminOpsPrimitives.jsx";
import MaintenanceView from "../../components/common/MaintenanceView.jsx";
import "./admin-maintenance.css";

const DEFAULT_SCOPE_TEMPLATES = {
  client: {
    enabled: false,
    title: "Toko Sedang Dalam Pemeliharaan",
    message:
      "Kami sedang melakukan pembaruan sistem untuk meningkatkan pengalaman belanja Anda. Silakan kembali beberapa saat lagi.",
    translations: {
      id: {
        title: "Toko Sedang Dalam Pemeliharaan",
        message:
          "Kami sedang melakukan pembaruan sistem untuk meningkatkan pengalaman belanja Anda. Silakan kembali beberapa saat lagi.",
      },
      en: {
        title: "Store Under Maintenance",
        message:
          "We are upgrading our system to improve your shopping experience. Please check back shortly.",
      },
    },
    estimatedEndAt: "",
    autoDisableOnSchedule: false,
    supportContact: "",
  },
  seller: {
    enabled: false,
    title: "Portal Seller Sedang Dalam Pemeliharaan",
    message:
      "Kami sedang melakukan pemeliharaan sistem pada portal penjual. Operasional toko akan segera kembali normal.",
    translations: {
      id: {
        title: "Portal Seller Sedang Dalam Pemeliharaan",
        message:
          "Kami sedang melakukan pemeliharaan sistem pada portal penjual. Operasional toko akan segera kembali normal.",
      },
      en: {
        title: "Seller Portal Under Maintenance",
        message:
          "We are performing scheduled maintenance on the seller portal. Store operations will resume shortly.",
      },
    },
    estimatedEndAt: "",
    autoDisableOnSchedule: false,
    supportContact: "",
  },
};

const toDatetimeLocalValue = (isoString) => {
  if (!isoString) return "";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
};

const fromDatetimeLocalValue = (localValue) => {
  const raw = String(localValue || "").trim();
  if (!raw) return "";
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString();
};

const formatDateTime = (isoString, lang = "id") => {
  if (!isoString) return "";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(lang === "en" ? "en-US" : "id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
};

const normalizeScope = (scopeKey, source) => {
  const fallback = DEFAULT_SCOPE_TEMPLATES[scopeKey];
  const item = source[scopeKey] && typeof source[scopeKey] === "object" ? source[scopeKey] : {};
  const idTitle = String(item?.translations?.id?.title || item.title || fallback.title);
  const idMessage = String(item?.translations?.id?.message || item.message || fallback.message);
  const enTitle = String(item?.translations?.en?.title || fallback.translations.en.title);
  const enMessage = String(item?.translations?.en?.message || fallback.translations.en.message);

  return {
    enabled: Boolean(item.enabled),
    title: idTitle,
    message: idMessage,
    translations: {
      id: { title: idTitle, message: idMessage },
      en: { title: enTitle, message: enMessage },
    },
    estimatedEndAt: String(item.estimatedEndAt || ""),
    autoDisableOnSchedule: Boolean(item.autoDisableOnSchedule),
    supportContact: String(item.supportContact || ""),
  };
};

const normalizeMaintenanceState = (raw) => {
  const source = raw && typeof raw === "object" ? raw : {};
  return {
    client: normalizeScope("client", source),
    seller: normalizeScope("seller", source),
    updatedAt: String(source.updatedAt || ""),
    updatedByName: String(source.updatedByName || ""),
    updatedByEmail: String(source.updatedByEmail || ""),
  };
};

const stripToggleFields = (scopeState) => ({
  title: scopeState.title,
  message: scopeState.message,
  translations: scopeState.translations,
  estimatedEndAt: scopeState.estimatedEndAt,
  autoDisableOnSchedule: scopeState.autoDisableOnSchedule,
  supportContact: scopeState.supportContact,
});

function ScopeSwitchCard({
  scopeKey,
  title,
  subtitle,
  affectedRoutes,
  icon: Icon,
  state,
  effectiveActive,
  scheduledExpired,
  isSelected,
  isPending,
  onSelect,
  onRequestToggle,
  t,
}) {
  return (
    <div
      className={`amaint26-scope-card ${
        effectiveActive
          ? "is-active-maintenance"
          : isSelected
            ? "is-selected"
            : ""
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <div
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ${
              effectiveActive
                ? "bg-[#fe6f05] text-white"
                : "bg-[#034c85]/10 text-[#034c85] dark:bg-[#034c85]/30 dark:text-blue-300"
            }`}
          >
            <Icon className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">{title}</h2>
              <AdminOpsStatusBadge
                label={
                  effectiveActive
                    ? t("maintenance.badges.active")
                    : scheduledExpired
                      ? t("maintenance.badges.scheduleExpired")
                      : t("maintenance.badges.onlineNormal")
                }
                tone={effectiveActive ? "warning" : "emerald"}
              />
            </div>
            <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              {subtitle}
            </p>
          </div>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={Boolean(state.enabled)}
          aria-label={t("maintenance.scopes.toggleAria", { title })}
          disabled={isPending}
          onClick={() => onRequestToggle(scopeKey, !state.enabled)}
          className={`relative inline-flex h-7 w-13 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-[#034c85] focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ${
            state.enabled ? "bg-[#fe6f05]" : "bg-slate-300 dark:bg-slate-700"
          }`}
        >
          <span
            className={`pointer-events-none inline-block h-5.5 w-5.5 transform rounded-full bg-white shadow transition duration-200 ${
              state.enabled ? "translate-x-6" : "translate-x-0.5"
            }`}
          />
        </button>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 pt-3 dark:border-slate-800">
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          <span className="font-semibold text-slate-700 dark:text-slate-300">
            {t("maintenance.scopes.coverageLabel")}{" "}
          </span>
          {affectedRoutes}
        </p>

        <button
          type="button"
          onClick={() => onSelect(scopeKey)}
          className={`amaint26-btn amaint26-btn-sm ${
            isSelected ? "amaint26-btn-tab-active" : "amaint26-btn-outline"
          }`}
        >
          <Wrench className="h-3.5 w-3.5" />
          <span>
            {isSelected ? t("maintenance.actions.editing") : t("maintenance.actions.configure")}
          </span>
        </button>
      </div>
    </div>
  );
}

export default function AdminMaintenancePage() {
  const { t, i18n } = useTranslation("admin");
  const queryClient = useQueryClient();

  const currentUiLang = (i18n.resolvedLanguage || i18n.language || "id")
    .toLowerCase()
    .startsWith("en")
    ? "en"
    : "id";

  const [selectedScope, setSelectedScope] = useState("client");
  const [editorLang, setEditorLang] = useState(currentUiLang);
  const [formState, setFormState] = useState(() => normalizeMaintenanceState({}));
  const [confirmModal, setConfirmModal] = useState(null);

  useEffect(() => {
    setEditorLang(currentUiLang);
  }, [currentUiLang]);

  const maintenanceQuery = useQuery({
    queryKey: ["admin", "maintenance"],
    queryFn: fetchAdminMaintenance,
    refetchOnWindowFocus: false,
  });

  const serverMaintenance = useMemo(
    () => normalizeMaintenanceState(maintenanceQuery.data?.maintenance),
    [maintenanceQuery.data]
  );

  const effectiveInfo = maintenanceQuery.data?.effective || {
    clientActive: false,
    sellerActive: false,
    clientScheduledExpired: false,
    sellerScheduledExpired: false,
  };

  useEffect(() => {
    if (maintenanceQuery.data?.maintenance) {
      setFormState(normalizeMaintenanceState(maintenanceQuery.data.maintenance));
    }
  }, [maintenanceQuery.data]);

  const clientDirty = useMemo(
    () =>
      JSON.stringify(stripToggleFields(formState.client)) !==
      JSON.stringify(stripToggleFields(serverMaintenance.client)),
    [formState.client, serverMaintenance.client]
  );

  const sellerDirty = useMemo(
    () =>
      JSON.stringify(stripToggleFields(formState.seller)) !==
      JSON.stringify(stripToggleFields(serverMaintenance.seller)),
    [formState.seller, serverMaintenance.seller]
  );

  const hasUnsavedCopyChanges = clientDirty || sellerDirty;

  const saveMutation = useMutation({
    mutationFn: (payload) => updateAdminMaintenance(payload),
    onSuccess: (data, variables) => {
      const normalized = normalizeMaintenanceState(data?.maintenance);
      // Preserve unsaved form draft edits if only toggle flags were applied
      if (variables?.__preserveDraft) {
        setFormState((prev) => ({
          ...normalized,
          client: { ...prev.client, enabled: normalized.client.enabled },
          seller: { ...prev.seller, enabled: normalized.seller.enabled },
        }));
      } else {
        setFormState(normalized);
      }
      queryClient.setQueryData(["admin", "maintenance"], data);
      queryClient.invalidateQueries({ queryKey: ["maintenance-status"] });
      queryClient.invalidateQueries({ queryKey: ["store-settings"] });
    },
    onError: (error) => {
      toast.error(error?.response?.data?.message || t("maintenance.toasts.saveError"));
    },
  });

  const activeEditor = formState[selectedScope];
  const activeCopy = activeEditor.translations?.[editorLang] || {
    title: activeEditor.title,
    message: activeEditor.message,
  };

  const estimatedEndMs = activeEditor.estimatedEndAt
    ? Date.parse(activeEditor.estimatedEndAt)
    : NaN;
  const isScheduleInPast =
    Number.isFinite(estimatedEndMs) && estimatedEndMs <= Date.now();

  const handleFieldChange = (field, value) => {
    setFormState((prev) => ({
      ...prev,
      [selectedScope]: {
        ...prev[selectedScope],
        [field]: value,
        ...(field === "estimatedEndAt" && !value ? { autoDisableOnSchedule: false } : {}),
      },
    }));
  };

  const handleLocalizedCopyChange = (field, value) => {
    setFormState((prev) => {
      const target = prev[selectedScope];
      const nextTranslations = {
        ...target.translations,
        [editorLang]: {
          ...target.translations[editorLang],
          [field]: value,
        },
      };
      return {
        ...prev,
        [selectedScope]: {
          ...target,
          // Keep root title/message synced with Indonesian primary copy for legacy compatibility
          ...(editorLang === "id" ? { [field]: value } : {}),
          translations: nextTranslations,
        },
      };
    });
  };

  // Toggle switches merge ONLY enabled flags atop persisted serverMaintenance so half-typed draft copy is never accidentally published
  const applyImmediateScopeUpdate = (updates, successMessage) => {
    const nextPayload = {
      client: {
        ...serverMaintenance.client,
        ...(updates.client || {}),
      },
      seller: {
        ...serverMaintenance.seller,
        ...(updates.seller || {}),
      },
    };
    saveMutation.mutate(
      { ...nextPayload, __preserveDraft: hasUnsavedCopyChanges },
      {
        onSuccess: () => {
          toast.success(successMessage);
          setConfirmModal(null);
        },
      }
    );
  };

  const handleRequestToggle = (scopeKey, nextEnabled) => {
    const scopeName = t(`maintenance.scopes.${scopeKey}.shortName`);
    if (!nextEnabled) {
      applyImmediateScopeUpdate(
        { [scopeKey]: { enabled: false } },
        t("maintenance.toasts.scopeOnline", { scope: scopeName })
      );
      return;
    }

    const scheduleIso = serverMaintenance[scopeKey].estimatedEndAt;
    const scheduleText =
      scheduleIso && Date.parse(scheduleIso) > Date.now()
        ? formatDateTime(scheduleIso, currentUiLang)
        : "";

    setConfirmModal({
      title: t("maintenance.modal.singleTitle", { scope: scopeName }),
      description:
        scopeKey === "client"
          ? t("maintenance.modal.singleClientDesc")
          : t("maintenance.modal.singleSellerDesc"),
      scheduleText,
      onConfirm: () =>
        applyImmediateScopeUpdate(
          { [scopeKey]: { enabled: true } },
          t("maintenance.toasts.scopeEnabled", { scope: scopeName })
        ),
    });
  };

  const handleBulkToggle = (nextEnabled) => {
    if (!nextEnabled) {
      applyImmediateScopeUpdate(
        {
          client: { enabled: false },
          seller: { enabled: false },
        },
        t("maintenance.toasts.allOnline")
      );
      return;
    }

    setConfirmModal({
      title: t("maintenance.modal.bulkTitle"),
      description: t("maintenance.modal.bulkDesc"),
      scheduleText: "",
      onConfirm: () =>
        applyImmediateScopeUpdate(
          {
            client: { enabled: true },
            seller: { enabled: true },
          },
          t("maintenance.toasts.bothEnabled")
        ),
    });
  };

  const handleSaveCopyAndSchedule = (e) => {
    e.preventDefault();
    for (const key of ["client", "seller"]) {
      const s = formState[key];
      if (s.autoDisableOnSchedule) {
        const endMs = s.estimatedEndAt ? Date.parse(s.estimatedEndAt) : NaN;
        if (!Number.isFinite(endMs) || endMs <= Date.now()) {
          setSelectedScope(key);
          toast.error(t("maintenance.toasts.scheduleInvalid"));
          return;
        }
      }
    }

    saveMutation.mutate(
      {
        client: formState.client,
        seller: formState.seller,
      },
      {
        onSuccess: () => {
          toast.success(t("maintenance.toasts.copySaved"));
        },
      }
    );
  };

  const handleResetTemplate = () => {
    const template = DEFAULT_SCOPE_TEMPLATES[selectedScope];
    setFormState((prev) => ({
      ...prev,
      [selectedScope]: {
        ...prev[selectedScope],
        title: template.title,
        message: template.message,
        translations: {
          id: { ...template.translations.id },
          en: { ...template.translations.en },
        },
      },
    }));
    toast.success(t("maintenance.toasts.templateApplied"));
  };

  if (maintenanceQuery.isLoading) {
    return (
      <div className="mx-auto w-full max-w-[1280px] space-y-5 px-1 sm:px-2">
        <AdminOpsLoadingState title={t("maintenance.states.loading")} />
      </div>
    );
  }

  if (maintenanceQuery.isError) {
    return (
      <div className="mx-auto w-full max-w-[1280px] space-y-5 px-1 sm:px-2">
        <AdminOpsErrorState
          message={t("maintenance.states.loadError")}
          onRetry={() => maintenanceQuery.refetch()}
        />
      </div>
    );
  }

  const anyActive = Boolean(effectiveInfo.clientActive || effectiveInfo.sellerActive);
  const bothActive = Boolean(effectiveInfo.clientActive && effectiveInfo.sellerActive);

  return (
    <div className="mx-auto w-full max-w-[1280px] space-y-5 px-1 pb-10 sm:px-2">
      <AdminOpsPageHeader
        title={t("maintenance.title")}
        description={t("maintenance.description")}
        badges={
          <>
            <AdminOpsStatusBadge label={t("maintenance.badges.adminAlwaysOn")} tone="emerald" />
            <AdminOpsStatusBadge
              label={t("maintenance.badges.clientPrefix", {
                status: effectiveInfo.clientActive
                  ? t("maintenance.badges.active")
                  : t("maintenance.badges.online"),
              })}
              tone={effectiveInfo.clientActive ? "warning" : "slate"}
            />
            <AdminOpsStatusBadge
              label={t("maintenance.badges.sellerPrefix", {
                status: effectiveInfo.sellerActive
                  ? t("maintenance.badges.active")
                  : t("maintenance.badges.online"),
              })}
              tone={effectiveInfo.sellerActive ? "warning" : "slate"}
            />
          </>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {anyActive ? (
              <button
                type="button"
                disabled={saveMutation.isPending}
                onClick={() => handleBulkToggle(false)}
                className="amaint26-btn amaint26-btn-emerald"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>{t("maintenance.actions.openAll")}</span>
              </button>
            ) : null}
            {!bothActive ? (
              <button
                type="button"
                disabled={saveMutation.isPending}
                onClick={() => handleBulkToggle(true)}
                className="amaint26-btn amaint26-btn-amber"
              >
                <Power className="h-4 w-4" />
                <span>{t("maintenance.actions.closeBoth")}</span>
              </button>
            ) : null}
          </div>
        }
      />

      {/* Trust & Safety Banner */}
      <div className="amaint26-trust-banner">
        <div className="flex items-start gap-2.5 sm:items-center">
          <LockKeyhole className="mt-0.5 h-4 w-4 shrink-0 sm:mt-0" />
          <p className="leading-relaxed">
            <strong>{t("maintenance.trust.prefix")}</strong>{" "}
            {t("maintenance.trust.body")
              .replace("<codeTag>", "")
              .replace("</codeTag>", "")}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {serverMaintenance.updatedAt ? (
            <span className="text-[11px] font-medium">
              {t("maintenance.trust.lastUpdated", {
                date: formatDateTime(serverMaintenance.updatedAt, currentUiLang),
              })}{" "}
              {serverMaintenance.updatedByName
                ? t("maintenance.trust.byActor", { actor: serverMaintenance.updatedByName })
                : ""}
            </span>
          ) : null}
          <a
            href="/api/maintenance/status"
            target="_blank"
            rel="noreferrer"
            className="amaint26-btn amaint26-btn-outline amaint26-btn-sm"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span>{t("maintenance.actions.verifyPublicEndpoint")}</span>
          </a>
        </div>
      </div>

      {/* Dual Scope Switch Cards */}
      <div className="grid gap-4 lg:grid-cols-2">
        <ScopeSwitchCard
          scopeKey="client"
          title={t("maintenance.scopes.client.title")}
          subtitle={t("maintenance.scopes.client.subtitle")}
          affectedRoutes={t("maintenance.scopes.client.routes")}
          icon={ShoppingBag}
          state={formState.client}
          effectiveActive={effectiveInfo.clientActive}
          scheduledExpired={effectiveInfo.clientScheduledExpired}
          isSelected={selectedScope === "client"}
          isPending={saveMutation.isPending}
          onSelect={setSelectedScope}
          onRequestToggle={handleRequestToggle}
          t={t}
        />

        <ScopeSwitchCard
          scopeKey="seller"
          title={t("maintenance.scopes.seller.title")}
          subtitle={t("maintenance.scopes.seller.subtitle")}
          affectedRoutes={t("maintenance.scopes.seller.routes")}
          icon={Store}
          state={formState.seller}
          effectiveActive={effectiveInfo.sellerActive}
          scheduledExpired={effectiveInfo.sellerScheduledExpired}
          isSelected={selectedScope === "seller"}
          isPending={saveMutation.isPending}
          onSelect={setSelectedScope}
          onRequestToggle={handleRequestToggle}
          t={t}
        />
      </div>

      {/* Editor + Live Preview */}
      <div className="grid gap-5 xl:grid-cols-12">
        <form
          onSubmit={handleSaveCopyAndSchedule}
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 xl:col-span-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                {t("maintenance.editor.titlePrefix")}{" "}
                <span className="text-[#034c85] dark:text-blue-400">
                  {t(`maintenance.scopes.${selectedScope}.shortName`)}
                </span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {t("maintenance.editor.subtitle")}
              </p>
            </div>

            <button
              type="button"
              onClick={handleResetTemplate}
              className="amaint26-btn amaint26-btn-outline amaint26-btn-sm"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{t("maintenance.actions.resetTemplate")}</span>
            </button>
          </div>

          <div className="flex gap-2 rounded-lg bg-slate-100 p-1 dark:bg-slate-800/80">
            <button
              type="button"
              onClick={() => setSelectedScope("client")}
              className={`amaint26-btn amaint26-btn-sm flex-1 justify-center ${
                selectedScope === "client" ? "amaint26-btn-tab-active" : "amaint26-btn-outline"
              }`}
            >
              <span>{t("maintenance.editor.tabClient")}</span>
              {clientDirty ? (
                <span
                  title={t("maintenance.editor.unsavedDot")}
                  className="h-2 w-2 rounded-full bg-[#fe6f05]"
                />
              ) : null}
            </button>
            <button
              type="button"
              onClick={() => setSelectedScope("seller")}
              className={`amaint26-btn amaint26-btn-sm flex-1 justify-center ${
                selectedScope === "seller" ? "amaint26-btn-tab-active" : "amaint26-btn-outline"
              }`}
            >
              <span>{t("maintenance.editor.tabSeller")}</span>
              {sellerDirty ? (
                <span
                  title={t("maintenance.editor.unsavedDot")}
                  className="h-2 w-2 rounded-full bg-[#fe6f05]"
                />
              ) : null}
            </button>
          </div>

          {/* Bilingual Message Language Selector */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
              {t("maintenance.editor.copyLangLabel")}
            </span>
            <div className="amaint26-lang-switch">
              {[
                { code: "id", label: t("maintenance.editor.copyLangId") },
                { code: "en", label: t("maintenance.editor.copyLangEn") },
              ].map((langOpt) => (
                <button
                  key={langOpt.code}
                  type="button"
                  onClick={() => setEditorLang(langOpt.code)}
                  className={`amaint26-lang-btn ${editorLang === langOpt.code ? "is-active" : ""}`}
                >
                  {langOpt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-300">
              {t("maintenance.editor.titleLabel", { lang: editorLang.toUpperCase() })}
            </label>
            <input
              type="text"
              maxLength={140}
              value={activeCopy.title || ""}
              onChange={(e) => handleLocalizedCopyChange("title", e.target.value)}
              placeholder={
                editorLang === "en"
                  ? t("maintenance.editor.titlePlaceholderEn")
                  : t("maintenance.editor.titlePlaceholderId")
              }
              className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none transition focus:border-[#034c85] focus:ring-2 focus:ring-[#034c85]/15 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-300">
              {t("maintenance.editor.messageLabel", { lang: editorLang.toUpperCase() })}
            </label>
            <textarea
              rows={4}
              maxLength={600}
              value={activeCopy.message || ""}
              onChange={(e) => handleLocalizedCopyChange("message", e.target.value)}
              placeholder={
                editorLang === "en"
                  ? t("maintenance.editor.messagePlaceholderEn")
                  : t("maintenance.editor.messagePlaceholderId")
              }
              className="w-full rounded-lg border border-slate-200 bg-white p-3 text-sm text-slate-900 outline-none transition focus:border-[#034c85] focus:ring-2 focus:ring-[#034c85]/15 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
            <div className="flex items-center justify-between gap-2">
              <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-300">
                <CalendarClock className="h-4 w-4 text-[#fe6f05]" />
                <span>{t("maintenance.editor.scheduleLabel")}</span>
              </label>
              {activeEditor.estimatedEndAt ? (
                <button
                  type="button"
                  onClick={() => handleFieldChange("estimatedEndAt", "")}
                  className="text-[11px] font-semibold text-rose-500 hover:underline"
                >
                  {t("maintenance.actions.clearSchedule")}
                </button>
              ) : null}
            </div>
            <input
              type="datetime-local"
              value={toDatetimeLocalValue(activeEditor.estimatedEndAt)}
              onChange={(e) =>
                handleFieldChange("estimatedEndAt", fromDatetimeLocalValue(e.target.value))
              }
              className="mt-2 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none transition focus:border-[#034c85] dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />

            {isScheduleInPast ? (
              <div className="amaint26-warning-note">
                {t("maintenance.editor.schedulePastWarning")}
              </div>
            ) : null}

            <label className="mt-3 flex cursor-pointer items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300">
              <input
                type="checkbox"
                checked={Boolean(activeEditor.autoDisableOnSchedule)}
                onChange={(e) => handleFieldChange("autoDisableOnSchedule", e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#034c85] focus:ring-[#034c85]"
              />
              <span
                dangerouslySetInnerHTML={{
                  __html: t("maintenance.editor.autoDisableText"),
                }}
              />
            </label>
            {activeEditor.autoDisableOnSchedule && (!activeEditor.estimatedEndAt || isScheduleInPast) ? (
              <div className="amaint26-warning-note">
                {t("maintenance.editor.autoDisableRequiresDate")}
              </div>
            ) : null}
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-300">
              {t("maintenance.editor.contactLabel")}
            </label>
            <input
              type="text"
              maxLength={160}
              value={activeEditor.supportContact}
              onChange={(e) => handleFieldChange("supportContact", e.target.value)}
              placeholder={t("maintenance.editor.contactPlaceholder")}
              className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none transition focus:border-[#034c85] focus:ring-2 focus:ring-[#034c85]/15 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {hasUnsavedCopyChanges
                ? t("maintenance.editor.unsavedIndicator")
                : t("maintenance.editor.savedIndicator")}
            </span>
            <button
              type="submit"
              disabled={saveMutation.isPending || !hasUnsavedCopyChanges}
              className="amaint26-btn amaint26-btn-primary"
            >
              <Save className="h-4 w-4" />
              <span>
                {saveMutation.isPending
                  ? t("maintenance.actions.saving")
                  : t("maintenance.actions.saveSettings")}
              </span>
            </button>
          </div>
        </form>

        {/* Live Preview Column */}
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 xl:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Eye className="h-4 w-4 text-[#fe6f05]" />
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                {t("maintenance.preview.heading")}
              </h3>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="amaint26-lang-switch">
                {["id", "en"].map((langCode) => (
                  <button
                    key={langCode}
                    type="button"
                    onClick={() => setEditorLang(langCode)}
                    className={`amaint26-lang-btn ${editorLang === langCode ? "is-active" : ""}`}
                  >
                    {langCode.toUpperCase()}
                  </button>
                ))}
              </div>
              <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                {selectedScope === "client"
                  ? t("maintenance.preview.clientBadge")
                  : t("maintenance.preview.sellerBadge")}
              </span>
            </div>
          </div>

          <MaintenanceView
            scope={selectedScope}
            maintenance={activeEditor}
            previewMode={true}
            previewLang={editorLang}
          />

          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
            <a
              href={selectedScope === "seller" ? "/seller/login" : "/"}
              target="_blank"
              rel="noreferrer"
              className="amaint26-btn amaint26-btn-outline amaint26-btn-sm"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>
                {selectedScope === "seller"
                  ? t("maintenance.actions.openSellerPortal")
                  : t("maintenance.actions.openStorefront")}
              </span>
            </a>
          </div>
        </div>
      </div>

      {/* Confirmation Modal */}
      {confirmModal ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <h4 className="text-base font-extrabold text-slate-900 dark:text-white">
                  {confirmModal.title}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setConfirmModal(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              {confirmModal.description}
            </p>

            {confirmModal.scheduleText ? (
              <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200">
                <CalendarClock className="mr-1.5 inline h-3.5 w-3.5" />
                {t("maintenance.modal.scheduleSummary", { date: confirmModal.scheduleText })}
              </div>
            ) : null}

            {hasUnsavedCopyChanges ? (
              <div className="amaint26-warning-note">
                {t("maintenance.modal.unsavedToggleHint")}
              </div>
            ) : null}

            <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-200">
              <ShieldCheck className="mr-1.5 inline h-4 w-4 align-text-bottom text-emerald-600" />
              {t("maintenance.modal.adminSafeNote")}
            </div>

            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={saveMutation.isPending}
                onClick={() => setConfirmModal(null)}
                className="amaint26-btn amaint26-btn-outline"
              >
                {t("maintenance.modal.cancel")}
              </button>
              <button
                type="button"
                disabled={saveMutation.isPending}
                onClick={confirmModal.onConfirm}
                className="amaint26-btn amaint26-btn-orange"
              >
                <Power className="h-3.5 w-3.5" />
                <span>
                  {saveMutation.isPending
                    ? t("maintenance.modal.processing")
                    : t("maintenance.modal.confirm")}
                </span>
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
