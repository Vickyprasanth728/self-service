/**
 * Legacy 2CQR log line format (matches ServLog / ErrLog samples).
 * Outer: ( DD-MM-YYYY HH:mm:ss )
 * Inline (SENT/RCVD): (DD-MM-YYYY HH:mm:ss)
 */

const pad2 = (n) => String(n).padStart(2, "0");

export const formatLegacyDate = (date = new Date()) => {
  const d = date instanceof Date ? date : new Date(date);
  return `${pad2(d.getDate())}-${pad2(d.getMonth() + 1)}-${d.getFullYear()} ${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
};

/** `( 15-04-2024 13:34:42 )` */
export const formatLegacyPrefix = (date = new Date()) => `( ${formatLegacyDate(date)} )`;

/** `(15-04-2024 13:34:42)` — used inside SENT/RCVD lines */
export const formatLegacyInline = (date = new Date()) => `(${formatLegacyDate(date)})`;

/** `2026_04` month folder key under logs/ */
export const getLogMonthKey = (date = new Date()) => {
  const d = date instanceof Date ? date : new Date(date);
  return `${d.getFullYear()}_${pad2(d.getMonth() + 1)}`;
};

export const buildPrefixedLine = (message, date = new Date()) =>
  `${formatLegacyPrefix(date)} - ${String(message ?? "").replace(/\r?\n/g, " ")}`;

export const buildSentLine = (payload, date = new Date()) =>
  `${formatLegacyPrefix(date)} - SENT: ${formatLegacyInline(date)} ${String(payload ?? "")}`;

export const buildReceivedLine = (payload, date = new Date()) =>
  `${formatLegacyPrefix(date)} - RCVD: ${formatLegacyInline(date)} ${String(payload ?? "")}`;

export const LEGACY_SEPARATOR =
  "----------------------------------------------------------------------------------";
