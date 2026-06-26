import { env } from "../../../config/env.js";
import { logger } from "../../../config/logger.js";
import { fileLog } from "../../../common/logging/selfserviceFileLog.js";
import { centralAdminApiClient } from "../client/centralAdminApiClient.js";
import { centralAdminLogService } from "./centralAdminLogService.js";

const toArray = (value) => (Array.isArray(value) ? value : [value]);

const pad2 = (value) => String(value).padStart(2, "0");

export const formatCentralAdminDateTime = (date = new Date()) => {
  const d = date instanceof Date ? date : new Date(date);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
};

const normalizeResultRows = (result) => result?.data || result?.results || [];

const mapRowToCentralAdminRecord = ({
  itemId,
  functionality,
  patronId,
  resultRow,
  branch,
  system,
  university,
  datetime
}) => {
  const isSuccess = resultRow?.status === "SUCCESS";
  const duedateRaw = resultRow?.duedate;
  const duedate =
    duedateRaw !== undefined && duedateRaw !== null && String(duedateRaw).trim() !== ""
      ? String(duedateRaw).trim()
      : " ";

  return {
    itemid: String(itemId),
    functionality,
    patronid: String(patronId || ""),
    title: String(resultRow?.title || ""),
    duedate,
    status: isSuccess ? "True" : "False",
    remarks: isSuccess ? "" : String(resultRow?.remarks || resultRow?.message || ""),
    system: String(system),
    datetime,
    branch: String(branch),
    university: String(university)
  };
};

export const buildCentralAdminTransactionPayload = ({
  functionality,
  patronId,
  itemIds,
  result,
  branch,
  system,
  university,
  datetime = new Date()
}) => {
  const resultRows = normalizeResultRows(result);
  const formattedDateTime = formatCentralAdminDateTime(datetime);

  const data = toArray(itemIds).map((itemId) => {
    const resultRow = resultRows.find((row) => String(row.itemid) === String(itemId));
    return mapRowToCentralAdminRecord({
      itemId,
      functionality,
      patronId,
      resultRow,
      branch,
      system,
      university,
      datetime: formattedDateTime
    });
  });

  return { data };
};

const summarizeRecord = (record) =>
  `${record.functionality} itemid=${record.itemid} patronid=${record.patronid || "-"} branch=${record.branch} university=${record.university}`;

const writeCentralAdminFileLogs = async ({
  syncStatus,
  records,
  syncError = null,
  requestPayload = null
}) => {
  if (!fileLog.isEnabled()) {
    return;
  }

  await fileLog.writeCentralAdmin(
    `SYNC ${syncStatus.toUpperCase()}: count=${records.length}${syncError ? ` error=${syncError}` : ""}`
  );

  for (const record of records) {
    await fileLog.writeCentralAdmin(`${summarizeRecord(record)} status=${record.status}`);
  }

  if (requestPayload) {
    await fileLog.writeCentralAdmin(`REQUEST: ${JSON.stringify(requestPayload)}`);
  }
};

export class CentralAdminTransactionService {
  isEnabled() {
    return env.centralAdmin.enabled && Boolean(String(env.centralAdmin.apiUrl || "").trim());
  }

  async persistAndLog({
    records,
    instituteId,
    terminalId,
    userId,
    syncStatus,
    syncError = null,
    requestPayload = null,
    responsePayload = null
  }) {
    await centralAdminLogService.persistSyncAttempt({
      records,
      instituteId,
      terminalId,
      userId,
      syncStatus,
      syncError,
      requestPayload,
      responsePayload
    });

    await writeCentralAdminFileLogs({
      syncStatus,
      records,
      syncError,
      requestPayload
    });
  }

  async syncTransactions(params) {
    const {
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
    } = params;

    const payload = buildCentralAdminTransactionPayload({
      functionality,
      patronId,
      itemIds,
      result,
      branch,
      system,
      university
    });

    if (!payload.data.length) {
      return null;
    }

    if (!this.isEnabled()) {
      logger.warn("Central Admin transaction sync skipped — API URL not configured or disabled");
      await this.persistAndLog({
        records: payload.data,
        instituteId,
        terminalId,
        userId,
        syncStatus: "skipped",
        syncError: "Central Admin API disabled or not configured",
        requestPayload: payload
      });
      return null;
    }

    try {
      const response = await centralAdminApiClient.postSelfServiceTransactions(payload);
      logger.info("Central Admin transactions synced", {
        functionality,
        count: payload.data.length
      });
      await this.persistAndLog({
        records: payload.data,
        instituteId,
        terminalId,
        userId,
        syncStatus: "success",
        requestPayload: payload,
        responsePayload: response
      });
      return response;
    } catch (error) {
      logger.error("Central Admin transaction sync failed", {
        functionality,
        count: payload.data.length,
        error: error.message
      });
      await this.persistAndLog({
        records: payload.data,
        instituteId,
        terminalId,
        userId,
        syncStatus: "failed",
        syncError: error.message,
        requestPayload: payload
      });
      return null;
    }
  }
}

export const centralAdminTransactionService = new CentralAdminTransactionService();
