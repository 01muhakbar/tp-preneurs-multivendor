import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, Loader2, Sparkles, Ticket, X } from "lucide-react";
import toast from "react-hot-toast";
import { fetchStoreCoupons, quoteStoreCoupon } from "../../../api/storeCoupons.ts";

export default function StoreCartVoucherModal({
  isOpen,
  onClose,
  store,
  storeSubtotal = 0,
  appliedCoupon = null,
  onApplyCoupon,
  onRemoveCoupon,
  isIndo = true,
  formatMoney = (val) => `Rp ${Number(val || 0).toLocaleString("id-ID")}`,
}) {
  const [inputCode, setInputCode] = useState("");
  const [isValidating, setIsValidating] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const storeId = store?.storeId || null;
  const storeSlug = store?.storeSlug || null;

  // Fetch active store coupons strictly for this store
  const { data: couponResponse, isLoading: isCouponsLoading } = useQuery({
    queryKey: ["store-coupons", storeId, storeSlug, "STORE"],
    queryFn: () =>
      fetchStoreCoupons({
        storeId: storeId || undefined,
        storeSlug: storeSlug || undefined,
        scopeType: "STORE",
      }),
    enabled: isOpen && Boolean(storeId || storeSlug),
    staleTime: 30_000,
  });

  const availableCoupons = Array.isArray(couponResponse?.data)
    ? couponResponse.data.filter((c) => {
        if (!c || !c.code || c.published === false) return false;
        // MUST be a store voucher for THIS specific store, NOT a platform voucher
        if (c.scopeType === "PLATFORM" || (!c.storeId && !c.store)) return false;
        if (c.storeId && storeId && Number(c.storeId) !== Number(storeId)) return false;
        if (c.store?.slug && storeSlug && c.store.slug !== storeSlug) return false;
        const now = new Date();
        if (c.startsAt && new Date(c.startsAt) > now) return false;
        if (c.expiresAt && new Date(c.expiresAt) < now) return false;
        return true;
      })
    : [];

  if (!isOpen || !store) return null;

  const handleApply = async (codeToApply) => {
    const code = String(codeToApply || inputCode).trim().toUpperCase();
    if (!code) {
      setErrorMessage(isIndo ? "Masukkan kode voucher terlebih dahulu." : "Please enter a voucher code.");
      return;
    }

    setIsValidating(true);
    setErrorMessage("");

    try {
      const result = await quoteStoreCoupon({
        code,
        subtotal: storeSubtotal,
        shipping: 0,
        storeId: storeId || undefined,
        storeSlug: storeSlug || undefined,
      });

      if (!result.valid) {
        let msg = result.message;
        if (!msg) {
          if (result.reason === "minSpend") {
            msg = isIndo
              ? `Belanja minimum ${formatMoney(result.minSpend || 0)} belum terpenuhi.`
              : `Minimum spend of ${formatMoney(result.minSpend || 0)} required.`;
          } else if (result.reason === "not_started") {
            const startFormatted = result.startsAt ? formatDate(result.startsAt) : "";
            msg = isIndo
              ? `Kupon ${code} belum mulai berlaku${startFormatted ? ` (baru aktif pada ${startFormatted})` : ""}.`
              : `Coupon ${code} has not started yet${startFormatted ? ` (starts on ${startFormatted})` : ""}.`;
          } else if (result.reason === "expired") {
            msg = isIndo
              ? `Kupon ${code} sudah kedaluwarsa.`
              : `Coupon ${code} has expired.`;
          } else {
            msg = isIndo
              ? "Kode voucher tidak valid atau tidak ditemukan."
              : "Voucher code is invalid or not found.";
          }
        }
        setErrorMessage(msg);
        return;
      }

      // Check if validated coupon is a platform coupon or belongs to another store
      if (result.scopeType === "PLATFORM" || (!result.storeId && result.scopeType !== "STORE")) {
        setErrorMessage(
          isIndo
            ? "Kode ini adalah Voucher Diskon Platform. Silakan masukkan pada menu 'Voucher Diskon Platform' di bagian bawah keranjang."
            : "This is a Platform Discount Voucher. Please enter it in the 'Platform Discount Voucher' bar at the bottom of the cart."
        );
        return;
      }

      if (storeId && result.storeId && Number(result.storeId) !== Number(storeId)) {
        setErrorMessage(
          isIndo
            ? "Voucher ini hanya berlaku untuk toko lain."
            : "This voucher is only valid for another store."
        );
        return;
      }

      const discountAmount = Math.max(0, Number(result.discount || 0));
      onApplyCoupon?.({
        code: result.code || code,
        discountAmount,
        discountType: result.discountType || "percent",
        discountValue: result.discountValue || 0,
        minSpend: result.minSpend || 0,
        maxDiscount: result.maxDiscount || 0,
        scopeType: "STORE",
        storeId: result.storeId || storeId,
        storeSlug: storeSlug || undefined,
      });

      toast.success(
        isIndo
          ? `Voucher ${code} berhasil dipasang! Hemat ${formatMoney(discountAmount)}.`
          : `Voucher ${code} applied! Saved ${formatMoney(discountAmount)}.`
      );
      setInputCode("");
      onClose();
    } catch (err) {
      setErrorMessage(
        err?.response?.data?.message ||
          (isIndo ? "Gagal memvalidasi voucher toko." : "Failed to validate store voucher.")
      );
    } finally {
      setIsValidating(false);
    }
  };

  const handleRemove = () => {
    onRemoveCoupon?.();
    toast(isIndo ? "Voucher toko dilepas." : "Store voucher removed.");
    onClose();
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return isIndo ? "Tanpa batas waktu" : "No expiry";
    const d = new Date(dateStr);
    if (Number.isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString(isIndo ? "id-ID" : "en-US", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  return (
    <div className="store-cart-voucher-modal-overlay" onClick={onClose}>
      <div
        className="store-cart-voucher-modal-container"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        {/* Modal Header */}
        <div className="store-cart-voucher-modal-header">
          <div className="store-cart-voucher-modal-title-wrap">
            <Ticket className="store-cart-voucher-header-icon" size={20} />
            <h3 className="store-cart-voucher-modal-title">
              {isIndo ? `Voucher Toko: ${store.storeName}` : `Store Voucher: ${store.storeName}`}
            </h3>
          </div>
          <button
            type="button"
            className="store-cart-voucher-modal-close"
            onClick={onClose}
            aria-label="Close"
          >
            <X size={20} />
          </button>
        </div>

        {/* Modal Body */}
        <div className="store-cart-voucher-modal-body">
          {/* Manual Input Form */}
          <div className="store-cart-voucher-input-box">
            <label className="store-cart-voucher-input-label">
              {isIndo ? "Punya kode voucher khusus?" : "Have a specific voucher code?"}
            </label>
            <div className="store-cart-voucher-input-row">
              <input
                type="text"
                className="store-cart-voucher-input"
                placeholder={isIndo ? "Masukkan kode voucher" : "Enter voucher code"}
                value={inputCode}
                onChange={(e) => {
                  setInputCode(e.target.value.toUpperCase());
                  setErrorMessage("");
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleApply();
                  }
                }}
              />
              <button
                type="button"
                className="store-cart-voucher-apply-btn"
                disabled={!inputCode.trim() || isValidating}
                onClick={() => handleApply()}
              >
                {isValidating ? (
                  <Loader2 className="store-cart-spin" size={16} />
                ) : isIndo ? (
                  "Pakai"
                ) : (
                  "Apply"
                )}
              </button>
            </div>
            {errorMessage && (
              <div className="store-cart-voucher-error-msg">{errorMessage}</div>
            )}
          </div>

          {/* Currently Applied Banner */}
          {appliedCoupon && (
            <div className="store-cart-voucher-current-banner">
              <div className="store-cart-voucher-current-info">
                <span className="store-cart-voucher-current-tag">
                  {appliedCoupon.code}
                </span>
                <span className="store-cart-voucher-current-text">
                  {(() => {
                    const discountType = String(appliedCoupon.discountType || "").toLowerCase();
                    const val = Number(appliedCoupon.discountValue ?? appliedCoupon.amount ?? 0);
                    let saving = Number(appliedCoupon.discountAmount || 0);
                    if (discountType === "percent" || discountType === "percentage") {
                      saving = Math.round((storeSubtotal * val) / 100);
                      const maxDiscount = Number(appliedCoupon.maxDiscount);
                      if (Number.isFinite(maxDiscount) && maxDiscount > 0) {
                        saving = Math.min(saving, maxDiscount);
                      }
                    } else if (val > 0) {
                      saving = val;
                    }
                    saving = Math.min(storeSubtotal, Math.max(0, saving));
                    return isIndo
                      ? `Hemat ${formatMoney(saving)}`
                      : `Save ${formatMoney(saving)}`;
                  })()}
                </span>
              </div>
              <button
                type="button"
                className="store-cart-voucher-remove-link"
                onClick={handleRemove}
              >
                {isIndo ? "Hapus" : "Remove"}
              </button>
            </div>
          )}

          {/* Available Coupons List */}
          <div className="store-cart-voucher-list-header">
            <h4>{isIndo ? "Voucher Toko Tersedia" : "Available Store Vouchers"}</h4>
            <span className="store-cart-voucher-subtotal-hint">
              {isIndo
                ? `Subtotal Toko: ${formatMoney(storeSubtotal)}`
                : `Store Subtotal: ${formatMoney(storeSubtotal)}`}
            </span>
          </div>

          <div className="store-cart-voucher-list">
            {isCouponsLoading ? (
              <div className="store-cart-voucher-loading">
                <Loader2 className="store-cart-spin" size={24} />
                <span>{isIndo ? "Memuat voucher toko..." : "Loading store vouchers..."}</span>
              </div>
            ) : availableCoupons.length === 0 ? (
              <div className="store-cart-voucher-empty">
                <Ticket className="store-cart-voucher-empty-icon" size={32} />
                <p>
                  {isIndo
                    ? "Belum ada voucher aktif dari toko ini."
                    : "No active vouchers available from this store."}
                </p>
              </div>
            ) : (
              availableCoupons.map((coupon) => {
                const isSelected = appliedCoupon?.code === coupon.code;
                const minSpend = Number(coupon.minSpend || 0);
                const isEligible = storeSubtotal >= minSpend;
                const diff = minSpend - storeSubtotal;

                return (
                  <div
                    key={coupon.id || coupon.code}
                    className={`store-cart-voucher-card ${
                      isSelected ? "is-selected" : ""
                    } ${!isEligible ? "is-disabled" : ""}`}
                  >
                    <div className="store-cart-voucher-card-left">
                      <div className="store-cart-voucher-badge-icon">
                        <Sparkles size={16} />
                      </div>
                      <div className="store-cart-voucher-card-text">
                        <div className="store-cart-voucher-card-code">
                          {coupon.code}
                        </div>
                        <div className="store-cart-voucher-card-discount">
                          {coupon.discountType === "percent"
                            ? isIndo
                              ? `Diskon ${coupon.amount}%`
                              : `${coupon.amount}% Off`
                            : isIndo
                              ? `Potongan ${formatMoney(coupon.amount)}`
                              : `Discount ${formatMoney(coupon.amount)}`}
                        </div>
                        <div className="store-cart-voucher-card-meta">
                          {minSpend > 0 ? (
                            <span>
                              {isIndo
                                ? `Min. blj ${formatMoney(minSpend)}`
                                : `Min. spend ${formatMoney(minSpend)}`}
                            </span>
                          ) : (
                            <span>{isIndo ? "Tanpa min. belanja" : "No min. spend"}</span>
                          )}
                          <span className="store-cart-voucher-dot">•</span>
                          <span>
                            {isIndo ? "s/d " : "Exp: "}
                            {formatDate(coupon.expiresAt)}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="store-cart-voucher-card-right">
                      {isSelected ? (
                        <button
                          type="button"
                          className="store-cart-voucher-btn is-applied"
                          disabled
                        >
                          <Check size={14} />
                          {isIndo ? "Dipakai" : "Used"}
                        </button>
                      ) : isEligible ? (
                        <button
                          type="button"
                          className="store-cart-voucher-btn is-claim"
                          disabled={isValidating}
                          onClick={() => handleApply(coupon.code)}
                        >
                          {isIndo ? "Gunakan" : "Use"}
                        </button>
                      ) : (
                        <div className="store-cart-voucher-locked">
                          <span>
                            {isIndo
                              ? `+${formatMoney(diff)} lagi`
                              : `+${formatMoney(diff)} more`}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Modal Footer */}
        <div className="store-cart-voucher-modal-footer">
          <button
            type="button"
            className="store-cart-voucher-modal-done-btn"
            onClick={onClose}
          >
            {isIndo ? "Selesai" : "Close"}
          </button>
        </div>
      </div>
    </div>
  );
}

