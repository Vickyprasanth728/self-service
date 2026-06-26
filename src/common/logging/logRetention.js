import fs from "fs";
import path from "path";
import { env } from "../../config/env.js";
import { logger } from "../../config/logger.js";

/** Legacy flat files: ServLog2026_04.txt */
const LEGACY_LOG_FILE_PATTERN = /^(ServLog|GenLog|ErrLog)(\d{4})_(\d{2})\.txt$/i;

/** Month folders: 2026_05 */
const MONTH_FOLDER_PATTERN = /^(\d{4})_(\d{2})$/;

const monthsBetween = (year, month, now = new Date()) => {
  const fileIndex = year * 12 + (month - 1);
  const nowIndex = now.getFullYear() * 12 + now.getMonth();
  return nowIndex - fileIndex;
};

const purgeLegacyFlatFiles = async (logDir, retentionMonths) => {
  const deleted = [];
  const kept = [];

  let entries = [];
  try {
    entries = await fs.promises.readdir(logDir);
  } catch (error) {
    if (error.code === "ENOENT") {
      return { deleted, kept };
    }
    throw error;
  }

  for (const name of entries) {
    const match = name.match(LEGACY_LOG_FILE_PATTERN);
    if (!match) {
      continue;
    }

    const year = Number(match[2]);
    const month = Number(match[3]);
    const ageMonths = monthsBetween(year, month);

    if (ageMonths > retentionMonths) {
      await fs.promises.unlink(path.join(logDir, name));
      deleted.push(name);
    } else {
      kept.push(name);
    }
  }

  return { deleted, kept };
};

const purgeMonthFolders = async (logDir, retentionMonths) => {
  const deleted = [];
  const kept = [];

  let entries = [];
  try {
    entries = await fs.promises.readdir(logDir, { withFileTypes: true });
  } catch (error) {
    if (error.code === "ENOENT") {
      return { deleted, kept };
    }
    throw error;
  }

  for (const entry of entries) {
    if (!entry.isDirectory()) {
      continue;
    }

    const match = entry.name.match(MONTH_FOLDER_PATTERN);
    if (!match) {
      continue;
    }

    const year = Number(match[1]);
    const month = Number(match[2]);
    const ageMonths = monthsBetween(year, month);

    if (ageMonths > retentionMonths) {
      await fs.promises.rm(path.join(logDir, entry.name), { recursive: true, force: true });
      deleted.push(`${entry.name}/`);
    } else {
      kept.push(`${entry.name}/`);
    }
  }

  return { deleted, kept };
};

/**
 * Deletes month folders (and legacy flat log files) older than configured retention.
 * Runs once on startup; safe if directory is missing.
 */
export const purgeOldLogFiles = async (options = {}) => {
  const retentionMonths = options.retentionMonths ?? env.logging.retentionMonths;
  const filesEnabled = options.filesEnabled ?? env.logging.filesEnabled;
  if (!filesEnabled || retentionMonths <= 0) {
    return { deleted: [], kept: [] };
  }

  const logDir = options.logDir ?? env.logging.dir;
  const legacy = await purgeLegacyFlatFiles(logDir, retentionMonths);
  const folders = await purgeMonthFolders(logDir, retentionMonths);
  const deleted = [...legacy.deleted, ...folders.deleted];
  const kept = [...legacy.kept, ...folders.kept];

  if (deleted.length) {
    logger.info("Purged old log files", { deleted, retentionMonths });
    const { fileLog } = await import("./selfserviceFileLog.js");
    void fileLog.writeGeneral(
      `Log retention: removed ${deleted.length} item(s) older than ${retentionMonths} month(s): ${deleted.join(", ")}`
    );
  }

  return { deleted, kept };
};
