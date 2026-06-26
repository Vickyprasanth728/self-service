import { purgeOldLogFiles } from "./logRetention.js";
import { registerProcessLogHandlers } from "./processLogHandlers.js";
import { fileLog } from "./selfserviceFileLog.js";
import { logger } from "../../config/logger.js";
import { env } from "../../config/env.js";

/**
 * One-time production logging bootstrap (retention, process handlers).
 */
export const registerProductionLogging = ({ getHttpServer } = {}) => {
  registerProcessLogHandlers(getHttpServer);

  void purgeOldLogFiles().catch((error) => {
    logger.warn("Log retention purge failed", { error: error.message });
  });

  if (env.logging.filesEnabled) {
    void fileLog.writeGeneral(
      `Logging enabled: dir=${env.logging.dir}, retention=${env.logging.retentionMonths} months, slowRequestMs=${env.logging.slowRequestMs}`
    );
  }
};
