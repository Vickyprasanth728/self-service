import { listTerminals } from "../services/systemTerminalService.js";

export class SystemController {
  async listTerminals(req, res, next) {
    try {
      const result = await listTerminals(req.query);
      return res.status(200).json(result);
    } catch (error) {
      return next(error);
    }
  }
}

export const systemController = new SystemController();
