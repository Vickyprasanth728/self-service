import { ERROR_CODES } from '../utils/errorCodes.js';
import { throwLicenseError } from "../core/verifyLicense.js";
import crypto from "crypto";

export async function decryptLicense(encryptedData, key) {
  try {

    const parsed = JSON.parse(encryptedData);
    const iv = Buffer.from(parsed.iv, "base64");
    const encrypted = Buffer.from(parsed.data, "base64");

    const decipher = crypto.createDecipheriv(
      "aes-256-cbc",
      Buffer.from(key, "hex"),
      iv
    );

    let decrypted = decipher.update(encrypted);
    decrypted = Buffer.concat([decrypted, decipher.final()]);

    const licenseData = JSON.parse(decrypted.toString());

    return licenseData;

  } catch (error) {
    console.error("License Decryption Error:", error.message);
    throwLicenseError(ERROR_CODES.LICENSE_CORRUPTED);

  }
}


/////

const algorithm = "aes-256-cbc";
export async function encryptLicense(data, encryptionKey) {
  const key = Buffer.from(encryptionKey, "hex");
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv(algorithm, key, iv);

  let encrypted = cipher.update(JSON.stringify(data));
  encrypted = Buffer.concat([encrypted, cipher.final()]);

  return JSON.stringify({
    iv: iv.toString("base64"),
    data: encrypted.toString("base64")
  });
}