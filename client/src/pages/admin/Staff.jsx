import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import toast from "react-hot-toast";
import {
  CheckCheck,
  ClipboardCheck,
  Clock,
  Eye,
  Filter,
  Lock,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Store,
  Trash2,
  UserCheck,
  UsersRound,
  X,
} from "lucide-react";

import {
  approveStaffAccount,
  deleteStaff,
  fetchStaff,
  updateStaff,
} from "../../api/adminStaff.ts";
import { useAuth } from "../../auth/useAuth.js";
import { resolveAssetUrl } from "../../lib/assetUrl.js";
import DeleteCouponModal from "../../components/admin/coupons/DeleteCouponModal.jsx";
import {
  UiErrorState,
  UiSkeleton,
} from "../../components/primitives/state/index.js";
import {
  GENERIC_ERROR,
  NO_STAFF_FOUND,
} from "../../constants/uiMessages.js";
import "./AdminStaffPage.css";

const toText = (value) => String(value ?? "").trim();
const normalizeRole = (value) => toText(value).toLowerCase();

const formatRoleLabel = (value, isId = false) => {
  const norm = normalizeRole(value);
  if (norm === "super_admin" || norm === "superadmin") return "Super Admin";
  if (norm === "admin") return "Admin";
  if (norm === "staff") return isId ? "Staf" : "Staff";
  if (norm === "seller") return isId ? "Penjual" : "Seller";
  if (norm === "user" || norm === "customer") return isId ? "Pelanggan (Pengaju)" : "Customer (Applicant)";

  return value
    ? String(value)
        .replace(/[_-]+/g, " ")
        .split(" ")
        .filter(Boolean)
        .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
        .join(" ")
    : "-";
};

const formatJoiningDate = (value, isId = false) => {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat(isId ? "id-ID" : "en-US", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
};

const getStaffName = (staff) => toText(staff?.name) || `#${staff?.id ?? "-"}`;
const getStaffEmail = (staff) => toText(staff?.email) || "-";
const getStaffPhone = (staff) => toText(staff?.phoneNumber || staff?.phone) || "-";
const getStaffAvatarUrl = (staff) => resolveAssetUrl(toText(staff?.avatarUrl) || "");

const getAvatarInitial = (staff) => {
  const name = getStaffName(staff);
  return name.charAt(0).toUpperCase() || "S";
};

const isSameAccount = (currentUser, staff) => {
  const currentId = Number(currentUser?.id || 0);
  const staffId = Number(staff?.id || 0);
  if (currentId > 0 && staffId > 0) {
    return currentId === staffId;
  }
  return (
    toText(currentUser?.email).toLowerCase() &&
    toText(currentUser?.email).toLowerCase() === toText(staff?.email).toLowerCase()
  );
};

const isPrivilegedRole = (role) => {
  const normalized = normalizeRole(role);
  return normalized === "admin" || normalized === "super_admin" || normalized === "superadmin";
};

const isSuperAdminRole = (role) => {
  const normalized = normalizeRole(role);
  return normalized === "super_admin" || normalized === "superadmin";
};

function RoleBadge({ role, isId }) {
  const normalized = normalizeRole(role);
  const styleMap = {
    super_admin: "staff-badge--superadmin",
    superadmin: "staff-badge--superadmin",
    admin: "staff-badge--admin",
    staff: "staff-badge--staff",
    seller: "staff-badge--seller",
  };
  return (
    <span className={`staff-badge ${styleMap[normalized] || "staff-badge--staff"}`}>
      {formatRoleLabel(role, isId)}
    </span>
  );
}

function StoreApplicationBadge({ staff, isId }) {
  if (normalizeRole(staff?.role) !== "seller" && !staff?.storeApplication) return null;

  const app = staff?.storeApplication;
  const store = staff?.store;

  if (store && String(store.status).toUpperCase() === "ACTIVE") {
    return (
      <span className="staff-sub-badge staff-sub-badge--active">
        ● {isId ? "Toko: Aktif" : "Store: Active"}
      </span>
    );
  }

  if (!app) {
    return (
      <span className="staff-sub-badge staff-sub-badge--none">
        {isId ? "Tanpa Toko" : "No Store"}
      </span>
    );
  }

  const status = String(app.status || "").toLowerCase();
  const labelMap = {
    submitted: isId ? "Diajukan" : "Submitted",
    under_review: isId ? "Ditinjau" : "In Review",
    revision_requested: isId ? "Revisi" : "Revision",
    approved: isId ? "Disetujui" : "Approved",
    rejected: isId ? "Ditolak" : "Rejected",
    draft: isId ? "Draf" : "Draft",
    cancelled: isId ? "Dibatalkan" : "Cancelled",
  };

  return (
    <span className="staff-sub-badge staff-sub-badge--submitted">
      {isId ? "Pengajuan: " : "App: "}
      {labelMap[status] || status}
    </span>
  );
}

export default function AdminStaffPage() {
  const queryClient = useQueryClient();
  const { user: currentUser } = useAuth();
  const { i18n } = useTranslation("admin");
  const isId = String(i18n.language || "").toLowerCase().startsWith("id");

  const [page, setPage] = useState(1);
  const [limit] = useState(10);
  const [searchInput, setSearchInput] = useState("");
  const [roleInput, setRoleInput] = useState("");
  const [appliedFilters, setAppliedFilters] = useState({
    q: "",
    role: "",
    status: "",
  });

  const [pendingDeleteId, setPendingDeleteId] = useState(null);
  const [pendingPublishedMap, setPendingPublishedMap] = useState({});
  const [pendingApproveId, setPendingApproveId] = useState(null);

  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteModalError, setDeleteModalError] = useState("");

  const actorIsSuperAdmin = isSuperAdminRole(currentUser?.role);

  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === appliedFilters.q) return undefined;
    const timer = window.setTimeout(() => {
      setAppliedFilters((c) => ({ ...c, q: trimmed }));
      setPage(1);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [appliedFilters.q, searchInput]);

  const params = useMemo(
    () => ({
      page,
      limit,
      q: appliedFilters.q || undefined,
      role: appliedFilters.role || undefined,
      status: appliedFilters.status || undefined,
    }),
    [page, limit, appliedFilters.q, appliedFilters.role, appliedFilters.status]
  );

  const staffQuery = useQuery({
    queryKey: ["admin-staff", params],
    queryFn: () => fetchStaff(params),
    placeholderData: (prev) => prev,
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => deleteStaff(id),
    onSuccess: () => {
      setDeleteModalError("");
      setIsDeleteModalOpen(false);
      setDeleteTarget(null);
      setPendingDeleteId(null);
      toast.success(isId ? "Akun berhasil dihapus." : "Account deleted.");
      queryClient.invalidateQueries({ queryKey: ["admin-staff"] });
      queryClient.invalidateQueries({ queryKey: ["admin-customers"] });
    },
    onError: (error) => {
      const message = error?.response?.data?.message ?? error?.message ?? GENERIC_ERROR;
      setDeleteModalError(message);
      toast.error(message);
      setPendingDeleteId(null);
    },
  });

  const publishMutation = useMutation({
    mutationFn: ({ id, isPublished, isActive }) =>
      updateStaff(id, {
        isPublished,
        isActive: typeof isActive === "boolean" ? isActive : isPublished,
      }),
    onSuccess: () => {
      toast.success(isId ? "Status akun diperbarui." : "Account status updated.");
      queryClient.invalidateQueries({ queryKey: ["admin-staff"] });
      queryClient.invalidateQueries({ queryKey: ["admin-customers"] });
    },
    onError: (error) => {
      const message = error?.response?.data?.message ?? error?.message ?? GENERIC_ERROR;
      toast.error(message);
    },
    onSettled: (_data, _err, variables) => {
      if (variables?.id) {
        setPendingPublishedMap((prev) => {
          const next = { ...prev };
          delete next[variables.id];
          return next;
        });
      }
    },
  });

  const approveMutation = useMutation({
    mutationFn: (id) => approveStaffAccount(id),
    onSuccess: (result) => {
      toast.success(
        result?.message ||
          (isId
            ? "Akun berhasil disetujui. Pengguna kini dapat masuk."
            : "Staff account approved. The user can now sign in.")
      );
      queryClient.invalidateQueries({ queryKey: ["admin-staff"] });
      queryClient.invalidateQueries({ queryKey: ["admin-customers"] });
    },
    onError: (error) => {
      const message = error?.response?.data?.message ?? error?.message ?? GENERIC_ERROR;
      toast.error(message);
    },
    onSettled: () => {
      setPendingApproveId(null);
    },
  });

  const items = Array.isArray(staffQuery.data?.rows) ? staffQuery.data.rows : [];
  const meta = staffQuery.data || { page: 1, limit, count: 0, totalPages: 1 };
  const totalPages = Math.max(1, Number(meta.totalPages || 1));

  // Global server-side summary (fallback to current items only if server hasn't provided summary)
  const summary = useMemo(() => {
    if (meta.summary) {
      return {
        total: Number(meta.summary.total || 0),
        adminsAndStaff: Number(meta.summary.adminsAndStaff || 0),
        adminsOnly: Number(meta.summary.adminsOnly || 0),
        staffOnly: Number(meta.summary.staffOnly || 0),
        sellers: Number(meta.summary.sellers || 0),
        active: Number(meta.summary.active || 0),
        pendingApproval: Number(meta.summary.pendingApproval || 0),
      };
    }

    const total = Number(meta.count || items.length);
    const adminsAndStaff = items.filter((s) =>
      ["admin", "super_admin", "superadmin", "staff"].includes(normalizeRole(s.role))
    ).length;
    const adminsOnly = items.filter((s) =>
      ["admin", "super_admin", "superadmin"].includes(normalizeRole(s.role))
    ).length;
    const staffOnly = items.filter((s) => normalizeRole(s.role) === "staff").length;
    const sellers = items.filter((s) =>
      ["seller", "user", "customer"].includes(normalizeRole(s.role))
    ).length;
    const active = items.filter(
      (s) => s.isActive !== false && toText(s.status).toLowerCase() === "active"
    ).length;
    const pendingApproval = items.filter(
      (s) =>
        normalizeRole(s.role) === "staff" &&
        toText(s.status).toLowerCase() === "pending_approval"
    ).length;

    return {
      total,
      adminsAndStaff,
      adminsOnly,
      staffOnly,
      sellers,
      active,
      pendingApproval,
    };
  }, [items, meta.count, meta.summary]);

  const roleOptions = useMemo(
    () => [
      { value: "admin_group", label: isId ? "Admin & Super Admin" : "Admins & Super Admins" },
      { value: "super_admin", label: "Super Admin" },
      { value: "admin", label: "Admin" },
      { value: "staff", label: isId ? "Staf" : "Staff" },
      { value: "seller", label: isId ? "Penjual" : "Seller" },
    ],
    [isId]
  );

  const isInitialLoading = staffQuery.isLoading && !staffQuery.data;
  const isErrorState = staffQuery.isError && !staffQuery.data;
  const isEmpty = !isInitialLoading && !isErrorState && items.length === 0;
  const tableErrorMessage =
    staffQuery.error?.response?.data?.message || staffQuery.error?.message || GENERIC_ERROR;

  const isDeletePending = deleteMutation.isPending;

  const getIsLive = (staff) => {
    const id = Number(staff?.id);
    if (id && typeof pendingPublishedMap[id] === "boolean") {
      return pendingPublishedMap[id];
    }
    return (
      staff?.isActive !== false &&
      staff?.isPublished !== false &&
      toText(staff?.status).toLowerCase() === "active"
    );
  };

  const selectQuickRole = (nextRole, nextStatus = "") => {
    setRoleInput(nextRole);
    setAppliedFilters((c) => ({
      ...c,
      role: nextRole,
      status: nextStatus,
    }));
    setPage(1);
  };

  const applyFilters = () => {
    setAppliedFilters((c) => ({
      ...c,
      q: searchInput.trim(),
      role: roleInput,
    }));
    setPage(1);
  };

  const resetFilters = () => {
    setSearchInput("");
    setRoleInput("");
    setAppliedFilters({ q: "", role: "", status: "" });
    setPage(1);
  };

  const openDeleteModal = (staff) => {
    setDeleteTarget(staff || null);
    setDeleteModalError("");
    setIsDeleteModalOpen(true);
  };

  const closeDeleteModal = () => {
    if (isDeletePending) return;
    setIsDeleteModalOpen(false);
    setDeleteTarget(null);
    setDeleteModalError("");
  };

  const onConfirmDelete = () => {
    if (!deleteTarget?.id) return;
    setPendingDeleteId(deleteTarget.id);
    deleteMutation.mutate(deleteTarget.id);
  };

  const canToggleStatus = (staff) => {
    if (isSameAccount(currentUser, staff)) return false;
    if (isSuperAdminRole(staff?.role) && !actorIsSuperAdmin) return false;
    if (toText(staff?.status).toLowerCase() === "pending_approval") return false;
    return true;
  };

  const getToggleDisabledReason = (staff) => {
    if (isSameAccount(currentUser, staff)) {
      return isId
        ? "Anda tidak dapat menonaktifkan akun Anda sendiri."
        : "You cannot deactivate your own account.";
    }
    if (isSuperAdminRole(staff?.role) && !actorIsSuperAdmin) {
      return isId
        ? "Hanya Super Admin yang dapat mengubah status akun Super Admin."
        : "Only Super Admin can change a Super Admin account status.";
    }
    if (toText(staff?.status).toLowerCase() === "pending_approval") {
      return isId
        ? "Gunakan tombol Setujui untuk mengaktifkan akun staf ini."
        : "Use the Approve button to activate this pending staff account.";
    }
    return isId ? "Ubah status aktif/nonaktif" : "Toggle active/inactive status";
  };

  const canEditStaff = (staff) => !(isSuperAdminRole(staff?.role) && !actorIsSuperAdmin);

  const onTogglePublished = (staff) => {
    if (!canToggleStatus(staff)) {
      toast.error(getToggleDisabledReason(staff));
      return;
    }
    const id = Number(staff?.id);
    if (!id || typeof pendingPublishedMap[id] === "boolean") return;
    const nextValue = !getIsLive(staff);
    setPendingPublishedMap((prev) => ({ ...prev, [id]: nextValue }));
    publishMutation.mutate({
      id,
      isPublished: nextValue,
      isActive: nextValue,
    });
  };

  const onApproveStaff = (staff) => {
    const id = Number(staff?.id);
    if (!id || pendingApproveId === id) return;
    setPendingApproveId(id);
    approveMutation.mutate(id);
  };

  const canDeleteStaff = (staff) => {
    const roleProtected = isPrivilegedRole(staff?.role);
    const isSelf = isSameAccount(currentUser, staff);
    return !roleProtected && !isSelf;
  };

  const getDeleteDisabledReason = (staff) => {
    if (isSameAccount(currentUser, staff)) {
      return isId
        ? "Anda tidak dapat menghapus akun Anda sendiri."
        : "You cannot delete your own account.";
    }
    if (isPrivilegedRole(staff?.role)) {
      return isId
        ? "Akun administrator dilindungi dari penghapusan."
        : "Administrator accounts are protected from deletion.";
    }
    return undefined;
  };

  const canApproveStaff = (staff) =>
    normalizeRole(staff?.role) === "staff" &&
    toText(staff?.status).toLowerCase() === "pending_approval";

  const currentStartIndex = meta.count > 0 ? (Number(meta.page || 1) - 1) * limit + 1 : 0;
  const currentEndIndex = Math.min(Number(meta.count || 0), currentStartIndex + items.length - 1);

  return (
    <div className="admin-staff-2026">
      {/* HEADER SECTION */}
      <header className="staff-hero">
        <div className="staff-title">
          <div className="staff-title__icon">
            <UsersRound size={22} />
          </div>
          <div className="staff-title-text">
            <div className="staff-title-row">
              <h1>{isId ? "Semua Akun" : "All Accounts"}</h1>
              <span className="staff-badge-count">{summary.total}</span>
            </div>
            <p>
              {isId
                ? "Kelola akun pengguna, staf admin, dan penjual dalam ruang kerja."
                : "Create workspace accounts and manage role-based admin or seller access."}
            </p>
          </div>
        </div>

        <div className="staff-actions">
          <button
            type="button"
            className="staff-btn"
            onClick={() => staffQuery.refetch()}
            disabled={staffQuery.isFetching}
            title={isId ? "Segarkan data" : "Refresh accounts"}
          >
            <RefreshCw size={14} className={staffQuery.isFetching ? "animate-spin" : ""} />
            {isId ? "Segarkan" : "Refresh"}
          </button>
          <Link
            to="/admin/all-accounts/create"
            className="staff-btn staff-btn--primary"
            title={isId ? "Tambah akun baru" : "Create new account"}
          >
            <Plus size={14} />
            {isId ? "Tambah Akun" : "Create Account"}
          </Link>
        </div>
      </header>

      {/* METRICS SUMMARY KPI CARDS (Interactive Quick Filters) */}
      <section className="staff-metrics" aria-label="Account summary metrics">
        <div
          role="button"
          tabIndex={0}
          onClick={() => selectQuickRole("", "")}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              selectQuickRole("", "");
            }
          }}
          className="staff-metric-card is-blue"
          style={{
            cursor: "pointer",
            outline: !appliedFilters.role && !appliedFilters.status ? "2px solid #034c85" : undefined,
          }}
        >
          <div className="staff-metric-top">
            <span className="staff-metric-title">{isId ? "Total Akun" : "Total Accounts"}</span>
            <div className="staff-metric-icon">
              <UsersRound size={17} />
            </div>
          </div>
          <div className="staff-metric-val-row">
            <span className="staff-metric-val">{summary.total}</span>
            <span className="staff-metric-sub">{isId ? "Seluruh Akun" : "All Members"}</span>
          </div>
        </div>

        <div
          role="button"
          tabIndex={0}
          onClick={() => selectQuickRole("admin_group", "")}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              selectQuickRole("admin_group", "");
            }
          }}
          className="staff-metric-card is-blue"
          style={{
            cursor: "pointer",
            outline: appliedFilters.role === "admin_group" ? "2px solid #034c85" : undefined,
          }}
        >
          <div className="staff-metric-top">
            <span className="staff-metric-title">{isId ? "Admin & Staf" : "Admins & Staff"}</span>
            <div className="staff-metric-icon">
              <ShieldCheck size={17} />
            </div>
          </div>
          <div className="staff-metric-val-row">
            <span className="staff-metric-val">{summary.adminsAndStaff}</span>
            <span className="staff-metric-sub">{isId ? "Operator" : "Operators"}</span>
          </div>
        </div>

        <div
          role="button"
          tabIndex={0}
          onClick={() => selectQuickRole("seller", "")}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              selectQuickRole("seller", "");
            }
          }}
          className="staff-metric-card is-orange"
          style={{
            cursor: "pointer",
            outline: appliedFilters.role === "seller" ? "2px solid #fe6f05" : undefined,
          }}
        >
          <div className="staff-metric-top">
            <span className="staff-metric-title">{isId ? "Penjual & Pengaju" : "Sellers"}</span>
            <div className="staff-metric-icon">
              <Store size={17} />
            </div>
          </div>
          <div className="staff-metric-val-row">
            <span className="staff-metric-val">{summary.sellers}</span>
            <span className="staff-metric-sub">{isId ? "Merchant" : "Merchants"}</span>
          </div>
        </div>

        <div
          role="button"
          tabIndex={0}
          onClick={() => selectQuickRole("", "active")}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              selectQuickRole("", "active");
            }
          }}
          className="staff-metric-card is-green"
          style={{
            cursor: "pointer",
            outline: appliedFilters.status === "active" ? "2px solid #10b981" : undefined,
          }}
        >
          <div className="staff-metric-top">
            <span className="staff-metric-title">{isId ? "Akun Aktif" : "Active Accounts"}</span>
            <div className="staff-metric-icon">
              <UserCheck size={17} />
            </div>
          </div>
          <div className="staff-metric-val-row">
            <span className="staff-metric-val">{summary.active}</span>
            <span className="staff-metric-sub">{isId ? "Status Aktif" : "Live Status"}</span>
          </div>
        </div>
      </section>

      {/* FILTER & SEARCH TOOLBAR */}
      <section className="staff-filter-card">
        <div className="staff-quick-chips">
          <button
            type="button"
            onClick={() => selectQuickRole("", "")}
            className={`staff-quick-chip ${!appliedFilters.role && !appliedFilters.status ? "is-active" : ""}`}
          >
            {isId ? "Semua Peran" : "All Roles"}
            <span className="staff-quick-count">{summary.total}</span>
          </button>

          <button
            type="button"
            onClick={() => selectQuickRole("staff", "")}
            className={`staff-quick-chip ${appliedFilters.role === "staff" && !appliedFilters.status ? "is-active" : ""}`}
          >
            {isId ? "Staf" : "Staff"}
            <span className="staff-quick-count">{summary.staffOnly}</span>
          </button>

          <button
            type="button"
            onClick={() => selectQuickRole("seller", "")}
            className={`staff-quick-chip ${appliedFilters.role === "seller" ? "is-active is-orange" : ""}`}
          >
            {isId ? "Penjual" : "Seller"}
            <span className="staff-quick-count">{summary.sellers}</span>
          </button>

          <button
            type="button"
            onClick={() => selectQuickRole("admin_group", "")}
            className={`staff-quick-chip ${appliedFilters.role === "admin_group" ? "is-active" : ""}`}
          >
            {isId ? "Admin & Super Admin" : "Admin & Super Admin"}
            <span className="staff-quick-count">{summary.adminsOnly}</span>
          </button>

          {summary.pendingApproval > 0 && (
            <button
              type="button"
              onClick={() => selectQuickRole("staff", "pending_approval")}
              className={`staff-quick-chip ${appliedFilters.status === "pending_approval" ? "is-active is-orange" : ""}`}
            >
              <Clock size={12} />
              {isId ? "Menunggu Persetujuan" : "Pending Approval"}
              <span className="staff-quick-count">{summary.pendingApproval}</span>
            </button>
          )}
        </div>

        {/* Inputs Grid */}
        <div className="staff-filter-grid">
          <div className="staff-input-wrap">
            <Search size={14} style={{ color: "var(--staff-dim)" }} />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") applyFilters();
              }}
              placeholder={isId ? "Cari nama, email, atau telepon..." : "Search by name, email, or phone..."}
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput("");
                  setAppliedFilters((c) => ({ ...c, q: "" }));
                  setPage(1);
                }}
                style={{ background: "none", border: "none", cursor: "pointer", color: "var(--staff-dim)" }}
                title={isId ? "Hapus pencarian" : "Clear search"}
              >
                <X size={13} />
              </button>
            )}
          </div>

          <select
            value={roleInput}
            onChange={(e) => {
              const next = e.target.value;
              setRoleInput(next);
              setAppliedFilters((c) => ({ ...c, role: next, status: "" }));
              setPage(1);
            }}
            className="staff-select"
            aria-label={isId ? "Pilih peran" : "Filter by role"}
          >
            <option value="">{isId ? "Semua Peran" : "All Roles"}</option>
            {roleOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <button type="button" onClick={applyFilters} className="staff-btn staff-btn--primary">
            <Filter size={13} />
            {isId ? "Terapkan" : "Apply"}
          </button>

          {(appliedFilters.q || appliedFilters.role || appliedFilters.status || searchInput || roleInput) && (
            <button type="button" onClick={resetFilters} className="staff-btn" title={isId ? "Atur ulang filter" : "Reset filters"}>
              <RotateCcw size={13} />
              {isId ? "Atur Ulang" : "Reset"}
            </button>
          )}
        </div>
      </section>

      {/* SKELETON / ERROR */}
      {isInitialLoading && <UiSkeleton variant="table" rows={6} />}

      {isErrorState && (
        <UiErrorState
          title={GENERIC_ERROR}
          message={tableErrorMessage}
          onRetry={staffQuery.refetch}
        />
      )}

      {/* EMPTY STATE */}
      {isEmpty && (
        <div className="staff-empty">
          <div className="staff-empty-icon">
            <UsersRound size={24} />
          </div>
          <h3 className="staff-empty-title">
            {isId ? "Tidak ada akun ditemukan" : NO_STAFF_FOUND}
          </h3>
          <p className="staff-empty-desc">
            {isId
              ? "Coba gunakan kata kunci lain atau atur ulang filter pencarian Anda."
              : "Try another keyword or reset your filters."}
          </p>
          <div style={{ display: "flex", gap: 10, marginTop: 8 }}>
            {(appliedFilters.q || appliedFilters.role || appliedFilters.status) && (
              <button type="button" onClick={resetFilters} className="staff-btn">
                <RotateCcw size={14} />
                {isId ? "Atur Ulang Filter" : "Reset Filters"}
              </button>
            )}
            <Link to="/admin/all-accounts/create" className="staff-btn staff-btn--primary">
              <Plus size={14} />
              {isId ? "Tambah Akun Baru" : "Create Account"}
            </Link>
          </div>
        </div>
      )}

      {/* ZERO-SCROLL TABLE CONTENT */}
      {!isInitialLoading && !isErrorState && !isEmpty && (
        <section className="staff-table-card">
          <div className="staff-table-toolbar">
            <div className="staff-toolbar-count">
              {isId ? "Menampilkan " : "Showing "}
              <strong>
                {currentStartIndex}–{currentEndIndex}
              </strong>
              {isId ? " dari " : " of "}
              <strong>{Number(meta.count || items.length)}</strong>
              {isId ? " akun yang cocok" : " matching workspace accounts"}
            </div>
          </div>

          {/* DESKTOP TABLE (>= 768px) */}
          <div className="staff-table-scroll">
            <table className="staff-table">
              <thead>
                <tr>
                  <th style={{ width: "36%" }}>{isId ? "Anggota / Akun" : "Staff / Account"}</th>
                  <th style={{ width: "20%" }}>{isId ? "Peran" : "Role"}</th>
                  <th style={{ width: "16%" }}>{isId ? "Bergabung" : "Joined"}</th>
                  <th style={{ width: "16%" }}>{isId ? "Status" : "Status"}</th>
                  <th style={{ width: "12%", textAlign: "right" }}>{isId ? "Aksi" : "Actions"}</th>
                </tr>
              </thead>
              <tbody>
                {items.map((staff) => {
                  const canDelete = canDeleteStaff(staff);
                  const canToggle = canToggleStatus(staff);
                  const canEdit = canEditStaff(staff);
                  const isDeleting = pendingDeleteId === staff?.id;
                  const isPublishing = typeof pendingPublishedMap[staff?.id] === "boolean";
                  const isApproving = pendingApproveId === staff?.id;
                  const isLive = getIsLive(staff);
                  const staffName = getStaffName(staff);
                  const staffEmail = getStaffEmail(staff);
                  const staffPhone = getStaffPhone(staff);
                  const isPendingApproval = toText(staff?.status).toLowerCase() === "pending_approval";
                  const isSelf = isSameAccount(currentUser, staff);

                  return (
                    <tr key={staff?.id || `${staffEmail}-${staffName}`}>
                      <td>
                        <div className="staff-user-cell">
                          <div className="staff-avatar-badge" aria-hidden="true">
                            {getStaffAvatarUrl(staff) ? (
                              <img src={getStaffAvatarUrl(staff)} alt={staffName} />
                            ) : (
                              getAvatarInitial(staff)
                            )}
                          </div>
                          <div className="staff-user-info">
                            <Link
                              to={`/admin/all-accounts/${staff.id}`}
                              className="staff-user-name"
                              title={staffName}
                            >
                              {staffName}
                              {isSelf ? (isId ? " (Anda)" : " (You)") : ""}
                            </Link>
                            <div className="staff-user-sub">
                              <span title={staffEmail}>{staffEmail}</span>
                              {staffPhone !== "-" && (
                                <>
                                  <span>•</span>
                                  <span>{staffPhone}</span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td>
                        <div className="staff-role-cell">
                          <RoleBadge role={staff?.role} isId={isId} />
                          <StoreApplicationBadge staff={staff} isId={isId} />
                        </div>
                      </td>

                      <td style={{ color: "var(--staff-muted)" }}>
                        {formatJoiningDate(staff?.createdAt, isId)}
                      </td>

                      <td>
                        <div className="staff-status-stack">
                          <span
                            className={`staff-status-pill ${
                              isPendingApproval
                                ? "staff-status-pill--pending"
                                : isLive
                                ? "staff-status-pill--active"
                                : "staff-status-pill--inactive"
                            }`}
                          >
                            <span className="staff-badge-dot" />
                            {isPendingApproval
                              ? isId
                                ? "Menunggu"
                                : "Pending approval"
                              : isLive
                              ? isId
                                ? "Aktif"
                                : "Active"
                              : isId
                              ? "Nonaktif"
                              : "Inactive"}
                          </span>

                          <button
                            type="button"
                            onClick={() => onTogglePublished(staff)}
                            disabled={!canToggle || isPublishing}
                            className={`staff-toggle-switch ${isLive ? "is-on" : "is-off"}`}
                            style={!canToggle ? { opacity: 0.45, cursor: "not-allowed" } : undefined}
                            title={getToggleDisabledReason(staff)}
                            aria-label={`Toggle status for ${staffName}`}
                          >
                            <span className="staff-toggle-knob" />
                          </button>
                        </div>
                      </td>

                      <td style={{ textAlign: "right" }}>
                        <div className="staff-row-actions">
                          {canApproveStaff(staff) && (
                            <button
                              type="button"
                              onClick={() => onApproveStaff(staff)}
                              disabled={isApproving}
                              className="staff-action-icon-btn is-amber"
                              title={isId ? "Setujui akun staf" : "Approve staff account"}
                            >
                              <CheckCheck size={14} />
                            </button>
                          )}

                          {staff?.storeApplication?.id && (
                            <Link
                              to={`/admin/store/applications/${staff.storeApplication.id}`}
                              className="staff-action-icon-btn is-amber"
                              title={isId ? "Tinjau Permohonan Toko" : "Review Store Application"}
                            >
                              <ClipboardCheck size={14} />
                            </Link>
                          )}

                          <Link
                            to={`/admin/all-accounts/${staff.id}`}
                            className="staff-action-icon-btn"
                            title={isId ? "Lihat Detail Akun" : "View Account Detail"}
                          >
                            <Eye size={14} />
                          </Link>

                          {canEdit ? (
                            <Link
                              to={`/admin/all-accounts/${staff.id}/edit`}
                              className="staff-action-icon-btn"
                              title={isId ? "Edit Akun" : "Edit Account"}
                            >
                              <Pencil size={14} />
                            </Link>
                          ) : (
                            <button
                              type="button"
                              disabled
                              className="staff-action-icon-btn"
                              title={
                                isId
                                  ? "Hanya Super Admin yang dapat mengedit akun Super Admin"
                                  : "Only Super Admin can edit a Super Admin account"
                              }
                            >
                              <Lock size={14} />
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => openDeleteModal(staff)}
                            disabled={!canDelete || isDeleting}
                            className="staff-action-icon-btn is-danger"
                            title={!canDelete ? getDeleteDisabledReason(staff) : isId ? "Hapus Akun" : "Delete Account"}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* MOBILE FEED (< 768px) */}
          <div className="staff-mobile-feed">
            {items.map((staff) => {
              const canDelete = canDeleteStaff(staff);
              const canToggle = canToggleStatus(staff);
              const canEdit = canEditStaff(staff);
              const isDeleting = pendingDeleteId === staff?.id;
              const isPublishing = typeof pendingPublishedMap[staff?.id] === "boolean";
              const isApproving = pendingApproveId === staff?.id;
              const isLive = getIsLive(staff);
              const staffName = getStaffName(staff);
              const staffEmail = getStaffEmail(staff);
              const isPendingApproval = toText(staff?.status).toLowerCase() === "pending_approval";

              return (
                <div key={staff?.id || `${staffEmail}-${staffName}`} className="staff-mobile-card">
                  <div className="staff-mobile-top">
                    <div className="staff-user-cell">
                      <div className="staff-avatar-badge" aria-hidden="true">
                        {getStaffAvatarUrl(staff) ? (
                          <img src={getStaffAvatarUrl(staff)} alt={staffName} />
                        ) : (
                          getAvatarInitial(staff)
                        )}
                      </div>
                      <div className="staff-user-info">
                        <Link
                          to={`/admin/all-accounts/${staff.id}`}
                          className="staff-user-name"
                        >
                          {staffName}
                        </Link>
                        <span className="staff-user-sub">{staffEmail}</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onTogglePublished(staff)}
                      disabled={!canToggle || isPublishing}
                      style={!canToggle ? { opacity: 0.45, cursor: "not-allowed" } : undefined}
                      title={getToggleDisabledReason(staff)}
                      className={`staff-toggle-switch ${isLive ? "is-on" : "is-off"}`}
                    >
                      <span className="staff-toggle-knob" />
                    </button>
                  </div>

                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                    <div className="staff-role-cell">
                      <RoleBadge role={staff?.role} isId={isId} />
                      <StoreApplicationBadge staff={staff} isId={isId} />
                    </div>

                    <span style={{ fontSize: "0.75rem", color: "var(--staff-muted)" }}>
                      {formatJoiningDate(staff?.createdAt, isId)}
                    </span>
                  </div>

                  <div className="staff-mobile-actions">
                    <span
                      className={`staff-status-pill ${
                        isPendingApproval
                          ? "staff-status-pill--pending"
                          : isLive
                          ? "staff-status-pill--active"
                          : "staff-status-pill--inactive"
                      }`}
                    >
                      <span className="staff-badge-dot" />
                      {isPendingApproval
                        ? isId
                          ? "Menunggu"
                          : "Pending approval"
                        : isLive
                        ? isId
                          ? "Aktif"
                          : "Active"
                        : isId
                        ? "Nonaktif"
                        : "Inactive"}
                    </span>

                    <div className="staff-row-actions">
                      {canApproveStaff(staff) && (
                        <button
                          type="button"
                          onClick={() => onApproveStaff(staff)}
                          disabled={isApproving}
                          className="staff-action-icon-btn is-amber"
                        >
                          <CheckCheck size={14} />
                        </button>
                      )}

                      {staff?.storeApplication?.id && (
                        <Link
                          to={`/admin/store/applications/${staff.storeApplication.id}`}
                          className="staff-action-icon-btn is-amber"
                        >
                          <ClipboardCheck size={14} />
                        </Link>
                      )}

                      <Link
                        to={`/admin/all-accounts/${staff.id}`}
                        className="staff-action-icon-btn"
                        title={isId ? "Lihat Detail Akun" : "View Account Detail"}
                      >
                        <Eye size={14} />
                      </Link>

                      {canEdit ? (
                        <Link
                          to={`/admin/all-accounts/${staff.id}/edit`}
                          className="staff-action-icon-btn"
                          title={isId ? "Edit Akun" : "Edit Account"}
                        >
                          <Pencil size={14} />
                        </Link>
                      ) : (
                        <button type="button" disabled className="staff-action-icon-btn">
                          <Lock size={14} />
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => openDeleteModal(staff)}
                        disabled={!canDelete || isDeleting}
                        className="staff-action-icon-btn is-danger"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* PAGINATION */}
          <div className="staff-pagination">
            <span style={{ fontSize: "0.775rem", color: "var(--staff-muted)" }}>
              {isId ? `Halaman ${meta.page} dari ${totalPages}` : `Page ${meta.page} of ${totalPages}`}
            </span>

            <div className="staff-pages">
              <button
                type="button"
                disabled={meta.page <= 1}
                onClick={() => setPage((prev) => Math.max(1, prev - 1))}
              >
                {isId ? "Sebelumnya" : "Previous"}
              </button>
              <button
                type="button"
                disabled={meta.page >= totalPages}
                onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
              >
                {isId ? "Berikutnya" : "Next"}
              </button>
            </div>
          </div>
        </section>
      )}

      {/* DELETE CONFIRMATION MODAL */}
      <DeleteCouponModal
        open={isDeleteModalOpen}
        onClose={closeDeleteModal}
        onConfirm={onConfirmDelete}
        title={isId ? "Hapus Akun Pengguna?" : "Delete User Account?"}
        description={
          isId
            ? `Apakah Anda yakin ingin menghapus akun "${deleteTarget?.name || deleteTarget?.email || "ini"}"? Tindakan ini tidak dapat dibatalkan.`
            : `Are you sure you want to delete "${deleteTarget?.name || deleteTarget?.email || "this account"}"? This action cannot be undone.`
        }
        cancelLabel={isId ? "Batal" : "Cancel"}
        confirmLabel={isId ? "Ya, Hapus Akun" : "Delete Account"}
        isLoading={isDeletePending}
        errorMessage={deleteModalError}
      />
    </div>
  );
}
