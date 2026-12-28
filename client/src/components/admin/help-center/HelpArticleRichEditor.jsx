import { useEffect, useMemo, useRef, useState } from "react";
import {
  Bold,
  Code2,
  Eye,
  FileCode2,
  Heading2,
  Heading3,
  Image as ImageIcon,
  Italic,
  Link2,
  List,
  ListOrdered,
  Loader2,
  Pilcrow,
  Quote,
  Redo2,
  RemoveFormatting,
  Sparkles,
  Underline,
  Undo2,
  X,
} from "lucide-react";
import { uploadAdminImage } from "../../../lib/adminApi.js";
import { resolveAssetUrl } from "../../../lib/assetUrl.js";
import { sanitizeRichTextHtml } from "../../../utils/sanitizeRichTextHtml.js";

export const stripHtmlToPlainText = (html) => {
  if (!html) return "";
  return String(html)
    .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, " ")
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/\s+/g, " ")
    .trim();
};

const QUICK_TEMPLATES = {
  id: [
    {
      key: "steps",
      label: "Template: Panduan Langkah",
      html: [
        "<p>Tuliskan pengantar singkat mengenai panduan ini dan siapa yang membutuhkannya.</p>",
        "<h3>Langkah-Langkah</h3>",
        "<ol>",
        "  <li>Buka halaman terkait dan pastikan Anda sudah masuk ke akun TP Preneurs.</li>",
        "  <li>Lengkapi data yang diminta pada formulir lalu periksa kembali.</li>",
        "  <li>Klik tombol simpan/konfirmasi untuk menyelesaikan proses.</li>",
        "</ol>",
        "<blockquote><strong>Catatan Penting:</strong> Jika mengalami kendala, hubungi Layanan Pelanggan resmi TP Preneurs.</blockquote>",
      ].join("\n"),
    },
    {
      key: "faq",
      label: "Template: Solusi / FAQ",
      html: [
        "<p>Berikut penjelasan singkat dan solusi atas kendala yang sering ditemui pengguna.</p>",
        "<h3>Penyebab Umum</h3>",
        "<ul>",
        "  <li><strong>Koneksi atau sesi kedaluwarsa:</strong> Coba muat ulang halaman atau login kembali.</li>",
        "  <li><strong>Data belum lengkap:</strong> Pastikan seluruh kolom wajib sudah terisi dengan benar.</li>",
        "</ul>",
        "<h3>Cara Mengatasi</h3>",
        "<ol>",
        "  <li>Periksa kembali status pada halaman akun Anda.</li>",
        "  <li>Ulangi langkah dengan data yang valid.</li>",
        "</ol>",
      ].join("\n"),
    },
  ],
  en: [
    {
      key: "steps",
      label: "Template: Step-by-Step Guide",
      html: [
        "<p>Write a brief introduction explaining what this guide covers and who it helps.</p>",
        "<h3>Step-by-Step Instructions</h3>",
        "<ol>",
        "  <li>Open the relevant page and make sure you are signed in to your TP Preneurs account.</li>",
        "  <li>Fill in the required fields carefully and review your details.</li>",
        "  <li>Click Save or Confirm to finish the process.</li>",
        "</ol>",
        "<blockquote><strong>Important Note:</strong> If you run into any issues, contact official TP Preneurs Customer Support.</blockquote>",
      ].join("\n"),
    },
    {
      key: "faq",
      label: "Template: FAQ / Troubleshooting",
      html: [
        "<p>Here is a quick explanation and solution for this common question.</p>",
        "<h3>Common Causes</h3>",
        "<ul>",
        "  <li><strong>Expired session:</strong> Refresh the page or sign in again.</li>",
        "  <li><strong>Incomplete information:</strong> Double-check that all required fields are filled accurately.</li>",
        "</ul>",
        "<h3>How to Resolve</h3>",
        "<ol>",
        "  <li>Review the current status in your account dashboard.</li>",
        "  <li>Retry the action with valid information.</li>",
        "</ol>",
      ].join("\n"),
    },
  ],
};

const HTML_SNIPPETS = {
  id: [
    { label: "H3", snippet: "\n<h3>Subjudul</h3>\n" },
    { label: "Paragraf", snippet: "\n<p>Tulis penjelasan di sini.</p>\n" },
    {
      label: "Langkah (OL)",
      snippet: "\n<ol>\n  <li>Langkah pertama</li>\n  <li>Langkah kedua</li>\n</ol>\n",
    },
    {
      label: "Daftar (UL)",
      snippet: "\n<ul>\n  <li><strong>Poin:</strong> penjelasan</li>\n</ul>\n",
    },
    {
      label: "Catatan",
      snippet: "\n<blockquote><strong>Catatan Penting:</strong> Tulis informasi penting di sini.</blockquote>\n",
    },
    { label: "Tautan", snippet: ' <a href="/auth/register">Teks Tautan</a> ' },
  ],
  en: [
    { label: "H3", snippet: "\n<h3>Subheading</h3>\n" },
    { label: "Paragraph", snippet: "\n<p>Write your explanation here.</p>\n" },
    {
      label: "Steps (OL)",
      snippet: "\n<ol>\n  <li>First step</li>\n  <li>Second step</li>\n</ol>\n",
    },
    {
      label: "List (UL)",
      snippet: "\n<ul>\n  <li><strong>Point:</strong> explanation</li>\n</ul>\n",
    },
    {
      label: "Note",
      snippet: "\n<blockquote><strong>Important Note:</strong> Write important information here.</blockquote>\n",
    },
    { label: "Link", snippet: ' <a href="/auth/register">Link Text</a> ' },
  ],
};

const hydrateRelativeImages = (html) =>
  String(html || "").replace(
    /<img([^>]*?)src="(\/[^"]+)"([^>]*?)>/gi,
    (_m, before, src, after) => `<img${before}src="${resolveAssetUrl(src)}"${after}>`
  );

const normalizeSavedHtml = (html) => {
  const cleaned = String(html || "").trim();
  if (!cleaned || cleaned === "<br>" || cleaned === "<p><br></p>" || cleaned === "<p></p>") {
    return "";
  }
  return cleaned;
};

export default function HelpArticleRichEditor({
  value = "",
  onChange,
  editorLang = "id",
  uiIsId = true,
  onUploadError,
}) {
  const [viewMode, setViewMode] = useState("visual"); // "visual" | "html" | "preview"
  const [uploadingImage, setUploadingImage] = useState(false);
  const [linkPopoverOpen, setLinkPopoverOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState("/auth/register");
  const [linkText, setLinkText] = useState("");
  const [templatesOpen, setTemplatesOpen] = useState(false);

  const visualRef = useRef(null);
  const textareaRef = useRef(null);
  const fileInputRef = useRef(null);
  const savedRangeRef = useRef(null);
  const lastSyncedValueRef = useRef(null);

  // Sync external value changes into contentEditable without breaking typing caret
  useEffect(() => {
    if (viewMode !== "visual") return;
    const el = visualRef.current;
    if (!el) return;
    const incoming = String(value || "");
    if (lastSyncedValueRef.current !== incoming) {
      el.innerHTML = hydrateRelativeImages(incoming);
      lastSyncedValueRef.current = incoming;
    }
  }, [value, viewMode, editorLang]);

  // Reset sync tracker when leaving visual mode so re-entering refreshes cleanly
  useEffect(() => {
    if (viewMode !== "visual") {
      lastSyncedValueRef.current = null;
    }
  }, [viewMode]);

  const emitVisualHtml = () => {
    const el = visualRef.current;
    if (!el) return;
    const nextHtml = normalizeSavedHtml(el.innerHTML);
    lastSyncedValueRef.current = nextHtml;
    onChange?.(nextHtml);
  };

  const saveSelection = () => {
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0) {
      const range = sel.getRangeAt(0);
      if (visualRef.current && visualRef.current.contains(range.commonAncestorContainer)) {
        savedRangeRef.current = range.cloneRange();
      }
    }
  };

  const restoreSelection = () => {
    const el = visualRef.current;
    if (!el) return;
    el.focus();
    const sel = window.getSelection();
    if (sel && savedRangeRef.current) {
      sel.removeAllRanges();
      sel.addRange(savedRangeRef.current);
    }
  };

  const execVisualCommand = (command, arg = null) => {
    if (viewMode !== "visual") return;
    restoreSelection();
    try {
      document.execCommand(command, false, arg);
    } catch {
      // Fallback ignored if unsupported by browser
    }
    saveSelection();
    emitVisualHtml();
  };

  const insertHtmlIntoVisual = (htmlSnippet) => {
    restoreSelection();
    try {
      document.execCommand("insertHTML", false, htmlSnippet);
    } catch {
      if (visualRef.current) {
        visualRef.current.innerHTML += htmlSnippet;
      }
    }
    saveSelection();
    emitVisualHtml();
  };

  const insertHtmlAtTextareaCursor = (snippet) => {
    const textarea = textareaRef.current;
    const current = String(value || "");
    if (textarea) {
      const start = textarea.selectionStart ?? current.length;
      const end = textarea.selectionEnd ?? start;
      const next = `${current.slice(0, start)}${snippet}${current.slice(end)}`;
      onChange?.(next);
      requestAnimationFrame(() => {
        textarea.focus();
        const nextPos = start + snippet.length;
        textarea.setSelectionRange(nextPos, nextPos);
      });
      return;
    }
    onChange?.(`${current}${snippet}`);
  };

  const handleInsertNote = () => {
    const noteHtml =
      editorLang === "id"
        ? `<blockquote><strong>Catatan Penting:</strong> Tulis informasi penting di sini.</blockquote><p><br></p>`
        : `<blockquote><strong>Important Note:</strong> Write important information here.</blockquote><p><br></p>`;
    if (viewMode === "visual") {
      insertHtmlIntoVisual(noteHtml);
    } else {
      insertHtmlAtTextareaCursor(`\n${noteHtml}\n`);
    }
  };

  const openLinkPopover = () => {
    saveSelection();
    const sel = window.getSelection();
    const selectedText = sel ? sel.toString().trim() : "";
    setLinkText(selectedText);
    setLinkUrl("/auth/register");
    setLinkPopoverOpen(true);
  };

  const handleConfirmInsertLink = () => {
    const cleanUrl = String(linkUrl || "").trim();
    if (!cleanUrl) {
      setLinkPopoverOpen(false);
      return;
    }
    const label =
      String(linkText || "").trim() ||
      (editorLang === "id" ? "Buka Tautan" : "Open Link");
    const safeHref = cleanUrl.replace(/"/g, "&quot;");
    const safeLabel = label.replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const anchorHtml = `<a href="${safeHref}">${safeLabel}</a> `;

    setLinkPopoverOpen(false);
    if (viewMode === "visual") {
      insertHtmlIntoVisual(anchorHtml);
    } else {
      insertHtmlAtTextareaCursor(anchorHtml);
    }
  };

  const handleUploadImage = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const allowed = ["image/jpeg", "image/png", "image/webp"];
    if (!allowed.includes(file.type)) {
      onUploadError?.(
        uiIsId
          ? "Format gambar harus JPG, PNG, atau WebP."
          : "Image format must be JPG, PNG, or WebP."
      );
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      onUploadError?.(
        uiIsId ? "Ukuran gambar maksimal 5MB." : "Maximum image size is 5MB."
      );
      return;
    }

    setUploadingImage(true);
    try {
      const uploaded = await uploadAdminImage(file);
      const imageUrl = String(uploaded?.url || "").trim();
      if (!imageUrl) {
        throw new Error(
          uiIsId ? "Gagal mendapatkan URL gambar." : "Upload did not return an image URL."
        );
      }
      const altText =
        file.name
          .replace(/\.[^.]+$/, "")
          .replace(/[_-]+/g, " ")
          .trim() || "Panduan TP Preneurs";
      const safeAlt = altText.replace(/"/g, "&quot;").replace(/</g, "&lt;");
      const resolvedSrc = viewMode === "visual" ? resolveAssetUrl(imageUrl) : imageUrl;
      const figureHtml = `<figure><img src="${resolvedSrc}" alt="${safeAlt}" /><figcaption>${safeAlt}</figcaption></figure><p><br></p>`;

      if (viewMode === "visual") {
        insertHtmlIntoVisual(figureHtml);
      } else {
        insertHtmlAtTextareaCursor(
          `\n<figure>\n  <img src="${imageUrl}" alt="${safeAlt}" />\n  <figcaption>${safeAlt}</figcaption>\n</figure>\n`
        );
      }
    } catch (err) {
      onUploadError?.(
        err?.response?.data?.message ||
          err?.message ||
          (uiIsId ? "Gagal mengunggah gambar panduan." : "Failed to upload guide image.")
      );
    } finally {
      setUploadingImage(false);
    }
  };

  const handleApplyTemplate = (templateHtml) => {
    const plain = stripHtmlToPlainText(value);
    if (plain.length > 0) {
      const ok = window.confirm(
        uiIsId
          ? "Ganti isi editor bahasa ini dengan template pilihan?"
          : "Replace current content in this language tab with the selected template?"
      );
      if (!ok) return;
    }
    setTemplatesOpen(false);
    lastSyncedValueRef.current = null;
    onChange?.(templateHtml);
    if (viewMode === "preview") setViewMode("visual");
  };

  const plainStats = useMemo(() => {
    const plain = stripHtmlToPlainText(value);
    const words = plain ? plain.split(/\s+/).filter(Boolean).length : 0;
    const readMins = words > 0 ? Math.max(1, Math.ceil(words / 180)) : 0;
    return { chars: plain.length, words, readMins };
  }, [value]);

  const sanitizedPreview = useMemo(() => {
    return hydrateRelativeImages(sanitizeRichTextHtml(value || ""));
  }, [value]);

  const templates = QUICK_TEMPLATES[editorLang] || QUICK_TEMPLATES.id;
  const snippets = HTML_SNIPPETS[editorLang] || HTML_SNIPPETS.id;

  return (
    <div className="hc-editor-shell overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
      {/* Top Mode Switcher + Template Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-800 dark:bg-slate-800/70">
        <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white p-0.5 dark:border-slate-700 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => setViewMode("visual")}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-bold transition ${
              viewMode === "visual"
                ? "hc-lang-pill-active"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-300"
            }`}
          >
            <Pilcrow className="h-3.5 w-3.5" />
            <span>{uiIsId ? "Visual" : "Visual"}</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode("html")}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-bold transition ${
              viewMode === "html"
                ? "hc-lang-pill-active"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-300"
            }`}
          >
            <Code2 className="h-3.5 w-3.5" />
            <span>HTML</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode("preview")}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-bold transition ${
              viewMode === "preview"
                ? "hc-btn-primary"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-300"
            }`}
          >
            <Eye className="h-3.5 w-3.5" />
            <span>{uiIsId ? "Pratinjau" : "Preview"}</span>
          </button>
        </div>

        {/* Quick Templates Dropdown */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setTemplatesOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-bold text-slate-700 transition hover:border-[#fe6f05] hover:text-[#fe6f05] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#fe6f05]" />
            <span>{uiIsId ? "Template Cepat" : "Quick Templates"}</span>
          </button>
          {templatesOpen ? (
            <div className="absolute right-0 top-full z-30 mt-1.5 w-64 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-slate-700 dark:bg-slate-900">
              {templates.map((tpl) => (
                <button
                  key={tpl.key}
                  type="button"
                  onClick={() => handleApplyTemplate(tpl.html)}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <FileCode2 className="h-3.5 w-3.5 shrink-0 text-[#034c85] dark:text-sky-400" />
                  <span>{tpl.label}</span>
                </button>
              ))}
            </div>
          ) : null}
        </div>
      </div>

      {/* Formatting Toolbar (Visual vs HTML) */}
      {viewMode === "visual" ? (
        <div className="flex flex-wrap items-center gap-1 border-b border-slate-200 bg-white px-3 py-2 dark:border-slate-800 dark:bg-slate-900">
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execVisualCommand("bold")}
            title="Bold (Ctrl+B)"
            className="hc-tool-btn"
          >
            <Bold className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execVisualCommand("italic")}
            title="Italic (Ctrl+I)"
            className="hc-tool-btn"
          >
            <Italic className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execVisualCommand("underline")}
            title="Underline (Ctrl+U)"
            className="hc-tool-btn"
          >
            <Underline className="h-3.5 w-3.5" />
          </button>

          <span className="mx-1 h-4 w-px bg-slate-200 dark:bg-slate-700" />

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execVisualCommand("formatBlock", "H2")}
            title={uiIsId ? "Judul Bagian (H2)" : "Section Heading (H2)"}
            className="hc-tool-btn"
          >
            <Heading2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execVisualCommand("formatBlock", "H3")}
            title={uiIsId ? "Subjudul (H3)" : "Subheading (H3)"}
            className="hc-tool-btn"
          >
            <Heading3 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execVisualCommand("formatBlock", "P")}
            title={uiIsId ? "Paragraf Normal" : "Normal Paragraph"}
            className="hc-tool-btn"
          >
            <Pilcrow className="h-3.5 w-3.5" />
          </button>

          <span className="mx-1 h-4 w-px bg-slate-200 dark:bg-slate-700" />

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execVisualCommand("insertOrderedList")}
            title={uiIsId ? "Daftar Bernomor (Langkah)" : "Numbered Steps"}
            className="hc-tool-btn"
          >
            <ListOrdered className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execVisualCommand("insertUnorderedList")}
            title={uiIsId ? "Daftar Poin (Bullet)" : "Bullet List"}
            className="hc-tool-btn"
          >
            <List className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={handleInsertNote}
            title={uiIsId ? "Sisipkan Kotak Catatan Penting" : "Insert Important Note Box"}
            className="hc-tool-btn gap-1 px-2"
          >
            <Quote className="h-3.5 w-3.5 text-[#fe6f05]" />
            <span className="text-[11px] font-semibold">
              {uiIsId ? "Catatan" : "Note"}
            </span>
          </button>

          <span className="mx-1 h-4 w-px bg-slate-200 dark:bg-slate-700" />

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={openLinkPopover}
            title={uiIsId ? "Sisipkan Tautan" : "Insert Link"}
            className="hc-tool-btn gap-1 px-2"
          >
            <Link2 className="h-3.5 w-3.5" />
            <span className="text-[11px] font-semibold">{uiIsId ? "Tautan" : "Link"}</span>
          </button>

          <button
            type="button"
            disabled={uploadingImage}
            onClick={() => {
              saveSelection();
              fileInputRef.current?.click();
            }}
            title={
              uiIsId
                ? "Unggah gambar panduan (PNG/JPG/WebP maks. 5MB, tersimpan di database)"
                : "Upload guide image (PNG/JPG/WebP max 5MB, persisted to database)"
            }
            className="inline-flex h-7 items-center gap-1 rounded-md border border-[#034c85]/40 bg-[#034c85]/10 px-2.5 text-[11px] font-bold text-[#034c85] transition hover:bg-[#034c85]/20 dark:border-sky-500/40 dark:bg-sky-950/50 dark:text-sky-300 disabled:opacity-60"
          >
            {uploadingImage ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <ImageIcon className="h-3.5 w-3.5" />
            )}
            <span>
              {uploadingImage
                ? uiIsId
                  ? "Mengunggah..."
                  : "Uploading..."
                : uiIsId
                  ? "Gambar"
                  : "Image"}
            </span>
          </button>

          <span className="mx-1 h-4 w-px bg-slate-200 dark:bg-slate-700" />

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execVisualCommand("undo")}
            title="Undo"
            className="hc-tool-btn"
          >
            <Undo2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execVisualCommand("redo")}
            title="Redo"
            className="hc-tool-btn"
          >
            <Redo2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execVisualCommand("removeFormat")}
            title={uiIsId ? "Bersihkan Format" : "Clear Formatting"}
            className="hc-tool-btn"
          >
            <RemoveFormatting className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : viewMode === "html" ? (
        <div className="flex flex-wrap items-center gap-1 border-b border-slate-200 bg-white px-3 py-2 dark:border-slate-800 dark:bg-slate-900">
          {snippets.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => insertHtmlAtTextareaCursor(item.snippet)}
              className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-semibold text-slate-600 hover:border-[#034c85] hover:text-[#034c85] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
            >
              + {item.label}
            </button>
          ))}
          <button
            type="button"
            disabled={uploadingImage}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex h-7 items-center gap-1 rounded-md border border-[#034c85]/40 bg-[#034c85]/10 px-2.5 text-[11px] font-bold text-[#034c85] hover:bg-[#034c85]/20 dark:border-sky-500/40 dark:bg-sky-950/50 dark:text-sky-300 disabled:opacity-60"
          >
            {uploadingImage ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <ImageIcon className="h-3.5 w-3.5" />
            )}
            <span>{uiIsId ? "+ Gambar" : "+ Image"}</span>
          </button>
        </div>
      ) : null}

      {/* Hidden File Input for DB-persisted Image Upload */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={handleUploadImage}
        className="hidden"
      />

      {/* Inline Insert Link Bar (no browser prompt) */}
      {linkPopoverOpen ? (
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 bg-sky-50/70 px-3 py-2.5 dark:border-slate-800 dark:bg-slate-800/80">
          <input
            type="text"
            value={linkText}
            onChange={(e) => setLinkText(e.target.value)}
            placeholder={uiIsId ? "Teks tautan (mis. Daftar Sekarang)" : "Link text (e.g. Register Now)"}
            className="min-w-[160px] flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
          <input
            type="text"
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            placeholder="/auth/register atau https://..."
            className="min-w-[180px] flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
          <button
            type="button"
            onClick={handleConfirmInsertLink}
            className="hc-btn-navy rounded-lg px-3 py-1.5 text-xs font-bold text-white"
          >
            {uiIsId ? "Sisipkan" : "Insert"}
          </button>
          <button
            type="button"
            onClick={() => setLinkPopoverOpen(false)}
            className="rounded-lg p-1 text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : null}

      {/* Editor Body */}
      {viewMode === "visual" ? (
        <div
          ref={visualRef}
          contentEditable
          suppressContentEditableWarning
          onInput={emitVisualHtml}
          onBlur={saveSelection}
          onKeyUp={saveSelection}
          onMouseUp={saveSelection}
          data-placeholder={
            editorLang === "id"
              ? "Mulai tulis panduan di sini seperti di dokumen biasa... Gunakan toolbar di atas untuk subjudul, daftar langkah, catatan, tautan, atau unggah gambar."
              : "Start writing your guide here... Use the toolbar above for headings, numbered steps, callout notes, links, or image uploads."
          }
          className="hc-wysiwyg-canvas tphc-article-body min-h-[360px] max-h-[600px] overflow-y-auto px-5 py-4 text-sm outline-none"
        />
      ) : viewMode === "html" ? (
        <textarea
          ref={textareaRef}
          rows={16}
          value={value}
          onChange={(e) => onChange?.(e.target.value)}
          placeholder={
            editorLang === "id"
              ? "<p>Tulis konten HTML panduan di sini...</p>"
              : "<p>Write HTML guide content here...</p>"
          }
          className="block min-h-[360px] w-full resize-y bg-slate-50 p-4 font-mono text-xs leading-relaxed text-slate-900 outline-none dark:bg-slate-950 dark:text-slate-100"
        />
      ) : (
        <div className="hc-preview-html tphc-article-body min-h-[360px] max-h-[600px] overflow-y-auto bg-white px-6 py-5 dark:bg-slate-950">
          {sanitizedPreview ? (
            <div dangerouslySetInnerHTML={{ __html: sanitizedPreview }} />
          ) : (
            <p className="text-xs italic text-slate-400">
              {uiIsId
                ? "Belum ada isi artikel untuk dipratinjau."
                : "No article content yet to preview."}
            </p>
          )}
        </div>
      )}

      {/* Footer Word Count & Reading Time */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-3.5 py-2 text-[11px] font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400">
        <span>
          {uiIsId
            ? `${plainStats.words} kata · ${plainStats.chars} karakter${
                plainStats.readMins > 0 ? ` · ~${plainStats.readMins} menit baca` : ""
              }`
            : `${plainStats.words} words · ${plainStats.chars} chars${
                plainStats.readMins > 0 ? ` · ~${plainStats.readMins} min read` : ""
              }`}
        </span>
        <span>
          {uiIsId
            ? "Gambar disimpan persisten di database (PNG/JPG/WebP maks. 5MB)"
            : "Images are persisted to database (PNG/JPG/WebP max 5MB)"}
        </span>
      </div>
    </div>
  );
}
