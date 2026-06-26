import { dropdownService } from "../../dropdown/services/dropdownService.js";

export class FPermissionsController {
  async nested(_req, res, next) {
    try {
      const data = await dropdownService.featurePermissions();
      return res.status(200).json({
        status: true,
        count: data.length,
        data
      });
    } catch (error) {
      return next(error);
    }
  }
}

export const fpermissionsController = new FPermissionsController();
