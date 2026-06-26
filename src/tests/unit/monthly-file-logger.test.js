import fs from "fs";
import path from "path";
import os from "os";
import {
  MonthlyFileLogger,
  CENTRAL_ADMIN_LOG_FILE,
  ERROR_LOG_FILE,
  GENERAL_LOG_FILE,
  SERVER_LOG_FILE,
  resolveMonthlyLogDir,
  resolveMonthlyLogPath
} from "../../common/logging/monthlyFileLogger.js";
import { getLogMonthKey } from "../../common/logging/legacyLogFormat.js";

describe("monthly file logger", () => {
  let tempDir;

  beforeEach(async () => {
    tempDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), "selfservice-logs-"));
  });

  afterEach(async () => {
    await fs.promises.rm(tempDir, { recursive: true, force: true });
  });

  test("creates month folder with ServLog, GenLog, ErrLog, and CentralAdminLog files", async () => {
    const logger = new MonthlyFileLogger({ enabled: true, dir: tempDir });
    const monthKey = getLogMonthKey();
    const monthDir = path.join(tempDir, monthKey);

    await logger.writeServer("SOCKETS: ( 22-05-2026 12:19:23) Connected");
    await logger.writeGeneral("Self Service backend started on port 5014");
    await logger.writeGeneral("API: POST /api/v1/auth/login → 200");
    await logger.writeError("Test failure", { stack: "Error: Test failure\n    at test.js:1:1" });
    await logger.writeCentralAdmin("SYNC SUCCESS: count=1");

    const serverPath = path.join(monthDir, SERVER_LOG_FILE);
    const generalPath = path.join(monthDir, GENERAL_LOG_FILE);
    const errorPath = path.join(monthDir, ERROR_LOG_FILE);
    const centralAdminPath = path.join(monthDir, CENTRAL_ADMIN_LOG_FILE);

    expect(fs.existsSync(monthDir)).toBe(true);
    expect(fs.existsSync(serverPath)).toBe(true);
    expect(fs.existsSync(generalPath)).toBe(true);
    expect(fs.existsSync(errorPath)).toBe(true);
    expect(fs.existsSync(centralAdminPath)).toBe(true);

    const serverContent = await fs.promises.readFile(serverPath, "utf8");
    const generalContent = await fs.promises.readFile(generalPath, "utf8");
    const errorContent = await fs.promises.readFile(errorPath, "utf8");
    const centralAdminContent = await fs.promises.readFile(centralAdminPath, "utf8");

    expect(serverContent).toContain("SOCKETS:");
    expect(serverContent).not.toContain("API:");
    expect(generalContent).toContain("Self Service backend started on port 5014");
    expect(generalContent).toContain("API: POST /api/v1/auth/login");
    expect(generalContent).not.toContain("SOCKETS:");
    expect(errorContent).toContain("Test failure");
    expect(centralAdminContent).toContain("SYNC SUCCESS: count=1");
  });

  test("resolveMonthlyLogPath returns month folder structure", () => {
    const date = new Date("2026-05-15T10:00:00");
    expect(resolveMonthlyLogPath(SERVER_LOG_FILE, date, tempDir)).toBe(
      path.join(tempDir, "2026_05", SERVER_LOG_FILE)
    );
    expect(resolveMonthlyLogDir(date, tempDir)).toBe(path.join(tempDir, "2026_05"));
  });
});
