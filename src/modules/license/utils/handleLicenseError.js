import { isLicenseError, LicenseError } from "./LicenseError.js";
import { licenseFailure } from "./licenseResponse.js";
import { logger } from "../../../config/logger.js";

export const handleLicenseError = (err, req, res) => {
  if (isLicenseError(err)) {
    logger.warn("License error", {
      path: req?.originalUrl,
      method: req?.method,
      code: err.code,
      message: err.message,
      mismatchField: err.mismatchField
    });
    return licenseFailure(res, err);
  }

  if (err?.name === "SequelizeDatabaseError" || err?.parent?.code === "ER_NO_SUCH_TABLE") {
    const missing =
      typeof err?.parent?.sqlMessage === "string" &&
      /license/i.test(err.parent.sqlMessage) &&
      /doesn't exist|ER_NO_SUCH_TABLE|1146/.test(String(err.parent.sqlMessage) + String(err.parent?.errno));

    if (missing || err?.parent?.errno === 1146) {
      return licenseFailure(res, new LicenseError("DATABASE_NOT_READY"));
    }
  }

  logger.error("Unhandled license exception", {
    path: req?.originalUrl,
    method: req?.method,
    error: err?.message,
    stack: err?.stack
  });

  return licenseFailure(res, new LicenseError("INTERNAL_SERVER_ERROR"));
};
