/**
 * Expiry is date-only YYYY-MM-DD, compared in UTC.
 * Expired if expiry < today UTC.
 */
export const parseExpiryDate = (value) => {
  const raw = String(value || "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return null;
  return raw;
};

export const todayUtcYmd = () => {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, "0");
  const d = String(now.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

export const isExpiryBeforeTodayUtc = (expiryYmd) => {
  const expiry = parseExpiryDate(expiryYmd);
  if (!expiry) return true;
  return expiry < todayUtcYmd();
};

export const assertExpiryValid = (expiryYmd) => {
  const expiry = parseExpiryDate(expiryYmd);
  if (!expiry) {
    return { ok: false, codeKey: "LICENSE_EXPIRY_MISSING" };
  }
  if (isExpiryBeforeTodayUtc(expiry)) {
    return { ok: false, codeKey: "LICENSE_EXPIRED" };
  }
  return { ok: true, expiry };
};
