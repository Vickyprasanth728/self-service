import { successResponse } from "../../../common/response/apiResponse.js";
import { dropdownService } from "../services/dropdownService.js";

export class DropdownController {
  async institute(req, res, next) {
    try {
      const data = await dropdownService.institutes(req.auth);
      return successResponse(res, "", data);
    } catch (error) {
      return next(error);
    }
  }

  async roles(req, res, next) {
    try {
      const data = await dropdownService.roles(req.auth);
      return successResponse(res, "", data);
    } catch (error) {
      return next(error);
    }
  }

  async fpermissions(_req, res, next) {
    try {
      const data = await dropdownService.featurePermissions();
      return successResponse(res, "", data);
    } catch (error) {
      return next(error);
    }
  }

  async bpermissions(_req, res, next) {
    try {
      const data = await dropdownService.businessPermissions();
      return successResponse(res, "", data);
    } catch (error) {
      return next(error);
    }
  }
}

export const dropdownController = new DropdownController();
