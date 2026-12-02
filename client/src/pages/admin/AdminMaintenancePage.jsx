import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-hot-toast";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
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

const DEFAULT_SCOPE_TEMPLATES = {
  client: {
    enabled: false,
    title: "Toko Sedang Dalam Pemeliharaan",
    message:
      "Kami sedang melakukan pembaruan sistem untuk meningkatkan pengalaman belanja Anda. Silakan kembali beberapa saat lagi.",
    estimatedEndAt: "",
    autoDisableOnSchedule: false,
    supportContact: "",
  },
  seller: {
    enabled: false,
    title: "Portal Seller Sedang Dalam Pemeliharaan",
    message:
      "Kami sedang melakukan pemeliharaan sistem pada portal penjual. Operasional toko akan segera kembali normal.",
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
  const year = date.getFullYear();
  const month = pad(date.getMonth() + 1);
  const day = pad(date.getDate());
  const hours = pad(date.getHours());
  const minutes = pad(date.getMinutes());
  return `${year}-${month}-${day}T${hours}:${minutes}`;
};

const fromDatetimeLocalValue = (localValue) => {
  const raw = String(localValue || "").trim();
  if (!raw) return "";
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString();
};

const formatDateTime = (isoString) => {
  if (!isoString) return "";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
};

const normalizeMaintenanceState = (raw) => {
  const source = raw && typeof raw === "object" ? raw : {};
  const normalizeScope = (scopeKey) => {
    const fallback = DEFAULT_SCOPE_TEMPLATES[scopeKey];
    const item = source[scopeKey] && typeof source[scopeKey] === "object" ? source[scopeKey] : {};
    return {
      enabled: Boolean(item.enabled),
      title: String(item.title || fallback.title),
      message: String(item.message || fallback.message),
      estimatedEndAt: String(item.estimatedEndAt || ""),
      autoDisableOnSchedule: Boolean(item.autoDisableOnSchedule),
      supportContact: String(item.supportContact || ""),
    };
  };

  return {
    client: normalizeScope("client"),
    seller: normalizeScope("seller"),
    updatedAt: String(source.updatedAt || ""),
    updatedByName: String(source.updatedByName || ""),
    updatedByEmail: String(source.updatedByEmail || ""),
  };
};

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
}) {
  return (
    <div
      className={`rounded-2xl border p-4 transition-all sm:p-5 ${
        effectiveActive
          ? "border-amber-300 bg-amber-50/60 dark:border-amber-700/60 dark:bg-amber-950/20"
          : isSelected
            ? "border-[#034c85] bg-white shadow-sm ring-1 ring-[#034c85]/20 dark:border-blue-500 dark:bg-slate-900"
            : "border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <div
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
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
                    ? "Maintenance Aktif"
                    : scheduledExpired
                      ? "Jadwal Selesai (Online)"
                      : "Online (Normal)"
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
          aria-label={`Toggle maintenance untuk ${title}`}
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
          <span className="font-semibold text-slate-700 dark:text-slate-300">Cakupan: </span>
          {affectedRoutes}
        </p>

        <button
          type="button"
          onClick={() => onSelect(scopeKey)}
          className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-bold transition ${
            isSelected
              ? "bg-[#034c85] text-white"
              : "bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
          }`}
        >
          <Wrench className="h-3.5 w-3.5" />
          <span>{isSelected ? "Sedang Diedit" : "Atur Pesan & Jadwal"}</span>
        </button>
      </div>
    </div>
  );
}

export default function AdminMaintenancePage() {
  const queryClient = useQueryClient();
  const [selectedScope, setSelectedScope] = useState("client");
  const [formState, setFormState] = useState(() => normalizeMaintenanceState({}));
  const [hasUnsavedCopyChanges, setHasUnsavedCopyChanges] = useState(false);
  const [confirmModal, setConfirmModal] = useState(null);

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
      setHasUnsavedCopyChanges(false);
    }
  }, [maintenanceQuery.data]);

  const saveMutation = useMutation({
    mutationFn: (payload) => updateAdminMaintenance(payload),
    onSuccess: (data) => {
      const normalized = normalizeMaintenanceState(data?.maintenance);
      setFormState(normalized);
      setHasUnsavedCopyChanges(false);
      queryClient.setQueryData(["admin", "maintenance"], data);
      queryClient.invalidateQueries({ queryKey: ["maintenance-status"] });
      queryClient.invalidateQueries({ queryKey: ["store-settings"] });
    },
    onError: (error) => {
      toast.error(
        error?.response?.data?.message || "Gagal menyimpan pengaturan Mode Pemeliharaan."
      );
    },
  });

  const activeEditor = formState[selectedScope];

  const handleFieldChange = (field, value) => {
    setHasUnsavedCopyChanges(true);
    setFormState((prev) => ({
      ...prev,
      [selectedScope]: {
        ...prev[selectedScope],
        [field]: value,
      },
    }));
  };

  const applyImmediateScopeUpdate = (updates, successMessage) => {
    const nextPayload = {
      client: {
        ...formState.client,
        ...(updates.client || {}),
      },
      seller: {
        ...formState.seller,
        ...(updates.seller || {}),
      },
    };
    saveMutation.mutate(nextPayload, {
      onSuccess: () => {
        toast.success(successMessage);
        setConfirmModal(null);
      },
    });
  };

  const handleRequestToggle = (scopeKey, nextEnabled) => {
    const label = scopeKey === "client" ? "Sisi Pembeli (Storefront)" : "Sisi Penjual (Seller)";
    if (!nextEnabled) {
      applyImmediateScopeUpdate(
        { [scopeKey]: { enabled: false } },
        `${label} sekarang kembali Online (Normal).`
      );
      return;
    }

    setConfirmModal({
      type: "single",
      scopeKey,
      title: `Aktifkan Mode Pemeliharaan ${label}?`,
      description:
        scopeKey === "client"
          ? "Pembeli tidak akan bisa membuka beranda, katalog, keranjang, checkout, maupun akun pembeli. Halaman Admin tetap berjalan normal."
          : "Penjual tidak akan bisa mengakses /seller/login, pendaftaran toko, maupun dasbor operasional seller. Halaman Admin tetap berjalan normal.",
      onConfirm: () =>
        applyImmediateScopeUpdate(
          { [scopeKey]: { enabled: true } },
          `Mode Pemeliharaan ${label} berhasil diaktifkan.`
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
        "Seluruh portal (Pembeli & Seller) sekarang kembali Online."
      );
      return;
    }

    setConfirmModal({
      type: "bulk",
      title: "Aktifkan Mode Pemeliharaan untuk Pembeli & Seller?",
      description:
        "Seluruh etalase Pembeli dan portal Seller (/seller/login & dasbor seller) akan ditutup sementara. Ruang Kerja Admin (/admin) tetap aman dan dapat diakses.",
      onConfirm: () =>
        applyImmediateScopeUpdate(
          {
            client: { enabled: true },
            seller: { enabled: true },
          },
          "Mode Pemeliharaan Pembeli & Seller berhasil diaktifkan."
        ),
    });
  };

  const handleSaveCopyAndSchedule = (e) => {
    e.preventDefault();
    saveMutation.mutate(
      {
        client: formState.client,
        seller: formState.seller,
      },
      {
        onSuccess: () => {
          toast.success("Pesan, estimasi waktu, dan pratinjau pemeliharaan berhasil disimpan.");
        },
      }
    );
  };

  const handleResetTemplate = () => {
    const template = DEFAULT_SCOPE_TEMPLATES[selectedScope];
    setHasUnsavedCopyChanges(true);
    setFormState((prev) => ({
      ...prev,
      [selectedScope]: {
        ...prev[selectedScope],
        title: template.title,
        message: template.message,
      },
    }));
    toast.success("Template teks default diterapkan ke formulir. Klik Simpan untuk menerbitkan.");
  };

  if (maintenanceQuery.isLoading) {
    return (
      <div className="mx-auto w-full max-w-[1280px] space-y-5 px-1 sm:px-2">
        <AdminOpsLoadingState title="Memuat pengaturan Mode Pemeliharaan..." />
      </div>
    );
  }

  if (maintenanceQuery.isError) {
    return (
      <div className="mx-auto w-full max-w-[1280px] space-y-5 px-1 sm:px-2">
        <AdminOpsErrorState
          message="Gagal memuat konfigurasi Mode Pemeliharaan."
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
        title="Mode Pemeliharaan (Maintenance Mode)"
        description="Kelola penutupan sementara halaman Pembeli (Storefront) dan Penjual (Seller) secara terpisah. Ruang Kerja Admin selalu tetap aktif."
        badges={
          <>
            <AdminOpsStatusBadge
              label="Admin (/admin): Selalu Aktif"
              tone="emerald"
            />
            <AdminOpsStatusBadge
              label={`Pembeli: ${effectiveInfo.clientActive ? "Maintenance Aktif" : "Online"}`}
              tone={effectiveInfo.clientActive ? "warning" : "slate"}
            />
            <AdminOpsStatusBadge
              label={`Seller: ${effectiveInfo.sellerActive ? "Maintenance Aktif" : "Online"}`}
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
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-emerald-600 px-4 text-xs font-extrabold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-50"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>Buka Semua (Online Normal)</span>
              </button>
            ) : null}
            {!bothActive ? (
              <button
                type="button"
                disabled={saveMutation.isPending}
                onClick={() => handleBulkToggle(true)}
                className="inline-flex h-10 items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 text-xs font-extrabold text-amber-800 transition hover:bg-amber-100 disabled:opacity-50 dark:border-amber-700/60 dark:bg-amber-950/30 dark:text-amber-300"
              >
                <Power className="h-4 w-4" />
                <span>Tutup Pembeli & Seller</span>
              </button>
            ) : null}
          </div>
        }
      />

      {/* Trust & Safety Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/80 px-4 py-3 text-xs text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/25 dark:text-emerald-200">
        <div className="flex items-start gap-2.5 sm:items-center">
          <LockKeyhole className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400 sm:mt-0" />
          <p className="leading-relaxed">
            <strong>Perlindungan Anti-Terkunci:</strong> Halaman{" "}
            <code className="rounded bg-emerald-100 px-1.5 py-0.5 font-mono text-[11px] dark:bg-emerald-900/60">
              /admin/*
            </code>{" "}
            dan webhook pembayaran tidak pernah diblokir oleh Mode Pemeliharaan. Anda selalu bisa
            masuk dan menonaktifkan mode ini kapan saja.
          </p>
        </div>
        {serverMaintenance.updatedAt ? (
          <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
            Terakhir diubah: {formatDateTime(serverMaintenance.updatedAt)}
            {serverMaintenance.updatedByName ? ` oleh ${serverMaintenance.updatedByName}` : ""}
          </span>
        ) : null}
      </div>

      {/* Dual Scope Switch Cards */}
      <div className="grid gap-4 lg:grid-cols-2">
        <ScopeSwitchCard
          scopeKey="client"
          title="Sisi Pembeli (Storefront)"
          subtitle="Menutup halaman belanja publik, detail produk, keranjang, checkout, login pembeli, dan akun pembeli."
          affectedRoutes="/, /shop, /product/*, /store/*, /cart, /checkout, /auth/*, /user/*"
          icon={ShoppingBag}
          state={formState.client}
          effectiveActive={effectiveInfo.clientActive}
          scheduledExpired={effectiveInfo.clientScheduledExpired}
          isSelected={selectedScope === "client"}
          isPending={saveMutation.isPending}
          onSelect={setSelectedScope}
          onRequestToggle={handleRequestToggle}
        />

        <ScopeSwitchCard
          scopeKey="seller"
          title="Sisi Penjual (Portal Seller)"
          subtitle="Menutup halaman login seller, pendaftaran akun/toko baru, serta seluruh dasbor operasional mitra penjual."
          affectedRoutes="/seller/login, /seller/create-account, /seller/store-application, /seller/stores/*"
          icon={Store}
          state={formState.seller}
          effectiveActive={effectiveInfo.sellerActive}
          scheduledExpired={effectiveInfo.sellerScheduledExpired}
          isSelected={selectedScope === "seller"}
          isPending={saveMutation.isPending}
          onSelect={setSelectedScope}
          onRequestToggle={handleRequestToggle}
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
                Pengaturan Tampilan:{" "}
                <span className="text-[#034c85] dark:text-blue-400">
                  {selectedScope === "client" ? "Sisi Pembeli" : "Sisi Penjual (Seller)"}
                </span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Sesuaikan pesan, jadwal estimasi selesai, dan kontak darurat yang tampil ke pengguna.
              </p>
            </div>

            <button
              type="button"
              onClick={handleResetTemplate}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Template Default</span>
            </button>
          </div>

          <div className="flex gap-2 rounded-xl bg-slate-100 p-1 dark:bg-slate-800/80">
            <button
              type="button"
              onClick={() => setSelectedScope("client")}
              className={`flex-1 rounded-lg px-3 py-2 text-xs font-bold transition ${
                selectedScope === "client"
                  ? "bg-white text-[#034c85] shadow-sm dark:bg-slate-900 dark:text-white"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
              }`}
            >
              Edit Pesan Pembeli
            </button>
            <button
              type="button"
              onClick={() => setSelectedScope("seller")}
              className={`flex-1 rounded-lg px-3 py-2 text-xs font-bold transition ${
                selectedScope === "seller"
                  ? "bg-white text-[#034c85] shadow-sm dark:bg-slate-900 dark:text-white"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
              }`}
            >
              Edit Pesan Seller
            </button>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-300">
              Judul Halaman Maintenance
            </label>
            <input
              type="text"
              maxLength={140}
              value={activeEditor.title}
              onChange={(e) => handleFieldChange("title", e.target.value)}
              placeholder="Contoh: Toko Sedang Dalam Pemeliharaan"
              className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none transition focus:border-[#034c85] focus:ring-2 focus:ring-[#034c85]/15 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-300">
              Pesan Penjelasan ke Pengguna
            </label>
            <textarea
              rows={4}
              maxLength={600}
              value={activeEditor.message}
              onChange={(e) => handleFieldChange("message", e.target.value)}
              placeholder="Jelaskan alasan pemeliharaan dan kapan pengguna bisa mencoba lagi..."
              className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-900 outline-none transition focus:border-[#034c85] focus:ring-2 focus:ring-[#034c85]/15 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
            <div className="flex items-center justify-between gap-2">
              <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-300">
                <CalendarClock className="h-4 w-4 text-[#fe6f05]" />
                <span>Estimasi Selesai (Opsional)</span>
              </label>
              {activeEditor.estimatedEndAt ? (
                <button
                  type="button"
                  onClick={() => handleFieldChange("estimatedEndAt", "")}
                  className="text-[11px] font-semibold text-rose-600 hover:underline"
                >
                  Hapus Jadwal
                </button>
              ) : null}
            </div>
            <input
              type="datetime-local"
              value={toDatetimeLocalValue(activeEditor.estimatedEndAt)}
              onChange={(e) =>
                handleFieldChange("estimatedEndAt", fromDatetimeLocalValue(e.target.value))
              }
              className="mt-2 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none transition focus:border-[#034c85] dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />

            <label className="mt-3 flex cursor-pointer items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300">
              <input
                type="checkbox"
                checked={Boolean(activeEditor.autoDisableOnSchedule)}
                onChange={(e) => handleFieldChange("autoDisableOnSchedule", e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#034c85] focus:ring-[#034c85]"
              />
              <span>
                <strong>Otomatis buka kembali</strong> portal saat waktu estimasi selesai sudah
                tercapai.
              </span>
            </label>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-300">
              Kontak Bantuan Darurat (WhatsApp / Email / URL — Opsional)
            </label>
            <input
              type="text"
              maxLength={160}
              value={activeEditor.supportContact}
              onChange={(e) => handleFieldChange("supportContact", e.target.value)}
              placeholder="Contoh: 081234567890 atau support@tppreneurs.com"
              className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none transition focus:border-[#034c85] focus:ring-2 focus:ring-[#034c85]/15 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {hasUnsavedCopyChanges
                ? "Ada perubahan teks/jadwal yang belum disimpan."
                : "Semua perubahan teks & jadwal tersimpan."}
            </span>
            <button
              type="submit"
              disabled={saveMutation.isPending}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#034c85] px-5 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#023b68] disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              <span>
                {saveMutation.isPending ? "Menyimpan..." : "Simpan Pesan & Jadwal"}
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
                Pratinjau Tampilan Pengguna
              </h3>
            </div>
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              {selectedScope === "client" ? "Tampilan Pembeli" : "Tampilan Seller"}
            </span>
          </div>

          <MaintenanceView
            scope={selectedScope}
            maintenance={activeEditor}
            previewMode={true}
          />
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
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300">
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

            <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-200">
              <ShieldCheck className="mr-1.5 inline h-4 w-4 align-text-bottom text-emerald-600" />
              Halaman Admin tetap online agar Anda dapat menonaktifkannya kembali kapan saja.
            </div>

            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={saveMutation.isPending}
                onClick={() => setConfirmModal(null)}
                className="inline-flex h-10 items-center rounded-xl border border-slate-200 px-4 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={saveMutation.isPending}
                onClick={confirmModal.onConfirm}
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#fe6f05] px-4 text-xs font-extrabold text-white shadow-sm hover:bg-[#e05e00] disabled:opacity-50"
              >
                <Power className="h-3.5 w-3.5" />
                <span>{saveMutation.isPending ? "Memproses..." : "Ya, Aktifkan Sekarang"}</span>
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
