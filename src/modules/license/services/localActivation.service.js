import crypto from "crypto";
import { encryptGcmBase36 } from "../utils/gcmCrypto.js";
import { getLicenseCryptoConfig } from "../config/activationServer.config.js";
import { LICENSE_STATUS } from "../constants/licenseStatus.js";

/**
 * Local-only activation helpers (not used by main new/renew remote flow).
 * Can mint local activation keys for testing / offline-adjacent scenarios.
 */
export const mintLocalActivationKey = ({ softwareName, expiryDate, hardwareHash, signature }) => {
  const { encryptionKey } = getLicenseCryptoConfig();
  return encryptGcmBase36(
    {
      softwareName,
      expiryDate,
      hardwareHash,
      signature: signature || crypto.randomBytes(16).toString("hex")
    },
    encryptionKey
  );
};

export const requestActivation = async ({
  clientId,
  softwareName,
  expiryDate,
  softwareKey,
  autoApprove = false
}) => {
  const key = mintLocalActivationKey({
    softwareName,
    expiryDate,
    hardwareHash: softwareKey
  });

  return {
    activated: Boolean(autoApprove),
    activationKey: key,
    expiryDate: expiryDate || null,
    signature: null,
    status: autoApprove ? LICENSE_STATUS.ACTIVE : LICENSE_STATUS.PENDING,
    clientId,
    local: true
  };
};

export const localActivationService = {
  mintLocalActivationKey,
  requestActivation
};

export default localActivationService;
