import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Boxes,
  Check,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  CircleDot,
  Info,
  Plus,
  SlidersHorizontal,
  Sparkles,
  X,
} from "lucide-react";

const toText = (value) => String(value ?? "").trim();

export function buildAdminAttributePayload(form) {
  const trimmedName = toText(form.name);
  return {
    name: trimmedName,
    displayName: toText(form.displayName) || trimmedName,
    type: toText(form.optionType).toLowerCase() || "dropdown",
    published: Boolean(form.published),
    values: Array.isArray(form.variants)
      ? Array.from(new Set(form.variants.map((entry) => toText(entry)).filter(Boolean)))
      : [],
  };
}

export function createAdminAttributeFormState(attribute) {
  const nextName = toText(attribute?.name);
  return {
    name: nextName,
    displayName: toText(attribute?.displayName ?? attribute?.display_name) || nextName,
    optionType: toText(attribute?.type).toLowerCase() || "dropdown",
    published: attribute?.published ?? true,
    variants: Array.isArray(attribute?.values)
      ? Array.from(new Set(attribute.values.map((entry) => toText(entry)).filter(Boolean)))
      : [],
  };
}

export function AttributeFormPanel({
  mode = "create",
  attribute,
  onSubmit,
  onCancel,
  isSubmitting = false,
  submitError = "",
  formId = "attribute-form",
  resetSignal,
  bodyClassName = "",
  footerClassName = "",
}) {
  const { t, i18n } = useTranslation("admin");
  const isId =
    String(i18n.language || "").toLowerCase().startsWith("id") ||
    (typeof window !== "undefined" &&
      String(window.localStorage.getItem("adminLanguage") || "").toLowerCase().includes("id"));
  const isEdit = mode === "edit";

  const [form, setForm] = useState(() => createAdminAttributeFormState(attribute));
  const [valueDraft, setValueDraft] = useState("");
  const [isSynced, setIsSynced] = useState(true);
  const [validationError, setValidationError] = useState("");

  useEffect(() => {
    const initial = createAdminAttributeFormState(attribute);
    setForm(initial);
    setValueDraft("");
    setValidationError("");
    setIsSynced(!attribute || initial.name === initial.displayName);
  }, [attribute, resetSignal]);

  const updateForm = (patch) => setForm((prev) => ({ ...prev, ...patch }));

  const handleNameChange = (event) => {
    const nextName = event.target.value;
    if (isSynced) {
      updateForm({ name: nextName, displayName: nextName });
    } else {
      updateForm({ name: nextName });
    }
  };

  const handleDisplayNameChange = (event) => {
    const nextDisplayName = event.target.value;
    setIsSynced(nextDisplayName === form.name);
    updateForm({ displayName: nextDisplayName });
  };

  const syncWithAttributeName = () => {
    setIsSynced(true);
    updateForm({ displayName: form.name });
  };

  const addValue = () => {
    const nextValue = toText(valueDraft);
    if (!nextValue) return;
    const exists = form.variants.some((v) => v.toLowerCase() === nextValue.toLowerCase());
    if (!exists) {
      updateForm({ variants: [...form.variants, nextValue] });
    }
    setValueDraft("");
  };

  const presets = useMemo(
    () => [
      {
        label: isId ? "Ukuran (S - XXL)" : "Sizes (S - XXL)",
        items: ["S", "M", "L", "XL", "XXL"],
      },
      {
        label: isId ? "Sepatu (38 - 43)" : "Shoes (38 - 43)",
        items: ["38", "39", "40", "41", "42", "43"],
      },
      {
        label: isId ? "Warna Dasar" : "Basic Colors",
        items: isId ? ["Hitam", "Putih", "Abu-abu", "Navy"] : ["Black", "White", "Gray", "Navy"],
      },
    ],
    [isId]
  );

  const applyPreset = (presetItems) => {
    const existingSet = new Set(form.variants.map((v) => v.toLowerCase().trim()));
    const toAdd = presetItems.filter((val) => !existingSet.has(val.toLowerCase().trim()));
    if (toAdd.length > 0) {
      updateForm({ variants: [...form.variants, ...toAdd] });
    }
  };

  const optionCards = useMemo(
    () => [
      {
        value: "dropdown",
        title: "Dropdown",
        desc: isId ? "Menu ringkas tarik-turun" : "Compact select menu",
        Icon: ChevronDown,
      },
      {
        value: "radio",
        title: "Radio Button",
        desc: isId ? "Pilihan tunggal terlihat" : "Single choice visible",
        Icon: CircleDot,
      },
      {
        value: "checkbox",
        title: isId ? "Kotak Centang" : "Checkbox",
        desc: isId ? "Pilihan multi-opsi" : "Multi-option choice",
        Icon: CheckSquare,
      },
    ],
    [isId]
  );

  const handleSubmit = (event) => {
    event.preventDefault();
    if (isSubmitting) return;

    const trimmedName = toText(form.name);
    if (trimmedName.length < 2) {
      setValidationError(
        isId
          ? "Nama atribut minimal terdiri dari 2 karakter."
          : t("attributes.Attribute title is required.", "Attribute name must be at least 2 characters.")
      );
      return;
    }

    let mergedVariants = [...form.variants];
    const pendingDraft = toText(valueDraft);
    if (pendingDraft) {
      const exists = mergedVariants.some((v) => v.toLowerCase() === pendingDraft.toLowerCase());
      if (!exists) mergedVariants.push(pendingDraft);
      setValueDraft("");
    }

    if (mergedVariants.length === 0) {
      setValidationError(
        isId
          ? "Tambahkan minimal satu nilai varian sebelum menyimpan."
          : "Add at least one variant value before saving."
      );
      return;
    }

    setValidationError("");
    onSubmit?.(buildAdminAttributePayload({ ...form, variants: mergedVariants }));
  };

  const finalError = validationError || submitError;
  const actionLabel = isEdit
    ? isId
      ? "Perbarui Atribut"
      : t("attributes.Save Changes", "Update Attribute")
    : isId
      ? "Buat Atribut"
      : t("attributes.Create Attribute", "Create Attribute");

  return (
    <div className="aaf26-form-card">
      <form id={formId} onSubmit={handleSubmit} className={`p-5 sm:p-6 ${bodyClassName}`.trim()}>
        {finalError ? (
          <div className="mb-5 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-500/40 dark:bg-rose-950/50 dark:text-rose-200">
            {finalError}
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          {/* Left Main Column: Identity & Option Display Type */}
          <div className="space-y-5 lg:col-span-2">
            <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm dark:border-slate-800 dark:bg-[#0d172c]">
              <div className="mb-4 flex items-center gap-3 border-b border-slate-100 pb-3 dark:border-slate-800">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#034c85]/10 text-[#034c85] dark:bg-sky-500/15 dark:text-sky-400">
                  <SlidersHorizontal className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {isId ? "Detail Atribut" : t("attributes.Attribute Details", "Attribute Details")}
                  </h3>
                </div>
              </div>

              <div className="space-y-4">
                {/* Internal Name */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="admin-attribute-name"
                    className="flex items-center justify-between text-sm font-semibold text-slate-800 dark:text-slate-100"
                  >
                    <span>
                      {isId ? "Nama Atribut (Internal)" : "Attribute Name (Internal)"}{" "}
                      <span className="text-[#fe6f05]">*</span>
                    </span>
                    <span
                      className="text-slate-400"
                      title={
                        isId
                          ? "Identifikasi internal untuk pengelolaan katalog"
                          : "Internal identifier for catalog management"
                      }
                    >
                      <Info size={14} />
                    </span>
                  </label>
                  <input
                    id="admin-attribute-name"
                    name="name"
                    type="text"
                    value={form.name}
                    onChange={handleNameChange}
                    disabled={isSubmitting}
                    placeholder={isId ? "cth. Ukuran Pakaian, Warna" : "e.g. Clothing Size, Color"}
                    className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-[#fe6f05] focus:ring-2 focus:ring-[#fe6f05]/20 dark:border-slate-700/80 dark:bg-[#0b1326] dark:text-slate-100 dark:placeholder:text-slate-500 disabled:opacity-60"
                    required
                  />
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {isId
                      ? "Nama identifikasi internal untuk pengelolaan inventaris katalog."
                      : "Internal identifier for your inventory catalog management."}
                  </p>
                </div>

                {/* Storefront Display Name */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="admin-attribute-display"
                      className="text-sm font-semibold text-slate-800 dark:text-slate-100"
                    >
                      {isId ? "Nama Tampilan di Halaman Produk" : "Storefront Display Name"}{" "}
                      <span className="text-[#fe6f05]">*</span>
                    </label>
                    {!isSynced && form.name ? (
                      <button
                        type="button"
                        onClick={syncWithAttributeName}
                        disabled={isSubmitting}
                        className="text-xs font-semibold text-[#fe6f05] hover:underline"
                      >
                        {isId ? "Samakan dengan nama atribut" : "Sync with attribute name"}
                      </button>
                    ) : null}
                  </div>
                  <input
                    id="admin-attribute-display"
                    name="displayName"
                    type="text"
                    value={form.displayName}
                    onChange={handleDisplayNameChange}
                    disabled={isSubmitting}
                    placeholder={isId ? "cth. Ukuran, Warna" : "e.g. Size, Color"}
                    className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-[#fe6f05] focus:ring-2 focus:ring-[#fe6f05]/20 dark:border-slate-700/80 dark:bg-[#0b1326] dark:text-slate-100 dark:placeholder:text-slate-500 disabled:opacity-60"
                  />
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {isId
                      ? "Label yang muncul di hadapan pembeli saat memilih opsi pada halaman produk."
                      : "Label shown to buyers when selecting options on the product page."}
                  </p>
                </div>

                {/* Option Display Type — 3 Interactive Cards */}
                <div className="space-y-2 pt-1">
                  <span className="block text-sm font-semibold text-slate-800 dark:text-slate-100">
                    {isId ? "Tipe Tampilan Opsi" : "Option Display Type"}{" "}
                    <span className="text-[#fe6f05]">*</span>
                  </span>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                    {optionCards.map(({ value, title, desc, Icon }) => {
                      const active = form.optionType === value;
                      return (
                        <button
                          key={value}
                          type="button"
                          disabled={isSubmitting}
                          onClick={() => updateForm({ optionType: value })}
                          className={`relative flex flex-col items-center rounded-xl border p-3.5 text-center transition ${
                            active
                              ? "border-[#fe6f05] bg-[#fe6f05]/10 text-slate-900 shadow-sm dark:text-white"
                              : "border-slate-200 bg-slate-50/70 text-slate-700 hover:border-slate-300 dark:border-slate-700/80 dark:bg-[#0b1326] dark:text-slate-200 dark:hover:border-slate-600"
                          }`}
                        >
                          {active ? (
                            <span className="absolute right-2.5 top-2.5 text-[#fe6f05]" aria-hidden="true">
                              <Check size={14} />
                            </span>
                          ) : null}
                          <span
                            className={`mb-2 inline-flex h-9 w-9 items-center justify-center rounded-lg ${
                              active
                                ? "bg-[#fe6f05] text-white"
                                : "bg-slate-200/80 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                            }`}
                          >
                            <Icon size={17} />
                          </span>
                          <strong className="text-xs font-bold leading-tight">{title}</strong>
                          <span className="mt-1 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                            {desc}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </section>
          </div>

          {/* Right Side Column: Publication Status & Variant Values */}
          <div className="space-y-5">
            {/* Publication Status */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-[#0d172c]">
              <div className="mb-3 flex items-center gap-2.5 border-b border-slate-100 pb-3 dark:border-slate-800">
                <CheckCircle2 className="h-4 w-4 text-[#034c85] dark:text-sky-400" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {isId ? "Status Publikasi" : t("attributes.Status", "Publication Status")}
                </h3>
              </div>
              <p className="mb-3 text-xs text-slate-500 dark:text-slate-400">
                {isId
                  ? "Atribut yang dipublikasikan langsung tersedia di editor produk Admin & Seller."
                  : "Published attributes are immediately available in Admin & Seller product editors."}
              </p>
              <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-slate-700 dark:bg-[#0b1326]">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => updateForm({ published: false })}
                  className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${
                    !form.published
                      ? "bg-slate-800 text-white dark:bg-slate-600"
                      : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
                  }`}
                >
                  {isId ? "Draf" : "Draft"}
                </button>
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => updateForm({ published: true })}
                  className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${
                    form.published
                      ? "bg-[#034c85] text-white"
                      : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
                  }`}
                >
                  {isId ? "Dipublikasikan" : "Published"}
                </button>
              </div>
            </section>

            {/* Variant Values */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-[#0d172c]">
              <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
                <div className="flex items-center gap-2.5">
                  <Boxes className="h-4 w-4 text-[#034c85] dark:text-sky-400" />
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {isId ? "Nilai Varian" : t("attributes.Values", "Variant Values")}{" "}
                    <span className="text-[#fe6f05]">*</span>
                  </h3>
                </div>
                {form.variants.length > 0 ? (
                  <span className="rounded-full bg-[#034c85]/15 px-2 py-0.5 text-[11px] font-semibold text-[#034c85] dark:bg-sky-500/20 dark:text-sky-300">
                    {form.variants.length}
                  </span>
                ) : null}
              </div>

              <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-700/80 dark:bg-[#0b1326]">
                {form.variants.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {form.variants.map((val) => (
                      <span
                        key={val}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#034c85]/25 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800 shadow-sm dark:border-sky-500/30 dark:bg-[#132241] dark:text-slate-100"
                      >
                        <span>{val}</span>
                        <button
                          type="button"
                          disabled={isSubmitting}
                          onClick={() =>
                            updateForm({ variants: form.variants.filter((item) => item !== val) })
                          }
                          aria-label={`${isId ? "Hapus" : "Remove"} ${val}`}
                          className="text-slate-400 transition hover:text-rose-500"
                        >
                          <X size={12} />
                        </button>
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs italic text-slate-500 dark:text-slate-400">
                    {isId
                      ? "Belum ada nilai. Ketik di bawah atau pilih rekomendasi."
                      : "No values added yet. Type below or pick a preset."}
                  </p>
                )}

                <div className="flex items-center gap-2">
                  <input
                    id="admin-attribute-value-input"
                    type="text"
                    value={valueDraft}
                    onChange={(event) => setValueDraft(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.preventDefault();
                        addValue();
                      }
                    }}
                    disabled={isSubmitting}
                    placeholder={isId ? "Ketik nilai lalu Enter..." : "Type value & Enter..."}
                    className="h-9 min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 placeholder:text-slate-400 outline-none focus:border-[#fe6f05] dark:border-slate-700 dark:bg-[#101c36] dark:text-slate-100 dark:placeholder:text-slate-500"
                  />
                  <button
                    type="button"
                    onClick={addValue}
                    disabled={!toText(valueDraft) || isSubmitting}
                    className="inline-flex h-9 shrink-0 items-center gap-1 rounded-lg bg-[#fe6f05] px-3 text-xs font-bold text-white shadow-sm transition hover:bg-[#e35f00] disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <Plus size={13} />
                    <span>{isId ? "Tambah" : "Add"}</span>
                  </button>
                </div>
              </div>

              <div className="mt-3 space-y-1.5">
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  <Sparkles size={11} className="text-[#fe6f05]" />
                  {isId ? "Rekomendasi Cepat:" : "Quick Suggestions:"}
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {presets.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => applyPreset(preset.items)}
                      title={preset.items.join(", ")}
                      className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 transition hover:border-[#fe6f05]/60 hover:text-[#fe6f05] dark:border-slate-700/80 dark:bg-[#101c36] dark:text-slate-300 dark:hover:border-[#fe6f05]/60 dark:hover:text-[#fe6f05]"
                    >
                      + {preset.label}
                    </button>
                  ))}
                </div>
              </div>
            </section>
          </div>
        </div>
      </form>

      <div className={footerClassName || "aaf26-footer"}>
        <div className="flex justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={isSubmitting}
            className="inline-flex h-11 min-h-[44px] items-center justify-center rounded-xl border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-[#13203b] dark:text-slate-200 dark:hover:bg-[#1a2b4d]"
          >
            {isId ? "Batal" : t("attributes.Cancel", "Cancel")}
          </button>
          <button
            type="submit"
            form={formId}
            disabled={isSubmitting || toText(form.name).length < 2}
            className="inline-flex h-11 min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#fe6f05] px-6 text-sm font-bold text-white shadow-md shadow-[#fe6f05]/25 transition hover:bg-[#e35f00] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isSubmitting
              ? isId
                ? "Menyimpan..."
                : t("attributes.Saving...", "Saving...")
              : actionLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function AttributeModal({
  open,
  mode = "create",
  attribute,
  onClose,
  onSubmit,
  isSubmitting = false,
  submitError = "",
}) {
  const { i18n } = useTranslation("admin");
  const isId =
    String(i18n.language || "").toLowerCase().startsWith("id") ||
    (typeof window !== "undefined" &&
      String(window.localStorage.getItem("adminLanguage") || "").toLowerCase().includes("id"));

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px]">
      <div className="max-h-[90vh] w-full max-w-[920px] overflow-y-auto rounded-2xl shadow-2xl">
        <AttributeFormPanel
          mode={mode}
          attribute={attribute}
          onSubmit={onSubmit}
          onCancel={onClose}
          isSubmitting={isSubmitting}
          submitError={submitError}
          formId="attribute-modal-form"
          resetSignal={open}
        />
      </div>
    </div>
  );
}
