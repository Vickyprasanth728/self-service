import path from "path";
import os from "os";
import fs from "fs";
import { ERROR_CODES } from "../utils/errorCodes.js";
import { throwLicenseError } from "../core/verifyLicense.js";

export async function resolveLicensePath(basePath, softwareName, file, currentFingerprint) {
  const filePath = path.join(basePath, softwareName, file);

  if (!fs.existsSync(filePath)) {
    throwLicenseError(ERROR_CODES.LICENSE_REQUIRED, {
      resolution: currentFingerprint
    });
  }

  return filePath;
}


export async function getBasePath(platform) {
  //const platform = os.platform();

  const DomainName = process.env.DOMAIN_NAME;
  if (!DomainName || DomainName.trim() === "") {
    throwLicenseError(ERROR_CODES.INVALID_DOMAIN_PATH);
  }

  if (platform === "win32") return path.join("C:", "2cqr");
  if (platform === "linux") return path.join("/", "var", "www", "html", DomainName, "license_file", "2cqr");

  throwLicenseError(ERROR_CODES.UNSUPPORTED_OS);
}

// export async function getBasePath(platform) {
//   //const platform = os.platform();

//   if (platform === "win32") return path.join("C:", "2cqr");
//   if (platform === "linux") return path.join("/", "var", "www", "html", "asset_backend", "license_file", "2cqr");

//   throwLicenseError(ERROR_CODES.UNSUPPORTED_OS);
// }
