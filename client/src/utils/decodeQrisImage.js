import jsQR from "jsqr";
import QRCode from "qrcode";

const loadImageFromFile = (file) =>
  new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Gagal membaca file gambar. Pastikan file berupa JPG atau PNG yang valid."));
    };
    img.src = objectUrl;
  });

const tryJsQrOnRegion = (img, { sx, sy, sw, sh, maxDim, contrastBoost = false }) => {
  const scale = Math.min(1, maxDim / Math.max(sw, sh, 1));
  const width = Math.max(64, Math.round(sw * scale));
  const height = Math.max(64, Math.round(sh * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;

  // Fill white background first so transparent PNG QR codes decode reliably
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, width, height);

  const imageData = ctx.getImageData(0, 0, width, height);

  if (contrastBoost) {
    const data = imageData.data;
    for (let i = 0; i < data.length; i += 4) {
      const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      const v = lum < 145 ? 0 : 255;
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
      data[i + 3] = 255;
    }
  }

  const decoded = jsQR(imageData.data, width, height, {
    inversionAttempts: "attemptBoth",
  });
  return decoded?.data ? String(decoded.data).trim() : null;
};

/**
 * Decodes a QRIS static poster/image entirely locally inside the browser.
 * Zero third-party network calls: the image never leaves the Admin's device.
 */
export async function decodeQrisImageFile(file) {
  if (!file) {
    return { ok: false, error: "File gambar QRIS belum dipilih." };
  }
  if (!String(file.type || "").startsWith("image/")) {
    return { ok: false, error: "Format file harus berupa gambar (JPG, PNG, atau WEBP)." };
  }
  if (file.size > 10 * 1024 * 1024) {
    return { ok: false, error: "Ukuran gambar maksimal 10MB." };
  }

  const img = await loadImageFromFile(file);
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  let rawText = null;

  // Pass 1: Native browser BarcodeDetector (Chrome/Edge/Android WebView)
  if (typeof window !== "undefined" && typeof window.BarcodeDetector === "function") {
    try {
      const detector = new window.BarcodeDetector({ formats: ["qr_code"] });
      const results = await detector.detect(img);
      const match = Array.isArray(results)
        ? results.find((entry) => typeof entry?.rawValue === "string" && entry.rawValue.trim())
        : null;
      if (match?.rawValue) {
        rawText = String(match.rawValue).trim();
      }
    } catch {
      // Fallback to jsQR passes below
    }
  }

  // Pass 2: Full-image jsQR across multiple scales
  if (!rawText) {
    for (const maxDim of [1400, 1000, 720, 480]) {
      rawText = tryJsQrOnRegion(img, { sx: 0, sy: 0, sw: w, sh: h, maxDim });
      if (rawText) break;
    }
  }

  // Pass 3: Center-crop (ideal for vertical Indonesian QRIS standee/poster images)
  if (!rawText) {
    const regions = [
      { sx: Math.round(w * 0.08), sy: Math.round(h * 0.2), sw: Math.round(w * 0.84), sh: Math.round(h * 0.62) },
      { sx: Math.round(w * 0.12), sy: Math.round(h * 0.24), sw: Math.round(w * 0.76), sh: Math.round(h * 0.56) },
    ];
    for (const region of regions) {
      rawText =
        tryJsQrOnRegion(img, { ...region, maxDim: 1000, contrastBoost: false }) ||
        tryJsQrOnRegion(img, { ...region, maxDim: 1000, contrastBoost: true });
      if (rawText) break;
    }
  }

  // Pass 4: Full-image high-contrast binarization fallback
  if (!rawText) {
    rawText = tryJsQrOnRegion(img, {
      sx: 0,
      sy: 0,
      sw: w,
      sh: h,
      maxDim: 1000,
      contrastBoost: true,
    });
  }

  if (!rawText) {
    return {
      ok: false,
      error:
        "QR Code tidak terbaca pada gambar ini. Pastikan gambar QRIS jelas, tidak buram, dan kotak QR terlihat utuh.",
    };
  }

  const compact = rawText.replace(/\r?\n/g, "").trim();
  if (!compact.startsWith("000201")) {
    return {
      ok: false,
      error:
        "QR Code terbaca, tetapi bukan format QRIS EMVCo resmi (harus diawali 000201...). Pastikan Anda mengunggah gambar QRIS pembayaran resmi.",
      rawText: compact,
    };
  }

  return {
    ok: true,
    payload: compact,
  };
}

export async function renderQrisPayloadToDataUrl(payload, width = 220) {
  const safe = String(payload || "").trim();
  if (!safe) return "";
  return QRCode.toDataURL(safe, {
    width,
    margin: 2,
    color: { dark: "#0f172a", light: "#ffffff" },
  });
}
