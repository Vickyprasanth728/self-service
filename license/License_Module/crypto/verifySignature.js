import crypto from "crypto";
import { ERROR_CODES } from "../utils/errorCodes.js";
import { throwLicenseError } from "../core/verifyLicense.js";

export async function verifySignature(payload, signature, publicKey) {
  try {
    const sigBuffer = Buffer.from(signature, "base64");
    const isValid = crypto.verify(
      null,
      Buffer.from(payload, "utf-8"),
      publicKey,
      sigBuffer,
    );

    if (!isValid) {
      throwLicenseError(ERROR_CODES.LICENSE_TAMPERED);
    }

    console.log("Signature Verified Successfully!");
    return true;
  } catch (error) {
    if (error.message === ERROR_CODES.LICENSE_TAMPERED.message) {
      throw error;
    }
    console.error("Crypto error >>", error.message);
    throwLicenseError(ERROR_CODES.LICENSE_TAMPERED);
  }
}
