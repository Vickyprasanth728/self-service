import os from "os";
import { loadLS, loadST } from "../storage/loadLicense.js";
import { generateHardwareHash } from "../hardware/generateHardwareHash.js";
import {
  validateExpiration,
  validateHardware,
  checkClockRollback,
} from "../validator/licenseValidators.js";
import {
  getBasePath,
  resolveLicensePath,
} from "../utils/resolveLicensePath.js";
import { ERROR_CODES } from "../utils/errorCodes.js";
import { saveState } from "../storage/saveState.js";
import { keys, signPayload } from "../crypto/keyGenerator.js";
import { verifySignature } from "../crypto/verifySignature.js";
import { decryptLicense, encryptLicense } from "../crypto/decryptLicense.js";

const ENCRYPTION_KEY ="926cf8bd00a56086567d960cf2b7fa16a01c662081145f4af68a6ebd3049608b";

export const verifyLicense = async (softwareName) => {
  try {
    if (!softwareName || typeof softwareName !== "string") {
      throwLicenseError(ERROR_CODES.INVALID_INPUT);
    }

    const platform = os.platform();
    console.log('platformname',platform);
    
    const basePath = await getBasePath(platform);
    //const signature = await signPayload();

    const currentHardware = await generateHardwareHash(platform);
    const currentFingerprint = currentHardware.hardwareFingerprint;
    

    const lsFilePath = await resolveLicensePath(basePath, softwareName,"ls.dat", currentFingerprint);
    const encryptedData = await loadLS(lsFilePath);
    console.log('lsFilePath',lsFilePath);
    console.log('encryptedData',encryptedData);
    console.log('basePath, softwareName,"ls.dat", currentFingerprint',basePath, softwareName,"ls.dat", currentFingerprint);
    

    // const licenseObj = JSON.parse(encryptedData);
    // const encryptData = await encryptLicense(licenseObj, ENCRYPTION_KEY);
    // console.log("Encrypted Data:", encryptData);

    const licenseData = await decryptLicense(encryptedData, ENCRYPTION_KEY);
    console.log('licenseData',licenseData);

    if (licenseData.softwareName !== softwareName) {
      throwLicenseError(ERROR_CODES.LICENSE_MISSING);
    }

    await validateExpiration(licenseData.expiryDate);

    const stFilePath = await resolveLicensePath(basePath, softwareName, "st.dat",);
    const stRawData = await loadST(stFilePath);

    const licenseStData = await decryptLicense(stRawData, ENCRYPTION_KEY);
    //const stateData = JSON.parse(licenseStData);
     
    // const encryptedState = await encryptLicense(stRawData, ENCRYPTION_KEY);
    // console.log("Encrypted State:", encryptedState);

    await checkClockRollback(licenseStData.lastSeen);
    
    const licenseFingerprint = licenseData.hardwareHash;
    if (licenseFingerprint) {
      validateHardware(licenseFingerprint, currentFingerprint);
    }
    
    const signaturePayload = `${licenseFingerprint}|${licenseData.expiryDate}|${licenseData.softwareName}`;
    const licenseSignature = licenseData.signature;
    const publicKey = keys().publicKey;

    await verifySignature(signaturePayload, licenseSignature, publicKey);
    await saveState(softwareName, platform, stFilePath, licenseStData.lastSeen);

    return {
      valid: true,
      message: "License verified successfully!",
      //license: licenseData,
    };
  } catch (error) {
    console.error("License Validation Failed:", error);
    return {
      valid: false,
      code: error.code,
      error: error.message,
      ...(error.resolution && { resolution: error.resolution })
    };
  }
};

export function throwLicenseError(errorObj, extra = {}) {
  const err = new Error(errorObj.message);
  err.code = errorObj.code;
  Object.assign(err, extra);
  throw err;
}
