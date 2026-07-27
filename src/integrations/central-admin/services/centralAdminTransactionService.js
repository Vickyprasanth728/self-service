import { logger } from "../../../config/logger.js";
import { centralAdminApiClient } from "../client/centralAdminApiClient.js";
import { centralAdminConfig } from "../config/centralAdmin.config.js";
import {
  loadCentralAdminRuntimeSettings,
  shouldSyncToCentralAdmin
} from "../settings/centralAdminSettingsLoader.js";
import { buildCentralAdminTransactionPayload } from "../utils/payloadBuilder.js";
import { writeCentralAdminFileLogs } from "../utils/centralAdminFileLog.js";
import { centralAdminLogService } from "./centralAdminLogService.js";

export {
  buildCentralAdminTransactionPayload,
  formatCentralAdminDateTime
} from "../utils/payloadBuilder.js";

const describeDbLogSkip = ({ dbLogFound, dbLog }) => {
  if (!dbLogFound || String(dbLog ?? "").trim() === "") {
    return "db_log is empty or missing";
  }
  return `db_log=${String(dbLog).trim()}`;
};

export class CentralAdminTransactionService {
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
      userId = null,
      userIn = "",
      payload = {}
    } = params;

    const requestPayload = buildCentralAdminTransactionPayload({
      functionality,
      patronId,
      itemIds,
      result,
      branch,
      system,
      university,
      userIn
    });

    if (!requestPayload.data.length) {
      return null;
    }

    const settings = await loadCentralAdminRuntimeSettings({
      instituteId,
      terminalId,
      payload
    });
    const resolvedTerminalId = settings.terminalId ?? terminalId;

    if (!shouldSyncToCentralAdmin(settings.dbLog)) {
      const syncError = describeDbLogSkip(settings);
      logger.warn("Central Admin transaction sync skipped", {
        functionality,
        syncError,
        instituteId,
        terminalId: resolvedTerminalId
      });
      await this.persistAndLog({
        records: requestPayload.data,
        instituteId,
        terminalId: resolvedTerminalId,
        userId,
        syncStatus: "skipped",
        syncError,
        requestPayload
      });
      return null;
    }

    try {
      const response = await centralAdminApiClient.postSelfServiceTransactions(
        requestPayload,
        settings.apiUrl
      );
      logger.info("Central Admin transactions synced", {
        functionality,
        count: requestPayload.data.length
      });
      await this.persistAndLog({
        records: requestPayload.data,
        instituteId,
        terminalId: resolvedTerminalId,
        userId,
        syncStatus: "success",
        requestPayload,
        responsePayload: response
      });
      return response;
    } catch (error) {
      logger.error("Central Admin transaction sync failed", {
        functionality,
        count: requestPayload.data.length,
        error: error.message
      });
      await this.persistAndLog({
        records: requestPayload.data,
        instituteId,
        terminalId: resolvedTerminalId,
        userId,
        syncStatus: "failed",
        syncError: error.message,
        requestPayload
      });
      throw error;
    }
  }

  /**
   * Never fails the primary API — swallows sync errors after audit persist.
   */
  async syncSafely(params) {
    try {
      return await this.syncTransactions(params);
    } catch (error) {
      logger.error("Central Admin syncSafely swallowed error", {
        functionality: params?.functionality,
        error: error.message
      });
      return null;
    }
  }

  queueSync(params) {
    const run = () => this.syncSafely(params);

    if (centralAdminConfig.syncAsync) {
      void run();
      return;
    }

    return run();
  }
}

export const centralAdminTransactionService = new CentralAdminTransactionService();
