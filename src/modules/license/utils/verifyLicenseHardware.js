import { decryptGcmBase36Json, encryptGcmBase36 } from "./gcmCrypto.js";
import { decryptCbcJson } from "./licenseMgmtCrypto.js";
import { LicenseError } from "./LicenseError.js";
import { hasCompleteHardware } from "./hardwareCompare.js";

/**
 * Resolve hardware value from request:
 * - base36 GCM string
 * - raw JSON object
 * - legacy CBC JSON { iv, data }
 */
export const resolveHardwarePayload = (value, encryptionKeyHex) => {
  if (value == null || value === "") {
    throw new LicenseError("INVALID_HARDWARE_DETAILS");
  }

  if (typeof value === "object" && !Array.isArray(value)) {
    if (value.iv && value.data) {
      try {
        const parsed = decryptCbcJson(value, encryptionKeyHex);
        if (!hasCompleteHardware(parsed)) {
          throw new LicenseError("INVALID_HARDWARE_DETAILS");
        }
        return parsed;
      } catch (err) {
        if (err instanceof LicenseError) throw err;
        throw new LicenseError("INVALID_HARDWARE_DETAILS", {
          details: { reason: err.message }
        });
      }
    }
    if (!hasCompleteHardware(value)) {
      throw new LicenseError("INVALID_HARDWARE_DETAILS");
    }
    return value;
  }

  if (typeof value === "string") {
    const trimmed = value.trim();
    if (trimmed.startsWith("{")) {
      try {
        const parsed = JSON.parse(trimmed);
        return resolveHardwarePayload(parsed, encryptionKeyHex);
      } catch {
        throw new LicenseError("INVALID_HARDWARE_DETAILS");
      }
    }
    try {
      const parsed = decryptGcmBase36Json(trimmed, encryptionKeyHex);
      if (!hasCompleteHardware(parsed)) {
        throw new LicenseError("INVALID_HARDWARE_DETAILS");
      }
      return parsed;
    } catch (err) {
      if (err instanceof LicenseError) throw err;
      throw new LicenseError("INVALID_HARDWARE_DETAILS", {
        details: { reason: err.message }
      });
    }
  }

  throw new LicenseError("INVALID_HARDWARE_DETAILS");
};

/**
 * Assert request institute/terminal names match decrypted hardware.
 */
export const assertRequestMatchesHardware = (request, hardware) => {
  if (
    String(request.institute_name || "").trim() !== String(hardware.institute_name || "").trim()
  ) {
    throw new LicenseError("INSTITUTION_MISMATCH");
  }
  if (String(request.terminal_name || "").trim() !== String(hardware.terminal_name || "").trim()) {
    throw new LicenseError("TERMINAL_MISMATCH");
  }
};

/**
 * Build stored activation key payload and encrypt with GCM base36.
 */
export const buildStoredActivationKey = (
  { softwareName, expiryDate, hardwareHash, signature },
  encryptionKeyHex
) => {
  const payload = {
    softwareName,
    expiryDate,
    hardwareHash,
    ...(signature ? { signature } : {})
  };
  return encryptGcmBase36(payload, encryptionKeyHex);
};
