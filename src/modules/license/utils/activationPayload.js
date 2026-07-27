import { decryptGcmBase36Json } from "./gcmCrypto.js";
import { LicenseError } from "./LicenseError.js";

/**
 * Short remote keys (length < 80, base36-like) are reference keys.
 * Resolve using stored license metadata.
 */
export const isShortReferenceKey = (key) => {
  const value = String(key || "").trim();
  if (!value || value.length >= 80) return false;
  return /^[0-9a-zA-Z]+$/.test(value);
};

export const resolveActivationPayload = (license, encryptionKeyHex) => {
  if (!license) {
    throw new LicenseError("INVALID_ACTIVATION_KEY");
  }

  const activationKey = String(license.activation_key || "").trim();
  if (!activationKey) {
    throw new LicenseError("INVALID_ACTIVATION_KEY");
  }

  if (activationKey.startsWith("{")) {
    try {
      return JSON.parse(activationKey);
    } catch {
      throw new LicenseError("INVALID_ACTIVATION_KEY");
    }
  }

  if (isShortReferenceKey(activationKey) || isShortReferenceKey(license.activation_server_key)) {
    return {
      softwareName: license.software_name,
      expiryDate: license.expiry_date,
      hardwareHash: license.hardware_encrypted,
      key: license.activation_server_key || activationKey,
      status: license.status
    };
  }

  try {
    return decryptGcmBase36Json(activationKey, encryptionKeyHex);
  } catch {
    throw new LicenseError("INVALID_ACTIVATION_KEY");
  }
};

/**
 * Decide what to store in activation_key column.
 * If remote key length ≥ 80 → store as-is.
 * Else rebuild local GCM activation payload via buildStoredActivationKey.
 * Pending may store JSON string of remote response.
 */
export const decideStoredActivationKey = ({
  remoteActivationKey,
  pendingRemoteResponse,
  isPending,
  buildLocalKey
}) => {
  if (isPending && pendingRemoteResponse) {
    if (pendingRemoteResponse.signature || typeof pendingRemoteResponse === "object") {
      return JSON.stringify(pendingRemoteResponse);
    }
  }

  const key = String(remoteActivationKey || "").trim();
  if (key.length >= 80) {
    return key;
  }
  if (typeof buildLocalKey === "function") {
    return buildLocalKey(key);
  }
  return key || null;
};
