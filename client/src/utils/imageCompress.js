/**
 * Client-side product image optimizer before multipart upload to DB-backed /api/upload.
 * Resizes oversized photos (max 1400px) and compresses to WebP/JPEG while keeping crisp detail.
 */
export async function compressProductImageFile(
  file,
  { maxDimension = 1400, quality = 0.86, minSizeToCompress = 180 * 1024 } = {}
) {
  if (!file || typeof window === "undefined") return file;
  const mime = String(file.type || "").toLowerCase();
  if (!["image/jpeg", "image/png", "image/webp"].includes(mime)) {
    return file;
  }

  try {
    const objectUrl = URL.createObjectURL(file);
    try {
      const img = await new Promise((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = reject;
        el.src = objectUrl;
      });

      const origW = Number(img.naturalWidth || img.width || 0);
      const origH = Number(img.naturalHeight || img.height || 0);
      if (!origW || !origH) return file;

      const needsResize = origW > maxDimension || origH > maxDimension;
      if (!needsResize && file.size <= minSizeToCompress) {
        return file;
      }

      const scale = needsResize ? maxDimension / Math.max(origW, origH) : 1;
      const targetW = Math.max(1, Math.round(origW * scale));
      const targetH = Math.max(1, Math.round(origH * scale));

      const canvas = document.createElement("canvas");
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext("2d");
      if (!ctx) return file;

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, 0, 0, targetW, targetH);

      const outputMime = mime === "image/png" ? "image/webp" : mime === "image/webp" ? "image/webp" : "image/jpeg";
      const blob = await new Promise((resolve) =>
        canvas.toBlob((result) => resolve(result), outputMime, quality)
      );

      if (!blob || blob.size >= file.size) {
        return file;
      }

      const ext = outputMime === "image/webp" ? ".webp" : ".jpg";
      const baseName = String(file.name || "product").replace(/\.[^.]+$/, "");
      return new File([blob], `${baseName}${ext}`, {
        type: outputMime,
        lastModified: Date.now(),
      });
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  } catch {
    return file;
  }
}
