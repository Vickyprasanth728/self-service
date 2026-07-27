import {
  getLicenseCryptoConfig,
  isLicenseCryptoConfigured
} from "../config/activationServer.config.js";
import { LICENSE_STATUS, AUDIT_ACTIONS } from "../constants/licenseStatus.js";
import { LicenseError } from "../utils/LicenseError.js";
import {
  assertSignedAtNotFuture,
  rebuildSignedV2,
  verifyHmacSignature
} from "../utils/licenseSignature.js";
import { assertExpiryValid } from "../utils/licenseExpiry.js";
import { compareHardware } from "../utils/hardwareCompare.js";
import {
  resolveHardwarePayload,
  assertRequestMatchesHardware,
  buildStoredActivationKey
} from "../utils/verifyLicenseHardware.js";
import {
  normalizeLicenseStatusResponse,
  throwForRemoteStatus
} from "../utils/normalizeLicenseStatusResponse.js";
import {
  checkLicenseStatus,
  requestActivation,
  isRetriablePendingRemoteError
} from "./activationServerClient.js";
import {
  computeHardwareKey,
  extractReaderSerials,
  resolveMachineId
} from "./hardware.service.js";
import { sendLicenseNotification } from "./email.service.js";
import { writeLicenseAudit } from "./audit.service.js";
import {
  findInstituteByName,
  findTerminalByName,
  findLicenseByHardwareKey,
  findLicenseByClientId,
  clientIdExistsForOtherHardware,
  createLicense,
  updateLicense,
  createRenewHistory,
  toLicensePublic
} from "../repositories/licenseRepository.js";

const MIN_FULL_ACTIVATION_KEY_LENGTH = 80;

const requireCrypto = () => {
  if (!isLicenseCryptoConfigured()) {
    throw new LicenseError("ACTIVATION_SERVER_ERROR", {
      message: "LICENSE_ENCRYPTION_KEY / LICENSE_MGMT_SECRET_KEY are not configured"
    });
  }
};

const resolveOrg = async ({ institute_name, terminal_name }) => {
  const institute = await findInstituteByName(institute_name);
  if (!institute) {
    throw new LicenseError("VALIDATION_ERROR", {
      message: `Institute not found or inactive: ${institute_name}`,
      details: { field: "institute_name" }
    });
  }
  const terminal = await findTerminalByName(institute.id, terminal_name);
  if (!terminal) {
    throw new LicenseError("VALIDATION_ERROR", {
      message: `Terminal not found or inactive: ${terminal_name}`,
      details: { field: "terminal_name" }
    });
  }
  return { institute, terminal };
};

/** ICS: ACTIVE storage — long remote key or local GCM blob */
const buildLicenseActivationUpdate = (request, activationStatus, encryptionKey) => {
  const hardwareEncrypted = String(request.software_key || "").trim();
  const serverActivationKey = String(activationStatus?.activationKey || "").trim();
  const expiryDate = activationStatus?.expiryDate
    ? String(activationStatus.expiryDate).slice(0, 10)
    : null;

  const activationKey =
    serverActivationKey.length >= MIN_FULL_ACTIVATION_KEY_LENGTH
      ? serverActivationKey
      : buildStoredActivationKey(
          {
            softwareName: request.software_name,
            expiryDate,
            hardwareHash: hardwareEncrypted,
            signature: activationStatus?.signature || null
          },
          encryptionKey
        );

  return {
    activation_key: activationKey,
    activation_server_key: serverActivationKey ? serverActivationKey.slice(0, 64) : null,
    hardware_encrypted: hardwareEncrypted,
    status: LICENSE_STATUS.ACTIVE,
    expiry_date: expiryDate
  };
};

/**
 * ICS: PENDING storage — JSON.stringify(decryptedResponse) ONLY if signature present.
 * Never store encrypted {encrypted,iv,payload} envelopes.
 */
const buildPendingActivationUpdate = (request, activationStatus) => {
  const serverActivationKey = String(activationStatus?.activationKey || "").trim();
  const responseData = activationStatus?.data;
  const hasSignature = Boolean(responseData?.data?.signature || responseData?.signature);

  return {
    activation_server_key: serverActivationKey ? serverActivationKey.slice(0, 64) : null,
    ...(hasSignature ? { activation_key: JSON.stringify(responseData) } : {}),
    hardware_encrypted: String(request.software_key || "").trim() || null,
    status: LICENSE_STATUS.PENDING
  };
};

const buildLicenseRecordData = (request, activationStatus, encryptionKey) => {
  if (activationStatus?.activated) {
    return buildLicenseActivationUpdate(request, activationStatus, encryptionKey);
  }
  return buildPendingActivationUpdate(request, activationStatus);
};

const parseStoredPendingActivation = (activationKey) => {
  const stored = String(activationKey || "").trim();
  if (!stored.startsWith("{")) return null;
  try {
    const parsed = JSON.parse(stored);
    if (parsed?.data?.signature || parsed?.signature) {
      return parsed;
    }
  } catch {
    return null;
  }
  return null;
};

const extractActivationClientData = (activationStatus, fallback) => {
  // ICS: activationStatus.data is full decrypted body; prefer nested .data
  const remote = activationStatus?.data;
  if (remote && typeof remote === "object") {
    if (remote.data && typeof remote.data === "object" && !Array.isArray(remote.data)) {
      return remote.data;
    }
    // Some servers return the payload at the top level (no nested data)
    if (
      remote.licenseId != null ||
      remote.status != null ||
      remote.autoApproved != null ||
      remote.expiryDate != null ||
      remote.signature != null
    ) {
      return remote;
    }
  }
  return fallback;
};

/**
 * POST /license/new — ICS-compatible flow and response data shape.
 */
export const createNewLicense = async (validated, meta = {}) => {
  requireCrypto();
  const cryptoCfg = getLicenseCryptoConfig();
  const { institute, terminal } = await resolveOrg(validated);

  let hardware;
  try {
    hardware = resolveHardwarePayload(validated.software_key, cryptoCfg.encryptionKey);
  } catch (err) {
    if (err instanceof LicenseError) throw err;
    throw new LicenseError("INVALID_HARDWARE_DETAILS");
  }
  assertRequestMatchesHardware(validated, hardware);

  const { cardReaderSerial, bookReaderSerial } = extractReaderSerials({
    hardware,
    cardReader: validated.card_reader,
    bookReader: validated.book_reader
  });

  const machineId = resolveMachineId({
    softwareKey: typeof validated.software_key === "string" ? validated.software_key : null,
    hardware
  });

  const softwareKeyStr =
    typeof validated.software_key === "string"
      ? validated.software_key
      : JSON.stringify(validated.software_key);

  const hardware_key =
    validated.hardware_key && /^[0-9a-fA-F]{64}$/.test(validated.hardware_key)
      ? validated.hardware_key.toLowerCase()
      : computeHardwareKey({
          machineId: softwareKeyStr,
          institutionId: institute.id,
          terminalId: terminal.id,
          cardReaderSerial,
          bookReaderSerial
        });

  let license = await findLicenseByHardwareKey(hardware_key);
  let isRetry = false;

  if (license) {
    if (license.status === LICENSE_STATUS.REVOKED) {
      throw new LicenseError("LICENSE_REVOKED");
    }
    isRetry = true;

    if (
      validated.client_id &&
      validated.client_id !== String(license.license_id || "").trim()
    ) {
      const conflict = await clientIdExistsForOtherHardware(
        validated.client_id,
        hardware_key
      );
      if (conflict) {
        throw new LicenseError("VALIDATION_ERROR", {
          message: "client_id already exists.",
          details: { field: "client_id" }
        });
      }
    }
  } else {
    const existingByClient = await findLicenseByClientId(validated.client_id);
    if (existingByClient) {
      throw new LicenseError("VALIDATION_ERROR", {
        message: "license_id already exists.",
        details: { field: "client_id" }
      });
    }
  }

  const clientId = validated.client_id;
  // Always use requested client_id for the activation-server call (online path).
  const licenseId = clientId;

  // Online activation: ALWAYS call activation server on /license/new.
  // Do not short-circuit on local ACTIVE — that returned a DB fallback and never
  // returned the ICS remote payload (Approved / duplicateRequest / expiryDate).
  let activationStatus;
  try {
    activationStatus = await requestActivation({
      licenseId,
      clientId,
      softwareName: validated.software_name,
      instituteName: validated.institute_name,
      terminalName: validated.terminal_name,
      softwareKey: softwareKeyStr,
      hardwareDetails: softwareKeyStr
    });
  } catch (error) {
    const storedPending = parseStoredPendingActivation(license?.activation_key);
    if (
      isRetry &&
      license?.status === LICENSE_STATUS.PENDING &&
      storedPending &&
      isRetriablePendingRemoteError(error)
    ) {
      activationStatus = {
        activated: false,
        status: LICENSE_STATUS.PENDING,
        data: storedPending
      };
    } else {
      throw error;
    }
  }

  const persistenceData = buildLicenseRecordData(
    validated,
    activationStatus,
    cryptoCfg.encryptionKey
  );
  const now = new Date();

  if (!isRetry) {
    license = await createLicense({
      license_id: clientId,
      institute_id: institute.id,
      terminal_id: terminal.id,
      software_name: validated.software_name,
      hardware_key,
      machine_id: machineId,
      card_reader_serial: cardReaderSerial || null,
      book_reader_serial: bookReaderSerial || null,
      agent_version: validated.agent_version || null,
      ...persistenceData,
      createdby: meta.userId || null,
      lastmodifiedby: meta.userId || null
    });
    license = await findLicenseByClientId(clientId);
  } else {
    // Always refresh local cache from remote (including previously ACTIVE rows)
    const updateData = {
      ...persistenceData,
      software_name: validated.software_name,
      institute_id: institute.id,
      terminal_id: terminal.id,
      hardware_encrypted: softwareKeyStr,
      machine_id: machineId,
      card_reader_serial: cardReaderSerial || null,
      book_reader_serial: bookReaderSerial || null,
      agent_version: validated.agent_version || license.agent_version,
      lastmodifiedat: now,
      lastmodifiedby: meta.userId || null
    };
    if (clientId && clientId !== String(license.license_id || "").trim()) {
      updateData.license_id = clientId;
    }
    license = await updateLicense(license, updateData);
    if (activationStatus?.activated) {
      license.status = LICENSE_STATUS.ACTIVE;
    } else if (persistenceData.status) {
      license.status = persistenceData.status;
    }
  }

  const licenseIdForResponse = license.license_id || clientId;

  if (!isRetry) {
    await sendLicenseNotification({
      type: "new",
      softwareName: validated.software_name,
      clientId: licenseIdForResponse,
      instituteName: validated.institute_name,
      terminalName: validated.terminal_name,
      softwareKey: softwareKeyStr,
      expiryDate: persistenceData.expiry_date || null
    });
  }

  await writeLicenseAudit({
    licenseId: licenseIdForResponse,
    action: isRetry ? AUDIT_ACTIONS.NEW_RETRY : AUDIT_ACTIONS.NEW,
    requestPayload: {
      client_id: validated.client_id,
      software_name: validated.software_name,
      institute_name: validated.institute_name,
      terminal_name: validated.terminal_name,
      hardwareKey: hardware_key
    },
    responseCode: activationStatus?.activated
      ? LICENSE_STATUS.ACTIVE
      : license.status || LICENSE_STATUS.PENDING,
    ipAddress: meta.ip
  });

  const isActive = Boolean(activationStatus?.activated) || license.status === LICENSE_STATUS.ACTIVE;
  // Prefer remote decrypted payload (ICS wire shape)
  const data = extractActivationClientData(activationStatus, {
    licenseId: licenseIdForResponse,
    clientId,
    hardwareKey: hardware_key,
    status: isActive ? LICENSE_STATUS.ACTIVE : LICENSE_STATUS.PENDING
  });

  return {
    code: isActive ? "LICENSE_VALID" : "LICENSE_PENDING_ACTIVATION",
    message: isActive
      ? isRetry
        ? "License already exists and is active."
        : "License created and activated successfully."
      : isRetry
        ? "License already exists. Activation is still pending."
        : "License request submitted. Activation is pending.",
    data
  };
};

/**
 * POST /license/verify — remote status is authoritative (ICS).
 */
export const verifyLicenseOnline = async (validated, meta = {}) => {
  requireCrypto();
  const cryptoCfg = getLicenseCryptoConfig();

  const statusResponse = await checkLicenseStatus({
    platform: validated.platform,
    clientId: validated.client_id,
    softwareName: validated.software_name
  });

  const trustedEncryptedEnvelope = Boolean(statusResponse.__trustedEncryptedEnvelope);
  const decrypted = { ...statusResponse };
  delete decrypted.__trustedEncryptedEnvelope;

  const normalized = normalizeLicenseStatusResponse(decrypted);
  throwForRemoteStatus(normalized.normalizedStatus);

  const signature = normalized.signature || decrypted?.data?.signature || decrypted?.signature;
  if (!signature || !signature.payload) {
    throw new LicenseError("LICENSE_TAMPERED", {
      message: "Activation server response missing signature"
    });
  }

  if (!trustedEncryptedEnvelope) {
    const ok = verifyHmacSignature(
      signature,
      cryptoCfg.mgmtSecretKey,
      cryptoCfg.encryptionKey
    );
    if (!ok) {
      throw new LicenseError("LICENSE_TAMPERED");
    }
  }

  try {
    assertSignedAtNotFuture(signature.payload.signed_at || normalized.signedAt);
  } catch {
    throw new LicenseError("LICENSE_TAMPERED", {
      message: "signed_at is invalid or in the future"
    });
  }

  if (String(normalized.clientId || signature.payload.client_id) !== String(validated.client_id)) {
    throw new LicenseError("LICENSE_TAMPERED", {
      message: "client_id mismatch with signed payload",
      mismatchField: "client_id"
    });
  }
  if (
    String(normalized.softwareName || signature.payload.software_name) !==
    String(validated.software_name)
  ) {
    throw new LicenseError("SOFTWARE_MISMATCH");
  }

  const expiryCheck = assertExpiryValid(
    normalized.expiryDate || signature.payload.expiry_date
  );
  if (!expiryCheck.ok) {
    throw new LicenseError(expiryCheck.codeKey);
  }

  let requestHw;
  try {
    requestHw = resolveHardwarePayload(validated.software_key, cryptoCfg.encryptionKey);
  } catch (err) {
    if (err instanceof LicenseError) throw err;
    throw new LicenseError("INVALID_HARDWARE_DETAILS");
  }
  assertRequestMatchesHardware(validated, requestHw);

  const serverSoftwareKey =
    signature.payload.software_key ||
    signature.payload.softwareKey ||
    normalized.softwareKey;

  let serverHw;
  try {
    serverHw = resolveHardwarePayload(serverSoftwareKey, cryptoCfg.encryptionKey);
  } catch {
    throw new LicenseError("HARDWARE_MISMATCH");
  }

  const mismatch = compareHardware(requestHw, serverHw);
  if (mismatch) {
    throw new LicenseError(mismatch.codeKey, { mismatchField: mismatch.mismatchField });
  }

  const rebuilt = rebuildSignedV2({
    platform: validated.platform,
    clientId: validated.client_id,
    key: normalized.key || validated.key || "",
    status: "Approved",
    expiryDate: expiryCheck.expiry,
    licenseId: normalized.licenseId || validated.client_id,
    softwareName: validated.software_name,
    softwareKey:
      typeof validated.software_key === "string"
        ? validated.software_key
        : JSON.stringify(validated.software_key),
    mgmtSecretKey: cryptoCfg.mgmtSecretKey,
    encryptionKeyHex: cryptoCfg.encryptionKey
  });

  await writeLicenseAudit({
    licenseId: validated.client_id,
    action: AUDIT_ACTIONS.VERIFY,
    requestPayload: {
      client_id: validated.client_id,
      software_name: validated.software_name,
      platform: validated.platform
    },
    responseCode: "LICENSE_VALID",
    ipAddress: meta.ip
  });

  return rebuilt;
};

/**
 * POST /license/renew — ICS-compatible response data shape.
 */
export const renewLicense = async (validated, meta = {}) => {
  requireCrypto();
  const cryptoCfg = getLicenseCryptoConfig();

  const license = await findLicenseByClientId(validated.client_id);
  if (!license) {
    throw new LicenseError("LICENSE_NOT_FOUND");
  }
  if (license.status === LICENSE_STATUS.REVOKED) {
    throw new LicenseError("LICENSE_REVOKED");
  }

  if (String(license.software_name) !== String(validated.software_name)) {
    throw new LicenseError("SOFTWARE_MISMATCH");
  }

  const instituteName = license.institute?.name || "";
  const terminalName = license.terminal?.name || "";
  if (instituteName.toLowerCase() !== validated.institute_name.toLowerCase()) {
    throw new LicenseError("INSTITUTION_MISMATCH");
  }
  if (terminalName.toLowerCase() !== validated.terminal_name.toLowerCase()) {
    throw new LicenseError("TERMINAL_MISMATCH");
  }

  const softwareKeyStr =
    typeof validated.software_key === "string"
      ? validated.software_key
      : JSON.stringify(validated.software_key);

  if (String(license.hardware_encrypted || "") !== softwareKeyStr) {
    throw new LicenseError("HARDWARE_MISMATCH");
  }

  let hardware;
  try {
    hardware = resolveHardwarePayload(validated.software_key, cryptoCfg.encryptionKey);
  } catch (err) {
    if (err instanceof LicenseError) throw err;
    throw new LicenseError("INVALID_HARDWARE_DETAILS");
  }
  assertRequestMatchesHardware(validated, hardware);

  let activationStatus;
  try {
    activationStatus = await requestActivation({
      licenseId: license.license_id,
      clientId: validated.client_id,
      softwareName: validated.software_name,
      instituteName: validated.institute_name,
      terminalName: validated.terminal_name,
      softwareKey: softwareKeyStr,
      hardwareDetails: softwareKeyStr
    });
  } catch (error) {
    const storedPending = parseStoredPendingActivation(license.activation_key);
    if (
      license.status === LICENSE_STATUS.PENDING &&
      storedPending &&
      isRetriablePendingRemoteError(error)
    ) {
      activationStatus = {
        activated: false,
        status: LICENSE_STATUS.PENDING,
        data: storedPending
      };
    } else {
      throw error;
    }
  }

  const persistenceData = buildLicenseRecordData(
    validated,
    activationStatus,
    cryptoCfg.encryptionKey
  );

  const updated = await updateLicense(license, {
    ...persistenceData,
    lastmodifiedat: new Date(),
    lastmodifiedby: meta.userId || null
  });

  const isActive = Boolean(activationStatus?.activated);
  const expiryDate =
    persistenceData.expiry_date ||
    activationStatus?.expiryDate ||
    license.expiry_date ||
    null;

  await createRenewHistory({
    license_id: validated.client_id,
    software_name: validated.software_name,
    institute_name: validated.institute_name,
    terminal_name: validated.terminal_name,
    expire_date: expiryDate,
    hardware_details: softwareKeyStr,
    createdby: meta.userId || null,
    lastmodifiedby: meta.userId || null
  });

  await writeLicenseAudit({
    licenseId: validated.client_id,
    action: AUDIT_ACTIONS.RENEW,
    requestPayload: {
      client_id: validated.client_id,
      software_name: validated.software_name
    },
    responseCode: isActive ? "LICENSE_VALID" : "LICENSE_PENDING_ACTIVATION",
    ipAddress: meta.ip
  });

  await sendLicenseNotification({
    type: "renew",
    softwareName: validated.software_name,
    clientId: validated.client_id,
    instituteName: validated.institute_name,
    terminalName: validated.terminal_name,
    softwareKey: softwareKeyStr,
    expiryDate
  });

  const data = extractActivationClientData(activationStatus, {
    licenseId: updated.license_id,
    clientId: validated.client_id,
    status: isActive ? LICENSE_STATUS.ACTIVE : LICENSE_STATUS.PENDING,
    expiryDate
  });

  return {
    code: isActive ? "LICENSE_VALID" : "LICENSE_PENDING_ACTIVATION",
    message: isActive
      ? "License renewed successfully."
      : "License renewal submitted. Activation is pending.",
    data
  };
};

export { toLicensePublic };
