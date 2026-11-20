const ALLOWED_TAGS = new Set([
  "p",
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

  return withoutExecutableContent.replace(
    /<\/?([a-z][a-z0-9-]*)\b([^>]*)>/gi,
    (original, rawTag: string, rawAttributes: string) => {
      const tag = rawTag.toLowerCase();
      if (!ALLOWED_TAGS.has(tag)) return "";
      if (tag === "br") return "<br>";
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
        const safeHref = safeUrl(href);
        return safeHref
          ? `<a href="${escapeAttribute(safeHref)}" target="_blank" rel="noopener noreferrer">`
          : "<span>";
      }
      if (tag === "a" && original.startsWith("</")) return "</span>";
      return original.startsWith("</") ? `</${tag}>` : `<${tag}>`;
    },
  );
}

export function hasUncaptionedImages(html: string): boolean {
  if (typeof DOMParser === "undefined") return false;
  const document = new DOMParser().parseFromString(html, "text/html");
  return Array.from(document.querySelectorAll("img")).some((image) => {
    const figure = image.closest("figure");
    return !figure || !figure.querySelector("figcaption")?.textContent?.trim();
  });
}
