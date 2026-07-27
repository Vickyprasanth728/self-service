import { LicenseError } from "../utils/LicenseError.js";

const first = (...values) => {
  for (const v of values) {
    if (v !== undefined && v !== null && String(v).trim() !== "") return v;
  }
  return undefined;
};

const asString = (value, max) => {
  const s = String(value ?? "").trim();
  if (!s) return "";
  return max ? s.slice(0, max) : s;
};

/**
 * Merge query + body for verify (ICS behavior).
 */
export const mergeLicenseRequest = (req) => ({
  ...(req.query || {}),
  ...(req.body || {})
});

export const pickClientId = (input) =>
  asString(first(input.client_id, input.clientId, input.license_id, input.licenseId), 50);

export const pickSoftwareKey = (input) =>
  first(
    input.software_key,
    input.softwareKey,
    input.hardware_details,
    input.hardwareDetails
  );

export const pickHardwareKey = (input) =>
  asString(first(input.hardware_key, input.hardwareKey, input.key), 64);

export const validateLicenseCommon = (input, { requireSoftwareKey = true } = {}) => {
  const client_id = pickClientId(input);
  const software_name = asString(first(input.software_name, input.softwareName), 150);
  const institute_name = asString(first(input.institute_name, input.instituteName), 200);
  const terminal_name = asString(first(input.terminal_name, input.terminalName), 150);
  const software_key = pickSoftwareKey(input);
  const platform = asString(first(input.platform), 20) || "web";
  const key = asString(first(input.key, input.hardware_key, input.hardwareKey), 64);
  const agent_version = asString(first(input.agent_version, input.agentVersion), 150);
  const hardware_key = pickHardwareKey(input);

  const errors = [];
  if (!client_id) errors.push({ field: "client_id", message: "client_id is required" });
  if (!software_name) errors.push({ field: "software_name", message: "software_name is required" });
  if (!institute_name) errors.push({ field: "institute_name", message: "institute_name is required" });
  if (!terminal_name) errors.push({ field: "terminal_name", message: "terminal_name is required" });
  if (requireSoftwareKey && (software_key === undefined || software_key === null || software_key === "")) {
    errors.push({ field: "software_key", message: "software_key is required" });
  }
  if (platform && !["web", "desktop", "mobile"].includes(platform.toLowerCase())) {
    errors.push({ field: "platform", message: "platform must be web, desktop, or mobile" });
  }

  if (errors.length) {
    throw new LicenseError("VALIDATION_ERROR", {
      message: errors[0].message,
      details: { errors }
    });
  }

  return {
    client_id,
    software_name,
    institute_name,
    terminal_name,
    software_key,
    platform: platform.toLowerCase(),
    key,
    agent_version,
    hardware_key,
    card_reader: input.card_reader || input.cardReader || null,
    book_reader: input.book_reader || input.bookReader || null
  };
};

/**
 * Activation routes use camelCase schema:
 * { licenseId, softwareName, hardwareKey }
 */
export const validateActivationRequest = (input) => {
  const licenseId = asString(first(input.licenseId, input.license_id, input.client_id, input.clientId), 50);
  const softwareName = asString(
    first(input.softwareName, input.software_name),
    150
  );
  const hardwareKey = asString(first(input.hardwareKey, input.hardware_key), 64);

  const errors = [];
  if (!licenseId) errors.push({ field: "licenseId", message: "licenseId is required" });
  if (!softwareName) errors.push({ field: "softwareName", message: "softwareName is required" });
  if (!hardwareKey) errors.push({ field: "hardwareKey", message: "hardwareKey is required" });
  if (hardwareKey && !/^[0-9a-fA-F]{64}$/.test(hardwareKey)) {
    errors.push({ field: "hardwareKey", message: "hardwareKey must be 64 hex characters" });
  }

  if (errors.length) {
    throw new LicenseError("VALIDATION_ERROR", {
      message: errors[0].message,
      details: { errors }
    });
  }

  return { licenseId, softwareName, hardwareKey };
};
