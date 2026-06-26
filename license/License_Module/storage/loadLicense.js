import fs from "fs/promises";
import { ERROR_CODES } from "../utils/errorCodes.js";
import { throwLicenseError } from "../core/verifyLicense.js";

export async function loadLS(licensePath) {
  const rawData = await fs.readFile(licensePath, "utf-8");

  if (!rawData || rawData.trim().length === 0) {
    throwLicenseError(ERROR_CODES.LICENSE_REQUIRED);
  }

  return rawData;
}

export async function loadST(licensePath) {
  const rawData = await fs.readFile(licensePath, "utf-8");

  if (!rawData || rawData.trim().length === 0) {
    throwLicenseError(ERROR_CODES.LICENSE_REQUIRED);
  }

  return rawData;
}
