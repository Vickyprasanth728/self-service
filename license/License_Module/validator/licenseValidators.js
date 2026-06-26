import { ERROR_CODES } from "../utils/errorCodes.js";
import { throwLicenseError } from "../core/verifyLicense.js";

export async function validateExpiration(expiryDate) {
  const today = new Date();
  const expiry = new Date(expiryDate + "T00:00:00");
  today.setHours(0, 0, 0, 0);
  expiry.setHours(0, 0, 0, 0);
  const format = (d) => `${String(d.getDate()).padStart(2, "0")}-${String(d.getMonth() + 1).padStart(2, "0")}-${d.getFullYear()}`;
  console.log("Current Date:", format(today));
  console.log("Expiry Date:", format(expiry));

  if (expiry < today) {
    throwLicenseError(ERROR_CODES.LICENSE_EXPIRED);
  }

  return true;
}

export async function checkClockRollback(lastDate) {
  console.log("Last Date:", lastDate);
  const today = new Date();
  const last = new Date(lastDate);
  today.setHours(0, 0, 0, 0);
  last.setHours(0, 0, 0, 0);
  //const format = (d) =>`${String(d.getDate()).padStart(2, "0")}-${String(d.getMonth() + 1).padStart(2, "0")}-${d.getFullYear()}`;
  
  if (today < last) {
    throwLicenseError(ERROR_CODES.CLOCK_TAMPERED);
  }

  return true;
}

export function validateHardware(licenseHash, currentHash) {
  if (licenseHash !== currentHash) {
    throwLicenseError(ERROR_CODES.HARDWARE_TAMPERED);
  }
  return true;
}
