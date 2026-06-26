import fs from "fs";
import path from "path";
import { env } from "../../config/env.js";
import {
  buildPrefixedLine,
  getLogMonthKey,
  LEGACY_SEPARATOR
} from "./legacyLogFormat.js";

/** SIP/NCIP transport only (SOCKETS, SENT, RCVD, separators). */
export const SERVER_LOG_FILE = "ServLog.txt";
/** General application log (API, startup, DB, config). */
export const GENERAL_LOG_FILE = "GenLog.txt";
export const ERROR_LOG_FILE = "ErrLog.txt";
/** Central Admin transaction sync log. */
export const CENTRAL_ADMIN_LOG_FILE = "CentralAdminLog.txt";

/** @deprecated Use LOG_FILE_BY_TYPE — kept for retention of legacy flat files. */
export const SERVER_PREFIX = "ServLog";
/** @deprecated */
export const GENERAL_PREFIX = "GenLog";
/** @deprecated */
export const ERROR_PREFIX = "ErrLog";

const LOG_FILE_BY_TYPE = {
  server: SERVER_LOG_FILE,
  general: GENERAL_LOG_FILE,
  error: ERROR_LOG_FILE,
  centralAdmin: CENTRAL_ADMIN_LOG_FILE
};

const writeQueues = new Map();

const enqueueWrite = (filePath, content) => {
  const previous = writeQueues.get(filePath) || Promise.resolve();
  const next = previous
    .then(() => fs.promises.appendFile(filePath, content, "utf8"))
    .catch(() => {
      /* avoid breaking the queue on disk errors */
    });
  writeQueues.set(filePath, next);
  return next;
};

const resolveLogDir = (overrideDir) => overrideDir || env.logging.dir;

/** `logs/2026_05/ServLog.txt` */
export const resolveMonthlyLogPath = (fileName, date = new Date(), logDir) => {
  const monthKey = getLogMonthKey(date);
  return path.join(resolveLogDir(logDir), monthKey, fileName);
};

export const resolveMonthlyLogDir = (date = new Date(), logDir) => {
  const monthKey = getLogMonthKey(date);
  return path.join(resolveLogDir(logDir), monthKey);
};

const ensureLogDirectory = async (filePath) => {
  await fs.promises.mkdir(path.dirname(filePath), { recursive: true });
};

/**
 * Month-folder file logger:
 *   logs/YYYY_MM/ServLog.txt
 *   logs/YYYY_MM/GenLog.txt
 *   logs/YYYY_MM/ErrLog.txt
 *   logs/YYYY_MM/CentralAdminLog.txt
 */
export class MonthlyFileLogger {
  constructor({ enabled = true, dir = null } = {}) {
    this.enabled = enabled;
    this.dir = dir;
    this.directoryReady = new Map();
  }

  async ensureReady(filePath) {
    if (!this.enabled) {
      return;
    }

    const monthDir = path.dirname(filePath);
    if (!this.directoryReady.has(monthDir)) {
      this.directoryReady.set(monthDir, ensureLogDirectory(filePath));
    }
    await this.directoryReady.get(monthDir);
  }

  async append(type, content, date = new Date()) {
    if (!this.enabled || !content) {
      return;
    }

    const fileName = LOG_FILE_BY_TYPE[type] || GENERAL_LOG_FILE;
    const filePath = resolveMonthlyLogPath(fileName, date, this.dir);
    await this.ensureReady(filePath);

    const normalized = content.endsWith("\n") ? content : `${content}\n`;
    await enqueueWrite(filePath, normalized);
  }

  /** ServLog — LMS transport (SIP/NCIP SOCKETS, SENT, RCVD). */
  async writeServer(message, date = new Date()) {
    await this.append("server", buildPrefixedLine(message, date), date);
  }

  async writeServerRaw(line, date = new Date()) {
    await this.append("server", line, date);
  }

  async writeSeparator(date = new Date()) {
    await this.writeServer(LEGACY_SEPARATOR, date);
  }

  /** GenLog — API, startup, DB, SQL, config messages. */
  async writeGeneral(message, date = new Date()) {
    await this.append("general", buildPrefixedLine(message, date), date);
  }

  async writeError(message, { stack, date = new Date() } = {}) {
    if (!this.enabled) {
      return;
    }

    const filePath = resolveMonthlyLogPath(ERROR_LOG_FILE, date, this.dir);
    await this.ensureReady(filePath);

    let block = `${buildPrefixedLine(message, date)}\n`;
    if (stack) {
      block += `${String(stack).trim()}\n`;
    }
    await enqueueWrite(filePath, block);
  }

  /** CentralAdminLog — Central Admin API sync attempts and results. */
  async writeCentralAdmin(message, date = new Date()) {
    await this.append("centralAdmin", buildPrefixedLine(message, date), date);
  }
}

export const monthlyFileLogger = new MonthlyFileLogger({
  enabled: env.logging.filesEnabled
});
