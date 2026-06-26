import { runtimeService } from "../services/runtimeService.js";

export class RuntimeController {
  async lookupUser(req, res, next) {
    try {
      const data = await runtimeService.lookupUser(req.body, req.auth);
      return res.status(200).json(data);
    } catch (error) {
      return next(error);
    }
  }

  async lookupItem(req, res, next) {
    try {
      const data = await runtimeService.lookupItem(req.body, req.auth);
      return res.status(200).json(data);
    } catch (error) {
      return next(error);
    }
  }

  async checkout(req, res, next) {
    try {
      const data = await runtimeService.checkout(req.body, req.auth);
      return res.status(200).json(data);
    } catch (error) {
      return next(error);
    }
  }

  async checkin(req, res, next) {
    try {
      const data = await runtimeService.checkin(req.body, req.auth);
      return res.status(200).json(data);
    } catch (error) {
      return next(error);
    }
  }

  async renew(req, res, next) {
    try {
      const data = await runtimeService.renew(req.body, req.auth);
      return res.status(200).json(data);
    } catch (error) {
      return next(error);
    }
  }
}

export const runtimeController = new RuntimeController();
