import { lmsService } from "../../lms/services/lmsService.js";
import { centralAdminTransactionService } from "../../../integrations/central-admin/services/centralAdminTransactionService.js";
import { resolveTerminalIdFromPayload } from "../../../integrations/lms/settings/lmsCommunicationSettingsLoader.js";
import { env } from "../../../config/env.js";
import { logger } from "../../../config/logger.js";
import { AppError } from "../../../common/errors/AppError.js";
import { ERROR_CODES } from "../../../common/errors/errorCodes.js";
import { Institute, Role, Transaction, UsersInstituteMap } from "../../../models/index.js";
import { ROLE_NAMES } from "../../../common/constants/roles.js";
import { assertRuntimeTransactionContext } from "../validators/runtimeTransactionValidator.js";

const toArray = (value) => (Array.isArray(value) ? value : [value]);

export class RuntimeService {
  async resolveInstituteId(insid) {
    const text = String(insid).trim();
    const numericId = Number(text);
    if (!Number.isNaN(numericId) && Number.isInteger(numericId) && numericId > 0) {
      return numericId;
    }

    const institute = await Institute.findOne({
      where: { name: text, status: true },
      attributes: ["id"]
    });
    if (!institute) {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: "insid is invalid"
      });
    }
    return Number(institute.id);
  }

  normalizeOperationRows(result) {
    return result?.data || result?.results || [];
  }

  async assertInstituteAccess(auth, instituteId) {
    const role = await Role.findByPk(auth.role_id);
    if (role?.issuperadmin || role?.name === ROLE_NAMES.SUPERADMIN) {
      return;
    }
    const mapping = await UsersInstituteMap.findOne({
      where: { users_id: auth.userid, institute_id: instituteId }
    });
    if (!mapping) {
      throw new AppError({
        statusCode: 403,
        code: ERROR_CODES.FORBIDDEN,
        message: "Unauthorized institute access"
      });
    }
  }

  async logTransactions({ instituteId, terminalId = null, patronId = "", itemIds = [], type, result, userId }) {
    const resultRows = this.normalizeOperationRows(result);
    const rows = toArray(itemIds).map((itemId) => {
      const resultRow = resultRows.find((r) => String(r.itemid) === String(itemId));
      const isSuccess = resultRow ? resultRow.status === "SUCCESS" : result?.status === true;
      return {
        institute_id: instituteId,
        terminal_id: terminalId,
        type,
        cardid: patronId || "",
        bookid: itemId || "",
        title: resultRow?.title || "",
        duedate: resultRow?.duedate || null,
        fine: Number(resultRow?.fine || 0),
        status: isSuccess ? type : "fail",
        remarks: isSuccess ? "" : resultRow?.remarks || result?.message || "LMS operation failed",
        createdat: new Date(),
        lastmodifiedat: new Date(),
        createdby: userId,
        lastmodifiedby: userId
      };
    });
    if (rows.length) {
      await Transaction.bulkCreate(rows);
    }
  }

  queueCentralAdminSync(params) {
    const run = () =>
      this.syncCentralAdminTransactions(params).catch((error) => {
        logger.error("Background Central Admin sync failed", {
          functionality: params.functionality,
          error: error.message
        });
      });

    if (env.centralAdmin.syncAsync) {
      void run();
      return;
    }

    return run();
  }

  buildCentralAdminSyncParams({
    functionality,
    patronId,
    itemIds,
    result,
    branch,
    system,
    university,
    instituteId,
    terminalId,
    userId
  }) {
    return {
      functionality,
      patronId,
      itemIds,
      result,
      branch,
      system,
      university,
      instituteId,
      terminalId,
      userId
    };
  }

  async syncCentralAdminTransactions({
    functionality,
    patronId,
    itemIds,
    result,
    branch,
    system,
    university,
    instituteId = null,
    terminalId = null,
    userId = null
  }) {
    await centralAdminTransactionService.syncTransactions({
      functionality,
      patronId,
      itemIds,
      result,
      branch,
      system,
      university,
      instituteId,
      terminalId,
      userId
    });
  }

  async lookupUser(payload, auth) {
    const instituteId = await this.resolveInstituteId(payload.insid);
    await this.assertInstituteAccess(auth, instituteId);
    const result = await lmsService.execute({
      instituteId,
      operation: "lookupUser",
      payload
    });
    return {
      status: Boolean(result?.status),
      message: result?.status ? "success" : result?.message || "failed",
      patronid: result?.patronid || "",
      name: result?.name || "",
      department: result?.department || "",
      email: result?.email || "",
      mobile: result?.mobile || "",
      photo: result?.photo || null,
      fine: result?.fine || "0",
      limit: result?.limit || "0",
      loaneditemscount: result?.loaneditemscount || "0",
      loaneditems: result?.loaneditems || [],
      overdueitemscount: result?.overdueitemscount || "0",
      overdueitems: result?.overdueitems || []
    };
  }

  async lookupItem(payload, auth) {
    if (!Array.isArray(payload.itemid) || payload.itemid.length === 0) {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: "itemid must be a non-empty array"
      });
    }
    const instituteId = await this.resolveInstituteId(payload.insid);
    await this.assertInstituteAccess(auth, instituteId);
    const results = [];
    for (const itemid of payload.itemid) {
      let result;
      try {
        result = await lmsService.execute({
          instituteId,
          operation: "lookupItem",
          payload: {
            ...payload,
            itemid: String(itemid)
          }
        });
      } catch (error) {
        if (error instanceof AppError && error.statusCode < 500) {
          results.push({
            itemid: String(itemid),
            title: "Item not found"
          });
          continue;
        }
        throw error;
      }

      results.push({
        itemid: result?.itemid || itemid,
        title:
          result?.status === false
            ? result.title || result.message || "Item not found"
            : result?.title || ""
      });
    }
    return {
      status: true,
      message: "success",
      data: results
    };
  }

  async checkout(payload, auth) {
    if (!payload.patronid || typeof payload.patronid !== "string") {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: "patronid is mandatory and must be string"
      });
    }
    if (!Array.isArray(payload.itemid) || payload.itemid.length === 0) {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: "itemid must be a non-empty array"
      });
    }
    const { branch, system, university } = assertRuntimeTransactionContext(payload);
    const instituteId = await this.resolveInstituteId(payload.insid);
    await this.assertInstituteAccess(auth, instituteId);
    const terminalId = resolveTerminalIdFromPayload(payload);
    const result = await lmsService.execute({
      instituteId,
      operation: "checkout",
      payload
    });
    await this.logTransactions({
      instituteId,
      terminalId,
      patronId: payload.patronid,
      itemIds: payload.itemid,
      type: "issue",
      result,
      userId: auth.userid
    });
    this.queueCentralAdminSync(
      this.buildCentralAdminSyncParams({
        functionality: "Issue",
        patronId: payload.patronid,
        itemIds: payload.itemid,
        result,
        branch,
        system,
        university,
        instituteId,
        terminalId,
        userId: auth.userid
      })
    );
    return {
      status: true,
      message: "success",
      patronid: result?.patronid || payload.patronid,
      data: this.normalizeOperationRows(result)
    };
  }

  async checkin(payload, auth) {
    if (!Array.isArray(payload.itemid) || payload.itemid.length === 0) {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: "itemid must be a non-empty array"
      });
    }
    const { branch, system, university } = assertRuntimeTransactionContext(payload);
    const instituteId = await this.resolveInstituteId(payload.insid);
    await this.assertInstituteAccess(auth, instituteId);
    const terminalId = resolveTerminalIdFromPayload(payload);
    const result = await lmsService.execute({
      instituteId,
      operation: "checkin",
      payload
    });
    const patronId = result?.patronid || "";
    await this.logTransactions({
      instituteId,
      terminalId,
      patronId,
      itemIds: payload.itemid,
      type: "return",
      result,
      userId: auth.userid
    });
    this.queueCentralAdminSync(
      this.buildCentralAdminSyncParams({
        functionality: "Return",
        patronId,
        itemIds: payload.itemid,
        result,
        branch,
        system,
        university,
        instituteId,
        terminalId,
        userId: auth.userid
      })
    );
    return {
      status: true,
      message: "success",
      patronid: patronId,
      data: this.normalizeOperationRows(result)
    };
  }

  async renew(payload, auth) {
    if (!payload.patronid || typeof payload.patronid !== "string") {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: "patronid is mandatory and must be string"
      });
    }
    if (!Array.isArray(payload.itemid) || payload.itemid.length === 0) {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: "itemid must be a non-empty array"
      });
    }
    const { branch, system, university } = assertRuntimeTransactionContext(payload);
    const instituteId = await this.resolveInstituteId(payload.insid);
    await this.assertInstituteAccess(auth, instituteId);
    const terminalId = resolveTerminalIdFromPayload(payload);
    const result = await lmsService.execute({
      instituteId,
      operation: "renew",
      payload
    });
    await this.logTransactions({
      instituteId,
      terminalId,
      patronId: payload.patronid,
      itemIds: payload.itemid,
      type: "renew",
      result,
      userId: auth.userid
    });
    this.queueCentralAdminSync(
      this.buildCentralAdminSyncParams({
        functionality: "Renew",
        patronId: payload.patronid,
        itemIds: payload.itemid,
        result,
        branch,
        system,
        university,
        instituteId,
        terminalId,
        userId: auth.userid
      })
    );
    return {
      status: true,
      message: "success",
      patronid: result?.patronid || payload.patronid,
      name: result?.name || "",
      data: this.normalizeOperationRows(result)
    };
  }
}

export const runtimeService = new RuntimeService();
