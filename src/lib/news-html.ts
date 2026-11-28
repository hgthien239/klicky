import type { NewsHeading } from "@/components/NewsArticleToc";

const ALLOWED_TAGS = new Set([
  "p",
  "div",
  "br",
  "h1",
  "h2",
  "h3",
  "h4",
  "strong",
  "b",
  "em",
  "i",
  "u",
  "ul",
  "ol",
  "li",
  "blockquote",
  "figure",
  "figcaption",
  "img",
  "a",
]);

function safeUrl(value: string) {
  const trimmed = value.trim();
  return /^https:\/\//i.test(trimmed) ? trimmed : "";
}

function safeLinkUrl(value: string) {
  const trimmed = value.trim();
  return /^(https?:\/\/|mailto:)/i.test(trimmed) ? trimmed : "";
}

function escapeAttribute(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export function sanitizeNewsHtml(input: string): string {
  const withoutExecutableContent = input
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(
      /<(script|style|iframe|object|svg|math)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,
      "",
    );

  let safeAnchorOpen = false;
  return withoutExecutableContent.replace(
    /<\/?([a-z][a-z0-9-]*)\b([^>]*)>/gi,
    (original, rawTag: string, rawAttributes: string) => {
      const tag = rawTag.toLowerCase();
      if (!ALLOWED_TAGS.has(tag)) return "";
      if (tag === "br") return "<br>";
      if (tag === "div") return original.startsWith("</") ? "</p>" : "<p>";
      if (tag === "img") {
        const source =
          rawAttributes.match(/\bsrc\s*=\s*(["'])(.*?)\1/i)?.[2] ?? "";
        const alt =
          rawAttributes.match(/\balt\s*=\s*(["'])(.*?)\1/i)?.[2] ?? "";
        const safeSource = safeUrl(source);
        return safeSource
          ? `<img src="${escapeAttribute(safeSource)}" alt="${escapeAttribute(alt)}">`
          : "";
      }
      if (tag === "a" && !original.startsWith("</")) {
        const href =
          rawAttributes.match(/\bhref\s*=\s*(["'])(.*?)\1/i)?.[2] ?? "";
        const safeHref = safeLinkUrl(href);
        safeAnchorOpen = Boolean(safeHref);
        return safeHref
          ? `<a href="${escapeAttribute(safeHref)}" target="_blank" rel="noopener noreferrer">`
          : "<span>";
      }
      if (tag === "a" && original.startsWith("</")) {
        const closeTag = safeAnchorOpen ? "</a>" : "</span>";
        safeAnchorOpen = false;
        return closeTag;
      }
      return original.startsWith("</") ? `</${tag}>` : `<${tag}>`;
    },
  );
}

export function prepareNewsArticleContent(input: string): {
  html: string;
  headings: NewsHeading[];
} {
  const headings: NewsHeading[] = [];
  const usedIds = new Map<string, number>();
  const html = sanitizeNewsHtml(input).replace(
    /<h([2-4])>([\s\S]*?)<\/h\1>/gi,
    (_match, rawLevel: string, content: string) => {
      const title = content
        .replace(/<[^>]*>/g, " ")
        .replace(/&#(x[\da-f]+|\d+);/gi, (_entity, code: string) => {
          const value =
            code[0].toLowerCase() === "x"
              ? Number.parseInt(code.slice(1), 16)
              : Number.parseInt(code, 10);
          return Number.isInteger(value) && value >= 0 && value <= 0x10ffff
            ? String.fromCodePoint(value)
            : "";
        })
        .replace(/&nbsp;/gi, " ")
        .replace(/&amp;/gi, "&")
        .replace(/&lt;/gi, "<")
        .replace(/&gt;/gi, ">")
        .replace(/&quot;/gi, '"')
        .replace(/&#39;/gi, "'")
        .replace(/\s+/g, " ")
        .trim();
      const baseId =
        title
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .toLowerCase()
          .replace(/đ/g, "d")
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "") || `section-${headings.length + 1}`;
      const duplicateCount = usedIds.get(baseId) ?? 0;
      usedIds.set(baseId, duplicateCount + 1);
      const id = duplicateCount ? `${baseId}-${duplicateCount + 1}` : baseId;
      const level = Number(rawLevel);
      headings.push({ id, title, level });
      return `<h${level} id="${id}">${content}</h${level}>`;
    },
  );

  return { html, headings };
}

export function hasUncaptionedImages(html: string): boolean {
  if (typeof DOMParser === "undefined") return false;
  const document = new DOMParser().parseFromString(html, "text/html");
  return Array.from(document.querySelectorAll("img")).some((image) => {
    const figure = image.closest("figure");
    return !figure || !figure.querySelector("figcaption")?.textContent?.trim();
  });
}
