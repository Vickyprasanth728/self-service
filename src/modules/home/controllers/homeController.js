import { getNewArrivals, getTopUsers } from "../services/homeService.js";

export class HomeController {
  async topUsers(req, res, next) {
    try {
      const result = await getTopUsers(req.body);
      return res.status(200).json(result);
    } catch (error) {
      return next(error);
    }
  }

  async newArrivals(req, res, next) {
    try {
      const result = await getNewArrivals(req.body);
      return res.status(200).json(result);
    } catch (error) {
      return next(error);
    }
  }
}

export const homeController = new HomeController();
