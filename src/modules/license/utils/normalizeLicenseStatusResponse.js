import { normalizeStatusLabel, REMOTE_STATUS } from "../constants/licenseStatus.js";
import { LicenseError } from "./LicenseError.js";

/**
 * Map remote status API payload to a consistent shape and error for non-approved states.
 */
export const normalizeLicenseStatusResponse = (data) => {
  const root = data?.data && typeof data.data === "object" ? data.data : data || {};
  const signature = root.signature || data?.signature || null;
  const payload = signature?.payload || root.payload || root;

  const clientId = payload.client_id || payload.clientId || root.client_id || null;
  const softwareName = payload.software_name || payload.softwareName || root.software_name || null;
  const statusRaw = payload.status || root.status || "";
  const expiryDate = payload.expiry_date || payload.expiryDate || root.expiry_date || null;
  const softwareKey = payload.software_key || payload.softwareKey || root.software_key || null;
  const key = payload.key || root.key || root.activation_key || null;
  const licenseId = payload.license_id || payload.licenseId || root.license_id || null;
  const signedAt = payload.signed_at || payload.signedAt || null;

  const normalized = normalizeStatusLabel(statusRaw);

  return {
    signature,
    payload: {
      ...payload,
      client_id: clientId,
      software_name: softwareName,
      status: statusRaw || (normalized === "approved" ? REMOTE_STATUS.APPROVED : statusRaw),
      expiry_date: expiryDate,
      software_key: softwareKey,
      key,
      license_id: licenseId,
      signed_at: signedAt
    },
    normalizedStatus: normalized,
    clientId,
    softwareName,
    expiryDate,
    softwareKey,
    key,
    licenseId,
    signedAt
  };
};

export const throwForRemoteStatus = (normalizedStatus) => {
  switch (normalizedStatus) {
    case "notfound":
      throw new LicenseError("LICENSE_NOT_FOUND");
    case "pending":
      throw new LicenseError("LICENSE_PENDING_ACTIVATION");
    case "expired":
      throw new LicenseError("LICENSE_EXPIRED");
    case "revoked":
      throw new LicenseError("LICENSE_REVOKED");
    default:
      if (normalizedStatus !== "approved") {
        throw new LicenseError("LICENSE_PENDING_ACTIVATION");
      }
  }
};
