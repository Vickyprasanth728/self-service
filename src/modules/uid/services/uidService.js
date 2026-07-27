import { QueryTypes } from "sequelize";
import { sequelize, sequelizeSecondary } from "../../../config/database.js";
import { AppError } from "../../../common/errors/AppError.js";
import { ERROR_CODES } from "../../../common/errors/errorCodes.js";
import { Institute, Role, UsersInstituteMap } from "../../../models/index.js";
import { ROLE_NAMES } from "../../../common/constants/roles.js";
import { lmsService } from "../../lms/services/lmsService.js";
import {
  SecondaryInstitute,
  SecondaryTagging,
  SecondaryTerminal
} from "../models/secondaryTagging.js";

const toPositiveInt = (value) => {
  const num = Number(String(value ?? "").trim());
  return Number.isInteger(num) && num > 0 ? num : null;
};

const mapLoanItem = (item = {}) => ({
  itemid: String(item.itemid ?? item.itemId ?? ""),
  title: String(item.title ?? ""),
  date_due: String(item.date_due ?? item.duedate ?? item.dueDate ?? ""),
  fine: Number(item.fine ?? 0) || 0
});

const emptyPatronPayload = (patronid) => ({
  user: {
    patronid: String(patronid || ""),
    fine: "0"
  },
  loaned_items: [],
  overdue_items: [],
  total_outstanding: 0
});

export class UidService {
  assertSecondaryDb() {
    if (!sequelizeSecondary || !SecondaryTagging) {
      throw new AppError({
        statusCode: 503,
        code: ERROR_CODES.INTERNAL_SERVER_ERROR,
        message: "Secondary database (DB_*1) is not configured"
      });
    }
  }

  async resolveInstituteId(raw) {
    const text = String(raw ?? "").trim();
    if (!text) {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: "institute_id is mandatory"
      });
    }

    const numericId = toPositiveInt(text);
    if (numericId) {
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
        message: "institute_id is invalid"
      });
    }
    return Number(institute.id);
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

  /**
   * UID-only: pick a primary-DB terminal that already has communicationType configured.
   * Never uses tagging.terminal_id (secondary DB) for LMS resolution.
   */
  async resolveLmsTerminalId(instituteId, preferredTerminalId = null) {
    const rows = await sequelize.query(
      `SELECT bi.terminal_id
       FROM businessinstitute bi
       INNER JOIN businesssettings bs ON bs.id = bi.business_id
       INNER JOIN terminal t ON t.id = bi.terminal_id
       WHERE bi.institute_id = :instituteId
         AND t.institute_id = :instituteId
         AND (t.status = 1 OR t.status = TRUE)
         AND LOWER(TRIM(bs.name)) = 'communicationtype'
         AND TRIM(COALESCE(bi.value, '')) <> ''
       ORDER BY
         CASE WHEN :preferredTerminalId IS NOT NULL AND bi.terminal_id = :preferredTerminalId THEN 0 ELSE 1 END,
         bi.terminal_id ASC
       LIMIT 1`,
      {
        replacements: {
          instituteId,
          preferredTerminalId: preferredTerminalId || null
        },
        type: QueryTypes.SELECT
      }
    );

    const terminalId = toPositiveInt(rows[0]?.terminal_id);
    if (!terminalId) {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message:
          "No LMS communicationType is configured for this institute. Set communicationType on an active terminal in businessinstitute."
      });
    }
    return terminalId;
  }

  async findTaggingByUid({ uid, instituteId, type = "card" }) {
    this.assertSecondaryDb();

    const where = {
      uid: String(uid).trim(),
      institute_id: instituteId,
      type
    };

    const row = await SecondaryTagging.findOne({
      where,
      include: [
        { model: SecondaryInstitute, as: "institute", attributes: ["id", "name"], required: false },
        { model: SecondaryTerminal, as: "terminal", attributes: ["id", "name"], required: false }
      ],
      order: [["id", "DESC"]]
    });

    return row;
  }

  buildPatronPayload(lmsResult, patronid) {
    if (!lmsResult?.status) {
      return emptyPatronPayload(patronid);
    }

    const loanedItems = Array.isArray(lmsResult?.loaneditems)
      ? lmsResult.loaneditems.map(mapLoanItem)
      : Array.isArray(lmsResult?.loaned_items)
        ? lmsResult.loaned_items.map(mapLoanItem)
        : [];

    const overdueItems = Array.isArray(lmsResult?.overdueitems)
      ? lmsResult.overdueitems.map(mapLoanItem)
      : Array.isArray(lmsResult?.overdue_items)
        ? lmsResult.overdue_items.map(mapLoanItem)
        : [];

    const totalOutstanding = overdueItems.reduce((sum, item) => sum + Number(item.fine || 0), 0);

    return {
      user: {
        patronid: String(lmsResult?.patronid || patronid || ""),
        fine: String(lmsResult?.fine ?? "0")
      },
      loaned_items: loanedItems,
      overdue_items: overdueItems,
      total_outstanding: totalOutstanding
    };
  }

  async lookupPatronSoft(instituteId, tagnumber, lmsTerminalId) {
    try {
      return await lmsService.execute({
        instituteId,
        operation: "lookupUser",
        payload: {
          insid: instituteId,
          uid: tagnumber,
          patronid: tagnumber,
          terminalid: lmsTerminalId,
          terminal_id: lmsTerminalId
        }
      });
    } catch {
      // UID API only: LMS/cardnumber failures must not fail tagging validation.
      return { status: false };
    }
  }

  async validateByUid(params, auth) {
    const uid = String(params?.uid ?? "").trim();
    if (!uid) {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: "uid is required",
        errors: [{ field: "uid", message: "uid is required" }]
      });
    }
    if (uid.length > 150) {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: "uid must be at most 150 characters",
        errors: [{ field: "uid", message: "uid must be at most 150 characters" }]
      });
    }

    const instituteId = await this.resolveInstituteId(params.institute_id ?? params.insid);
    await this.assertInstituteAccess(auth, instituteId);

    const type = String(params.type || "card").trim().toLowerCase() || "card";
    if (!["card", "book"].includes(type)) {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: "type must be card or book"
      });
    }

    const tagging = await this.findTaggingByUid({ uid, instituteId, type });
    if (!tagging) {
      throw new AppError({
        statusCode: 404,
        code: ERROR_CODES.NOT_FOUND,
        message: "Not found"
      });
    }

    const tagnumber = String(tagging.tagnumber || "").trim();
    const requestTerminalId = toPositiveInt(params.terminal_id ?? params.terminalid);
    const lmsTerminalId = await this.resolveLmsTerminalId(instituteId, requestTerminalId);
    const lmsResult = await this.lookupPatronSoft(instituteId, tagnumber, lmsTerminalId);

    const taggingPayload = {
      id: Number(tagging.id),
      institute_id: Number(tagging.institute_id),
      institute_name: tagging.institute?.name || "",
      terminal_id: Number(tagging.terminal_id),
      terminal_name: tagging.terminal?.name || "",
      type: tagging.type || type,
      uid: String(tagging.uid),
      tagnumber
    };

    return {
      uid: String(tagging.uid),
      type: tagging.type || type,
      tagnumber,
      patronid: tagnumber,
      tagging: taggingPayload,
      patron: this.buildPatronPayload(lmsResult, tagnumber)
    };
  }
}

export const uidService = new UidService();
