import { LICENSE_STATUS, AUDIT_ACTIONS } from "../constants/licenseStatus.js";
import { LicenseError } from "../utils/LicenseError.js";
import { resolveActivationPayload } from "../utils/activationPayload.js";
import { getLicenseCryptoConfig } from "../config/activationServer.config.js";
import {
  findLicenseByClientId,
  findLicenseByHardwareKey,
  toLicensePublic
} from "../repositories/licenseRepository.js";
import { requestActivation } from "./activationServerClient.js";
import { writeLicenseAudit } from "./audit.service.js";

/**
 * Local DB only — not a security gate.
 */
export const checkActivationStatus = async ({ licenseId, softwareName, hardwareKey }, meta = {}) => {
  let license = await findLicenseByHardwareKey(hardwareKey);
  if (!license) {
    license = await findLicenseByClientId(licenseId);
  }

  if (!license) {
    throw new LicenseError("LICENSE_NOT_FOUND");
  }

  if (String(license.software_name) !== String(softwareName)) {
    throw new LicenseError("SOFTWARE_MISMATCH");
  }

  if (String(license.license_id) !== String(licenseId)) {
    throw new LicenseError("LICENSE_NOT_FOUND", {
      message: "licenseId does not match hardwareKey binding"
    });
  }

  const cryptoCfg = getLicenseCryptoConfig();
  let resolved = null;
  try {
    if (cryptoCfg.encryptionKey) {
      resolved = resolveActivationPayload(license, cryptoCfg.encryptionKey);
    }
  } catch {
    resolved = null;
  }

  const activated = license.status === LICENSE_STATUS.ACTIVE;
  const pending = license.status === LICENSE_STATUS.PENDING;

  await writeLicenseAudit({
    licenseId: license.license_id,
    action: AUDIT_ACTIONS.ACTIVATION_CHECK_STATUS,
    requestPayload: { licenseId, softwareName, hardwareKey },
    responseCode: license.status,
    ipAddress: meta.ip
  });

  return {
    code: activated ? "ACTIVATED" : pending ? "PENDING" : license.status,
    message: activated
      ? "License is activated"
      : pending
        ? "License is pending activation"
        : `License status: ${license.status}`,
    data: {
      activated,
      pending,
      status: license.status,
      license: toLicensePublic(license),
      resolved
    }
  };
};

/**
 * Proxy to remote activation request. Returns payload for HTTP 202.
 */
export const requestActivationRemote = async (
  { licenseId, softwareName, hardwareKey },
  meta = {}
) => {
  const license = (await findLicenseByHardwareKey(hardwareKey)) || (await findLicenseByClientId(licenseId));

  if (!license) {
    throw new LicenseError("LICENSE_NOT_FOUND");
  }

  if (String(license.software_name) !== String(softwareName)) {
    throw new LicenseError("SOFTWARE_MISMATCH");
  }

  const remote = await requestActivation({
    clientId: license.license_id,
    softwareName: license.software_name,
    instituteName: license.institute?.name || "",
    terminalName: license.terminal?.name || "",
    softwareKey: license.hardware_encrypted || ""
  });

  await writeLicenseAudit({
    licenseId: license.license_id,
    action: AUDIT_ACTIONS.ACTIVATION_REQUEST,
    requestPayload: { licenseId, softwareName, hardwareKey },
    responseCode: remote.status,
    ipAddress: meta.ip
  });

  return {
    code: "ACTIVATION_REQUESTED",
    message: remote.activated
      ? "Activation approved"
      : "Activation request accepted; pending approval",
    data: {
      activated: remote.activated,
      status: remote.status,
      expiryDate: remote.expiryDate,
      activationKey: remote.activationKey,
      license: toLicensePublic(license)
    }
  };
};
