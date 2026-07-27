import {
  mergeLicenseRequest,
  validateLicenseCommon
} from "../validators/licenseValidator.js";
import {
  createNewLicense,
  verifyLicenseOnline,
  renewLicense
} from "../services/license.service.js";
import { licenseSuccess } from "../utils/licenseResponse.js";
import { handleLicenseError } from "../utils/handleLicenseError.js";
import { getRequestMeta } from "../utils/requestAuth.js";

export const licenseController = {
  async createNew(req, res) {
    try {
      const validated = validateLicenseCommon(req.body || {}, { requireSoftwareKey: true });
      const result = await createNewLicense(validated, getRequestMeta(req));
      // ICS: return only result.data (activation-server payload), not DB row
      return licenseSuccess(res, result.data, 201);
    } catch (err) {
      return handleLicenseError(err, req, res);
    }
  },

  async verify(req, res) {
    try {
      const merged = mergeLicenseRequest(req);
      const validated = validateLicenseCommon(merged, { requireSoftwareKey: true });
      const data = await verifyLicenseOnline(validated, getRequestMeta(req));
      return licenseSuccess(res, data, 200);
    } catch (err) {
      return handleLicenseError(err, req, res);
    }
  },

  async renew(req, res) {
    try {
      const validated = validateLicenseCommon(req.body || {}, { requireSoftwareKey: true });
      const result = await renewLicense(validated, getRequestMeta(req));
      // ICS: return only result.data
      return licenseSuccess(res, result.data, 200);
    } catch (err) {
      return handleLicenseError(err, req, res);
    }
  }
};
