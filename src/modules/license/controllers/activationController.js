import { validateActivationRequest } from "../validators/licenseValidator.js";
import {
  checkActivationStatus,
  requestActivationRemote
} from "../services/activation.service.js";
import { activationSuccess } from "../utils/licenseResponse.js";
import { handleLicenseError } from "../utils/handleLicenseError.js";
import { getRequestMeta } from "../utils/requestAuth.js";

export const activationController = {
  async checkStatus(req, res) {
    try {
      const validated = validateActivationRequest(req.body || {});
      const result = await checkActivationStatus(validated, getRequestMeta(req));
      return activationSuccess(res, result, 200);
    } catch (err) {
      return handleLicenseError(err, req, res);
    }
  },

  async request(req, res) {
    try {
      const validated = validateActivationRequest(req.body || {});
      const result = await requestActivationRemote(validated, getRequestMeta(req));
      return activationSuccess(res, result, 202);
    } catch (err) {
      return handleLicenseError(err, req, res);
    }
  }
};
