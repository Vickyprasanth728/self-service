import crypto from "crypto";
import { encryptGcmBase36, decryptGcmBase36Json } from "../utils/gcmCrypto.js";
import { encryptCbcJson, decryptCbcJson } from "../utils/licenseMgmtCrypto.js";
import { getLicenseCryptoConfig } from "../config/activationServer.config.js";

const ED25519_PUBLIC_KEY_SPKI_BASE64 =
  "MCowBQYDK2VwAyEA111111111111111111111111111111111111111111111=";

export const getEncryptionKey = () => getLicenseCryptoConfig().encryptionKey;

export const encryptSoftwareKey = (hardwareJson) =>
  encryptGcmBase36(hardwareJson, getEncryptionKey());

export const decryptSoftwareKey = (softwareKey) =>
  decryptGcmBase36Json(softwareKey, getEncryptionKey());

export const localHmacHex = (payload) => {
  const key = Buffer.from(getEncryptionKey(), "hex");
  const body = typeof payload === "string" ? payload : JSON.stringify(payload);
  return crypto.createHmac("sha256", key).update(body, "utf8").digest("hex");
};

export const encryptLegacyCbc = (plaintext) => encryptCbcJson(plaintext, getEncryptionKey());

export const decryptLegacyCbc = (blob) => decryptCbcJson(blob, getEncryptionKey());

/**
 * Optional Ed25519 verify (legacy offline-ish). Public key placeholder —
 * returns false if key is invalid rather than throwing.
 */
export const verifyEd25519Signature = (message, signatureBase64) => {
  try {
    const keyObject = crypto.createPublicKey({
      key: Buffer.from(ED25519_PUBLIC_KEY_SPKI_BASE64, "base64"),
      format: "der",
      type: "spki"
    });
    return crypto.verify(
      null,
      Buffer.from(typeof message === "string" ? message : JSON.stringify(message)),
      keyObject,
      Buffer.from(signatureBase64, "base64")
    );
  } catch {
    return false;
  }
};
