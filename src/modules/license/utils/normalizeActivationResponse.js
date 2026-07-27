import { LicenseError } from "./LicenseError.js";
import { LICENSE_STATUS } from "../constants/licenseStatus.js";

function unwrapPayload(data) {
  if (data?.data && typeof data.data === "object") {
    return data.data;
  }
  return data;
}

/**
 * Normalize decrypted activation-server response (ICS-compatible).
 * Must only be called AFTER unwrapLicenseMgmtResponse.
 */
export function normalizeActivationResponse(data) {
  if (!data || typeof data !== "object") {
    throw new LicenseError("ACTIVATION_SERVER_ERROR", {
      message: "Activation server returned an invalid response."
    });
  }

  if (data.success === false) {
    throw new LicenseError("ACTIVATION_SERVER_ERROR", {
      message: data.message || data.error || "Activation server rejected the request."
    });
  }

  const payload = unwrapPayload(data);
  const nestedPayload = payload?.signature?.payload || payload?.payload || payload;
  const status = String(
    nestedPayload?.status || payload.status || data.status || ""
  ).toUpperCase();

  const activated = Boolean(
    payload.autoApproved ??
      data.autoApproved ??
      data.activated ??
      data.isActivated ??
      data.is_activated ??
      (status === "ACTIVE" || status === "APPROVED")
  );

  return {
    success: data.success !== false,
    activated,
    status: activated ? LICENSE_STATUS.ACTIVE : status || LICENSE_STATUS.PENDING,
    activationKey:
      nestedPayload?.key ||
      payload.activationKey ||
      payload.activation_key ||
      payload.encryptedActivationKey ||
      payload.encrypted_activation_key ||
      payload.licenseKey ||
      payload.license_key ||
      payload.license_code ||
      payload.software_key ||
      data.activationKey ||
      data.activation_key ||
      data.encryptedActivationKey ||
      data.encrypted_activation_key ||
      null,
    signature: payload.signature || data.signature || null,
    expiryDate:
      nestedPayload?.expiryDate ||
      nestedPayload?.expiry_date ||
      payload.expiryDate ||
      payload.expiry_date ||
      data.expiryDate ||
      data.expiry_date ||
      null,
    raw: data
  };
}
