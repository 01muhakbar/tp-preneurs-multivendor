import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ArrowLeft,
  Box,
  Briefcase,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  Download,
  Eye,
  FileText,
  Globe,
  GripVertical,
  HardDrive,
  Info,
  MapPin,
  Maximize2,
  MessageSquare,
  Monitor,
  Package,
  Plus,
  Send,
  Smartphone,
  Sparkles,
  Tag,
  UploadCloud,
  X,
  ZoomIn,
} from "lucide-react";
import {
  PRODUCT_FORM_2026_STEPS,
  buildProductForm2026Review,
  getProductForm2026Checklist,
  getSellerProductForm2026Checklist,
} from "./adminProductForm2026Adapter.js";
import ProductDescriptionEditor from "./ProductDescriptionEditor.jsx";
import { resolveAssetUrl } from "../../../lib/assetUrl.js";
import "./admin-product-form-2026.css";

function RequiredMark() {
  return <span className="apf26-required"> *</span>;
}

function TextField({
  label,
  required = false,
  helper,
  as = "input",
  action,
  children,
  id,
  name,
  ...props
}) {
  const Input = as;
  const inputId = id || props.id || (name ? `field-${name}` : undefined);
  return (
    <div className="apf26-field">
      {action ? (
        <div className="apf26-field-header">
          <label htmlFor={inputId}>
            {label}
            {required ? <RequiredMark /> : null}
          </label>
          {action}
        </div>
      ) : (
        <label htmlFor={inputId}>
          {label}
          {required ? <RequiredMark /> : null}
        </label>
      )}
      {children || (
        <Input
          id={inputId}
          name={name}
          className={as === "textarea" ? "apf26-textarea" : "apf26-input"}
          aria-required={required ? "true" : undefined}
          {...props}
        />
      )}
      {helper ? <small>{helper}</small> : null}
    </div>
  );
}

function Stepper({ activeStep, maxVisitedStep, onStepClick, success = false }) {
  const { t } = useTranslation("admin");
  return (
    <nav className="apf26-stepper" aria-label={t("productForm.Product creation steps")}>
      <div className="apf26-stepper__track">
        {PRODUCT_FORM_2026_STEPS.map((step, index) => {
          const isComplete = success || step.id < activeStep;
          const isActive = !success && step.id === activeStep;
          const canOpen = step.id <= maxVisitedStep;
          const stepTitle = t("productForm." + step.label);

          return (
            <div key={step.id} className="apf26-stepper__item">
              <button
                type="button"
                className={`apf26-step ${isActive ? "is-active" : ""} ${isComplete ? "is-complete" : ""}`}
                disabled={!canOpen || success}
                onClick={() => onStepClick(step.id)}
                aria-current={isActive ? "step" : undefined}
                title={stepTitle}
              >
                <span className="apf26-step__badge">
                  {isComplete ? <Check size={16} strokeWidth={2.5} /> : step.id}
                </span>
                <span className="apf26-step__label">{stepTitle}</span>
              </button>
              {index < PRODUCT_FORM_2026_STEPS.length - 1 ? (
                <div
                  className={`apf26-stepper__connector ${step.id < activeStep ? "is-complete" : ""}`}
                  aria-hidden="true"
                />
              ) : null}
            </div>
          );
        })}
      </div>
    </nav>
  );
}

function Header({ isEdit, subtitle, onClose }) {
  const { t } = useTranslation("admin");
  return (
    <header className="apf26-header">
      <div>
        <h1>{isEdit ? t("productForm.Edit Product") : t("productForm.Add New Product")}</h1>
        <p>{subtitle || t("productForm.Create a new product and add it to your catalog.")}</p>
      </div>
      <button
        type="button"
        className="apf26-close"
        onClick={onClose}
        aria-label={isEdit ? t("productForm.Close edit product page") : t("productForm.Close add product page")}
      >
        <X size={22} />
      </button>
    </header>
  );
}

function FormState({ type, message, onRetry }) {
  const { t } = useTranslation("admin");
  return (
    <main className={`apf26-form-state is-${type}`} role={type === "error" ? "alert" : "status"}>
      <span className="apf26-form-state__icon">
        {type === "loading" ? <span className="apf26-loader" /> : <Package size={28} />}
      </span>
      <h2>{type === "loading" ? t("productForm.Loading product data") : t("productForm.Unable to load product")}</h2>
      <p>{message}</p>
      {type === "error" ? (
        <button type="button" className="apf26-button apf26-button--primary" onClick={onRetry}>
          {t("productForm.Try Again")}
        </button>
      ) : null}
    </main>
  );
}

function BasicStep({
  form,
  seo,
  stores,
  selectedStoreId,
  meta,
  allowGlobalStoreOption = true,
  storeOwnershipLocked = false,
  tagInput,
  seoKeywordInput,
  onFormChange,
  onNameChange,
  onGenerateSku,
  onMetaChange,
  onSeoChange,
  onTagInputChange,
  onTagKeyDown,
  onRemoveTag,
  onSeoKeywordInputChange,
  onSeoKeywordKeyDown,
  onRemoveSeoKeyword,
}) {
  const { t, i18n } = useTranslation("admin");
  const isIdBasic = String(i18n.language || "").toLowerCase().startsWith("id");
  const [activeBasicTab, setActiveBasicTab] = useState("basic");

  return (
    <section className="apf26-card">
      <div className="apf26-tabs">
        <button
          type="button"
          className={activeBasicTab === "basic" ? "is-active" : ""}
          onClick={() => setActiveBasicTab("basic")}
        >
          {t("productForm.Basic Info")}
        </button>
        <button
          type="button"
          className={activeBasicTab === "seo" ? "is-active" : ""}
          onClick={() => setActiveBasicTab("seo")}
        >
          {t("productForm.SEO")}
        </button>
      </div>
      <div className="apf26-grid">
        {activeBasicTab === "basic" ? (
          <>
            <TextField
              id="product-name"
              name="name"
              label={t("productForm.Product Name")}
              required
              placeholder={t("productForm.Enter product name")}
              value={form.name}
              onChange={(event) => onNameChange(event.target.value)}
            />
            <ProductDescriptionEditor
              value={form.description}
              onChange={(description) => onFormChange({ description })}
              label={t("productForm.Product Description") || "Deskripsi Produk"}
            />
            <div className="apf26-grid apf26-grid--3">
              <TextField
                id="product-store-id"
                name="storeId"
                label={t("productForm.Store Ownership")}
                required
                helper={
                  allowGlobalStoreOption && selectedStoreId === "global"
                    ? isIdBasic
                      ? "Perhatian: Pilih toko operasional aktif agar produk langsung muncul di etalase /shop."
                      : "Note: Select an active operational store so this product appears on /shop."
                    : undefined
                }
              >
                <select
                  id="product-store-id"
                  name="storeId"
                  className="apf26-select"
                  required
                  aria-required="true"
                  value={selectedStoreId}
                  disabled={storeOwnershipLocked}
                  onChange={(event) => onFormChange({ storeId: event.target.value })}
                >
                  {allowGlobalStoreOption ? (
                    <option value="global">{t("productForm.Global (Admin)")}</option>
                  ) : null}
                  {stores.map((store) => (
                    <option key={store.id} value={String(store.id)}>
                      {store.name}
                      {store.slug ? ` (${store.slug})` : ""}
                    </option>
                  ))}
                </select>
              </TextField>
              <TextField
                id="product-sku"
                name="sku"
                label={t("productForm.Product SKU")}
                required
                placeholder={t("productForm.Enter product SKU")}
                value={form.sku}
                onChange={(event) => onFormChange({ sku: event.target.value })}
                action={
                  onGenerateSku ? (
                    <button
                      type="button"
                      className="apf26-sku-action-btn"
                      onClick={onGenerateSku}
                      title={t("productForm.Auto-generate SKU")}
                    >
                      <Sparkles size={12} />
                      <span>{t("productForm.Auto-generate SKU")}</span>
                    </button>
                  ) : null
                }
              />
              <TextField
                id="product-barcode"
                name="barcode"
                label={t("productForm.Barcode (ISBN, EAN, UPC)")}
                placeholder={t("productForm.Enter barcode (optional)")}
                value={form.barcode}
                onChange={(event) => onFormChange({ barcode: event.target.value })}
              />
            </div>
            <div className="apf26-grid apf26-grid--2">
              <TextField
                id="product-brand"
                name="brand"
                label={t("productForm.Brand")}
              >
                <input
                  id="product-brand"
                  name="brand"
                  className="apf26-input"
                  value={meta.brand}
                  placeholder={t("productForm.Brand (optional)")}
                  onChange={(event) => onMetaChange({ brand: event.target.value })}
                />
              </TextField>
              <TextField
                id="product-slug"
                name="slug"
                label={t("productForm.Product Slug")}
                placeholder="slug-url"
                value={form.slug}
                onChange={(event) => onFormChange({ slug: event.target.value })}
              />
            </div>
          </>
        ) : null}
        {activeBasicTab === "seo" ? (
          <>
            <div className="apf26-grid apf26-grid--2">
              <TextField
                id="product-seo-title"
                name="seoTitle"
                label={t("productForm.SEO Title")}
                placeholder={t("productForm.Leave empty to use product name")}
                value={seo.metaTitle}
                onChange={(event) => onSeoChange({ metaTitle: event.target.value })}
              />
              <TextField
                id="product-seo-description"
                name="seoDescription"
                label={t("productForm.SEO Description")}
                as="textarea"
                placeholder={t("productForm.Search result description")}
                value={seo.metaDescription}
                onChange={(event) => onSeoChange({ metaDescription: event.target.value })}
              />
            </div>
            <TextField
              id="product-seo-keywords"
              name="seoKeywords"
              label={t("productForm.SEO Keywords")}
            >
              <input
                id="product-seo-keywords"
                name="seoKeywords"
                className="apf26-input"
                value={seoKeywordInput}
                onChange={(event) => onSeoKeywordInputChange(event.target.value)}
                onKeyDown={onSeoKeywordKeyDown}
                placeholder={t("productForm.Type keyword and press Enter")}
              />
              <div className="apf26-chip-row">
                {seo.keywords.map((keyword) => (
                  <span key={keyword} className="apf26-chip">
                    {keyword}
                    <button type="button" onClick={() => onRemoveSeoKeyword(keyword)} aria-label={`Remove ${keyword}`}>
                      <X size={13} />
                    </button>
                  </span>
                ))}
              </div>
            </TextField>
            <TextField
              id="product-tags"
              name="tags"
              label={t("productForm.Product Tags")}
            >
              <input
                id="product-tags"
                name="tags"
                className="apf26-input"
                value={tagInput}
                onChange={(event) => onTagInputChange(event.target.value)}
                onKeyDown={onTagKeyDown}
                placeholder={t("productForm.Add tags and press Enter")}
              />
              <div className="apf26-chip-row">
                {form.tags.map((tag) => (
                  <span key={tag} className="apf26-chip">
                    {tag}
                    <button type="button" onClick={() => onRemoveTag(tag)} aria-label={`Remove ${tag}`}>
                      <X size={13} />
                    </button>
                  </span>
                ))}
              </div>
            </TextField>
          </>
        ) : null}
      </div>
    </section>
  );
}

function MediaStep({
  form,
  meta,
  localImages,
  fileInputRef,
  onAddFiles,
  onRemoveImage,
  onSetCover,
  onReorderImages,
  onMediaDetailChange,
  onFormChange,
  tagInput,
  onTagInputChange,
  onTagKeyDown,
  onRemoveTag,
}) {
  const { t } = useTranslation("admin");
  const [draggedImageId, setDraggedImageId] = useState(null);
  const [dragOverImageId, setDragOverImageId] = useState(null);
  const [selectedImageId, setSelectedImageId] = useState(null);
  const [dimensionsMap, setDimensionsMap] = useState({});

  const coverImage = useMemo(
    () => localImages.find((image) => image.id === meta.coverImageId) || localImages[0] || null,
    [localImages, meta.coverImageId]
  );

  const activeImage = useMemo(() => {
    if (selectedImageId) {
      const match = localImages.find((img) => img.id === selectedImageId);
      if (match) return match;
    }
    return coverImage;
  }, [localImages, selectedImageId, coverImage]);

  const isCoverActive = Boolean(activeImage && coverImage && activeImage.id === coverImage.id);
  const selectedDetails = activeImage ? meta.mediaDetails[activeImage.id] || {} : {};
  const canReorderImages = typeof onReorderImages === "function" && localImages.length > 1;

  const handleRecordDimensions = (imageId, event) => {
    const img = event.currentTarget;
    const width = Number(img.naturalWidth || 0);
    const height = Number(img.naturalHeight || 0);
    if (width > 0 && height > 0) {
      setDimensionsMap((prev) => {
        if (prev[imageId]?.width === width && prev[imageId]?.height === height) return prev;
        return { ...prev, [imageId]: { width, height } };
      });
    }
  };

  const activeSpecs = useMemo(() => {
    if (!activeImage) return null;
    const dims =
      dimensionsMap[activeImage.id] ||
      (activeImage.width && activeImage.height
        ? { width: activeImage.width, height: activeImage.height }
        : null);
    if (!dims || !dims.width || !dims.height) return null;

    const { width, height } = dims;
    const ratio = width / height;
    const isSquare = Math.abs(ratio - 1) <= 0.06;
    const isPortrait = ratio < 0.94;
    const isLandscape = ratio > 1.06;

    let ratioLabel = "1:1 Square";
    if (isPortrait) {
      ratioLabel = `${(width / height).toFixed(2)}:1 Portrait`;
    } else if (isLandscape) {
      ratioLabel = `1:${(height / width).toFixed(2)} Landscape`;
    }

    let quality = "optimal";
    let qualityLabel = t("productForm.Status: Optimal for HD & Zoom");
    if (width < 800 || height < 800) {
      quality = "warning";
      qualityLabel = t("productForm.Status: Low resolution (Min. 800px recommended)");
    } else if (width < 1000 || height < 1000) {
      quality = "good";
      qualityLabel = t("productForm.Status: Good quality");
    }

    const fileSizeFormatted = activeImage.size
      ? activeImage.size > 1024 * 1024
        ? `${(activeImage.size / (1024 * 1024)).toFixed(1)} MB`
        : `${Math.round(activeImage.size / 1024)} KB`
      : null;

    return {
      width,
      height,
      ratio,
      isSquare,
      ratioLabel,
      quality,
      qualityLabel,
      fileSizeFormatted,
    };
  }, [activeImage, dimensionsMap, t]);

  const resetDragState = () => {
    setDraggedImageId(null);
    setDragOverImageId(null);
  };

  const handleImageDrop = (event, targetImageId) => {
    event.preventDefault();
    event.stopPropagation();
    const sourceImageId =
      draggedImageId || event.dataTransfer.getData("text/product-image-id");
    resetDragState();
    if (!canReorderImages || !sourceImageId || sourceImageId === targetImageId) return;
    onReorderImages(sourceImageId, targetImageId);
  };

  return (
    <div className="apf26-layout-2">
      <section className="apf26-card">
        <div className="apf26-section-title">
          <div>
            <p className="apf26-eyebrow">{t("productForm.Media")}</p>
            <h2>{t("productForm.Images")}</h2>
          </div>
          <span className="apf26-chip">{localImages.length} / 5 {t("productForm.image(s)")}</span>
        </div>

        {/* Concise Media Guidelines Banner */}
        <div className="apf26-media-banner">
          <Sparkles size={16} className="apf26-media-banner__icon" />
          <span>
            {t("productForm.JPG, PNG, WEBP (Maks. 5 MB) • Gambar pertama menjadi Sampul")}
          </span>
        </div>

        {/* Enhanced Uploader */}
        <div
          className="apf26-uploader"
          role="button"
          tabIndex={0}
          onClick={() => fileInputRef.current?.click()}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") fileInputRef.current?.click();
          }}
          onDrop={(event) => {
            event.preventDefault();
            void onAddFiles(event.dataTransfer.files);
          }}
          onDragOver={(event) => event.preventDefault()}
        >
          <div className="apf26-uploader__inner">
            <UploadCloud size={38} />
            <strong>{t("productForm.Pilih atau seret gambar ke sini")}</strong>
            <div className="apf26-uploader__pills">
              <span className="apf26-pill-spec">📐 1:1 Square</span>
              <span className="apf26-pill-spec">🔍 Min. 800px</span>
              <span className="apf26-pill-spec">🖼️ Maks. 5 Foto</span>
            </div>
          </div>
        </div>
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(event) => {
            void onAddFiles(event.target.files);
            event.target.value = "";
          }}
        />

        {/* Gallery List */}
        <div className="mt-5 apf26-gallery" role="list">
          {localImages.map((image) => {
            const isCover = coverImage?.id === image.id;
            const isSelected = activeImage?.id === image.id;
            const dims =
              dimensionsMap[image.id] ||
              (image.width && image.height ? { width: image.width, height: image.height } : null);

            return (
              <div
                key={image.id}
                className={[
                  "apf26-thumb",
                  isCover ? "is-cover" : "",
                  isSelected ? "is-selected" : "",
                  draggedImageId === image.id ? "is-dragging" : "",
                  dragOverImageId === image.id && draggedImageId !== image.id ? "is-drag-over" : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
                role="listitem"
                draggable={canReorderImages}
                onClick={(event) => {
                  if (event.target.closest("button")) return;
                  setSelectedImageId(image.id);
                }}
                onDragStart={(event) => {
                  if (!canReorderImages) return;
                  if (event.target.closest("button")) {
                    event.preventDefault();
                    return;
                  }
                  setDraggedImageId(image.id);
                  event.dataTransfer.effectAllowed = "move";
                  event.dataTransfer.setData("text/product-image-id", image.id);
                }}
                onDragEnter={(event) => {
                  if (!canReorderImages || !draggedImageId || draggedImageId === image.id) return;
                  event.preventDefault();
                  setDragOverImageId(image.id);
                }}
                onDragOver={(event) => {
                  if (!canReorderImages || !draggedImageId || draggedImageId === image.id) return;
                  event.preventDefault();
                  event.dataTransfer.dropEffect = "move";
                  setDragOverImageId(image.id);
                }}
                onDragLeave={(event) => {
                  if (!event.currentTarget.contains(event.relatedTarget)) {
                    setDragOverImageId((current) => (current === image.id ? null : current));
                  }
                }}
                onDrop={(event) => handleImageDrop(event, image.id)}
                onDragEnd={resetDragState}
              >
                <img
                  src={image.url}
                  alt={image.name}
                  onLoad={(event) => handleRecordDimensions(image.id, event)}
                />

                {dims ? (
                  <span className="apf26-thumb__dim" title={`${dims.width} × ${dims.height} px`}>
                    {dims.width}×{dims.height}
                  </span>
                ) : null}

                {canReorderImages ? (
                  <span
                    className="apf26-thumb__drag"
                    aria-hidden="true"
                    title={t("productForm.Drag images left or right to reorder the gallery.")}
                  >
                    <GripVertical size={15} />
                  </span>
                ) : null}
                <button
                  type="button"
                  className="apf26-thumb__remove"
                  onClick={() => {
                    if (selectedImageId === image.id) setSelectedImageId(null);
                    onRemoveImage(image.id);
                  }}
                  aria-label={t("productForm.Remove image")}
                >
                  <X size={14} />
                </button>
                <button
                  type="button"
                  className="apf26-thumb__cover"
                  onClick={() => (isCover ? null : onSetCover(image.id))}
                  disabled={isCover}
                  aria-label={
                    isCover ? t("productForm.Cover") : t("productForm.Set cover image")
                  }
                >
                  {isCover ? <Check size={12} /> : null}
                  {isCover ? t("productForm.Cover") : t("productForm.Make cover")}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Aside Inspector */}
      <aside className="apf26-panel">
        <div className="flex items-center justify-between">
          <h3>{t("productForm.Image Details")}</h3>
          {activeImage && isCoverActive ? (
            <span className="apf26-chip apf26-chip--sm">{t("productForm.Cover")}</span>
          ) : null}
        </div>

        {activeImage ? (
          <div className="mt-4 apf26-product-preview">
            <div className={`apf26-thumb ${isCoverActive ? "is-cover" : ""}`}>
              <img
                src={activeImage.url}
                alt={activeImage.name}
                onLoad={(event) => handleRecordDimensions(activeImage.id, event)}
              />
            </div>
            <div className="mt-2.5 flex items-center justify-between gap-2">
              <p className="apf26-preview-filename">{activeImage.name}</p>
              {!isCoverActive ? (
                <button
                  type="button"
                  className="apf26-btn-setcover"
                  onClick={() => onSetCover(activeImage.id)}
                >
                  <Check size={12} />
                  {t("productForm.Set as Cover")}
                </button>
              ) : null}
            </div>

            {/* Visual Specs Badge Box */}
            <div className="apf26-specs-box mt-3">
              <div className="apf26-specs-box__header">
                <span className="apf26-specs-box__title">{t("productForm.Selected Visual Specs")}</span>
                {activeSpecs ? (
                  <span className={`apf26-quality-badge is-${activeSpecs.quality}`}>
                    {activeSpecs.qualityLabel}
                  </span>
                ) : (
                  <span className="apf26-quality-badge is-detecting">
                    {t("productForm.Detecting...")}
                  </span>
                )}
              </div>

              {activeSpecs ? (
                <div className="apf26-specs-box__details">
                  <div className="apf26-spec-item">
                    <span>{t("productForm.Resolution")}:</span>
                    <strong>{activeSpecs.width} × {activeSpecs.height} px</strong>
                  </div>
                  <div className="apf26-spec-item">
                    <span>{t("productForm.Aspect Ratio")}:</span>
                    <strong>{activeSpecs.ratioLabel}</strong>
                  </div>
                  {activeSpecs.fileSizeFormatted ? (
                    <div className="apf26-spec-item">
                      <span>{t("productForm.File Size")}:</span>
                      <strong>{activeSpecs.fileSizeFormatted}</strong>
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>
        ) : (
          <p>{t("productForm.No image selected yet.")}</p>
        )}

        <div className="apf26-grid mt-4">
          <TextField
            id="product-media-alt"
            name="mediaAlt"
            label={t("productForm.Alt Text")}
          >
            <input
              id="product-media-alt"
              name="mediaAlt"
              className="apf26-input"
              value={selectedDetails.alt || ""}
              placeholder={t("productForm.Enter alt text for accessibility")}
              disabled={!activeImage}
              onChange={(event) =>
                activeImage ? onMediaDetailChange(activeImage.id, { alt: event.target.value }) : null
              }
            />
          </TextField>
          <TextField
            id="product-media-caption"
            name="mediaCaption"
            label={t("productForm.Caption")}
          >
            <textarea
              id="product-media-caption"
              name="mediaCaption"
              className="apf26-textarea"
              maxLength={200}
              value={selectedDetails.caption || ""}
              placeholder={t("productForm.Enter a caption or note about this image")}
              disabled={!activeImage}
              onChange={(event) =>
                activeImage ? onMediaDetailChange(activeImage.id, { caption: event.target.value }) : null
              }
            />
          </TextField>
        </div>
      </aside>
    </div>
  );
}

function PricingStep({ form, meta, workflow = "admin", onFormChange, onMetaChange }) {
  const { t, i18n } = useTranslation("admin");
  const isId = String(i18n.language || "").toLowerCase().startsWith("id");
  const currentStatus = String(form.status || "draft").toLowerCase();
  const statusDisplayLabel =
    currentStatus === "active"
      ? t("productForm.Active")
      : currentStatus === "inactive"
        ? t("productForm.Inactive")
        : t("productForm.Draft");
  return (
    <div className="apf26-grid">
      <section className="apf26-card">
        <div className="apf26-section-title">
          <div>
            <p className="apf26-eyebrow">{t("productForm.Pricing")}</p>
            <h2>{t("productForm.Pricing")}</h2>
          </div>
          <span className="apf26-chip">{t("productForm.Base + promo pricing")}</span>
        </div>
        <div className="apf26-grid apf26-grid--2">
          <TextField
            id="product-price"
            name="price"
            label={t("productForm.Base Price")}
            required
          >
            <div className="apf26-price-input">
              <span>Rp</span>
              <input
                id="product-price"
                name="price"
                className="apf26-input"
                type="number"
                min="0"
                step="0.01"
                required
                placeholder="0"
                value={form.price}
                onChange={(event) => onFormChange({ price: event.target.value })}
              />
            </div>
          </TextField>
          <TextField
            id="product-sale-price"
            name="salePrice"
            label={t("productForm.Sale Price")}
          >
            <div className="apf26-price-input">
              <span>Rp</span>
              <input
                id="product-sale-price"
                name="salePrice"
                className="apf26-input"
                type="number"
                min="0"
                step="0.01"
                placeholder="0"
                value={form.salePrice}
                disabled={!meta.enablePromoPrice}
                onChange={(event) => onFormChange({ salePrice: event.target.value })}
              />
            </div>
          </TextField>
        </div>
        <label className="mt-4 flex items-center gap-3 text-sm font-bold text-slate-700 dark:text-slate-200">
          <input
            id="product-enable-promo"
            name="enablePromoPrice"
            type="checkbox"
            checked={meta.enablePromoPrice}
            onChange={(event) => onMetaChange({ enablePromoPrice: event.target.checked })}
          />
          {t("productForm.Enable Promo Price")}
        </label>
      </section>
      <section className="apf26-card">
        <div className="apf26-section-title">
          <div>
            <p className="apf26-eyebrow">{t("productForm.Inventory")}</p>
            <h2>{t("productForm.Inventory")}</h2>
          </div>
        </div>
        <div className="apf26-grid apf26-grid--2">
          <TextField
            id="product-stock"
            name="stock"
            label={t("productForm.Stock Quantity")}
            required
            type="number"
            min="0"
            step="1"
            placeholder="0"
            value={form.stock}
            onChange={(event) => onFormChange({ stock: event.target.value })}
          />
          <TextField
            id="product-low-stock-threshold"
            name="lowStockThreshold"
            label={t("productForm.Low Stock Threshold")}
            type="number"
            min="0"
            step="1"
            placeholder="0"
            value={meta.lowStockThreshold}
            onChange={(event) => onMetaChange({ lowStockThreshold: event.target.value })}
          />
        </div>
        <div className="mt-5">
          <label className="mb-2 block text-sm font-extrabold">
            {t("productForm.Status")} {workflow !== "seller" ? <RequiredMark /> : null}
          </label>
          {workflow === "seller" ? (
            <div className="rounded-xl border border-slate-200/80 bg-slate-50 px-4 py-3 text-sm dark:border-slate-700/70 dark:bg-slate-800/60">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center rounded-full bg-[#034c85]/10 px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide text-[#034c85] dark:bg-sky-500/20 dark:text-sky-300">
                  {statusDisplayLabel}
                </span>
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  {currentStatus === "active"
                    ? isId
                      ? "Produk aktif di katalog. Perubahan langsung tersimpan tanpa menunggu review ulang."
                      : "Active catalog product. Saved edits apply immediately."
                    : isId
                      ? "Produk baru disimpan sebagai Draft lalu diajukan untuk tinjauan Admin sebelum tayang di etalase."
                      : "New products start as Draft and go live after Admin review approval."}
                </span>
              </div>
            </div>
          ) : (
            <div className="apf26-radio-row">
              {[
                { value: "active", label: t("productForm.Active") },
                { value: "draft", label: t("productForm.Draft") },
                { value: "inactive", label: t("productForm.Inactive") },
              ].map((option) => (
                <label key={option.value} className={form.status === option.value ? "is-active" : ""}>
                  <input
                    type="radio"
                    name="product-status"
                    value={option.value}
                    checked={form.status === option.value}
                    onChange={() => onFormChange({ status: option.value })}
                  />
                  <span>
                    <strong>{option.label}</strong>
                  </span>
                </label>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

function VariantsStep({
  form,
  hasVariants,
  selectedAttributes,
  selectedAttributeValues,
  variants,
  pendingAttributeId,
  attributeSearch,
  attributeValueSearch,
  attributeValuesMap,
  attributeValuesLoading,
  variantImageUploadingId,
  availableAttributes,
  onToggleHasVariants,
  onPendingAttributeChange,
  onAttributeSearchChange,
  onAttributeValueSearchChange,
  onAddSelectedAttribute,
  onRemoveSelectedAttribute,
  onToggleAttributeValue,
  onSelectAllAttributeValues,
  onClearVariants,
  onGenerateVariants,
  onVariantFieldChange,
  onRemoveVariant,
  onVariantImageUpload,
  onRemoveVariantImage,
  onSyncStockFromVariants,
}) {
  const { t, i18n } = useTranslation("admin");
  const isId = String(i18n.language || "").toLowerCase().startsWith("id");
  const [bulkPrice, setBulkPrice] = useState("");
  const [bulkStock, setBulkStock] = useState("");

  const canGenerateVariants = useMemo(() => {
    if (selectedAttributes.length === 0) return false;
    return selectedAttributes.every((attr) => {
      const entry = selectedAttributeValues.find(
        (item) => Number(item.attributeId) === Number(attr.id)
      );
      return Array.isArray(entry?.values) && entry.values.length > 0;
    });
  }, [selectedAttributes, selectedAttributeValues]);

  const expectedCombinationCount = useMemo(() => {
    if (!canGenerateVariants) return 0;
    return selectedAttributes.reduce((acc, attr) => {
      const entry = selectedAttributeValues.find(
        (item) => Number(item.attributeId) === Number(attr.id)
      );
      return acc * (entry?.values?.length || 0);
    }, 1);
  }, [canGenerateVariants, selectedAttributes, selectedAttributeValues]);

  const isVariantsOutOfSync = useMemo(() => {
    if (!canGenerateVariants) return false;
    if (variants.length === 0) return true;
    return variants.length !== expectedCombinationCount;
  }, [canGenerateVariants, expectedCombinationCount, variants.length]);

  const totalActiveVariantStock = useMemo(
    () =>
      variants
        .filter((v) => (v.status || "active") !== "inactive")
        .reduce((sum, v) => sum + Math.max(0, Number(v.quantity || 0)), 0),
    [variants]
  );

  const handleApplyBulkPrice = () => {
    const val = Number(bulkPrice);
    if (!bulkPrice || Number.isNaN(val) || val < 0) return;
    variants.forEach((v) => {
      onVariantFieldChange(v.id, "price", val);
    });
    setBulkPrice("");
  };

  const handleApplyBulkStock = () => {
    if (bulkStock === "" || Number.isNaN(Number(bulkStock))) return;
    const qty = Math.max(0, parseInt(bulkStock, 10));
    variants.forEach((v) => {
      onVariantFieldChange(v.id, "quantity", qty);
    });
    setBulkStock("");
  };

  const handleAutoGenerateSku = () => {
    const base = String(form?.sku || form?.name || "PRD")
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 16) || "PRD";
    const seen = new Set();

    variants.forEach((v, idx) => {
      const combClean = String(v.combination || `V${idx + 1}`)
        .toUpperCase()
        .replace(/[^A-Z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 24);
      let candidate = `${base}-${combClean}`;
      if (seen.has(candidate)) {
        candidate = `${candidate}-${idx + 1}`;
      }
      seen.add(candidate);
      onVariantFieldChange(v.id, "sku", candidate);
    });
  };

  return (
    <div className="apf26-grid">
      <section className="apf26-card">
        <div className="apf26-section-title">
          <div>
            <p className="apf26-eyebrow">{t("productForm.Variants")}</p>
            <h2>{t("productForm.Product Variants")}</h2>
          </div>
          <label className="apf26-switch">
            <input type="checkbox" checked={hasVariants} onChange={onToggleHasVariants} />
            <span>{t("productForm.This product has variants")}</span>
          </label>
        </div>

        {!hasVariants ? (
          <div className="apf26-empty">
            {t("productForm.Turn variants on to configure attributes, values, and generated combinations.")}
          </div>
        ) : (
          <div className="apf26-grid">
            <div className="apf26-variant-builder">
              <div className="apf26-panel">
                <h3>{t("productForm.Add Option Type")}</h3>
                <div className="apf26-grid mt-4">
                  <TextField label={t("productForm.Search attributes")}>
                    <input
                      className="apf26-input"
                      value={attributeSearch}
                      onChange={(event) => onAttributeSearchChange(event.target.value)}
                      placeholder={t("productForm.Search attributes")}
                    />
                  </TextField>
                  <div className="apf26-inline-controls">
                    <select
                      className="apf26-select"
                      value={pendingAttributeId}
                      onChange={(event) => onPendingAttributeChange(event.target.value)}
                    >
                      <option value="">{t("productForm.Select an attribute...")}</option>
                      {availableAttributes.map((attribute) => {
                        const label =
                          attribute.displayName || attribute.display_name || attribute.name;
                        const scopeSuffix =
                          String(attribute.scope || "global").toLowerCase() === "store"
                            ? isId
                              ? " [Toko]"
                              : " [Store]"
                            : " [Global]";
                        return (
                          <option key={attribute.id} value={String(attribute.id)}>
                            {label}
                            {scopeSuffix}
                          </option>
                        );
                      })}
                    </select>
                    <button
                      type="button"
                      className="apf26-button apf26-button--primary"
                      disabled={!pendingAttributeId}
                      onClick={onAddSelectedAttribute}
                    >
                      {t("productForm.Add")}
                    </button>
                  </div>
                  {selectedAttributes.length > 0 ? (
                    <div className="apf26-chip-row">
                      {selectedAttributes.map((attribute) => (
                        <span key={attribute.id} className="apf26-chip">
                          {attribute.name}
                          <button
                            type="button"
                            onClick={() => onRemoveSelectedAttribute(attribute.id)}
                            aria-label={`Remove ${attribute.name}`}
                          >
                            <X size={13} />
                          </button>
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p>{t("productForm.Select one or more attributes to start building variants.")}</p>
                  )}
                </div>
              </div>

              <div className="apf26-grid">
                {selectedAttributes.map((attribute) => {
                  const allValues = Array.isArray(attributeValuesMap[attribute.id])
                    ? attributeValuesMap[attribute.id]
                    : [];
                  const currentSearch = String(attributeValueSearch[attribute.id] || "")
                    .trim()
                    .toLowerCase();
                  const filteredValues = allValues.filter((value) =>
                    String(value?.label || value?.value || "")
                      .toLowerCase()
                      .includes(currentSearch)
                  );
                  const selectedEntry =
                    selectedAttributeValues.find(
                      (entry) => Number(entry.attributeId) === Number(attribute.id)
                    ) || null;
                  const selectedValueKeys = new Set(
                    (selectedEntry?.values || []).map((value) =>
                      String(value.id ?? value.value).toLowerCase()
                    )
                  );

                  const allFilteredSelected =
                    filteredValues.length > 0 &&
                    filteredValues.every((value) =>
                      selectedValueKeys.has(String(value.id ?? value.value).toLowerCase())
                    );

                  return (
                    <div key={attribute.id} className="apf26-panel">
                      <div className="apf26-section-title apf26-section-title--compact">
                        <div>
                          <h3>{t("productForm.Select")} {attribute.name}</h3>
                          <p>{t("productForm.Choose the values to include in generated variants.")}</p>
                        </div>
                        <button
                          type="button"
                          className="apf26-link-button"
                          disabled={filteredValues.length === 0}
                          onClick={() => onSelectAllAttributeValues(attribute, filteredValues)}
                        >
                          {allFilteredSelected
                            ? isId
                              ? "Hapus Semua"
                              : "Clear All"
                            : isId
                              ? "Pilih Semua"
                              : t("productForm.Select All")}
                        </button>
                      </div>
                      <input
                        className="apf26-input"
                        value={attributeValueSearch[attribute.id] || ""}
                        onChange={(event) =>
                          onAttributeValueSearchChange(attribute.id, event.target.value)
                        }
                        placeholder={`${t("productForm.Search values")} ${attribute.name}`}
                      />
                      <div className="apf26-value-list">
                        {filteredValues.map((value) => {
                          const dedupeKey = String(value.id ?? value.value).toLowerCase();
                          const checked = selectedValueKeys.has(dedupeKey);
                          return (
                            <label key={`${attribute.id}-${dedupeKey}`} className="apf26-value-option">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => onToggleAttributeValue(attribute, value)}
                              />
                              <span>{value.label || value.value}</span>
                            </label>
                          );
                        })}
                        {attributeValuesLoading ? (
                          <p>{t("productForm.Loading values...")}</p>
                        ) : null}
                        {!attributeValuesLoading && filteredValues.length === 0 ? (
                          <p>{t("productForm.No values available.")}</p>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {isVariantsOutOfSync ? (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "12px",
                  padding: "10px 14px",
                  borderRadius: "10px",
                  background: "rgba(254, 111, 5, 0.12)",
                  border: "1px solid rgba(254, 111, 5, 0.35)",
                  fontSize: "0.82rem",
                }}
              >
                <span>
                  {variants.length === 0
                    ? isId
                      ? `${expectedCombinationCount} kombinasi varian siap dibuat. Klik "Generate Kombinasi Varian" di bawah.`
                      : `${expectedCombinationCount} variant combination(s) ready. Click "Generate Variants" below.`
                    : isId
                      ? `Pilihan nilai atribut berubah (target ${expectedCombinationCount} kombinasi, saat ini ${variants.length}). Klik "Generate Kombinasi Varian" untuk memperbarui tabel.`
                      : `Attribute selections changed (expected ${expectedCombinationCount}, currently ${variants.length}). Click "Generate Variants" to refresh the table.`}
                </span>
              </div>
            ) : null}

            <div className="apf26-variant-actions">
              <button
                type="button"
                className="apf26-button"
                disabled={variants.length === 0}
                onClick={onClearVariants}
              >
                {isId ? "Hapus Semua Varian" : t("productForm.Clear Variants")}
              </button>
              <button
                type="button"
                className="apf26-button apf26-button--primary"
                disabled={!canGenerateVariants}
                title={
                  !canGenerateVariants
                    ? isId
                      ? "Pilih minimal 1 atribut dan 1 nilai pada setiap atribut terlebih dahulu"
                      : "Select at least 1 attribute and 1 value per attribute first"
                    : undefined
                }
                onClick={onGenerateVariants}
              >
                {isId ? "Generate Kombinasi Varian" : t("productForm.Generate Variants")}
                {canGenerateVariants ? ` (${expectedCombinationCount})` : ""}
              </button>
            </div>

            {variants.length > 0 && (
              <div className="apf26-bulk-matrix-bar">
                <div className="apf26-bulk-group">
                  <span className="apf26-bulk-label">{isId ? "Harga Massal:" : "Bulk Price:"}</span>
                  <input
                    type="number"
                    min="0"
                    placeholder="Rp 0"
                    className="apf26-input apf26-bulk-input"
                    value={bulkPrice}
                    onChange={(e) => setBulkPrice(e.target.value)}
                  />
                  <button
                    type="button"
                    className="apf26-button apf26-button--primary apf26-bulk-btn"
                    onClick={handleApplyBulkPrice}
                    disabled={!bulkPrice}
                  >
                    {isId ? "Terapkan Harga" : "Apply Price"}
                  </button>
                </div>

                <div className="apf26-bulk-group">
                  <span className="apf26-bulk-label">{isId ? "Stok Massal:" : "Bulk Stock:"}</span>
                  <input
                    type="number"
                    min="0"
                    placeholder="0"
                    className="apf26-input apf26-bulk-input"
                    value={bulkStock}
                    onChange={(e) => setBulkStock(e.target.value)}
                  />
                  <button
                    type="button"
                    className="apf26-button apf26-button--primary apf26-bulk-btn"
                    onClick={handleApplyBulkStock}
                    disabled={bulkStock === ""}
                  >
                    {isId ? "Terapkan Stok" : "Apply Stock"}
                  </button>
                </div>

                <button
                  type="button"
                  className="apf26-button apf26-bulk-btn apf26-btn-autosku"
                  onClick={handleAutoGenerateSku}
                  title={isId ? "Buat SKU otomatis untuk semua kombinasi varian" : "Auto generate SKU for all variants"}
                >
                  <Sparkles size={14} style={{ marginRight: 6 }} />
                  {isId ? "Generate SKU Otomatis" : "Auto Generate SKU"}
                </button>

                {typeof onSyncStockFromVariants === "function" ? (
                  <button
                    type="button"
                    className="apf26-button apf26-bulk-btn"
                    onClick={onSyncStockFromVariants}
                    title={
                      isId
                        ? "Samakan Stok Induk produk dengan jumlah total stok seluruh varian aktif"
                        : "Sync parent product stock with total active variant stock"
                    }
                  >
                    {isId
                      ? `Sinkron Stok Induk (${totalActiveVariantStock})`
                      : `Sync Parent Stock (${totalActiveVariantStock})`}
                  </button>
                ) : null}
              </div>
            )}

            <div className="apf26-table-wrap">
              <table className="apf26-table">
                <thead>
                  <tr>
                    <th style={{ width: "85px" }}>{isId ? "Foto" : "Image"}</th>
                    <th style={{ minWidth: "160px" }}>{isId ? "Kombinasi Varian" : "Variant"}</th>
                    <th style={{ width: "160px" }}>SKU</th>
                    <th style={{ width: "130px" }}>Barcode</th>
                    <th style={{ width: "130px" }}>{isId ? "Harga (Rp)" : "Price"}</th>
                    <th style={{ width: "130px" }}>{isId ? "Harga Coret" : "Sale Price"}</th>
                    <th style={{ width: "110px" }}>{isId ? "Stok" : "Quantity"}</th>
                    <th style={{ width: "110px" }}>Status</th>
                    <th style={{ width: "60px", textAlign: "center" }}>{isId ? "Aksi" : "Action"}</th>
                  </tr>
                </thead>
                <tbody>
                  {variants.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="apf26-table-empty">
                        {isId
                          ? "Pilih atribut di atas dan klik Generate Kombinasi Varian untuk memulai."
                          : t("productForm.Generate variants to review and edit each combination.")}
                      </td>
                    </tr>
                  ) : (
                    variants.map((variant) => {
                      const hasSaleError =
                        variant.salePrice !== "" &&
                        variant.salePrice != null &&
                        variant.price !== "" &&
                        variant.price != null &&
                        Number(variant.salePrice) >= Number(variant.price);

                      return (
                      <tr key={variant.id} className={variant.status === "inactive" ? "apf26-row-inactive" : ""}>
                        <td>
                          <div className="apf26-variant-image-cell">
                            <span className="apf26-variant-image">
                              {variant.image ? (
                                <img src={resolveAssetUrl(variant.image)} alt={variant.combination} />
                              ) : (
                                "IMG"
                              )}
                            </span>
                            <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                              <label className="apf26-file-button">
                                {variantImageUploadingId === variant.id
                                  ? t("productForm.Uploading...")
                                  : t("productForm.Change")}
                                <input
                                  type="file"
                                  accept="image/jpeg,image/png,image/webp"
                                  onChange={(event) => {
                                    onVariantImageUpload(variant.id, event.target.files?.[0] || null);
                                    event.target.value = "";
                                  }}
                                />
                              </label>
                              {variant.image ? (
                                <button
                                  type="button"
                                  className="apf26-icon-button"
                                  style={{ width: 22, height: 22 }}
                                  title={isId ? "Hapus foto varian" : "Remove variant image"}
                                  aria-label={isId ? "Hapus foto varian" : "Remove variant image"}
                                  onClick={() =>
                                    typeof onRemoveVariantImage === "function"
                                      ? onRemoveVariantImage(variant.id)
                                      : onVariantFieldChange(variant.id, "image", null)
                                  }
                                >
                                  <X size={12} />
                                </button>
                              ) : null}
                            </div>
                          </div>
                        </td>
                        <td>
                          <strong>{variant.combination}</strong>
                        </td>
                        <td>
                          <input
                            className="apf26-input"
                            value={variant.sku || ""}
                            onChange={(event) =>
                              onVariantFieldChange(variant.id, "sku", event.target.value)
                            }
                          />
                        </td>
                        <td>
                          <input
                            className="apf26-input"
                            value={variant.barcode || ""}
                            onChange={(event) =>
                              onVariantFieldChange(variant.id, "barcode", event.target.value)
                            }
                          />
                        </td>
                        <td>
                          <input
                            className="apf26-input"
                            type="number"
                            min="0"
                            step="0.01"
                            value={variant.price ?? ""}
                            onChange={(event) =>
                              onVariantFieldChange(variant.id, "price", event.target.value)
                            }
                          />
                        </td>
                        <td>
                          <input
                            className="apf26-input"
                            type="number"
                            min="0"
                            step="0.01"
                            style={
                              hasSaleError
                                ? { borderColor: "#ef4444", boxShadow: "0 0 0 1px rgba(239,68,68,0.4)" }
                                : undefined
                            }
                            title={
                              hasSaleError
                                ? isId
                                  ? "Harga promo harus lebih rendah dari harga normal"
                                  : "Sale price must be lower than regular price"
                                : undefined
                            }
                            value={variant.salePrice ?? ""}
                            onChange={(event) =>
                              onVariantFieldChange(variant.id, "salePrice", event.target.value)
                            }
                          />
                        </td>
                        <td>
                          <input
                            className="apf26-input"
                            type="number"
                            min="0"
                            step="1"
                            value={variant.quantity ?? ""}
                            onChange={(event) =>
                              onVariantFieldChange(variant.id, "quantity", event.target.value)
                            }
                          />
                        </td>
                        <td>
                          <button
                            type="button"
                            onClick={() => {
                              const nextStatus = (variant.status || "active") === "active" ? "inactive" : "active";
                              onVariantFieldChange(variant.id, "status", nextStatus);
                            }}
                            className={`apf26-variant-status-pill ${(variant.status || "active") === "active" ? "is-active" : "is-inactive"}`}
                            title={isId ? "Klik untuk mengubah status aktif varian" : "Click to toggle variant status"}
                          >
                            <span className="apf26-status-dot" />
                            <span>
                              {(variant.status || "active") === "active"
                                ? (isId ? "Aktif" : "Active")
                                : (isId ? "Nonaktif" : "Inactive")}
                            </span>
                          </button>
                        </td>
                        <td style={{ textAlign: "center" }}>
                          <button
                            type="button"
                            className="apf26-icon-button"
                            onClick={() => onRemoveVariant(variant.id)}
                            aria-label={`Remove ${variant.combination}`}
                            title={isId ? "Hapus kombinasi varian" : "Remove variant"}
                          >
                            <X size={16} />
                          </button>
                        </td>
                      </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

function DetailsStep({
  form,
  meta,
  categories,
  selectedCategories,
  defaultCategoryOptions,
  tagInput,
  onFormChange,
  onMetaChange,
  onToggleCategory,
  onTagInputChange,
  onTagKeyDown,
  onRemoveTag,
}) {
  const { t } = useTranslation("admin");
  return (
    <div className="apf26-grid">
      <div className="apf26-grid apf26-grid--2">
        <section className="apf26-card">
          <h2>{t("productForm.Category")}</h2>
          <div className="mt-4 apf26-grid">
            <TextField
              id="product-categories-select"
              name="categories"
              label={t("productForm.Categories")}
              required
            >
              <select
                id="product-categories-select"
                name="categories"
                className="apf26-select"
                value=""
                onChange={(event) => {
                  const id = Number(event.target.value);
                  if (id) onToggleCategory(id);
                }}
              >
                <option value="">{t("productForm.Select one or more categories")}</option>
                {categories.map((category) => (
                  <option key={category.id} value={String(category.id)}>
                    {category.name}
                  </option>
                ))}
              </select>
              <div className="apf26-chip-row">
                {selectedCategories.map((category) => (
                  <span key={category.id} className="apf26-chip">
                    {category.name}
                    <button type="button" onClick={() => onToggleCategory(Number(category.id))}>
                      <X size={13} />
                    </button>
                  </span>
                ))}
              </div>
            </TextField>
            <TextField
              id="product-default-category"
              name="defaultCategoryId"
              label={t("productForm.Default Category")}
              required
            >
              <select
                id="product-default-category"
                name="defaultCategoryId"
                className="apf26-select"
                required
                value={form.defaultCategoryId ? String(form.defaultCategoryId) : ""}
                onChange={(event) =>
                  onFormChange({
                    defaultCategoryId: event.target.value ? Number(event.target.value) : null,
                  })
                }
              >
                <option value="">{t("productForm.Default Category")}</option>
                {defaultCategoryOptions.map((category) => (
                  <option key={category.id} value={String(category.id)}>
                    {category.name}
                  </option>
                ))}
              </select>
            </TextField>
          </div>
        </section>
        <section className="apf26-card">
          <h2>{t("productForm.Product Type")} <RequiredMark /></h2>
          <div className="mt-5 apf26-choice-grid">
            {[
              { value: "physical", label: t("productForm.Physical"), icon: Package },
              { value: "digital", label: t("productForm.Digital"), icon: Download },
              { value: "service", label: t("productForm.Service"), icon: Briefcase },
            ].map((option) => {
              const Icon = option.icon;
              return (
                <button
                  key={option.value}
                  type="button"
                  className={`apf26-choice ${meta.productType === option.value ? "is-active" : ""}`}
                  onClick={() => onMetaChange({ productType: option.value })}
                >
                  <Icon size={34} />
                  <strong>{option.label}</strong>
                </button>
              );
            })}
          </div>
        </section>
      </div>
      {meta.productType === "physical" ? (
        <div className="apf26-grid apf26-grid--2">
          <section className="apf26-card">
            <h2>{t("productForm.Weight")} <span className="font-normal">({t("productForm.Optional")})</span></h2>
            <div className="mt-4 apf26-grid apf26-grid--2">
              <TextField
                id="product-weight"
                name="weight"
                label={t("productForm.Weight")}
                type="number"
                min="0"
                step="0.01"
                placeholder="0"
                value={meta.weight}
                onChange={(event) => onMetaChange({ weight: event.target.value })}
              />
              <TextField
                id="product-weight-unit"
                name="weightUnit"
                label={t("productForm.Unit")}
              >
                <select
                  id="product-weight-unit"
                  name="weightUnit"
                  className="apf26-select"
                  value={meta.weightUnit || "kg"}
                  onChange={(event) => onMetaChange({ weightUnit: event.target.value })}
                >
                  <option value="kg">kg</option>
                  <option value="g">g (gram)</option>
                </select>
              </TextField>
            </div>
          </section>
          <section className="apf26-card">
            <h2>{t("productForm.Dimensions")} <span className="font-normal">({t("productForm.Optional")})</span></h2>
            <div className="mt-4 apf26-grid apf26-grid--3">
              {["length", "width", "height"].map((field) => (
                <TextField
                  key={field}
                  id={`product-${field}`}
                  name={field}
                  label={t(`productForm.${field.charAt(0).toUpperCase() + field.slice(1)}`)}
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="0"
                  value={meta[field]}
                  onChange={(event) => onMetaChange({ [field]: event.target.value })}
                />
              ))}
            </div>
          </section>
        </div>
      ) : meta.productType === "digital" ? (
        <div className="apf26-grid apf26-grid--2">
          <section className="apf26-card">
            <h2>{t("productForm.Digital Asset")} <RequiredMark /></h2>
            <p className="mt-1 text-sm text-slate-400">
              Tautan unduh berkas digital (Google Drive, Dropbox, atau tautan download cloud).
            </p>
            <div className="mt-4">
              <TextField
                id="product-digital-asset-url"
                name="digitalAssetUrl"
                label={t("productForm.Download Link / Instructions")}
                as="textarea"
                required
                value={meta.digitalAssetUrl || ""}
                onChange={(event) => onMetaChange({ digitalAssetUrl: event.target.value })}
                placeholder="https://drive.google.com/..."
              />
            </div>
          </section>
          <section className="apf26-card">
            <h2>Petunjuk Akses / Kunci Lisensi <span className="font-normal">(Opsional)</span></h2>
            <p className="mt-1 text-sm text-slate-400">
              Instruksi ekstra untuk pembeli (misal cara ekstrak berkas zip atau kunci lisensi).
            </p>
            <div className="mt-4">
              <TextField
                id="product-digital-instructions"
                name="digitalInstructions"
                label="Petunjuk Akses Berkas"
                as="textarea"
                value={meta.digitalInstructions || ""}
                onChange={(event) => onMetaChange({ digitalInstructions: event.target.value })}
                placeholder="Contoh: Setelah mengunduh file, ekstrak menggunakan WinRAR atau masukkan kode akses..."
              />
            </div>
          </section>
        </div>
      ) : meta.productType === "service" ? (
        <div className="apf26-grid apf26-grid--2">
          <section className="apf26-card">
            <h2>Pengaturan Layanan & Jasa <RequiredMark /></h2>
            <p className="mt-1 text-sm text-slate-400">
              Tentukan metode pelaksanaan jasa dan durasi estimasi pengerjaan.
            </p>
            <div className="mt-4">
              <label className="block text-sm font-semibold mb-2">Mode Pelaksanaan Jasa</label>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                <button
                  type="button"
                  className={`apf26-choice ${(!meta.serviceDeliveryType || meta.serviceDeliveryType === "online") ? "is-active" : ""}`}
                  onClick={() => onMetaChange({ serviceDeliveryType: "online" })}
                  style={{ padding: "14px", textAlign: "left" }}
                >
                  <Globe size={24} style={{ marginBottom: "6px" }} />
                  <strong style={{ display: "block" }}>Online / Jarak Jauh</strong>
                  <span style={{ fontSize: "11px", opacity: 0.75 }}>Pengerjaan digital / daring</span>
                </button>
                <button
                  type="button"
                  className={`apf26-choice ${meta.serviceDeliveryType === "onsite" ? "is-active" : ""}`}
                  onClick={() => onMetaChange({ serviceDeliveryType: "onsite" })}
                  style={{ padding: "14px", textAlign: "left" }}
                >
                  <MapPin size={24} style={{ marginBottom: "6px" }} />
                  <strong style={{ display: "block" }}>On-Site / Lokasi</strong>
                  <span style={{ fontSize: "11px", opacity: 0.75 }}>Datang ke tempat / janji fisik</span>
                </button>
              </div>

              <div className="mt-4">
                <TextField
                  id="product-service-duration"
                  name="serviceDuration"
                  label="Estimasi Durasi Pengerjaan / Waktu Sesi"
                  placeholder="Contoh: 1-2 Hari Kerja, 60 Menit, atau Sesuai Kesepakatan"
                  value={meta.serviceDuration || ""}
                  onChange={(event) => onMetaChange({ serviceDuration: event.target.value })}
                />
              </div>

              <div className="mt-3">
                <TextField
                  id="product-service-whatsapp"
                  name="serviceContactWhatsapp"
                  label="Nomor WhatsApp Koordinasi Jasa (Opsional)"
                  placeholder="Contoh: 08123456789 (Kosongkan jika sama dengan nomor toko)"
                  value={meta.serviceContactWhatsapp || ""}
                  onChange={(event) => onMetaChange({ serviceContactWhatsapp: event.target.value })}
                />
              </div>
            </div>
          </section>

          <section className="apf26-card">
            <h2>Brief & Kebutuhan Pembeli <span className="font-normal">(Panduan)</span></h2>
            <p className="mt-1 text-sm text-slate-400">
              Jelaskan hal apa saja yang perlu disiapkan oleh pembeli setelah memesan layanan ini.
            </p>
            <div className="mt-4">
              <TextField
                id="product-service-instructions"
                name="serviceInstructions"
                label="Instruksi Brief untuk Pembeli"
                as="textarea"
                rows={6}
                value={meta.serviceInstructions || ""}
                onChange={(event) => onMetaChange({ serviceInstructions: event.target.value })}
                placeholder="Contoh: Setelah pembayaran diverifikasi, silakan kirimkan materi/brief ke WhatsApp kami atau tentukan jadwal kedatangan..."
              />
            </div>
          </section>
        </div>
      ) : null}
      <div className="apf26-grid apf26-grid--2">
        <section className="apf26-card">
          <h2>{t("productForm.Tags")} <span className="font-normal">({t("productForm.Optional")})</span></h2>
          <input
            id="product-tags-detail"
            name="tags"
            className="apf26-input mt-4"
            value={tagInput}
            onChange={(event) => onTagInputChange(event.target.value)}
            onKeyDown={onTagKeyDown}
            placeholder={t("productForm.Enter tag and press Enter")}
          />
          <div className="apf26-chip-row mt-3">
            {form.tags.map((tag) => (
              <span key={tag} className="apf26-chip">
                {tag}
                <button type="button" onClick={() => onRemoveTag(tag)}>
                  <X size={13} />
                </button>
              </span>
            ))}
          </div>
        </section>
        <section className="apf26-card">
          <h2>{t("productForm.Additional Notes")} <span className="font-normal">({t("productForm.Optional")})</span></h2>
          <textarea
            id="product-additional-notes"
            name="additionalNotes"
            className="apf26-textarea mt-4"
            maxLength={300}
            value={meta.additionalNotes}
            onChange={(event) => onMetaChange({ additionalNotes: event.target.value })}
            placeholder={t("productForm.Enter additional notes...")}
          />
          <small>{meta.additionalNotes.length} / 300</small>
        </section>
      </div>
    </div>
  );
}

const translateProductFormText = (t, value, values) => {
  const text = String(value || "").trim();
  if (!text) return "";
  const key = `productForm.${text}`;
  const translated = t(key, values);
  return translated === key ? text : translated;
};

function ReviewStep({
  form,
  meta,
  selectedCategories,
  selectedStore,
  localImages,
  workflow = "admin",
  reviewMode = "publish",
}) {
  const { t } = useTranslation("admin");
  const review = buildProductForm2026Review({
    form,
    meta,
    selectedCategories,
    selectedStore,
    localImages,
  });
  const checklist =
    workflow === "seller"
      ? getSellerProductForm2026Checklist({ form, meta, localImages })
      : getProductForm2026Checklist({ form, meta, localImages });
  const normalizedReviewMode = String(reviewMode || "publish").toLowerCase();
  const reviewChecklist =
    workflow === "seller" && normalizedReviewMode === "update"
      ? checklist.map((item) =>
          item.labelKey === "Publication Settings"
            ? {
                ...item,
                helperKey: "Active product changes can be saved without admin review.",
                done: true,
              }
            : item
        )
      : checklist;
  const hasBlockingChecklistItem = reviewChecklist.some((item) => item.done === false);
  const checklistBadgeLabel =
    workflow === "seller" && normalizedReviewMode === "update"
      ? t("productForm.Ready to save")
      : hasBlockingChecklistItem
        ? t("productForm.Needs attention")
        : t("productForm.All good");

  return (
    <div className="apf26-review">
      <div className="apf26-review-grid">
        <section className="apf26-review-card">
          <h3>{t("productForm.Product Images")} ({localImages.length})</h3>
          <div className="apf26-review-images">
            {localImages.slice(0, 5).map((image) => (
              <img key={image.id} src={image.url} alt={image.name} />
            ))}
          </div>
        </section>
        <section className="apf26-review-card">
          <h3>{t("productForm.Category & Type")}</h3>
          <ReviewRow label={t("productForm.Category")} value={review.categoryPath} />
          <ReviewRow label={t("productForm.Product Type")} value={review.productType} />
          {meta.productType === "physical" ? (
            <>
              <ReviewRow label={t("productForm.Weight")} value={review.weight} />
              <ReviewRow label={t("productForm.Dimensions")} value={review.dimensions} />
            </>
          ) : meta.productType === "service" ? (
            <>
              <ReviewRow label="Mode Layanan" value={review.serviceDeliveryType} />
              <ReviewRow label="Estimasi Durasi" value={review.serviceDuration} />
              <ReviewRow label="Kontak WhatsApp" value={review.serviceContactWhatsapp} />
              <ReviewRow label="Instruksi Pembeli" value={review.serviceInstructions} multiline />
            </>
          ) : (
            <>
              <ReviewRow label="Link Unduhan" value={review.digitalAssetUrl} multiline />
              <ReviewRow label="Petunjuk Akses" value={review.digitalInstructions} multiline />
            </>
          )}
        </section>
        <section className="apf26-review-card">
          <h3>{t("productForm.Product Identity")}</h3>
          <ReviewRow label={t("productForm.Product Name")} value={review.productName} />
          <ReviewRow label={t("productForm.Product Description") || t("productForm.Short Description")} value={review.description} multiline />
          <ReviewRow label="SKU" value={review.sku} />
          <ReviewRow label="Barcode" value={review.barcode} />
          <ReviewRow label={t("productForm.Brand")} value={review.brand} />
          <ReviewRow label={t("productForm.Store Ownership")} value={review.storeName} />
        </section>
        <section className="apf26-review-card">
          <h3>{t("productForm.Pricing & Stock")}</h3>
          <ReviewRow label={t("productForm.Base Price")} value={`Rp ${review.basePrice}`} />
          <ReviewRow label={t("productForm.Sale Price")} value={review.salePrice === "-" ? "-" : `Rp ${review.salePrice}`} />
          <ReviewRow label={t("productForm.Low Stock Threshold")} value={review.lowStockThreshold} />
          <ReviewRow label={t("productForm.Quantity in Stock")} value={review.stock} />
          <ReviewRow label={t("productForm.Status")} value={review.status} />
        </section>
        <section className="apf26-review-card">
          <h3>{t("productForm.Product Tags")}</h3>
          <div className="apf26-chip-row">
            {review.tags.length ? (
              review.tags.map((tag) => (
                <span key={tag} className="apf26-chip">
                  {tag}
                </span>
              ))
            ) : (
              <p>{t("productForm.No tags added.")}</p>
            )}
          </div>
        </section>
        <section className="apf26-review-card">
          <h3>{t("productForm.Publication")}</h3>
          <ReviewRow label={t("productForm.Product Status")} value={review.status} />
          <ReviewRow label={t("productForm.Slug")} value={review.slug} />
          <ReviewRow label={t("productForm.Available Channels")} value={t("productForm.Catalog & Search")} />
        </section>
      </div>
      <aside className="apf26-panel">
        <div className="apf26-section-title">
          <h3>{t("productForm.Review Checklist")}</h3>
          <span className={`apf26-chip ${hasBlockingChecklistItem ? "is-warning" : "is-info"}`}>
            {checklistBadgeLabel}
          </span>
        </div>
        <div className="apf26-checklist">
          {reviewChecklist.map((item) => (
            <div key={item.labelKey} className={`apf26-check ${item.done === false ? "is-warning" : ""}`}>
              <span className="apf26-check__icon">
                {item.done === false ? "!" : <Check size={14} />}
              </span>
              <div>
                <strong>{translateProductFormText(t, item.labelKey)}</strong>
                <p>{translateProductFormText(t, item.helperKey, item.helperValues)}</p>
              </div>
            </div>
          ))}
        </div>
      </aside>
    </div>
  );
}

function ReviewRow({ label, value, multiline = false }) {
  return (
    <div className={`apf26-review-row ${multiline ? "is-multiline" : ""}`}>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function SuccessState({
  createdProductId,
  onViewProduct,
  onAddAnother,
  onBackToList,
  title,
  description,
  primaryLabel,
  secondaryLabel,
  backLabel,
}) {
  const { t } = useTranslation("admin");
  return (
    <div className="apf26-success">
      <span className="apf26-success__mark">
        <Check size={58} />
      </span>
      <h1>{title || t("productForm.Product Created Successfully")}</h1>
      <p>{description || t("productForm.Your product has been added to the catalog and is ready to go.")}</p>
      <div className="apf26-success__actions">
        <button
          type="button"
          className="apf26-button apf26-button--primary"
          disabled={!createdProductId}
          onClick={onViewProduct}
        >
          <Eye size={18} />
          {primaryLabel || t("productForm.View Product")}
        </button>
        <button type="button" className="apf26-button" onClick={onAddAnother}>
          <Plus size={18} />
          {secondaryLabel || t("productForm.Add Another Product")}
        </button>
      </div>
      <button type="button" className="apf26-button apf26-success__back" onClick={onBackToList}>
        <ArrowLeft size={18} />
        {backLabel || t("productForm.Back to Products List")}
      </button>
    </div>
  );
}

export default function AdminProductForm2026View({
  isEdit = false,
  isLoading = false,
  workflow = "admin",
  loadError = "",
  activeStep,
  maxVisitedStep,
  form,
  seo,
  meta,
  notice,
  stores,
  categories,
  selectedCategories,
  selectedStore,
  defaultCategoryOptions,
  localImages,
  hasVariants,
  selectedAttributes,
  selectedAttributeValues,
  variants,
  pendingAttributeId,
  attributeSearch,
  attributeValueSearch,
  attributeValuesMap,
  attributeValuesLoading,
  variantImageUploadingId,
  availableAttributes,
  tagInput,
  seoKeywordInput,
  isSubmitting,
  createdProductId,
  fileInputRef,
  onClose,
  onRetry,
  onStepClick,
  onNext,
  onPrevious,
  onSaveDraft,
  onPublish,
  onViewProduct,
  onAddAnother,
  onBackToList,
  onFormChange,
  onNameChange,
  onGenerateSku,
  onMetaChange,
  onSeoChange,
  onAddFiles,
  onRemoveImage,
  onSetCover,
  onReorderImages,
  onMediaDetailChange,
  onToggleHasVariants,
  onPendingAttributeChange,
  onAttributeSearchChange,
  onAttributeValueSearchChange,
  onAddSelectedAttribute,
  onRemoveSelectedAttribute,
  onToggleAttributeValue,
  onSelectAllAttributeValues,
  onClearVariants,
  onGenerateVariants,
  onVariantFieldChange,
  onRemoveVariant,
  onVariantImageUpload,
  onRemoveVariantImage,
  onSyncStockFromVariants,
  onToggleCategory,
  onTagInputChange,
  onTagKeyDown,
  onRemoveTag,
  onSeoKeywordInputChange,
  onSeoKeywordKeyDown,
  onRemoveSeoKeyword,
  allowGlobalStoreOption = true,
  storeOwnershipLocked = false,
  topBanner = null,
  showSaveDraftInEdit = false,
  saveDraftDisabled = false,
  showQuickSaveInEdit = false,
  quickSaveLabel,
  onQuickSave,
  saveDraftLabel,
  saveDraftBusyLabel,
  finalCreateLabel,
  finalCreateBusyLabel,
  finalEditLabel,
  finalEditBusyLabel,
  finalActionDisabled = false,
  finalActionDisabledReason = "",
  reviewMode = "publish",
  successTitle,
  successDescription,
  successPrimaryLabel,
  successSecondaryLabel,
  successBackLabel,
}) {
  const { t, i18n } = useTranslation("admin");
  const subtitle = isEdit
    ? t("productForm.Update product information, media, pricing, inventory, and settings.")
    : t("productForm.Create a new product and add it to your catalog.");
  const isSuccess = Boolean(createdProductId);

  return (
    <div className="apf26-shell">
      <Header isEdit={isEdit} subtitle={subtitle} onClose={onClose} />
      {isLoading ? (
        <FormState type="loading" message={t("productForm.Fetching the latest product information and inventory.")} />
      ) : loadError ? (
        <FormState type="error" message={loadError} onRetry={onRetry} />
      ) : (
        <>
      <Stepper
        activeStep={activeStep}
        maxVisitedStep={maxVisitedStep}
        onStepClick={onStepClick}
        success={isSuccess}
      />
      {topBanner}
      {notice ? (
        <div
          className={`apf26-notice ${
            notice.type === "success"
              ? "is-success"
              : notice.type === "info"
                ? "is-info"
                : ""
          }`}
        >
          {notice.message}
        </div>
      ) : null}
      {isSuccess ? (
        <SuccessState
          createdProductId={createdProductId}
          onViewProduct={onViewProduct}
          onAddAnother={onAddAnother}
          onBackToList={onBackToList}
          title={successTitle}
          description={successDescription}
          primaryLabel={successPrimaryLabel}
          secondaryLabel={successSecondaryLabel}
          backLabel={successBackLabel}
        />
      ) : (
        <>
          <main className="apf26-content">
            {activeStep === 1 ? (
              <BasicStep
                form={form}
                seo={seo}
                stores={stores}
                selectedStoreId={form.storeId}
                meta={meta}
                allowGlobalStoreOption={allowGlobalStoreOption}
                storeOwnershipLocked={storeOwnershipLocked}
                tagInput={tagInput}
                seoKeywordInput={seoKeywordInput}
                onFormChange={onFormChange}
                onNameChange={onNameChange}
                onGenerateSku={onGenerateSku}
                onMetaChange={onMetaChange}
                onSeoChange={onSeoChange}
                onTagInputChange={onTagInputChange}
                onTagKeyDown={onTagKeyDown}
                onRemoveTag={onRemoveTag}
                onSeoKeywordInputChange={onSeoKeywordInputChange}
                onSeoKeywordKeyDown={onSeoKeywordKeyDown}
                onRemoveSeoKeyword={onRemoveSeoKeyword}
              />
            ) : null}
            {activeStep === 2 ? (
              <MediaStep
                form={form}
                meta={meta}
                localImages={localImages}
                fileInputRef={fileInputRef}
                tagInput={tagInput}
                onAddFiles={onAddFiles}
                onRemoveImage={onRemoveImage}
                onSetCover={onSetCover}
                onReorderImages={onReorderImages}
                onMediaDetailChange={onMediaDetailChange}
                onFormChange={onFormChange}
                onTagInputChange={onTagInputChange}
                onTagKeyDown={onTagKeyDown}
                onRemoveTag={onRemoveTag}
              />
            ) : null}
            {activeStep === 3 ? (
              <PricingStep
                form={form}
                meta={meta}
                workflow={workflow}
                onFormChange={onFormChange}
                onMetaChange={onMetaChange}
              />
            ) : null}
            {activeStep === 4 ? (
              <VariantsStep
                form={form}
                hasVariants={hasVariants}
                selectedAttributes={selectedAttributes}
                selectedAttributeValues={selectedAttributeValues}
                variants={variants}
                pendingAttributeId={pendingAttributeId}
                attributeSearch={attributeSearch}
                attributeValueSearch={attributeValueSearch}
                attributeValuesMap={attributeValuesMap}
                attributeValuesLoading={attributeValuesLoading}
                variantImageUploadingId={variantImageUploadingId}
                availableAttributes={availableAttributes}
                onToggleHasVariants={onToggleHasVariants}
                onPendingAttributeChange={onPendingAttributeChange}
                onAttributeSearchChange={onAttributeSearchChange}
                onAttributeValueSearchChange={onAttributeValueSearchChange}
                onAddSelectedAttribute={onAddSelectedAttribute}
                onRemoveSelectedAttribute={onRemoveSelectedAttribute}
                onToggleAttributeValue={onToggleAttributeValue}
                onSelectAllAttributeValues={onSelectAllAttributeValues}
                onClearVariants={onClearVariants}
                onGenerateVariants={onGenerateVariants}
                onVariantFieldChange={onVariantFieldChange}
                onRemoveVariant={onRemoveVariant}
                onVariantImageUpload={onVariantImageUpload}
                onRemoveVariantImage={onRemoveVariantImage}
                onSyncStockFromVariants={onSyncStockFromVariants}
              />
            ) : null}
            {activeStep === 5 ? (
              <DetailsStep
                form={form}
                meta={meta}
                categories={categories}
                selectedCategories={selectedCategories}
                defaultCategoryOptions={defaultCategoryOptions}
                tagInput={tagInput}
                onFormChange={onFormChange}
                onMetaChange={onMetaChange}
                onToggleCategory={onToggleCategory}
                onTagInputChange={onTagInputChange}
                onTagKeyDown={onTagKeyDown}
                onRemoveTag={onRemoveTag}
              />
            ) : null}
            {activeStep === 6 ? (
              <ReviewStep
                form={form}
                meta={meta}
                selectedCategories={selectedCategories}
                selectedStore={selectedStore}
                localImages={localImages}
                workflow={workflow}
                reviewMode={reviewMode}
              />
            ) : null}
          </main>
          <footer className="apf26-actions">
            {activeStep > 1 ? (
              <button
                type="button"
                className="apf26-button apf26-button--outline"
                onClick={onPrevious}
                disabled={isSubmitting}
              >
                {t("productForm.Previous")}
              </button>
            ) : null}
            {activeStep < 6 ? (
              <>
                {isEdit && showQuickSaveInEdit && typeof onQuickSave === "function" ? (
                  <button
                    type="button"
                    className="apf26-button apf26-button--outline"
                    onClick={onQuickSave}
                    disabled={isSubmitting || saveDraftDisabled}
                  >
                    {isSubmitting
                      ? saveDraftBusyLabel || t("productForm.Saving...")
                      : quickSaveLabel || t("productForm.Save Changes")}
                  </button>
                ) : null}
                <button
                  type="button"
                  className="apf26-button apf26-button--primary"
                  onClick={onNext}
                  disabled={isSubmitting}
                >
                  {String(i18n.language || "").toLowerCase().startsWith("id")
                    ? "Lanjut"
                    : "Continue"}
                  <ChevronRight size={18} />
                </button>
              </>
            ) : isEdit ? (
              <>
                {showSaveDraftInEdit && typeof onSaveDraft === "function" ? (
                  <button
                    type="button"
                    className="apf26-button apf26-button--outline"
                    onClick={onSaveDraft}
                    disabled={isSubmitting || saveDraftDisabled}
                  >
                    {isSubmitting
                      ? saveDraftBusyLabel || t("productForm.Saving...")
                      : saveDraftLabel || t("productForm.Save Draft")}
                  </button>
                ) : null}
                <button
                  type="button"
                  className="apf26-button apf26-button--accent"
                  onClick={onPublish}
                  disabled={isSubmitting || finalActionDisabled}
                  title={finalActionDisabled ? finalActionDisabledReason : undefined}
                >
                  {isSubmitting
                    ? finalEditBusyLabel || t("productForm.Saving Changes...")
                    : finalEditLabel || t("productForm.Save Changes")}
                  <Send size={18} />
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  className="apf26-button apf26-button--outline"
                  onClick={onSaveDraft}
                  disabled={isSubmitting}
                >
                  {isSubmitting
                    ? saveDraftBusyLabel || t("productForm.Saving...")
                    : saveDraftLabel || t("productForm.Save Draft")}
                </button>
                <button
                  type="button"
                  className="apf26-button apf26-button--accent"
                  onClick={onPublish}
                  disabled={isSubmitting || finalActionDisabled}
                  title={finalActionDisabled ? finalActionDisabledReason : undefined}
                >
                  {isSubmitting
                    ? finalCreateBusyLabel || t("productForm.Publishing...")
                    : finalCreateLabel || t("productForm.Publish Product")}
                  <Send size={18} />
                </button>
              </>
            )}
          </footer>
        </>
      )}
        </>
      )}
    </div>
  );
}
