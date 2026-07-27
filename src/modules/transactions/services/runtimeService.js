import { lmsService } from "../../lms/services/lmsService.js";
import { centralAdminTransactionService } from "../../../integrations/central-admin/services/centralAdminTransactionService.js";
import { resolveTerminalIdFromPayload } from "../../../integrations/lms/settings/lmsCommunicationSettingsLoader.js";
import { isBookDuplicationEnabled } from "../../../integrations/runtime/settings/bookDuplicationLoader.js";
import { isCardDuplicationEnabled } from "../../../integrations/runtime/settings/cardDuplicationLoader.js";
import { runWithServerTimeout } from "../../../integrations/runtime/settings/serverTimeoutLoader.js";
import { enrichLookupUserPhotoFromKoha } from "../../../integrations/koha/services/kohaLookupUserPhoto.js";
import { AppError } from "../../../common/errors/AppError.js";
import { ERROR_CODES } from "../../../common/errors/errorCodes.js";
import { Institute, Role, Transaction, UsersInstituteMap } from "../../../models/index.js";
import { ROLE_NAMES } from "../../../common/constants/roles.js";
import { assertRuntimeTransactionContext } from "../validators/runtimeTransactionValidator.js";
import { normalizeBookMappings, resolveBookDuplicateFlags } from "./bookDuplication.js";
import { normalizeCardMappings, resolveCardDuplicateFlags } from "./cardDuplication.js";

const toArray = (value) => (Array.isArray(value) ? value : [value]);

const resolveUserIn = (auth) =>
  String(auth?.username || auth?.user?.username || auth?.name || "").trim();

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
    return centralAdminTransactionService.queueSync(params);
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
    userId,
    userIn = "",
    payload = {}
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
      userId,
      userIn,
      payload
    };
  }

  async syncCentralAdminTransactions(params) {
    await centralAdminTransactionService.syncSafely(params);
  }

  async lookupUser(payload, auth) {
    const instituteId = await this.resolveInstituteId(payload.insid);
    await this.assertInstituteAccess(auth, instituteId);
    const terminalId = resolveTerminalIdFromPayload(payload);

    const mappings = normalizeCardMappings(payload.cardMappings);
    if (mappings.length) {
      const duplicationEnabled = await isCardDuplicationEnabled({
        instituteId,
        terminalId,
        payload
      });
      if (duplicationEnabled) {
        const flags = await resolveCardDuplicateFlags(instituteId, mappings);
        if (flags.some(Boolean)) {
          return {
            status: false,
            message: "Duplicate card"
          };
        }
      }
    }

    return runWithServerTimeout({ instituteId, terminalId }, async () => {
      const result = await lmsService.execute({
        instituteId,
        operation: "lookupUser",
        payload
      });

      const patronid = result?.patronid || payload?.uid || payload?.patronid || "";
      let photo = result?.photo || null;

      if (result?.status && patronid) {
        photo = await enrichLookupUserPhotoFromKoha({
          instituteId,
          terminalId,
          payload,
          patronId: patronid,
          currentPhoto: photo
        });
      }

      return {
        status: Boolean(result?.status),
        message: result?.status ? "success" : result?.message || "failed",
        patronid: result?.patronid || "",
        name: result?.name || "",
        department: result?.department || "",
        email: result?.email || "",
        mobile: result?.mobile || "",
        photo: photo || null,
        fine: result?.fine || "0",
        limit: result?.limit || "0",
        loaneditemscount: result?.loaneditemscount || "0",
        loaneditems: result?.loaneditems || [],
        overdueitemscount: result?.overdueitemscount || "0",
        overdueitems: result?.overdueitems || []
      };
    });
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
    const terminalId = resolveTerminalIdFromPayload(payload);

    const results = await runWithServerTimeout({ instituteId, terminalId }, async () => {
      const rows = [];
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
            rows.push({
              itemid: String(itemid),
              title: "Item not found"
            });
            continue;
          }
          throw error;
        }

        rows.push({
          itemid: result?.itemid || itemid,
          title:
            result?.status === false
              ? result.title || result.message || "Item not found"
              : result?.title || ""
        });
      }
      return rows;
    });

    const mappings = normalizeBookMappings(payload.bookMappings);
    if (mappings.length) {
      const duplicationEnabled = await isBookDuplicationEnabled({
        instituteId,
        terminalId,
        payload
      });
      if (duplicationEnabled) {
        const flags = await resolveBookDuplicateFlags(instituteId, mappings);
        for (let i = 0; i < results.length; i += 1) {
          results[i].duplicate = Boolean(flags[i]);
        }
      }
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
    const result = await runWithServerTimeout({ instituteId, terminalId }, async () =>
      lmsService.execute({
        instituteId,
        operation: "checkout",
        payload
      })
    );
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
        userId: auth.userid,
        userIn: resolveUserIn(auth),
        payload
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
    const result = await runWithServerTimeout({ instituteId, terminalId }, async () =>
      lmsService.execute({
        instituteId,
        operation: "checkin",
        payload
      })
    );
    const rows = this.normalizeOperationRows(result);
    const patronId =
      rows.find((row) => row?.patronid || row?.patronId)?.patronid ||
      rows.find((row) => row?.patronid || row?.patronId)?.patronId ||
      result?.patronid ||
      payload.patronid ||
      "";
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
        userId: auth.userid,
        userIn: resolveUserIn(auth),
        payload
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
    const result = await runWithServerTimeout({ instituteId, terminalId }, async () =>
      lmsService.execute({
        instituteId,
        operation: "renew",
        payload
      })
    );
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
        userId: auth.userid,
        userIn: resolveUserIn(auth),
        payload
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
