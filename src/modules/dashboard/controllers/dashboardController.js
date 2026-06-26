import { successResponse } from "../../../common/response/apiResponse.js";
import { dashboardService } from "../services/dashboardService.js";

export class DashboardController {
  async overview(req, res, next) {
    try {
      const data = await dashboardService.getOverview(req.query, req.auth);
      return successResponse(res, "success", data);
    } catch (error) {
      return next(error);
    }
  }

  async summary(req, res, next) {
    try {
      const data = await dashboardService.getSummary(req.query, req.auth);
      return successResponse(res, "success", data);
    } catch (error) {
      return next(error);
    }
  }

  async totalTransactions(req, res, next) {
    try {
      const data = await dashboardService.getTotalTransactions(req.query, req.auth);
      return successResponse(res, "success", data);
    } catch (error) {
      return next(error);
    }
  }

  async peakActivity(req, res, next) {
    try {
      const data = await dashboardService.getPeakActivity(req.query, req.auth);
      return successResponse(res, "success", data);
    } catch (error) {
      return next(error);
    }
  }

  async recentIssues(req, res, next) {
    try {
      const data = await dashboardService.getRecentIssues(req.query, req.auth);
      return successResponse(res, "success", data);
    } catch (error) {
      return next(error);
    }
  }
}

export const dashboardController = new DashboardController();
