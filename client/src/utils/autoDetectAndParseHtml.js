/**
 * autoDetectAndParseHtml.js
 * Utility to auto-detect, decode, normalize, and format HTML markup tags
 * in rich legal documents (Privacy Policy, Terms & Conditions, and Storefront pages).
 *
 * Automatically converts entity-encoded HTML (&lt;h2&gt;, &lt;p&gt;, &lt;strong&gt;, etc.)
 * or typed/pasted raw HTML strings into live rendered, sanitized HTML elements.
 */

import { sanitizeRichTextHtml } from "./sanitizeRichTextHtml.js";

const KNOWN_HTML_TAGS_PATTERN =
  /<\/?(?:h[1-6]|p|strong|b|em|i|u|ul|ol|li|a|br|div|span|blockquote|hr|table|tr|td|th)\b/i;

const ENTITY_ENCODED_TAGS_PATTERN =
  /&lt;\/?(?:h[1-6]|p|strong|b|em|i|u|ul|ol|li|a|br|div|span|blockquote|hr|table|tr|td|th)\b/i;

/**
 * Checks whether the given string contains entity-encoded HTML tags (&lt;h2, &lt;p, etc.)
 */
export function isEntityEncodedHtml(str) {
  if (!str || typeof str !== "string") return false;
  return ENTITY_ENCODED_TAGS_PATTERN.test(str);
}

/**
 * Checks whether the given string contains actual HTML tags (<h2, <p, etc.)
 */
export function hasHtmlMarkup(str) {
  if (!str || typeof str !== "string") return false;
  return KNOWN_HTML_TAGS_PATTERN.test(str);
}

/**
 * Recursively decodes HTML entities into real characters up to a safe depth limit.
 */
export function decodeHtmlEntities(str) {
  if (!str || typeof str !== "string") return "";
  let decoded = str;
  let previous = "";
  let iterations = 0;

  while (decoded !== previous && iterations < 5) {
    previous = decoded;
    // Decode HTML entities
    decoded = decoded
      .replace(/&lt;/gi, "<")
      .replace(/&gt;/gi, ">")
      .replace(/&quot;/gi, '"')
      .replace(/&#39;/gi, "'")
      .replace(/&amp;/gi, "&");

    iterations++;
    // If no more encoded tags remain, stop early
    if (!isEntityEncodedHtml(decoded)) break;
  }

  return decoded;
}

/**
 * Normalizes messy contentEditable HTML:
 * - Strips clashing inline style/class attributes from block/inline text tags
 * - Removes empty headings/paragraphs/divs (eliminating double borders and giant gaps)
 * - Auto-demotes long multi-sentence body paragraphs accidentally wrapped in <h1>/<h2>/<h3> back into <p>
 */
export function normalizeRichPolicyHtml(rawHtml) {
  let html = String(rawHtml ?? "").trim();
  if (!html) return "";

  html = html.replace(
    /<(h[1-6]|p|div|span|ul|ol|li|strong|b|em|i|u)\b[^>]*>/gi,
    (_match, tag) => `<${String(tag).toLowerCase()}>`
  );

  html = html
    .replace(/<h[1-6]>(?:\s|&nbsp;|<br\s*\/?>)*<\/h[1-6]>/gi, "")
    .replace(/<p>(?:\s|&nbsp;|<br\s*\/?>)*<\/p>/gi, "")
    .replace(/<div>(?:\s|&nbsp;|<br\s*\/?>)*<\/div>/gi, "")
    .replace(/(<br\s*\/?>\s*){2,}/gi, "<br/>");

  html = html.replace(/<(h[1-4])>([\s\S]*?)<\/\1>/gi, (fullMatch, _tag, innerHtml) => {
    const plain = String(innerHtml)
      .replace(/<[^>]*>/g, " ")
      .replace(/&nbsp;/gi, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (!plain) return "";
    const sentenceCount = plain
      .split(/[.!?]+/)
      .filter((part) => part.trim().length > 4).length;
    if (plain.length > 90 || sentenceCount >= 2 || /:\s*$/.test(plain)) {
      return `<p>${innerHtml}</p>`;
    }
    return fullMatch;
  });

  // Unwrap whole-paragraph <strong>/<b> tags
  html = html.replace(
    /<p>\s*<(strong|b)>([\s\S]*?)<\/\1>\s*<\/p>/gi,
    (fullMatch, _tag, innerHtml) => {
      const plain = String(innerHtml).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
      if (plain.length > 55) return `<p>${innerHtml}</p>`;
      return fullMatch;
    }
  );

  // Clean whole-list-item <li><strong>Label: description</strong></li> -> <li><strong>Label:</strong> description</li>
  html = html.replace(
    /<li>\s*<(strong|b)>([\s\S]*?)<\/\1>\s*<\/li>/gi,
    (fullMatch, _tag, innerHtml) => {
      const plain = String(innerHtml).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
      if (plain.length <= 55) return fullMatch;
      const colonIdx = String(innerHtml).indexOf(":");
      if (colonIdx > 0 && colonIdx < 60 && !String(innerHtml).slice(0, colonIdx).includes("<")) {
        const label = String(innerHtml).slice(0, colonIdx + 1);
        const rest = String(innerHtml).slice(colonIdx + 1).trim();
        return `<li><strong>${label}</strong> ${rest}</li>`;
      }
      return `<li>${innerHtml}</li>`;
    }
  );

  // Strip stray <strong>/<b> wrapping across block boundaries
  html = html.replace(/<(strong|b)>(?=\s*<(?:p|h[1-6]|ul|ol|li|div)\b)/gi, "");
  html = html.replace(/(<\/(?:p|h[1-6]|ul|ol|li|div)>)\s*<\/(?:strong|b)>/gi, "$1");

  html = html.replace(/support@tppreneurs\.com/gi, "tppreneurs@gmail.com");

  return html.trim();
}

/**
 * Auto-detects and parses HTML content:
 * 1. Automatically decodes entity-encoded tags (&lt;h2&gt; -> <h2>).
 * 2. If valid HTML is detected, sanitizes, normalizes broken headings/gaps, and returns clean HTML.
 * 3. If raw plain text without tags is passed, formats into clean <p> blocks.
 */
export function autoDetectAndParseHtml(raw) {
  if (raw === null || raw === undefined) return "";
  let text = String(raw).trim();
  if (!text) return "";

  // 1. If content is entity-encoded HTML, decode it first
  if (isEntityEncodedHtml(text)) {
    text = decodeHtmlEntities(text);
  }

  // 2. If content has HTML markup, sanitize + normalize and return
  if (hasHtmlMarkup(text)) {
    return normalizeRichPolicyHtml(sanitizeRichTextHtml(text));
  }

  // 3. Fallback for plain text: wrap paragraphs in <p> tags
  const paragraphs = text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  if (paragraphs.length > 0) {
    const formatted = paragraphs
      .map((p) => `<p>${p.replace(/\n/g, "<br/>")}</p>`)
      .join("");
    return normalizeRichPolicyHtml(sanitizeRichTextHtml(formatted));
  }

  return normalizeRichPolicyHtml(sanitizeRichTextHtml(text));
}

/**
 * Formats/beautifies an HTML string for the Code View / Source Editor
 * so that each block tag starts on a clean new line.
 */
export function formatHtmlForSourceView(html) {
  if (!html || typeof html !== "string") return "";
  let formatted = autoDetectAndParseHtml(html);

  // Add line breaks after major block closing tags
  formatted = formatted
    .replace(/(<\/(?:h[1-6]|p|ul|ol|blockquote)>)/gi, "$1\n\n")
    .replace(/(<\/li>)/gi, "$1\n")
    .replace(/(<br\s*\/?>)/gi, "$1\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  return formatted;
}

export default autoDetectAndParseHtml;

