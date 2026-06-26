import { CentralAdminLog } from "../../../models/index.js";
import { logger } from "../../../config/logger.js";

const buildLogRow = ({
  record,
  instituteId,
  terminalId,
  userId,
  syncStatus,
  syncError,
  requestPayload,
  responsePayload
}) => ({
  institute_id: instituteId ?? null,
  terminal_id: terminalId ?? null,
  functionality: record.functionality,
  itemid: record.itemid,
  patronid: record.patronid || "",
  title: record.title || "",
  duedate: record.duedate ?? null,
  api_status: record.status || "False",
  remarks: record.remarks || "",
  system: record.system,
  branch: record.branch,
  university: record.university,
  transaction_datetime: record.datetime,
  sync_status: syncStatus,
  sync_error: syncError || null,
  request_payload: requestPayload ?? null,
  response_payload: responsePayload ?? null,
  createdat: new Date(),
  lastmodifiedat: new Date(),
  createdby: userId ?? null,
  lastmodifiedby: userId ?? null
});

export class CentralAdminLogService {
  async persistSyncAttempt({
    records = [],
    instituteId = null,
    terminalId = null,
    userId = null,
    syncStatus,
    syncError = null,
    requestPayload = null,
    responsePayload = null
  }) {
    if (!records.length) {
      return [];
    }

    const rows = records.map((record) =>
      buildLogRow({
        record,
        instituteId,
        terminalId,
        userId,
        syncStatus,
        syncError,
        requestPayload,
        responsePayload
      })
    );

    try {
      return await CentralAdminLog.bulkCreate(rows);
    } catch (error) {
      logger.error("Failed to persist centraladminlog rows", {
        count: rows.length,
        error: error.message
      });
      return [];
    }
  }
}

export const centralAdminLogService = new CentralAdminLogService();
