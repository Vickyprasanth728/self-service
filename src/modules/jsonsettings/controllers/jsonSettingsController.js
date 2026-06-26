import { jsonSettingsService } from "../services/jsonSettingsService.js";

export class JsonSettingsController {
  async list(req, res, next) {
    try {
      const result = await jsonSettingsService.list(req.query);
      return res.status(200).json({
        status: true,
        message: result.message,
        count: result.count,
        data: result.data
      });
    } catch (error) {
      return next(error);
    }
  }

  async findById(req, res, next) {
    try {
      const data = await jsonSettingsService.findById(Number(req.params.id));
      return res.status(200).json({
        status: true,
        message: "Data retrieved successfully",
        data
      });
    } catch (error) {
      return next(error);
    }
  }

  async update(req, res, next) {
    try {
      await jsonSettingsService.update(
        Number(req.params.id),
        req.body?.value,
        req.auth.userid
      );
      return res.status(200).json({
        status: true,
        message: "JSON settings updated successfully"
      });
    } catch (error) {
      return next(error);
    }
  }
}

export const jsonSettingsController = new JsonSettingsController();
