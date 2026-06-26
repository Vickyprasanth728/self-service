import fs from "fs";
import path from "path";
import os from "os";
import { purgeOldLogFiles } from "../../common/logging/logRetention.js";
import { getLogMonthKey } from "../../common/logging/legacyLogFormat.js";
import {
  CENTRAL_ADMIN_LOG_FILE,
  ERROR_LOG_FILE,
  GENERAL_LOG_FILE,
  SERVER_LOG_FILE
} from "../../common/logging/monthlyFileLogger.js";

describe("log retention", () => {
  let tempDir;

  beforeEach(async () => {
    tempDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), "selfservice-log-retention-"));
  });

  afterEach(async () => {
    await fs.promises.rm(tempDir, { recursive: true, force: true });
  });

  test("purges month folders older than retention", async () => {
    await fs.promises.mkdir(path.join(tempDir, "2024_01"), { recursive: true });
    await fs.promises.writeFile(path.join(tempDir, "2024_01", SERVER_LOG_FILE), "old", "utf8");

    const monthKey = getLogMonthKey();
    await fs.promises.mkdir(path.join(tempDir, monthKey), { recursive: true });
    await fs.promises.writeFile(
      path.join(tempDir, monthKey, CENTRAL_ADMIN_LOG_FILE),
      "current",
      "utf8"
    );

    const { deleted, kept } = await purgeOldLogFiles({
      logDir: tempDir,
      retentionMonths: 2,
      filesEnabled: true
    });

    expect(deleted).toContain("2024_01/");
    expect(kept).toContain(`${monthKey}/`);
    expect(fs.existsSync(path.join(tempDir, "2024_01"))).toBe(false);
    expect(fs.existsSync(path.join(tempDir, monthKey, CENTRAL_ADMIN_LOG_FILE))).toBe(true);
  });

  test("purges legacy flat log files older than retention", async () => {
    await fs.promises.writeFile(path.join(tempDir, "GenLog2024_01.txt"), "legacy", "utf8");

    const monthKey = getLogMonthKey();
    await fs.promises.mkdir(path.join(tempDir, monthKey), { recursive: true });
    await fs.promises.writeFile(path.join(tempDir, monthKey, GENERAL_LOG_FILE), "current", "utf8");
    await fs.promises.writeFile(path.join(tempDir, monthKey, ERROR_LOG_FILE), "current", "utf8");

    const { deleted } = await purgeOldLogFiles({
      logDir: tempDir,
      retentionMonths: 2,
      filesEnabled: true
    });

    expect(deleted).toContain("GenLog2024_01.txt");
    expect(fs.existsSync(path.join(tempDir, "GenLog2024_01.txt"))).toBe(false);
  });
});
