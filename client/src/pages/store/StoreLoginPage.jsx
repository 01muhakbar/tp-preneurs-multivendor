import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAccountAuth } from "../../auth/authDomainHooks.js";
import { api } from "../../api/axios.ts";
import { useCart } from "../../hooks/useCart.ts";
import * as cartApi from "../../api/cartApi.ts";
import { clearGuestCart, getGuestCart } from "../../utils/guestCart.ts";
import { getRetryAfterSeconds } from "../../utils/authRateLimit.js";
import { clearPendingAuthNotice, readPendingAuthNotice } from "../../auth/authSessionNotice.js";
import { buildCooldownButtonLabel } from "../../utils/authUi.js";
import useStoreBranding from "../../hooks/useStoreBranding.js";
import StoreLogin2026View from "./login2026/StoreLogin2026View.jsx";
import { createStoreLogin2026ViewModel } from "./login2026/storeLogin2026Adapter.js";

const REMEMBERED_STORE_EMAIL_KEY = "store_login_remembered_email";
const PENDING_ADD_KEY = "pending_cart_add";
const PENDING_ADD_CONSUMED_KEY = "pending_cart_add_consumed";
const ADMIN_WORKSPACE_ROLES = new Set(["admin", "super_admin", "superadmin", "staff"]);
const PUBLIC_LOGIN_PATH = "/auth/login";
const ACCOUNT_DASHBOARD_PATH = "/user/overview";
const LEGACY_ACCOUNT_PATH = "/account";

const readRememberedStoreIdentifier = () => {
  try {
    return String(window.localStorage.getItem(REMEMBERED_STORE_EMAIL_KEY) || "").trim();
  } catch {
    return "";
  }
};

const persistRememberedStoreIdentifier = (shouldRemember, identifier) => {
  try {
    if (shouldRemember && identifier) {
      window.localStorage.setItem(REMEMBERED_STORE_EMAIL_KEY, identifier);
    } else {
      window.localStorage.removeItem(REMEMBERED_STORE_EMAIL_KEY);
    }
  } catch {
    // ignore storage errors in private browsing
  }
};

const isValidIdentifier = (value) => {
  const trimmed = String(value || "").trim();
  if (!trimmed) return false;
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed.toLowerCase())) return true;
  const digits = trimmed.replace(/\D/g, "");
  return digits.length >= 8 && digits.length <= 16;
};

const normalizeRole = (value) => String(value || "").trim().toLowerCase();
const normalizePostLoginTarget = (value) =>
  value === LEGACY_ACCOUNT_PATH || value === "/user/dashboard" ? ACCOUNT_DASHBOARD_PATH : value;

const resolveLoginErrorPresentation = (err, isIndo = false, cooldown = 0) => {
  const status = err?.status ?? err?.response?.status;
  const code = String(err?.code || err?.response?.data?.code || "").trim();
  const rawMessage = String(
    err?.message || err?.response?.data?.message || ""
  ).trim();

  // 1. Invalid credentials
  if (
    status === 401 ||
    code === "INVALID_CREDENTIALS" ||
    /invalid credentials|password salah|email.*password/i.test(rawMessage)
  ) {
    return {
      title: isIndo ? "Email atau kata sandi salah" : "Incorrect email or password",
      message: isIndo
        ? "Email atau kata sandi yang Anda masukkan tidak sesuai. Silakan periksa kembali huruf besar/kecil atau reset kata sandi Anda jika lupa."
        : "The email or password you entered is incorrect. Please check your spelling or reset your password.",
      isInvalidCredentials: true,
      action: {
        label: isIndo ? "Lupa kata sandi? Reset di sini" : "Forgot password? Reset here",
        actionType: "forgot_password",
      },
    };
  }

  // 2. Admin Workspace login required (403)
  if (code === "ADMIN_WORKSPACE_LOGIN_REQUIRED" || /admin workspace/i.test(rawMessage)) {
    return {
      title: isIndo ? "Akses Khusus Admin" : "Admin Workspace Login",
      message: isIndo
        ? "Akun ini memiliki hak akses Admin. Silakan masuk melalui portal Login Admin."
        : "This account has administrator privileges. Please sign in through the Admin Portal.",
      isInvalidCredentials: false,
      action: {
        label: isIndo ? "Ke Halaman Login Admin" : "Go to Admin Login",
        actionType: "admin_login",
      },
    };
  }

  // 3. Account not active / inactive (403)
  if (code === "ACCOUNT_NOT_ACTIVE" || /account.*not active|inactive/i.test(rawMessage)) {
    return {
      title: isIndo ? "Akun Belum Aktif" : "Account Inactive",
      message: isIndo
        ? "Akun Anda saat ini belum aktif atau ditangguhkan. Silakan hubungi tim bantuan TP Preneurs."
        : "Your account is currently inactive or suspended. Please contact customer support for assistance.",
      isInvalidCredentials: false,
      action: {
        label: isIndo ? "Hubungi Bantuan" : "Contact Support",
        actionType: "contact_support",
      },
    };
  }

  // 4. Rate limited (429)
  if (status === 429 || code === "RATE_LIMIT_EXCEEDED" || code === "TOO_MANY_REQUESTS") {
    const seconds = cooldown || getRetryAfterSeconds(err) || 60;
    return {
      title: isIndo ? "Terlalu Banyak Percobaan" : "Too Many Attempts",
      message: isIndo
        ? `Terlalu banyak percobaan masuk gagal. Mohon tunggu ${seconds} detik sebelum mencoba kembali.`
        : `Too many failed sign in attempts. Please wait ${seconds} seconds before trying again.`,
      isInvalidCredentials: false,
      action: null,
    };
  }

  // 4b. Validation error (400)
  if (
    status === 400 ||
    code === "INVALID_PAYLOAD" ||
    code === "INVALID_IDENTIFIER_FORMAT"
  ) {
    return {
      title: isIndo ? "Periksa Kembali Data Anda" : "Please Check Your Input",
      message:
        rawMessage ||
        (isIndo
          ? "Format email, nomor HP, atau kata sandi belum sesuai."
          : "Please check your email, phone number, and password format."),
      isInvalidCredentials: false,
      action: null,
    };
  }

  // 5. Generic Fallback
  return {
    title: isIndo ? "Gagal Masuk" : "Sign In Failed",
    message: isIndo
      ? "Gagal masuk ke akun Anda. Periksa kembali email dan kata sandi Anda."
      : "We couldn't sign you in. Check your email and password and try again.",
    isInvalidCredentials: false,
    action: null,
  };
};

export default function StoreLoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { i18n } = useTranslation();
  const [, setLangSync] = useState(0);

  useEffect(() => {
    const handleSync = () => setLangSync((c) => c + 1);
    i18n?.on?.("languageChanged", handleSync);
    window.addEventListener("storage", handleSync);
    window.addEventListener("store_language_changed", handleSync);
    return () => {
      i18n?.off?.("languageChanged", handleSync);
      window.removeEventListener("storage", handleSync);
      window.removeEventListener("store_language_changed", handleSync);
    };
  }, [i18n]);

  const isIndo =
    i18n.language === "id" ||
    i18n.language === "id-ID" ||
    (typeof i18n.language === "string" && i18n.language.startsWith("id"));

  const { user, refreshSession, logout, isAccountSession, isLoading: isAuthLoading } = useAccountAuth();
  const { branding } = useStoreBranding();
  const { refreshCart } = useCart();
  const [email, setEmail] = useState(() => readRememberedStoreIdentifier());
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [authError, setAuthError] = useState(null);
  const [noticeMessage, setNoticeMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSwitchingAccount, setIsSwitchingAccount] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);
  const emailRef = useRef(null);
  const passwordRef = useRef(null);
  const statusRef = useRef(null);
  const errorRef = useRef(null);

  const resolveContinueTarget = () => {
    const fromState = location.state?.from;
    const resolvedFrom =
      typeof fromState === "string"
        ? fromState
        : fromState && fromState.pathname
          ? `${fromState.pathname || ""}${fromState.search || ""}${fromState.hash || ""}`
          : null;
    return resolvedFrom && resolvedFrom !== "/auth/login"
      ? normalizePostLoginTarget(resolvedFrom)
      : ACCOUNT_DASHBOARD_PATH;
  };

  const handleSwitchAccount = async () => {
    setIsSwitchingAccount(true);
    setAuthError(null);
    setNoticeMessage("");
    setSuccessMessage("");
    try {
      await logout("account");
      setPassword("");
      setSuccessMessage(
        isIndo
          ? "Anda telah keluar dari akun sebelumnya. Silakan masuk dengan akun pembeli lain."
          : "Signed out of your previous account. You can now sign in with another buyer account."
      );
      window.setTimeout(() => {
        emailRef.current?.focus();
      }, 60);
    } finally {
      setIsSwitchingAccount(false);
    }
  };

  useEffect(() => {
    const hasRedirectContext = Boolean(location.state?.from || location.state?.authNotice);
    const pendingNotice = hasRedirectContext ? readPendingAuthNotice() : "";
    const nextNotice = String(location.state?.authNotice || pendingNotice || "").trim();
    const nextSuccess = String(location.state?.passwordResetMessage || "").trim();
    if (nextNotice) {
      setNoticeMessage(nextNotice);
      setSuccessMessage("");
      clearPendingAuthNotice();
    } else if (nextSuccess) {
      setSuccessMessage(nextSuccess);
      setNoticeMessage("");
    } else if (location.pathname === PUBLIC_LOGIN_PATH && !hasRedirectContext) {
      setNoticeMessage("");
      clearPendingAuthNotice();
    }
  }, [location.pathname, location.state]);

  useEffect(() => {
    if (cooldownSeconds <= 0) return undefined;
    const timer = window.setTimeout(() => {
      setCooldownSeconds((value) => Math.max(0, value - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [cooldownSeconds]);

  useEffect(() => {
    if (authError && errorRef.current) {
      errorRef.current.focus?.();
    }
  }, [authError]);

  useEffect(() => {
    if ((noticeMessage || successMessage) && statusRef.current) {
      statusRef.current.focus();
    }
  }, [noticeMessage, successMessage]);

  const handleEmailChange = (val) => {
    setEmail(val);
    if (authError) setAuthError(null);
  };

  const handlePasswordChange = (val) => {
    setPassword(val);
    if (authError) setAuthError(null);
  };

  const handleRememberChange = (checked) => {
    setRemember(checked);
    if (!checked) {
      persistRememberedStoreIdentifier(false, "");
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setAuthError(null);
    setNoticeMessage("");
    setSuccessMessage("");

    const trimmedIdentifier = String(email || "").trim();
    if (!trimmedIdentifier) {
      setAuthError({
        status: 400,
        code: "INVALID_PAYLOAD",
        message: isIndo
          ? "Masukkan alamat email atau nomor HP Anda."
          : "Please enter your email address or phone number.",
      });
      emailRef.current?.focus();
      return;
    }

    if (!isValidIdentifier(trimmedIdentifier)) {
      setAuthError({
        status: 400,
        code: "INVALID_IDENTIFIER_FORMAT",
        message: isIndo
          ? "Format email atau nomor HP (8-16 digit) tidak valid."
          : "Please enter a valid email address or phone number (8-16 digits).",
      });
      emailRef.current?.focus();
      return;
    }

    if (!password) {
      setAuthError({
        status: 400,
        code: "INVALID_PAYLOAD",
        message: isIndo ? "Masukkan kata sandi Anda." : "Please enter your password.",
      });
      passwordRef.current?.focus();
      return;
    }

    persistRememberedStoreIdentifier(remember, trimmedIdentifier);
    setIsSubmitting(true);
    try {
      const response = await api.post(
        "/auth/login",
        { email: trimmedIdentifier, password, remember },
        { withCredentials: true }
      );
      const mergeGuestCart = async () => {
        try {
          const guest = getGuestCart();
          const items = Array.isArray(guest?.items) ? guest.items : [];
          if (items.length === 0) return;
          for (const item of items) {
            const id = Number(item?.productId);
            const qty = Math.max(1, Number(item?.qty) || 1);
            if (!Number.isFinite(id) || id <= 0) continue;
            await cartApi.addToCart(id, qty, {
              variantKey: item?.variantKey ?? null,
              variantSelections: Array.isArray(item?.variantSelections)
                ? item.variantSelections
                : [],
            });
          }
          clearGuestCart();
        } catch (mergeError) {
          if (import.meta.env.DEV) {
            console.warn("[store-login] guest cart merge failed", mergeError);
          }
        }
      };
      const mergePendingAdd = async () => {
        try {
          const raw = localStorage.getItem(PENDING_ADD_KEY);
          if (!raw) return null;
          localStorage.removeItem(PENDING_ADD_KEY);
          const parsed = JSON.parse(raw);
          const nonce = parsed?.nonce;
          if (nonce) {
            const consumed = sessionStorage.getItem(PENDING_ADD_CONSUMED_KEY);
            if (consumed === String(nonce)) {
              return null;
            }
            sessionStorage.setItem(PENDING_ADD_CONSUMED_KEY, String(nonce));
          }
          const id = Number(parsed?.productId);
          const qty = Math.max(1, Number(parsed?.qty) || 1);
          if (Number.isFinite(id) && id > 0) {
            await cartApi.addToCart(id, qty, parsed?.snapshot || undefined);
          }
          return typeof parsed?.from === "string" ? parsed.from : null;
        } catch (mergeError) {
          if (import.meta.env.DEV) {
            console.warn("[store-login] pending add merge failed", mergeError);
          }
          return null;
        }
      };
      if (import.meta.env.DEV) {
        console.log("[store-login] login ok", {
          url: "/api/auth/login",
          status: response?.status,
        });
        console.log("[store-login] document.cookie", document.cookie);
        fetch("/api/auth/me", { credentials: "include" })
          .then((res) =>
            console.log("[store-login] me status", res.status)
          )
          .catch((err) =>
            console.log("[store-login] me status error", err)
          );
      }
      await mergeGuestCart();
      const pendingFrom = await mergePendingAdd();
      await refreshSession({}, "account");
      await refreshCart(false);
      const authenticatedRole = normalizeRole(
        response?.data?.data?.user?.role || response?.data?.user?.role
      );
      if (ADMIN_WORKSPACE_ROLES.has(authenticatedRole)) {
        navigate("/admin", { replace: true });
        return;
      }
      // Redirect back to intended page if present; avoid looping to login.
      const fromState = location.state?.from;
      const resolvedFrom =
        typeof fromState === "string"
          ? fromState
          : fromState && fromState.pathname
            ? `${fromState.pathname || ""}${fromState.search || ""}${fromState.hash || ""}`
            : null;
      let target =
        pendingFrom && pendingFrom !== "/auth/login"
          ? normalizePostLoginTarget(pendingFrom)
          : resolvedFrom && resolvedFrom !== "/auth/login"
            ? normalizePostLoginTarget(resolvedFrom)
            : ACCOUNT_DASHBOARD_PATH;

      const postLoginState =
        location.state?.postLoginState &&
        typeof location.state.postLoginState === "object"
          ? location.state.postLoginState
          : undefined;
      navigate(target, { replace: true, state: postLoginState });
    } catch (err) {
      if (err?.response?.status === 403 && err?.response?.data?.code === "VERIFICATION_REQUIRED") {
        const pendingRegistration = err?.response?.data?.data?.pending || null;
        navigate("/auth/register", {
          replace: true,
          state: {
            pendingRegistration,
            pendingNotice:
              err?.response?.data?.message || "Verify your email before signing in.",
          },
        });
        return;
      }
      const retryAfterSeconds = getRetryAfterSeconds(err);
      if (retryAfterSeconds > 0) {
        setCooldownSeconds(retryAfterSeconds);
      }
      setAuthError({
        status: err?.response?.status,
        code: err?.response?.data?.code,
        message: err?.response?.data?.message || err?.message || "",
        retryAfterSeconds,
      });
      window.setTimeout(() => {
        if (errorRef.current) {
          errorRef.current.scrollIntoView?.({ behavior: "smooth", block: "center" });
          errorRef.current.focus?.();
        }
      }, 60);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAction = (actionType) => {
    if (actionType === "forgot_password") {
      navigate("/auth/forgot-password", { state: { email } });
    } else if (actionType === "admin_login") {
      navigate("/admin/login");
    } else if (actionType === "contact_support") {
      navigate("/contact-us");
    }
  };

  const errorInfo = authError
    ? resolveLoginErrorPresentation(authError, isIndo, cooldownSeconds)
    : null;

  const buttonBaseLabel = isIndo ? "Masuk" : "Sign in";
  const viewModel = createStoreLogin2026ViewModel({
    form: {
      email,
      password,
      remember,
      showPassword,
    },
    status: {
      errorInfo,
      errorMessage: errorInfo?.message || "",
      isInvalidCredentials: Boolean(errorInfo?.isInvalidCredentials),
      noticeMessage,
      successMessage,
      helperMessage: "",
      cooldownSeconds,
      submitLabel: buildCooldownButtonLabel(cooldownSeconds, buttonBaseLabel),
    },
    submitting: isSubmitting,
    redirectState: location.state,
    isIndo,
  });

  return (
    <StoreLogin2026View
      viewModel={viewModel}
      isIndo={isIndo}
      branding={branding}
      activeSession={!isAuthLoading && isAccountSession && user ? user : null}
      switchingAccount={isSwitchingAccount}
      fieldRefs={{ emailRef, passwordRef }}
      messageRefs={{ statusRef, errorRef }}
      onSubmit={handleSubmit}
      onEmailChange={handleEmailChange}
      onPasswordChange={handlePasswordChange}
      onRememberChange={handleRememberChange}
      onTogglePassword={() => setShowPassword((value) => !value)}
      onForgotPassword={() => navigate("/auth/forgot-password", { state: { email } })}
      onCreateAccount={() => navigate("/auth/register")}
      onContinueSession={() => navigate(resolveContinueTarget(), { replace: true })}
      onSwitchAccount={handleSwitchAccount}
      onOpenSellerLogin={() => navigate("/seller/login")}
      onAction={handleAction}
    />
  );
}
