import { getKioskPassword } from "../services/settingsPasswordService.js";

export class SettingsController {
  async defaultSettings(req, res, next) {
    try {
      const result = await getKioskPassword(req.query);
      return res.status(200).json(result);
    } catch (error) {
      return next(error);
    }
  }
}

export const settingsController = new SettingsController();
