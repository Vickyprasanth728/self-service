import crypto from "crypto";
import { getLicenseCryptoConfig } from "../config/activationServer.config.js";
import { LicenseError } from "./LicenseError.js";

const CBC_ALGORITHM = "aes-256-cbc";

const getLicenseMgmtKey = (mgmtSecretKey) => {
  const key = String(mgmtSecretKey ?? getLicenseCryptoConfig().mgmtSecretKey ?? "").trim();
  if (!key) {
    throw new LicenseError("ACTIVATION_SERVER_ERROR", {
      message: "LICENSE_MGMT_SECRET_KEY is not configured in .env"
    });
  }
  return Buffer.from(key, "utf8");
};

export const isEncryptedLicenseMgmtResponse = (data) =>
  Boolean(
    data &&
      typeof data === "object" &&
      data.encrypted === true &&
      typeof data.iv === "string" &&
      typeof data.payload === "string"
  );

/**
 * Decrypt AES-256-CBC envelope { encrypted, iv, payload }.
 * Key = UTF-8 bytes of LICENSE_MGMT_SECRET_KEY (must be 16/24/32 bytes).
 */
export const decryptLicenseMgmtPayload = ({ iv, payload }, mgmtSecretKey) => {
  try {
    const key = getLicenseMgmtKey(mgmtSecretKey);
    const ivBuffer = Buffer.from(String(iv || "").trim(), "base64");
    const encryptedBuffer = Buffer.from(String(payload || "").trim(), "base64");

    if (ivBuffer.length !== 16) {
      throw new LicenseError("ACTIVATION_SERVER_ERROR", {
        message: "Encrypted license response has an invalid IV."
      });
    }

    const decipher = crypto.createDecipheriv(CBC_ALGORITHM, key, ivBuffer);
    const decrypted = Buffer.concat([decipher.update(encryptedBuffer), decipher.final()]);
    return JSON.parse(decrypted.toString("utf8"));
  } catch (error) {
    if (error instanceof LicenseError) throw error;
    throw new LicenseError("ACTIVATION_SERVER_ERROR", {
      message: "Unable to decrypt license management response."
    });
  }
};

/**
 * ICS-compatible unwrap: returns decrypted object (or original if not encrypted).
 * Also unwraps nested data.encrypted envelopes.
 */
export const unwrapLicenseMgmtResponse = (data, mgmtSecretKey) => {
  if (!data || typeof data !== "object") {
    return data;
  }

  if (isEncryptedLicenseMgmtResponse(data)) {
    return decryptLicenseMgmtPayload(data, mgmtSecretKey);
  }

  if (isEncryptedLicenseMgmtResponse(data.data)) {
    const decrypted = decryptLicenseMgmtPayload(data.data, mgmtSecretKey);
    return {
      ...data,
      data: decrypted,
      ...decrypted
    };
  }

  return data;
};

/**
 * Legacy helper kept for verify callers that need the trusted-envelope flag.
 * Returns { data, trustedEncryptedEnvelope }.
 */
export const unwrapLicenseMgmtResponseWithMeta = (raw, mgmtSecretKey) => {
  const trustedEncryptedEnvelope = isEncryptedLicenseMgmtResponse(raw);
  try {
    const data = unwrapLicenseMgmtResponse(raw, mgmtSecretKey);
    return { data, trustedEncryptedEnvelope };
  } catch {
    return { data: raw, trustedEncryptedEnvelope: false };
  }
};

/** @deprecated alias — prefer decryptLicenseMgmtPayload */
export const decryptLicenseMgmtEnvelope = (envelope, mgmtSecretKey) =>
  decryptLicenseMgmtPayload(envelope, mgmtSecretKey);

/**
 * Legacy local CBC encrypt: { iv, data } base64
 */
export const encryptCbcJson = (plaintext, hexKey) => {
  const key = Buffer.from(String(hexKey || ""), "hex");
  if (key.length !== 32) {
    throw new Error("Encryption key must be 32 bytes hex");
  }
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv("aes-256-cbc", key, iv);
  const data = typeof plaintext === "string" ? plaintext : JSON.stringify(plaintext);
  const encrypted = Buffer.concat([cipher.update(data, "utf8"), cipher.final()]);
  return {
    iv: iv.toString("base64"),
    data: encrypted.toString("base64")
  };
};

export const decryptCbcJson = (blob, hexKey) => {
  const key = Buffer.from(String(hexKey || ""), "hex");
  if (key.length !== 32) {
    throw new Error("Encryption key must be 32 bytes hex");
  }
  const iv = Buffer.from(blob.iv, "base64");
  const decipher = crypto.createDecipheriv("aes-256-cbc", key, iv);
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(blob.data, "base64")),
    decipher.final()
  ]);
  return JSON.parse(decrypted.toString("utf8"));
};
