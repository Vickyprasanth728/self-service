import { createAuditLog } from "../repositories/licenseRepository.js";

export const writeLicenseAudit = async ({
  licenseId,
  action,
  requestPayload,
  responseCode,
  ipAddress
}) => {
  try {
    await createAuditLog({
      licenseId,
      action,
      requestPayload,
      responseCode,
      ipAddress
    });
  } catch {
    // Audit must not break the main license flow
  }
};
