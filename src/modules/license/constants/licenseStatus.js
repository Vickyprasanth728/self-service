export const LICENSE_STATUS = {
  ACTIVE: "ACTIVE",
  PENDING: "PENDING",
  EXPIRED: "EXPIRED",
  REVOKED: "REVOKED"
};

export const REMOTE_STATUS = {
  APPROVED: "Approved",
  PENDING: "Pending",
  EXPIRED: "Expired",
  REVOKED: "Revoked",
  NOT_FOUND: "NotFound"
};

/**
 * Normalize remote / local status labels to a comparable form.
 * ACTIVE / APPROVED / Approved → approved
 */
export const normalizeStatusLabel = (status) => {
  const raw = String(status ?? "")
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, "");

  if (!raw) return "";
  if (raw === "active" || raw === "approved") return "approved";
  if (raw === "pending" || raw === "notapproved") return "pending";
  if (raw === "expired") return "expired";
  if (raw === "revoked") return "revoked";
  if (raw === "notfound" || raw === "not_found") return "notfound";
  return raw;
};

export const isApprovedStatus = (status) => normalizeStatusLabel(status) === "approved";

export const AUDIT_ACTIONS = {
  VERIFY: "VERIFY",
  NEW: "NEW",
  NEW_RETRY: "NEW_RETRY",
  RENEW: "RENEW",
  ACTIVATION_CHECK_STATUS: "ACTIVATION_CHECK_STATUS",
  ACTIVATION_REQUEST: "ACTIVATION_REQUEST"
};
