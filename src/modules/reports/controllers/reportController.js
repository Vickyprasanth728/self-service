import { successResponse } from "../../../common/response/apiResponse.js";
import { reportService } from "../services/reportService.js";
import { validateExecuteReport, validateExportReport } from "../validators/reportValidator.js";

const sendExportFile = (res, file) => {
  res.setHeader("Content-Type", file.contentType);
  res.setHeader("Content-Disposition", `attachment; filename="${file.filename}"`);
  return res.status(200).send(file.buffer);
};

export class ReportController {
  async list(req, res, next) {
    try {
      const data = await reportService.listSidebarReports();
      return successResponse(res, "success", data);
    } catch (error) {
      return next(error);
    }
  }

  async reportsList(req, res, next) {
    try {
      const data = await reportService.listReports();
      return successResponse(res, "success", data);
    } catch (error) {
      return next(error);
    }
  }

  async getById(req, res, next) {
    try {
      const includeQuery =
        String(req.query.includeQuery ?? "")
          .trim()
          .toLowerCase() === "true";
      const data = await reportService.getReportDetails(req.params.id, { includeQuery });
      return successResponse(res, "success", data);
    } catch (error) {
      return next(error);
    }
  }

  async execute(req, res, next) {
    try {
      const payload = validateExecuteReport(req.body);
      const format = String(payload.format ?? "").trim().toLowerCase();

      if (format === "pdf" || format === "excel") {
        const file = await reportService.exportReport(req.params.id, payload, req.auth);
        return sendExportFile(res, file);
      }

      const data = await reportService.executeReport(req.params.id, payload, req.auth);
      return successResponse(res, "success", data);
    } catch (error) {
      return next(error);
    }
  }

  async export(req, res, next) {
    try {
      const payload = validateExportReport(req.body);
      const file = await reportService.exportReport(req.params.id, payload, req.auth);
      return sendExportFile(res, file);
    } catch (error) {
      return next(error);
    }
  }

  async filterOptions(req, res, next) {
    try {
      const data = await reportService.getFilterOptions(
        req.params.id,
        req.params.filterId,
        req.query,
        req.auth
      );
      return successResponse(res, "success", data);
    } catch (error) {
      return next(error);
    }
  }
}

export const reportController = new ReportController();
