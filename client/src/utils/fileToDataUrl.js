const ACCEPTED_IMAGE_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
]);

const ACCEPTED_FAVICON_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/x-icon",
  "image/vnd.microsoft.icon",
]);

const MAX_FILE_SIZE = 500 * 1024;
const MAX_FAVICON_BYTES = 1024 * 1024;
const MAX_OG_BANNER_BYTES = 2 * 1024 * 1024;

export const validateCustomizationLogoFile = (file) => {
  if (!file) return { valid: false, error: "No file selected." };
  if (!ACCEPTED_IMAGE_TYPES.has(file.type)) {
    return {
      valid: false,
      error: "Only *.jpeg, *.webp and *.png images will be accepted",
    };
  }
  if (file.size > MAX_FILE_SIZE) {
    return { valid: false, error: "Max 500KB" };
  }
  return { valid: true, error: "" };
};

export const validateSeoAssetFile = (file, fieldKey = "metaImageDataUrl") => {
  if (!file) return { valid: false, error: "No file selected." };
  const isFavicon = fieldKey === "faviconDataUrl";
  const mime = String(file.type || "").toLowerCase();
  const fileName = String(file.name || "").toLowerCase();
  const isIcoExtension = fileName.endsWith(".ico");

  if (isFavicon) {
    const allowed =
      ACCEPTED_FAVICON_TYPES.has(mime) ||
      (isIcoExtension && (!mime || mime === "application/octet-stream"));
    if (!allowed) {
      return {
        valid: false,
        error: "Hanya file .ico, .png, .jpeg, atau .webp yang diterima untuk Favicon.",
      };
    }
    if (file.size > MAX_FAVICON_BYTES) {
      return { valid: false, error: "Ukuran Favicon maksimal 1MB." };
    }
    return { valid: true, error: "" };
  }

  if (!ACCEPTED_IMAGE_TYPES.has(mime)) {
    return {
      valid: false,
      error: "Hanya gambar .png, .jpeg, atau .webp yang diterima untuk Banner OpenGraph.",
    };
  }
  if (file.size > MAX_OG_BANNER_BYTES) {
    return { valid: false, error: "Ukuran Banner OpenGraph maksimal 2MB." };
  }
  return { valid: true, error: "" };
};

export const fileToDataUrl = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Failed to read image file."));
    reader.readAsDataURL(file);
  });
