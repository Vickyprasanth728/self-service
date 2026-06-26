import { successResponse } from "../../../common/response/apiResponse.js";
import { AppError } from "../../../common/errors/AppError.js";
import { ERROR_CODES } from "../../../common/errors/errorCodes.js";
import { Terminal } from "../../../models/index.js";
import { configService } from "../services/configService.js";

const parseSearch = (q) => (q.search ?? q.q ?? q.keyword)?.trim() ?? "";

const resolveConfigRequest = async (req) => {
  const q = req.query;
  const instituteTerminalId = q.institute_terminal_id;
  const instituteIdRaw = q.institute_id;
  const terminalIdRaw = q.terminal_id;

  if (instituteTerminalId) {
    const terminal = await Terminal.findByPk(Number(instituteTerminalId));
    if (!terminal) {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: "Invalid institute_terminal_id"
      });
    }

    return {
      instituteId: Number(terminal.institute_id),
      terminalId: Number(terminal.id),
      page: q.page,
      pageSize: q.pageSize ?? q.pagesize,
      id: q.id,
      issId: q.iss_id ?? q.institutesidebar_id,
      search: parseSearch(q)
    };
  }

  if (!instituteIdRaw) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: "institute_id or institute_terminal_id is required"
    });
  }

  return {
    instituteId: Number(instituteIdRaw),
    terminalId:
      terminalIdRaw !== undefined && terminalIdRaw !== null && terminalIdRaw !== ""
        ? Number(terminalIdRaw)
        : null,
    page: q.page,
    pageSize: q.pageSize ?? q.pagesize,
    id: q.id,
    issId: q.iss_id ?? q.institutesidebar_id,
    search: parseSearch(q)
  };
};

export class ConfigController {
  async businessSettings(req, res, next) {
    try {
      const ctx = await resolveConfigRequest(req);
      const data = await configService.getBusinessSettings({
        auth: req.auth,
        instituteId: ctx.instituteId,
        terminalId: ctx.terminalId,
        businessSettingId: ctx.id,
        page: ctx.page,
        pageSize: ctx.pageSize
      });
      return successResponse(res, "Data retrieved successfully", data);
    } catch (error) {
      return next(error);
    }
  }

  async sidebar(req, res, next) {
    try {
      const ctx = await resolveConfigRequest(req);
      const data = await configService.getSidebar({
        auth: req.auth,
        instituteId: ctx.instituteId,
        terminalId: ctx.terminalId,
        issRecordId: ctx.issId
      });
      return successResponse(res, "Data retrieved successfully", data);
    } catch (error) {
      return next(error);
    }
  }

  async screen(req, res, next) {
    try {
      const ctx = await resolveConfigRequest(req);
      const data = await configService.getScreenConfigs({
        auth: req.auth,
        instituteId: ctx.instituteId,
        terminalId: ctx.terminalId,
        recordId: ctx.id,
        page: ctx.page,
        pageSize: ctx.pageSize
      });
      return successResponse(res, "Data retrieved successfully", data);
    } catch (error) {
      return next(error);
    }
  }

  async flow(req, res, next) {
    try {
      const ctx = await resolveConfigRequest(req);
      const data = await configService.getFlowConfigs({
        auth: req.auth,
        instituteId: ctx.instituteId,
        terminalId: ctx.terminalId,
        recordId: ctx.id,
        page: ctx.page,
        pageSize: ctx.pageSize
      });
      return successResponse(res, "Data retrieved successfully", data);
    } catch (error) {
      return next(error);
    }
  }

  async settings(req, res, next) {
    try {
      const ctx = await resolveConfigRequest(req);
      const data = await configService.getSettingsConfig({
        auth: req.auth,
        instituteId: ctx.instituteId,
        terminalId: ctx.terminalId,
        page: ctx.page,
        pageSize: ctx.pageSize
      });
      return successResponse(res, "Data retrieved successfully", data);
    } catch (error) {
      return next(error);
    }
  }

  async legacyScreenConfig(req, res, next) {
    try {
      const hasScopedQuery =
        req.query.institute_terminal_id !== undefined || req.query.institute_id !== undefined;
      const ctx = hasScopedQuery ? await resolveConfigRequest(req) : null;
      const data = await configService.listScreenConfigsLegacy({
        auth: req.auth,
        instituteId: ctx?.instituteId ?? null,
        terminalId: ctx?.terminalId ?? null
      });
      return res.status(200).json(data);
    } catch (error) {
      return next(error);
    }
  }

  async legacyFlowConfig(req, res, next) {
    try {
      const hasScopedQuery =
        req.query.institute_terminal_id !== undefined || req.query.institute_id !== undefined;
      const ctx = hasScopedQuery ? await resolveConfigRequest(req) : null;
      const data = await configService.listFlowConfigsLegacy({
        auth: req.auth,
        instituteId: ctx?.instituteId ?? null,
        terminalId: ctx?.terminalId ?? null
      });
      return res.status(200).json(data);
    } catch (error) {
      return next(error);
    }
  }

  async legacyInstituteErrorMap(req, res, next) {
    try {
      const ctx = await resolveConfigRequest(req);
      const data = await configService.listInstituteErrorMappingsLegacy({
        auth: req.auth,
        instituteId: ctx.instituteId,
        terminalId: ctx.terminalId
      });
      return res.status(200).json(data);
    } catch (error) {
      return next(error);
    }
  }

  async legacyInstituteSidebarSettings(req, res, next) {
    try {
      const ctx = await resolveConfigRequest(req);
      const data = await configService.listInstituteSidebarSettingsLegacy({
        auth: req.auth,
        instituteId: ctx.instituteId,
        terminalId: ctx.terminalId
      });
      return res.status(200).json(data);
    } catch (error) {
      return next(error);
    }
  }

  async updateControlBusinesssettings(req, res, next) {
    try {
      await configService.updateControlBusinesssettings({
        ...req.body,
        lastmodifiedby: req.auth.userid
      });
      return successResponse(res, "Updated successfully");
    } catch (error) {
      return next(error);
    }
  }

  async updateControlISS(req, res, next) {
    try {
      await configService.updateControlISS({
        ...req.body,
        lastmodifiedby: req.auth.userid
      });
      return successResponse(res, "Updated successfully");
    } catch (error) {
      return next(error);
    }
  }

  async updateControlInsErrMap(req, res, next) {
    try {
      await configService.updateControlInsErrMap({
        ...req.body,
        lastmodifiedby: req.auth.userid
      });
      return successResponse(res, "Updated successfully");
    } catch (error) {
      return next(error);
    }
  }

  async updateScreenConfig(req, res, next) {
    try {
      const ctx = await resolveConfigRequest(req);
      await configService.updateScopedScreenConfig({
        auth: req.auth,
        id: req.params.id,
        instituteId: ctx.instituteId,
        terminalId: ctx.terminalId,
        value: req.body?.value,
        lastmodifiedby: req.auth.userid
      });
      return successResponse(res, "Updated successfully");
    } catch (error) {
      return next(error);
    }
  }

  async updateFlowConfig(req, res, next) {
    try {
      const ctx = await resolveConfigRequest(req);
      await configService.updateScopedFlowConfig({
        auth: req.auth,
        id: req.params.id,
        instituteId: ctx.instituteId,
        terminalId: ctx.terminalId,
        value: req.body?.value,
        lastmodifiedby: req.auth.userid
      });
      return successResponse(res, "Updated successfully");
    } catch (error) {
      return next(error);
    }
  }
}

export const configController = new ConfigController();

