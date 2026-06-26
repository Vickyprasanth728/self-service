const NAMED_HTML_ENTITIES = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " "
};

/**
 * Decode HTML entities so PDF/export show the same readable text as stored values.
 * Handles numeric entities (&#124;, &#x7C;) and common named entities (&amp;, &quot;).
 */
export const decodeHtmlEntities = (value) => {
  if (value === null || value === undefined) {
    return "";
  }

  return String(value).replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (match, entity) => {
    if (entity.startsWith("#x") || entity.startsWith("#X")) {
      const codePoint = Number.parseInt(entity.slice(2), 16);
      return Number.isFinite(codePoint) ? String.fromCodePoint(codePoint) : match;
    }

    if (entity.startsWith("#")) {
      const codePoint = Number.parseInt(entity.slice(1), 10);
      return Number.isFinite(codePoint) ? String.fromCodePoint(codePoint) : match;
    }

    const named = NAMED_HTML_ENTITIES[entity.toLowerCase()];
    return named ?? match;
  });
};

/**
 * Normalize report cell text for PDF/export display.
 */
export const normalizeReportCellText = (value) => {
  if (value === null || value === undefined) {
    return "";
  }
  if (value instanceof Date) {
    return value.toISOString();
  }
  return decodeHtmlEntities(String(value)).normalize("NFC");
};
